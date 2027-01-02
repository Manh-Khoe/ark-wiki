import { createClient } from "@supabase/supabase-js";
import {
  Character,
  REAL_CHARACTERS,
  SlotCharacter,
  findCharacterByName,
} from "@/data/mockCharacters";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

// Kiểm tra xem người dùng đã cấu hình biến môi trường Supabase chưa
export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabaseAnonKey && 
  !supabaseUrl.includes("placeholder")
);

// Khởi tạo Supabase client (fallback an toàn để không crash app khi chưa có .env.local)
export const supabase = createClient(
  supabaseUrl || "https://your-project.supabase.co",
  supabaseAnonKey || "your-anon-key"
);

export interface AuthorProfile {
  id?: string;
  display_name: string;
  avatar_url?: string;
  custom_avatar_url?: string | null;
  role?: string;
  player_id?: string | null;
  ingame_name?: string | null;
  guild_name?: string | null;
  bio?: string | null;
  custom_title?: string | null;
  penalty_points?: number | null;
  total_donated?: number;
  created_at?: string | null;
  preferences?: {
    theme?: "light" | "dark" | "system";
    [key: string]: any;
  } | null;
}

/**
 * Chuẩn hóa chuỗi tiếng Việt về dạng không dấu (hỗ trợ tạo slug sạch và tìm kiếm thông minh)
 */
export function normalizeVietnamese(str: string = ""): string {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

/**
 * Kiểm tra chuỗi có khớp từ khóa tìm kiếm tiếng Việt không phân biệt dấu và hoa/thường hay không
 */
export function matchesVietnameseSearch(
  text?: string | null,
  query?: string
): boolean {
  const normalizedQuery = normalizeVietnamese(query || "").toLowerCase().trim();
  if (!normalizedQuery) return true;
  const normalizedText = normalizeVietnamese(text || "").toLowerCase();
  return normalizedText.includes(normalizedQuery);
}

/**
 * Cắt gọn tên tướng dài theo dạng giữ phần đuôi (VD: "Spider Lily Julia" -> "...Lily Julia")
 */
export function formatShortCharName(name: string, maxLength = 12): string {
  const raw = (name || "").trim();
  if (!raw || raw.length <= maxLength) return raw;

  const words = raw.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    let suffix = words[words.length - 1];
    for (let i = words.length - 2; i >= 0; i--) {
      const candidate = `${words[i]} ${suffix}`;
      if (candidate.length <= maxLength) {
        suffix = candidate;
      } else {
        break;
      }
    }
    if (suffix.length <= maxLength) {
      return `...${suffix}`;
    }
  }

  const sliceLen = Math.max(1, maxLength - 3);
  return `...${raw.slice(-sliceLen)}`;
}

/**
 * Lấy ảnh đại diện ưu tiên của thành viên (ưu tiên custom_avatar_url, mặc định avatar_url Google)
 */
export function getUserAvatar(
  profile?: { custom_avatar_url?: string | null; avatar_url?: string | null } | null
): string | null {
  return profile?.custom_avatar_url || profile?.avatar_url || null;
}

export const AVATAR_CACHE_KEY_PREFIX = "ark_custom_avatar_";
const AVATAR_CACHE_EMPTY_SENTINEL = "__EMPTY__";

export function getAvatarCacheKey(userId: string): string {
  return `${AVATAR_CACHE_KEY_PREFIX}${userId}`;
}

/**
 * Đọc cache avatar đã xác thực từ localStorage theo từng tài khoản.
 * - Trả về `null` nếu chưa có cache (cần hiện Skeleton chờ bảng `profiles`, tuyệt đối không lấy tạm ảnh Google từ `user_metadata`).
 * - Trả về chuỗi URL (hoặc `""` nếu đã xác nhận không có ảnh) khi đã có cache.
 */
export function readCachedUserAvatar(userId?: string | null): string | null {
  if (!userId || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getAvatarCacheKey(userId));
    if (raw === null) return null;
    return raw === AVATAR_CACHE_EMPTY_SENTINEL ? "" : raw;
  } catch {
    return null;
  }
}

/**
 * Ghi cache avatar đã xác nhận từ bảng `profiles` vào localStorage theo key riêng của user.
 */
export function writeCachedUserAvatar(
  userId?: string | null,
  avatarUrl?: string | null
): void {
  if (!userId || typeof window === "undefined") return;
  try {
    const clean = avatarUrl?.trim() || "";
    window.localStorage.setItem(
      getAvatarCacheKey(userId),
      clean || AVATAR_CACHE_EMPTY_SENTINEL
    );
  } catch {}
}

/**
 * Xóa cache avatar khi người dùng đăng xuất (nếu không truyền userId sẽ dọn toàn bộ key `ark_custom_avatar_*`).
 */
export function clearCachedUserAvatar(userId?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      window.localStorage.removeItem(getAvatarCacheKey(userId));
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(AVATAR_CACHE_KEY_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {}
}

export const ROLE_CACHE_KEY_PREFIX = "ark_cached_role_";

export function getRoleCacheKey(userId: string): string {
  return `${ROLE_CACHE_KEY_PREFIX}${userId}`;
}

export function readCachedUserRole(
  userId?: string | null
): "viewer" | "contributor" | "admin" | null {
  if (!userId || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getRoleCacheKey(userId));
    if (raw === "admin" || raw === "contributor" || raw === "viewer") {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeCachedUserRole(
  userId?: string | null,
  role?: string | null
): void {
  if (!userId || typeof window === "undefined") return;
  try {
    const normalized =
      role === "admin" || role === "contributor" || role === "viewer"
        ? role
        : "viewer";
    window.localStorage.setItem(getRoleCacheKey(userId), normalized);
  } catch {}
}

export function clearCachedUserRole(userId?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      window.localStorage.removeItem(getRoleCacheKey(userId));
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(ROLE_CACHE_KEY_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {}
}

/**
 * Công thức quy đổi điểm cống hiến (1 giải pháp = +20đ • 1 lượt thích = +100đ • 1.000đ donate = +50đ + điểm thưởng Thử Thách, trừ điểm phạt nếu có)
 */
export function calculateContributorPoints(
  totalCounters: number = 0,
  totalUpvotes: number = 0,
  penaltyPoints: number = 0,
  totalDonated: number = 0,
  challengeBonusPoints: number = 0
): number {
  const donatedBonus = Math.floor(Math.max(0, Number(totalDonated || 0)) / 1000) * 50;
  const raw =
    Number(totalCounters || 0) * 20 +
    Number(totalUpvotes || 0) * 100 +
    donatedBonus +
    Number(challengeBonusPoints || 0) -
    Number(penaltyPoints || 0);
  return Math.max(0, raw);
}

export interface SupporterBadge {
  label: string;
  tier: "diamond" | "gold";
}

/**
 * Huy hiệu vinh danh Mạnh Thường Quân dựa trên tổng số tiền đã donate (đã xác minh)
 */
export function getSupporterBadge(totalDonated: number = 0): SupporterBadge | null {
  const amount = Number(totalDonated || 0);
  if (amount >= 500_000) {
    return { label: "Đại Mạnh Thường Quân", tier: "diamond" };
  }
  if (amount > 0) {
    return { label: "Mạnh Thường Quân", tier: "gold" };
  }
  return null;
}

// HỆ THỐNG 20 CẢNH GIỚI TU TIÊN (CULTIVATION REALMS)
// Dựa trên total_points (1 giải pháp = +20đ • 1 lượt thích = +100đ • 1.000đ donate = +50đ)
export interface RankTier {
  title: string;
  minPoints: number;
  maxPoints: number;
  color: string;
  badgeClass: string;
}

export const RANK_TIERS: RankTier[] = [
  {
    title: "Đạp Thiên Đế Cảnh",
    minPoints: 1_000_000,
    maxPoints: Infinity,
    color: "amber-rose-purple",
    badgeClass: "bg-gradient-to-r from-amber-400/25 via-rose-500/25 to-purple-500/25 text-amber-500 dark:text-amber-300 border-amber-400/50 shadow-xs font-black",
  },
  {
    title: "Đế Cảnh",
    minPoints: 250_000,
    maxPoints: 999_999,
    color: "amber-rose",
    badgeClass: "bg-gradient-to-r from-amber-500/20 to-rose-500/20 text-amber-600 dark:text-amber-400 border-amber-500/40 font-bold",
  },
  {
    title: "Hỗn Độn Cảnh",
    minPoints: 150_000,
    maxPoints: 249_999,
    color: "purple-indigo",
    badgeClass: "bg-gradient-to-r from-purple-500/20 to-indigo-500/20 text-purple-600 dark:text-purple-400 border-purple-500/40 font-bold",
  },
  {
    title: "Đạo Tổ",
    minPoints: 80_000,
    maxPoints: 149_999,
    color: "cyan-blue",
    badgeClass: "bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-600 dark:text-cyan-400 border-cyan-500/40 font-bold",
  },
  {
    title: "Thánh Nhân",
    minPoints: 50_000,
    maxPoints: 79_999,
    color: "yellow-amber",
    badgeClass: "bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/40 font-bold",
  },
  {
    title: "Thiên Tôn",
    minPoints: 30_000,
    maxPoints: 49_999,
    color: "amber",
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 font-bold",
  },
  {
    title: "Chí Tôn",
    minPoints: 20_000,
    maxPoints: 29_999,
    color: "orange",
    badgeClass: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30 font-bold",
  },
  {
    title: "Chuẩn Đế",
    minPoints: 15_000,
    maxPoints: 19_999,
    color: "rose",
    badgeClass: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30 font-bold",
  },
  {
    title: "Đại La Kim Tiên",
    minPoints: 12_000,
    maxPoints: 14_999,
    color: "fuchsia",
    badgeClass: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400 border-fuchsia-500/30 font-semibold",
  },
  {
    title: "Kim Tiên",
    minPoints: 10_000,
    maxPoints: 11_999,
    color: "pink",
    badgeClass: "bg-pink-500/15 text-pink-600 dark:text-pink-400 border-pink-500/30 font-semibold",
  },
  {
    title: "Huyền Tiên",
    minPoints: 8_000,
    maxPoints: 9_999,
    color: "purple",
    badgeClass: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30 font-semibold",
  },
  {
    title: "Chân Tiên",
    minPoints: 6_000,
    maxPoints: 7_999,
    color: "indigo",
    badgeClass: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30 font-semibold",
  },
  {
    title: "Phi Thăng",
    minPoints: 5_000,
    maxPoints: 5_999,
    color: "violet",
    badgeClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30 font-semibold",
  },
  {
    title: "Đại Thừa",
    minPoints: 4_000,
    maxPoints: 4_999,
    color: "sky",
    badgeClass: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30 font-semibold",
  },
  {
    title: "Hợp Thể",
    minPoints: 3_000,
    maxPoints: 3_999,
    color: "blue",
    badgeClass: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30 font-semibold",
  },
  {
    title: "Luyện Hư",
    minPoints: 2_000,
    maxPoints: 2_999,
    color: "cyan",
    badgeClass: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30 font-semibold",
  },
  {
    title: "Hóa Thần",
    minPoints: 1_500,
    maxPoints: 1_999,
    color: "teal",
    badgeClass: "bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30 font-semibold",
  },
  {
    title: "Nguyên Anh",
    minPoints: 1_000,
    maxPoints: 1_499,
    color: "emerald",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-semibold",
  },
  {
    title: "Kim Đan",
    minPoints: 500,
    maxPoints: 999,
    color: "amber",
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 font-semibold",
  },
  {
    title: "Phàm Nhân",
    minPoints: 0,
    maxPoints: 499,
    color: "slate",
    badgeClass: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
  },
];

export interface UserRankProgress {
  title: string;
  badgeClass: string;
  currentPoints: number;
  currentRank: RankTier;
  nextRankName: string | null;
  nextRankPoints: number | null;
  pointsToNext: number;
  progressPercent: number;
}

/**
 * Trả về thông tin cảnh giới chi tiết, thanh tiến độ và mốc kế tiếp
 */
export function getUserRankInfo(
  points: number = 0,
  customTitle?: string | null
): UserRankProgress {
  const currentRankIndex = RANK_TIERS.findIndex((t) => points >= t.minPoints);
  const currentRank =
    currentRankIndex !== -1
      ? RANK_TIERS[currentRankIndex]
      : RANK_TIERS[RANK_TIERS.length - 1];

  // Cảnh giới kế tiếp nằm ở index (currentRankIndex - 1) do mảng sắp xếp giảm dần
  const nextRank =
    currentRankIndex > 0 ? RANK_TIERS[currentRankIndex - 1] : null;
  const nextRankName = nextRank ? nextRank.title : null;
  const nextRankPoints = nextRank ? nextRank.minPoints : null;

  let progressPercent = 100;
  let pointsToNext = 0;

  if (nextRankPoints !== null) {
    const range = nextRankPoints - currentRank.minPoints;
    const earned = Math.max(0, points - currentRank.minPoints);
    progressPercent =
      range > 0 ? Math.min(100, Math.max(0, Math.round((earned / range) * 100))) : 0;
    pointsToNext = Math.max(0, nextRankPoints - points);
  }

  const title =
    customTitle && customTitle.trim() !== ""
      ? customTitle.trim()
      : currentRank.title;
  const badgeClass =
    customTitle && customTitle.trim() !== ""
      ? "bg-gradient-to-r from-amber-500/20 to-purple-500/20 text-amber-600 dark:text-amber-300 border-amber-500/40 font-black"
      : currentRank.badgeClass;

  return {
    title,
    badgeClass,
    currentPoints: points,
    currentRank,
    nextRankName,
    nextRankPoints,
    pointsToNext,
    progressPercent,
  };
}

/**
 * Trả về danh hiệu cảnh giới tương ứng với điểm đóng góp hoặc custom_title
 */
export function getUserRankTitle(
  points: number = 0,
  customTitle?: string | null
): string {
  if (customTitle && customTitle.trim() !== "") {
    return customTitle.trim();
  }
  const found = RANK_TIERS.find((t) => points >= t.minPoints);
  return found ? found.title : "Phàm Nhân";
}

/**
 * Trả về class style badge của danh hiệu
 */
export function getUserRankBadgeClass(
  points: number = 0,
  customTitle?: string | null
): string {
  if (customTitle && customTitle.trim() !== "") {
    return "bg-gradient-to-r from-amber-500/20 to-purple-500/20 text-amber-600 dark:text-amber-300 border-amber-500/40 font-black";
  }
  const found = RANK_TIERS.find((t) => points >= t.minPoints);
  return found
    ? found.badgeClass
    : "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20";
}

/**
 * SQL View: contributor_leaderboard record
 */
export interface ContributorLeaderboardItem {
  id: string;
  display_name: string;
  avatar_url?: string;
  custom_avatar_url?: string | null;
  player_id?: string | null;
  ingame_name?: string | null;
  guild_name?: string | null;
  bio?: string | null;
  custom_title?: string | null;
  penalty_points?: number | null;
  total_donated?: number;
  challenge_bonus_points?: number | null;
  total_counters: number;
  total_upvotes: number;
  total_points: number;
}

/**
 * Lấy tên hiển thị công khai an toàn (bảo vệ quyền riêng tư Google Account)
 * 1. Ưu tiên Tên In-Game (IGN) nếu đã thiết lập
 * 2. Tuyệt đối KHÔNG hiển thị tên thật Google, tự sinh biệt danh 'Chiến Lược Gia #XXXX'
 */
export function getPublicDisplayName(
  profile?: { id?: string | null; ingame_name?: string | null } | null
): string {
  if (profile?.ingame_name && profile.ingame_name.trim() !== "") {
    return profile.ingame_name.trim();
  }
  if (profile?.id && typeof profile.id === "string") {
    const clean = profile.id.replace(/-/g, "");
    const code = (clean.length >= 4 ? clean.slice(0, 4) : profile.id.slice(0, 4)).toUpperCase();
    return `Chiến Lược Gia #${code}`;
  }
  return "Chiến Lược Gia #ARK";
}

/**
 * Bản ghi bảng `public.donations`
 */
export interface DonationRecord {
  id: string;
  user_id?: string | null;
  donor_name: string;
  amount: number;
  message?: string | null;
  is_verified: boolean;
  created_at: string;
}

/**
 * Bản ghi SQL View `public.top_donators`
 */
export interface TopDonatorRecord {
  user_id?: string | null;
  donor_name: string;
  avatar_url?: string | null;
  custom_avatar_url?: string | null;
  total_amount: number;
  donation_count: number;
}

// BỘ TAG CHIẾN THUẬT CHUẨN (TACTICAL TAGS)
export interface TacticalTag {
  id: string;
  label: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  activeClass: string;
  customStyle?: React.CSSProperties;
  customActiveStyle?: React.CSSProperties;
}

export interface MasterTagRecord {
  id: string;
  slug?: string;
  label: string;
  color_scheme: string;
  color?: string;
  sort_order?: number;
  is_active?: boolean;
  created_at?: string;
}

function hexToHsl(hex: string): { h: number; s: number; l: number } | null {
  const clean = hex.replace(/^#/, "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;

  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = Math.max(0, Math.min(100, s)) / 100;
  const lNorm = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) =>
    lNorm - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

export function getTagColorClasses(color: string): {
  bgClass: string;
  textClass: string;
  borderClass: string;
  activeClass: string;
  customStyle?: React.CSSProperties;
  customActiveStyle?: React.CSSProperties;
} {
  if (color && color.startsWith("#")) {
    const rawHex = color.trim();
    const hsl = hexToHsl(rawHex);

    if (!hsl) {
      return {
        bgClass: "bg-cyan-500/10",
        textClass: "text-cyan-700 dark:text-cyan-300",
        borderClass: "border-cyan-500/35 dark:border-cyan-400/50",
        activeClass: "bg-cyan-600 text-white border-cyan-500 shadow-xs",
      };
    }

    // Light Mode: đảm bảo không quá nhạt trên nền trắng và không đen đặc
    const isAchromatic = hsl.s < 14;
    const lightTextHex = isAchromatic
      ? "#334155"
      : hslToHex(hsl.h, Math.max(hsl.s, 65), Math.min(Math.max(hsl.l, 28), 44));
    const lightActiveHex = isAchromatic
      ? "#334155"
      : hslToHex(hsl.h, Math.max(hsl.s, 68), Math.min(Math.max(hsl.l, 36), 48));

    // Dark Mode: nâng độ sáng chữ & viền cho các màu tối/xám (VD: tag "Khắc Chế") để nổi bật ngang các tag sáng
    const darkTextHex = isAchromatic
      ? "#E2E8F0"
      : hslToHex(hsl.h, Math.max(hsl.s, 78), Math.max(hsl.l, 72));
    const darkBorderBase = isAchromatic
      ? "#94A3B8"
      : hslToHex(hsl.h, Math.max(hsl.s, 75), Math.max(hsl.l, 66));
    const darkActiveBgHex = isAchromatic
      ? "#475569"
      : hslToHex(hsl.h, Math.max(hsl.s, 72), Math.min(Math.max(hsl.l, 46), 56));

    return {
      bgClass: "ark-tag-dynamic",
      textClass: "",
      borderClass: "",
      activeClass: "ark-tag-dynamic-active",
      customStyle: {
        "--ark-tag-bg": `${lightTextHex}16`,
        "--ark-tag-text": lightTextHex,
        "--ark-tag-border": `${lightTextHex}4D`,
        "--ark-tag-dark-bg": `${darkBorderBase}24`,
        "--ark-tag-dark-text": darkTextHex,
        "--ark-tag-dark-border": `${darkBorderBase}7A`,
      } as React.CSSProperties,
      customActiveStyle: {
        "--ark-tag-active-bg": lightActiveHex,
        "--ark-tag-active-border": lightActiveHex,
        "--ark-tag-active-shadow": `${lightActiveHex}4D`,
        "--ark-tag-dark-active-bg": darkActiveBgHex,
        "--ark-tag-dark-active-text": "#ffffff",
        "--ark-tag-dark-active-border": darkTextHex,
        "--ark-tag-dark-active-shadow": `${darkBorderBase}55`,
      } as React.CSSProperties,
    };
  }

  switch (color) {
    case "rose":
      return {
        bgClass: "bg-rose-500/10 dark:bg-rose-500/15",
        textClass: "text-rose-600 dark:text-rose-300",
        borderClass: "border-rose-500/30 dark:border-rose-400/45",
        activeClass: "bg-rose-500 text-white border-rose-600 shadow-xs shadow-rose-500/30",
      };
    case "amber":
      return {
        bgClass: "bg-amber-500/10 dark:bg-amber-500/15",
        textClass: "text-amber-600 dark:text-amber-300",
        borderClass: "border-amber-500/30 dark:border-amber-400/45",
        activeClass: "bg-amber-500 text-white border-amber-600 shadow-xs shadow-amber-500/30",
      };
    case "emerald":
      return {
        bgClass: "bg-emerald-500/10 dark:bg-emerald-500/15",
        textClass: "text-emerald-600 dark:text-emerald-300",
        borderClass: "border-emerald-500/30 dark:border-emerald-400/45",
        activeClass: "bg-emerald-500 text-white border-emerald-600 shadow-xs shadow-emerald-500/30",
      };
    case "purple":
      return {
        bgClass: "bg-purple-500/10 dark:bg-purple-500/15",
        textClass: "text-purple-600 dark:text-purple-300",
        borderClass: "border-purple-500/30 dark:border-purple-400/45",
        activeClass: "bg-purple-600 text-white border-purple-700 shadow-xs shadow-purple-500/30",
      };
    case "sky":
    case "cyan":
    case "blue":
      return {
        bgClass: "bg-sky-500/10 dark:bg-sky-500/15",
        textClass: "text-sky-600 dark:text-sky-300",
        borderClass: "border-sky-500/30 dark:border-sky-400/45",
        activeClass: "bg-sky-500 text-white border-sky-600 shadow-xs shadow-sky-500/30",
      };
    case "indigo":
      return {
        bgClass: "bg-indigo-500/10 dark:bg-indigo-500/15",
        textClass: "text-indigo-600 dark:text-indigo-300",
        borderClass: "border-indigo-500/30 dark:border-indigo-400/45",
        activeClass: "bg-indigo-500 text-white border-indigo-600 shadow-xs shadow-indigo-500/30",
      };
    case "slate":
    case "gray":
      return {
        bgClass: "bg-slate-500/10 dark:bg-slate-400/15",
        textClass: "text-slate-700 dark:text-slate-200",
        borderClass: "border-slate-400/40 dark:border-slate-400/50",
        activeClass: "bg-slate-700 dark:bg-slate-600 text-white border-slate-500 shadow-xs",
      };
    case "orange":
    default:
      return {
        bgClass: "bg-orange-500/10 dark:bg-orange-500/15",
        textClass: "text-orange-600 dark:text-orange-300",
        borderClass: "border-orange-500/30 dark:border-orange-400/45",
        activeClass: "bg-orange-500 text-white border-orange-600 shadow-xs shadow-orange-500/30",
      };
  }
}

export const TACTICAL_TAGS: TacticalTag[] = [
  {
    id: "lose_red_sword",
    label: "Dễ mất kiếm đỏ",
    color: "rose",
    bgClass: "bg-rose-500/10",
    textClass: "text-rose-600 dark:text-rose-400",
    borderClass: "border-rose-500/30",
    activeClass: "bg-rose-500 text-white border-rose-600 shadow-xs shadow-rose-500/30",
  },
  {
    id: "check_gear",
    label: "Cần Check Gear",
    color: "amber",
    bgClass: "bg-amber-500/10",
    textClass: "text-amber-600 dark:text-amber-400",
    borderClass: "border-amber-500/30",
    activeClass: "bg-amber-500 text-white border-amber-600 shadow-xs shadow-amber-500/30",
  },
  {
    id: "safe_gold_ticket",
    label: "Farm vé vàng an toàn",
    color: "emerald",
    bgClass: "bg-emerald-500/10",
    textClass: "text-emerald-600 dark:text-emerald-400",
    borderClass: "border-emerald-500/30",
    activeClass: "bg-emerald-500 text-white border-emerald-600 shadow-xs shadow-emerald-500/30",
  },
  {
    id: "core_team",
    label: "Dành cho Core Team",
    color: "purple",
    bgClass: "bg-purple-500/10",
    textClass: "text-purple-600 dark:text-purple-400",
    borderClass: "border-purple-500/30",
    activeClass: "bg-purple-600 text-white border-purple-700 shadow-xs shadow-purple-500/30",
  },
  {
    id: "clean_up",
    label: "Mục tiêu dọn dẹp",
    color: "sky",
    bgClass: "bg-sky-500/10",
    textClass: "text-sky-600 dark:text-sky-400",
    borderClass: "border-sky-500/30",
    activeClass: "bg-sky-500 text-white border-sky-600 shadow-xs shadow-sky-500/30",
  },
  {
    id: "speed_dependent",
    label: "Phụ thuộc Speed",
    color: "orange",
    bgClass: "bg-orange-500/10",
    textClass: "text-orange-600 dark:text-orange-400",
    borderClass: "border-orange-500/30",
    activeClass: "bg-orange-500 text-white border-orange-600 shadow-xs shadow-orange-500/30",
  },
];

let cachedDynamicTags: TacticalTag[] | null = null;

export async function fetchMasterTags(): Promise<TacticalTag[]> {
  try {
    if (!isSupabaseConfigured) return [];
    const { data, error } = await supabase
      .from("master_tags")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error || !data || data.length === 0) {
      cachedDynamicTags = [];
      return [];
    }

    const tags: TacticalTag[] = data.map((t) => {
      const scheme = t.color_scheme || t.color || "amber";
      const colorStyles = getTagColorClasses(scheme);
      return {
        id: t.id,
        label: t.label,
        color: scheme as any,
        ...colorStyles,
      };
    });

    cachedDynamicTags = tags;
    return tags;
  } catch {
    return [];
  }
}

export function getTacticalTag(
  tagLabelOrId: string,
  customList?: TacticalTag[]
): TacticalTag | undefined {
  const list = customList || cachedDynamicTags || TACTICAL_TAGS;
  const found = list.find(
    (t) => t.id === tagLabelOrId || t.label.toLowerCase() === tagLabelOrId.toLowerCase()
  );
  if (found) return found;

  // Fallback nếu tag mới chưa có trong list
  return TACTICAL_TAGS.find(
    (t) => t.id === tagLabelOrId || t.label.toLowerCase() === tagLabelOrId.toLowerCase()
  );
}

// BẢNG 1: MATCHUPS (Đề bài phòng thủ)
export interface MatchupRecord {
  id: string;
  matchup_hash?: string;
  mode?: "gvg" | "arena";
  season_id?: string;
  author_id?: string | null;
  author?: AuthorProfile | null;
  profiles?: AuthorProfile | AuthorProfile[] | null;
  defense_team?: (string | SlotCharacter)[]; // Thuộc tính tiện ích sau khi join team_members
  tags?: string[];
  def_win_rate?: number | null;
  sample_matches?: number | null;
  created_at?: string;
}

// BẢNG 2: COUNTERS (Giải pháp tấn công)
export interface CounterRecord {
  id: string;
  matchup_id: string;
  author_id?: string | null;
  author?: AuthorProfile | null;
  profiles?: AuthorProfile | AuthorProfile[] | null;
  counter_team: (string | SlotCharacter)[]; // Thuộc tính tiện ích sau khi join team_members
  note: string;
  votes: number;
  tags?: string[];
  wins?: number;
  losses?: number;
  created_at?: string;
}

// BẢNG 3: TEAM_MEMBERS (Chi tiết từng tướng trong đội hình - Relational)
export interface TeamMemberRecord {
  id?: string;
  parent_id: string; // ID của matchup (khi team_type='defense') hoặc counter (khi team_type='offense')
  team_type: "defense" | "offense";
  slot_index: number; // 1, 2, 3, 4
  character_name: string;
  bond_id?: string | null;
  gears?: string[];
  created_at?: string;
}

// BẢNG MASTER
export interface CharacterMetaBuild {
  top_bond?: string;
  bond_rate?: number;
  top_sets?: string;
  set_rate?: number;
  [key: string]: any;
}

export interface MasterCharacterRecord {
  id: string;
  name: string;
  element?: string;
  role?: string;
  avatar_url?: string;
  detail_url?: string;
  rarity?: number;
  meta_build?: CharacterMetaBuild | null;
  is_active?: boolean;
}

export interface MasterBondRecord {
  id: string;
  name: string;
  name_vi?: string | null;
  class?: string;
  thumbnail_url?: string;
  is_active?: boolean;
}

export interface CharacterTelemetryRecord {
  id?: string;
  character_name: string;
  character_id?: string | null;
  speed: number;
  bond_id?: string | null;
  hp?: string | null;
  has_immunity?: boolean;
  author_id?: string | null;
  created_at?: string;
}

export interface CharacterTelemetryStats {
  min: number;
  max: number;
  avg: number;
  immunity_rate: number;
  sample_count: number;
}

export interface MasterGearRecord {
  id: string;
  name: string;
  requires: number;
  icon?: string;
  local_icon?: string;
  effect?: string;
}

// BẢNG REDEEM_CODES (GIFTCODE GAME)
export interface RedeemCodeRecord {
  id: string;
  code: string;
  reward_desc: string;
  expires_at?: string | null;
  is_active: boolean;
  created_at?: string;
}

// Cache cục bộ cho Meta Builds, Rarity & Live Master Characters để tránh re-fetch liên tục
let cachedMetaBuilds: Record<string, CharacterMetaBuild> | null = null;
let cachedCharacterRarities: Record<string, number> | null = null;
let cachedMasterCharacters: Record<string, Character> | null = null;
let metaBuildsFetchPromise: Promise<Record<string, CharacterMetaBuild>> | null = null;

function normalizeMasterElement(el?: string | null): Character["element"] {
  const val = (el || "").toLowerCase().trim();
  if (val === "fire" || val === "flame" || val === "hỏa") return "Flame";
  if (val === "water" || val === "thủy") return "Water";
  if (val === "nature" || val === "wind" || val === "earth" || val === "mộc") return "Nature";
  if (val === "light" || val === "quang") return "Light";
  if (val === "dark" || val === "ám") return "Dark";
  return "Flame";
}

/**
 * Xóa cache Meta Builds, Rarity, Master Characters và Trang Bị để cập nhật ngay lập tức khi Admin chỉnh sửa
 */
export function invalidateMetaBuildsCache(): void {
  cachedMetaBuilds = null;
  cachedCharacterRarities = null;
  cachedMasterCharacters = null;
  metaBuildsFetchPromise = null;
  characterEquipmentStatsCache.clear();
  pendingStatsRequests.clear();
}

/**
 * Lấy danh sách thống kê Meta Build, Rarity & thông tin đầy đủ (avatar/element/role) của toàn bộ tướng từ bảng master_characters
 */
export async function getMasterMetaBuilds(): Promise<Record<string, CharacterMetaBuild>> {
  if (cachedMetaBuilds) return cachedMetaBuilds;
  if (metaBuildsFetchPromise) return metaBuildsFetchPromise;

  metaBuildsFetchPromise = (async () => {
    try {
      if (!isSupabaseConfigured) return {};
      const { data, error } = await supabase
        .from("master_characters")
        .select("id, name, element, role, avatar_url, rarity, meta_build");

      if (error || !data) return {};

      const map: Record<string, CharacterMetaBuild> = {};
      const rarityMap: Record<string, number> = {};
      const charMap: Record<string, Character> = {};
      for (const row of data) {
        const parsedRarity = Number(row.rarity);
        const safeRarity = [3, 4, 5].includes(parsedRarity) ? parsedRarity : 5;
        const nameKey = row.name ? String(row.name).toLowerCase().trim() : "";
        const idKey = row.id ? String(row.id).toLowerCase().trim() : "";
        if (nameKey) rarityMap[nameKey] = safeRarity;
        if (idKey) rarityMap[idKey] = safeRarity;

        if (nameKey) {
          const staticMatch = REAL_CHARACTERS.find(
            (rc) =>
              rc.name.toLowerCase().trim() === nameKey ||
              (idKey && rc.id.toLowerCase().trim() === idKey)
          );
          const charObj: Character = {
            id: row.id || staticMatch?.id || `char-${nameKey.replace(/[^a-z0-9]+/g, "-")}`,
            name: row.name,
            element: row.element
              ? normalizeMasterElement(row.element)
              : staticMatch?.element || "Flame",
            role: (row.role || staticMatch?.role || "Warrior") as Character["role"],
            avatarUrl: row.avatar_url || staticMatch?.avatarUrl || "",
            rarity: safeRarity,
            stars: safeRarity,
          };
          charMap[nameKey] = charObj;
          if (idKey) charMap[idKey] = charObj;
        }

        if (row.meta_build && (row.meta_build.top_bond || row.meta_build.top_sets)) {
          map[row.name.toLowerCase().trim()] = row.meta_build;
          map[row.id] = row.meta_build;
        }
      }
      cachedMetaBuilds = map;
      cachedCharacterRarities = rarityMap;
      cachedMasterCharacters = charMap;
      return map;
    } catch {
      return {};
    } finally {
      metaBuildsFetchPromise = null;
    }
  })();

  return metaBuildsFetchPromise;
}

/**
 * Lấy map độ hiếm (rarity: 5 | 4 | 3) của toàn bộ tướng từ bảng master_characters (dùng chung cache)
 */
export async function getMasterCharacterRarities(): Promise<Record<string, number>> {
  if (cachedCharacterRarities) return cachedCharacterRarities;
  await getMasterMetaBuilds();
  return cachedCharacterRarities || {};
}

/**
 * Lấy map toàn bộ tướng sống từ bảng master_characters (dùng chung cache, hỗ trợ tướng mới thêm ngoài 210 tướng tĩnh)
 */
export async function getMasterCharactersMap(): Promise<Record<string, Character>> {
  if (cachedMasterCharacters) return cachedMasterCharacters;
  await getMasterMetaBuilds();
  return cachedMasterCharacters || {};
}

export function getCachedMasterCharactersMap(): Record<string, Character> | null {
  return cachedMasterCharacters;
}

/**
 * Tra cứu thông tin tướng ưu tiên danh sách sống từ Supabase (master_characters), chỉ fallback về static 210 tướng nếu chưa có trong DB
 */
export function resolveLiveCharacter(
  name?: string | null,
  liveMap?: Record<string, Character> | null
): Character | null {
  if (!name || name.trim() === "" || name === "[Trống]") return null;
  const key = name.toLowerCase().trim();
  const mapToUse = liveMap || cachedMasterCharacters;
  const fromLive = mapToUse?.[key];
  if (fromLive) {
    if (fromLive.avatarUrl) return fromLive;
    const staticFallback = REAL_CHARACTERS.find(
      (rc) => rc.name.toLowerCase().trim() === key
    );
    return staticFallback?.avatarUrl
      ? { ...fromLive, avatarUrl: staticFallback.avatarUrl }
      : fromLive;
  }
  return findCharacterByName(name);
}

export interface CommunityBondStat {
  bond_id: string;
  usage_count: number;
}

export interface CharacterEquipmentStats {
  metaBuild: CharacterMetaBuild | null;
  communityBonds: CommunityBondStat[];
  hasAnyData: boolean;
}

// In-memory cache cho thống kê trang bị của từng tướng
const characterEquipmentStatsCache = new Map<string, CharacterEquipmentStats>();
const pendingStatsRequests = new Map<string, Promise<CharacterEquipmentStats>>();

/**
 * Truy vấn dữ liệu thật kết hợp 2 nguồn từ Supabase:
 * 1. master_characters.meta_build (Thống kê chuẩn Top Guild)
 * 2. View public.character_bond_stats (Top 3 bond_id được cộng đồng sử dụng nhiều nhất)
 */
export async function fetchCharacterEquipmentStats(
  characterName: string,
  characterId?: string
): Promise<CharacterEquipmentStats> {
  const cacheKey = characterName.toLowerCase().trim();
  if (characterEquipmentStatsCache.has(cacheKey)) {
    return characterEquipmentStatsCache.get(cacheKey)!;
  }
  if (pendingStatsRequests.has(cacheKey)) {
    return pendingStatsRequests.get(cacheKey)!;
  }

  const promise = (async () => {
    try {
      if (!isSupabaseConfigured) {
        const emptyResult: CharacterEquipmentStats = {
          metaBuild: null,
          communityBonds: [],
          hasAnyData: false,
        };
        characterEquipmentStatsCache.set(cacheKey, emptyResult);
        return emptyResult;
      }

      // Nguồn 1: Cột meta_build của master_characters
      const metaBuilds = await getMasterMetaBuilds();
      const metaBuild =
        metaBuilds[cacheKey] ||
        (characterId ? metaBuilds[characterId.toLowerCase().trim()] : null) ||
        null;

      // Nguồn 2: Query từ View public.character_bond_stats (Top 3 bond_id)
      const { data: bondRows } = await supabase
        .from("character_bond_stats")
        .select("bond_id, usage_count")
        .ilike("character_id", characterName.trim())
        .order("usage_count", { ascending: false })
        .limit(3);

      const communityBonds: CommunityBondStat[] = (bondRows || [])
        .filter((r) => r.bond_id && r.bond_id.trim() !== "")
        .map((r) => ({
          bond_id: r.bond_id,
          usage_count: r.usage_count || 1,
        }));

      const hasMetaBuild = Boolean(
        metaBuild && (metaBuild.top_bond || metaBuild.top_sets)
      );
      const hasCommunityBonds = communityBonds.length > 0;
      const hasAnyData = hasMetaBuild || hasCommunityBonds;

      const result: CharacterEquipmentStats = {
        metaBuild: hasMetaBuild ? metaBuild : null,
        communityBonds,
        hasAnyData,
      };

      characterEquipmentStatsCache.set(cacheKey, result);
      return result;
    } catch (err) {
      console.error("Lỗi khi tải thống kê trang bị tướng:", err);
      const fallbackResult: CharacterEquipmentStats = {
        metaBuild: null,
        communityBonds: [],
        hasAnyData: false,
      };
      characterEquipmentStatsCache.set(cacheKey, fallbackResult);
      return fallbackResult;
    } finally {
      pendingStatsRequests.delete(cacheKey);
    }
  })();

  pendingStatsRequests.set(cacheKey, promise);
  return promise;
}

/**
 * Hàm tiện ích: Tái cấu trúc mảng SlotCharacter từ các dòng team_members
 */
export function reconstructTeamFromMembers(
  members: TeamMemberRecord[]
): SlotCharacter[] {
  if (!members || !Array.isArray(members)) return [];

  return [...members]
    .sort((a, b) => a.slot_index - b.slot_index)
    .map((m) => ({
      name: m.character_name,
      bond: m.bond_id || null,
      gears: m.gears || [],
    }));
}

/**
 * THUẬT TOÁN CHUẨN HÓA ĐỘI HÌNH (MATCHUP HASH) - BỎ QUA VỊ TRÍ
 * Nhận vào mảng tướng -> Lọc bỏ hoàn toàn các phần tử rỗng/null/undefined/chuỗi rỗng
 * -> Sắp xếp mảng theo bảng chữ cái A-Z -> Ghép lại bằng dấu gạch ngang ('-').
 *
 * Ví dụ:
 * ["Chloe", "Aoi", "Lily"]        => "aoi-chloe-lily"
 * ["Lily", "", "Chloe", "Aoi"]   => "aoi-chloe-lily"
 */
export function generateMatchupHash(
  teamArray: (string | null | undefined | { name?: string })[]
): string {
  if (!teamArray || !Array.isArray(teamArray)) return "";

  // 1. Chuẩn hóa tên tướng về chuỗi chữ thường, loại bỏ khoảng trắng thừa
  const names = teamArray
    .map((item) => {
      if (!item) return "";
      if (typeof item === "string") return item.trim().toLowerCase();
      return (item.name || "").trim().toLowerCase();
    })
    // 2. Lọc bỏ hoàn toàn các phần tử rỗng
    .filter((name) => name.length > 0)
    // 3. Sắp xếp danh sách tên theo bảng chữ cái A-Z
    .sort();

  // 4. Ghép lại bằng dấu gạch ngang
  return names.join("-");
}

// BẢNG 4: USER_VOTES (Bình chọn giải pháp)
export interface UserVoteRecord {
  id?: string;
  user_id: string;
  counter_id: string;
  vote_type: number;
  created_at?: string;
}

export interface ToggleVoteResult {
  success: boolean;
  hasVoted?: boolean;
  newVotes?: number;
  error?: string;
}

/**
 * Lấy danh sách ID các counter mà user hiện tại đã bình chọn
 */
export async function fetchUserVotedCounterIds(userId: string): Promise<string[]> {
  if (!isSupabaseConfigured || !userId) return [];
  try {
    const { data, error } = await supabase
      .from("user_votes")
      .select("counter_id")
      .eq("user_id", userId);

    if (error) {
      console.warn("Lỗi fetchUserVotedCounterIds:", error);
      return [];
    }

    return (data || []).map((r: any) => r.counter_id).filter(Boolean);
  } catch (err) {
    return [];
  }
}

/**
 * Toggle Vote cho một counter:
 * - Kiểm tra phiên đăng nhập (yêu cầu user đăng nhập)
 * - Chặn người dùng tự vote giải pháp của chính mình
 * - Kiểm tra bảng user_votes
 * - Chưa có: INSERT với vote_type = 1
 * - Đã có: DELETE record để hủy vote
 * - Đồng bộ và trả về số vote thực tế
 */
export async function toggleCounterVote(
  counterId: string,
  currentVotes: number = 0,
  authorId?: string | null
): Promise<ToggleVoteResult> {
  if (!isSupabaseConfigured) {
    return { success: false, error: "Chưa cấu hình Supabase!" };
  }

  // 1. Kiểm tra session
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) {
    return { success: false, error: "AUTH_REQUIRED" };
  }

  const userId = session.user.id;

  // 1b. Chặn tự vote bài của chính mình
  if (authorId && authorId === userId) {
    return {
      success: false,
      error: "SELF_VOTE_BLOCKED",
    };
  }

  try {
    // Nếu chưa có authorId từ client, truy vấn DB để đảm bảo chặn triệt để
    if (!authorId) {
      const { data: counterRow } = await supabase
        .from("counters")
        .select("author_id")
        .eq("id", counterId)
        .maybeSingle();

      if (counterRow?.author_id === userId) {
        return {
          success: false,
          error: "SELF_VOTE_BLOCKED",
        };
      }
    }

    // 2. Kiểm tra xem user đã vote counter này chưa
    const { data: existingVote, error: checkErr } = await supabase
      .from("user_votes")
      .select("id")
      .eq("user_id", userId)
      .eq("counter_id", counterId)
      .maybeSingle();

    if (checkErr && checkErr.code !== "PGRST116") {
      console.warn("Lỗi kiểm tra user_votes:", checkErr);
    }

    let hasVoted = false;

    if (existingVote?.id) {
      // 3a. Đã vote -> Hủy vote (DELETE)
      const { error: delErr } = await supabase
        .from("user_votes")
        .delete()
        .eq("id", existingVote.id);

      if (delErr) throw delErr;
      hasVoted = false;
    } else {
      // 3b. Chưa vote -> Thêm vote mới (INSERT)
      const { error: insErr } = await supabase
        .from("user_votes")
        .insert([
          {
            user_id: userId,
            counter_id: counterId,
            vote_type: 1,
          },
        ]);

      if (insErr) throw insErr;
      hasVoted = true;
    }

    // 4. Lấy tổng số vote thực tế từ bảng user_votes
    const { count: realCount } = await supabase
      .from("user_votes")
      .select("*", { count: "exact", head: true })
      .eq("counter_id", counterId);

    const updatedVotes =
      typeof realCount === "number"
        ? realCount
        : Math.max(0, currentVotes + (hasVoted ? 1 : -1));

    // 5. Đồng bộ số vote vào bảng counters
    await supabase
      .from("counters")
      .update({ votes: updatedVotes })
      .eq("id", counterId);

    return {
      success: true,
      hasVoted,
      newVotes: updatedVotes,
    };
  } catch (err: any) {
    console.error("Lỗi toggleCounterVote:", err);
    return {
      success: false,
      error: err?.message || "Không thể xử lý bình chọn. Vui lòng thử lại!",
    };
  }
}

/**
 * Tải toàn bộ thống kê thực chiến từ public.character_telemetry
 * Nhóm theo tên tướng (lowercase) để hiển thị badge tốc độ và miễn dịch
 */
export async function fetchAllTelemetryStats(): Promise<Record<string, CharacterTelemetryStats>> {
  if (!isSupabaseConfigured) return {};
  try {
    const { data, error } = await supabase
      .from("character_telemetry")
      .select("character_name, speed, has_immunity");

    if (error || !data) return {};

    const grouped: Record<string, { speeds: number[]; immunities: number }> = {};
    data.forEach((row) => {
      const name = (row.character_name || "").trim().toLowerCase();
      if (!name) return;
      if (!grouped[name]) {
        grouped[name] = { speeds: [], immunities: 0 };
      }
      const spd = Number(row.speed);
      if (typeof spd === "number" && !isNaN(spd) && spd > 0) {
        grouped[name].speeds.push(spd);
      }
      if (row.has_immunity) {
        grouped[name].immunities++;
      }
    });

    const result: Record<string, CharacterTelemetryStats> = {};
    Object.entries(grouped).forEach(([key, val]) => {
      if (val.speeds.length === 0) return;
      const min = Math.min(...val.speeds);
      const max = Math.max(...val.speeds);
      const sum = val.speeds.reduce((a, b) => a + b, 0);
      const avg = Math.round(sum / val.speeds.length);
      const immunity_rate = Math.round((val.immunities / val.speeds.length) * 100);
      result[key] = {
        min,
        max,
        avg,
        immunity_rate,
        sample_count: val.speeds.length,
      };
    });

    return result;
  } catch (err) {
    console.error("Lỗi khi tải telemetry stats:", err);
    return {};
  }
}

/**
 * Kiểm tra và làm sạch URL trước khi lưu hoặc render (chống javascript:/vbscript:/data XSS)
 */
export function sanitizeSafeUrl(url: string | null | undefined): string {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  // Cho phép đường dẫn tương đối an toàn bắt đầu bằng '/' (không phải '//')
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed;
    }
    return "";
  } catch {
    return "";
  }
}

/**
 * Làm sạch chuỗi text đầu vào: loại bỏ ký tự điều khiển nguy hiểm và giới hạn độ dài
 */
export function sanitizeTextInput(
  input: string | null | undefined,
  maxLength: number = 500
): string {
  if (!input || typeof input !== "string") return "";
  return input
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .trim()
    .slice(0, maxLength);
}

/**
 * Lưu các dòng chỉ số thực chiến GVG vào public.character_telemetry
 * Bắt buộc xác thực phiên đăng nhập và gắn author_id từ session để chống IDOR
 */
export async function saveCharacterTelemetry(
  records: CharacterTelemetryRecord[]
): Promise<{ count: number; error: any }> {
  if (!isSupabaseConfigured || records.length === 0) return { count: 0, error: null };
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      return { count: 0, error: new Error("Bạn cần đăng nhập để lưu dữ liệu thực chiến!") };
    }

    const sanitizedRecords = records.map((r) => ({
      character_name: sanitizeTextInput(r.character_name, 80),
      speed: Number(r.speed),
      bond_id: r.bond_id ? sanitizeTextInput(r.bond_id, 100) : null,
      hp: r.hp ? sanitizeTextInput(r.hp, 40) : null,
      has_immunity: Boolean(r.has_immunity),
      author_id: session.user.id,
    }));

    const { data, error } = await supabase
      .from("character_telemetry")
      .insert(sanitizedRecords)
      .select("id");

    if (error) throw error;
    return { count: data?.length || sanitizedRecords.length, error: null };
  } catch (err) {
    console.error("Lỗi khi lưu telemetry:", err);
    return { count: 0, error: err };
  }
}

// ==============================================================================
// HỆ THỐNG THỬ THÁCH GIẢI MÃ (CHALLENGES) & CẤU HÌNH ĐỘNG (SYSTEM_SETTINGS)
// ==============================================================================

export interface ChallengeConfig {
  max_open_per_user: number;
  max_daily_per_user: number;
  default_spam_penalty: number;
  x3_boost_threshold: number;
}

export const DEFAULT_CHALLENGE_CONFIG: ChallengeConfig = {
  max_open_per_user: 1,
  max_daily_per_user: 3,
  default_spam_penalty: 50,
  x3_boost_threshold: 3,
};

export type ChallengeStatus = "open" | "solved" | "closed";

export interface ChallengeRecord {
  id: string;
  matchup_id: string;
  author_id: string;
  note: string;
  status: ChallengeStatus;
  solved_by_counter_id?: string | null;
  solver_id?: string | null;
  reward_multiplier?: number | null;
  created_at: string;
  solved_at?: string | null;
  // Hydrated fields
  mode: "gvg" | "arena";
  matchup_hash: string;
  defense_team: (string | SlotCharacter)[];
  author?: AuthorProfile | null;
  boosts_count: number;
  has_boosted: boolean;
}

export interface UserChallengeQuota {
  openCount: number;
  dailyCount: number;
  config: ChallengeConfig;
}

/**
 * Lấy ngày YYYY-MM-DD hiện tại theo múi giờ Việt Nam (Asia/Ho_Chi_Minh)
 */
export function getVietnamDateString(dateInput: Date | string = new Date()): string {
  const dateObj = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(dateObj.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dateObj);
}

/**
 * Đọc cấu hình challenge_config từ public.system_settings (có fallback an toàn)
 */
export async function fetchChallengeConfig(): Promise<ChallengeConfig> {
  if (!isSupabaseConfigured) return DEFAULT_CHALLENGE_CONFIG;
  try {
    const { data, error } = await supabase
      .from("system_settings")
      .select("value")
      .eq("key", "challenge_config")
      .maybeSingle();

    if (error || !data?.value || typeof data.value !== "object") {
      return DEFAULT_CHALLENGE_CONFIG;
    }

    const raw = data.value as Partial<ChallengeConfig>;
    const rawPenalty = Number(raw.default_spam_penalty);
    return {
      max_open_per_user: Math.max(1, Number(raw.max_open_per_user) || DEFAULT_CHALLENGE_CONFIG.max_open_per_user),
      max_daily_per_user: Math.max(1, Number(raw.max_daily_per_user) || DEFAULT_CHALLENGE_CONFIG.max_daily_per_user),
      default_spam_penalty: Number.isFinite(rawPenalty)
        ? Math.max(0, rawPenalty)
        : DEFAULT_CHALLENGE_CONFIG.default_spam_penalty,
      x3_boost_threshold: Math.max(2, Number(raw.x3_boost_threshold) || DEFAULT_CHALLENGE_CONFIG.x3_boost_threshold),
    };
  } catch {
    return DEFAULT_CHALLENGE_CONFIG;
  }
}

/**
 * Đếm số lượng Thử Thách đang mở (status = 'open') cho Navbar / thanh nhắc
 */
export async function fetchOpenChallengesCount(): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  try {
    const { count, error } = await supabase
      .from("challenges")
      .select("id", { count: "exact", head: true })
      .eq("status", "open");

    if (error) return 0;
    return count || 0;
  } catch {
    return 0;
  }
}

/**
 * Lấy hạn mức đang mở và lượt tạo trong ngày (giờ VN) của 1 user
 */
export async function fetchUserChallengeQuota(userId: string): Promise<UserChallengeQuota> {
  const config = await fetchChallengeConfig();
  if (!isSupabaseConfigured || !userId) {
    return { openCount: 0, dailyCount: 0, config };
  }

  try {
    const { data, error } = await supabase
      .from("challenges")
      .select("id, status, created_at")
      .eq("author_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error || !data) {
      return { openCount: 0, dailyCount: 0, config };
    }

    const todayVn = getVietnamDateString(new Date());
    let openCount = 0;
    let dailyCount = 0;

    data.forEach((row: any) => {
      if (row.status === "open") openCount += 1;
      if (row.created_at && getVietnamDateString(row.created_at) === todayVn) {
        dailyCount += 1;
      }
    });

    return { openCount, dailyCount, config };
  } catch {
    return { openCount: 0, dailyCount: 0, config };
  }
}

/**
 * Kiểm tra xem 1 đội hình phòng thủ (qua matchup_hash) có đang có Thử Thách 'open' không
 */
export async function fetchOpenChallengeForHash(
  matchupHash: string,
  currentUserId?: string | null
): Promise<{
  challenge: ChallengeRecord | null;
  config: ChallengeConfig;
}> {
  const config = await fetchChallengeConfig();
  if (!isSupabaseConfigured || !matchupHash.trim()) {
    return { challenge: null, config };
  }

  try {
    const { data: matchup } = await supabase
      .from("matchups")
      .select("id, mode, matchup_hash")
      .eq("matchup_hash", matchupHash)
      .maybeSingle();

    if (!matchup?.id) {
      return { challenge: null, config };
    }

    const { data: challengeRow } = await supabase
      .from("challenges")
      .select("*")
      .eq("matchup_id", matchup.id)
      .eq("status", "open")
      .maybeSingle();

    if (!challengeRow) {
      return { challenge: null, config };
    }

    const [{ data: boosts }, { data: profile }] = await Promise.all([
      supabase
        .from("challenge_boosts")
        .select("user_id")
        .eq("challenge_id", challengeRow.id),
      supabase
        .from("profiles")
        .select("id, display_name, ingame_name, avatar_url, custom_avatar_url")
        .eq("id", challengeRow.author_id)
        .maybeSingle(),
    ]);

    const boostRows = boosts || [];
    const hasBoosted = Boolean(
      currentUserId && boostRows.some((b: any) => b.user_id === currentUserId)
    );

    return {
      challenge: {
        ...challengeRow,
        mode: (matchup.mode || "gvg").toLowerCase() === "arena" ? "arena" : "gvg",
        matchup_hash: matchup.matchup_hash || matchupHash,
        defense_team: [],
        author: profile || null,
        boosts_count: boostRows.length,
        has_boosted: hasBoosted,
      } as ChallengeRecord,
      config,
    };
  } catch {
    return { challenge: null, config };
  }
}

/**
 * Toggle +1 Cần giải cho một Thử Thách đang mở
 */
export async function toggleChallengeBoost(
  challengeId: string,
  userId: string,
  isCurrentlyBoosted: boolean
): Promise<{ success: boolean; hasBoosted: boolean; error?: string }> {
  if (!isSupabaseConfigured) {
    return { success: false, hasBoosted: isCurrentlyBoosted, error: "Supabase chưa được cấu hình!" };
  }
  if (!userId) {
    return { success: false, hasBoosted: isCurrentlyBoosted, error: "AUTH_REQUIRED" };
  }

  try {
    if (isCurrentlyBoosted) {
      const { error } = await supabase
        .from("challenge_boosts")
        .delete()
        .eq("challenge_id", challengeId)
        .eq("user_id", userId);
      if (error) throw error;
      return { success: true, hasBoosted: false };
    } else {
      const { error } = await supabase
        .from("challenge_boosts")
        .insert([{ challenge_id: challengeId, user_id: userId }]);
      if (error) throw error;
      return { success: true, hasBoosted: true };
    }
  } catch (err: any) {
    return {
      success: false,
      hasBoosted: isCurrentlyBoosted,
      error: err?.message || "Không thể cập nhật +1 Cần giải!",
    };
  }
}

/**
 * Tính tổng điểm thưởng Thử Thách (đã phá giải hợp lệ, không tự hỏi tự giải) cho 1 user:
 * - Người đăng kèo (author_id) khi kèo được giải: +20đ
 * - Người phá giải đầu tiên (solver_id): +(reward_multiplier - 1) * 20đ (x2 -> +20đ thêm, x3 -> +40đ thêm ngoài +20đ từ bảng counters)
 */
export async function fetchUserChallengeBonusPoints(
  targetUserId: string
): Promise<number> {
  if (!isSupabaseConfigured || !targetUserId) return 0;
  try {
    const { data, error } = await supabase
      .from("challenges")
      .select("author_id, solver_id, reward_multiplier, solved_by_counter_id")
      .eq("status", "solved")
      .not("solved_by_counter_id", "is", null)
      .not("solver_id", "is", null)
      .or(`author_id.eq.${targetUserId},solver_id.eq.${targetUserId}`);

    if (error || !data) return 0;

    let bonus = 0;
    data.forEach((row: any) => {
      if (!row.solver_id || row.solver_id === row.author_id) return;
      if (row.author_id === targetUserId) {
        bonus += 20;
      }
      if (row.solver_id === targetUserId) {
        const mult = Number(row.reward_multiplier || 2);
        bonus += Math.max(1, mult - 1) * 20;
      }
    });

    return bonus;
  } catch {
    return 0;
  }
}

/**
 * Truy vấn nhẹ mốc điểm cao nhất hiện tại trên toàn server từ view công khai `contributor_leaderboard`.
 * Cho phép cả khách chưa đăng nhập (`anon`) lẫn thành viên (`authenticated`) đọc theo RLS hiện tại; fallback an toàn về `0`.
 */
export async function fetchMaxServerScore(): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  try {
    const { data, error } = await supabase
      .from("contributor_leaderboard")
      .select("total_points")
      .order("total_points", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) return 0;
    return Math.max(0, Number(data.total_points) || 0);
  } catch {
    return 0;
  }
}

