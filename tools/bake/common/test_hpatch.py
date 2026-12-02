"""hpatch: a height tile patched in its own encoding.

    python -I tools/bake/common/test_hpatch.py
"""
from __future__ import annotations

import sys
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np  # noqa: E402

from common import frt1, hpatch  # noqa: E402


def _tile(rng) -> np.ndarray:
    j, i = np.mgrid[0:259, 0:259]
    return 800.0 * np.sin(i / 23.0) * np.cos(j / 31.0) + rng.normal(0.0, 40.0, (259, 259))


def test_no_change_gives_the_same_file() -> None:
    h = _tile(np.random.default_rng(1))
    f = frt1.to_file_bytes(frt1.encode_height(h, 0.5))
    stored = frt1.from_file_bytes(f)["heights"].astype(np.float64)
    out, changed = hpatch.patch(f, stored)
    assert out == f and not changed.any()
    out, changed = hpatch.patch(f, h)                      # the unrounded heights quantise to the same counts
    assert out == f and not changed.any()


def test_a_patch_is_local_and_keeps_the_encoding() -> None:
    rng = np.random.default_rng(2)
    h = _tile(rng)
    h[100:104, 50:53] += 5200.0                            # a ring that is also the tile's maximum
    f = frt1.to_file_bytes(frt1.encode_height(h, 0.5))
    fixed = h.copy()
    fixed[100:104, 50:53] -= 5200.0
    mask = np.zeros(h.shape, bool)
    mask[100:104, 50:53] = True
    out, changed = hpatch.patch(f, fixed, mask)
    assert np.array_equal(changed, mask)
    h0, q0 = hpatch.counts(f)
    h1, q1 = hpatch.counts(out)
    assert h0["scale"] == h1["scale"] and h0["offset"] == h1["offset"]
    assert np.array_equal(q0[~mask], q1[~mask])
    a, b = frt1.from_file_bytes(f), frt1.from_file_bytes(out)
    assert np.array_equal(a["heights"][~mask], b["heights"][~mask])
    assert np.array_equal(b["heights"][mask].astype(np.float64), np.floor(fixed[mask] / 0.5 + 0.5) * 0.5)
    assert b["hMax"] == float(b["heights"].max()) and b["hMin"] == float(b["heights"].min()) and b["hMax"] < a["hMax"] - 3000
    # the payload differs only in the deltas of the patched samples and of the sample after each
    pa = np.frombuffer(zlib.decompress(f), "<i2", offset=frt1.HEADER_BYTES).reshape(259, 259)
    pb = np.frombuffer(zlib.decompress(out), "<i2", offset=frt1.HEADER_BYTES).reshape(259, 259)
    reach = mask.copy()
    reach[:, 1:] |= mask[:, :-1]
    assert not (pa != pb)[~reach].any()
    # encoded anew, the same heights get another offset: every count moves
    anew = hpatch.counts(frt1.to_file_bytes(frt1.encode_height(b["heights"].astype(np.float64), 0.5)))
    assert anew[0]["offset"] != h0["offset"] and (anew[1] != q0).all()
    # the whole tile judged (no mask) gives the same patch
    assert hpatch.patch(f, fixed)[0] == out


def test_refusals() -> None:
    h = _tile(np.random.default_rng(3))
    f = frt1.to_file_bytes(frt1.encode_height(h, 0.5))
    far = h.copy()
    far[0, 0] = 40000.0
    for bad in (lambda: hpatch.patch(f, far), lambda: hpatch.patch(f, h[:-1]), lambda: hpatch.patch(zlib.compress(zlib.decompress(f), 1), h)):
        try:
            bad()
        except ValueError:
            continue
        raise AssertionError("not refused")


if __name__ == "__main__":
    tests = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    for t in tests:
        t()
    print(f"hpatch: {len(tests)} of {len(tests)} passed")
