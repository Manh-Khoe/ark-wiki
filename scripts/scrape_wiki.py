#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Ark Re:Code Wiki Scraper for Bonds and Gears
URLs:
  - Bonds: https://arkrecodewiki.miraheze.org/wiki/Bonds
  - Gears: https://arkrecodewiki.miraheze.org/wiki/Equipment_Stats
Outputs:
  - data/bonds.json
  - data/gears.json
"""

import json
import os
import re
import sys
import requests
from bs4 import BeautifulSoup

# Ensure UTF-8 output on Windows consoles
if sys.stdout.encoding != "utf-8":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass


HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
}

BASE_WIKI = "https://arkrecodewiki.miraheze.org"
BONDS_URL = f"{BASE_WIKI}/wiki/Bonds"
GEARS_URL = f"{BASE_WIKI}/wiki/Equipment_Stats"
API_URL = f"{BASE_WIKI}/w/api.php"


def fetch_page_html(wiki_url: str, page_title: str) -> str:
    """
    Fetch HTML from Wiki URL. If direct access encounters HTTP 403 / Cloudflare check,
    fallback to MediaWiki parse API to retrieve the exact parsed page HTML.
    """
    print(f"[*] Fetching: {wiki_url} ...")
    try:
        resp = requests.get(wiki_url, headers=HEADERS, timeout=15)
        if resp.status_code == 200 and len(resp.text) > 2000 and "Just a moment..." not in resp.text:
            return resp.text
        print(f"[-] Direct access returned status {resp.status_code}. Using MediaWiki API for '{page_title}'...")
    except Exception as e:
        print(f"[-] Direct connection error: {e}. Using MediaWiki API fallback...")

    # MediaWiki Action API fallback
    params = {
        "action": "parse",
        "page": page_title,
        "format": "json",
        "prop": "text",
    }
    api_headers = {
        "User-Agent": "ArkRecodeHubBot/1.0 (https://github.com/ark-wiki; admin@arkhub.local)"
    }
    api_resp = requests.get(API_URL, params=params, headers=api_headers, timeout=20)
    api_resp.raise_for_status()
    data = api_resp.json()
    if "parse" in data and "text" in data["parse"]:
        return data["parse"]["text"]["*"]
    raise RuntimeError(f"Could not retrieve HTML for page: {page_title}")


def slugify(text: str) -> str:
    """Convert text to URL/ID friendly slug."""
    text = text.lower().strip()
    text = re.sub(r"[^\w\s-]", "", text)
    text = re.sub(r"[\s_-]+", "-", text)
    return text.strip("-")


def scrape_gears() -> list:
    """
    Scrape Gears Set Effects table from Equipment_Stats.
    Table headers: ['Name', 'Icon', 'Requires', 'Effect', 'Obtain']
    """
    html = fetch_page_html(GEARS_URL, "Equipment_Stats")
    soup = BeautifulSoup(html, "html.parser")

    gears = []
    # Find table with 'Set Effects' or matching headers
    target_table = None
    for table in soup.find_all("table"):
        headers = [th.get_text(strip=True) for th in table.find_all("th")]
        if "Requires" in headers and "Effect" in headers:
            target_table = table
            break

    if not target_table:
        # Fallback to first table
        all_tables = soup.find_all("table")
        if all_tables:
            target_table = all_tables[0]

    if not target_table:
        raise RuntimeError("No Set Effects table found in Equipment_Stats page.")

    rows = target_table.find_all("tr")
    for tr in rows[1:]:
        tds = tr.find_all(["td", "th"])
        if len(tds) < 4:
            continue

        name = tds[0].get_text(strip=True)
        if not name or name.lower() == "name":
            continue

        img_tag = tds[1].find("img")
        icon_url = ""
        if img_tag:
            icon_url = img_tag.get("src", "")
            if icon_url.startswith("//"):
                icon_url = "https:" + icon_url
            elif icon_url.startswith("/"):
                icon_url = BASE_WIKI + icon_url

        requires_text = tds[2].get_text(strip=True)
        try:
            requires = int(re.search(r"\d+", requires_text).group())
        except Exception:
            requires = 2

        # Extract effect text and keep strictly in English
        effect = tds[3].get_text(" ", strip=True)
        effect = re.sub(r"\s+", " ", effect).strip()

        gear_id = f"gear-{slugify(name)}"
        local_icon = f"/icons/gears/{slugify(name)}.png"

        gears.append({
            "id": gear_id,
            "name": name,
            "requires": requires,
            "icon": icon_url or local_icon,
            "localIcon": local_icon,
            "effect": effect,
        })

    print(f"[OK] Scraped {len(gears)} Gear Sets.")
    return gears


def scrape_bonds() -> list:
    """
    Scrape Bonds gallery by class from Bonds page.
    Classes: Defender, Caster, Warrior, Vanguard, Sniper, Medic, Any
    """
    html = fetch_page_html(BONDS_URL, "Bonds")
    soup = BeautifulSoup(html, "html.parser")

    bonds = []
    seen_ids = set()

    # The Bonds page renders 7 tab panels with classes
    panels = soup.find_all("div", class_="oo-ui-tabPanelLayout")

    if not panels:
        # Fallback: look for gallerybox directly
        panels = [soup]

    for panel in panels:
        class_name = panel.get("id") or panel.get("aria-labelledby") or "Any"
        class_name = class_name.strip()
        if class_name not in ["Defender", "Caster", "Warrior", "Vanguard", "Sniper", "Medic", "Any"]:
            # Check data-ooui attribute
            data_ooui = panel.get("data-ooui", "")
            for c in ["Defender", "Caster", "Warrior", "Vanguard", "Sniper", "Medic", "Any"]:
                if f'"{c}"' in data_ooui:
                    class_name = c
                    break

        boxes = panel.find_all("li", class_="gallerybox")
        for box in boxes:
            gallerytext = box.find("div", class_="gallerytext")
            if not gallerytext:
                continue

            a_tag = gallerytext.find("a")
            if not a_tag:
                continue

            bond_name = a_tag.get_text(strip=True)
            if not bond_name:
                continue

            img_tag = box.find("img")
            thumb_url = ""
            if img_tag:
                thumb_url = img_tag.get("src", "")
                if thumb_url.startswith("//"):
                    thumb_url = "https:" + thumb_url
                elif thumb_url.startswith("/"):
                    thumb_url = BASE_WIKI + thumb_url

            bond_id = f"bond-{slugify(bond_name)}"

            # Prevent duplicate entries
            if bond_id in seen_ids:
                continue
            seen_ids.add(bond_id)

            bonds.append({
                "id": bond_id,
                "name": bond_name,
                "class": class_name if class_name in ["Defender", "Caster", "Warrior", "Vanguard", "Sniper", "Medic", "Any"] else "Any",
                "thumbnailUrl": thumb_url,
            })

    print(f"[OK] Scraped {len(bonds)} Bonds.")
    return bonds


def main():
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    data_dir = os.path.join(root_dir, "data")
    os.makedirs(data_dir, exist_ok=True)

    gears_file = os.path.join(data_dir, "gears.json")
    bonds_file = os.path.join(data_dir, "bonds.json")

    print("[*] Starting Wiki scraping for Ark Re:Code Web Hub...")

    # 1. Scrape Gears
    gears_data = scrape_gears()
    with open(gears_file, "w", encoding="utf-8") as f:
        json.dump(gears_data, f, ensure_ascii=False, indent=2)
    print(f"[OK] Saved {len(gears_data)} gears to: {gears_file}")

    # 2. Scrape Bonds
    bonds_data = scrape_bonds()
    with open(bonds_file, "w", encoding="utf-8") as f:
        json.dump(bonds_data, f, ensure_ascii=False, indent=2)
    print(f"[OK] Saved {len(bonds_data)} bonds to: {bonds_file}")


if __name__ == "__main__":
    main()
