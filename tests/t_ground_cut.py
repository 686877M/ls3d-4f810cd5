import unittest

from tools.ground_cut import cut_ground, mesh_area


class GroundCutTests(unittest.TestCase):
    def test_area_is_conserved_between_kept_and_removed(self):
        mesh = {"vertices": [(0, 0, 0), (4, 0, 0), (0, 0, 4)], "triangles": [(0, 1, 2)]}
        result = cut_ground(mesh, [[(1, 1), (3, 1), (3, 3), (1, 3)]])
        self.assertAlmostEqual(mesh_area(mesh), mesh_area(result["mesh"]) + result["removed_area"], delta=mesh_area(mesh) * .001)

    def test_quad_crossing_two_triangles_leaves_the_outside_intact(self):
        mesh = {"vertices": [(0, 0, 0), (4, 0, 0), (4, 0, 4), (0, 0, 4)], "triangles": [(0, 1, 2), (0, 2, 3)]}
        result = cut_ground(mesh, [[(1, 1), (3, 1), (3, 3), (1, 3)]])
        self.assertAlmostEqual(mesh_area(result["mesh"]), 12.0, delta=.02)

    def test_triangle_inside_quad_is_removed(self):
        mesh = {"vertices": [(1.2, 0, 1.2), (1.8, 0, 1.2), (1.2, 0, 1.8)], "triangles": [(0, 1, 2)]}
        self.assertEqual(cut_ground(mesh, [[(1, 1), (3, 1), (3, 3), (1, 3)]])["mesh"]["triangles"], [])

    def test_triangle_outside_quad_is_unchanged(self):
        mesh = {"vertices": [(0, 0, 0), (1, 0, 0), (0, 0, 1)], "triangles": [(0, 1, 2)]}
        result = cut_ground(mesh, [[(2, 2), (3, 2), (3, 3), (2, 3)]])
        self.assertAlmostEqual(mesh_area(result["mesh"]), mesh_area(mesh), delta=1e-9)

    def test_nearby_quad_extended_edges_do_not_split_non_overlapping_triangle(self):
        mesh = {"vertices": [(0, 0, 0), (8, 0, 0), (0, 0, 8)], "triangles": [(0, 1, 2)]}
        # Its infinite edge lines cross the triangle, but the finite quad does not.
        result = cut_ground(mesh, [[(7, 7), (9, 7), (9, 9), (7, 9)]])
        self.assertEqual(result["mesh"]["triangles"], [(0, 1, 2)])


if __name__ == "__main__":
    unittest.main()
