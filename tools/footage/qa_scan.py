#!/usr/bin/env python3
"""
Footage QA scan: finds the frames a trailer must not use.

  python tools/footage/qa_scan.py out/trailer/shots/c01-lunar-sunrise.mp4 [more.mp4 ...] [--out out/trailer/qa] [--strip]
  python tools/footage/qa_scan.py --all out/trailer/shots            (every <id>.mp4, skipping .takeN/.passN copies)

Per frame (decoded with NVDEC, scaled to 320x180, luma only): mean luma, the share of clipped pixels (Y >= 232 on the
limited-range scale), the share of near-white pixels (Y >= 210), and the change of the mean from the previous frame.
Flags, as time intervals (s, file time):
  WHITEOUT   clipped share >= 0.40              (a blown-out frame: the first-light white flash)
  GLARE      clipped share >= 0.06 or near-white share >= 0.15 (a starburst / glare dominating the picture)
  PUMP       |delta mean| >= 18 in one frame    (an exposure jump or a hard flash inside a take)
  BLACK      mean < 3 for >= 0.5 s              (may be intended in space; listed for review)
  HOTSPOT    clipped share >= 0.018 in a dark frame (mean < 70) for >= 0.1 s (bloom blobs / beads / a blown sun)
Writes <out>/<id>.qa.json (per-second summary + intervals) and with --strip a JPG of the worst frame of every
flagged interval (<out>/<id>.qa.jpg) to LOOK at.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys

import numpy as np

FFMPEG = shutil.which('ffmpeg') or 'ffmpeg'
W, H = 320, 180


def frames(path):
    # Decode and scale on the GPU (NVDEC + scale_cuda) so a scan beside a recording takes almost no CPU; NV12 out: luma first.
    cmd = [FFMPEG, '-v', 'error', '-hwaccel', 'cuda', '-hwaccel_output_format', 'cuda', '-i', path, '-vf',
           f'scale_cuda={W}:{H},hwdownload,format=nv12,fps=60', '-f', 'rawvideo', '-pix_fmt', 'nv12', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    n = W * H
    fb = n * 3 // 2
    while True:
        buf = p.stdout.read(fb)
        if len(buf) < fb:
            break
        yield np.frombuffer(buf, dtype=np.uint8, count=n)
    p.wait()


def intervals(mask, fps, min_len=1, merge_gap=6):
    out = []
    start = None
    last = None
    for i, m in enumerate(mask):
        if m:
            if start is None:
                start = i
            elif last is not None and i - last > merge_gap:
                if last - start + 1 >= min_len:
                    out.append((start, last))
                start = i
            last = i
    if start is not None and last - start + 1 >= min_len:
        out.append((start, last))
    return [(a / fps, (b + 1) / fps) for a, b in out]


def scan(path, outdir, strip):
    fps = 60.0
    mean, clip, near = [], [], []
    for f in frames(path):
        mean.append(float(f.mean()))
        clip.append(float((f >= 232).mean()))
        near.append(float((f >= 210).mean()))
    mean = np.array(mean)
    clip = np.array(clip)
    near = np.array(near)
    n = len(mean)
    if n == 0:
        return {'file': path, 'error': 'no frames'}
    dmean = np.abs(np.diff(mean, prepend=mean[0]))
    flags = {
        'WHITEOUT': intervals(clip >= 0.40, fps),
        'GLARE': intervals((clip >= 0.06) | (near >= 0.15), fps, min_len=3),
        'PUMP': intervals(dmean >= 18, fps, merge_gap=2),
        'BLACK': intervals(mean < 3, fps, min_len=30),
        'HOTSPOT': intervals((clip >= 0.018) & (mean < 70), fps, min_len=6),
    }
    per_sec = []
    for s in range(int(math_ceil(n / fps))):
        a, b = int(s * fps), min(n, int((s + 1) * fps))
        per_sec.append({'t': s, 'mean': round(float(mean[a:b].mean()), 1), 'clipMax': round(float(clip[a:b].max()), 3),
                        'nearMax': round(float(near[a:b].max()), 3), 'jumpMax': round(float(dmean[a:b].max()), 1)})
    base = os.path.splitext(os.path.basename(path))[0]
    res = {'file': path, 'frames': n, 'duration': n / fps, 'flags': {k: [[round(a, 3), round(b, 3)] for a, b in v] for k, v in flags.items()},
           'worst': {'clipMax': round(float(clip.max()), 3), 'clipMaxAt': round(float(clip.argmax() / fps), 3),
                     'jumpMax': round(float(dmean.max()), 1), 'jumpMaxAt': round(float(dmean.argmax() / fps), 3)},
           'perSecond': per_sec}
    os.makedirs(outdir, exist_ok=True)
    with open(os.path.join(outdir, base + '.qa.json'), 'w', encoding='utf-8') as fh:
        json.dump(res, fh, indent=1)
    if strip:
        picks = []
        for k in ('WHITEOUT', 'GLARE', 'HOTSPOT', 'PUMP'):
            for a, b in flags[k][:6]:
                i0, i1 = int(a * fps), max(int(a * fps) + 1, int(b * fps))
                score = clip if k != 'PUMP' else dmean
                i = i0 + int(np.argmax(score[i0:i1]))
                picks.append((k, i / fps))
        picks = picks[:12]
        if picks:
            tmp = []
            for j, (k, t) in enumerate(picks):
                jp = os.path.join(outdir, f'_{base}_{j}.jpg')
                subprocess.run([FFMPEG, '-v', 'error', '-y', '-ss', f'{t:.3f}', '-i', path, '-frames:v', '1', '-vf',
                                f"scale=480:-1,drawtext=fontfile=out/trailer/fonts/barlowcondensed-600.ttf:text='{k} {t:.2f}s':x=6:y=6:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.6", jp])
                if os.path.exists(jp):
                    tmp.append(jp)
            if tmp:
                cols = 4
                rows = (len(tmp) + cols - 1) // cols
                args = []
                for t in tmp:
                    args += ['-i', t]
                pad = cols * rows - len(tmp)
                fc = ''.join(f'[{i}:v]' for i in range(len(tmp)))
                if pad:
                    args += ['-f', 'lavfi', '-i', 'color=c=black:s=480x270']
                    fc += ''.join(f'[{len(tmp)}:v]' for _ in range(pad))
                layout = '|'.join(f'{(i % cols) * 480}_{(i // cols) * 270}' for i in range(cols * rows))
                subprocess.run([FFMPEG, '-v', 'error', '-y'] + args + ['-filter_complex', f'{fc}xstack=inputs={cols * rows}:layout={layout}:fill=black',
                                                                     '-frames:v', '1', os.path.join(outdir, base + '.qa.jpg')])
                for t in tmp:
                    os.remove(t)
    return res


def math_ceil(x):
    return int(-(-x // 1))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='*')
    ap.add_argument('--all', default=None)
    ap.add_argument('--out', default='out/trailer/qa')
    ap.add_argument('--strip', action='store_true')
    a = ap.parse_args()
    files = list(a.files)
    if a.all:
        for f in sorted(os.listdir(a.all)):
            if f.endswith('.mp4') and '.take' not in f and '.pass' not in f and not f.startswith('qa-'):
                files.append(os.path.join(a.all, f))
    summary = []
    for f in files:
        r = scan(f, a.out, a.strip)
        fl = r.get('flags', {})
        line = f"{os.path.basename(f):42s} {r.get('duration', 0):7.1f}s  WHITEOUT {len(fl.get('WHITEOUT', []))}  GLARE {len(fl.get('GLARE', []))}  PUMP {len(fl.get('PUMP', []))}  BLACK {len(fl.get('BLACK', []))}  HOT {len(fl.get('HOTSPOT', []))}  clipMax {r.get('worst', {}).get('clipMax')}@{r.get('worst', {}).get('clipMaxAt')}"
        print(line, flush=True)
        summary.append({'file': f, 'flags': fl, 'worst': r.get('worst')})
    with open(os.path.join(a.out, '_summary.json'), 'w', encoding='utf-8') as fh:
        json.dump(summary, fh, indent=1)


if __name__ == '__main__':
    main()
