import os

GEAR_SVGS = {
    "speed": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#082f49" stroke="#38bdf8" stroke-width="2.5"/>
  <path d="M26 8 L14 26 L23 26 L20 40 L34 22 L25 22 Z" fill="#38bdf8" stroke="#bae6fd" stroke-width="1.5" stroke-linejoin="round"/>
</svg>""",

    "attack": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#450a0a" stroke="#f87171" stroke-width="2.5"/>
  <path d="M12 12 L22 22 M22 22 L16 28 L14 24 L10 26 L8 34 L16 32 L18 28 L14 26 L20 20 Z" fill="#f87171"/>
  <path d="M36 12 L26 22 M26 22 L32 28 L34 24 L38 26 L40 34 L32 32 L30 28 L34 26 L28 20 Z" fill="#fca5a5"/>
  <line x1="12" y1="12" x2="36" y2="36" stroke="#fef2f2" stroke-width="3" stroke-linecap="round"/>
  <line x1="36" y1="12" x2="12" y2="36" stroke="#fef2f2" stroke-width="3" stroke-linecap="round"/>
</svg>""",

    "destruction": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#3b0764" stroke="#c084fc" stroke-width="2.5"/>
  <path d="M24 8 L29 18 L40 20 L32 28 L34 39 L24 33 L14 39 L16 28 L8 20 L19 18 Z" fill="#c084fc" stroke="#f3e8ff" stroke-width="1.5"/>
  <circle cx="24" cy="24" r="4" fill="#facc15"/>
</svg>""",

    "lifesteal": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#4c0519" stroke="#fb7185" stroke-width="2.5"/>
  <path d="M24 10 C24 10 14 22 14 28 C14 34 18.5 38 24 38 C29.5 38 34 34 34 28 C34 22 24 10 24 10 Z" fill="#fb7185" stroke="#ffe4e6" stroke-width="1.5"/>
  <circle cx="21" cy="26" r="2.5" fill="#ffffff" opacity="0.8"/>
</svg>""",

    "counter": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#022c22" stroke="#34d399" stroke-width="2.5"/>
  <path d="M14 20 A12 12 0 0 1 34 16 M34 16 L28 14 M34 16 L32 22" fill="none" stroke="#34d399" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M34 28 A12 12 0 0 1 14 32 M14 32 L20 34 M14 32 L16 26" fill="none" stroke="#6ee7b7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>""",

    "rage": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#431407" stroke="#fb923c" stroke-width="2.5"/>
  <path d="M24 10 C22 16 16 19 16 26 C16 33 20 38 24 38 C28 38 32 33 32 26 C32 19 26 16 24 10 Z" fill="#f97316"/>
  <path d="M24 20 C22 24 20 26 20 29 C20 32 22 34 24 34 C26 34 28 32 28 29 C28 26 26 24 24 20 Z" fill="#fef08a"/>
</svg>""",

    "revenge": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#311042" stroke="#e879f9" stroke-width="2.5"/>
  <path d="M16 12 L32 12 L36 24 L24 38 L12 24 Z" fill="#e879f9" stroke="#fdf4ff" stroke-width="1.5"/>
  <path d="M24 14 L24 34 M16 22 L32 22" stroke="#311042" stroke-width="2.5" stroke-linecap="round"/>
</svg>""",

    "injury": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#262626" stroke="#a3a3a3" stroke-width="2.5"/>
  <path d="M15 15 L33 33 M33 15 L15 33" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>
  <circle cx="24" cy="24" r="10" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 3"/>
</svg>""",

    "critical": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#422006" stroke="#facc15" stroke-width="2.5"/>
  <circle cx="24" cy="24" r="12" fill="none" stroke="#facc15" stroke-width="2.5"/>
  <circle cx="24" cy="24" r="4" fill="#ef4444"/>
  <line x1="24" y1="8" x2="24" y2="16" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="24" y1="32" x2="24" y2="40" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="8" y1="24" x2="16" y2="24" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="32" y1="24" x2="40" y2="24" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>
</svg>""",

    "hit": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#172554" stroke="#60a5fa" stroke-width="2.5"/>
  <ellipse cx="24" cy="24" rx="14" ry="9" fill="none" stroke="#60a5fa" stroke-width="2.5"/>
  <circle cx="24" cy="24" r="5" fill="#3b82f6"/>
  <circle cx="25" cy="23" r="1.5" fill="#ffffff"/>
</svg>""",

    "health": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#064e3b" stroke="#4ade80" stroke-width="2.5"/>
  <path d="M24 36 C24 36 12 28 12 19 C12 14.5 15.5 12 19.5 12 C22 12 23.5 13.5 24 15 C24.5 13.5 26 12 28.5 12 C32.5 12 36 14.5 36 19 C36 28 24 36 24 36 Z" fill="#22c55e" stroke="#bbf7d0" stroke-width="1.5"/>
</svg>""",

    "defense": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#0f172a" stroke="#94a3b8" stroke-width="2.5"/>
  <path d="M24 10 L35 15 V25 C35 32 29 37 24 39 C19 37 13 32 13 25 V15 Z" fill="#64748b" stroke="#e2e8f0" stroke-width="2"/>
  <path d="M24 14 V35" stroke="#e2e8f0" stroke-width="1.5"/>
</svg>""",

    "resistance": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#451a03" stroke="#fbbf24" stroke-width="2.5"/>
  <polygon points="24,10 37,24 24,38 11,24" fill="none" stroke="#fbbf24" stroke-width="3"/>
  <circle cx="24" cy="24" r="6" fill="#f59e0b"/>
</svg>""",

    "flanking": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#2e1065" stroke="#a78bfa" stroke-width="2.5"/>
  <path d="M14 28 L24 14 L34 28 L24 23 Z" fill="#a78bfa" stroke="#ede9fe" stroke-width="1.5"/>
  <path d="M24 23 L24 36" stroke="#a78bfa" stroke-width="3" stroke-linecap="round"/>
</svg>""",

    "immunity": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#083344" stroke="#22d3ee" stroke-width="2.5"/>
  <circle cx="24" cy="24" r="13" fill="none" stroke="#22d3ee" stroke-width="2.5" stroke-dasharray="4 2"/>
  <polygon points="24,14 27,21 34,22 29,27 30,34 24,30 18,34 19,27 14,22 21,21" fill="#67e8f9"/>
</svg>""",

    "penetration": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#3b0764" stroke="#d8b4fe" stroke-width="2.5"/>
  <line x1="12" y1="36" x2="34" y2="14" stroke="#d8b4fe" stroke-width="3.5" stroke-linecap="round"/>
  <polygon points="36,12 28,14 34,20" fill="#f3e8ff"/>
  <path d="M18 20 A8 8 0 0 1 28 30" fill="none" stroke="#a855f7" stroke-width="2" stroke-linecap="round"/>
</svg>""",

    "riptide": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
  <circle cx="24" cy="24" r="22" fill="#0c4a6e" stroke="#38bdf8" stroke-width="2.5"/>
  <path d="M12 28 C16 20 20 20 24 24 C28 28 32 28 36 20 C36 28 32 34 24 34 C16 34 12 28 12 28 Z" fill="#0284c7" stroke="#7dd3fc" stroke-width="1.5"/>
</svg>"""
}

target_dir = os.path.join(os.path.dirname(__file__), "..", "public", "icons", "gears")
os.makedirs(target_dir, exist_ok=True)

for key, svg in GEAR_SVGS.items():
    file_path = os.path.join(target_dir, f"{key}.svg")
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(svg)
    # Also save .png name alias as svg so both paths resolve
    png_path = os.path.join(target_dir, f"{key}.png")
    with open(png_path, "w", encoding="utf-8") as f:
        f.write(svg)

print(f"Generated {len(GEAR_SVGS)} gear SVG icons in {target_dir}")
