#!/usr/bin/env python3
"""Local-only Section B sand-strip generator.

The caller supplies road-edge samples in the viewer's *local* frame as
``[x, z, y]``.  This module intentionally has no site constants, datum,
coordinates, road profiles, GLB files, or output paths.  That keeps the
source safe while project uploads are paused and prevents an absolute survey
level from being silently baked into a mesh.
"""

from __future__ import annotations

import argparse
import json
import math
import statistics
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, Sequence


Point = tuple[float, float, float]  # x, z, y (local scene frame)


@dataclass(frozen=True)
class SectionBParameters:
    """Owner-confirmed geometry (Saud). Levels are relative to each kerb edge point.

    0-1 m: flat at road level; 1-2 m: 1:1 slope down 1 m; 2-24 m: flat sand (22 m).
    """

    flat_width_m: float = 1.0
    slope_width_m: float = 1.0
    drop_m: float = 1.0
    total_width_m: float = 24.0
    # This is a validation tolerance, not a road or bridge level.
    frame_tolerance_m: float = 5.0

    @property
    def toe_offset_m(self) -> float:
        return self.flat_width_m + self.slope_width_m

    @property
    def sand_width_m(self) -> float:
        return self.total_width_m - self.toe_offset_m


def _segment_normal(a: Point, b: Point, side: str) -> tuple[float, float]:
    """Return the physical left/right normal in x/z (z is negative north)."""
    dx, dz = b[0] - a[0], b[1] - a[1]
    length = math.hypot(dx, dz)
    if length == 0:
        raise ValueError("Road-edge samples must not repeat at a station")
    # In E/-N local coordinates, an eastbound road's physical left is -z.
    left = (dz / length, -dx / length)
    return left if side == "left" else (-left[0], -left[1])


def _offset_vector(points: Sequence[Point], index: int, side: str, width: float) -> tuple[float, float]:
    """Use a mitered intersection of adjacent parallel offsets at corners."""
    if len(points) < 2:
        raise ValueError("A road edge needs at least two local-frame samples")
    if side not in ("left", "right"):
        raise ValueError("side must be 'left' or 'right'")
    if index == 0:
        nx, nz = _segment_normal(points[0], points[1], side)
        return nx * width, nz * width
    if index == len(points) - 1:
        nx, nz = _segment_normal(points[-2], points[-1], side)
        return nx * width, nz * width
    a = _segment_normal(points[index - 1], points[index], side)
    b = _segment_normal(points[index], points[index + 1], side)
    mx, mz = a[0] + b[0], a[1] + b[1]
    scale = math.hypot(mx, mz)
    if scale < 1e-9:
        return b[0] * width, b[1] * width
    mx, mz = mx / scale, mz / scale
    denom = mx * b[0] + mz * b[1]
    if denom <= 1e-6:
        return b[0] * width, b[1] * width
    return mx * width / denom, mz * width / denom


def _station_distances(points: Sequence[Point]) -> list[float]:
    distances = [0.0]
    for a, b in zip(points, points[1:]):
        distances.append(distances[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    return distances


def _turn_radius(a: Point, b: Point, c: Point) -> float:
    ab, bc, ca = math.hypot(b[0]-a[0], b[1]-a[1]), math.hypot(c[0]-b[0], c[1]-b[1]), math.hypot(a[0]-c[0], a[1]-c[1])
    twice_area = abs((b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]))
    return math.inf if twice_area < 1e-9 else ab * bc * ca / (2 * twice_area)


def build_section_b(
    road_edge: Sequence[Point],
    *,
    side: str,
    parameters: SectionBParameters | None = None,
    clipped_intervals_m: Iterable[tuple[float, float]] = (),
) -> dict:
    """Sweep the owner-selected Section B from an outer road edge.

    ``clipped_intervals_m`` must be supplied from a verified road/structure/ROW
    intersection.  The generator never guesses these limits and therefore
    never lays the strip over a ramp, bridge opening, or drainage object.
    """
    params = parameters or SectionBParameters()
    if (
        params.flat_width_m < 0
        or params.slope_width_m <= 0
        or params.total_width_m <= params.toe_offset_m
    ):
        raise ValueError("Section B requires non-negative flat shelf, positive slope, and remaining sand width")
    edge = [tuple(map(float, point)) for point in road_edge]
    distances = _station_distances(edge)
    clips = tuple((min(a, b), max(a, b)) for a, b in clipped_intervals_m)

    stations: list[list[Point]] = []
    for index, (x, z, y) in enumerate(edge):
        flat_x, flat_z = _offset_vector(edge, index, side, params.flat_width_m)
        toe_x, toe_z = _offset_vector(edge, index, side, params.toe_offset_m)
        outer_x, outer_z = _offset_vector(edge, index, side, params.total_width_m)
        toe_y = y - params.drop_m
        stations.append([
            (x, z, y),
            (x + flat_x, z + flat_z, y),
            (x + toe_x, z + toe_z, toe_y),
            (x + outer_x, z + outer_z, toe_y),
        ])

    # A 20 m baseline avoids treating survey/sample noise as a tight bend.  A
    # turn has one inner side only; clipping both sides would remove valid sand.
    tight_segments: set[int] = set()
    for index in range(1, len(edge)-1):
        before = index - 1
        after = index + 1
        while before > 0 and distances[index] - distances[before] < 10.0:
            before -= 1
        while after < len(edge)-1 and distances[after] - distances[index] < 10.0:
            after += 1
        if distances[index] - distances[before] < 10.0 or distances[after] - distances[index] < 10.0:
            continue
        radius = _turn_radius(edge[before], edge[index], edge[after])
        dx0, dz0 = edge[index][0] - edge[before][0], edge[index][1] - edge[before][1]
        dx1, dz1 = edge[after][0] - edge[index][0], edge[after][1] - edge[index][1]
        turn = dx0 * dz1 - dz0 * dx1
        inner_side = "right" if turn > 0 else "left"
        if radius < params.total_width_m and side == inner_side:
            tight_segments.update((index-1, index))
    faces: list[tuple[int, int, int, int]] = []
    reversed_segments: set[int] = set()
    for index in range(len(stations) - 1):
        midpoint = (distances[index] + distances[index + 1]) / 2
        if index in tight_segments or any(start <= midpoint <= end for start, end in clips):
            continue
        # A surviving miter can still fold at the end of a clipped inner loop.
        # Drop the whole station span if its outer edge runs against the road.
        road_dx, road_dz = edge[index + 1][0] - edge[index][0], edge[index + 1][1] - edge[index][1]
        outer_dx = stations[index + 1][3][0] - stations[index][3][0]
        outer_dz = stations[index + 1][3][1] - stations[index][3][1]
        if road_dx * outer_dx + road_dz * outer_dz <= 0:
            reversed_segments.add(index)
            continue
        stride = 4
        row = index * stride
        next_row = (index + 1) * stride
        vertices = [point for station in stations for point in station]
        for j in range(stride - 1):
            face = (row + j, next_row + j, next_row + j + 1, row + j + 1)
            a, b, c = (vertices[i] for i in face[:3])
            # Convert x/z/y storage to scene x/y/z; this is the y component
            # of the full 3D cross product, as used by one-sided materials.
            up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])
            faces.append(face if up > 0 else tuple(reversed(face)))

    return {
        "section": "B",
        "frame": "local_x_z_y",
        "points_per_station": 4,
        "parameters": {
            "flat_width_m": params.flat_width_m,
            "slope_width_m": params.slope_width_m,
            "toe_offset_m": params.toe_offset_m,
            "drop_m": params.drop_m,
            "total_width_m": params.total_width_m,
            "sand_width_m": params.sand_width_m,
        },
        "width": params.total_width_m,
        "flat_width": params.flat_width_m,
        "slope_width": params.slope_width_m,
        "sand_width": params.sand_width_m,
        "stations": stations,
        "vertices": [point for station in stations for point in station],
        "faces": faces,
        "clipped_intervals_m": clips,
        "curvature_clipped_length_m": sum(math.hypot(edge[i+1][0]-edge[i][0], edge[i+1][1]-edge[i][1]) for i in tight_segments),
        "reversed_clipped_length_m": sum(math.hypot(edge[i+1][0]-edge[i][0], edge[i+1][1]-edge[i][1]) for i in reversed_segments),
        "estimated": [
            "Tie-ins outside the 24 m owner section require verified ground samples.",
            "Clipping limits must come from verified ramp, structure, drainage, or ROW geometry.",
        ],
    }


def section_b_preview(parameters: SectionBParameters | None = None) -> dict:
    """Return a generic local preview; it is not project geometry."""
    mesh = build_section_b([(0.0, 0.0, 0.0), (10.0, 0.0, 0.0)], side="left", parameters=parameters)
    return {"section": "B", "parameters": {"total_width_m": mesh["width"],
            "flat_width_m": mesh["flat_width"],
            "slope_width_m": mesh["slope_width"], "sand_width_m": mesh["sand_width"]},
            "mesh": mesh}


def inspect_local_frame(road_edge: Sequence[Point], layer_edge: Sequence[Point], *, tolerance_m: float = 5.0) -> dict:
    """Flag the two rev-28 failure classes without asserting any real level.

    This comparison deliberately operates only on matching local samples.  It
    finds a common vertical datum shift and a reversal of the local z axis; it
    does not decide which road or bridge elevation is correct.
    """
    if len(road_edge) != len(layer_edge) or len(road_edge) < 2:
        raise ValueError("Matching road and layer edges need the same two-or-more samples")
    vertical = [layer[2] - road[2] for road, layer in zip(road_edge, layer_edge)]
    errors: list[str] = []
    if abs(statistics.median(vertical)) > tolerance_m:
        errors.append("datum")
    rz = [point[1] for point in road_edge]
    lz = [point[1] for point in layer_edge]
    rmean, lmean = statistics.mean(rz), statistics.mean(lz)
    orientation = sum((a-rmean)*(b-lmean) for a, b in zip(rz, lz))
    if orientation < 0:
        errors.append("north_south")
    return {"valid": not errors, "errors": errors, "vertical_offset_m": statistics.median(vertical),
            "tolerance_m": tolerance_m, "estimated": "Tolerance is a local QA setting; it is not a surveyed level."}


def _read_points(path: Path) -> list[Point]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError("Input must be a JSON list of local [x, z, y] road-edge points")
    return [tuple(point) for point in data]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("preview", help="print a generic Section B preview")
    generate = sub.add_parser("generate", help="sweep Section B from local road-edge samples")
    generate.add_argument("input", type=Path)
    generate.add_argument("--side", choices=("left", "right"), required=True)
    generate.add_argument("--clip", action="append", default=[], metavar="START:END", help="verified station interval to omit")
    args = parser.parse_args()
    if args.command == "preview":
        print(json.dumps(section_b_preview(), indent=2))
    else:
        clips = []
        for value in args.clip:
            try:
                start, end = map(float, value.split(":", 1))
            except ValueError as exc:
                raise SystemExit("--clip must be START:END") from exc
            clips.append((start, end))
        print(json.dumps(build_section_b(_read_points(args.input), side=args.side, clipped_intervals_m=clips), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
