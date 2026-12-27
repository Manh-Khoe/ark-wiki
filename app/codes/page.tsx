"use client";

import { useEffect, useState, useMemo } from "react";
import {
  Gift,
  Copy,
  Check,
  Clock,
  RefreshCw,
  Search,
  CheckCircle2,
  HelpCircle,
  ChevronDown,
} from "lucide-react";
import {
  supabase,
  isSupabaseConfigured,
  RedeemCodeRecord,
} from "@/utils/supabase";
import { GiftBoxIcon } from "@/components/icons/GameIcons";
import { useLanguage } from "@/contexts/LanguageContext";

function isCodeStillValid(item: RedeemCodeRecord): boolean {
  if (!item.is_active) return false;
  if (!item.expires_at) return true;
  return new Date(item.expires_at).getTime() > Date.now();
}

function formatDate(iso: string | null | undefined, isVi: boolean): string {
  if (!iso) return isVi ? "Vĩnh viễn" : "Permanent";
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(isVi ? "vi-VN" : "en-US", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

const CODES_CACHE_TTL_MS = 180_000;
const codesModuleCache: {
  data: RedeemCodeRecord[] | null;
  lastFetchedAt: number;
} = {
  data: null,
  lastFetchedAt: 0,
};

export default function CodesPage() {
  const { language, t } = useLanguage();
  const isVi = language === "vi";
  const [codes, setCodes] = useState<RedeemCodeRecord[]>(
    () => codesModuleCache.data ?? []
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => codesModuleCache.data === null
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterTab, setFilterTab] = useState<"all" | "active" | "expired">("all");
  const [showRedeemGuide, setShowRedeemGuide] = useState(false);

  const fetchCodes = async (force = false) => {
    if (!isSupabaseConfigured) {
      setCodes([]);
      setIsLoading(false);
      return;
    }

    const hasCache = codesModuleCache.data !== null;
    const isFresh =
      hasCache && Date.now() - codesModuleCache.lastFetchedAt <= CODES_CACHE_TTL_MS;

    if (!force && hasCache) {
      setCodes(codesModuleCache.data!);
      setIsLoading(false);
      if (isFresh) return;
    } else if (!hasCache) {
      setIsLoading(true);
    }

    try {
      const { data, error } = await supabase
        .from("redeem_codes")
        .select("*")
        .order("is_active", { ascending: false })
        .order("created_at", { ascending: false });

      if (!error && data) {
        codesModuleCache.data = data;
        codesModuleCache.lastFetchedAt = Date.now();
        setCodes(data);
      } else if (!hasCache) {
        setCodes([]);
      }
    } catch (err) {
      console.error("Lỗi khi tải mã code:", err);
      if (!hasCache) {
        setCodes([]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCodes(false);
  }, []);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 1500);
    } catch (err) {
      console.error("Lỗi sao chép mã code:", err);
    }
  };

  // Lọc theo search và tab
  const filteredCodes = useMemo(() => {
    return codes.filter((item) => {
      const isValid = isCodeStillValid(item);

      if (filterTab === "active" && !isValid) return false;
      if (filterTab === "expired" && isValid) return false;

      if (searchTerm.trim()) {
        const term = searchTerm.trim().toLowerCase();
        const codeMatches = item.code.toLowerCase().includes(term);
        const descMatches = item.reward_desc?.toLowerCase().includes(term);
        if (!codeMatches && !descMatches) return false;
      }

      return true;
    });
  }, [codes, filterTab, searchTerm]);

  const activeCount = useMemo(() => {
    return codes.filter(isCodeStillValid).length;
  }, [codes]);

  return (
    <main className="flex-1 w-full bg-slate-50 dark:bg-slate-950 transition-colors duration-150">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-3.5 sm:py-6 space-y-3.5 sm:space-y-4">
        {/* Compact Page Header (Không còn nút Quay lại thừa, đẩy danh sách mã lên màn hình đầu) */}
        <div className="flex items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <GiftBoxIcon className="h-6 w-6 text-amber-500 shrink-0" />
              <h1 className="text-lg sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase leading-tight">
                {t("codes_title", "Kho Giftcode Ark Re:Code")}
              </h1>
              <span className="hidden sm:inline-flex text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                {activeCount} {isVi ? "mã đang hoạt động" : "active code(s)"}
              </span>
            </div>
            <p className="hidden md:block text-xs text-slate-500 dark:text-slate-400 mt-1">
              {t(
                "codes_subtitle",
                "Tổng hợp danh sách Giftcode quà tặng mới nhất, kiểm tra hạn sử dụng và sao chép 1-chạm vào game"
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => fetchCodes(true)}
            disabled={isLoading}
            className="min-h-[36px] shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition active:scale-95 disabled:opacity-60 shadow-2xs"
            title={isVi ? "Làm mới danh sách giftcode" : "Refresh giftcodes"}
            aria-label={isVi ? "Làm mới danh sách giftcode" : "Refresh giftcodes"}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                isLoading ? "animate-spin text-cyan-500" : ""
              }`}
            />
            <span className="hidden sm:inline">{isVi ? "Làm mới" : "Refresh"}</span>
          </button>
        </div>

        {/* Thanh Điều Khiển Đầu Trang: Lọc Tab & Tìm Kiếm */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          {/* Tabs */}
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200/80 dark:border-slate-800 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setFilterTab("all")}
              className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                filterTab === "all"
                  ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {t("codes_filter_all", "Tất cả")} ({codes.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab("active")}
              className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                filterTab === "active"
                  ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {t("codes_filter_active", "Còn hiệu lực")} ({activeCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab("expired")}
              className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                filterTab === "expired"
                  ? "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {t("codes_filter_expired", "Đã hết hạn")} ({codes.length - activeCount})
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              enterKeyHint="search"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t("codes_search_placeholder", "Tìm mã code hoặc quà tặng...")}
              className="h-9 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 shadow-2xs"
            />
          </div>
        </div>

        {/* Danh Sách Thẻ Code */}
        {isLoading ? (
          <div className="text-center py-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <RefreshCw className="h-6 w-6 animate-spin text-cyan-500 mx-auto" />
            <p className="text-xs text-slate-400">
              {isVi ? "Đang tải danh sách Giftcode..." : "Loading Giftcodes..."}
            </p>
          </div>
        ) : codes.length === 0 ? (
          <div className="text-center py-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto border border-amber-500/20">
              <Gift className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              {isVi
                ? "Hiện tại chưa có mã Giftcode nào được công bố."
                : "No Giftcodes have been announced yet."}
            </p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {isVi
                ? "Các mã quà tặng sự kiện mới nhất sẽ được Admin cập nhật liên tục tại đây."
                : "New event giftcodes will be updated here regularly by administrators."}
            </p>
          </div>
        ) : filteredCodes.length === 0 ? (
          <div className="text-center py-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
              <Gift className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              {isVi
                ? "Không tìm thấy mã giftcode nào phù hợp."
                : "No matching giftcodes found."}
            </p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {isVi
                ? "Vui lòng thử từ khóa tìm kiếm khác hoặc chọn xem toàn bộ danh sách mã code."
                : "Please try another keyword or view all available codes."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCodes.map((item) => {
              const isValid = isCodeStillValid(item);
              const isCopied = copiedCode === item.code;

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3.5 sm:p-4 transition-colors relative overflow-hidden flex flex-col justify-between gap-3 ${
                    isValid
                      ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-cyan-500/40"
                      : "bg-slate-50/70 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800/60 opacity-75"
                  }`}
                >
                  <div className="space-y-3">
                    {/* Top Row: Code Monospace + 1-Click Copy + Status Badge */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {/* Monospace Code Pill with 1-Click Copy effect */}
                      <button
                        type="button"
                        onClick={() => handleCopyCode(item.code)}
                        className={`group relative inline-flex items-center gap-2 rounded-xl px-3 py-1.5 font-mono text-sm sm:text-base font-black tracking-wider transition-all select-none border ${
                          isCopied
                            ? "bg-emerald-500 text-white border-emerald-600 shadow-md scale-[1.02]"
                            : isValid
                            ? "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/20 active:scale-95"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700 hover:bg-slate-200"
                        }`}
                        title={isVi ? "Bấm để sao chép mã code" : "Click to copy code"}
                      >
                        <span>{item.code}</span>
                        {isCopied ? (
                          <span className="inline-flex items-center gap-1 text-xs font-sans font-bold bg-white/20 rounded-md px-1.5 py-0.2 animate-in fade-in duration-150">
                            <Check className="h-3 w-3 stroke-[3]" />
                            <span>{isVi ? "Đã chép" : "Copied"}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-sans font-semibold text-slate-400 group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors">
                            <Copy className="h-3 w-3" />
                            <span className="hidden sm:inline">Copy</span>
                          </span>
                        )}
                      </button>

                      {/* Status Badge */}
                      <div className="flex items-center gap-2">
                        {isValid ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            {t("codes_active", "Còn hạn")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/10 border border-slate-500/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-400">
                            <Clock className="h-3 w-3" />
                            {t("codes_expired", "Hết hạn")}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Reward Description */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        {t("codes_reward_label", "Phần Thưởng:")}
                      </span>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-relaxed">
                        {item.reward_desc ||
                          (isVi ? "Quà tặng ngẫu nhiên từ sự kiện game." : "Official event rewards.")}
                      </p>
                    </div>
                  </div>

                  {/* Bottom Row: Expiry Info */}
                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-slate-400" />
                      {t("codes_expiry_label", "Hết hạn:")}{" "}
                      <strong className="text-slate-600 dark:text-slate-300 font-semibold">
                        {formatDate(item.expires_at, isVi)}
                      </strong>
                    </span>

                    <button
                      type="button"
                      onClick={() => handleCopyCode(item.code)}
                      className="min-h-[34px] text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1"
                    >
                      {isCopied
                        ? isVi
                          ? "✓ Đã lưu clipboard"
                          : "✓ Saved to clipboard"
                        : isVi
                        ? "Sao chép mã →"
                        : "Copy code →"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Accordion Hướng Dẫn Nhập Mã Trong Game (Đóng gọn mặc định bên dưới danh sách mã) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowRedeemGuide((prev) => !prev)}
            aria-expanded={showRedeemGuide}
            className="w-full px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
          >
            <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 min-w-0">
              <HelpCircle className="h-4 w-4 text-cyan-500 shrink-0" />
              <span className="truncate">
                {isVi ? "Hướng dẫn nhập mã trong game" : "How to redeem giftcodes in-game"}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                showRedeemGuide ? "rotate-180 text-cyan-500" : ""
              }`}
            />
          </button>

          {showRedeemGuide && (
            <div className="px-3.5 sm:px-4 pb-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 text-xs text-slate-600 dark:text-slate-300 animate-in fade-in duration-150">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 font-black text-[11px]">
                  1
                </span>
                <p className="leading-relaxed">
                  {isVi ? (
                    <>
                      Mở game Ark Re:Code, bấm vào <strong>Avatar</strong> người chơi ở góc trên cùng bên trái.
                    </>
                  ) : (
                    <>
                      Open Ark Re:Code and tap your player <strong>Avatar</strong> in the top-left corner.
                    </>
                  )}
                </p>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 font-black text-[11px]">
                  2
                </span>
                <p className="leading-relaxed">
                  {isVi ? (
                    <>
                      Vào mục <strong>Cài Đặt (Settings)</strong> ➔ Chọn tab <strong>Tài Khoản (Account)</strong>.
                    </>
                  ) : (
                    <>
                      Go to <strong>Settings</strong> ➔ Select the <strong>Account</strong> tab.
                    </>
                  )}
                </p>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 font-black text-[11px]">
                  3
                </span>
                <p className="leading-relaxed">
                  {isVi ? (
                    <>
                      Bấm nút <strong>Đổi Quà (Redeem Code)</strong>, dán mã đã sao chép từ Hub và nhận thưởng trong Hòm Thư!
                    </>
                  ) : (
                    <>
                      Tap <strong>Redeem Code</strong>, paste the copied code and claim your rewards in Mail!
                    </>
                  )}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
