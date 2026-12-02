"""The two polar rules of sampling.EquirectPyramid on a synthetic body (no downloads):

    data/cache/moon/venv/Scripts/python.exe -I tools/bake/moon/test_sampling_polar.py

- exact_polar=True is bit-identical to the first bakes' rule wherever the footprint is at most NMAX_LON_TAPS source
  pixels wide in longitude, so a re-bake changes nothing outside the polar caps;
- inside the caps it follows the field (a crater one degree from the pole keeps its depth) where the first rule
  smears it; the pole itself gets the field's value;
- a point's value depends on its own direction and footprint only (shared tile vertices stay bit-identical).
"""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np  # noqa: E402

from moon.sampling import NMAX_LON_TAPS, EquirectPyramid, box_down2, polar_taps  # noqa: E402

H, W = 2048, 4096
CRATER = np.array([np.cos(np.radians(-89.0)), 0.0, np.sin(np.radians(-89.0))])
FOOTPRINT_DEG = 0.12


def unit(lat, lon):
    la, lo = np.radians(lat), np.radians(lon)
    return np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], -1)


def field(d):
    """Smooth relief that is a function of the direction (single-valued at the poles) and a 3 km deep crater one
    degree from the south pole."""
    ang = np.degrees(np.arccos(np.clip(d @ CRATER, -1.0, 1.0)))
    return 1000.0 * np.sin(7.0 * d[..., 0]) * np.cos(5.0 * d[..., 1]) + 800.0 * d[..., 2] ** 3 - 3000.0 * np.exp(-(ang / 0.6) ** 2)


def pyramids():
    lat = 90.0 - (np.arange(H) + 0.5) / H * 180.0
    lon = -180.0 + (np.arange(W) + 0.5) / W * 360.0
    la, lo = np.meshgrid(lat, lon, indexing="ij")
    mips = [field(unit(la, lo))]
    while mips[-1].shape[0] > 16:
        mips.append(box_down2(mips[-1]))
    return EquirectPyramid(mips), EquirectPyramid(mips, exact_polar=True)


class PolarRules(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.old, cls.new = pyramids()
        cls.rng = np.random.default_rng(1)

    def test_identical_outside_the_caps(self):
        lat, lon = self.rng.uniform(-90, 90, 20000), self.rng.uniform(-180, 180, 20000)
        fp = np.full(lat.size, FOOTPRINT_DEG)
        same = polar_taps(lat, fp, 180.0 / H) <= NMAX_LON_TAPS
        self.assertGreater(int(same.sum()), 15000)
        self.assertLess(int(same.sum()), lat.size)
        a, b = self.old.sample(lat, lon, fp), self.new.sample(lat, lon, fp)
        self.assertTrue(np.array_equal(a[same], b[same]))
        self.assertGreater(float(np.abs(a - b)[~same].max()), 100.0)

    def test_the_cap_follows_the_field(self):
        lat, lon = -self.rng.uniform(86, 90, 5000), self.rng.uniform(-180, 180, 5000)
        fp = np.full(lat.size, FOOTPRINT_DEG)
        truth = field(unit(lat, lon))
        err_old = np.abs(self.old.sample(lat, lon, fp) - truth)
        err_new = np.abs(self.new.sample(lat, lon, fp) - truth)
        self.assertGreater(float(err_old.max()), 500.0)       # the first rule: the crater smeared
        self.assertLess(float(err_new.max()), 30.0)           # the footprint's own smoothing of a 0.6 deg crater
        self.assertLess(float(np.sqrt(np.mean(err_new ** 2))), 5.0)

    def test_the_pole(self):
        z, o, f = np.array([-90.0]), np.array([0.0]), np.array([FOOTPRINT_DEG])
        truth = float(field(unit(z, o))[0])
        self.assertLess(abs(float(self.new.sample(z, o, f)[0]) - truth), 5.0)
        self.assertGreater(abs(float(self.old.sample(z, o, f)[0]) - truth), 100.0)

    def test_a_value_depends_on_its_own_point_only(self):
        lat, lon = -self.rng.uniform(88, 90, 60), self.rng.uniform(-180, 180, 60)
        fp = np.full(lat.size, FOOTPRINT_DEG)
        self.assertTrue(np.array_equal(self.new.sample(lat, lon, fp)[:7], self.new.sample(lat[:7], lon[:7], fp[:7])))


if __name__ == "__main__":
    unittest.main()
