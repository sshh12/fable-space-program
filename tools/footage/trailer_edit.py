#!/usr/bin/env python3
"""
Trailer assembler: EDL (JSON) -> finished MP4.

  python tools/footage/trailer_edit.py --edl out/trailer/trailer.edl.json --out out/trailer/final/trailer.mp4
         [--work out/trailer/edit-work] [--stages pieces,concat,video,music,mix] [--preview] [--jobs 4]

Stages (each reuses the previous stage's files, so a stage can be re-run alone):
  pieces  every segment (and every dissolve) rendered frame-exact to an intermediate MKV (h264_nvenc constqp + PCM),
          with the segment's own game-audio gain and fades. Timeline semantics: a segment lasts (to - from) seconds;
          a 'dissolve' join of d seconds is centred on the boundary (both shots lose d/2, the overlap is an xfade);
          a 'fadeblack' join of d fades the outgoing shot to black over d/2 and the incoming from black over d/2.
  concat  the pieces' game audio -> game.wav, sample-exact (frames x 800 samples); the video is joined by the concat
          filter in the video stage (frame-counted; container timestamps are never trusted).
  video   timeline video + card PNG overlays (alpha fades) + optional ASS annotations + global fades -> video.mp4
          (libx264 High, CRF, bt709 tags). --preview renders 1280x720 with NVENC instead.
  music   music cues -> stem.wav (atrim, gain, fades, optional high-pass, adelay, amix normalize=0).
  mix     game bed (timeline audio, automation, base gain) ducked by the music (sidechaincompress) + music
          (automation) -> two-pass loudnorm -> AAC 320k, muxed with video.mp4 -> --out (+faststart).

EDL format: see the module docstring of trailer.edl.example.json or README section in out/trailer/editplan.md.
Every time is in seconds. Segment fields: id, take|src, from, to, join (cut|fadeblack|dissolve), joinDur, gain (dB, game
audio), mute, vf (extra video filter), zoom {from,to,cx,cy}, audioFadeIn, audioFadeOut. A black: {id, black: seconds}.
"""
import argparse
import json
import math
import os
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

FFMPEG = shutil.which('ffmpeg') or 'ffmpeg'
FFPROBE = shutil.which('ffprobe') or 'ffprobe'


def run(cmd, quiet=True):
    p = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if p.returncode != 0:
        sys.stderr.write('\n'.join(['FAILED: ' + ' '.join(cmd), p.stderr[-4000:]]) + '\n')
        raise SystemExit(1)
    return p


def probe(path):
    p = subprocess.run([FFPROBE, '-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', path],
                       capture_output=True, text=True)
    d = json.loads(p.stdout or '{}')
    streams = d.get('streams', [])
    return {
        'duration': float(d.get('format', {}).get('duration', 0) or 0),
        'audio': any(s.get('codec_type') == 'audio' for s in streams),
        'video': next((s for s in streams if s.get('codec_type') == 'video'), None),
    }


def db(x):
    return f'{x:.3f}dB'


class Ctx:
    def __init__(self, edl, work, preview):
        self.edl = edl
        self.work = work
        self.preview = preview
        self.fps = int(edl.get('fps', 60))
        self.W = 1280 if preview else int(edl.get('width', 2560))
        self.H = 720 if preview else int(edl.get('height', 1440))
        self.root = edl.get('root', os.getcwd())
        self.shots_dir = os.path.join(self.root, edl.get('shotsDir', 'out/trailer/shots'))
        self._probe = {}
        self.total = 0.0
        self.ass = edl.get('ass')
        if self.ass:
            ap = os.path.join(self.root, self.ass)
            self.ass_rng = ass_range(ap)
            # libass renders at the ASS PlayRes scaled to the frame, so the preview gets the same layout at 720p.
            self.ass_esc = ap.replace(os.sep, '/').replace(':', r'\:')
            self.fonts_esc = os.path.join(self.root, edl.get('fontsDir', 'out/trailer/fonts')).replace(os.sep, '/').replace(':', r'\:')

    def src_of(self, seg):
        if 'src' in seg:
            return os.path.join(self.root, seg['src'])
        return os.path.join(self.shots_dir, seg['take'] + '.mp4')

    def info(self, path):
        if path not in self._probe:
            self._probe[path] = probe(path)
        return self._probe[path]

    def frames(self, seconds):
        return int(round(seconds * self.fps))


def ramp_dur(U, s0, s1):
    """Output seconds of U input seconds played with a speed rising/falling linearly in input time from s0 to s1."""
    import math
    if abs(s1 - s0) < 1e-9:
        return U / s0
    return U / (s1 - s0) * math.log(s1 / s0)


def seg_timeline_dur(s):
    if 'black' in s:
        return s['black']
    U = s['to'] - s['from']
    r = s.get('ramp')
    if r:
        return ramp_dur(U, float(r['s0']), float(r['s1']))
    return U / float(s.get('speed', 1.0))


def plan_pieces(ctx):
    """Turn segments into a list of pieces (each a contiguous frame-exact render) on the timeline."""
    segs = ctx.edl['segments']
    pieces = []
    t = 0.0
    for i, s in enumerate(segs):
        dur = seg_timeline_dur(s)
        s['_T0'] = t
        s['_dur'] = dur
        t += dur
    total = t
    for i, s in enumerate(segs):
        nxt = segs[i + 1] if i + 1 < len(segs) else None
        join_in = s.get('join', 'cut')
        d_in = float(s.get('joinDur', 0.5)) if join_in in ('dissolve', 'fadeblack') else 0.0
        join_out = nxt.get('join', 'cut') if nxt else 'cut'
        d_out = float(nxt.get('joinDur', 0.5)) if (nxt and join_out in ('dissolve', 'fadeblack')) else 0.0
        head_cut = d_in / 2 if join_in == 'dissolve' else 0.0
        tail_cut = d_out / 2 if join_out == 'dissolve' else 0.0
        piece = {
            'kind': 'black' if 'black' in s else 'seg',
            'seg': s,
            'id': s['id'],
            'from': (s.get('from', 0) + head_cut * float(s.get('speed', 1.0))),
            'dur': s['_dur'] - head_cut - tail_cut,
            'fadeInBlack': d_in / 2 if join_in == 'fadeblack' else float(s.get('fadeInBlack', 0)),
            'fadeOutBlack': d_out / 2 if join_out == 'fadeblack' else float(s.get('fadeOutBlack', 0)),
            'segOffset': head_cut,  # offset of this piece inside the segment's own timeline (for zoom ramps)
            'T0': s['_T0'] + head_cut,  # where the piece starts on the trailer timeline (overlays, global fades)
        }
        pieces.append(piece)
        if join_out == 'dissolve' and nxt is not None:
            pieces.append({'kind': 'dissolve', 'id': f"{s['id']}~{nxt['id']}", 'a': s, 'b': nxt, 'dur': d_out, 'T0': nxt['_T0'] - d_out / 2})
    ctx.total = total
    return pieces, total


def seg_video_filter(ctx, seg, piece_dur, seg_offset, fade_in_black=0.0, fade_out_black=0.0):
    sp = float(seg.get('speed', 1.0))
    f = []
    r = seg.get('ramp')
    if r:
        s0, s1 = float(r['s0']), float(r['s1'])
        U = seg['to'] - seg['from']
        k = max(1, int(round(max(s0, s1) / 2)))
        if k > 1:
            f.append(f'tmix=frames={min(k, 4)}')
        f.append('setpts=PTS-STARTPTS')
        if abs(s1 - s0) < 1e-9:
            f.append(f'setpts=PTS/{s0:.6f}')
        else:
            a = U / (s1 - s0)
            f.append(f"setpts='{a:.6f}*log(({s0:.6f}+{(s1 - s0) / U:.6f}*T)/{s0:.6f})/TB'")
    elif abs(sp - 1.0) > 1e-6:
        # A faster-than-real-time segment (e.g. a menu transit): blend the frames a 1/60 s shutter would integrate,
        # then retime and decimate to the output rate.
        k = max(1, int(round(sp)))
        if k > 1:
            f.append(f'tmix=frames={k}')
        f.append(f'setpts=(PTS-STARTPTS)/{sp:.6f}')
    f += [f'fps={ctx.fps}', f'scale={ctx.W}:{ctx.H}:flags=lanczos', 'setsar=1']
    z = seg.get('zoom')
    if z:
        segdur = seg['_dur']
        z0, z1 = float(z.get('from', 1.0)), float(z.get('to', 1.0))
        cx, cy = float(z.get('cx', 0.5)), float(z.get('cy', 0.5))
        ramp_from = float(z.get('rampFrom', 0.0))
        ramp_to = float(z.get('rampTo', segdur))
        # zoom factor at segment time u = seg_offset + t, eased (smoothstep) between rampFrom and rampTo
        u = f'(({seg_offset:.4f}+t-{ramp_from:.4f})/{max(1e-3, ramp_to - ramp_from):.4f})'
        e = f'(clip({u},0,1)*clip({u},0,1)*(3-2*clip({u},0,1)))'
        Z = f'({z0:.4f}+({z1 - z0:.4f})*{e})'
        f += [f"scale=w='trunc({ctx.W}*{Z}/2)*2':h='trunc({ctx.H}*{Z}/2)*2':eval=frame:flags=lanczos",
              f"crop={ctx.W}:{ctx.H}:x='(iw-{ctx.W})*{cx:.4f}':y='(ih-{ctx.H})*{cy:.4f}'"]
    if seg.get('vf'):
        f.append(seg['vf'])
    if fade_in_black > 0:
        f.append(f'fade=t=in:st=0:d={fade_in_black:.4f}')
    if fade_out_black > 0:
        f.append(f'fade=t=out:st={max(0.0, piece_dur - fade_out_black):.4f}:d={fade_out_black:.4f}')
    f.append('format=yuv420p')
    return ','.join(f)


def seg_audio_filter(ctx, seg, piece_dur, fade_in_black=0.0, fade_out_black=0.0, has_audio=True):
    gain = -120.0 if (seg.get('mute') or seg.get('ramp')) else float(seg.get('gain', 0.0))
    f = ['aresample=48000', 'aformat=sample_fmts=fltp:channel_layouts=stereo', f'volume={db(gain)}']
    sp = 1.0 if seg.get('ramp') else float(seg.get('speed', 1.0))
    while sp > 2.0 + 1e-9:
        f.append('atempo=2.0')
        sp /= 2.0
    if abs(sp - 1.0) > 1e-6:
        f.append(f'atempo={sp:.6f}')
    a_in = max(0.006, float(seg.get('audioFadeIn', 0.0)), fade_in_black)
    a_out = max(0.006, float(seg.get('audioFadeOut', 0.0)), fade_out_black)
    f.append(f'afade=t=in:st=0:d={a_in:.4f}')
    f.append(f'afade=t=out:st={max(0.0, piece_dur - a_out):.4f}:d={a_out:.4f}')
    n = int(round(piece_dur * 48000))
    f += ['apad', f'atrim=end_sample={n}', 'asetpts=PTS-STARTPTS']
    return ','.join(f)


def ass_range(path):
    lo, hi = None, None
    for line in open(path, encoding='utf-8'):
        if line.startswith('Dialogue:'):
            f = line.split(',', 3)
            def sec(x):
                h, m, s_ = x.split(':')
                return int(h) * 3600 + int(m) * 60 + float(s_)
            a, b = sec(f[1]), sec(f[2])
            lo = a if lo is None else min(lo, a)
            hi = b if hi is None else max(hi, b)
    return (lo or 0.0, hi or 0.0)


def overlay_parts(ctx, T0, dur, base, k0):
    """Cards (PNG, alpha fades), the ASS annotations and the global fades for a piece on [T0, T0+dur). Few inputs per
    piece: one ffmpeg graph per piece never has to buffer far-future overlay frames (a single 300 s graph with every
    card as a looped input deadlocked the ffmpeg 8 scheduler)."""
    inputs, fl, cur, k = [], [], base, k0
    for c in ctx.edl.get('cards', []):
        cin, cout = float(c['in']), float(c['out'])
        if cout <= T0 + 1e-6 or cin >= T0 + dur - 1e-6:
            continue
        fi, fo = float(c.get('fadeIn', 0.4)), float(c.get('fadeOut', 0.4))
        cd = cout - cin
        inputs += ['-loop', '1', '-framerate', str(ctx.fps), '-t', f'{cd + 0.1:.4f}', '-i', os.path.join(ctx.root, c['png'])]
        local = cin - T0
        chain = [f'scale={ctx.W}:{ctx.H}'] if ctx.preview else []
        chain.append('format=rgba')
        if fi > 0:
            chain.append(f'fade=t=in:st=0:d={fi:.3f}:alpha=1')
        if fo > 0:
            chain.append(f'fade=t=out:st={max(0.0, cd - fo):.3f}:d={fo:.3f}:alpha=1')
        if local < 0:
            chain.append(f'trim=start={-local:.4f}')
        chain.append(f'setpts=PTS-STARTPTS+{max(0.0, local):.4f}/TB')
        fl.append(f'[{k}:v]{",".join(chain)}[c{k}]')
        a, b = max(0.0, local), min(dur, cout - T0)
        fl.append(f"{cur}[c{k}]overlay=0:0:eof_action=pass:enable='between(t,{a:.4f},{b:.4f})'[o{k}]")
        cur = f'[o{k}]'
        k += 1
    post = []
    if ctx.ass and ctx.ass_rng[1] > T0 and ctx.ass_rng[0] < T0 + dur:
        post += [f'setpts=PTS+{T0:.4f}/TB', f"subtitles='{ctx.ass_esc}':fontsdir='{ctx.fonts_esc}'", 'setpts=PTS-STARTPTS']
    gfi, gfo = float(ctx.edl.get('fadeIn', 0)), float(ctx.edl.get('fadeOut', 0))
    if gfi > 0 and T0 < 1e-6:
        post.append(f'fade=t=in:st=0:d={gfi:.3f}')
    if gfo > 0 and T0 + dur > ctx.total - gfo:
        st = ctx.total - gfo - T0
        post.append(f'fade=t=out:st={max(0.0, st):.4f}:d={gfo if st >= 0 else gfo + st:.3f}')
    post.append('format=yuv420p')
    fl.append(f'{cur}{",".join(post)}[v]')
    return inputs, fl


def venc(ctx):
    if ctx.preview:
        return ['-c:v', 'h264_nvenc', '-preset', 'p4', '-rc', 'constqp', '-qp', '24', '-bf', '0']
    return ['-c:v', 'h264_nvenc', '-preset', 'p6', '-tune', 'hq', '-rc', 'constqp', '-qp', '12', '-profile:v', 'high', '-bf', '0']


def render_piece(ctx, p, idx):
    # MOV with exact timescales (video 1/fps, audio 1/48000): MKV's 1 ms timestamps rounded every 1/60 s frame and the
    # concat demuxer accumulated ~8.6 ms of gap per piece (0.53 s over 62 pieces), which drifted picture against music.
    out = os.path.join(ctx.work, 'pieces', f'{idx:03d}_{p["id"].replace("~", "_")}.mov')
    # Cumulative rounding: a piece spans frames [round(T0*fps), round((T0+dur)*fps)), so the pieces tile the timeline
    # exactly (independent rounding per segment had added up to +2 frames over 61 segments).
    nframes = ctx.frames(p['T0'] + p['dur']) - ctx.frames(p['T0'])
    dur = nframes / ctx.fps
    if nframes <= 0:
        return None
    common_out = venc(ctx) + ['-c:a', 'pcm_s24le', '-ar', '48000', '-ac', '2', '-frames:v', str(nframes), '-video_track_timescale', str(ctx.fps),
                              '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', out]
    if p['kind'] == 'black':
        oi, of = overlay_parts(ctx, p['T0'], dur, '[vm]', 2)
        cmd = [FFMPEG, '-y', '-v', 'error', '-f', 'lavfi', '-i', f'color=c=black:s={ctx.W}x{ctx.H}:r={ctx.fps}:d={dur + 1:.4f}',
               '-f', 'lavfi', '-i', f'anullsrc=r=48000:cl=stereo'] + oi + ['-filter_complex',
               ';'.join([f'[0:v]format=yuv420p[vm]', f'[1:a]atrim=end_sample={int(round(dur * 48000))}[a]'] + of), '-map', '[v]', '-map', '[a]'] + common_out
        run(cmd)
        return out
    if p['kind'] == 'seg':
        seg = p['seg']
        src = ctx.src_of(seg)
        info = ctx.info(src)
        start = p['from']
        if start + dur > info['duration'] + 0.05:
            print(f'  WARNING {p["id"]}: window {start:.2f}+{dur:.2f} passes the end of {os.path.basename(src)} ({info["duration"]:.2f}); last frame will repeat')
        vf = seg_video_filter(ctx, seg, dur, p['segOffset'], p['fadeInBlack'], p['fadeOutBlack'])
        inputs = ['-ss', f'{start:.4f}', '-i', src]
        if info['audio']:
            af = seg_audio_filter(ctx, seg, dur, p['fadeInBlack'], p['fadeOutBlack'])
            oi, of = overlay_parts(ctx, p['T0'], dur, '[vm]', 1)
            fc = ';'.join([f'[0:v]{vf},tpad=stop_mode=clone:stop_duration=2[vm]', f'[0:a]{af}[a]'] + of)
            cmd = [FFMPEG, '-y', '-v', 'error'] + inputs + oi + ['-filter_complex', fc, '-map', '[v]', '-map', '[a]'] + common_out
        else:
            oi, of = overlay_parts(ctx, p['T0'], dur, '[vm]', 2)
            fc = ';'.join([f'[0:v]{vf},tpad=stop_mode=clone:stop_duration=2[vm]', f'[1:a]atrim=end_sample={int(round(dur * 48000))}[a]'] + of)
            cmd = [FFMPEG, '-y', '-v', 'error'] + inputs + ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo'] + oi + ['-filter_complex', fc,
                                                             '-map', '[v]', '-map', '[a]'] + common_out
        run(cmd)
        return out
    # dissolve: A's [to - d/2, to + d/2] xfaded into B's [from - d/2, from + d/2]
    a, b, d = p['a'], p['b'], p['dur']
    srcA, srcB = ctx.src_of(a), ctx.src_of(b)
    ia, ib = ctx.info(srcA), ctx.info(srcB)
    a_end_speed = float(a['ramp']['s1']) if a.get('ramp') else float(a.get('speed', 1.0))
    if a.get('ramp') or abs(a_end_speed - 1.0) > 1e-6:
        a = {k: v for k, v in a.items() if k != 'ramp'}
        a['speed'] = a_end_speed
        a['mute'] = True
    a0 = max(0.0, a['to'] - d / 2 * a_end_speed)
    b0 = max(0.0, b['from'] - d / 2)
    vfa = seg_video_filter(ctx, a, d, a['_dur'] - d / 2)
    vfb = seg_video_filter(ctx, b, d, 0.0)
    afa = seg_audio_filter(ctx, a, d) if ia['audio'] else None
    afb = seg_audio_filter(ctx, b, d) if ib['audio'] else None
    inputs = ['-ss', f'{a0:.4f}', '-t', f'{d * a_end_speed + 0.5:.4f}', '-i', srcA, '-ss', f'{b0:.4f}', '-t', f'{d + 0.5:.4f}', '-i', srcB,
              '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']
    n = int(round(d * 48000))
    fc = [f'[0:v]{vfa},tpad=stop_mode=clone:stop_duration=1,trim=duration={d:.4f},setpts=PTS-STARTPTS[va]',
          f'[1:v]{vfb},tpad=stop_mode=clone:stop_duration=1,trim=duration={d:.4f},setpts=PTS-STARTPTS[vb]',
          f'[va][vb]xfade=transition=fade:duration={d:.4f}:offset=0[vm]',
          (f'[0:a]{afa}[aa]' if afa else f'[2:a]atrim=end_sample={n}[aa]'),
          (f'[1:a]{afb}[ab]' if afb else f'[2:a]atrim=end_sample={n},asetpts=PTS-STARTPTS[ab]'),
          f"[aa]volume='1-t/{d:.4f}':eval=frame[aa2];[ab]volume='t/{d:.4f}':eval=frame[ab2];[aa2][ab2]amix=inputs=2:normalize=0,atrim=end_sample={n}[a]"]
    oi, of = overlay_parts(ctx, p['T0'], d, '[vm]', 3)
    cmd = [FFMPEG, '-y', '-v', 'error'] + inputs + oi + ['-filter_complex', ';'.join(fc + of), '-map', '[v]', '-map', '[a]'] + common_out
    run(cmd)
    return out


def stage_pieces(ctx, jobs):
    pieces, total = plan_pieces(ctx)
    os.makedirs(os.path.join(ctx.work, 'pieces'), exist_ok=True)
    for f in os.listdir(os.path.join(ctx.work, 'pieces')):
        os.remove(os.path.join(ctx.work, 'pieces', f))
    print(f'pieces: {len(pieces)}; timeline {total:.3f} s = {ctx.frames(total)} frames')
    with ThreadPoolExecutor(max_workers=jobs) as ex:
        outs = list(ex.map(lambda ip: render_piece(ctx, ip[1], ip[0]), enumerate(pieces)))
    outs = [o for o in outs if o]
    nframes = sum(ctx.frames(p['dur']) for p in pieces if ctx.frames(p['dur']) > 0)
    with open(os.path.join(ctx.work, 'frames.txt'), 'w', encoding='utf-8') as fh:
        fh.write(str(nframes))
    with open(os.path.join(ctx.work, 'pieces.txt'), 'w', encoding='utf-8') as fh:
        for o in outs:
            fh.write(f"file '{os.path.abspath(o).replace(os.sep, '/')}'\n")
    # timeline map for overlays/annotations
    with open(os.path.join(ctx.work, 'timeline.json'), 'w', encoding='utf-8') as fh:
        json.dump([{'id': s['id'], 'T0': s['_T0'], 'dur': s['_dur'], 'take': s.get('take'), 'from': s.get('from')} for s in ctx.edl['segments']], fh, indent=1)
    return total


def piece_list(ctx):
    with open(os.path.join(ctx.work, 'pieces.txt'), encoding='utf-8') as fh:
        return [l.strip()[6:-1] for l in fh if l.startswith("file '")]


def stage_concat(ctx):
    """Game audio of every piece, decoded and appended sample-exactly: piece k contributes exactly frames_k * (48000/fps)
    samples (padded or cut), so the bed can never drift from the picture (container timestamps are not trusted)."""
    import numpy as np
    spf = 48000 // ctx.fps
    out = os.path.join(ctx.work, 'game.wav')
    total = 0
    chunks = []
    for f in piece_list(ctx):
        nfr = int(subprocess.run([FFPROBE, '-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets',
                                  '-of', 'csv=p=0', f], capture_output=True, text=True).stdout.strip())
        want = nfr * spf
        raw = subprocess.run([FFMPEG, '-v', 'error', '-i', f, '-map', '0:a:0', '-ac', '2', '-ar', '48000', '-f', 'f32le', '-'], capture_output=True).stdout
        a = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)
        if len(a) < want:
            a = np.vstack([a, np.zeros((want - len(a), 2), dtype=np.float32)])
        chunks.append(a[:want])
        total += nfr
    pcm = np.vstack(chunks)
    import wave
    with wave.open(out, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(3)
        w.setframerate(48000)
        i24 = np.clip(pcm * 8388607.0, -8388608, 8388607).astype(np.int32)
        b = i24.astype('<i4').tobytes()
        # pack 32-bit little-endian to 24-bit
        arr = np.frombuffer(b, dtype=np.uint8).reshape(-1, 4)[:, :3]
        w.writeframes(arr.tobytes())
    with open(os.path.join(ctx.work, 'frames.txt'), 'w', encoding='utf-8') as fh:
        fh.write(str(total))
    print(f'concat: game.wav {len(pcm) / 48000:.4f} s for {total} frames ({total / ctx.fps:.4f} s)')
    return out


def stage_video(ctx):
    """timeline video (cards and annotations are already in the pieces) -> video.mp4, frame count pinned."""
    files = piece_list(ctx)
    out = os.path.join(ctx.work, 'video.mp4')
    enc = ctx.edl.get('encode', {})
    if ctx.preview:
        vcodec = ['-c:v', 'h264_nvenc', '-preset', 'p4', '-rc', 'vbr', '-cq', '23']
    else:
        vcodec = ['-c:v', 'libx264', '-preset', enc.get('preset', 'slow'), '-crf', str(enc.get('crf', 16)), '-profile:v', 'high', '-level', '5.1',
                  '-x264-params', 'aq-mode=3:aq-strength=0.9:deblock=-1,-1', '-g', str(ctx.fps * 2), '-pix_fmt', 'yuv420p']
    with open(os.path.join(ctx.work, 'frames.txt'), encoding='utf-8') as fh:
        nframes = int(fh.read().strip())
    inputs = []
    for f in files:
        inputs += ['-i', f]
    fc = ''.join(f'[{i}:v]' for i in range(len(files))) + f'concat=n={len(files)}:v=1:a=0,setpts=N/({ctx.fps}*TB)[v]'
    run([FFMPEG, '-y', '-v', 'error'] + inputs + ['-filter_complex', fc, '-map', '[v]', '-an'] + vcodec +
        ['-r', str(ctx.fps), '-frames:v', str(nframes), '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709',
         '-color_trc', 'bt709', out])
    print(f'video: {out}')
    return out


def stage_music(ctx, total):
    cues = ctx.edl.get('music', [])
    out = os.path.join(ctx.work, 'stem.wav')
    if not cues:
        run([FFMPEG, '-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', f'{total:.4f}', '-c:a', 'pcm_s24le', out])
        return out
    inputs, fc, labels = [], [], []
    for i, c in enumerate(cues):
        inputs += ['-i', os.path.join(ctx.root, c['src'])]
        dur = float(c['to']) - float(c['from'])
        chain = [f'atrim={float(c["from"]):.4f}:{float(c["to"]):.4f}', 'asetpts=PTS-STARTPTS', 'aresample=48000',
                 'aformat=sample_fmts=fltp:channel_layouts=stereo']
        if c.get('hp'):
            chain.append(f'highpass=f={float(c["hp"])}')
        chain.append(f'volume={db(float(c.get("gain", 0)))}')
        if c.get('fadeIn'):
            chain.append(f'afade=t=in:st=0:d={float(c["fadeIn"]):.4f}:curve={c.get("curveIn", "qsin")}')
        if c.get('fadeOut'):
            fo = float(c['fadeOut'])
            chain.append(f'afade=t=out:st={max(0, dur - fo):.4f}:d={fo:.4f}:curve={c.get("curveOut", "qsin")}')
        ms = int(round(float(c['at']) * 1000))
        chain.append(f'adelay={ms}:all=1')
        fc.append(f'[{i}:a]{",".join(chain)}[m{i}]')
        labels.append(f'[m{i}]')
    # A silent bed from t=0 as the first input: amix starts its output at the earliest input timestamp, and with every
    # cue delayed (adelay) the first cue's offset was lost in the WAV (the whole score landed 3 s early).
    k = len(cues)
    inputs += ['-f', 'lavfi', '-t', f'{total:.4f}', '-i', 'anullsrc=r=48000:cl=stereo']
    fc.append(f'[{k}:a]aformat=sample_fmts=fltp:channel_layouts=stereo[bed]')
    fc.append(f'[bed]{"".join(labels)}amix=inputs={len(labels) + 1}:normalize=0:duration=first,apad=whole_dur={total:.4f},atrim=0:{total:.4f}[out]')
    run([FFMPEG, '-y', '-v', 'error'] + inputs + ['-filter_complex', ';'.join(fc), '-map', '[out]', '-ar', '48000', '-c:a', 'pcm_f32le', out])
    print(f'music: {out}')
    return out


def gain_expr(autos):
    """volume expression (linear) from [{from,to,gain(dB),ramp?}] windows on the timeline; product of all windows."""
    if not autos:
        return '1'
    parts = []
    for a in autos:
        g = 10 ** (float(a['gain']) / 20)
        r = float(a.get('ramp', 0.02))
        t0, t1 = float(a['from']), float(a['to'])
        # 1 outside, g inside, linear ramps of r seconds at both edges
        w = f'clip(min((t-{t0 - r:.4f})/{r:.4f},({t1 + r:.4f}-t)/{r:.4f}),0,1)'
        parts.append(f'(1+({g:.6f}-1)*{w})')
    return '*'.join(parts)


def stage_mix(ctx, out_path, total):
    tl = os.path.join(ctx.work, 'game.wav')
    stem = os.path.join(ctx.work, 'stem.wav')
    video = os.path.join(ctx.work, 'video.mp4')
    duck = ctx.edl.get('duck', {})
    base = float(duck.get('gameBase', -15))
    gexpr = gain_expr(ctx.edl.get('gameAutomation', []))
    mexpr = gain_expr(ctx.edl.get('musicAutomation', []))
    gfo = float(ctx.edl.get('fadeOut', 0))
    gfi = float(ctx.edl.get('fadeIn', 0))
    master = ctx.edl.get('master', {'I': -14, 'TP': -1.5, 'LRA': 20})
    fc_core = (f"[0:a]aresample=48000,aformat=channel_layouts=stereo,volume={db(base)},volume='{gexpr}':eval=frame[g];"
               f"[1:a]aresample=48000,aformat=channel_layouts=stereo,volume='{mexpr}':eval=frame,asplit=2[m][key];"
               f"[g][key]sidechaincompress=threshold={duck.get('threshold', 0.03)}:ratio={duck.get('ratio', 6)}:attack={duck.get('attack', 15)}:release={duck.get('release', 350)}:makeup=1[gd];"
               f"[m][gd]amix=inputs=2:normalize=0:duration=first")
    lim = master.get('limit', 0.6683)  # -3.5 dBFS sample ceiling ahead of loudnorm's own true-peak stage
    fades = f',alimiter=limit={lim}:attack=5:release=80:level=0:latency=1' if lim else ''
    if gfi > 0:
        fades += f',afade=t=in:st=0:d={gfi:.3f}'
    if gfo > 0:
        fades += f',afade=t=out:st={total - gfo:.3f}:d={gfo:.3f}'
    # pass 1: measure
    p = subprocess.run([FFMPEG, '-y', '-hide_banner', '-i', tl, '-i', stem, '-filter_complex',
                        fc_core + fades + f",loudnorm=I={master['I']}:TP={master['TP']}:LRA={master['LRA']}:print_format=json[a]",
                        '-map', '[a]', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace')
    txt = p.stderr
    j = json.loads(txt[txt.rfind('{'):txt.rfind('}') + 1])
    print(f"loudness measured: I={j['input_i']} TP={j['input_tp']} LRA={j['input_lra']} -> normalization_type {j.get('normalization_type')}")
    ln = (f"loudnorm=I={master['I']}:TP={master['TP']}:LRA={master['LRA']}:measured_I={j['input_i']}:measured_TP={j['input_tp']}:"
          f"measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true")
    mixwav = os.path.join(ctx.work, 'mix.wav')
    p2 = subprocess.run([FFMPEG, '-y', '-hide_banner', '-i', tl, '-i', stem, '-filter_complex', fc_core + fades + ',' + ln + ':print_format=json,aresample=48000[a]',
                         '-map', '[a]', '-c:a', 'pcm_f32le', mixwav], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if p2.returncode != 0:
        sys.stderr.write(p2.stderr[-3000:])
        raise SystemExit(1)
    t2 = p2.stderr
    j2 = json.loads(t2[t2.rfind('{'):t2.rfind('}') + 1])
    print(f"loudnorm pass 2: {j2.get('normalization_type')} output I={j2.get('output_i')} TP={j2.get('output_tp')}")
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with open(os.path.join(ctx.work, 'frames.txt'), encoding='utf-8') as fh:
        exact = int(fh.read().strip()) / ctx.fps
    run([FFMPEG, '-y', '-v', 'error', '-i', video, '-i', mixwav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k',
         '-ar', '48000', '-movflags', '+faststart', '-t', f'{exact:.6f}', out_path])
    print(f'mix: {out_path}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--edl', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--work', default=None)
    ap.add_argument('--stages', default='pieces,concat,video,music,mix')
    ap.add_argument('--preview', action='store_true')
    ap.add_argument('--jobs', type=int, default=4)
    a = ap.parse_args()
    with open(a.edl, encoding='utf-8') as fh:
        edl = json.load(fh)
    work = a.work or os.path.join(os.path.dirname(os.path.abspath(a.out)), 'edit-work' + ('-preview' if a.preview else ''))
    os.makedirs(work, exist_ok=True)
    ctx = Ctx(edl, work, a.preview)
    stages = a.stages.split(',')
    total = None
    if 'pieces' in stages:
        total = stage_pieces(ctx, a.jobs)
    if 'concat' in stages:
        stage_concat(ctx)
    if total is None:
        with open(os.path.join(work, 'frames.txt'), encoding='utf-8') as fh:
            total = int(fh.read().strip()) / ctx.fps
    if 'video' in stages:
        stage_video(ctx)
    if 'music' in stages:
        stage_music(ctx, total)
    if 'mix' in stages:
        stage_mix(ctx, a.out, total)


if __name__ == '__main__':
    main()
