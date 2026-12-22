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
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Iterable, Sequence


Point = tuple[float, float, float]  # x, z, y (local scene frame)


@dataclass(frozen=True)
class SectionBParameters:
    """Owner-decided geometry.  The toe level is relative to each edge point."""

    slope_width_m: float = 3.0
    drop_m: float = 1.0
    total_width_m: float = 25.0
    # This is a validation tolerance, not a road or bridge level.
    frame_tolerance_m: float = 5.0

    @property
    def sand_width_m(self) -> float:
        return self.total_width_m - self.slope_width_m


def _normal(points: Sequence[Point], index: int, side: str) -> tuple[float, float]:
    """Return a horizontal unit normal in x/z for the requested road side."""
    if len(points) < 2:
        raise ValueError("A road edge needs at least two local-frame samples")
    before = points[max(0, index - 1)]
    after = points[min(len(points) - 1, index + 1)]
    dx, dz = after[0] - before[0], after[1] - before[1]
    length = math.hypot(dx, dz)
    if length == 0:
        raise ValueError("Road-edge samples must not repeat at a station")
    left = (-dz / length, dx / length)
    if side == "left":
        return left
    if side == "right":
        return (-left[0], -left[1])
    raise ValueError("side must be 'left' or 'right'")


def _station_distances(points: Sequence[Point]) -> list[float]:
    distances = [0.0]
    for a, b in zip(points, points[1:]):
        distances.append(distances[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    return distances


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
    if params.slope_width_m <= 0 or params.total_width_m <= params.slope_width_m:
        raise ValueError("Section B requires positive 3 m slope and remaining sand width")
    edge = [tuple(map(float, point)) for point in road_edge]
    distances = _station_distances(edge)
    clips = tuple((min(a, b), max(a, b)) for a, b in clipped_intervals_m)

    stations: list[list[Point]] = []
    for index, (x, z, y) in enumerate(edge):
        nx, nz = _normal(edge, index, side)
        toe_y = y - params.drop_m
        stations.append([
            (x, z, y),
            (x + nx * params.slope_width_m, z + nz * params.slope_width_m, toe_y),
            (x + nx * params.total_width_m, z + nz * params.total_width_m, toe_y),
        ])

    faces: list[tuple[int, int, int, int]] = []
    for index in range(len(stations) - 1):
        midpoint = (distances[index] + distances[index + 1]) / 2
        if any(start <= midpoint <= end for start, end in clips):
            continue
        row = index * 3
        next_row = (index + 1) * 3
        faces.extend(((row, next_row, next_row + 1, row + 1),
                      (row + 1, next_row + 1, next_row + 2, row + 2)))

    return {
        "section": "B",
        "frame": "local_x_z_y",
        "parameters": {
            "slope_width_m": params.slope_width_m,
            "drop_m": params.drop_m,
            "total_width_m": params.total_width_m,
            "sand_width_m": params.sand_width_m,
        },
        "width": params.total_width_m,
        "slope_width": params.slope_width_m,
        "sand_width": params.sand_width_m,
        "stations": stations,
        "faces": faces,
        "clipped_intervals_m": clips,
        "estimated": [
            "Tie-ins outside the 25 m owner section require verified ground samples.",
            "Clipping limits must come from verified ramp, structure, drainage, or ROW geometry.",
        ],
    }


def section_b_preview(parameters: SectionBParameters | None = None) -> dict:
    """Return a generic local preview; it is not project geometry."""
    mesh = build_section_b([(0.0, 0.0, 0.0), (10.0, 0.0, 0.0)], side="left", parameters=parameters)
    return {"section": "B", "parameters": {"total_width_m": mesh["width"],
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
    road_delta = road_edge[-1][1] - road_edge[0][1]
    layer_delta = layer_edge[-1][1] - layer_edge[0][1]
    if road_delta and layer_delta and road_delta * layer_delta < 0:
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
    args = parser.parse_args()
    if args.command == "preview":
        print(json.dumps(section_b_preview(), indent=2))
    else:
        print(json.dumps(build_section_b(_read_points(args.input), side=args.side), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
