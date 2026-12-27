"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { User } from "@supabase/supabase-js";
import {
  supabase,
  isSupabaseConfigured,
  getPublicDisplayName,
  getUserAvatar,
  readCachedUserAvatar,
  writeCachedUserAvatar,
  clearCachedUserAvatar,
  readCachedUserRole,
  writeCachedUserRole,
  clearCachedUserRole,
  fetchOpenChallengesCount,
} from "@/utils/supabase";
import {
  LogOut,
  User as UserIcon,
  Loader2,
  HelpCircle,
  Settings,
  Heart,
  ChevronDown,
  ShieldCheck,
  Lock,
} from "lucide-react";
import {
  CrossedSwordsIcon,
  CombatRecordIcon,
  HuntBeastIcon,
  SpeedChevronIcon,
  RankingPodiumIcon,
  GiftBoxIcon,
} from "@/components/icons/GameIcons";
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
    icon: CrossedSwordsIcon,
  },
  {
    nameKey: "nav_challenges",
    fallbackName: "Thử Thách",
    href: "/challenges",
    icon: HuntBeastIcon,
  },
  {
    nameKey: "nav_gvg",
    fallbackName: "Tính Tốc GVG",
    href: "/gvg",
    icon: SpeedChevronIcon,
  },
  {
    nameKey: "nav_codes",
    fallbackName: "Kho Code",
    href: "/codes",
    icon: GiftBoxIcon,
  },
  {
    nameKey: "nav_leaderboard",
    fallbackName: "Bảng Xếp Hạng",
    href: "/leaderboard",
    icon: RankingPodiumIcon,
  },
];

function MobileBottomNavContent({
  pathname,
  isVi,
  openChallengesCount,
  activeHomeTab,
  resolved = true,
  onInstantHomeTabChange,
}: {
  pathname: string;
  isVi: boolean;
  openChallengesCount: number;
  activeHomeTab: "pvp" | "meta";
  resolved?: boolean;
  onInstantHomeTabChange?: (tab: "pvp" | "meta") => void;
}) {
  const items = [
    {
      key: "matchup",
      href: "/",
      label: isVi ? "Khắc Chế" : "Matchup",
      icon: CrossedSwordsIcon,
      isActive: resolved ? pathname === "/" && activeHomeTab !== "meta" : false,
    },
    {
      key: "meta",
      href: "/?tab=meta",
      label: "Meta",
      icon: CombatRecordIcon,
      isActive: resolved ? pathname === "/" && activeHomeTab === "meta" : false,
    },
    {
      key: "challenges",
      href: "/challenges",
      label: isVi ? "Thử Thách" : "Challenges",
      icon: HuntBeastIcon,
      isActive: pathname === "/challenges",
      badge: openChallengesCount,
    },
    {
      key: "gvg",
      href: "/gvg",
      label: isVi ? "Tính Tốc" : "Speed",
      icon: SpeedChevronIcon,
      isActive: pathname === "/gvg",
    },
    {
      key: "leaderboard",
      href: "/leaderboard",
      label: isVi ? "BXH" : "Rank",
      icon: RankingPodiumIcon,
      isActive: pathname === "/leaderboard",
    },
  ];

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    item: (typeof items)[number]
  ) => {
    // Bấm lại đúng tab đang active khi đang cuộn dưới sâu -> cuộn mượt lên đỉnh trang
    if (item.isActive) {
      e.preventDefault();
      if (window.scrollY > 0) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    // Đang ở trang chủ "/" mà chuyển qua lại giữa Khắc Chế <-> Meta -> đồng bộ tức thì 1 khung hình
    if (
      pathname === "/" &&
      (item.key === "matchup" || item.key === "meta")
    ) {
      e.preventDefault();
      const nextHomeTab: "pvp" | "meta" =
        item.key === "meta" ? "meta" : "pvp";
      const targetUrl = nextHomeTab === "meta" ? "/?tab=meta" : "/";
      window.history.replaceState(null, "", targetUrl);
      onInstantHomeTabChange?.(nextHomeTab);
      window.dispatchEvent(
        new CustomEvent("ark-home-tab-change", {
          detail: { tab: nextHomeTab },
        })
      );
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      });
    }
  };

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-[60px] max-w-lg mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              prefetch={true}
              scroll={false}
              onClick={(e) => handleNavClick(e, item)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1 px-1 transition-colors ${
                item.isActive
                  ? "text-cyan-600 dark:text-cyan-400 font-bold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium"
              }`}
            >
              {item.isActive && (
                <span className="absolute top-0 inset-x-3 h-[2px] rounded-full bg-gradient-to-r from-cyan-500 to-blue-500" />
              )}
              <div className="relative flex items-center justify-center">
                <Icon className="h-5 w-5" />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-amber-500 text-white text-[9px] font-black leading-none ring-2 ring-white dark:ring-slate-950">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] leading-none truncate max-w-full">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function MobileBottomNavWithParams({
  pathname,
  isVi,
  openChallengesCount,
}: {
  pathname: string;
  isVi: boolean;
  openChallengesCount: number;
}) {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [activeHomeTab, setActiveHomeTab] = useState<"pvp" | "meta">(() =>
    tabParam === "meta" ? "meta" : "pvp"
  );
  const prevRouteKeyRef = useRef(`${pathname}?${tabParam || ""}`);

  useEffect(() => {
    setActiveHomeTab(tabParam === "meta" ? "meta" : "pvp");
    const nextRouteKey = `${pathname}?${tabParam || ""}`;
    if (prevRouteKeyRef.current !== nextRouteKey) {
      prevRouteKeyRef.current = nextRouteKey;
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      });
    }
  }, [pathname, tabParam]);

  useEffect(() => {
    const handleHomeTabChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: "pvp" | "meta" }>).detail;
      if (detail?.tab === "meta" || detail?.tab === "pvp") {
        setActiveHomeTab(detail.tab);
      }
    };
    const handlePopState = () => {
      if (window.location.pathname === "/") {
        const sp = new URLSearchParams(window.location.search);
        setActiveHomeTab(sp.get("tab") === "meta" ? "meta" : "pvp");
      }
    };
    window.addEventListener("ark-home-tab-change", handleHomeTabChange);
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("ark-home-tab-change", handleHomeTabChange);
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  return (
    <MobileBottomNavContent
      pathname={pathname}
      isVi={isVi}
      openChallengesCount={openChallengesCount}
      activeHomeTab={activeHomeTab}
      resolved={true}
      onInstantHomeTabChange={setActiveHomeTab}
    />
  );
}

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
  const [navProfileLoadedForId, setNavProfileLoadedForId] = useState<string | null>(null);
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
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        clearCachedUserAvatar();
        clearCachedUserRole();
      }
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
      setNavProfileLoadedForId(null);
      setUserRole(null);
      return;
    }

    let cancelled = false;
    const cached = readCachedUserAvatar(currentUserId);
    if (cached !== null) {
      setNavAvatarUrl(cached);
    }
    const cachedRole = readCachedUserRole(currentUserId);
    if (cachedRole !== null) {
      setUserRole(cachedRole);
    }

    const fetchNavProfile = async () => {
      const googleFallback =
        user?.user_metadata?.avatar_url ||
        user?.user_metadata?.picture ||
        "";

      const { data, error } = await supabase
        .from("profiles")
        .select("ingame_name, role, avatar_url, custom_avatar_url")
        .eq("id", currentUserId)
        .maybeSingle();

      if (cancelled) return;

      if (!error) {
        setIngameName(data?.ingame_name || null);
        writeCachedUserRole(currentUserId, data?.role || "viewer");
        setUserRole(data?.role || "viewer");
        const resolved = getUserAvatar(data) || googleFallback || "";
        writeCachedUserAvatar(currentUserId, resolved);
        setNavAvatarUrl(resolved);
        setNavProfileLoadedForId(currentUserId);
        return;
      }

      // Fallback an toàn nếu cột custom_avatar_url chưa migrate
      const { data: fallback } = await supabase
        .from("profiles")
        .select("ingame_name, role, avatar_url")
        .eq("id", currentUserId)
        .maybeSingle();

      if (cancelled) return;

      setIngameName(fallback?.ingame_name || null);
      writeCachedUserRole(currentUserId, fallback?.role || "viewer");
      setUserRole(fallback?.role || "viewer");
      const resolvedFallback = getUserAvatar(fallback) || googleFallback || "";
      writeCachedUserAvatar(currentUserId, resolvedFallback);
      setNavAvatarUrl(resolvedFallback);
      setNavProfileLoadedForId(currentUserId);
    };

    fetchNavProfile();

    const handleProfileUpdated = () => {
      const latestCached = readCachedUserAvatar(currentUserId);
      if (latestCached !== null) {
        setNavAvatarUrl(latestCached);
      }
      fetchNavProfile();
    };
    window.addEventListener("ark-profile-updated", handleProfileUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener("ark-profile-updated", handleProfileUpdated);
    };
  }, [currentUserId, user?.user_metadata?.avatar_url, user?.user_metadata?.picture]);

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
      clearCachedUserAvatar(user?.id);
      clearCachedUserRole(user?.id);
      await supabase.auth.signOut();
      setUser(null);
      setNavAvatarUrl(null);
      setNavProfileLoadedForId(null);
      setUserRole(null);
      setProfileDropdownOpen(false);
    } catch (err: any) {
      console.error("Lỗi đăng xuất:", err);
    }
  };

  const cachedNavAvatar = currentUserId ? readCachedUserAvatar(currentUserId) : null;
  const hasConfirmedNavProfile =
    Boolean(currentUserId) && navProfileLoadedForId === currentUserId;
  const isNavAvatarReady = hasConfirmedNavProfile || cachedNavAvatar !== null;
  const userAvatar = hasConfirmedNavProfile
    ? navAvatarUrl || ""
    : cachedNavAvatar !== null
    ? cachedNavAvatar
    : "";
  const userDisplayName = getPublicDisplayName({
    id: user?.id,
    ingame_name: ingameName,
  });

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/95 dark:border-slate-800 dark:bg-slate-950/95 md:backdrop-blur-md transition-colors">
        <div className="mx-auto flex h-14 md:h-16 w-full max-w-7xl items-center justify-between px-3 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <div className="flex items-center gap-4 shrink-0">
            <Link
              href="/"
              scroll={false}
              onClick={(e) => {
                if (pathname === "/") {
                  e.preventDefault();
                  const isMeta = new URLSearchParams(window.location.search).get("tab") === "meta";
                  if (isMeta) {
                    window.history.replaceState(null, "", "/");
                    window.dispatchEvent(
                      new CustomEvent("ark-home-tab-change", { detail: { tab: "pvp" } })
                    );
                    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
                  } else if (window.scrollY > 0) {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
                }
              }}
              className="group flex items-center transition-transform hover:scale-[1.01]"
            >
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="font-black tracking-wider text-slate-900 dark:text-white text-base sm:text-lg">
                    ARK<span className="text-cyan-500 dark:text-cyan-400">:</span>RECODE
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

          {/* Desktop Navigation (Exactly 4 clean links, no badges) */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-2">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  scroll={false}
                  onClick={(e) => {
                    if (item.href === "/" && pathname === "/") {
                      e.preventDefault();
                      const isMeta = new URLSearchParams(window.location.search).get("tab") === "meta";
                      if (isMeta) {
                        window.history.replaceState(null, "", "/");
                        window.dispatchEvent(
                          new CustomEvent("ark-home-tab-change", { detail: { tab: "pvp" } })
                        );
                        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
                      } else if (window.scrollY > 0) {
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }
                    } else if (isActive && window.scrollY > 0) {
                      e.preventDefault();
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                  }}
                  className={`relative flex items-center gap-1.5 lg:gap-2 rounded-lg px-3 py-1.5 text-xs lg:text-sm font-medium transition-all duration-200 shrink-0 ${
                    isActive
                      ? "bg-slate-100 text-cyan-600 dark:bg-slate-800/90 dark:text-cyan-400 font-bold shadow-2xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/50 dark:hover:text-white"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      isActive
                        ? "text-cyan-600 dark:text-cyan-400"
                        : "text-slate-400 dark:text-slate-400"
                    }`}
                  />
                  <span>{t(item.nameKey, item.fallbackName)}</span>
                  {item.href === "/challenges" && openChallengesCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-black leading-none shadow-2xs">
                      {openChallengesCount > 99 ? "99+" : openChallengesCount}
                    </span>
                  )}
                  {item.href === "/gvg" && !authLoading && !user && (
                    <Lock className="h-3 w-3 text-slate-400 opacity-75 shrink-0" />
                  )}
                  {isActive && (
                    <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Area: [Kho Code (Mobile)] -> [? Help] -> [ThemeToggle] -> [Avatar / Login (Far Right)] */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* 1. Kho Code Icon Button on Mobile Header */}
            <Link
              href="/codes"
              scroll={false}
              className={`md:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-all focus:outline-none ${
                pathname === "/codes"
                  ? "border-cyan-500/60 bg-cyan-500/15 text-cyan-600 dark:border-cyan-400/60 dark:bg-cyan-500/15 dark:text-cyan-400 shadow-2xs"
                  : "border-slate-300 bg-slate-100 text-slate-600 hover:border-cyan-500 hover:text-cyan-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-cyan-400 dark:hover:text-cyan-400"
              }`}
              title={t("nav_codes", "Kho Code")}
              aria-label={t("nav_codes", "Kho Code")}
            >
              <GiftBoxIcon className="h-4 w-4" />
            </Link>

            {/* 2. Help Button [?] — hiện cả Mobile & Desktop */}
            <button
              type="button"
              onClick={() => setHelpModalOpen(true)}
              className="inline-flex h-8 w-8 md:h-9 md:w-9 items-center justify-center rounded-lg border border-slate-300 bg-slate-100 text-slate-600 hover:border-cyan-500 hover:text-cyan-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-cyan-400 dark:hover:text-cyan-400 transition-all focus:outline-none"
              title={t("nav_help_title", "Hướng dẫn sử dụng Hub")}
              aria-label={t("nav_help_title", "Hướng dẫn sử dụng Hub")}
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {/* 3. Theme Toggle Button (Đặt trước Avatar/Login trên Mobile, giữ nguyên vị trí cuối trên Desktop) */}
            <div className="md:order-last">
              <ThemeToggle />
            </div>

            {/* 4. User Profile / Login (Tận cùng bên phải trên Mobile, trước ThemeToggle trên Desktop) */}
            {authLoading ? (
              <div className="h-8 w-8 sm:w-24 rounded-full bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ) : user ? (
              <div className="relative" ref={dropdownRef}>
                {/* Trigger: Mobile shows only circular avatar; Desktop shows avatar + name + chevron */}
                <button
                  type="button"
                  onClick={() => setProfileDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-2 pl-0.5 sm:pl-1 pr-0.5 sm:pr-2 py-0.5 sm:py-1 rounded-full border border-slate-200/90 dark:border-slate-800/90 bg-slate-50/70 dark:bg-slate-900/70 hover:border-cyan-500/50 transition-all focus:outline-none shadow-2xs"
                  aria-expanded={profileDropdownOpen}
                >
                  <UserAvatar
                    src={userAvatar}
                    isLoading={!isNavAvatarReady}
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
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    {/* User Info Header */}
                    <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 space-y-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {userDisplayName}
                      </p>
                      <span
                        className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          userRole === "admin"
                            ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                            : userRole === "contributor"
                            ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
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
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70 transition-colors"
                      >
                        <UserIcon className="h-4 w-4 text-cyan-500" />
                        <span>{t("nav_profile", "Hồ sơ cá nhân")}</span>
                      </Link>

                      <Link
                        href="/settings"
                        onClick={() => setProfileDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70 transition-colors"
                      >
                        <Settings className="h-4 w-4 text-slate-400" />
                        <span>{t("nav_settings", "Cài đặt & Giao diện")}</span>
                      </Link>

                      <Link
                        href="/donate"
                        onClick={() => setProfileDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70 transition-colors"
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
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-1 mt-1">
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
                className="inline-flex items-center gap-2 rounded-full border border-slate-300/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:border-slate-400 dark:hover:border-slate-600 transition-all active:scale-95 shrink-0"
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
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (Fixed 5-item thumb bar, đọc đồng bộ ?tab=meta không nháy sai tab) */}
      <Suspense
        fallback={
          <MobileBottomNavContent
            pathname={pathname}
            isVi={isVi}
            openChallengesCount={openChallengesCount}
            activeHomeTab="pvp"
            resolved={false}
          />
        }
      >
        <MobileBottomNavWithParams
          pathname={pathname}
          isVi={isVi}
          openChallengesCount={openChallengesCount}
        />
      </Suspense>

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
