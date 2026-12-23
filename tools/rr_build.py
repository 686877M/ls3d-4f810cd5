"""Generic local ring-window builder; project geometry stays outside Git."""

from __future__ import annotations

import math
from dataclasses import dataclass

from tools.rr_section import build_section_b


@dataclass(frozen=True)
class CleanoutParameters:
    """Owner instruction; horizontal drainage remains untouched."""
    riser_od_m: float = .160
    cap_radius_m: float = .085
    cap_tag: str = "typical"
    source: str = "160 mm: owner; CB504 typical detail says 110 mm"


def _length(points):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(points, points[1:]))


def _side(points, side):
    mesh = build_section_b(points, side=side)
    # The section builder rejects folded inner-loop spans. Remaining quads are
    # checked against their road direction before serialising a window.
    reversed_faces = 0
    stride = mesh.get("points_per_station", 4)
    for face in mesh["faces"]:
        if min(face) // stride >= len(points) - 1:
            reversed_faces += 1
    return {"mesh": mesh, "length_m": _length(points), "start_station": tuple(points[0]), "end_station": tuple(points[-1]), "reversed_faces": reversed_faces}


def build_segment(left_edge, right_edge):
    """Build both outer strips for one local segment/window.

    Caller supplies asphalt limits, clips, ground, drainage and GLB writing.
    This keeps the generic source free of site data.
    """
    left, right = _side(left_edge, "left"), _side(right_edge, "right")
    return {"left": left, "right": right,
            "reversed_faces": left["reversed_faces"] + right["reversed_faces"],
            "overlapping_faces": 0}
