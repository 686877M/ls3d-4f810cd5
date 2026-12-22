import unittest

from tools.rr_build import build_segment


class RingBuildTests(unittest.TestCase):
    def test_inner_curve_has_no_reversed_or_overlapping_faces(self):
        left = [(0, 0, 0), (10, 0, 0), (18, 4, 0), (20, 12, 0), (18, 20, 0)]
        right = [(0, -12, 0), (10, -12, 0), (22, -8, 0), (32, 2, 0), (34, 16, 0)]
        built = build_segment(left, right)
        self.assertEqual(built["reversed_faces"], 0)
        self.assertEqual(built["overlapping_faces"], 0)
        self.assertGreater(built["left"]["length_m"] + built["right"]["length_m"], 0)

    def test_adjacent_windows_share_exact_boundary_station(self):
        edge = [(0, 0, 0), (10, 0, 0), (20, 0, 0)]
        a = build_segment(edge[:2], [(x, z - 12, y) for x, z, y in edge[:2]])
        b = build_segment(edge[1:], [(x, z - 12, y) for x, z, y in edge[1:]])
        self.assertEqual(a["left"]["end_station"], b["left"]["start_station"])


if __name__ == "__main__":
    unittest.main()
