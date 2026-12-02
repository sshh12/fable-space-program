"""The overshoot rule of coastfix.py on a small synthetic source (no downloads, no memmap on disk):

    data/cache/earth/venv/Scripts/python.exe -I tools/bake/earth/test_coastfix.py

A 200 x 400 cell world (longitude wraps) with: an island of the land model inside a ring of whole-metre cells that
climb to 4,000 m; the same across the date line; a whole-metre island with no land model (kept); a whole-metre
atoll ring around a lagoon (repaired); a low ring 300 m above its island (kept: under the threshold); a
whole-metre land mass larger than the rule allows (kept); a whole-metre lake inside the land model (no coast).
"""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np  # noqa: E402

from earth import coastfix, etopo  # noqa: E402

H, W = 200, 400


def world() -> np.ndarray:
    a = np.full((H, W), -3000.0, np.float32)

    def island(r, c, land_top, ring_top, ring=2, half=3):
        for dr in range(-half - ring, half + ring + 1):
            for dc in range(-half - ring, half + ring + 1):
                d = max(abs(dr), abs(dc))
                cc = (c + dc) % W
                if d <= half:
                    a[r + dr, cc] = land_top * (1.0 - d / (half + 1.0)) + 0.37       # the land model: fractional
                elif ring_top:
                    a[r + dr, cc] = float(round(ring_top * (half + ring + 1 - d) / ring))   # whole metres, climbing inward

    island(30, 50, 480.0, 4000.0)                       # 1: the overshoot ring
    island(30, 0, 480.0, 4000.0)                        # 2: the same across the date line (columns 395..5)
    a[60:66, 100:106] = np.round(np.linspace(5, 900, 36).reshape(6, 6))      # 3: an island in whole metres, no land model
    a[90:99, 150:159] = 700.0                           # 4: an atoll ring in whole metres ...
    a[92:97, 152:157] = -40.0                           # ... around its lagoon
    island(120, 200, 480.0, 780.0)                      # 5: a low ring: 300 m above its island's top
    a[140:190, 250:390] = 1200.0                        # 6: a land mass in whole metres (7,000 cells)
    a[150:160, 20:60] = 55.37                           # 7: land model with ...
    a[153:157, 30:40] = 900.0                           # ... a whole-metre lake surface far above it: no sea next to it
    return a


class Rule(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.a = world()
        cls.saved = (coastfix.W, coastfix.H, coastfix._whole_cells, etopo.prefilter_limit_deg, coastfix.MAX_GROUP_CELLS)
        coastfix.W, coastfix.H = W, H
        coastfix.MAX_GROUP_CELLS = 5000
        etopo.prefilter_limit_deg = lambda: 91.0          # the rows of this small world all lie near the pole
        r, c = np.nonzero((cls.a > 0.0) & (cls.a == np.round(cls.a)))
        coastfix._whole_cells = lambda: (r.astype(np.int64), c.astype(np.int64), cls.a[r, c].astype(np.float64))
        cls.mm = np.floor(cls.a / etopo.UNIT + 0.5).astype(np.int16)
        cls.found = coastfix.find(cls.mm)
        rr, cc, old, new, g = cls.found["cells"]
        cls.b = cls.mm.astype(np.float64) * etopo.UNIT
        cls.b[rr, cc] = new.astype(np.float64) * etopo.UNIT

    @classmethod
    def tearDownClass(cls):
        coastfix.W, coastfix.H, coastfix._whole_cells, etopo.prefilter_limit_deg, coastfix.MAX_GROUP_CELLS = cls.saved

    def test_three_groups_are_repaired(self):
        tops = sorted(g["maxM"] for g in self.found["groups"])
        self.assertEqual(tops, [700.0, 4000.0, 4000.0])
        ring = [g for g in self.found["groups"] if g["maxM"] == 4000.0]
        self.assertEqual([g["cells"] for g in ring], [72, 72])               # 11 x 11 less 7 x 7, on both sides of the date line
        self.assertTrue(all(g["landModelCellsNear"] > 0 and g["enclosedSeaCells"] == 0 for g in ring))
        atoll = [g for g in self.found["groups"] if g["maxM"] == 700.0][0]
        self.assertEqual((atoll["landModelCellsNear"], atoll["enclosedSeaCells"]), (0, 25))

    def test_repaired_cells_are_sea_floor_between_the_shore_and_the_sea(self):
        rr, cc, old, new, _ = self.found["cells"]
        self.assertTrue(np.all(new.astype(np.float64) * etopo.UNIT <= coastfix.SEA_MAX_M))
        self.assertTrue(np.all(new.astype(np.float64) * etopo.UNIT >= -3000.0))
        self.assertLess(float(self.b[30, 54]), 0.0)                           # the ring cell next to the island: sea
        self.assertGreater(float(self.b[30, 54]), float(self.b[30, 55]))      # shallower next to the shore
        self.assertGreater(float(self.b[30, 55]), -3000.0)

    def test_nothing_else_moves(self):
        rr, cc, *_ = self.found["cells"]
        same = np.ones((H, W), bool)
        same[rr, cc] = False
        self.assertTrue(np.array_equal(self.b[same], (self.mm.astype(np.float64) * etopo.UNIT)[same]))
        for r, c in ((30, 50), (30, 0), (30, 399), (120, 200)):
            self.assertGreater(float(self.b[r, c]), 300.0)                    # the land model's islands stand
        self.assertEqual(float(self.b[120, 204]), 780.0)                      # the low ring stays (under the threshold)
        self.assertEqual(float(self.b[65, 105]), 900.0)                       # the island in whole metres stays
        self.assertEqual(float(self.b[150, 300]), 1200.0)                     # the land mass stays
        self.assertEqual(float(self.b[155, 35]), 900.0)                       # the lake stays

    def test_the_groups_left_alone_are_listed_with_their_rule(self):
        kept = {(k["maxM"], k["fails"][0]) for k in self.found["notTaken"]}
        self.assertEqual(kept, {(900.0, "3"), (1200.0, "4")})


if __name__ == "__main__":
    unittest.main()
