#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Ark Re:Code Wiki - 2-Tier Character Scraper
Cào danh sách nhân vật từ Wiki (https://arkrecodewiki.miraheze.org/wiki/Members)
và trích xuất chi tiết Vai trò (Class/Role) từ từng trang chi tiết.
Xuất kết quả ra data/characters.json.
"""

import sys
import os
import re
import json
import time
import requests
from bs4 import BeautifulSoup

# Thiết lập encoding UTF-8 cho console Windows
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

BASE_URL = "https://arkrecodewiki.miraheze.org"
MEMBERS_URL = f"{BASE_URL}/wiki/Members"
OUTPUT_FILE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "data",
    "characters.json",
)

ELEMENT_TABS = ["Flame", "Water", "Nature", "Light", "Dark"]

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

def clean_class_role(raw_text: str) -> str:
    """
    Làm sạch chuỗi Class/Role:
    Bỏ cung hoàng đạo trong ngoặc đơn, ví dụ: 'Defender (Aries)' -> 'Defender'
    """
    if not raw_text:
        return "Unknown"
    # Xóa nội dung trong ngoặc đơn (cung hoàng đạo)
    cleaned = re.sub(r"\(.*?\)", "", raw_text).strip()
    # Lấy từ đầu tiên đại diện cho role (Defender, Warrior, Vanguard, Caster, Healer...)
    parts = cleaned.split()
    return parts[0] if parts else "Unknown"

def scrape_tier_1_members(session: requests.Session) -> list:
    """
    LỚP 1: Cào trang tổng hợp (Members)
    Lặp qua các tab Hệ (Flame, Water, Nature, Light, Dark).
    Trích xuất: name, avatarUrl, element, detail_url.
    """
    print(f"\n[LỚP 1] Đang tải trang danh sách tổng hợp: {MEMBERS_URL}")
    try:
        response = session.get(MEMBERS_URL, headers=HEADERS, timeout=20)
        response.raise_for_status()
    except Exception as e:
        print(f"[!] Lỗi khi truy cập trang tổng hợp: {e}")
        return []

    soup = BeautifulSoup(response.text, "html.parser")
    characters = []
    seen_urls = set()

    for element_id in ELEMENT_TABS:
        tab_section = soup.find("div", id=element_id)
        if not tab_section:
            print(f"[-] Không tìm thấy tab hệ: {element_id}")
            continue

        boxes = tab_section.find_all(class_="gallerybox")
        print(f"[+] Hệ {element_id:6}: Tìm thấy {len(boxes)} nhân vật")

        for box in boxes:
            try:
                # 1. Trích xuất Tên và Link trang chi tiết
                text_div = box.find("div", class_="gallerytext")
                thumb_div = box.find("div", class_="thumb")

                link_tag = None
                if text_div and text_div.find("a"):
                    link_tag = text_div.find("a")
                elif thumb_div and thumb_div.find("a"):
                    link_tag = thumb_div.find("a")

                if not link_tag:
                    continue

                name = link_tag.get_text(strip=True) or link_tag.get("title", "").strip()
                href = link_tag.get("href", "").strip()

                if not href or href.startswith("#"):
                    continue

                # Chuẩn hóa detail_url
                detail_url = BASE_URL + href if href.startswith("/") else href

                # Tránh trùng lặp nhân vật
                if detail_url in seen_urls:
                    continue
                seen_urls.add(detail_url)

                # 2. Trích xuất Ảnh Avatar (avatarUrl)
                img_tag = box.find("img")
                avatar_url = ""
                if img_tag:
                    src = img_tag.get("src", "")
                    if src.startswith("//"):
                        avatar_url = "https:" + src
                    elif src.startswith("/"):
                        avatar_url = BASE_URL + src
                    else:
                        avatar_url = src

                characters.append({
                    "name": name,
                    "element": element_id,
                    "avatarUrl": avatar_url,
                    "detail_url": detail_url,
                    "role": "Unknown",  # Sẽ được cập nhật ở Lớp 2
                })
            except Exception as err:
                print(f" [!] Bỏ qua mục lỗi trong tab {element_id}: {err}")

    print(f"\n=> [LỚP 1 HOÀN TẤT] Tổng cộng thu thập được {len(characters)} nhân vật.")
    return characters

def scrape_tier_2_role(session: requests.Session, detail_url: str) -> str:
    """
    LỚP 2: Truy cập trang chi tiết của nhân vật để lấy Vai trò (Class/Role)
    """
    try:
        resp = session.get(detail_url, headers=HEADERS, timeout=15)
        if resp.status_code != 200:
            return "Unknown"

        detail_soup = BeautifulSoup(resp.text, "html.parser")

        # Tìm ô chứa chữ 'Class:'
        for el in detail_soup.find_all(["b", "th", "td"]):
            text = el.get_text(strip=True)
            if text == "Class:":
                td_node = el if el.name in ["td", "th"] else el.find_parent(["td", "th"])
                if td_node:
                    next_td = td_node.find_next_sibling("td")
                    if next_td:
                        raw_val = next_td.get_text(separator=" ", strip=True)
                        return clean_class_role(raw_val)

        return "Unknown"
    except Exception as e:
        return f"Error: {e}"

def save_json(data: list, filepath: str):
    """Lưu dữ liệu ra file JSON với định dạng đẹp"""
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def main():
    print("=" * 65)
    print("   ARK RE:CODE WIKI - CÀO DỮ LIỆU NHÂN VẬT 2 LỚP (2-TIER SCRAPER)")
    print("=" * 65)

    session = requests.Session()

    # Quá trình Lớp 1: Lấy danh sách từ trang tổng hợp
    characters = scrape_tier_1_members(session)
    if not characters:
        print("[!] Không có dữ liệu để xử lý. Dừng chương trình.")
        return

    # Tùy chọn limit nếu muốn test nhanh qua tham số dòng lệnh (vd: python scripts/scrape_characters.py --limit 5)
    limit = None
    if "--limit" in sys.argv:
        try:
            idx = sys.argv.index("--limit")
            limit = int(sys.argv[idx + 1])
            characters = characters[:limit]
            print(f"[!] Chế độ chạy thử nghiệm: Giới hạn {limit} nhân vật.")
        except Exception:
            pass

    total = len(characters)
    print(f"\n[LỚP 2 BẮT ĐẦU] Bắt đầu cào chi tiết Role cho {total} nhân vật...")
    print("Lưu ý: Script tuân thủ 'time.sleep(1)' giữa các request để bảo vệ server.\n")

    start_time = time.time()

    for idx, char in enumerate(characters, start=1):
        name = char["name"]
        element = char["element"]
        url = char["detail_url"]

        percent = (idx / total) * 100
        print(f"[{idx:3d}/{total}] ({percent:5.1f}%) Đang cào: {name:<22} | Hệ: {element:<6} ... ", end="", flush=True)

        # Lấy Vai trò từ Lớp 2
        role = scrape_tier_2_role(session, url)
        char["role"] = role
        print(f"Role: {role}")

        # Tự động lưu checkpoint mỗi 10 nhân vật phòng sự cố
        if idx % 10 == 0 or idx == total:
            save_json(characters, OUTPUT_FILE)

        # BẮT BUỘC THEO YÊU CẦU: Nghỉ 1 giây giữa các request
        if idx < total:
            time.sleep(1)

    elapsed = time.time() - start_time
    save_json(characters, OUTPUT_FILE)

    print("\n" + "=" * 65)
    print(f" HOÀN TẤT THÀNH CÔNG!")
    print(f" - Tổng số nhân vật: {len(characters)}")
    print(f" - File kết quả:      {os.path.abspath(OUTPUT_FILE)}")
    print(f" - Thời gian thực thi: {elapsed:.1f} giây")
    print("=" * 65)

if __name__ == "__main__":
    main()
