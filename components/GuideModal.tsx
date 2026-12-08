"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  HelpCircle,
  Swords,
  Zap,
  Trophy,
  Shield,
  Filter,
  Sparkles,
  CloudUpload,
  UserCheck,
  Check,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface GuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideTab = "matchup" | "gvg" | "ranking";

export default function GuideModal({ isOpen, onClose }: GuideModalProps) {
  const { language } = useLanguage();
  const isVi = language === "vi";
  const [activeTab, setActiveTab] = useState<GuideTab>("matchup");

  // Đóng modal khi bấm phím Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                {isVi
                  ? "Hướng Dẫn Sử Dụng Ark Re:Code Hub"
                  : "Ark Re:Code Hub User Guide"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi
                  ? "Cẩm nang chiến thuật, tính toán tốc độ và quy chuẩn hệ sinh thái"
                  : "Tactics manual, speed simulation & community guidelines"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition"
            aria-label="Đóng hướng dẫn"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Navigation: Responsive grid-cols-3 để không bị cắt mất chữ trên màn hình Mobile 375px */}
        <div className="grid grid-cols-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 p-1.5 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("matchup")}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold leading-tight text-center transition-all ${
              activeTab === "matchup"
                ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-xs border border-slate-200/80 dark:border-slate-700/80"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-800/50"
            }`}
          >
            <Swords className="h-4 w-4 shrink-0" />
            <span className="line-clamp-2 sm:truncate">
              {isVi ? "1. PvP & Meta" : "1. PvP & Meta"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("gvg")}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold leading-tight text-center transition-all ${
              activeTab === "gvg"
                ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-xs border border-slate-200/80 dark:border-slate-700/80"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-800/50"
            }`}
          >
            <Zap className="h-4 w-4 shrink-0 text-amber-500" />
            <span className="line-clamp-2 sm:truncate">
              {isVi ? "2. Tính Tốc GVG" : "2. GVG Speed"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("ranking")}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold leading-tight text-center transition-all ${
              activeTab === "ranking"
                ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-xs border border-slate-200/80 dark:border-slate-700/80"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-800/50"
            }`}
          >
            <Trophy className="h-4 w-4 shrink-0 text-indigo-400" />
            <span className="line-clamp-2 sm:truncate">
              {isVi ? "3. Điểm & Rank" : "3. Ranks"}
            </span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 text-xs text-slate-600 dark:text-slate-300 space-y-3 leading-relaxed">
          {/* TAB 1: BÀN CHIẾN THUẬT & META */}
          {activeTab === "matchup" && (
            <div className="space-y-3 animate-in fade-in duration-100">
              <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-[11px] font-black">
                    1
                  </span>
                  {isVi ? "Xếp Đội Hình Thủ & Công" : "Defense & Offense Lineups"}
                </h4>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400 pl-7">
                  {isVi
                    ? "Kéo thả hoặc nhấp chọn tướng từ Kho tướng vào ô Sa bàn. Chế độ GVG hỗ trợ 3 tướng mỗi bên, Arena hỗ trợ 4 tướng. Bấm vào icon Bond/Gear dưới chân tướng để tùy biến trang bị chi tiết."
                    : "Drag or click characters from the picker into slots. GVG mode supports 3v3, Arena supports 4v4. Click Bond/Gear icons under hero portraits to customize equipment."}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-[11px] font-black">
                    2
                  </span>
                  {isVi
                    ? "Gợi Ý Trang Bị Từ Meta Top Guild & Cộng Đồng"
                    : "Equipment Recommendations"}
                </h4>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400 pl-7">
                  {isVi
                    ? "Hộp thoại trang bị tích hợp 2 nguồn dữ liệu thật: Bộ trang bị chuẩn từ Top Guild và Top Bond được cộng đồng sử dụng nhiều nhất, hỗ trợ tìm kiếm song ngữ Việt - Anh."
                    : "Equipment modal combines real data from Top Guild Meta builds and Community Bond usage telemetry, with full bilingual English & Vietnamese search."}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-[11px] font-black">
                    3
                  </span>
                  {isVi
                    ? "Meta Tier List & Lọc Tag Chiến Thuật"
                    : "Meta Tier List & Tactical Tags"}
                </h4>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400 pl-7">
                  {isVi
                    ? "Khám phá danh sách các tháp thủ thịnh hành kèm Tỷ lệ thắng thủ thực tế (nổi bật ≥18%). Dùng thanh bộ lọc Tag (Tốc cao, Xóa buff, Miễn dịch...) để tìm nhanh giải pháp đối phó phù hợp."
                    : "Explore popular defense towers with actual Def Win Rates (highlighted ≥18%). Use tactical tags (Outspeed, Dispel, Immunity...) to filter effective counters."}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-cyan-200/60 dark:border-cyan-900/40 bg-cyan-50/40 dark:bg-cyan-950/20 space-y-1">
                <h4 className="font-bold text-cyan-800 dark:text-cyan-300 flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-500 shrink-0" />
                  {isVi
                    ? "Phím Tắt 1-Chạm: 'Tính Tốc GVG'"
                    : "1-Click 'GVG Calculator' Shortcut"}
                </h4>
                <p className="text-[11.5px] text-cyan-900/80 dark:text-cyan-200/80 pl-6">
                  {isVi
                    ? "Bấm nút 'Tính tốc GVG' ngay cạnh nút 'Lưu Chiến Thuật' để tự động nạp thẳng 6 tướng đang chọn (3 thủ + 3 công) sang bảng tính tốc độ mà không cần nhập lại."
                    : "Click 'GVG Calculator' beside 'Save Strategy' to instantly dispatch all 6 selected heroes (3 def + 3 off) directly into the Speed Calculator without retyping."}
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: TÍNH TỐC ĐỘ GVG */}
          {activeTab === "gvg" && (
            <div className="space-y-3 animate-in fade-in duration-100">
              <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-black">
                    A
                  </span>
                  {isVi
                    ? "%Ag bonus (0% ~ 5% RNG Lượt Đầu)"
                    : "%Ag Bonus (0% - 5% First Turn RNG)"}
                </h4>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400 pl-7">
                  {isVi
                    ? "Cơ chế game Ark Re:Code ngẫu nhiên cộng từ 0% đến 5% thanh hành động ở đầu trận. Thuật toán Monte Carlo mô phỏng 1,000,000 trận để tính xác suất đi trước và dải tốc độ chuẩn xác nhất."
                    : "Ark Re:Code randomly grants 0% to 5% Combat Readiness at match start. The Monte Carlo engine simulates 1,000,000 iterations to predict exact turn order and speed brackets."}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-black">
                    B
                  </span>
                  {isVi
                    ? "Ag Chính (% Thanh Hành Động Hiện Tại)"
                    : "Main Ag (% Current Combat Readiness)"}
                </h4>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400 pl-7">
                  {isVi
                    ? "Vị trí % của tướng trên thanh hành động tại thời điểm địch tới lượt (VD: 100%, 102%). Nhập thông số này cùng Ag bonus để hệ thống tính ngược tốc độ chính xác của tướng địch."
                    : "The hero's current percentage on the CR bar when an enemy acts (e.g. 100%, 102%). Enter this alongside Ag bonus to accurately back-calculate enemy speed."}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-black">
                    C
                  </span>
                  {isVi
                    ? "Quản Lý 4 Tháp & Tự Động Lưu Trữ"
                    : "4 Independent Towers & Auto-Save"}
                </h4>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400 pl-7">
                  {isVi
                    ? "Mặc định mở 1 tháp gọn gàng. Hỗ trợ bật/tắt cả 4 tháp (Tháp trên, Tháp giữa, Tháp dưới, Nhà chính), nút Thu gọn bảng tính và tự động lưu trạng thái nhập liệu vào trình duyệt."
                    : "Starts with 1 compact tower by default. Toggle all 4 towers (Top, Mid, Bot, Main), collapse tables for quick viewing, and enjoy seamless browser localStorage auto-save."}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-emerald-200/60 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1">
                <h4 className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <CloudUpload className="h-4 w-4 text-emerald-500 shrink-0" />
                  {isVi
                    ? "Đóng Góp Dữ Liệu: 'Lưu Chỉ Số Thực Chiến'"
                    : "Telemetry Sync: 'Save Battle Telemetry'"}
                </h4>
                <p className="text-[11.5px] text-emerald-900/80 dark:text-emerald-200/80 pl-6">
                  {isVi
                    ? "Sau khi tính xong, bấm nút 'Lưu thực chiến' ở đầu tháp để chia sẻ dải tốc độ, HP, Bond và Miễn dịch của tướng thủ lên cơ sở dữ liệu chung cho đồng đội cùng Guild tra cứu."
                    : "After calculation, click 'Save Telemetry' on tower headers to sync predicted speed ranges, HP, Bond and Immunity to the central cloud for your guildmates."}
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: ĐIỂM THƯỞNG & CẢNH GIỚI */}
          {activeTab === "ranking" && (
            <div className="space-y-3 animate-in fade-in duration-100">
              <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-amber-500 shrink-0" />
                  {isVi
                    ? "Quy Tắc Tính Điểm Cống Hiến Công Bằng"
                    : "Fair Contribution Scoring Rules"}
                </h4>
                <div className="text-[11.5px] text-slate-500 dark:text-slate-400 pl-6 space-y-1 mt-1">
                  <p>
                    • <strong className="text-slate-700 dark:text-slate-200">{isVi ? "+20 điểm:" : "+20 pts:"}</strong>{" "}
                    {isVi
                      ? "Khi chia sẻ 1 đội hình giải mã Counter mới lên Bàn Chiến Thuật."
                      : "For posting a new verified Counter solution on the Tactical Board."}
                  </p>
                  <p>
                    • <strong className="text-slate-700 dark:text-slate-200">{isVi ? "+100 điểm:" : "+100 pts:"}</strong>{" "}
                    {isVi
                      ? "Cho mỗi lượt bình chọn 'Hữu ích' nhận được từ thành viên khác (hệ thống chặn tự vote)."
                      : "For each 'Helpful' vote received from peers (self-voting is blocked)."}
                  </p>
                  <p>
                    • <strong className="text-amber-600 dark:text-amber-400">{isVi ? "+50 điểm:" : "+50 pts:"}</strong>{" "}
                    {isVi
                      ? "Cho mỗi 1.000đ ủng hộ duy trì server (kèm huy hiệu Mạnh Thường Quân vinh danh trọn đời)."
                      : "For every 1,000 VND donated to maintain the server (with a lifetime Supporter badge)."}
                  </p>
                  <p className="text-rose-600 dark:text-rose-400">
                    • {isVi ? "Trừ điểm & cảnh cáo:" : "Penalties:"}{" "}
                    {isVi
                      ? "Nếu giải pháp bị phát hiện spam hoặc sai lệch có chủ đích."
                      : "Spam or intentionally deceptive counters will be penalized."}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-cyan-500 shrink-0" />
                  {isVi
                    ? "Bảo Vệ Quyền Riêng Tư Tài Khoản Google"
                    : "Google Account Privacy Protection"}
                </h4>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400 pl-6">
                  {isVi
                    ? "Hệ thống tự động ẩn họ tên và email Google thật. Ưu tiên hiển thị Tên In-Game (IGN) và Tên Guild do bạn tự đặt tại trang Hồ sơ, hoặc tự gán bí danh 'Chiến Lược Gia #XXXX' an toàn."
                    : "Real Google names and emails are strictly hidden. Only your chosen In-Game Name (IGN), Guild, or an anonymous 'Strategist #XXXX' handle is displayed."}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-indigo-200/60 dark:border-indigo-900/40 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-2">
                <h4 className="font-bold text-indigo-900 dark:text-indigo-300 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-500 shrink-0" />
                  {isVi
                    ? "Hệ Thống Mốc Cảnh Giới Tu Tiên"
                    : "Cultivation Realm Milestones"}
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pl-6 pt-1 text-[11px]">
                  <div className="p-1.5 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800/60">
                    <span className="font-bold text-slate-700 dark:text-slate-300">Phàm Nhân</span>
                    <div className="text-[10px] text-slate-400">0 - 499 đ</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-amber-500/30">
                    <span className="font-bold text-amber-600 dark:text-amber-400">Kim Đan</span>
                    <div className="text-[10px] text-slate-400">500 - 999 đ</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-emerald-500/30">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">Nguyên Anh</span>
                    <div className="text-[10px] text-slate-400">1,000 - 1,499 đ</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-teal-500/30">
                    <span className="font-bold text-teal-600 dark:text-teal-400">Hóa Thần</span>
                    <div className="text-[10px] text-slate-400">1,500 - 1,999 đ</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-cyan-500/30">
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">Luyện Hư</span>
                    <div className="text-[10px] text-slate-400">2,000 - 2,999 đ</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-blue-500/30">
                    <span className="font-bold text-blue-600 dark:text-blue-400">Hợp Thể</span>
                    <div className="text-[10px] text-slate-400">3,000 - 3,999 đ</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-sky-500/30">
                    <span className="font-bold text-sky-600 dark:text-sky-400">Đại Thừa</span>
                    <div className="text-[10px] text-slate-400">4,000 - 4,999 đ</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-violet-500/30">
                    <span className="font-bold text-violet-600 dark:text-violet-400">Phi Thăng</span>
                    <div className="text-[10px] text-slate-400">5,000 - 5,999 đ</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-gradient-to-r from-amber-500/10 to-indigo-500/10 border border-indigo-500/40">
                    <span className="font-black text-indigo-600 dark:text-indigo-400">Chân Tiên</span>
                    <div className="text-[10px] text-slate-400">≥ 6,000 đ</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-400">
            Ark Re:Code Hub • {isVi ? "Phiên bản chiến thuật 2.0" : "Tactical Edition 2.0"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-cyan-500 hover:bg-cyan-600 active:scale-95 px-5 py-2 text-xs font-bold text-white shadow-xs transition"
          >
            {isVi ? "Đã hiểu" : "Got it"}
          </button>
        </div>
      </div>
    </div>
  );
}
