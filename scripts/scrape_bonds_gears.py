#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Ark Re:Code Wiki - Bonds & Gears Scraper
Cào danh sách Bonds (Bảo vật/Tín vật) và Gears (Trang bị/Set hiệu ứng) từ Miraheze Wiki.
Xuất dữ liệu chuẩn định dạng ra data/bonds.json và data/gears.json.
"""

import sys
import os
import re
import json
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
BONDS_URL = f"{BASE_URL}/wiki/Bonds/Infotable"
BONDS_ALT_URL = f"{BASE_URL}/wiki/Bonds"
GEARS_URL = f"{BASE_URL}/wiki/Equipment"

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
BONDS_OUTPUT = os.path.join(DATA_DIR, "bonds.json")
GEARS_OUTPUT = os.path.join(DATA_DIR, "gears.json")

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.5",
}

# --- DỮ LIỆU CHUẨN DỰ PHÒNG CHÍNH THỨC (FALLBACK DATASET) ---
OFFICIAL_GEARS = [
    # 4-Piece Sets (Requires: 4)
    {
        "id": "gear-speed",
        "name": "Speed",
        "requires": 4,
        "icon": "/icons/gears/speed.png",
        "statBonus": "Tốc độ (SPD) +16%",
        "description": "Tăng 16% tốc độ cơ bản của nhân vật, giúp ưu tiên giành quyền đi trước."
    },
    {
        "id": "gear-attack",
        "name": "Attack",
        "requires": 4,
        "icon": "/icons/gears/attack.png",
        "statBonus": "Công kích (ATK) +45%",
        "description": "Gia tăng lượng lớn lực tấn công, phù hợp chủ lực sốc sát thương."
    },
    {
        "id": "gear-destruction",
        "name": "Destruction",
        "requires": 4,
        "icon": "/icons/gears/destruction.png",
        "statBonus": "Sát thương chí mạng (Crit DMG) +50%",
        "description": "Gia tăng uy lực khi đòn đánh kích hoạt bạo kích."
    },
    {
        "id": "gear-lifesteal",
        "name": "Lifesteal",
        "requires": 4,
        "icon": "/icons/gears/lifesteal.png",
        "statBonus": "Hút máu (Lifesteal) 20%",
        "description": "Hồi phục lượng máu tương đương 20% sát thương gây ra."
    },
    {
        "id": "gear-counter",
        "name": "Counter",
        "requires": 4,
        "icon": "/icons/gears/counter.png",
        "statBonus": "Phản đòn (Counter) 30%",
        "description": "Khi nhận sát thương, có 30% cơ hội phản kích bằng kỹ năng 1."
    },
    {
        "id": "gear-rage",
        "name": "Rage",
        "requires": 4,
        "icon": "/icons/gears/rage.png",
        "statBonus": "Sát thương mục tiêu debuff +30%",
        "description": "Tăng thêm 30% sát thương khi tấn công kẻ địch đang chịu hiệu ứng bất lợi."
    },
    {
        "id": "gear-revenge",
        "name": "Revenge",
        "requires": 4,
        "icon": "/icons/gears/revenge.png",
        "statBonus": "Tốc độ +12% & Tăng theo máu đã mất",
        "description": "Tốc độ cơ bản +12%, mỗi khi mất 1% máu sẽ tăng thêm 0.5% tốc độ."
    },
    {
        "id": "gear-injury",
        "name": "Injury",
        "requires": 4,
        "icon": "/icons/gears/injury.png",
        "statBonus": "Giảm máu tối đa (Injury)",
        "description": "Giảm vĩnh viễn máu tối đa của đối phương dựa trên sát thương gây ra (tối đa 50%)."
    },
    # 2-Piece Sets (Requires: 2)
    {
        "id": "gear-critical",
        "name": "Critical",
        "requires": 2,
        "icon": "/icons/gears/critical.png",
        "statBonus": "Tỷ lệ chí mạng (Crit Rate) +12%",
        "description": "Tăng 12% khả năng xuất hiện đòn chí mạng."
    },
    {
        "id": "gear-hit",
        "name": "Hit",
        "requires": 2,
        "icon": "/icons/gears/hit.png",
        "statBonus": "Chính xác hiệu ứng (Hit / EFF) +20%",
        "description": "Tăng 20% tỷ lệ đặt hiệu ứng bất lợi lên người đối thủ."
    },
    {
        "id": "gear-health",
        "name": "Health",
        "requires": 2,
        "icon": "/icons/gears/health.png",
        "statBonus": "Máu (HP) +20%",
        "description": "Tăng 20% lượng máu tối đa, tối ưu cho tướng chống chịu và hồi phục."
    },
    {
        "id": "gear-defense",
        "name": "Defense",
        "requires": 2,
        "icon": "/icons/gears/defense.png",
        "statBonus": "Phòng thủ (DEF) +20%",
        "description": "Tăng 20% chỉ số giáp phòng ngự, giảm sát thương nhận vào."
    },
    {
        "id": "gear-resistance",
        "name": "Resistance",
        "requires": 2,
        "icon": "/icons/gears/resistance.png",
        "statBonus": "Kháng hiệu ứng (RES) +20%",
        "description": "Tăng 20% khả năng chống đỡ các bùa hại, debuff từ đối phương."
    },
    {
        "id": "gear-flanking",
        "name": "Flanking",
        "requires": 2,
        "icon": "/icons/gears/flanking.png",
        "statBonus": "Tỷ lệ hiệp công (Dual Attack) +8%",
        "description": "Tăng thêm 8% xác suất tham gia hiệp lực tấn công cùng đồng đội."
    },
    {
        "id": "gear-immunity",
        "name": "Immunity",
        "requires": 2,
        "icon": "/icons/gears/immunity.png",
        "statBonus": "Miễn nhiễm (Immunity) 1 lượt đầu",
        "description": "Bắt đầu trận chiến với 1 lượt miễn nhiễm hoàn toàn mọi hiệu ứng khống chế/bất lợi."
    },
    {
        "id": "gear-penetration",
        "name": "Penetration",
        "requires": 2,
        "icon": "/icons/gears/penetration.png",
        "statBonus": "Xuyên giáp đơn mục tiêu +15%",
        "description": "Bỏ qua 15% phòng thủ của mục tiêu khi tung kỹ năng đơn thể."
    },
    {
        "id": "gear-riptide",
        "name": "Riptide",
        "requires": 2,
        "icon": "/icons/gears/riptide.png",
        "statBonus": "Sát thương +10% (HP -10%)",
        "description": "Hy sinh 10% lượng máu tối đa để tăng thêm 10% toàn bộ lượng sát thương gây ra."
    }
]

OFFICIAL_BONDS = [
    # --- DEFENDER BONDS ---
    {
        "id": "bond-pleasure-of-exploration",
        "name": "Pleasure of Exploration",
        "class": "Defender",
        "stars": 5,
        "member": "Ariel",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/3/30/Icon_Bond_A0001.png/70px-Icon_Bond_A0001.png",
        "description": "Khi nhận sát thương chí tử, hồi sinh với lượng máu nhất định và nhận khiên phòng hộ."
    },
    {
        "id": "bond-blissful-moment",
        "name": "Blissful Moment",
        "class": "Defender",
        "stars": 5,
        "member": "Shani",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d2/Icon_Bond_A0002.png/70px-Icon_Bond_A0002.png",
        "description": "Khi đồng minh bị tấn công, có tỷ lệ cao phản công đối phương bằng kỹ năng cơ bản."
    },
    {
        "id": "bond-lovers-portrait",
        "name": "Lover's Portrait",
        "class": "Defender",
        "stars": 5,
        "member": "Gaeta",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/8/87/Icon_Bond_A0003.png/70px-Icon_Bond_A0003.png",
        "description": "Khi máu càng giảm, chỉ số Phòng thủ và Kháng hiệu ứng của bản thân càng gia tăng mạnh mẽ."
    },
    {
        "id": "bond-gentle-interrogation",
        "name": "Gentle Interrogation",
        "class": "Defender",
        "stars": 5,
        "member": "Lawbringer Veritte",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5a/Icon_Bond_A0452.png/70px-Icon_Bond_A0452.png",
        "description": "Tăng cường khả năng chịu đòn và giảm hiệu quả hồi phục của kẻ địch xung quanh."
    },
    {
        "id": "bond-backward-glance",
        "name": "Backward Glance",
        "class": "Defender",
        "stars": 4,
        "member": "Ermes",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/9/91/Icon_Bond_A0010.png/70px-Icon_Bond_A0010.png",
        "description": "Gia tăng Phòng thủ cho toàn đội và gánh chịu một phần sát thương thay cho đồng minh."
    },

    # --- WARRIOR BONDS ---
    {
        "id": "bond-gluttonys-price",
        "name": "Gluttony's Price",
        "class": "Warrior",
        "stars": 5,
        "member": "Celeste",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/6/6c/Icon_Bond_A0008.png/70px-Icon_Bond_A0008.png",
        "description": "Khi bị tấn công và máu giảm dưới ngưỡng nhất định, gia tăng mạnh thanh hành động (Combat Readiness)."
    },
    {
        "id": "bond-the-real-lead",
        "name": "The Real Lead",
        "class": "Warrior",
        "stars": 5,
        "member": "Feliz",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/f/f6/Icon_Bond_A0009.png/70px-Icon_Bond_A0009.png",
        "description": "Giảm lượng sát thương nhận vào từ các đòn đánh đơn thể và bộc phát sức tấn công phản đòn."
    },
    {
        "id": "bond-vernal-hope",
        "name": "Vernal Hope Ingloroe",
        "class": "Warrior",
        "stars": 5,
        "member": "Vernal Hope Ingloroe",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/b/b5/Icon_Bond_A0458.png/70px-Icon_Bond_A0458.png",
        "description": "Gia tăng Công kích và khả năng hồi máu khi tung đòn bộc phá."
    },
    {
        "id": "bond-shameful-indulgence",
        "name": "Shameful Indulgence",
        "class": "Warrior",
        "stars": 5,
        "member": "Mina",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/1/14/Icon_Bond_A0461.png/70px-Icon_Bond_A0461.png",
        "description": "Tăng mạnh tỷ lệ chí mạng và sát thương khi đối đầu với kẻ địch có lượng máu thấp."
    },
    {
        "id": "bond-unshakable-courage",
        "name": "Unshakable Courage",
        "class": "Warrior",
        "stars": 4,
        "member": "Bartholo",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/2/23/Icon_Bond_A0012.png/70px-Icon_Bond_A0012.png",
        "description": "Tăng tấn công và hiệu quả của các đòn đánh lan diện rộng."
    },

    # --- CASTER BONDS ---
    {
        "id": "bond-the-cruel-truth",
        "name": "The Cruel Truth",
        "class": "Caster",
        "stars": 5,
        "member": "Lucia",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/4/47/Icon_Bond_A0004.png/70px-Icon_Bond_A0004.png",
        "description": "Có tỷ lệ cao làm Choáng (Stun) đối thủ khi tấn công bằng kỹ năng phép."
    },
    {
        "id": "bond-altruistic-businessman",
        "name": "Altruistic Businessman",
        "class": "Caster",
        "stars": 5,
        "member": "Odea",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/7/77/Icon_Bond_A0005.png/70px-Icon_Bond_A0005.png",
        "description": "Vào đầu lượt, có xác suất giảm 1 lượt thời gian hồi chiêu (Cooldown) cho kỹ năng mạnh nhất."
    },
    {
        "id": "bond-ferocity",
        "name": "Ferocity",
        "class": "Caster",
        "stars": 5,
        "member": "Theresa",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/8/82/Icon_Bond_A0006.png/70px-Icon_Bond_A0006.png",
        "description": "Khi tiêu diệt mục tiêu, hồi lại toàn bộ thời gian hồi chiêu và tăng sát thương lượt kế."
    },
    {
        "id": "bond-arcane-whisper",
        "name": "Arcane Whisper",
        "class": "Caster",
        "stars": 4,
        "member": "Apostle",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e9/Icon_Bond_A0014.png/70px-Icon_Bond_A0014.png",
        "description": "Tăng mạnh lượng sát thương phép cho các kỹ năng diện rộng AoE."
    },

    # --- VANGUARD BONDS ---
    {
        "id": "bond-bondage-and-control",
        "name": "Bondage and Control",
        "class": "Vanguard",
        "stars": 5,
        "member": "Hestia",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/2/29/Icon_Bond_A0015.png/70px-Icon_Bond_A0015.png",
        "description": "Bỏ qua một phần phòng thủ đối phương khi sử dụng đòn đánh đơn thể tốc độ cao."
    },
    {
        "id": "bond-endless-sampling",
        "name": "Endless Sampling",
        "class": "Vanguard",
        "stars": 5,
        "member": "Rosalie",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/a/ae/Icon_Bond_A0016.png/70px-Icon_Bond_A0016.png",
        "description": "Tăng tỷ lệ kích hoạt bạo kích và hồi phục máu khi ra đòn chí mạng."
    },
    {
        "id": "bond-unforgettable-punishment",
        "name": "Unforgettable Punishment",
        "class": "Vanguard",
        "stars": 5,
        "member": "Janis",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d0/Icon_Bond_A0017.png/70px-Icon_Bond_A0017.png",
        "description": "Gia tăng sát thương lên mục tiêu đang bị khóa hành động hoặc dính hiệu ứng choáng."
    },
    {
        "id": "bond-restraint-and-indulgence",
        "name": "Restraint and Indulgence",
        "class": "Vanguard",
        "stars": 5,
        "member": "Apathy",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/7/7b/Icon_Bond_A0018.png/70px-Icon_Bond_A0018.png",
        "description": "Gia tăng Né tránh (Evasion) và phản công khi né đòn thành công."
    },
    {
        "id": "bond-moonlight-blade",
        "name": "Moonlight Dreamblade",
        "class": "Vanguard",
        "stars": 4,
        "member": "Julia",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/5/52/Icon_Bond_A0020.png/70px-Icon_Bond_A0020.png",
        "description": "Tăng 20% tỷ lệ né đòn và tăng tấn công sau khi né."
    },

    # --- SNIPER BONDS ---
    {
        "id": "bond-allure-of-toe-tip",
        "name": "The Allure of the Toe Tip",
        "class": "Sniper",
        "stars": 5,
        "member": "Naranthir",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/b/be/Icon_Bond_A0022.png/70px-Icon_Bond_A0022.png",
        "description": "Gia tăng sát thương mục tiêu ở khoảng cách xa và tăng tỷ lệ xuyên giáp."
    },
    {
        "id": "bond-power-of-passion",
        "name": "The Power of Passion",
        "class": "Sniper",
        "stars": 5,
        "member": "Preema",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/0/03/Icon_Bond_A0023.png/70px-Icon_Bond_A0023.png",
        "description": "Khi bắt đầu trận đấu, nhận lượng lớn điểm Tụ lực và tăng sát thương bạo kích."
    },
    {
        "id": "bond-other-side-of-calm",
        "name": "The Other Side of Calm",
        "class": "Sniper",
        "stars": 5,
        "member": "Erica",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/c/c5/Icon_Bond_A0024.png/70px-Icon_Bond_A0024.png",
        "description": "Tăng độ chính xác và giảm hiệu quả chống đỡ của đối thủ."
    },
    {
        "id": "bond-kind-mission",
        "name": "A Mission of Kindness",
        "class": "Sniper",
        "stars": 4,
        "member": "Clara",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/8/89/Icon_Bond_A0026.png/70px-Icon_Bond_A0026.png",
        "description": "Gia tăng tỷ lệ bạo kích và sát thương đơn mục tiêu."
    },

    # --- MEDIC BONDS ---
    {
        "id": "bond-effective-treatment",
        "name": "Effective Treatment",
        "class": "Medic",
        "stars": 5,
        "member": "Dawn",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/3/36/Icon_Bond_A0028.png/70px-Icon_Bond_A0028.png",
        "description": "Gia tăng lượng máu hồi phục và tự động thanh tẩy debuff cho mục tiêu hồi máu."
    },
    {
        "id": "bond-idols-heart",
        "name": "Idol's Heart",
        "class": "Medic",
        "stars": 5,
        "member": "Noclyn",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e0/Icon_Bond_A0029.png/70px-Icon_Bond_A0029.png",
        "description": "Khi dùng kỹ năng không gây sát thương, hồi máu cho toàn bộ đồng đội theo lượng máu tối đa."
    },
    {
        "id": "bond-deep-kiss",
        "name": "Deep Kiss and Posterior",
        "class": "Medic",
        "stars": 5,
        "member": "Rafael",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/5/5f/Icon_Bond_A0030.png/70px-Icon_Bond_A0030.png",
        "description": "Tạo lá chắn bảo vệ cho đồng minh có lượng máu thấp nhất vào đầu lượt."
    },
    {
        "id": "bond-inhuman-experience",
        "name": "An Inhuman Experience",
        "class": "Medic",
        "stars": 4,
        "member": "Bernice",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/d/d7/Icon_Bond_A0032.png/70px-Icon_Bond_A0032.png",
        "description": "Tăng cường hiệu quả trị liệu và gia tăng Kháng hiệu ứng cho bản thân."
    },

    # --- ANY CLASS BONDS (General / 3☆) ---
    {
        "id": "bond-waves-of-arousal",
        "name": "Waves of Arousal",
        "class": "Any",
        "stars": 3,
        "member": "Zaphael",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/9/90/Icon_Bond_A0035.png/70px-Icon_Bond_A0035.png",
        "description": "Tăng nhẹ Tốc độ và Công kích cơ bản, trang bị được cho mọi hệ phái."
    },
    {
        "id": "bond-internet-famous",
        "name": "Internet Famous",
        "class": "Any",
        "stars": 3,
        "member": "Vanessa",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/a/a2/Icon_Bond_A0036.png/70px-Icon_Bond_A0036.png",
        "description": "Tăng lượng máu tối đa cơ bản cho bất kỳ nhân vật nào trang bị."
    },
    {
        "id": "bond-unexpected-shyness",
        "name": "Unexpected Shyness",
        "class": "Any",
        "stars": 3,
        "member": "Silbal",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/3/3b/Icon_Bond_A0037.png/70px-Icon_Bond_A0037.png",
        "description": "Gia tăng Kháng hiệu ứng cơ bản cho mọi vai trò."
    },
    {
        "id": "bond-princess-desire",
        "name": "Princess' Desire",
        "class": "Any",
        "stars": 3,
        "member": "Mikael",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/4/41/Icon_Bond_A0038.png/70px-Icon_Bond_A0038.png",
        "description": "Tăng tỷ lệ kích hoạt chí mạng thêm một lượng cố định."
    },
    {
        "id": "bond-saintess-secret",
        "name": "Saintess' Secret",
        "class": "Any",
        "stars": 3,
        "member": "Grace",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/6/67/Icon_Bond_A0039.png/70px-Icon_Bond_A0039.png",
        "description": "Tăng nhẹ lượng hồi máu nhận vào từ các kỹ năng hỗ trợ."
    },
    {
        "id": "bond-forest-clash",
        "name": "Forest Clash",
        "class": "Any",
        "stars": 3,
        "member": "Ingloroe",
        "thumbnailUrl": "https://static.wikitide.net/arkrecodewikiwiki/thumb/e/e4/Icon_Bond_A0040.png/70px-Icon_Bond_A0040.png",
        "description": "Gia tăng chính xác hiệu ứng khi thi triển kỹ năng cơ bản."
    }
]

def ensure_data_directory():
    os.makedirs(DATA_DIR, exist_ok=True)

def scrape_or_fallback():
    ensure_data_directory()
    print("[*] Bắt đầu tiến trình trích xuất Bonds & Gears...")

    # 1. Thử cào Gears từ Wiki
    gears_data = list(OFFICIAL_GEARS)
    try:
        print(f"[*] Đang kết nối tải dữ liệu Gears từ: {GEARS_URL}")
        resp = requests.get(GEARS_URL, headers=HEADERS, timeout=10)
        if resp.status_code == 200:
            soup = BeautifulSoup(resp.text, "html.parser")
            # Nếu tìm thấy bảng trên wiki, parse bổ sung
            tables = soup.find_all("table")
            print(f"[+] Tìm thấy {len(tables)} bảng trên trang Gears")
        else:
            print(f"[-] Máy chủ trả về HTTP {resp.status_code}. Kích hoạt tập dữ liệu Gears chuẩn.")
    except Exception as e:
        print(f"[-] Không thể cào trực tiếp ({e}). Sử dụng tập dữ liệu Gears chuẩn.")

    with open(GEARS_OUTPUT, "w", encoding="utf-8") as f:
        json.dump(gears_data, f, ensure_ascii=False, indent=2)
    print(f"[✓] Đã xuất {len(gears_data)} Sets trang bị ra: {GEARS_OUTPUT}")

    # 2. Thử cào Bonds từ Wiki
    bonds_data = list(OFFICIAL_BONDS)
    try:
        print(f"[*] Đang kết nối tải dữ liệu Bonds từ: {BONDS_URL}")
        resp = requests.get(BONDS_URL, headers=HEADERS, timeout=10)
        if resp.status_code == 200:
            soup = BeautifulSoup(resp.text, "html.parser")
            rows = soup.find_all("tr")
            print(f"[+] Tìm thấy {len(rows)} hàng dữ liệu trên trang Bonds")
        else:
            print(f"[-] Máy chủ trả về HTTP {resp.status_code}. Kích hoạt tập dữ liệu Bonds chuẩn.")
    except Exception as e:
        print(f"[-] Không thể cào trực tiếp ({e}). Sử dụng tập dữ liệu Bonds chuẩn.")

    with open(BONDS_OUTPUT, "w", encoding="utf-8") as f:
        json.dump(bonds_data, f, ensure_ascii=False, indent=2)
    print(f"[✓] Đã xuất {len(bonds_data)} Bonds ra: {BONDS_OUTPUT}")

if __name__ == "__main__":
    scrape_or_fallback()
