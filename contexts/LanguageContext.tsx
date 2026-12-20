"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useTheme } from "next-themes";
import { User } from "@supabase/supabase-js";
import {
  supabase,
  isSupabaseConfigured,
  getUserAvatar,
  readCachedUserAvatar,
  writeCachedUserAvatar,
  clearCachedUserAvatar,
  readCachedUserRole,
  writeCachedUserRole,
  clearCachedUserRole,
} from "@/utils/supabase";

export type Language = "vi" | "en";
export type ThemeMode = "light" | "dark" | "system";
export type UserRole = "viewer" | "contributor" | "admin" | null;

export const translations = {
  vi: {
    // Common & Auth / RBAC
    common_loading: "Đang tải...",
    common_close: "Đóng",
    common_cancel: "Hủy",
    common_confirm: "Xác nhận",
    common_save: "Lưu",
    common_reset: "Đặt lại",
    common_back_home: "Về Trang Chủ",
    common_login_google: "Đăng nhập Google",
    common_search: "Tìm kiếm...",

    role_viewer: "Thành viên (Viewer)",
    role_contributor: "Người đóng góp (Contributor)",
    role_admin: "Quản trị viên (Admin)",

    role_gate_gvg_title: "Đăng Nhập Để Sử Dụng Tính Tốc GVG",
    role_gate_gvg_desc:
      "Đăng nhập tài khoản để sử dụng công cụ Tính Tốc GVG miễn phí.",
    role_gate_login_hint:
      "Hỗ trợ đầy đủ 4 cụm Tháp và mô phỏng Monte Carlo cho mọi thành viên đã đăng nhập Google.",
    role_gate_checking: "Đang kiểm tra quyền truy cập...",
    role_gate_save_locked:
      "Chỉ thành viên Contributor trở lên mới được đóng góp chiến thuật mới. Liên hệ Admin Guild để nâng quyền.",

    vote_login_title: "Yêu Cầu Đăng Nhập",
    vote_login_desc: "Vui lòng đăng nhập Google để bình chọn giải pháp.",
    vote_self_error: "Bạn không thể tự bình chọn cho chiến thuật của chính mình!",

    // Navbar
    nav_matchup: "Khắc Chế & Meta",
    nav_challenges: "Thử Thách",
    nav_gvg: "Tính Tốc GVG",
    nav_codes: "Kho Code",
    nav_leaderboard: "Bảng Xếp Hạng",
    nav_admin: "Quản Trị Hệ Thống",
    nav_profile: "Hồ sơ cá nhân",
    nav_settings: "Cài đặt & Giao diện",
    nav_donate: "Ủng hộ dự án",
    nav_login: "Đăng nhập với Google",
    nav_signin: "Đăng nhập",
    nav_logout: "Đăng xuất",
    nav_tagline: "Hệ sinh thái tiện ích game thủ",
    nav_help_title: "Hướng dẫn sử dụng Hub",

    // Home / Matchup Page
    home_title: "Khắc Chế & Đội Hình Meta",
    home_subtitle: "Bàn Chiến Thuật bố trận và phân tích tương khắc nhân vật Ark Re:Code",
    home_tab_gvg: "PvP Matchup",
    home_tab_single: "Đơn Mục Tiêu",
    home_tab_meta: "Meta Tier List",
    home_picker_select: "Chọn tướng:",
    home_picker_enemy: "Đội Phòng Thủ",
    home_picker_ally: "Đội Tấn Công",
    home_picker_slot: "Ô",
    home_picker_hint: "Bấm tướng để nạp. Tự động chuyển sang ô trống tiếp theo.",

    // Settings
    settings_title: "Cài Đặt & Giao Diện",
    settings_subtitle: "Tùy biến chế độ hiển thị, chủ đề màu sắc và cấu hình tiện ích cho Hub",
    settings_theme_title: "Giao Diện & Chủ Đề",
    settings_theme_subtitle: "Chọn chế độ hiển thị phù hợp với thiết bị của bạn",
    settings_theme_light: "Sáng (Light)",
    settings_theme_dark: "Tối (Dark)",
    settings_theme_system: "Hệ thống",
    settings_lang_title: "Ngôn Ngữ & Thuật Ngữ",
    settings_lang_subtitle: "Lựa chọn ngôn ngữ hiển thị trên toàn bộ hệ sinh thái Ark Re:Code Web Hub",
    settings_lang_vi: "Tiếng Việt",
    settings_lang_en: "English",
    settings_lang_hint: "Khi chọn Tiếng Việt, tên Bond & Trang bị sẽ hiển thị bản dịch tiếng Việt song song với tên gốc tiếng Anh.",
    settings_sync_logged_in: "Đã đăng nhập — Tự động lưu vào Hồ sơ Cloud & Thiết bị",
    settings_sync_logged_out: "Lưu trữ trên trình duyệt (Đăng nhập để đồng bộ đa thiết bị)",
    settings_saving: "Đang lưu...",
    settings_saved: "Đã lưu cài đặt!",
    settings_sfw_title: "Chế độ An toàn (Ẩn ảnh Bond NSFW)",
    settings_sfw_subtitle: "Thay thế hình ảnh Bond nhạy cảm bằng khung biểu tượng trung tính kèm tên Class khi chơi ở nơi công cộng.",
    settings_sfw_on: "Đang bật (SFW)",
    settings_sfw_off: "Đang tắt (Mặc định)",
    settings_data_title: "Dữ Liệu & Bảo Mật",
    settings_data_subtitle: "Quản lý bộ nhớ đệm trình duyệt và kết nối tài khoản",
    settings_clear_cache: "Dọn dẹp Cache trình duyệt",
    settings_clear_cache_desc: "Khôi phục cài đặt giao diện mặc định nếu gặp lỗi hiển thị.",
    settings_cache_cleared: "Đã dọn dẹp cache giao diện!",

    // GVG Calculator
    gvg_title: "Ark Re:Code GVG - Tính tốc độ",
    gvg_subtitle: "Tính độc lập 4 cụm Tháp. Thuật toán mô phỏng Monte Carlo trực tiếp trên trình duyệt.",
    gvg_calc_all: "Tính tất cả",
    gvg_copy_all: "Copy tất cả bảng",
    gvg_towers: "Cụm Tháp:",
    gvg_add_tower: "Thêm tháp tính tốc",
    gvg_my_team: "Phe mình",
    gvg_enemy_team: "Phe địch",
    gvg_team_top: "Team trên",
    gvg_team_bottom: "Team dưới",
    gvg_name: "Tên",
    gvg_speed: "Tốc độ",
    gvg_ag_bonus: "%Ag bonus",
    gvg_ag_main: "Ag chính",
    gvg_calculate: "Tính Tốc Độ",
    gvg_copy_table: "Copy bảng",
    gvg_save_telemetry: "Lưu thực chiến",
    gvg_clear: "Xóa nhập",
    gvg_collapse: "Thu gọn",
    gvg_expand: "Mở rộng",
    gvg_results_title: "Bảng kết quả dự đoán tốc độ",
    gvg_sure_first: "Chắc chắn đi trước",
    gvg_min_needed: "Cần tối thiểu",
    gvg_telemetry_badge: "Thực chiến",

    // Codes
    codes_title: "Kho Giftcode Ark Re:Code",
    codes_subtitle: "Cập nhật giftcode quà tặng chính thức, phần thưởng tân thủ và sự kiện",
    codes_copy: "Sao chép",
    codes_copied: "✓ Đã chép",
    codes_active: "Còn hạn",
    codes_expired: "Hết hạn",
    codes_how_to_redeem: "Hướng Dẫn Nhập Mã Giftcode Trong Game",
    codes_filter_all: "Tất cả",
    codes_filter_active: "Còn hiệu lực",
    codes_filter_expired: "Đã hết hạn",
    codes_search_placeholder: "Tìm mã code hoặc quà tặng...",
    codes_reward_label: "Phần Thưởng:",
    codes_expiry_label: "Hết hạn:",

    // Donate
    donate_title: "Ủng Hộ Dự Án Ark Re:Code Hub",
    donate_subtitle: "Duy trì máy chủ cơ sở dữ liệu, phát triển thêm tính năng Meta mới cho cộng đồng",

    // Leaderboard
    leaderboard_title: "Bảng Xếp Hạng Chiến Lược Gia",
    leaderboard_subtitle: "Vinh danh những người đóng góp đội hình khắc chế chất lượng nhất mùa giải",

    // Profile
    profile_title: "Hồ Sơ Cá Nhân",
    profile_public_title: "Hồ Sơ Chiến Lược Gia",

    // Matchup / Tactical Board
    matchup_title: "Bàn Chiến Thuật",
    matchup_calc_gvg: "Tính tốc GVG",
    matchup_save: "Lưu Chiến Thuật",
    matchup_tier_list: "Meta Tier List",
  },
  en: {
    // Common & Auth / RBAC
    common_loading: "Loading...",
    common_close: "Close",
    common_cancel: "Cancel",
    common_confirm: "Confirm",
    common_save: "Save",
    common_reset: "Reset",
    common_back_home: "Back to Home",
    common_login_google: "Sign in with Google",
    common_search: "Search...",

    role_viewer: "Viewer",
    role_contributor: "Contributor",
    role_admin: "Administrator",

    role_gate_gvg_title: "Sign In to Use GVG Speed Calculator",
    role_gate_gvg_desc:
      "Sign in to your account to use the GVG Speed Calculator for free.",
    role_gate_login_hint:
      "Full 4-tower Monte Carlo speed simulation unlocked for all signed-in members.",
    role_gate_checking: "Verifying access permissions...",
    role_gate_save_locked:
      "Only Contributors or Admins can submit new counter strategies. Contact a Guild Admin to upgrade your role.",

    vote_login_title: "Sign In Required",
    vote_login_desc: "Please sign in with Google to vote on strategies.",
    vote_self_error: "You cannot vote on your own strategy!",

    // Navbar
    nav_matchup: "Matchup & Meta",
    nav_challenges: "Challenges",
    nav_gvg: "GVG Calculator",
    nav_codes: "Giftcodes",
    nav_leaderboard: "Leaderboard",
    nav_admin: "Admin Control",
    nav_profile: "My Profile",
    nav_settings: "Settings",
    nav_donate: "Support Project",
    nav_login: "Sign in with Google",
    nav_signin: "Sign In",
    nav_logout: "Sign out",
    nav_tagline: "Tactical Companion Ecosystem",
    nav_help_title: "Hub User Guide",

    // Home / Matchup Page
    home_title: "Counter Picks & Meta Teams",
    home_subtitle: "Tactical board to compose formations and analyze character counters in Ark Re:Code",
    home_tab_gvg: "PvP Matchup",
    home_tab_single: "Single Target",
    home_tab_meta: "Meta Tier List",
    home_picker_select: "Select Hero:",
    home_picker_enemy: "Defense Team",
    home_picker_ally: "Attack Team",
    home_picker_slot: "Slot",
    home_picker_hint: "Tap a hero to fill. Automatically advances to the next empty slot.",

    // Settings
    settings_title: "Settings & Preferences",
    settings_subtitle: "Customize display mode, themes, language and hub preferences",
    settings_theme_title: "Theme & Appearance",
    settings_theme_subtitle: "Choose the display mode suitable for your screen",
    settings_theme_light: "Light",
    settings_theme_dark: "Dark",
    settings_theme_system: "System",
    settings_lang_title: "Language & Terminology",
    settings_lang_subtitle: "Select your preferred display language across Ark Re:Code Web Hub",
    settings_lang_vi: "Tiếng Việt",
    settings_lang_en: "English",
    settings_lang_hint: "When English is selected, official English terminology for characters, bonds and gears will be prioritized.",
    settings_sync_logged_in: "Signed in — Automatically synced to Cloud Profile & Device",
    settings_sync_logged_out: "Stored locally in browser (Sign in to sync across devices)",
    settings_saving: "Saving...",
    settings_saved: "Settings saved!",
    settings_sfw_title: "SFW Safe Mode (Hide NSFW Bond Images)",
    settings_sfw_subtitle: "Replace suggestive Bond thumbnails with neutral class icon placeholders for safe public browsing.",
    settings_sfw_on: "Enabled (SFW)",
    settings_sfw_off: "Disabled (Default)",
    settings_data_title: "Data & Privacy",
    settings_data_subtitle: "Manage browser cache and account sync",
    settings_clear_cache: "Clear Browser Cache",
    settings_clear_cache_desc: "Reset local UI preferences if display glitches occur.",
    settings_cache_cleared: "UI cache cleared!",

    // GVG Calculator
    gvg_title: "Ark Re:Code GVG - Speed Calculator",
    gvg_subtitle: "Simulate 4 Towers independently using browser-based Monte Carlo algorithm.",
    gvg_calc_all: "Calculate All",
    gvg_copy_all: "Copy All Tables",
    gvg_towers: "Towers:",
    gvg_add_tower: "Add Speed Tower",
    gvg_my_team: "Allies",
    gvg_enemy_team: "Enemies",
    gvg_team_top: "Top Team",
    gvg_team_bottom: "Bottom Team",
    gvg_name: "Name",
    gvg_speed: "Speed",
    gvg_ag_bonus: "%Ag bonus",
    gvg_ag_main: "Main Ag",
    gvg_calculate: "Calculate",
    gvg_copy_table: "Copy Table",
    gvg_save_telemetry: "Save Telemetry",
    gvg_clear: "Clear",
    gvg_collapse: "Collapse",
    gvg_expand: "Expand",
    gvg_results_title: "Predicted Speed Results",
    gvg_sure_first: "Guaranteed 1st",
    gvg_min_needed: "Min Required",
    gvg_telemetry_badge: "Telemetry",

    // Codes
    codes_title: "Ark Re:Code Giftcodes Hub",
    codes_subtitle: "Up-to-date official giftcodes, newbie packages and event rewards",
    codes_copy: "Copy",
    codes_copied: "✓ Copied",
    codes_active: "Active",
    codes_expired: "Expired",
    codes_how_to_redeem: "How to Redeem Giftcodes In-Game",
    codes_filter_all: "All",
    codes_filter_active: "Active",
    codes_filter_expired: "Expired",
    codes_search_placeholder: "Search code or rewards...",
    codes_reward_label: "Rewards:",
    codes_expiry_label: "Expires:",

    // Donate
    donate_title: "Support Ark Re:Code Hub",
    donate_subtitle: "Keep database servers running and fund new tactical tools for the community",

    // Leaderboard
    leaderboard_title: "Tacticians Leaderboard",
    leaderboard_subtitle: "Honoring top seasonal contributors sharing the best counter formations",

    // Profile
    profile_title: "My Profile",
    profile_public_title: "Tactician Profile",

    // Matchup / Tactical Board
    matchup_title: "Tactical Board",
    matchup_calc_gvg: "GVG Calculator",
    matchup_save: "Save Strategy",
    matchup_tier_list: "Meta Tier List",
  },
};

export type TranslationKey = keyof typeof translations.vi;

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => Promise<void>;
  t: (key: TranslationKey, fallback?: string) => string;
  theme: ThemeMode;
  resolvedTheme?: string;
  setTheme: (theme: ThemeMode) => Promise<void>;
  hideNsfwBonds: boolean;
  setHideNsfwBonds: (val: boolean) => void;
  user: User | null;
  userRole: UserRole;
  userAvatar: string;
  isAvatarLoading: boolean;
  isAuthLoading: boolean;
  refreshUserProfile: () => Promise<void>;
}

const LanguageContext = createContext<LanguageContextType>({
  language: "vi",
  setLanguage: async () => {},
  t: (key: TranslationKey, fallback?: string) => fallback || key,
  theme: "dark",
  resolvedTheme: "dark",
  setTheme: async () => {},
  hideNsfwBonds: false,
  setHideNsfwBonds: () => {},
  user: null,
  userRole: null,
  userAvatar: "",
  isAvatarLoading: false,
  isAuthLoading: true,
  refreshUserProfile: async () => {},
});

const LANGUAGE_STORAGE_KEY = "ark_language";
const THEME_STORAGE_KEY = "ark_theme";
const HIDE_NSFW_BONDS_STORAGE_KEY = "ark_hide_nsfw_bonds";

function normalizeUserRole(raw?: string | null): UserRole {
  if (raw === "admin" || raw === "contributor" || raw === "viewer") {
    return raw;
  }
  return "viewer";
}

function normalizeThemeMode(raw?: string | null): ThemeMode {
  if (raw === "light" || raw === "dark" || raw === "system") {
    return raw;
  }
  return "dark";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { theme: rawTheme, resolvedTheme, setTheme: setNextTheme } = useTheme();
  const theme = normalizeThemeMode(rawTheme);
  const [language, setLanguageState] = useState<Language>("vi");
  const [hideNsfwBonds, setHideNsfwBondsState] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole>(null);
  const [userAvatar, setUserAvatar] = useState<string>("");
  const [isAvatarLoading, setIsAvatarLoading] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const lastSyncedThemeUserIdRef = useRef<string | null>(null);
  const loadedProfileUserIdRef = useRef<string | null>(null);

  const loadProfileForUser = useCallback(async (targetUser: User | null, force = false) => {
    if (!targetUser || !isSupabaseConfigured) {
      lastSyncedThemeUserIdRef.current = null;
      loadedProfileUserIdRef.current = null;
      setUserRole(null);
      setUserAvatar("");
      setIsAvatarLoading(false);
      setIsAuthLoading(false);
      return;
    }

    const cachedAvatar = readCachedUserAvatar(targetUser.id);
    if (cachedAvatar !== null) {
      setUserAvatar(cachedAvatar);
      setIsAvatarLoading(false);
    } else if (loadedProfileUserIdRef.current !== targetUser.id) {
      setUserAvatar("");
      setIsAvatarLoading(true);
    }

    const cachedRole = readCachedUserRole(targetUser.id);
    if (cachedRole !== null) {
      setUserRole(cachedRole);
    } else if (loadedProfileUserIdRef.current !== targetUser.id) {
      setUserRole(null);
    }

    if (!force && loadedProfileUserIdRef.current === targetUser.id) {
      setIsAuthLoading(false);
      return;
    }
    loadedProfileUserIdRef.current = targetUser.id;

    try {
      let data: {
        role?: string | null;
        preferences?: any;
        avatar_url?: string | null;
        custom_avatar_url?: string | null;
      } | null = null;

      const { data: fullData, error: fullErr } = await supabase
        .from("profiles")
        .select("role, preferences, avatar_url, custom_avatar_url")
        .eq("id", targetUser.id)
        .maybeSingle();

      if (!fullErr) {
        data = fullData;
      } else {
        const { data: fallbackData } = await supabase
          .from("profiles")
          .select("role, preferences, avatar_url")
          .eq("id", targetUser.id)
          .maybeSingle();
        data = fallbackData;
      }

      const resolvedRole = normalizeUserRole(data?.role);
      writeCachedUserRole(targetUser.id, resolvedRole);
      setUserRole(resolvedRole);

      const metaAvatar =
        (targetUser.user_metadata?.avatar_url as string | undefined) ||
        (targetUser.user_metadata?.picture as string | undefined) ||
        "";
      if (metaAvatar.trim() && (!data?.avatar_url || data.avatar_url.trim() === "")) {
        supabase
          .from("profiles")
          .update({ avatar_url: metaAvatar.trim() })
          .eq("id", targetUser.id)
          .then(({ error: avatarErr }) => {
            if (avatarErr) {
              console.warn("Không thể đồng bộ avatar_url lên profiles:", avatarErr.message);
            }
          });
      }

      // Chỉ sau khi bảng profiles đã tải xong mới cho phép fallback về ảnh Google nếu chưa có custom_avatar_url
      const resolvedAvatar = getUserAvatar(data) || metaAvatar.trim() || "";
      writeCachedUserAvatar(targetUser.id, resolvedAvatar);
      setUserAvatar(resolvedAvatar);
      setIsAvatarLoading(false);

      const cloudLang = data?.preferences?.language;
      if (cloudLang === "vi" || cloudLang === "en") {
        setLanguageState(cloudLang);
        try {
          localStorage.setItem(LANGUAGE_STORAGE_KEY, cloudLang);
        } catch {}
      }

      const cloudTheme = data?.preferences?.theme;
      let existingLocalTheme: string | null = null;
      try {
        existingLocalTheme = localStorage.getItem(THEME_STORAGE_KEY);
      } catch {}
      // Chỉ đồng bộ theme từ cloud khi thiết bị chưa chủ động lưu ark_theme (tránh giật đổi theme giữa chừng sau OAuth)
      if (
        lastSyncedThemeUserIdRef.current !== targetUser.id &&
        !existingLocalTheme &&
        (cloudTheme === "light" || cloudTheme === "dark" || cloudTheme === "system")
      ) {
        lastSyncedThemeUserIdRef.current = targetUser.id;
        setNextTheme(cloudTheme);
        try {
          localStorage.setItem(THEME_STORAGE_KEY, cloudTheme);
        } catch {}
      } else {
        lastSyncedThemeUserIdRef.current = targetUser.id;
      }
    } catch {
      if (readCachedUserRole(targetUser.id) === null) {
        setUserRole("viewer");
      }
      setIsAvatarLoading(false);
    } finally {
      setIsAuthLoading(false);
    }
  }, [setNextTheme]);

  const refreshUserProfile = useCallback(async () => {
    await loadProfileForUser(user, true);
  }, [user, loadProfileForUser]);

  // Khởi tạo language & SFW mode từ localStorage & đồng bộ auth + role từ Supabase
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === "vi" || saved === "en") {
        setLanguageState(saved);
      }
      const savedSfw = localStorage.getItem(HIDE_NSFW_BONDS_STORAGE_KEY);
      if (savedSfw === "true") {
        setHideNsfwBondsState(true);
      }
    } catch {}

    if (!isSupabaseConfigured) {
      setIsAuthLoading(false);
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        const currentUser = session?.user ?? null;
        setUser((prev) => (prev?.id === currentUser?.id ? prev : currentUser));
        loadProfileForUser(currentUser);
      })
      .catch(() => {
        setIsAuthLoading(false);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        clearCachedUserAvatar();
        clearCachedUserRole();
      }
      const nextUser = session?.user ?? null;
      setUser((prev) => {
        if (prev?.id === nextUser?.id) return prev;
        return nextUser;
      });
      if (event === "TOKEN_REFRESHED" && nextUser && loadedProfileUserIdRef.current === nextUser.id) {
        return;
      }
      loadProfileForUser(nextUser);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [loadProfileForUser]);

  useEffect(() => {
    if (!user) return;
    const handleProfileUpdated = () => {
      const cached = readCachedUserAvatar(user.id);
      if (cached !== null) {
        setUserAvatar(cached);
        setIsAvatarLoading(false);
      }
      loadProfileForUser(user, true);
    };
    window.addEventListener("ark-profile-updated", handleProfileUpdated);
    return () => {
      window.removeEventListener("ark-profile-updated", handleProfileUpdated);
    };
  }, [user, loadProfileForUser]);

  const setLanguage = useCallback(
    async (newLang: Language) => {
      setLanguageState(newLang);
      try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, newLang);
      } catch {}

      // Đồng bộ vào Supabase profiles.preferences nếu đã đăng nhập
      if (user && isSupabaseConfigured) {
        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("preferences")
            .eq("id", user.id)
            .maybeSingle();

          const currentPrefs = profile?.preferences || {};
          await supabase
            .from("profiles")
            .update({
              preferences: {
                ...currentPrefs,
                language: newLang,
              },
            })
            .eq("id", user.id);
        } catch (err) {
          console.error("Lỗi đồng bộ ngôn ngữ lên Supabase:", err);
        }
      }
    },
    [user]
  );

  const setTheme = useCallback(
    async (newTheme: ThemeMode) => {
      setNextTheme(newTheme);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, newTheme);
      } catch {}

      if (user && isSupabaseConfigured) {
        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("preferences")
            .eq("id", user.id)
            .maybeSingle();

          const currentPrefs = (profile?.preferences as Record<string, unknown>) || {};
          await supabase
            .from("profiles")
            .update({
              preferences: {
                ...currentPrefs,
                theme: newTheme,
              },
            })
            .eq("id", user.id);
        } catch (err) {
          console.error("Lỗi đồng bộ giao diện lên Supabase:", err);
        }
      }
    },
    [user, setNextTheme]
  );

  const setHideNsfwBonds = useCallback((val: boolean) => {
    setHideNsfwBondsState(val);
    try {
      localStorage.setItem(HIDE_NSFW_BONDS_STORAGE_KEY, String(val));
    } catch {}
  }, []);

  const t = useCallback(
    (key: TranslationKey, fallback?: string): string => {
      const dict = translations[language] || translations.vi;
      return dict[key] || fallback || key;
    },
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
        theme,
        resolvedTheme,
        setTheme,
        hideNsfwBonds,
        setHideNsfwBonds,
        user,
        userRole,
        userAvatar,
        isAvatarLoading,
        isAuthLoading,
        refreshUserProfile,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
