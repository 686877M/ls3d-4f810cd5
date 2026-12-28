"""Contract tests for the local-only ring-road Section B generator.

The fixtures are deliberately synthetic: project geometry and survey data must
not enter this repository while uploads are paused.
"""

import json
import math
import subprocess
import tempfile
import unittest
from pathlib import Path

from tools.rr_section import (
    SectionBParameters,
    build_section_b,
    inspect_local_frame,
    section_b_preview,
)


class SectionBTests(unittest.TestCase):
    def test_eastbound_left_is_north_in_local_z_frame(self):
        edge = [(0.0, 0.0, 0.0), (10.0, 0.0, 0.0)]
        left = build_section_b(edge, side="left")
        right = build_section_b(edge, side="right")
        self.assertLess(left["stations"][0][1][1], 0.0)
        self.assertGreater(right["stations"][0][1][1], 0.0)

    def test_faces_are_upward_on_both_sides(self):
        for side in ("left", "right"):
            mesh = build_section_b([(0.0, 0.0, 0.0), (10.0, 0.0, 0.0)], side=side)
            for face in mesh["faces"]:
                a, b, c = (mesh["vertices"][i] for i in face[:3])
                ab = [b[i] - a[i] for i in range(3)]
                ac = [c[i] - a[i] for i in range(3)]
                # Convert [x, z, y] storage to the scene's x/y/z order.
                ab3, ac3 = (ab[0], ab[2], ab[1]), (ac[0], ac[2], ac[1])
                self.assertGreater(ab3[2] * ac3[0] - ab3[0] * ac3[2], 0.0, side)

    def test_tight_inner_curve_is_clipped_and_reports_length(self):
        # Synthetic 90-degree inside bend of radius below the 25 m strip width.
        edge = [(15.0, 0.0, 0.0), (10.61, 10.61, 0.0), (0.0, 15.0, 0.0)]
        outer = build_section_b(edge, side="left")
        inner = build_section_b(edge, side="right")
        self.assertEqual(outer["curvature_clipped_length_m"], 0.0)
        self.assertGreater(inner["curvature_clipped_length_m"], 0.0)

    def test_gentle_noisy_curve_is_not_clipped(self):
        # 1 cm alternating lateral noise, sampled each metre on a gentle arc.
        edge = []
        for i in range(41):
            angle = (i - 20) / 2000.0
            edge.append((2000.0 * math.sin(angle), 2000.0 * (1.0 - math.cos(angle)) + (.01 if i % 2 else -.01), 0.0))
        self.assertEqual(build_section_b(edge, side="left")["curvature_clipped_length_m"], 0.0)
        self.assertEqual(build_section_b(edge, side="right")["curvature_clipped_length_m"], 0.0)

    def test_remaining_faces_never_run_backwards_after_inner_loop_clip(self):
        edge = [(15.0, 0.0, 0.0), (14.0, 5.0, 0.0), (10.0, 10.61, 0.0), (5.0, 14.0, 0.0), (0.0, 15.0, 0.0)]
        mesh = build_section_b(edge, side="right")
        self.assertIn("reversed_clipped_length_m", mesh)
        stride = mesh.get("points_per_station", 4)
        for face in mesh["faces"]:
            station = min(face) // stride
            if station >= len(edge) - 1:
                continue
            road = (edge[station + 1][0] - edge[station][0], edge[station + 1][1] - edge[station][1])
            outer = (mesh["stations"][station + 1][3][0] - mesh["stations"][station][3][0], mesh["stations"][station + 1][3][1] - mesh["stations"][station][3][1])
            self.assertGreater(road[0] * outer[0] + road[1] * outer[1], 0.0)

    def test_corner_join_keeps_perpendicular_widths(self):
        edge = [(0.0, 0.0, 0.0), (10.0, 0.0, 0.0), (10.0, -10.0, 0.0)]
        mesh = build_section_b(edge, side="left")
        outer = mesh["stations"][1][3]
        self.assertAlmostEqual(abs(outer[1]), 24.0, delta=0.05)
        self.assertAlmostEqual(abs(outer[0] - 10.0), 24.0, delta=0.10)

    def test_closed_ring_mirror_is_detected(self):
        road = [(0.0, 0.0, 0.0), (10.0, 0.0, 0.0), (10.0, -10.0, 0.0), (0.0, -10.0, 0.0), (0.0, 0.0, 0.0)]
        mirrored = [(x, -z, y) for x, z, y in road]
        result = inspect_local_frame(road, mirrored)
        self.assertIn("north_south", result["errors"])

    def test_generate_accepts_clip_intervals(self):
        with tempfile.TemporaryDirectory() as directory:
            edge = Path(directory) / "synthetic-edge.json"
            edge.write_text(json.dumps([[0, 0, 0], [20, 0, 0]]), encoding="utf-8")
            run = subprocess.run(["python3", "tools/rr_section.py", "generate", str(edge), "--side", "left", "--clip", "0:20"], text=True, capture_output=True, check=True)
        self.assertEqual(json.loads(run.stdout)["faces"], [])

    def test_section_b_flat_1m_then_1in1_slope_then_22m_sand(self):
        params = SectionBParameters()
        left = [(0.0, 0.0, 10.0), (20.0, 0.0, 10.0)]
        mesh = build_section_b(left, side="left", parameters=params)

        # Cross-section at the first station: 0 m kerb, 1 m flat, 2 m toe (-1 m), 24 m outer edge (-1 m).
        self.assertEqual(mesh["stations"][0][0][2], 10.0)
        self.assertAlmostEqual(mesh["stations"][0][1][2], 10.0, places=6)
        self.assertAlmostEqual(mesh["stations"][0][2][2], 9.0, places=6)
        self.assertAlmostEqual(mesh["stations"][0][3][2], 9.0, places=6)
        self.assertAlmostEqual(abs(mesh["stations"][0][1][1]), 1.0, places=6)
        self.assertAlmostEqual(abs(mesh["stations"][0][2][1]), 2.0, places=6)
        self.assertAlmostEqual(abs(mesh["stations"][0][3][1]), 24.0, places=6)
        self.assertAlmostEqual(mesh["width"], 24.0, places=6)
        self.assertAlmostEqual(mesh["flat_width"], 1.0, places=6)
        self.assertAlmostEqual(mesh["slope_width"], 1.0, places=6)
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
        self.assertEqual(preview["parameters"]["total_width_m"], 24.0)
        self.assertEqual(preview["parameters"]["flat_width_m"], 1.0)
        self.assertEqual(preview["parameters"]["slope_width_m"], 1.0)
        self.assertEqual(preview["parameters"]["sand_width_m"], 22.0)


if __name__ == "__main__":
    unittest.main()
