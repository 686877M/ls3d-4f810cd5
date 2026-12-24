#!/usr/bin/env python3
"""Build RR sub-surface drainage display geometry from a local DXF.

Raw CAD and the coordinate table stay outside this public repository.
Viewer frame: x = E - 682600, z = -(N - 809900), y = level - 315.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import math
import re
import struct
import zipfile
from pathlib import Path

import ezdxf

ORIGIN_E = 682600.0
ORIGIN_N = 809900.0
DATUM = 315.0
GROUPS = ("aaaaa", "aaaa", "asdasda", "sub surface")


def model_xyz(easting, northing, level):
    return (easting - ORIGIN_E, level - DATUM, -(northing - ORIGIN_N))


def attribs(insert):
    if not insert.attribs:
        return {}
    return {a.dxf.tag: a.dxf.text for a in insert.attribs}


def walk(doc, block, ox=0.0, oy=0.0, depth=0, acc=None):
    if acc is None:
        acc = {"nodes": [], "pipes": [], "labels": [], "bores": [], "spots_unused": []}
    if depth > 6:
        return acc
    for ent in block:
        kind = ent.dxftype()
        if kind == "INSERT":
            x = ox + ent.dxf.insert.x
            y = oy + ent.dxf.insert.y
            at = attribs(ent)
            if at.get("MH") and at.get("GL") and at.get("IL"):
                acc["nodes"].append({
                    "id": at["MH"].strip(),
                    "gl": float(at["GL"]),
                    "il": float(at["IL"]),
                    "e": x,
                    "n": y,
                })
            elif at.get("INV"):
                acc.setdefault("inv", []).append({"text": at["INV"], "e": x, "n": y})
            try:
                walk(doc, doc.blocks.get(ent.dxf.name), x, y, depth + 1, acc)
            except Exception:
                pass
        elif kind == "LWPOLYLINE":
            pts = [(ox + p[0], oy + p[1]) for p in ent.get_points("xy")]
            if ent.dxf.layer == "LIFT PART$0$Subsurface Network" and not ent.closed and len(pts) >= 2:
                acc["pipes"].append(pts)
            elif ent.closed and len(pts) >= 3:
                xs = [p[0] for p in pts]
                ys = [p[1] for p in pts]
                w = max(xs) - min(xs)
                h = max(ys) - min(ys)
                if 2.0 <= w <= 6.0 and 2.0 <= h <= 6.0:
                    acc["bores"].append({
                        "e": sum(xs) / len(xs),
                        "n": sum(ys) / len(ys),
                        "w": w,
                        "h": h,
                        "layer": ent.dxf.layer,
                    })
        elif kind == "TEXT":
            acc["labels"].append({
                "layer": ent.dxf.layer,
                "text": ent.dxf.text.strip(),
                "e": ox + ent.dxf.insert.x,
                "n": oy + ent.dxf.insert.y,
            })
    return acc


def plen(pts):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))


def nearest(items, e, n, key=lambda q: (q["e"], q["n"])):
    best = None
    best_d = 1e18
    for item in items:
        ie, inn = key(item)
        d = math.hypot(e - ie, n - inn)
        if d < best_d:
            best, best_d = item, d
    return best, best_d


def parse_len_slope(text):
    m = re.search(r"L=\s*([0-9.]+)\s*m.*?S=\s*([0-9.]+)\s*m/km", text)
    if not m:
        return None
    return float(m.group(1)), float(m.group(2))


def parse_dia(text):
    m = re.search(r"110|160", text)
    return int(m.group(0)) if m and ("mm" in text or "%%C" in text or "C" in text) else None


class Mesh:
    def __init__(self, name, color):
        self.name = name
        self.color = color
        self.pos = []
        self.idx = []

    def tri(self, a, b, c):
        i = len(self.pos)
        self.pos.extend((a, b, c))
        self.idx.extend((i, i + 1, i + 2))

    def quad(self, a, b, c, d):
        self.tri(a, b, c)
        self.tri(a, c, d)


def add_tube(mesh, points, radius, sides=8):
    if len(points) < 2 or radius <= 0:
        return
    rings = []
    for i, p in enumerate(points):
        if i == 0:
            dx, dy, dz = (points[1][k] - p[k] for k in range(3))
        elif i == len(points) - 1:
            dx, dy, dz = (p[k] - points[i - 1][k] for k in range(3))
        else:
            dx = points[i + 1][0] - points[i - 1][0]
            dy = points[i + 1][1] - points[i - 1][1]
            dz = points[i + 1][2] - points[i - 1][2]
        length = math.sqrt(dx * dx + dy * dy + dz * dz) or 1.0
        dx, dy, dz = dx / length, dy / length, dz / length
        hx, hy, hz = (0.0, 1.0, 0.0) if abs(dy) < 0.9 else (1.0, 0.0, 0.0)
        sx = dy * hz - dz * hy
        sy = dz * hx - dx * hz
        sz = dx * hy - dy * hx
        sl = math.sqrt(sx * sx + sy * sy + sz * sz) or 1.0
        sx, sy, sz = sx / sl, sy / sl, sz / sl
        tx = dy * sz - dz * sy
        ty = dz * sx - dx * sz
        tz = dx * sy - dy * sx
        ring = []
        for s in range(sides):
            ang = 2 * math.pi * s / sides
            ring.append((
                p[0] + radius * (math.cos(ang) * sx + math.sin(ang) * tx),
                p[1] + radius * (math.cos(ang) * sy + math.sin(ang) * ty),
                p[2] + radius * (math.cos(ang) * sz + math.sin(ang) * tz),
            ))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for s in range(sides):
            n = (s + 1) % sides
            mesh.quad(a[s], a[n], b[n], b[s])


def add_cylinder(mesh, x, y0, z, y1, radius, sides=10):
    if y1 < y0:
        y0, y1 = y1, y0
    bot, top = [], []
    for s in range(sides):
        ang = 2 * math.pi * s / sides
        bot.append((x + radius * math.cos(ang), y0, z + radius * math.sin(ang)))
        top.append((x + radius * math.cos(ang), y1, z + radius * math.sin(ang)))
    for s in range(sides):
        n = (s + 1) % sides
        mesh.quad(bot[s], bot[n], top[n], top[s])
        mesh.tri((x, y1, z), top[s], top[n])
        mesh.tri((x, y0, z), bot[n], bot[s])


def add_box(mesh, cx, cy, cz, sx, sy, sz):
    hx, hy, hz = sx / 2, sy / 2, sz / 2
    p = [
        (cx - hx, cy - hy, cz - hz), (cx + hx, cy - hy, cz - hz),
        (cx + hx, cy - hy, cz + hz), (cx - hx, cy - hy, cz + hz),
        (cx - hx, cy + hy, cz - hz), (cx + hx, cy + hy, cz - hz),
        (cx + hx, cy + hy, cz + hz), (cx - hx, cy + hy, cz + hz),
    ]
    faces = ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0))
    for a, b, c, d in faces:
        mesh.quad(p[a], p[b], p[c], p[d])


def write_glb(path, meshes):
    parts, views, accs, nodes, mesh_js, mats = [], [], [], [], [], []
    offset = 0

    def push(blob, target=None):
        nonlocal offset
        pad = (4 - len(blob) % 4) % 4
        views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(blob), **({"target": target} if target else {})})
        parts.append(blob + b"\x00" * pad)
        offset += len(blob) + pad
        return len(views) - 1

    for mesh in meshes:
        if not mesh.idx:
            continue
        raw = b"".join(struct.pack("<fff", *p) for p in mesh.pos)
        xs, ys, zs = zip(*mesh.pos)
        vacc = {
            "bufferView": push(raw, 34962),
            "componentType": 5126,
            "count": len(mesh.pos),
            "type": "VEC3",
            "min": [min(xs), min(ys), min(zs)],
            "max": [max(xs), max(ys), max(zs)],
        }
        accs.append(vacc)
        iblob = b"".join(struct.pack("<I", i) for i in mesh.idx)
        accs.append({"bufferView": push(iblob, 34963), "componentType": 5125, "count": len(mesh.idx), "type": "SCALAR"})
        mats.append({
            "name": mesh.name,
            "pbrMetallicRoughness": {"baseColorFactor": list(mesh.color) + [1], "metallicFactor": 0, "roughnessFactor": 0.7},
            "doubleSided": True,
        })
        mesh_js.append({"name": mesh.name, "primitives": [{
            "attributes": {"POSITION": len(accs) - 2},
            "indices": len(accs) - 1,
            "material": len(mats) - 1,
        }]})
        nodes.append({"name": mesh.name, "mesh": len(mesh_js) - 1})
    blob = b"".join(parts)
    gltf = {
        "asset": {"version": "2.0", "generator": "rr_subsurface"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": mesh_js,
        "materials": mats,
        "accessors": accs,
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    js = json.dumps(gltf, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    blob += b"\x00" * ((4 - len(blob) % 4) % 4)
    header = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(js) + 8 + len(blob))
    path.write_bytes(header + struct.pack("<I4s", len(js), b"JSON") + js + struct.pack("<I4s", len(blob), b"BIN\x00") + blob)


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def extract(dxf_path):
    doc = ezdxf.readfile(dxf_path)
    nodes, pipes, labels, bores, invs = [], [], [], [], []
    for name in GROUPS:
        acc = walk(doc, doc.blocks.get(name))
        nodes.extend(acc["nodes"])
        pipes.extend(acc["pipes"])
        labels.extend(acc["labels"])
        bores.extend(acc["bores"])
        invs.extend(acc.get("inv") or [])
    # unique boreholes by centre
    uniq = []
    for bore in bores:
        if all(math.hypot(bore["e"] - u["e"], bore["n"] - u["n"]) > 1.0 for u in uniq):
            uniq.append(bore)
    bore_labels = [lb for lb in labels if lb["text"].startswith("Borehole-")]
    for bore in uniq:
        lab, dist = nearest(bore_labels, bore["e"], bore["n"]) if bore_labels else (None, None)
        bore["id"] = lab["text"] if lab and dist < 40 else "borehole-unlabelled"
        bore["label_dist_m"] = None if dist is None else round(dist, 2)
    spots = []
    for pt in doc.modelspace().query("POINT"):
        spots.append({"e": pt.dxf.location.x, "n": pt.dxf.location.y, "z": pt.dxf.location.z})
    symbols = []
    for ins in doc.modelspace().query("INSERT"):
        if ins.dxf.name == "A$C57186334":
            symbols.append({"e": ins.dxf.insert.x, "n": ins.dxf.insert.y})
    sheets = []
    for layout in doc.layouts:
        if layout.name == "Model":
            continue
        scale = None
        for ent in layout:
            if ent.dxftype() in ("TEXT", "MTEXT"):
                text = ent.dxf.text if ent.dxftype() == "TEXT" else ent.text
                if re.fullmatch(r"1:\d+", text.strip()):
                    scale = text.strip()
        sheets.append({"name": layout.name, "scale": scale})
    dia_labels = []
    len_labels = []
    for lb in labels:
        dia = parse_dia(lb["text"])
        if dia:
            dia_labels.append({**lb, "dia": dia})
        parsed = parse_len_slope(lb["text"])
        if parsed:
            len_labels.append({**lb, "length_m": parsed[0], "slope_m_per_km": parsed[1]})
    def dist_to_pipe(pts, e, n):
        best = 1e18
        for a, b in zip(pts, pts[1:]):
            vx, vy = b[0] - a[0], b[1] - a[1]
            L2 = vx * vx + vy * vy
            t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((e - a[0]) * vx + (n - a[1]) * vy) / L2))
            best = min(best, math.hypot(e - (a[0] + t * vx), n - (a[1] + t * vy)))
        return best

    def assign(labels, limit):
        pairs = []
        for i, pts in enumerate(pipes):
            for j, lab in enumerate(labels):
                dist = dist_to_pipe(pts, lab["e"], lab["n"])
                if dist <= limit:
                    pairs.append((dist, i, j))
        pairs.sort()
        taken_p, taken_l, out = set(), set(), {}
        for dist, i, j in pairs:
            if i in taken_p or j in taken_l:
                continue
            taken_p.add(i)
            taken_l.add(j)
            out[i] = labels[j]
        return out

    dia_for = assign(dia_labels, 18)
    len_for = assign(len_labels, 18)
    built = []
    for i, pts in enumerate(pipes):
        dia_item = dia_for.get(i)
        len_item = len_for.get(i)
        start, sd = nearest(nodes, pts[0][0], pts[0][1])
        end, ed = nearest(nodes, pts[-1][0], pts[-1][1])
        geom = plen(pts)
        rec = {
            "pts": pts,
            "geom_m": geom,
            "dia_mm": dia_item["dia"] if dia_item else None,
            "label_m": len_item["length_m"] if len_item else None,
            "slope_m_per_km": len_item["slope_m_per_km"] if len_item else None,
            "start_id": start["id"] if start and sd < 8 else None,
            "end_id": end["id"] if end and ed < 8 else None,
            "il0": start["il"] if start and sd < 8 else None,
            "il1": end["il"] if end and ed < 8 else None,
        }
        if rec["il0"] is None and rec["il1"] is not None and rec["slope_m_per_km"] is not None:
            rec["il0"] = rec["il1"] + rec["slope_m_per_km"] * geom / 1000.0
            rec["il_estimated"] = "one end from labelled slope"
        elif rec["il1"] is None and rec["il0"] is not None and rec["slope_m_per_km"] is not None:
            rec["il1"] = rec["il0"] - rec["slope_m_per_km"] * geom / 1000.0
            rec["il_estimated"] = "one end from labelled slope"
        built.append(rec)
    return {
        "nodes": nodes,
        "pipes": built,
        "bores": uniq,
        "spots": spots,
        "symbols": symbols,
        "sheets": sheets,
        "len_labels": len_labels,
        "invs": invs,
        "bore_labels": bore_labels,
    }


def build_meshes(data):
    pipe110 = Mesh("pipe_110", (0.15, 0.45, 0.75))
    pipe160 = Mesh("pipe_160", (0.10, 0.28, 0.55))
    pipe_unk = Mesh("pipe_diameter_unread", (0.45, 0.45, 0.45))
    clean = Mesh("cleanouts", (0.85, 0.55, 0.15))
    bore = Mesh("boreholes", (0.55, 0.25, 0.15))
    skipped = []
    for pipe in data["pipes"]:
        if pipe["il0"] is None or pipe["il1"] is None or pipe["dia_mm"] is None:
            skipped.append(pipe)
            continue
        target = pipe110 if pipe["dia_mm"] == 110 else pipe160
        pts3 = []
        n = max(len(pipe["pts"]) - 1, 1)
        dist = [0.0]
        for a, b in zip(pipe["pts"], pipe["pts"][1:]):
            dist.append(dist[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        total = dist[-1] or 1.0
        for (e, north), d in zip(pipe["pts"], dist):
            il = pipe["il0"] + (pipe["il1"] - pipe["il0"]) * (d / total)
            pts3.append(model_xyz(e, north, il))
        add_tube(target, pts3, pipe["dia_mm"] / 2000.0)
    for node in data["nodes"]:
        x, y_gl, z = model_xyz(node["e"], node["n"], node["gl"])
        y_il = node["il"] - DATUM
        # Plan symbol radius read from the clean-out block circles (0.78 m).
        add_cylinder(clean, x, y_il, z, y_gl, 0.78)
    spots = data["spots"]
    for bore_item in data["bores"]:
        spot, dist = nearest(spots, bore_item["e"], bore_item["n"]) if spots else (None, None)
        if spot and dist < 30:
            level = spot["z"]
            bore_item["level"] = level
            bore_item["level_src"] = "nearest spot level"
            bore_item["level_dist_m"] = round(dist, 2)
        else:
            bore_item["level"] = None
            bore_item["level_src"] = "no spot level within 30 m"
            continue
        x, y, z = model_xyz(bore_item["e"], bore_item["n"], level)
        add_box(bore, x, y, z, bore_item["w"], 0.4, bore_item["h"])
    return [pipe110, pipe160, clean, bore], skipped


def update_toxp(repo, glb_gz, drainage, systems, project):
    toxp = repo / "projects" / "regional_ring_road.toxp"
    tmp = toxp.with_suffix(".toxp.tmp")
    replace = {
        "models/rr_drainage.json": json.dumps(drainage, ensure_ascii=False, separators=(",", ":")).encode(),
        "models/systems.json": json.dumps(systems, ensure_ascii=False, separators=(",", ":")).encode(),
        "project.json": json.dumps(project, ensure_ascii=False, separators=(",", ":")).encode(),
        "models/rr_subsurface.glb.gz": glb_gz,
    }
    with zipfile.ZipFile(toxp, "r") as zin, zipfile.ZipFile(tmp, "w") as zout:
        seen = set()
        for info in zin.infolist():
            data = replace.get(info.filename, zin.read(info.filename))
            zout.writestr(info, data)
            seen.add(info.filename)
        for name, data in replace.items():
            if name not in seen:
                zout.writestr(name, data)
    tmp.replace(toxp)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dxf", required=True)
    ap.add_argument("--repo", required=True)
    ap.add_argument("--private-out", required=True)
    args = ap.parse_args()
    repo = Path(args.repo)
    private = Path(args.private_out)
    private.mkdir(parents=True, exist_ok=True)
    data = extract(args.dxf)
    (private / "coordinate_table.json").write_text(json.dumps({
        "nodes": data["nodes"],
        "bores": data["bores"],
        "spots": data["spots"],
        "pipes": [{k: v for k, v in p.items() if k != "pts"} | {"pts": p["pts"]} for p in data["pipes"]],
    }, ensure_ascii=False, indent=2))
    meshes, skipped = build_meshes(data)
    glb_path = private / "rr_subsurface.glb"
    write_glb(glb_path, meshes)
    gz_path = repo / "projects" / "rr" / "rr_subsurface.glb.gz"
    with gzip.open(gz_path, "wb", compresslevel=9) as gz:
        gz.write(glb_path.read_bytes())
    digest = sha256(gz_path)

    toxp = repo / "projects" / "regional_ring_road.toxp"
    with zipfile.ZipFile(toxp) as zf:
        drainage = json.loads(zf.read("models/rr_drainage.json"))
        systems = json.loads(zf.read("models/systems.json"))
        project = json.loads(zf.read("project.json"))
    existing_ids = {row[0] for row in drainage["labels"]}
    added = 0
    skipped_dup = []
    for node in data["nodes"]:
        if node["id"] in existing_ids:
            skipped_dup.append(node["id"])
            continue
        x, y, z = model_xyz(node["e"], node["n"], node["gl"])
        drainage["labels"].append([node["id"], round(x, 3), round(y, 3), round(z, 3), node["gl"], node["il"], "co"])
        existing_ids.add(node["id"])
        added += 1
    drainage["src"] = drainage.get("src", "") + "; F681-3153 sub-surface groups 21-24"
    item = {
        "id": "subsurface",
        "ar": "الصرف تحت السطحي",
        "en": "Sub-surface drainage",
        "models": ["models/rr_subsurface.glb"],
        "groups": ["sew"],
        "on": False,
        "info": "models/rr_drainage.json",
    }
    systems["items"] = [it for it in systems["items"] if it.get("id") != "subsurface"] + [item]
    systems.setdefault("ext", {})["models/rr_subsurface.glb"] = f"projects/rr/rr_subsurface.glb.gz?h={digest[:12]}"
    project.setdefault("files", {})["models/rr_drainage.json"] = hashlib.sha256(
        json.dumps(drainage, ensure_ascii=False, separators=(",", ":")).encode()
    ).hexdigest()
    project["files"]["models/systems.json"] = hashlib.sha256(
        json.dumps(systems, ensure_ascii=False, separators=(",", ":")).encode()
    ).hexdigest()
    update_toxp(repo, gz_path.read_bytes(), drainage, systems, project)

    ids = [n["id"] for n in data["nodes"]]
    summary = {
        "cleanouts": len(data["nodes"]),
        "cleanout_ids": ids,
        "symbols": len(data["symbols"]),
        "pipes": len(data["pipes"]),
        "pipe_geom_m": round(sum(p["geom_m"] for p in data["pipes"]), 2),
        "labelled_pipes": len(data["len_labels"]),
        "labelled_length_m": round(sum(p["length_m"] for p in data["len_labels"]), 2),
        "dia_110": sum(1 for p in data["pipes"] if p["dia_mm"] == 110),
        "dia_160": sum(1 for p in data["pipes"] if p["dia_mm"] == 160),
        "dia_unread": sum(1 for p in data["pipes"] if p["dia_mm"] is None),
        "slope_unread": sum(1 for p in data["pipes"] if p["slope_m_per_km"] is None),
        "il_both_ends": sum(1 for p in data["pipes"] if p["start_id"] and p["end_id"]),
        "bores": [{"id": b["id"], "w": round(b["w"], 2), "level_src": b.get("level_src")} for b in data["bores"]],
        "bore_labels": [b["text"] for b in data["bore_labels"]],
        "spots": len(data["spots"]),
        "sheets": data["sheets"],
        "labels_added": added,
        "duplicate_ids_skipped": skipped_dup,
        "pipes_not_meshed": len(skipped),
        "gz_bytes": gz_path.stat().st_size,
        "gz_sha256": digest,
        "inv": data["invs"],
    }
    (private / "extract_summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2))
    print(json.dumps({k: summary[k] for k in summary if k != "cleanout_ids"}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
