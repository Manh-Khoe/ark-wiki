import rawCharacters from "./characters.json";
import rawBonds from "./bonds.json";
import rawGears from "./gears.json";

export type ElementType = "Flame" | "Water" | "Nature" | "Light" | "Dark" | "Hỏa" | "Thủy" | "Mộc" | "Quang" | "Ám" | string;
export type RoleType = "Warrior" | "Defender" | "Vanguard" | "Sniper" | "Caster" | "Medic" | string;

export interface Character {
  id: string;
  name: string;
  avatarUrl: string;
  element: ElementType;
  role: RoleType;
  detail_url?: string;
  tier?: string;
  stars?: number;
  rarity?: number;
  description?: string;
}

export interface Bond {
  id: string;
  name: string;
  class: string;
  thumbnailUrl: string;
  description?: string;
}

export interface GearSet {
  id: string;
  name: string;
  requires: number;
  icon: string;
  localIcon?: string;
  effect: string;
  statBonus?: string;
  description?: string;
}

export interface SlotCharacter {
  name: string;
  bond?: string | null;
  gears?: string[];
}

export interface EquippedCharacter extends Character {
  bond?: string | null;
  gears?: string[];
}

export const BONDS: Bond[] = rawBonds as Bond[];
export const GEARS: GearSet[] = rawGears as GearSet[];

export function getBondById(id?: string | null): Bond | undefined {
  if (!id) return undefined;
  return BONDS.find((b) => b.id === id);
}

export function getGearById(id?: string | null): GearSet | undefined {
  if (!id) return undefined;
  return GEARS.find((g) => g.id === id);
}


export const ELEMENT_CONFIG: Record<
  string,
  { label: string; short: string; color: string; bg: string; border: string; text: string; badge: string }
> = {
  Flame: {
    label: "Hỏa",
    short: "Hỏa",
    color: "#ef4444",
    bg: "bg-red-500/10 dark:bg-red-950/40",
    border: "border-red-500/40 dark:border-red-500/50",
    text: "text-red-600 dark:text-red-400",
    badge: "bg-red-500 text-white",
  },
  Water: {
    label: "Thủy",
    short: "Thủy",
    color: "#0ea5e9",
    bg: "bg-sky-500/10 dark:bg-sky-950/40",
    border: "border-sky-500/40 dark:border-sky-500/50",
    text: "text-sky-600 dark:text-sky-400",
    badge: "bg-sky-500 text-white",
  },
  Nature: {
    label: "Mộc",
    short: "Mộc",
    color: "#22c55e",
    bg: "bg-emerald-500/10 dark:bg-emerald-950/40",
    border: "border-emerald-500/40 dark:border-emerald-500/50",
    text: "text-emerald-600 dark:text-emerald-400",
    badge: "bg-emerald-500 text-white",
  },
  Light: {
    label: "Quang",
    short: "Quang",
    color: "#eab308",
    bg: "bg-amber-500/10 dark:bg-amber-950/40",
    border: "border-amber-500/40 dark:border-amber-500/50",
    text: "text-amber-600 dark:text-amber-400",
    badge: "bg-amber-400 text-slate-950",
  },
  Dark: {
    label: "Ám",
    short: "Ám",
    color: "#a855f7",
    bg: "bg-purple-500/10 dark:bg-purple-950/40",
    border: "border-purple-500/40 dark:border-purple-500/50",
    text: "text-purple-600 dark:text-purple-400",
    badge: "bg-purple-600 text-white",
  },
  // Tiếng Việt trực tiếp
  Hỏa: {
    label: "Hỏa",
    short: "Hỏa",
    color: "#ef4444",
    bg: "bg-red-500/10 dark:bg-red-950/40",
    border: "border-red-500/40 dark:border-red-500/50",
    text: "text-red-600 dark:text-red-400",
    badge: "bg-red-500 text-white",
  },
  Thủy: {
    label: "Thủy",
    short: "Thủy",
    color: "#0ea5e9",
    bg: "bg-sky-500/10 dark:bg-sky-950/40",
    border: "border-sky-500/40 dark:border-sky-500/50",
    text: "text-sky-600 dark:text-sky-400",
    badge: "bg-sky-500 text-white",
  },
  Mộc: {
    label: "Mộc",
    short: "Mộc",
    color: "#22c55e",
    bg: "bg-emerald-500/10 dark:bg-emerald-950/40",
    border: "border-emerald-500/40 dark:border-emerald-500/50",
    text: "text-emerald-600 dark:text-emerald-400",
    badge: "bg-emerald-500 text-white",
  },
  Quang: {
    label: "Quang",
    short: "Quang",
    color: "#eab308",
    bg: "bg-amber-500/10 dark:bg-amber-950/40",
    border: "border-amber-500/40 dark:border-amber-500/50",
    text: "text-amber-600 dark:text-amber-400",
    badge: "bg-amber-400 text-slate-950",
  },
  Ám: {
    label: "Ám",
    short: "Ám",
    color: "#a855f7",
    bg: "bg-purple-500/10 dark:bg-purple-950/40",
    border: "border-purple-500/40 dark:border-purple-500/50",
    text: "text-purple-600 dark:text-purple-400",
    badge: "bg-purple-600 text-white",
  },
};

export const ROLE_CONFIG: Record<
  string,
  { label: string; icon: string; badgeColor: string }
> = {
  Warrior: {
    label: "Warrior",
    icon: "⚔️",
    badgeColor: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  },
  Defender: {
    label: "Defender",
    icon: "🛡️",
    badgeColor: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  },
  Vanguard: {
    label: "Vanguard",
    icon: "⚡",
    badgeColor: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  },
  Sniper: {
    label: "Sniper",
    icon: "🎯",
    badgeColor: "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300",
  },
  Caster: {
    label: "Caster",
    icon: "🔮",
    badgeColor: "bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
  },
  Medic: {
    label: "Medic",
    icon: "💚",
    badgeColor: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
};

export function getElementConfig(element: string) {
  return (
    ELEMENT_CONFIG[element] || {
      label: element,
      short: element.slice(0, 2),
      color: "#94a3b8",
      bg: "bg-slate-500/10 dark:bg-slate-800",
      border: "border-slate-400 dark:border-slate-700",
      text: "text-slate-600 dark:text-slate-300",
      badge: "bg-slate-600 text-white",
    }
  );
}

export function getRoleConfig(role: string) {
  return (
    ROLE_CONFIG[role] || {
      label: role,
      icon: "⭐",
      badgeColor: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    }
  );
}

// 1. DỮ LIỆU THẬT ĐƯỢC IMPORT TỪ data/characters.json VÀ LỌC role !== "Unknown"
export const REAL_CHARACTERS: Character[] = (rawCharacters as any[])
  .filter((item) => item.role && item.role !== "Unknown")
  .map((c, index) => ({
    id: `char-${c.name.toLowerCase().replace(/[^a-z0-9]/g, "-") || index}`,
    name: c.name,
    avatarUrl: c.avatarUrl,
    element: c.element,
    role: c.role,
    detail_url: c.detail_url,
    stars: 5,
  }));

export const MOCK_CHARACTERS: Character[] = REAL_CHARACTERS;

export interface MetaDefenseTeam {
  id: string;
  name: string;
  winrate: string;
  popularity: string;
  defenseTeam: Character[];
  counterTeam: Character[];
  strategyGuide: string;
  mode?: "gvg" | "arena";
}

export const findCharacterByName = (name: string, fallbackIndex?: number): Character | null => {
  if (!name || name.trim() === "" || name === "[Trống]") {
    if (fallbackIndex !== undefined) return REAL_CHARACTERS[fallbackIndex] || null;
    return null;
  }
  return (
    REAL_CHARACTERS.find((c) => c.name.toLowerCase().trim() === name.toLowerCase().trim()) ||
    (fallbackIndex !== undefined ? REAL_CHARACTERS[fallbackIndex] : null) || {
      id: `custom-${name.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
      name: name,
      avatarUrl: "",
      element: "Flame",
      role: "Warrior",
      stars: 5,
    }
  );
};

const findChar = (name: string, fallbackIndex = 0): Character => {
  return findCharacterByName(name, fallbackIndex)!;
};

export const MOCK_META_TEAMS: MetaDefenseTeam[] = [
  // --- GVG META TEAMS (Đội hình 3 tướng) ---
  {
    id: "gvg-1",
    name: "Meta GVG Tháp Tốc Độ Ám / Quang",
    winrate: "76.4%",
    popularity: "Tier 0 (GVG)",
    mode: "gvg",
    defenseTeam: [
      findChar("Divergent Opaeni", 0),
      findChar("Claire", 1),
      findChar("Divergent Apathy", 2),
    ],
    counterTeam: [
      findChar("Shani", 4),
      findChar("Feliz", 5),
      findChar("Ariel", 6),
    ],
    strategyGuide:
      "Tháp GVG 3 tướng phụ thuộc vào tốc độ sốc sát thương đầu trận của Divergent Opaeni và Claire. Giải pháp: Sử dụng Shani và Ariel tạo khiên phòng thủ vững chắc, sau đó dùng Feliz phản công dứt điểm chủ lực đối phương.",
  },
  {
    id: "gvg-2",
    name: "Meta GVG Càn Quét Hệ Hỏa",
    winrate: "67.2%",
    popularity: "Tháp Trên",
    mode: "gvg",
    defenseTeam: [
      findChar("Shani", 0),
      findChar("Feliz", 1),
      findChar("Rosalie", 2),
    ],
    counterTeam: [
      findChar("Ariel", 4),
      findChar("Hestia", 5),
      findChar("Gaeta", 6),
    ],
    strategyGuide:
      "Đội hình thuần Hỏa 3 tướng với sát thương bộc phát mạnh mẽ. Đưa các tướng hệ Thủy như Ariel, Hestia vào trận để kích hoạt 15% lợi thế ngũ hành, giảm thiểu sát thương nhận vào từ hệ Hỏa.",
  },
  {
    id: "gvg-3",
    name: "Meta GVG Thủ Trâu Phản Đòn (Stall)",
    winrate: "64.8%",
    popularity: "Phổ biến",
    mode: "gvg",
    defenseTeam: [
      findChar("Ariel", 0),
      findChar("Gaeta", 1),
      findChar("Celeste", 2),
    ],
    counterTeam: [
      findChar("Rosalie", 4),
      findChar("Naranthir", 5),
      findChar("Lucia", 6),
    ],
    strategyGuide:
      "Team địch 3 tướng siêu trâu với Defender và Medic hồi phục. Sử dụng sát thương tầm xa của Sniper Naranthir và Caster Lucia để dồn sát thương xuyên giáp, vô hiệu hóa lớp phòng ngự đối phương.",
  },

  // --- ARENA META TEAMS (Đội hình 4 tướng) ---
  {
    id: "arena-1",
    name: "Meta Arena Tốc Độ Ám / Quang",
    winrate: "74.8%",
    popularity: "Tier 0 (Arena)",
    mode: "arena",
    defenseTeam: [
      findChar("Divergent Opaeni", 0),
      findChar("Claire", 1),
      findChar("Divergent Apathy", 2),
      findChar("Bernice", 3),
    ],
    counterTeam: [
      findChar("Shani", 4),
      findChar("Feliz", 5),
      findChar("Ariel", 6),
      findChar("Hestia", 7),
    ],
    strategyGuide:
      "Đội hình thủ 4 tướng này phụ thuộc vào tốc độ sốc sát thương đầu trận của Divergent Opaeni và Claire. Giải pháp: Sử dụng Shani và Ariel tạo khiên phòng thủ vững chắc, sau đó dùng Feliz và Hestia phản công dứt điểm chủ lực đối phương.",
  },
  {
    id: "arena-2",
    name: "Meta Arena Trâu Phản Đòn (Stall Turtle)",
    winrate: "68.2%",
    popularity: "Phổ biến",
    mode: "arena",
    defenseTeam: [
      findChar("Ariel", 0),
      findChar("Gaeta", 1),
      findChar("Celeste", 2),
      findChar("Noclyn", 3),
    ],
    counterTeam: [
      findChar("Rosalie", 4),
      findChar("Naranthir", 5),
      findChar("Lucia", 6),
      findChar("Carolyn", 7),
    ],
    strategyGuide:
      "Team địch siêu trâu với 2 Defender (Ariel, Gaeta) và Medic hồi phục. Sử dụng sát thương tầm xa của Sniper Naranthir và Caster Lucia để dồn sát thương xuyên giáp, vô hiệu hóa lớp phòng ngự đối phương.",
  },
  {
    id: "arena-3",
    name: "Meta Arena Càn Quét Hệ Hỏa & Tốc Độ",
    winrate: "65.5%",
    popularity: "Tháp Trên",
    mode: "arena",
    defenseTeam: [
      findChar("Shani", 0),
      findChar("Feliz", 1),
      findChar("Rosalie", 2),
      findChar("Lucia", 3),
    ],
    counterTeam: [
      findChar("Ariel", 4),
      findChar("Hestia", 5),
      findChar("Gaeta", 6),
      findChar("Celeste", 7),
    ],
    strategyGuide:
      "Đội hình thuần Hỏa với sát thương bộc phát mạnh mẽ. Đưa các tướng hệ Thủy như Ariel, Hestia vào trận để kích hoạt 15% lợi thế ngũ hành, giảm thiểu sát thương nhận vào từ hệ Hỏa.",
  },
];
