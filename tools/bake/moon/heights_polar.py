"""Re-bake of the polar caps of the Moon's global height levels, from the polar rows of the same LOLA file.

The first bake sampled the equirectangular source with a rule that moves to a coarser mip toward the poles
(sampling.EquirectPyramid, exact_polar=False): poleward of 82.82 degrees every level is blurred along the meridian
by 1 / (8 cos lat), which leaves a starburst of radial streaks around each pole and flattens the craters there
(Shackleton at the south pole). This tool re-samples exactly the vertices that rule touched (polar_taps >
NMAX_LON_TAPS) with the exact rule and keeps every other stored value, so a tile outside the caps is not written
and a tile that straddles the cap's edge changes only inside it. Shared vertices stay bit-identical between tiles
(every value is a function of its direction alone).

Only levels heights_global.EXACT_POLAR_MIN_LEVEL..GLOBAL_MAX_LEVEL are written. The levels below are the resident
pyramid, pinned with the golden mission: `resident` reports what the exact rule would change in them, and writes
no tile. A tile whose bytes change gets its new content hash in the same step: `bake` enters the re-bake in the
registry of the tile set (data/tiles/moon/regions.json, entry `global-polar-caps`: no rectangle, the hash of the
re-baked tiles), from which the manifest's `layers.height.build` and with it its contentHash are made.

Each step through the gate (node tools/dev/heavy.mjs --class=bake -- python -I tools/bake/moon/heights_polar.py <step>):
    fetch      the two polar bands of the source by HTTP range (1.5 GB into data/cache/moon/dl/lola118-polar)
    check      the first bake's rule on the fetched rows gives every stored value of the cap tiles, and the encoder
               keeps every stored height (run BEFORE bake: it proves the cause and the source)
    bake       re-sample the caps of the levels above the resident level; writes the tiles that differ (the first
               bake's tiles are kept under data/cache/moon/work/polar-backup; running it again writes nothing)
    resident   what the exact rule would change in the resident levels (a report: no tile is written)
    stamp      give the manifest the content hash of the tile set as re-baked (bake does it itself; this step is for
               a bake made before it did)
    cleanup    delete the fetched bands
The record of every step is tools/bake/moon/polar-rebake.json.
"""
from __future__ import annotations

import hashlib
import math
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np  # noqa: E402

from common import cube, frt1, layout  # noqa: E402
from moon import heights_global as hg  # noqa: E402
from moon import lola, rt  # noqa: E402
from moon.sampling import NMAX_LON_TAPS, footprint_m, polar_taps  # noqa: E402

RECORD = Path(__file__).resolve().parent / "polar-rebake.json"
BACKUP = rt.MOON_WORK / "polar-backup"      # the first bake's tiles that `bake` replaced
POLAR_FACES = (4, 5)
CHECK_MIN_LAT = 77.0       # check: vertices poleward of this read only rows inside the fetched bands
_PYR: dict = {}


def _pyr(exact: bool):
    if exact not in _PYR:
        _PYR[exact] = lola.polar_pyramid(exact)
    return _PYR[exact]


def _tile_path(face: int, level: int, x: int, y: int) -> Path:
    return layout.tile_file(rt.TILESET, "height", face, level, x, y, "hgt")


def _lat_fp(face: int, level: int, x: int, y: int):
    d = cube.height_tile_dirs(face, level, x, y)
    lat, lon = cube.dir_to_lat_lon(d)
    fp_deg = np.degrees(footprint_m(d, level, rt.MOON_RADIUS) / rt.MOON_RADIUS)
    return d, np.degrees(lat), np.degrees(lon), fp_deg


def cap_mask(face: int, level: int, x: int, y: int) -> np.ndarray:
    """Stored vertices (259 x 259) of a tile where the first bake's rule moved to a coarser mip."""
    _, lat, _, fp_deg = _lat_fp(face, level, x, y)
    return polar_taps(lat, fp_deg, 180.0 / lola.HEIGHT) > NMAX_LON_TAPS


def cap_tiles(level: int) -> list[tuple[int, int, int, int]]:
    """Every tile of a level with a vertex inside a cap: (face, level, x, y)."""
    n = 2 ** level
    reach = int(math.ceil(math.tan(math.radians(8.0)) * n / 2.0)) + 1      # tiles from the face centre; the cap is 7.18 deg
    lo, hi = max(0, n // 2 - reach), min(n, n // 2 + reach)
    out = []
    for face in POLAR_FACES:
        for y in range(lo, hi):
            for x in range(lo, hi):
                if cap_mask(face, level, x, y).any():
                    out.append((face, level, x, y))
    return out


def _backup_path(face: int, level: int, x: int, y: int) -> Path:
    return BACKUP / "height" / str(face) / str(level) / str(x) / f"{y}.hgt"


def _stored(face: int, level: int, x: int, y: int) -> tuple[np.ndarray, bytes, float]:
    """The tile as the first bake left it: (heights, file bytes, scale). The copy kept by `bake` once it has
    written the tile, the live file before."""
    b = _backup_path(face, level, x, y)
    data = b.read_bytes() if b.is_file() else _tile_path(face, level, x, y).read_bytes()
    t = frt1.from_file_bytes(data)
    return t["heights"].astype(np.float64), data, float(t["scale"])


def _where(lat: np.ndarray, lon: np.ndarray, j: int, i: int) -> dict:
    return {"latDeg": round(float(lat[j, i]), 4), "lonDeg": round(float(lon[j, i]), 4)}


def check_tile(key: tuple[int, int, int, int]) -> dict:
    face, level, x, y = key
    d, lat, lon, _ = _lat_fp(face, level, x, y)
    h, data, scale = _stored(face, level, x, y)
    again = frt1.to_file_bytes(frt1.encode_height(h, hg.GLOBAL_SCALE))
    same_heights = np.array_equal(frt1.from_file_bytes(again)["heights"].astype(np.float64), h)
    judged = np.abs(lat) >= CHECK_MIN_LAT
    old = hg.global_height(d[judged], level, _pyr(False))
    differ = np.floor(old / scale + 0.5) != np.floor(h[judged] / scale + 0.5)
    cap = cap_mask(face, level, x, y)
    return {"key": list(key), "judged": int(judged.sum()), "skipped": int((~judged).sum()), "differ": int(differ.sum()),
            "inCap": int(cap.sum()), "encoderKeepsHeights": bool(same_heights), "encoderGivesTheFile": again == data}


def resample_tile(key: tuple[int, int, int, int]) -> dict:
    """The tile with its cap vertices re-sampled by the exact rule: statistics, and the encoded file."""
    face, level, x, y = key
    d, lat, lon, _ = _lat_fp(face, level, x, y)
    h, data, scale = _stored(face, level, x, y)
    cap = cap_mask(face, level, x, y)
    new = h.copy()
    new[cap] = hg.global_height(d[cap], level, _pyr(True))
    q_new = np.floor(new / hg.GLOBAL_SCALE + 0.5) * hg.GLOBAL_SCALE
    delta = np.where(cap, q_new - h, 0.0)
    j, i = np.unravel_index(int(np.argmax(np.abs(delta))), delta.shape)
    pole = np.abs(lat) > 90.0 - 1e-9
    out = {"key": list(key), "capVertices": int(cap.sum()), "changedVertices": int(np.count_nonzero(delta)),
           "maxAbsDeltaM": round(float(abs(delta[j, i])), 1), "at": _where(lat, lon, j, i),
           "was": round(float(h[j, i]), 1), "now": round(float(q_new[j, i]), 1),
           "rmsDeltaInCapM": round(float(np.sqrt(np.mean(delta[cap] ** 2))), 2),
           "oldSha256": hashlib.sha256(data).hexdigest(), "oldBytes": len(data)}
    if pole.any():
        pj, pi = np.argwhere(pole)[0]
        out["pole"] = {"was": round(float(h[pj, pi]), 1), "now": round(float(q_new[pj, pi]), 1)}
    return out | {"_file": frt1.to_file_bytes(frt1.encode_height(new, hg.GLOBAL_SCALE))}


def bake_tile(key: tuple[int, int, int, int]) -> dict:
    out = resample_tile(key)
    data = out.pop("_file")
    out["newSha256"] = hashlib.sha256(data).hexdigest()
    out["newBytes"] = len(data)
    out["written"] = out["changedVertices"] > 0
    if not out["written"]:                       # the same heights: the first bake's file stands, whatever its offset field
        out["newSha256"], out["newBytes"] = out["oldSha256"], out["oldBytes"]
        return out
    live = _tile_path(*key)
    if data != live.read_bytes():
        b = _backup_path(*key)
        if not b.is_file():                  # the first bake's tile, kept for the record and for a restore
            b.parent.mkdir(parents=True, exist_ok=True)
            b.write_bytes(live.read_bytes())
        rt.write_tile(live, data)
    return out


def report_tile(key: tuple[int, int, int, int]) -> dict:
    out = resample_tile(key)
    out.pop("_file")
    return out


def _run(fn, keys: list, label: str) -> list:
    t0 = time.time()
    done = []
    with rt.pool() as p:
        for r in p.imap_unordered(fn, keys, chunksize=1):
            done.append(r)
            if len(done) % 20 == 0 or len(done) == len(keys):
                rt.log(f"{label}: {len(done)}/{len(keys)} tiles, {time.time() - t0:.0f} s")
    return sorted(done, key=lambda r: (r["key"][1], r["key"][0], r["key"][3], r["key"][2]))


REGISTRY_ENTRY = "global-polar-caps"


def stamp_manifest() -> dict:
    """Enter the re-bake in the registry and write the manifest's height build from it: a new contentHash."""
    import hashlib as _h
    from moon import region
    rec = rt.read_json(RECORD)
    lines = sorted("/".join(str(v) for v in r["key"]) + ":" + r["newSha256"] for r in rec["baked"] if r["written"])
    reg = rt.read_json(region.REGISTRY) if region.REGISTRY.is_file() else {}
    reg[REGISTRY_ENTRY] = {"rects": {}, "sourceRects": {}, "scales": {}, "credits": [],
                           "tilesSha256": _h.sha256("\n".join(lines).encode("utf-8")).hexdigest(), "tiles": len(lines)}
    m = layout.read_manifest(rt.TILESET)
    before = m["contentHash"]
    layer = m["layers"]["height"]
    layer["build"] = region.registry_build(reg)
    layout.merge_layer(rt.TILESET, rt.MOON_RADIUS, "height", layer, attribution=[])
    rt.write_json(region.REGISTRY, reg)
    after = layout.read_manifest(rt.TILESET)["contentHash"]
    out = {"contentHashBefore": before, "contentHashAfter": after, "heightBuild": layer["build"], "tiles": len(lines)}
    rt.log(f"manifest: contentHash {before} -> {after} (height build {layer['build']}, {len(lines)} re-baked tiles)")
    return out


def _record(section: str, value) -> None:
    rec = rt.read_json(RECORD) if RECORD.is_file() else {}
    rec["source"] = lola.URL
    rec["bandRows"] = lola.POLAR_BAND_ROWS
    rec["rule"] = (f"vertices with polar_taps > {NMAX_LON_TAPS} (poleward of 82.82 deg) re-sampled with exact_polar; "
                   f"levels {hg.EXACT_POLAR_MIN_LEVEL}..{hg.GLOBAL_MAX_LEVEL} written, the resident levels reported only")
    rec[section] = value
    rt.write_json(RECORD, rec)


def main() -> None:
    step = sys.argv[1] if len(sys.argv) > 1 else ""
    if step not in ("fetch", "check", "bake", "resident", "stamp", "cleanup"):
        raise SystemExit(__doc__)
    rt.check_python()
    rt.below_normal_priority()
    if step == "fetch":
        lola.fetch_polar_bands()
        return
    if step == "cleanup":
        lola.delete_polar_bands()
        rt.log("polar bands deleted")
        return
    if step == "stamp":
        _record("manifest", stamp_manifest())
        return
    resident = range(0, hg.EXACT_POLAR_MIN_LEVEL)
    baked = range(hg.EXACT_POLAR_MIN_LEVEL, hg.GLOBAL_MAX_LEVEL + 1)
    if step == "check":
        keys = [k for L in range(0, hg.GLOBAL_MAX_LEVEL + 1) for k in cap_tiles(L)]
        res = _run(check_tile, keys, "check")
        bad = [r for r in res if r["differ"] or not r["encoderKeepsHeights"]]
        per = {str(L): {"tiles": sum(1 for r in res if r["key"][1] == L),
                        "verticesJudged": sum(r["judged"] for r in res if r["key"][1] == L),
                        "verticesNotJudged": sum(r["skipped"] for r in res if r["key"][1] == L),
                        "verticesInCap": sum(r["inCap"] for r in res if r["key"][1] == L),
                        "differ": sum(r["differ"] for r in res if r["key"][1] == L)} for L in range(0, hg.GLOBAL_MAX_LEVEL + 1)}
        _record("check", {"what": "the first bake's rule (exact_polar=False) on the fetched rows against the stored value of "
                                  f"every vertex poleward of {CHECK_MIN_LAT} deg of every cap tile; the encoder against every file",
                          "levels": per, "tilesThatDiffer": [r["key"] for r in bad],
                          "filesTheEncoderGivesByteForByte": sum(1 for r in res if r["encoderGivesTheFile"]),
                          "note": "a file encoded again from its own stored heights can differ in its offset field (the first "
                                  "bake chose it from the unrounded extremes): the heights are what is compared"})
        rt.log(f"check: {len(res)} tiles, {sum(r['judged'] for r in res)} vertices judged, {sum(r['differ'] for r in res)} differ; "
               f"the encoder keeps the heights of {sum(1 for r in res if r['encoderKeepsHeights'])} files "
               f"({sum(1 for r in res if r['encoderGivesTheFile'])} byte for byte)")
        if bad:
            raise SystemExit("check FAILED: the stored tiles are not what the first bake's rule gives on these rows")
        return
    levels = baked if step == "bake" else resident
    keys = [k for L in levels for k in cap_tiles(L)]
    res = _run(bake_tile if step == "bake" else report_tile, keys, step)
    _record("baked" if step == "bake" else "resident", res)
    if step == "bake":
        _record("manifest", stamp_manifest())
    for L in levels:
        rows = [r for r in res if r["key"][1] == L]
        worst = max(rows, key=lambda r: r["maxAbsDeltaM"])
        rt.log(f"{step} level {L}: {len(rows)} cap tiles"
               + (f", {sum(1 for r in rows if r['written'])} written" if step == "bake" else " (none written)")
               + f"; largest change {worst['maxAbsDeltaM']} m at {worst['at']} ({worst['was']} -> {worst['now']}) in {worst['key']}")


if __name__ == "__main__":
    main()
