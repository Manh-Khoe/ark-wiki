"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  supabase,
  isSupabaseConfigured,
  clearCachedUserAvatar,
  clearCachedUserRole,
} from "@/utils/supabase";
import BackButton from "@/components/ui/BackButton";
import { ConfirmModal } from "@/components/admin/AdminModals";
import { useLanguage, Language, ThemeMode } from "@/contexts/LanguageContext";
import {
  Settings,
  Sun,
  Moon,
  Laptop,
  Globe,
  Shield,
  Check,
  Cloud,
  Loader2,
  EyeOff,
  AlertTriangle,
  Trash2,
  UserX,
} from "lucide-react";

export default function SettingsPage() {
  const router = useRouter();
  const {
    language,
    setLanguage,
    theme,
    setTheme,
    t,
    hideNsfwBonds,
    setHideNsfwBonds,
    user,
  } = useLanguage();
  const isVi = language === "vi";
  const [mounted, setMounted] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [dangerModal, setDangerModal] = useState<{
    isOpen: boolean;
    action: "delete_counters" | "delete_account" | null;
    isLoading: boolean;
  }>({ isOpen: false, action: null, isLoading: false });

  useEffect(() => {
    setMounted(true);
  }, []);

  // Xử lý thay đổi theme qua LanguageContext tập trung
  const handleThemeChange = async (newTheme: ThemeMode) => {
    try {
      setIsSyncing(true);
      await setTheme(newTheme);
      if (user && isSupabaseConfigured) {
        setSyncStatus(
          isVi
            ? "Đã đồng bộ giao diện vào tài khoản Cloud"
            : "Theme synced to Cloud Profile"
        );
        setTimeout(() => setSyncStatus(null), 3000);
      }
    } catch (err) {
      console.error("Lỗi khi đồng bộ giao diện:", err);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLanguageChange = async (newLang: Language) => {
    try {
      setIsSyncing(true);
      await setLanguage(newLang);
      setSyncStatus(
        newLang === "vi"
          ? "Đã chuyển sang Tiếng Việt"
          : "Switched to English"
      );
      setTimeout(() => setSyncStatus(null), 3000);
    } catch (err) {
      console.error("Lỗi khi đổi ngôn ngữ:", err);
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <main className="flex-1 w-full bg-slate-50 dark:bg-slate-950 transition-colors duration-150">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5">
        {/* Page Header with BackButton */}
        <div className="space-y-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <BackButton fallbackUrl="/" label="Quay lại" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30">
                <Settings className="h-4 w-4" />
              </span>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase">
                {t("settings_title", "Cài Đặt & Giao Diện")}
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {t("settings_subtitle", "Tùy biến chế độ hiển thị, chủ đề màu sắc và cấu hình tiện ích cho Hub")}
            </p>
          </div>
        </div>

        {/* Settings Sections */}
        <div className="space-y-4 max-w-3xl">
          {/* Appearance Section */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sun className="h-4 w-4 text-amber-500" />
                {t("settings_theme_title", "Giao Diện & Chủ Đề")}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("settings_theme_subtitle", "Chọn chế độ hiển thị phù hợp với thiết bị của bạn")}
              </p>
            </div>

            {mounted && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => handleThemeChange("light")}
                    disabled={isSyncing}
                    className={`flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl border transition-all text-xs font-semibold ${
                      theme === "light"
                        ? "border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-bold shadow-sm"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                    }`}
                  >
                    <Sun className="h-5 w-5 text-amber-500" />
                    <span>{t("settings_theme_light", "Sáng (Light)")}</span>
                    {theme === "light" && <Check className="h-3 w-3 text-cyan-500" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleThemeChange("dark")}
                    disabled={isSyncing}
                    className={`flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl border transition-all text-xs font-semibold ${
                      theme === "dark"
                        ? "border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-bold shadow-sm"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                    }`}
                  >
                    <Moon className="h-5 w-5 text-indigo-400" />
                    <span>{t("settings_theme_dark", "Tối (Dark)")}</span>
                    {theme === "dark" && <Check className="h-3 w-3 text-cyan-500" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleThemeChange("system")}
                    disabled={isSyncing}
                    className={`flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl border transition-all text-xs font-semibold ${
                      theme === "system"
                        ? "border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-bold shadow-sm"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                    }`}
                  >
                    <Laptop className="h-5 w-5 text-slate-400" />
                    <span>{t("settings_theme_system", "Hệ thống")}</span>
                    {theme === "system" && <Check className="h-3 w-3 text-cyan-500" />}
                  </button>
                </div>

                {/* Cloud Sync Status */}
                <div className="flex items-center justify-between pt-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/60">
                  <div className="flex items-center gap-1.5">
                    {user ? (
                      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                        <Cloud className="h-3.5 w-3.5" />
                        {t("settings_sync_logged_in", "Đã đăng nhập — Tự động lưu vào Hồ sơ Cloud & Thiết bị")}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-slate-400">
                        <Cloud className="h-3.5 w-3.5 text-slate-400" />
                        {t("settings_sync_logged_out", "Lưu trữ trên trình duyệt (Đăng nhập để đồng bộ đa thiết bị)")}
                      </span>
                    )}
                  </div>
                  {isSyncing && (
                    <span className="flex items-center gap-1 text-cyan-600 dark:text-cyan-400">
                      <Loader2 className="h-3 w-3 animate-spin" /> {t("settings_saving", "Đang lưu...")}
                    </span>
                  )}
                  {syncStatus && (
                    <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium animate-fadeIn">
                      <Check className="h-3 w-3" /> {syncStatus}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Language & Regional */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="h-4 w-4 text-cyan-500" />
                {t("settings_lang_title", "Ngôn Ngữ & Thuật Ngữ")}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("settings_lang_subtitle", "Lựa chọn ngôn ngữ hiển thị trên toàn bộ hệ sinh thái Ark Re:Code Web Hub")}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleLanguageChange("vi")}
                disabled={isSyncing}
                className={`flex items-center justify-between p-3.5 rounded-xl border transition-all text-xs font-semibold ${
                  language === "vi"
                    ? "border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-bold shadow-sm ring-1 ring-cyan-500/20"
                    : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">🇻🇳</span>
                  <div className="text-left">
                    <div className="font-bold text-slate-900 dark:text-white">Tiếng Việt</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                      Song ngữ Bond & Trang bị
                    </div>
                  </div>
                </div>
                {language === "vi" && <Check className="h-4 w-4 text-cyan-500 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => handleLanguageChange("en")}
                disabled={isSyncing}
                className={`flex items-center justify-between p-3.5 rounded-xl border transition-all text-xs font-semibold ${
                  language === "en"
                    ? "border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-bold shadow-sm ring-1 ring-cyan-500/20"
                    : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">🇺🇸</span>
                  <div className="text-left">
                    <div className="font-bold text-slate-900 dark:text-white">English</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                      Official Game Terminology
                    </div>
                  </div>
                </div>
                {language === "en" && <Check className="h-4 w-4 text-cyan-500 shrink-0" />}
              </button>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
              {t(
                "settings_lang_hint",
                "Khi chọn Tiếng Việt, tên Bond & Trang bị sẽ hiển thị bản dịch tiếng Việt song song với tên gốc tiếng Anh."
              )}
            </p>
          </div>

          {/* Safe Mode (SFW) Section */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <EyeOff className="h-4 w-4 text-rose-500" />
                  {t("settings_sfw_title", "Chế độ An toàn (Ẩn ảnh Bond NSFW)")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t(
                    "settings_sfw_subtitle",
                    "Thay thế hình ảnh Bond nhạy cảm bằng khung biểu tượng trung tính kèm tên Class khi chơi ở nơi công cộng."
                  )}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={hideNsfwBonds}
                onClick={() => {
                  const nextVal = !hideNsfwBonds;
                  setHideNsfwBonds(nextVal);
                  setSyncStatus(
                    nextVal
                      ? isVi
                        ? "Đã bật Chế độ An toàn SFW (Ẩn ảnh Bond)"
                        : "Enabled SFW Safe Mode (Bond thumbnails hidden)"
                      : isVi
                      ? "Đã tắt Chế độ An toàn SFW"
                      : "Disabled SFW Safe Mode"
                  );
                  setTimeout(() => setSyncStatus(null), 3000);
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-cyan-500 ${
                  hideNsfwBonds ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                    hideNsfwBonds ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {language === "vi" ? "Trạng thái hiện tại" : "Current status"}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  hideNsfwBonds
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700"
                }`}
              >
                {hideNsfwBonds
                  ? t("settings_sfw_on", "Đang bật (SFW)")
                  : t("settings_sfw_off", "Đang tắt (Mặc định)")}
              </span>
            </div>
          </div>

          {/* Privacy & Storage */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Shield className="h-4 w-4 text-emerald-500" />
                {t("settings_data_title", "Dữ Liệu & Bảo Mật")}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isVi
                  ? "Dữ liệu trận đấu và bình chọn được bảo vệ bằng hệ thống Supabase Row Level Security"
                  : "Matchups and votes are protected by Supabase Row Level Security"}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs">
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {t("settings_clear_cache", "Dọn dẹp Cache trình duyệt")}
                </div>
                <div className="text-slate-400 text-[11px]">
                  {t("settings_clear_cache_desc", "Lưu trữ trạng thái giao diện và cấu hình lọc")}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  localStorage.clear();
                  setHideNsfwBonds(false);
                  setSyncStatus(
                    t("settings_cache_cleared", "Đã xóa bộ nhớ đệm cục bộ!")
                  );
                  setTimeout(() => setSyncStatus(null), 3000);
                }}
                className="min-h-[38px] shrink-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              >
                {isVi ? "Xóa cache" : "Clear cache"}
              </button>
            </div>
          </div>

          {/* Danger Zone (Only visible when logged in) */}
          {user && (
            <div className="rounded-xl border border-rose-300/80 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/15 p-4 sm:p-5 space-y-4">
              <div>
                <h2 className="text-sm font-bold text-rose-700 dark:text-rose-400 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-500" />
                  {isVi ? "Vùng Nguy Hiểm" : "Danger Zone"}
                </h2>
                <p className="text-xs text-rose-600/80 dark:text-rose-300/80 mt-0.5">
                  {isVi
                    ? "Các thao tác dưới đây mang tính vĩnh viễn và không thể khôi phục dữ liệu sau khi thực hiện."
                    : "The following actions are permanent and cannot be undone once confirmed."}
                </p>
              </div>

              <div className="space-y-3">
                {/* 1. Delete all my counters */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-rose-200 dark:border-rose-900/50 text-xs">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {isVi
                        ? "Xóa toàn bộ bài giải mã của tôi"
                        : "Delete all my counter solutions"}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                      {isVi
                        ? "Xóa sạch tất cả đội hình khắc chế (counters & team_members) bạn đã chia sẻ lên cộng đồng."
                        : "Permanently delete all counter teams and notes you have contributed."}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDangerModal({
                        isOpen: true,
                        action: "delete_counters",
                        isLoading: false,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white dark:text-rose-400 dark:hover:text-white px-3.5 py-2 text-xs font-bold transition shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {isVi ? "Xóa tất cả bài giải mã" : "Delete all solutions"}
                    </span>
                  </button>
                </div>

                {/* 2. Permanently delete account */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-rose-200 dark:border-rose-900/50 text-xs">
                  <div>
                    <div className="font-bold text-rose-700 dark:text-rose-400">
                      {isVi ? "Xóa tài khoản vĩnh viễn" : "Permanently delete account"}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                      {isVi
                        ? "Xóa hoàn toàn hồ sơ, bài đóng góp, lượt vote và xóa tên khỏi Bảng Xếp Hạng."
                        : "Delete your profile, contributions, votes, and remove yourself from the Leaderboard."}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDangerModal({
                        isOpen: true,
                        action: "delete_account",
                        isLoading: false,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 text-xs font-bold shadow-xs transition shrink-0"
                  >
                    <UserX className="h-3.5 w-3.5" />
                    <span>{isVi ? "Xóa tài khoản" : "Delete account"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirm Modal for Danger Zone */}
      <ConfirmModal
        isOpen={dangerModal.isOpen}
        title={
          dangerModal.action === "delete_account"
            ? isVi
              ? "Xác nhận xóa tài khoản vĩnh viễn"
              : "Confirm permanent account deletion"
            : isVi
            ? "Xác nhận xóa toàn bộ bài giải mã"
            : "Confirm deleting all your solutions"
        }
        message={
          dangerModal.action === "delete_account"
            ? isVi
              ? "Tất cả hồ sơ cá nhân, bài giải mã, lượt bình chọn và điểm tích lũy của bạn sẽ bị xóa vĩnh viễn khỏi hệ thống và Bảng Xếp Hạng. Hành động này KHÔNG thể hoàn tác!"
              : "Your entire profile, counter solutions, votes, and ranking points will be permanently deleted. This action CANNOT be undone!"
            : isVi
            ? "Toàn bộ các đội hình giải mã bạn từng chia sẻ và dữ liệu chi tiết tướng đi kèm sẽ bị xóa vĩnh viễn. Điểm đóng góp sẽ được cập nhật lại tương ứng."
            : "All counter teams and lineups you have shared will be permanently deleted. Your contribution score will adjust accordingly."
        }
        confirmText={
          dangerModal.action === "delete_account"
            ? isVi
              ? "Xóa Vĩnh Viễn Tài Khoản"
              : "Delete My Account"
            : isVi
            ? "Xóa Tất Cả Bài"
            : "Delete All Solutions"
        }
        cancelText={isVi ? "Hủy" : "Cancel"}
        isDanger={true}
        isLoading={dangerModal.isLoading}
        onCancel={() =>
          setDangerModal({ isOpen: false, action: null, isLoading: false })
        }
        onConfirm={async () => {
          if (!user || !isSupabaseConfigured) return;
          setDangerModal((prev) => ({ ...prev, isLoading: true }));

          try {
            if (dangerModal.action === "delete_counters") {
              const { data: myCounterRows, error: fetchErr } = await supabase
                .from("counters")
                .select("id")
                .eq("author_id", user.id);

              if (fetchErr) throw fetchErr;

              const ids = (myCounterRows || []).map((r) => r.id).filter(Boolean);
              if (ids.length > 0) {
                const { error: memberErr } = await supabase
                  .from("team_members")
                  .delete()
                  .in("parent_id", ids);
                if (memberErr) throw memberErr;

                const { error: delCounterErr } = await supabase
                  .from("counters")
                  .delete()
                  .eq("author_id", user.id);
                if (delCounterErr) throw delCounterErr;
              }

              setDangerModal({ isOpen: false, action: null, isLoading: false });
              setSyncStatus(
                isVi
                  ? `Đã xóa toàn bộ ${ids.length} bài giải mã của bạn!`
                  : `Deleted all ${ids.length} of your solutions!`
              );
              setTimeout(() => setSyncStatus(null), 4000);
            } else if (dangerModal.action === "delete_account") {
              const { error: rpcErr } = await supabase.rpc("delete_own_account");
              if (rpcErr) throw rpcErr;

              clearCachedUserAvatar(user.id);
              clearCachedUserRole(user.id);
              await supabase.auth.signOut();
              setDangerModal({ isOpen: false, action: null, isLoading: false });
              router.replace("/");
            }
          } catch (err: any) {
            console.error("Lỗi thao tác Vùng nguy hiểm:", err);
            setSyncStatus(
              err?.message ||
                (isVi ? "Thao tác thất bại, vui lòng thử lại!" : "Action failed!")
            );
            setDangerModal((prev) => ({ ...prev, isLoading: false }));
          }
        }}
      />
    </main>
  );
}
