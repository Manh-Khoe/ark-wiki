#!/usr/bin/env python3
"""
ARK RE:CODE WEB HUB - MASTER DATA SEEDING SCRIPT
Reads data/characters.json, data/bonds.json, data/gears.json
and seeds them into Supabase master_characters, master_bonds, master_gears.
"""

import os
import sys
import json
import requests

# Reconfigure stdout for utf-8 on Windows
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

SUPABASE_URL = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "https://wmkgnfjxnwmshdbzqwql.supabase.co").rstrip("/")
SUPABASE_KEY = os.environ.get("NEXT_PUBLIC_SUPABASE_ANON_KEY", "sb_publishable_OpSe5auPsGQsYKirPIT7GQ_7guvhwcP")

REST_URL = f"{SUPABASE_URL}/rest/v1"
HEADERS = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json",
    "Prefer": "resolution=merge-duplicates,return=representation"
}

def seed_gears():
    path = os.path.join("data", "gears.json")
    if not os.path.exists(path):
        print(f"[SKIP] {path} not found.")
        return 0
    with open(path, "r", encoding="utf-8") as f:
        gears = json.load(f)

    payload = []
    for g in gears:
        payload.append({
            "id": g.get("id"),
            "name": g.get("name"),
            "requires": g.get("requires", 2),
            "icon": g.get("icon"),
            "local_icon": g.get("localIcon"),
            "effect": g.get("effect"),
        })

    url = f"{REST_URL}/master_gears"
    res = requests.post(url, headers=HEADERS, json=payload)
    if res.status_code in [200, 201]:
        print(f"[OK] Seeded {len(payload)} gears to master_gears successfully.")
        return len(payload)
    else:
        print(f"[WARN] master_gears HTTP {res.status_code}: {res.text[:150]}")
        return 0

def seed_bonds():
    path = os.path.join("data", "bonds.json")
    if not os.path.exists(path):
        print(f"[SKIP] {path} not found.")
        return 0
    with open(path, "r", encoding="utf-8") as f:
        bonds = json.load(f)

    payload = []
    for b in bonds:
        payload.append({
            "id": b.get("id"),
            "name": b.get("name"),
            "class": b.get("class"),
            "thumbnail_url": b.get("thumbnailUrl"),
        })

    url = f"{REST_URL}/master_bonds"
    res = requests.post(url, headers=HEADERS, json=payload)
    if res.status_code in [200, 201]:
        print(f"[OK] Seeded {len(payload)} bonds to master_bonds successfully.")
        return len(payload)
    else:
        print(f"[WARN] master_bonds HTTP {res.status_code}: {res.text[:150]}")
        return 0

def seed_characters():
    path = os.path.join("data", "characters.json")
    if not os.path.exists(path):
        print(f"[SKIP] {path} not found.")
        return 0
    with open(path, "r", encoding="utf-8") as f:
        chars = json.load(f)

    payload = []
    for c in chars:
        name = c.get("name", "")
        clean_name = name.lower().replace(" ", "-").replace("'", "")
        payload.append({
            "id": f"char-{clean_name}",
            "name": name,
            "element": c.get("element"),
            "role": c.get("role"),
            "avatar_url": c.get("avatarUrl"),
            "detail_url": c.get("detail_url"),
        })

    # Chunk into batches of 50 to avoid request size limits
    batch_size = 50
    total = 0
    url = f"{REST_URL}/master_characters"
    for i in range(0, len(payload), batch_size):
        batch = payload[i:i + batch_size]
        res = requests.post(url, headers=HEADERS, json=batch)
        if res.status_code in [200, 201]:
            total += len(batch)
        else:
            print(f"[WARN] master_characters batch {i} HTTP {res.status_code}: {res.text[:150]}")

    if total > 0:
        print(f"[OK] Seeded {total}/{len(payload)} characters to master_characters successfully.")
    return total

def main():
    print("=" * 60)
    print("ARK RE:CODE - SEEDING MASTER DATA TO SUPABASE")
    print(f"Target REST Endpoint: {REST_URL}")
    print("=" * 60)

    # Note: If tables do not exist yet in Supabase, run supabase_migration.sql in SQL Editor first.
    g_count = seed_gears()
    b_count = seed_bonds()
    c_count = seed_characters()

    print("-" * 60)
    if g_count > 0 and b_count > 0 and c_count > 0:
        print("[SUCCESS] All master tables have been seeded successfully!")
    else:
        print("[NOTE] If tables were not found (HTTP 404), execute 'supabase_migration.sql'")
        print("       in Supabase Dashboard -> SQL Editor first to create tables and RLS,")
        print("       which also automatically inserts all seed rows directly in 1 click!")

if __name__ == "__main__":
    main()
