#!/usr/bin/env python3
"""Compare local self-hosted files against upstream sources without auto-overwriting."""
import difflib
import json
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = json.load(open(os.path.join(ROOT, "tools/upstream-manifest.json"), encoding="utf-8"))
UA = "Loon/1028 CFNetwork/3826.500.111.2.2 Darwin/24.4.0"

filter_kw = sys.argv[1].lower() if len(sys.argv) > 1 else ""

changed = 0
for rel, url in sorted(MANIFEST.items()):
    if not url or (filter_kw and filter_kw not in rel.lower()):
        continue
    local_path = os.path.join(ROOT, rel)
    if not os.path.exists(local_path):
        continue
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        remote_txt = urllib.request.urlopen(req, timeout=12).read().decode("utf-8", "replace")
    except Exception as e:
        print(f"[WARN] {rel}: upstream fetch failed ({e})")
        continue

    local_txt = open(local_path, encoding="utf-8").read()
    # Normalize self-hosted URL prefix back to upstream style only for noise-free structural comparison
    norm_remote = remote_txt
    for u_orig, r_dest in ((v, k) for k, v in MANIFEST.items() if not k.startswith("plugins/")):
        norm_remote = norm_remote.replace(
            u_orig, f"https://raw.githubusercontent.com/rmrf2020/loon-plugins/main/{r_dest}"
        )

    if local_txt.strip() != norm_remote.strip():
        changed += 1
        diff = list(
            difflib.unified_diff(
                local_txt.splitlines(),
                norm_remote.splitlines(),
                fromfile=f"local/{rel}",
                tofile=f"upstream/{rel}",
                lineterm="",
                n=2,
            )
        )
        print(f"\n=== DIFF: {rel} ({len(diff)} diff lines) ===")
        for line in diff[:40]:
            print(" ", line[:140])
        if len(diff) > 40:
            print(f"  ... ({len(diff) - 40} more lines; pass '{os.path.basename(rel)}' to inspect)")

print(f"\nSummary: {changed} file(s) differ from upstream (intentional local purifications included).")
