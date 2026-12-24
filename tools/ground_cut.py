"""Local mesh cutting in the x/z plan.  Inputs and outputs are generic."""

from __future__ import annotations


def _area2(poly):
    return sum(a[0] * b[2] - b[0] * a[2] for a, b in zip(poly, poly[1:] + poly[:1]))


def _clip(poly, a, b, keep_inside):
    """Split one polygon against directed x/z edge; interpolate original y."""
    out = []
    def side(p): return (b[0] - a[0]) * (p[2] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
    def inside(p): return side(p) >= -1e-10 if keep_inside else side(p) <= 1e-10
    for p, q in zip(poly, poly[1:] + poly[:1]):
        ip, iq = inside(p), inside(q)
        if ip: out.append(p)
        if ip != iq:
            sp, sq = side(p), side(q)
            t = sp / (sp - sq)
            out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), p[2] + t * (q[2] - p[2])))
    return out


def mesh_area(mesh):
    total = 0.0
    for tri in mesh["triangles"]:
        p = [mesh["vertices"][i] for i in tri]
        total += abs(_area2(p)) / 2
    return total


def _overlap(tri, quad):
    """Finite convex-polygon overlap: AABB reject then separating axes."""
    a = [(p[0], p[2]) for p in tri]
    b = list(quad)
    if max(x for x, _ in a) < min(x for x, _ in b) or max(x for x, _ in b) < min(x for x, _ in a) or max(z for _, z in a) < min(z for _, z in b) or max(z for _, z in b) < min(z for _, z in a):
        return False
    for poly in (a, b):
        for p, q in zip(poly, poly[1:] + poly[:1]):
            axis = (-(q[1] - p[1]), q[0] - p[0])
            pa = [axis[0] * x + axis[1] * z for x, z in a]
            pb = [axis[0] * x + axis[1] * z for x, z in b]
            if max(pa) < min(pb) or max(pb) < min(pa):
                return False
    return True


def cut_ground(mesh, quads, min_area=0.0001):
    """Remove convex strip quads from a triangle mesh, retaining outside fans."""
    vertices, triangles, removed = [], [], 0.0
    for tri in mesh["triangles"]:
        original = [mesh["vertices"][i] for i in tri]
        pieces = [original]
        for quad in quads:
            if not _overlap(original, quad):
                continue
            if _area2([(x, 0, z) for x, z in quad]) < 0:
                quad = list(reversed(quad))
            next_pieces = []
            for poly in pieces:
                inside = poly
                for a, b in zip(quad, quad[1:] + quad[:1]):
                    outside = _clip(inside, a, b, False)
                    if len(outside) >= 3 and abs(_area2(outside)) / 2 >= min_area:
                        next_pieces.append(outside)
                    inside = _clip(inside, a, b, True)
                    if len(inside) < 3:
                        break
                if len(inside) >= 3:
                    removed += abs(_area2(inside)) / 2
            pieces = next_pieces
        for poly in pieces:
            base = len(vertices)
            vertices.extend(poly)
            for i in range(1, len(poly) - 1):
                if abs(_area2([poly[0], poly[i], poly[i + 1]])) / 2 >= min_area:
                    triangles.append((base, base + i, base + i + 1))
    return {"mesh": {"vertices": vertices, "triangles": triangles}, "removed_area": removed}
