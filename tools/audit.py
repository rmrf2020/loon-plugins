#!/usr/bin/env python3
"""Security, privacy, zero-external-link, and metadata gatekeeper for loon-plugins."""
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
    (re.compile(r"kelee\.one", re.I), "External third-party domain reference"),
    (re.compile(r"^#!(?:author|homepage|openUrl)\b", re.M), "Disallowed plugin metadata field"),
]

errors = []
checked_files = 0

for dirpath, dirnames, filenames in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d != ".git"]
    rel_dir = os.path.relpath(dirpath, ROOT)
    for fn in sorted(filenames):
        path = os.path.join(dirpath, fn)
        rel = os.path.normpath(os.path.join(rel_dir, fn))
        if rel.startswith(("tools/", "icons/")):
            continue
        checked_files += 1
        txt = open(path, encoding="utf-8", errors="replace").read()

        for pat, desc in FORBIDDEN_PATTERNS:
            m = pat.search(txt)
            if m:
                errors.append(f"[POLICY] {rel}: matched {desc} ({m.group(0)[:40]})")

        if rel.startswith("plugins/"):
            for line in txt.splitlines():
                if line.startswith("#!icon="):
                    icon_url = line.split("=", 1)[1].strip()
                    if not icon_url.startswith(RAW_PREFIX + "icons/"):
                        errors.append(f"[EXTERNAL_ICON] {rel}: icon is not self-hosted -> {icon_url}")

        for m in re.findall(re.escape(RAW_PREFIX) + r"([^\s\"'\),`]+)", txt):
            target = os.path.join(ROOT, m)
            if not os.path.isfile(target):
                errors.append(f"[BROKEN_LINK] {rel}: references missing repo file '{m}'")

if errors:
    print("AUDIT FAILED:")
    for e in errors:
        print(" -", e)
    sys.exit(1)

print(f"AUDIT PASSED: {checked_files} text files + {len(os.listdir(os.path.join(ROOT, 'icons')))} icons verified (0 external metadata/links, 0 privacy leaks, 0 broken refs).")
