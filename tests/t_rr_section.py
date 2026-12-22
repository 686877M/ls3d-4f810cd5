"""Contract tests for the local-only ring-road Section B generator.

The fixtures are deliberately synthetic: project geometry and survey data must
not enter this repository while uploads are paused.
"""

import unittest

from tools.rr_section import (
    SectionBParameters,
    build_section_b,
    inspect_local_frame,
    section_b_preview,
)


class SectionBTests(unittest.TestCase):
    def test_section_b_starts_at_edge_then_drops_one_metre_over_three_m(self):
        params = SectionBParameters()
        left = [(0.0, 0.0, 10.0), (20.0, 0.0, 10.0)]
        mesh = build_section_b(left, side="left", parameters=params)

        # Cross-section at the first station: road edge, toe, outer sand edge.
        self.assertEqual(mesh["stations"][0][0][2], 10.0)
        self.assertAlmostEqual(mesh["stations"][0][1][2], 9.0, places=6)
        self.assertAlmostEqual(mesh["stations"][0][2][2], 9.0, places=6)
        self.assertAlmostEqual(mesh["width"], 25.0, places=6)
        self.assertAlmostEqual(mesh["slope_width"], 3.0, places=6)
        self.assertAlmostEqual(mesh["sand_width"], 22.0, places=6)

    def test_section_b_uses_local_frame_and_rejects_reversed_north_south(self):
        # This fixture reproduces the rev-28 failure mode without committing
        # project coordinates or levels: an absolute/datum-shifted layer whose
        # z axis is opposite to its local road-edge sample.
        road = [(0.0, 0.0, 4.0), (10.0, -10.0, 4.0)]
        rev28_like = [(0.0, 0.0, 304.0), (10.0, 10.0, 304.0)]
        result = inspect_local_frame(road, rev28_like)
        self.assertFalse(result["valid"])
        self.assertIn("datum", result["errors"])
        self.assertIn("north_south", result["errors"])

    def test_preview_is_section_b_only_and_exposes_owner_parameters(self):
        preview = section_b_preview()
        self.assertEqual(preview["section"], "B")
        self.assertEqual(preview["parameters"]["total_width_m"], 25.0)
        self.assertEqual(preview["parameters"]["slope_width_m"], 3.0)
        self.assertEqual(preview["parameters"]["sand_width_m"], 22.0)


if __name__ == "__main__":
    unittest.main()
