#!/usr/bin/env python3
"""Security, privacy, and link-integrity gatekeeper for loon-plugins."""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_PREFIX = "https://raw.githubusercontent.com/rmrf2020/loon-plugins/main/"

FORBIDDEN_PATTERNS = [
    (re.compile(r"gh[pousr]_[A-Za-z0-9_]{20,}"), "GitHub token"),
    (re.compile(r"sk-[A-Za-z0-9]{20,}"), "API secret key"),
    (re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"), "PEM/OpenSSH private key"),
    (re.compile(r"private-key\s*=\s*[\"']?[A-Za-z0-9+/]{30,}="), "WireGuard private key"),
    (re.compile(r"\b(?:192\.168|10\.76)\.\d{1,3}\.\d{1,3}\b"), "Private LAN/VPN IP address"),
    (re.compile(r"\b_0x[0-9a-fA-F]{4,}\b"), "Hex-obfuscated JS identifier (_0x...)"),
]

errors = []
checked_files = 0

for dirpath, dirnames, filenames in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d != ".git"]
    rel_dir = os.path.relpath(dirpath, ROOT)
    for fn in sorted(filenames):
        path = os.path.join(dirpath, fn)
        rel = os.path.normpath(os.path.join(rel_dir, fn))
        if rel.startswith("tools/"):
            continue
        checked_files += 1
        txt = open(path, encoding="utf-8", errors="replace").read()

        # 1. Privacy & secret patterns
        for pat, desc in FORBIDDEN_PATTERNS:
            m = pat.search(txt)
            if m:
                errors.append(f"[SECRET/PRIVACY] {rel}: matched {desc} ({m.group(0)[:32]})")

        # 2. Ensure no active runtime dependency on kelee.one remains in plugins/, scripts/, jq/
        if rel.startswith(("plugins/", "scripts/", "jq/")):
            for i, line in enumerate(txt.splitlines(), 1):
                s = line.strip()
                if s.startswith("#"):
                    continue
                if "kelee.one" in s:
                    errors.append(f"[UNPINNED_KELEE] {rel}:L{i}: active reference to kelee.one -> {s[:100]}")

        # 3. Verify all self-hosted raw.githubusercontent.com links resolve to real files in this repo
        for m in re.findall(re.escape(RAW_PREFIX) + r"([^\s\"'\),`]+)", txt):
            target = os.path.join(ROOT, m)
            if not os.path.isfile(target):
                errors.append(f"[BROKEN_LINK] {rel}: references missing repo file '{m}'")

if errors:
    print("AUDIT FAILED:")
    for e in errors:
        print(" -", e)
    sys.exit(1)

print(f"AUDIT PASSED: {checked_files} files verified (0 privacy leaks, 0 unpinned kelee.one runtime refs, 0 broken links).")
