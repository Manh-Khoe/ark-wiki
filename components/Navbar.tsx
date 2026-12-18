"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { User } from "@supabase/supabase-js";
import {
  supabase,
  isSupabaseConfigured,
  getPublicDisplayName,
  getUserAvatar,
  fetchOpenChallengesCount,
} from "@/utils/supabase";
import {
  Zap,
  Swords,
  Flame,
  LogOut,
  User as UserIcon,
  Loader2,
  HelpCircle,
  Trophy,
  Settings,
  Heart,
  ChevronDown,
  Gift,
  ShieldCheck,
  Lock,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { useLanguage, TranslationKey } from "@/contexts/LanguageContext";
import GuideModal from "@/components/GuideModal";
import UserAvatar from "@/components/ui/UserAvatar";

function GoogleIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        fill="#EA4335"
      />
    </svg>
  );
}

interface NavItem {
  nameKey: TranslationKey;
  fallbackName: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  {
    nameKey: "nav_matchup",
    fallbackName: "Khắc Chế & Meta",
    href: "/",
    icon: Swords,
  },
  {
    nameKey: "nav_challenges",
    fallbackName: "Thử Thách",
    href: "/challenges",
    icon: Flame,
  },
  {
    nameKey: "nav_gvg",
    fallbackName: "Tính Tốc GVG",
    href: "/gvg",
    icon: Zap,
  },
  {
    nameKey: "nav_codes",
    fallbackName: "Kho Code",
    href: "/codes",
    icon: Gift,
  },
  {
    nameKey: "nav_leaderboard",
    fallbackName: "Bảng Xếp Hạng",
    href: "/leaderboard",
    icon: Trophy,
  },
];

export default function Navbar() {
  const pathname = usePathname();
  const { language, t } = useLanguage();
  const isVi = language === "vi";
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [ingameName, setIngameName] = useState<string | null>(null);
  const [navAvatarUrl, setNavAvatarUrl] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [openChallengesCount, setOpenChallengesCount] = useState<number>(0);

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const loadOpenCount = () => {
      fetchOpenChallengesCount().then((cnt) => {
        if (active) setOpenChallengesCount(cnt);
      });
    };
    loadOpenCount();
    window.addEventListener("ark-challenges-updated", loadOpenCount);
    return () => {
      active = false;
      window.removeEventListener("ark-challenges-updated", loadOpenCount);
    };
  }, [pathname]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        const nextUser = session?.user ?? null;
        setUser((prev) => (prev?.id === nextUser?.id ? prev : nextUser));
        setAuthLoading(false);
      })
      .catch(() => {
        setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser((prev) => (prev?.id === nextUser?.id ? prev : nextUser));
      setAuthLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Truy vấn ingame_name, role và custom_avatar_url từ bảng profiles (lắng nghe cập nhật live từ /profile)
  const currentUserId = user?.id ?? null;
  useEffect(() => {
    if (!currentUserId || !isSupabaseConfigured) {
      setIngameName(null);
      setNavAvatarUrl(null);
      setUserRole(null);
      return;
    }

    const fetchNavProfile = async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("ingame_name, role, avatar_url, custom_avatar_url")
        .eq("id", currentUserId)
        .maybeSingle();

      if (!error && data) {
        setIngameName(data.ingame_name || null);
        setUserRole(data.role || null);
        setNavAvatarUrl(getUserAvatar(data));
        return;
      }

      // Fallback an toàn nếu cột custom_avatar_url chưa migrate
      const { data: fallback } = await supabase
        .from("profiles")
        .select("ingame_name, role, avatar_url")
        .eq("id", currentUserId)
        .maybeSingle();
      if (fallback) {
        setIngameName(fallback.ingame_name || null);
        setUserRole(fallback.role || null);
        setNavAvatarUrl(getUserAvatar(fallback));
      }
    };

    fetchNavProfile();

    const handleProfileUpdated = () => {
      fetchNavProfile();
    };
    window.addEventListener("ark-profile-updated", handleProfileUpdated);
    return () => {
      window.removeEventListener("ark-profile-updated", handleProfileUpdated);
    };
  }, [currentUserId]);

  // Handle click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setProfileDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleGoogleLogin = async () => {
    if (!isSupabaseConfigured) {
      setAuthNotice(
        isVi
          ? "Chưa cấu hình Supabase! Vui lòng kiểm tra file .env.local."
          : "Supabase is not configured! Check your .env.local file."
      );
      setTimeout(() => setAuthNotice(null), 4000);
      return;
    }
    setIsLoggingIn(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo:
            typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      if (error) throw error;
    } catch (err: any) {
      console.error("Lỗi đăng nhập Google:", err);
      setAuthNotice(
        err.message ||
          (isVi ? "Không thể khởi động đăng nhập Google!" : "Failed to start Google sign-in!")
      );
      setTimeout(() => setAuthNotice(null), 4000);
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setUserRole(null);
      setProfileDropdownOpen(false);
    } catch (err: any) {
      console.error("Lỗi đăng xuất:", err);
    }
  };

  const userAvatar =
    navAvatarUrl ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    "";
  const userDisplayName = getPublicDisplayName({
    id: user?.id,
    ingame_name: ingameName,
  });

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-[#E2E8F0] bg-white/95 dark:border-white/[0.08] dark:bg-[#0B0E14]/95 backdrop-blur-md transition-colors">
        <div className="mx-auto flex h-14 md:h-16 w-full max-w-7xl items-center justify-between px-3 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <div className="flex items-center gap-4 shrink-0">
            <Link
              href="/"
              className="group flex items-center transition-opacity hover:opacity-90"
            >
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="font-black tracking-wider text-slate-900 dark:text-slate-100 text-base sm:text-lg">
                    ARK<span className="text-cyan-600 dark:text-cyan-400">:</span>RECODE
                  </span>
                  <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
                    Hub
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                  {t("nav_tagline", "Hệ sinh thái tiện ích game thủ")}
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-1.5">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center gap-1.5 lg:gap-2 rounded-lg px-3 py-1.5 text-xs lg:text-sm font-medium transition-colors duration-150 shrink-0 ${
                    isActive
                      ? "bg-slate-100 text-cyan-600 dark:bg-[#131822] dark:text-cyan-400 font-bold"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#131822] dark:hover:text-slate-100"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive
                        ? "text-cyan-600 dark:text-cyan-400"
                        : "text-slate-400"
                    }`}
                  />
                  <span>{t(item.nameKey, item.fallbackName)}</span>
                  {item.href === "/challenges" && openChallengesCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-black leading-none">
                      {openChallengesCount > 99 ? "99+" : openChallengesCount}
                    </span>
                  )}
                  {item.href === "/gvg" && !authLoading && !user && (
                    <Lock className="h-3 w-3 text-slate-400 opacity-75 shrink-0" />
                  )}
                  {isActive && (
                    <span className="absolute bottom-0 left-2.5 right-2.5 h-[2px] bg-cyan-500 dark:bg-cyan-400 rounded-full" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Area: [?] Help + Guest Donate (Mobile) + Profile Dropdown / Login + Theme Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Help Button [?] — hiện cả Desktop & Mobile vì Mobile không còn ngăn kéo 3 gạch */}
            <button
              type="button"
              onClick={() => setHelpModalOpen(true)}
              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:border-cyan-500 hover:text-cyan-600 dark:border-white/[0.08] dark:bg-[#131822] dark:text-slate-300 dark:hover:border-cyan-400 dark:hover:text-cyan-400 transition-colors focus:outline-none"
              title={t("nav_help_title", "Hướng dẫn sử dụng Hub")}
              aria-label={t("nav_help_title", "Hướng dẫn sử dụng Hub")}
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {/* Quick Donate link on Mobile for guests (signed-in users have Donate in profile dropdown) */}
            {!authLoading && !user && (
              <Link
                href="/donate"
                className="md:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-rose-500 hover:border-rose-400 dark:border-white/[0.08] dark:bg-[#131822] transition-colors"
                title={t("nav_donate", "Ủng hộ dự án")}
                aria-label={t("nav_donate", "Ủng hộ dự án")}
              >
                <Heart className="h-4 w-4" />
              </Link>
            )}

            {/* User Profile / Login */}
            {authLoading ? (
              <div className="h-8 w-8 sm:w-24 rounded-lg bg-slate-100 dark:bg-[#131822] animate-pulse" />
            ) : user ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setProfileDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-2 pl-0.5 sm:pl-1 pr-0.5 sm:pr-2 py-0.5 sm:py-1 rounded-full border border-[#E2E8F0] dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#131822] hover:border-cyan-500/50 transition-colors focus:outline-none"
                  aria-expanded={profileDropdownOpen}
                >
                  <UserAvatar
                    src={userAvatar}
                    name={userDisplayName}
                    sizeClass="w-7 h-7 sm:w-8 sm:h-8"
                    className="ring-1 ring-cyan-500/30"
                  />
                  <span className="hidden sm:inline-block max-w-[100px] truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {userDisplayName}
                  </span>
                  <ChevronDown
                    className={`hidden sm:inline-block h-3.5 w-3.5 text-slate-400 transition-transform ${
                      profileDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Dropdown Menu */}
                {profileDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#E2E8F0] dark:border-white/[0.08] bg-white dark:bg-[#131822] shadow-lg py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    {/* User Info Header */}
                    <div className="px-4 py-2 border-b border-[#E2E8F0] dark:border-white/[0.08] space-y-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {userDisplayName}
                      </p>
                      <span
                        className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          userRole === "admin"
                            ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                            : userRole === "contributor"
                            ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400"
                            : "bg-slate-100 dark:bg-[#1A2130] text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {userRole === "admin"
                          ? t("role_admin", "Quản trị viên (Admin)")
                          : userRole === "contributor"
                          ? t("role_contributor", "Người đóng góp (Contributor)")
                          : t("role_viewer", "Thành viên (Viewer)")}
                      </span>
                    </div>

                    {/* Navigation Links */}
                    <div className="py-1">
                      <Link
                        href="/profile"
                        onClick={() => setProfileDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#1A2130] transition-colors"
                      >
                        <UserIcon className="h-4 w-4 text-cyan-500" />
                        <span>{t("nav_profile", "Hồ sơ cá nhân")}</span>
                      </Link>

                      <Link
                        href="/settings"
                        onClick={() => setProfileDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#1A2130] transition-colors"
                      >
                        <Settings className="h-4 w-4 text-slate-400" />
                        <span>{t("nav_settings", "Cài đặt & Giao diện")}</span>
                      </Link>

                      <Link
                        href="/donate"
                        onClick={() => setProfileDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#1A2130] transition-colors"
                      >
                        <Heart className="h-4 w-4 text-rose-500" />
                        <span>{t("nav_donate", "Ủng hộ dự án")}</span>
                      </Link>

                      {userRole === "admin" && (
                        <Link
                          href="/admin"
                          onClick={() => setProfileDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <ShieldCheck className="h-4 w-4 text-rose-500" />
                          <span>{t("nav_admin", "Quản Trị Hệ Thống")}</span>
                        </Link>
                      )}
                    </div>

                    {/* Divider & Logout */}
                    <div className="border-t border-[#E2E8F0] dark:border-white/[0.08] pt-1 mt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 transition-colors"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>{t("nav_logout", "Đăng xuất")}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isLoggingIn}
                className="inline-flex h-8 sm:h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-white/[0.08] bg-white dark:bg-[#131822] hover:border-slate-300 dark:hover:border-white/[0.15] px-2.5 sm:px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors active:scale-95 shrink-0"
                title={t("nav_login", "Đăng nhập với Google")}
              >
                {isLoggingIn ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-500" />
                ) : (
                  <GoogleIcon className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="hidden sm:inline">{t("nav_signin", "Đăng nhập")}</span>
              </button>
            )}

            {/* Theme Toggle Button */}
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (Fixed 5-item thumb bar) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 inset-x-0 z-40 md:hidden border-t border-[#E2E8F0] dark:border-white/[0.08] bg-white/95 dark:bg-[#0B0E14]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[60px] max-w-lg mx-auto">
          {[
            {
              href: "/",
              label: isVi ? "Khắc Chế" : "Matchup",
              icon: Swords,
            },
            {
              href: "/challenges",
              label: isVi ? "Thử Thách" : "Challenges",
              icon: Flame,
              badge: openChallengesCount,
            },
            {
              href: "/gvg",
              label: isVi ? "Tính Tốc" : "Speed",
              icon: Zap,
            },
            {
              href: "/leaderboard",
              label: isVi ? "BXH" : "Rank",
              icon: Trophy,
            },
            {
              href: "/codes",
              label: isVi ? "Code" : "Codes",
              icon: Gift,
            },
          ].map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive
                    ? "text-cyan-600 dark:text-cyan-400 font-bold"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium"
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 inset-x-3 h-[2px] rounded-full bg-cyan-500 dark:bg-cyan-400" />
                )}
                <div className="relative flex items-center justify-center">
                  <Icon className="h-[19px] w-[19px]" />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-amber-500 text-white text-[9px] font-black leading-none ring-2 ring-white dark:ring-[#0B0E14]">
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] leading-tight truncate max-w-full">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Guide & Help Modal */}
      <GuideModal
        isOpen={helpModalOpen}
        onClose={() => setHelpModalOpen(false)}
      />

      {authNotice && (
        <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 rounded-xl bg-rose-600 text-white px-4 py-2.5 text-xs font-bold shadow-xl animate-in fade-in slide-in-from-bottom-2">
          {authNotice}
        </div>
      )}
    </>
  );
}
