#!/usr/bin/env python3
"""Apply the public sub-surface drainage layer onto any regional_ring_road.toxp on main.

Usage (after merging cursor/rr-subsurface into main, preserving whatever rev main has):
  python3 tools/rr_subsurface_apply.py --toxp projects/regional_ring_road.toxp --repo .
"""
from __future__ import annotations

import argparse
import hashlib
import json
import zipfile
from pathlib import Path


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--toxp", default="projects/regional_ring_road.toxp")
    ap.add_argument("--repo", default=".")
    args = ap.parse_args()

    repo = Path(args.repo)
    toxp = Path(args.toxp)
    gz_path = repo / "projects" / "rr" / "rr_subsurface.glb.gz"
    labels_path = repo / "projects" / "rr" / "rr_drainage_labels_504.json"
    sys_patch_path = repo / "projects" / "rr" / "rr_subsurface_system.json"

    gz_bytes = gz_path.read_bytes()
    labels_patch = json.loads(labels_path.read_text(encoding="utf-8"))
    sys_patch = json.loads(sys_patch_path.read_text(encoding="utf-8"))

    with zipfile.ZipFile(toxp, "r") as zf:
        entries = {n: zf.read(n) for n in zf.namelist()}

    project = json.loads(entries["project.json"])
    drainage = json.loads(entries["models/rr_drainage.json"])
    systems = json.loads(entries["models/systems.json"])

    # Merge any missing sub-surface labels (keeps existing labels untouched)
    existing_ids = {row[0] for row in drainage["labels"]}
    added = 0
    for row in labels_patch["labels"]:
        if row[0] not in existing_ids:
            drainage["labels"].append(row)
            existing_ids.add(row[0])
            added += 1
    if "F681-3153 sub-surface groups 21-24" not in drainage.get("src", ""):
        drainage["src"] = (drainage.get("src", "") + "; F681-3153 sub-surface groups 21-24").lstrip("; ")

    # Upsert subsurface system toggle and ext mapping
    item = sys_patch["item"]
    systems["items"] = [it for it in systems["items"] if it.get("id") != item["id"]] + [item]
    systems.setdefault("ext", {})[sys_patch["ext_key"]] = sys_patch["ext_value"]

    entries["models/rr_subsurface.glb.gz"] = gz_bytes
    entries["models/rr_drainage.json"] = json.dumps(drainage, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    entries["models/systems.json"] = json.dumps(systems, ensure_ascii=False, separators=(",", ":")).encode("utf-8")

    # Recompute SHA-256 hashes for updated entries (leave project rev untouched)
    files = project.setdefault("files", {})
    for k in ("models/rr_subsurface.glb.gz", "models/rr_drainage.json", "models/systems.json"):
        files[k] = hashlib.sha256(entries[k]).hexdigest()
    entries["project.json"] = json.dumps(project, ensure_ascii=False, indent=1).encode("utf-8")

    tmp = toxp.with_suffix(toxp.suffix + ".tmp")
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zo:
        zo.writestr("project.json", entries["project.json"])
        for n in sorted(entries.keys()):
            if n != "project.json":
                zo.writestr(n, entries[n])
    tmp.replace(toxp)
    print(f"Applied subsurface layer to {toxp}: labels_added={added}, total_labels={len(drainage['labels'])}")


if __name__ == "__main__":
    main()
