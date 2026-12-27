"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { User } from "@supabase/supabase-js";
import {
  Heart,
  Coffee,
  Server,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  QrCode,
  Send,
  Loader2,
  Trophy,
  Medal,
  MessageSquare,
  Clock,
  ShieldAlert,
  AlertCircle,
  Check,
} from "lucide-react";
import BackButton from "@/components/ui/BackButton";
import DecoratedAvatar, { SupporterBadgePill } from "@/components/DecoratedAvatar";
import { HallOfFameIcon } from "@/components/icons/GameIcons";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  supabase,
  isSupabaseConfigured,
  DonationRecord,
  TopDonatorRecord,
  getPublicDisplayName,
  getUserAvatar,
  getSupporterBadge,
  sanitizeTextInput,
} from "@/utils/supabase";

// Các mốc số tiền gợi ý nhanh
const PRESET_AMOUNTS = [20_000, 50_000, 100_000, 200_000, 500_000];

function formatVND(val: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(val);
}

export default function DonatePage() {
  const { language, t } = useLanguage();
  const isVi = language === "vi";
  const [user, setUser] = useState<User | null>(null);
  const [qrFailed, setQrFailed] = useState(false);

  // Danh sách Top 3 và Lời nhắn gần đây
  const [topDonators, setTopDonators] = useState<TopDonatorRecord[]>([]);
  const [recentDonations, setRecentDonations] = useState<DonationRecord[]>([]);
  const [donorProfiles, setDonorProfiles] = useState<
    Record<
      string,
      {
        id: string;
        ingame_name?: string | null;
        display_name?: string | null;
        avatar_url?: string | null;
        custom_avatar_url?: string | null;
      }
    >
  >({});
  const [isLoadingData, setIsLoadingData] = useState(true);

  // Form State
  const [donorName, setDonorName] = useState("");
  const [amount, setAmount] = useState<string>("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadDonationData = async () => {
    if (!isSupabaseConfigured) {
      setIsLoadingData(false);
      return;
    }

    try {
      setIsLoadingData(true);

      // 1. Query tất cả các khoản ủng hộ đã xác minh từ `donations` (kèm user_id)
      const { data: verifiedData, error: recentErr } = await supabase
        .from("donations")
        .select("*")
        .eq("is_verified", true)
        .order("created_at", { ascending: false })
        .limit(200);

      const verifiedRows = (!recentErr && verifiedData ? verifiedData : []) as DonationRecord[];
      setRecentDonations(verifiedRows.slice(0, 15));

      // 2. Lấy avatar & thông tin hồ sơ cho các khoản ủng hộ đã gắn user_id
      const donorUserIds = Array.from(
        new Set(verifiedRows.map((d) => d.user_id).filter((id): id is string => Boolean(id)))
      );
      const profileMap = new Map<
        string,
        {
          id: string;
          ingame_name?: string | null;
          display_name?: string | null;
          avatar_url?: string | null;
          custom_avatar_url?: string | null;
        }
      >();

      if (donorUserIds.length > 0) {
        const { data: profData, error: profErr } = await supabase
          .from("profiles")
          .select("id, ingame_name, display_name, avatar_url, custom_avatar_url")
          .in("id", donorUserIds);

        if (!profErr && profData) {
          profData.forEach((p: any) => profileMap.set(p.id, p));
        } else {
          const { data: fallbackProf } = await supabase
            .from("profiles")
            .select("id, ingame_name, display_name, avatar_url")
            .in("id", donorUserIds);
          fallbackProf?.forEach((p: any) => profileMap.set(p.id, p));
        }
      }

      const profilesObj: Record<string, any> = {};
      profileMap.forEach((val, key) => {
        profilesObj[key] = val;
      });
      setDonorProfiles(profilesObj);

      if (verifiedRows.length > 0) {
        const aggMap = new Map<string, TopDonatorRecord>();
        for (const d of verifiedRows) {
          const linkedProfile = d.user_id ? profileMap.get(d.user_id) : undefined;
          const groupKey = d.user_id
            ? `user:${d.user_id}`
            : `name:${(d.donor_name || "").trim().toLowerCase()}`;
          const existing = aggMap.get(groupKey);
          const resolvedName = linkedProfile
            ? linkedProfile.ingame_name?.trim() || d.donor_name || getPublicDisplayName(linkedProfile)
            : d.donor_name;

          if (existing) {
            existing.total_amount += Number(d.amount || 0);
            existing.donation_count += 1;
          } else {
            aggMap.set(groupKey, {
              user_id: d.user_id || null,
              donor_name: resolvedName,
              avatar_url: linkedProfile?.avatar_url || null,
              custom_avatar_url: linkedProfile?.custom_avatar_url ?? null,
              total_amount: Number(d.amount || 0),
              donation_count: 1,
            });
          }
        }

        const aggregatedTop = Array.from(aggMap.values())
          .sort((a, b) => b.total_amount - a.total_amount)
          .slice(0, 3);
        setTopDonators(aggregatedTop);
      } else {
        // Fallback sang SQL View `top_donators` nếu chưa có bản ghi từ donations
        const { data: topData, error: topErr } = await supabase
          .from("top_donators")
          .select("*")
          .order("total_amount", { ascending: false })
          .limit(3);

        if (!topErr && topData) {
          setTopDonators(topData);
        }
      }
    } catch (err) {
      console.error("Lỗi khi tải dữ liệu ủng hộ:", err);
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    loadDonationData();

    if (isSupabaseConfigured) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        const currentUser = session?.user ?? null;
        setUser(currentUser);
        if (currentUser) {
          // Lấy ingame_name || display_name để tự điền form
          supabase
            .from("profiles")
            .select("ingame_name, display_name")
            .eq("id", currentUser.id)
            .maybeSingle()
            .then(({ data }) => {
              const defaultName =
                data?.ingame_name?.trim() ||
                data?.display_name?.trim() ||
                getPublicDisplayName({
                  id: currentUser.id,
                  ingame_name: data?.ingame_name,
                });
              setDonorName(defaultName);
            });
        }
      });
    }
  }, []);

  const handleSubmitDonation = async (e: React.FormEvent) => {
    e.preventDefault();

    const numericAmount = Number(amount.toString().replace(/\D/g, ""));
    if (!numericAmount || numericAmount <= 0) {
      showToast(
        isVi ? "Vui lòng nhập số tiền ủng hộ hợp lệ!" : "Please enter a valid donation amount!",
        "error"
      );
      return;
    }

    const finalDonorName =
      sanitizeTextInput(donorName, 50) || (isVi ? "Một Chiến Lược Gia" : "A Tactician");

    setIsSubmitting(true);
    try {
      if (isSupabaseConfigured) {
        const payload = {
          user_id: user?.id || null,
          donor_name: finalDonorName,
          amount: numericAmount,
          message: sanitizeTextInput(message, 300) || null,
          is_verified: false,
        };

        const { error } = await supabase.from("donations").insert([payload]);

        if (error) {
          console.warn("Lỗi insert donations (có thể do RLS):", error);
        }
      }

      // Thành công hoặc đã ghi nhận
      showToast(
        isVi
          ? "Cảm ơn bạn! Đóng góp đã được ghi nhận và sẽ hiển thị lên Bảng Vàng sau khi xác minh."
          : "Thank you! Your contribution has been submitted and will appear once verified.",
        "success"
      );
      setAmount("");
      setMessage("");
    } catch (err: any) {
      console.error("Lỗi gửi xác nhận ủng hộ:", err);
      showToast(
        isVi
          ? "Cảm ơn bạn! Đóng góp đã được ghi nhận và sẽ hiển thị lên Bảng Vàng sau khi xác minh."
          : "Thank you! Your contribution has been submitted and will appear once verified.",
        "success"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex-1 w-full bg-slate-50 dark:bg-slate-950 transition-colors duration-150">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5">
        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed top-20 right-4 z-50 max-w-sm rounded-2xl p-4 shadow-2xl backdrop-blur-md border animate-in fade-in slide-in-from-top-4 duration-200 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
            <div className="flex items-start gap-3">
              {toastMessage.type === "success" ? (
                <Check className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
              )}
              <div className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                {toastMessage.text}
              </div>
            </div>
          </div>
        )}

        {/* Page Header with BackButton */}
        <div className="space-y-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <BackButton fallbackUrl="/" label={isVi ? "Quay lại" : "Back"} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-500 border border-rose-500/30">
                <Heart className="h-4 w-4" />
              </span>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase">
                {t("donate_title", "Ủng Hộ Dự Án")}
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {t(
                "donate_subtitle",
                "Chung tay duy trì máy chủ, mở rộng kho dữ liệu chiến thuật và phát triển tính năng mới cho cộng đồng"
              )}
            </p>
          </div>
        </div>

        {/* Khối Giới Thiệu & Bản Quyền Minh Bạch */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
            <ShieldAlert className="h-4 w-4" />
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider">
              {isVi
                ? "Tuyên Bố Bản Quyền & Mục Đích Hoạt Động"
                : "Copyright Disclaimer & Non-Profit Mission"}
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <strong className="text-slate-900 dark:text-white">
              ARK RE:CODE WEB HUB (v1.0.0)
            </strong>{" "}
            {isVi
              ? "— Dự án mã nguồn mở phi lợi nhuận phục vụ cộng đồng người chơi Ark Re:Code. Mọi tài nguyên đồ họa, tên nhân vật và bản quyền liên quan thuộc về nhà phát triển và phát hành chính thức."
              : "— A non-profit community companion project for Ark Re:Code players. All artwork, hero names, and related IP belong to their respective official developers and publishers."}
          </p>
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isVi
                ? "Mọi khoản đóng góp từ anh em đều được sử dụng 100% vào việc: chi trả máy chủ Cloud Database (Supabase Pro), duy trì tên miền, tối ưu băng thông CDN hình ảnh tải nhanh, và tạo động lực cho đội ngũ lập trình viên liên tục cập nhật dữ liệu tướng mới qua từng mùa giải."
                : "100% of community donations go toward Cloud Database hosting, custom domain renewal, image CDN bandwidth, and ongoing updates for new heroes each GVG/Arena season."}
            </p>
          </div>
        </div>

        {/* Main 2-Column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
          {/* CỘT TRÁI (7 cols): Mã QR Ví MoMo & Form Xác Nhận */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            {/* Card Mã QR Ví MoMo */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-[#A50064]/10 text-[#A50064] dark:text-pink-400">
                    <QrCode className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isVi ? "Ủng Hộ Qua Mã QR Ví MoMo" : "Donate via MoMo / VietQR"}
                  </h3>
                </div>
                <span className="rounded-md bg-pink-500/10 border border-pink-500/30 px-2 py-0.5 text-[10px] font-bold text-[#A50064] dark:text-pink-400">
                  MoMo / VietQR
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6">
                {/* QR Code Container */}
                <div className="shrink-0 w-48 h-48 rounded-2xl border-2 border-dashed border-[#A50064]/40 p-2 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-center relative overflow-hidden group">
                  {!qrFailed ? (
                    <img
                      src="/momo-qr.png"
                      alt="QR MoMo"
                      className="w-full h-full object-contain rounded-xl bg-white"
                      onError={() => setQrFailed(true)}
                    />
                  ) : (
                    /* Fallback UI khi chưa có ảnh /momo-qr.png */
                    <div className="flex flex-col items-center justify-center text-center p-3 text-slate-400 space-y-2">
                      <div className="w-11 h-11 rounded-xl bg-[#A50064]/15 flex items-center justify-center text-[#A50064] dark:text-pink-400">
                        <QrCode className="h-6 w-6" />
                      </div>
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        {isVi ? "Chưa có ảnh QR" : "QR image missing"}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {isVi ? "Đặt file " : "Place "}
                        <code className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[#A50064] dark:text-pink-300 font-mono">
                          momo-qr.png
                        </code>{" "}
                        {isVi ? "vào thư mục " : "in "}
                        <code className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono">
                          public/
                        </code>
                      </div>
                    </div>
                  )}
                </div>

                {/* Instruction */}
                <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 flex-1">
                  <p className="leading-relaxed">
                    {isVi ? (
                      <>
                        Mở ứng dụng <strong className="text-[#A50064] dark:text-pink-400">MoMo</strong> hoặc ứng dụng Ngân hàng trên điện thoại để quét mã QR bên cạnh.
                      </>
                    ) : (
                      <>
                        Open <strong className="text-[#A50064] dark:text-pink-400">MoMo</strong> or your banking app to scan the QR code.
                      </>
                    )}
                  </p>
                  <div className="p-3 rounded-xl bg-pink-500/5 border border-pink-500/20 space-y-1 text-[11px]">
                    <div className="font-bold text-slate-800 dark:text-slate-200">
                      {isVi ? "Nội dung chuyển khoản gợi ý:" : "Suggested transfer note:"}
                    </div>
                    <div className="font-mono text-[#A50064] dark:text-pink-400 font-semibold">
                      ARKHUB [{isVi ? "Tên In-Game của bạn" : "Your In-Game Name"}]
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {isVi
                      ? "Sau khi chuyển khoản thành công, bạn hãy điền vào biểu mẫu bên dưới để Admin xác minh và vinh danh lên Bảng Vàng Tri Ân."
                      : "After transferring, submit the confirmation form below so Admins can verify and feature your name."}
                  </p>
                </div>
              </div>
            </div>

            {/* Form Xác Nhận Đóng Góp */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Send className="h-4 w-4 text-cyan-500" />
                  {isVi
                    ? "Xác Nhận Đóng Góp (Ghi Danh Bảng Vàng)"
                    : "Confirm Contribution (Supporters Wall)"}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isVi
                    ? "Sau khi hoàn tất quét mã QR Ví MoMo, vui lòng điền thông tin để hệ thống xác minh và vinh danh bạn lên Bảng Tri Ân!"
                    : "Once transferred, fill out this form to verify and list your support!"}
                </p>
              </div>

              <form onSubmit={handleSubmitDonation} className="space-y-4">
                {/* Biệt danh / IGN */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isVi
                      ? "Biệt danh / IGN muốn vinh danh:"
                      : "Display Name / IGN:"}
                  </label>
                  <input
                    type="text"
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder={isVi ? "VD: ShadowSniper hoặc Tên Trong Game" : "e.g., ShadowSniper or In-Game Name"}
                    className="h-10 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    maxLength={50}
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    {user
                      ? isVi
                        ? "Tự động điền theo hồ sơ đăng nhập của bạn (bạn có thể tùy chỉnh lại)."
                        : "Auto-filled from your account profile (editable)."
                      : isVi
                      ? "Bạn có thể điền biệt danh hoặc để trống để ủng hộ ẩn danh."
                      : "Enter a nickname or leave blank to remain anonymous."}
                  </p>
                </div>

                {/* Số tiền */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isVi ? "Số tiền đã ủng hộ (VNĐ):" : "Amount Donated (VND):"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      required
                      min={1000}
                      step={1000}
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder={isVi ? "VD: 50000" : "e.g., 50000"}
                      className="h-10 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 font-mono"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs font-bold text-slate-400">
                      VNĐ
                    </span>
                  </div>

                  {/* Preset Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-[10px] text-slate-400 mr-1">
                      {isVi ? "Chọn nhanh:" : "Quick select:"}
                    </span>
                    {PRESET_AMOUNTS.map((p) => (
                      <button
                        type="button"
                        key={p}
                        onClick={() => setAmount(p.toString())}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition ${
                          amount === p.toString()
                            ? "bg-cyan-500 text-white border-cyan-500"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-cyan-400"
                        }`}
                      >
                        {p.toLocaleString("vi-VN")} đ
                      </button>
                    ))}
                  </div>
                </div>

                {/* Lời nhắn động viên */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isVi ? "Lời nhắn động viên:" : "Encouragement Note:"}
                  </label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={
                      isVi
                        ? "VD: Chúc dự án ngày càng phát triển, tool rất hữu ích cho anh em GVG!"
                        : "e.g., Keep up the awesome work on Ark Re:Code Hub!"
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 leading-relaxed resize-none"
                    maxLength={300}
                  />
                  <div className="text-right text-[10px] text-slate-400">
                    {message.length}/300 {isVi ? "ký tự" : "chars"}
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting || !amount}
                  className="min-h-[42px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 active:scale-95 disabled:opacity-50 text-white font-bold py-2.5 px-4 text-xs shadow-xs transition"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{isVi ? "Đang gửi xác nhận..." : "Submitting..."}</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      <span>{isVi ? "Gửi Xác Nhận Đóng Góp" : "Submit Confirmation"}</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* CỘT PHẢI (5 cols): Bảng Vinh Danh & Lời Nhắn Tri Ân */}
          <div className="lg:col-span-5 space-y-4 sm:space-y-5">
            {/* Top 3 Nhà Hảo Tâm (SQL View: top_donators) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500">
                    <Trophy className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isVi ? "Bảng Vàng Tri Ân (Top Donator)" : "Top Supporters Wall"}
                  </h3>
                </div>
              </div>

              {isLoadingData ? (
                <div className="py-8 flex flex-col items-center justify-center text-slate-400 text-xs gap-2">
                  <Loader2 className="h-5 w-5 animate-spin text-amber-500" />
                  <span>{isVi ? "Đang tải bảng vinh danh..." : "Loading supporters..."}</span>
                </div>
              ) : topDonators.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 space-y-2">
                  <Heart className="h-8 w-8 text-slate-300 dark:text-slate-700 mx-auto" />
                  <p>{isVi ? "Chưa có danh sách Top Donator." : "No Top Supporters listed yet."}</p>
                  <p className="text-[11px]">
                    {isVi
                      ? "Hãy là người đầu tiên ghi tên vào Bảng Vàng vinh danh của dự án!"
                      : "Be the first supporter to appear on the Hall of Thanks!"}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {topDonators.map((item, idx) => {
                    const rank = idx + 1;
                    const supporterBadge = getSupporterBadge(item.total_amount);
                    const bonusPoints = Math.floor(Math.max(0, Number(item.total_amount || 0)) / 1000) * 50;
                    const badge =
                      rank === 1
                        ? {
                            cardClass:
                              "border-amber-400/50 dark:border-amber-500/40 bg-gradient-to-r from-amber-50/80 via-white to-amber-50/30 dark:from-amber-950/25 dark:via-slate-900 dark:to-slate-900 shadow-xs",
                            rankClass:
                              "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-400/40",
                            textClass: "text-amber-600 dark:text-amber-400 font-black",
                          }
                        : rank === 2
                        ? {
                            cardClass:
                              "border-slate-300/70 dark:border-slate-700 bg-gradient-to-r from-slate-50 via-white to-white dark:from-slate-800/40 dark:via-slate-900 dark:to-slate-900",
                            rankClass:
                              "bg-slate-200/80 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200 border border-slate-300/70 dark:border-slate-600/60",
                            textClass: "text-slate-700 dark:text-slate-200 font-black",
                          }
                        : {
                            cardClass:
                              "border-amber-700/35 dark:border-amber-700/40 bg-gradient-to-r from-orange-50/50 via-white to-white dark:from-amber-950/15 dark:via-slate-900 dark:to-slate-900",
                            rankClass:
                              "bg-orange-500/10 text-amber-700 dark:text-amber-400 border border-amber-700/30",
                            textClass: "text-amber-700 dark:text-amber-400 font-black",
                          };

                    return (
                      <div
                        key={`${item.user_id || item.donor_name}-${idx}`}
                        className={`rounded-xl border p-3 sm:p-3.5 flex items-center justify-between gap-2.5 sm:gap-3 transition-colors ${badge.cardClass}`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                          <span
                            className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 text-[11px] font-black ${badge.rankClass}`}
                          >
                            {rank === 1 ? (
                              <HallOfFameIcon className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                            ) : (
                              `#${rank}`
                            )}
                          </span>
                          <div className="shrink-0">
                            <DecoratedAvatar
                              src={getUserAvatar(item)}
                              alt={item.donor_name}
                              size="md"
                              totalDonated={item.total_amount}
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {item.user_id ? (
                                <Link
                                  href={`/profile/${item.user_id}`}
                                  className={`text-xs sm:text-sm font-bold hover:opacity-80 transition-opacity truncate ${
                                    supporterBadge?.tier === "diamond"
                                      ? "ark-text-shine-diamond"
                                      : "text-slate-900 dark:text-white"
                                  }`}
                                >
                                  {item.donor_name}
                                </Link>
                              ) : (
                                <h4
                                  className={`text-xs sm:text-sm font-bold truncate ${
                                    supporterBadge?.tier === "diamond"
                                      ? "ark-text-shine-diamond"
                                      : "text-slate-900 dark:text-white"
                                  }`}
                                >
                                  {item.donor_name}
                                </h4>
                              )}
                              {supporterBadge && (
                                <SupporterBadgePill
                                  tier={supporterBadge.tier}
                                  label={supporterBadge.label}
                                />
                              )}
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap block">
                              {item.donation_count}{" "}
                              {isVi ? "lượt đóng góp" : "contribution(s)"}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0 whitespace-nowrap">
                          <div className={`text-xs sm:text-sm ${badge.textClass}`}>
                            {formatVND(item.total_amount)}
                          </div>
                          <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                            +{bonusPoints.toLocaleString("vi-VN")} {isVi ? "điểm" : "pts"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Danh Sách Lời Nhắn Tri Ân Gần Đây */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-500">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isVi ? "Lời Nhắn Động Viên Gần Đây" : "Recent Supporter Messages"}
                  </h3>
                </div>
              </div>

              {isLoadingData ? (
                <div className="py-6 flex flex-col items-center justify-center text-slate-400 text-xs gap-2">
                  <Loader2 className="h-5 w-5 animate-spin text-cyan-500" />
                  <span>{isVi ? "Đang tải lời nhắn..." : "Loading messages..."}</span>
                </div>
              ) : recentDonations.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  {isVi ? "Chưa có lời nhắn nào được xác minh." : "No verified messages yet."}
                </div>
              ) : (
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {recentDonations.map((d) => {
                    const linkedProfile = d.user_id ? donorProfiles[d.user_id] : undefined;
                    return (
                      <div
                        key={d.id}
                        className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {d.user_id && (
                              <div className="p-1 shrink-0 flex items-center justify-center">
                                <DecoratedAvatar
                                  src={getUserAvatar(linkedProfile)}
                                  alt={d.donor_name}
                                  size="sm"
                                  totalDonated={d.amount}
                                />
                              </div>
                            )}
                            {d.user_id ? (
                              <Link
                                href={`/profile/${d.user_id}`}
                                className="font-bold text-slate-900 dark:text-white hover:text-cyan-500 transition-colors truncate"
                              >
                                {d.donor_name}
                              </Link>
                            ) : (
                              <span className="font-bold text-slate-900 dark:text-white truncate">
                                {d.donor_name}
                              </span>
                            )}
                          </div>
                          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-[11px] shrink-0">
                            +{formatVND(d.amount)}
                          </span>
                        </div>
                        {d.message && (
                          <p className="text-[11.5px] italic text-slate-600 dark:text-slate-300 leading-relaxed">
                            &quot;{d.message}&quot;
                          </p>
                        )}
                        <div className="flex items-center gap-1 text-[9.5px] text-slate-400 pt-0.5">
                          <Clock className="h-3 w-3" />
                          <span>
                            {new Date(d.created_at).toLocaleDateString(isVi ? "vi-VN" : "en-US")}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
