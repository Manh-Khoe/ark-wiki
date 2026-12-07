"use client";

import React, { useState, useEffect } from "react";
import {
  supabase,
  isSupabaseConfigured,
  RedeemCodeRecord,
  sanitizeTextInput,
} from "@/utils/supabase";
import {
  Gift,
  Plus,
  Edit3,
  X,
  Save,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";

interface AdminGiftcodeTabProps {
  showToast: (text: string, type?: "success" | "error") => void;
  openConfirmModal: (opts: {
    title: string;
    message: React.ReactNode;
    confirmText?: string;
    isDanger?: boolean;
    onConfirm: () => Promise<void> | void;
  }) => void;
}

export default function AdminGiftcodeTab({
  showToast,
  openConfirmModal,
}: AdminGiftcodeTabProps) {
  const [codes, setCodes] = useState<RedeemCodeRecord[]>([]);
  const [loadingCodes, setLoadingCodes] = useState(false);
  const [submittingCode, setSubmittingCode] = useState(false);
  const [editingCodeId, setEditingCodeId] = useState<string | null>(null);

  const [codeForm, setCodeForm] = useState({
    code: "",
    reward_desc: "",
    expires_at: "",
    is_permanent: false,
    is_active: true,
  });

  const fetchCodes = async () => {
    if (!isSupabaseConfigured) return;
    setLoadingCodes(true);
    try {
      const { data, error } = await supabase
        .from("redeem_codes")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && data) {
        setCodes(data);
      }
    } catch (err) {
      console.error("Lỗi khi tải mã code:", err);
    } finally {
      setLoadingCodes(false);
    }
  };

  useEffect(() => {
    fetchCodes();
  }, []);

  const handleStartEditCode = (item: RedeemCodeRecord) => {
    setEditingCodeId(item.id);
    setCodeForm({
      code: item.code,
      reward_desc: item.reward_desc,
      expires_at: item.expires_at ? item.expires_at.slice(0, 16) : "",
      is_permanent: !item.expires_at,
      is_active: item.is_active,
    });
  };

  const handleCancelEditCode = () => {
    setEditingCodeId(null);
    setCodeForm({
      code: "",
      reward_desc: "",
      expires_at: "",
      is_permanent: false,
      is_active: true,
    });
  };

  const handleSaveCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeForm.code.trim() || !codeForm.reward_desc.trim()) {
      showToast("Vui lòng nhập Mã Code và Phần thưởng!", "error");
      return;
    }

    setSubmittingCode(true);
    try {
      const payload = {
        code: sanitizeTextInput(codeForm.code, 50).toUpperCase(),
        reward_desc: sanitizeTextInput(codeForm.reward_desc, 300),
        expires_at:
          codeForm.is_permanent || !codeForm.expires_at
            ? null
            : codeForm.expires_at,
        is_active: codeForm.is_active,
      };

      if (editingCodeId) {
        const { error } = await supabase
          .from("redeem_codes")
          .update(payload)
          .eq("id", editingCodeId);
        if (error) throw error;
        showToast(`Đã cập nhật mã code ${payload.code} thành công!`);
        handleCancelEditCode();
      } else {
        const { error } = await supabase.from("redeem_codes").insert([payload]);
        if (error) throw error;
        showToast(`Đã thêm mã code ${payload.code} thành công!`);
        handleCancelEditCode();
      }
      fetchCodes();
    } catch (err: any) {
      showToast(err.message || "Lỗi lưu mã code", "error");
    } finally {
      setSubmittingCode(false);
    }
  };

  const handleToggleCodeActive = async (id: string, currentStatus: boolean) => {
    try {
      setCodes((prev) =>
        prev.map((c) => (c.id === id ? { ...c, is_active: !currentStatus } : c))
      );
      const { error } = await supabase
        .from("redeem_codes")
        .update({ is_active: !currentStatus })
        .eq("id", id);
      if (error) throw error;
      showToast("Đã cập nhật trạng thái mã code");
    } catch (err: any) {
      showToast("Không thể cập nhật trạng thái", "error");
      fetchCodes();
    }
  };

  const handleDeleteCode = (id: string, codeStr: string) => {
    openConfirmModal({
      title: "Xác nhận xóa Giftcode",
      message: (
        <span>
          Bạn có chắc chắn muốn xóa vĩnh viễn mã code{" "}
          <strong className="text-rose-600 dark:text-rose-400 font-mono">
            {codeStr}
          </strong>{" "}
          không? Dữ liệu sẽ không thể khôi phục.
        </span>
      ),
      confirmText: "Xóa Code",
      isDanger: true,
      onConfirm: async () => {
        try {
          setCodes((prev) => prev.filter((c) => c.id !== id));
          if (editingCodeId === id) handleCancelEditCode();
          const { error } = await supabase
            .from("redeem_codes")
            .delete()
            .eq("id", id);
          if (error) throw error;
          showToast(`Đã xóa mã code ${codeStr}`);
        } catch (err: any) {
          showToast(err.message || "Lỗi khi xóa mã code", "error");
          fetchCodes();
        }
      },
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Cột trái: Form Thêm / Cập nhật Code */}
      <div className="lg:col-span-1">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              {editingCodeId ? (
                <Edit3 className="h-4 w-4 text-cyan-500" />
              ) : (
                <Plus className="h-4 w-4 text-rose-500" />
              )}
              {editingCodeId ? "Cập Nhật Giftcode" : "Thêm Mã Giftcode Mới"}
            </h3>
            {editingCodeId && (
              <button
                type="button"
                onClick={handleCancelEditCode}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1"
              >
                <X className="h-3.5 w-3.5" />
                <span>Hủy sửa</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSaveCode} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Mã Code <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: ARKRECODE2026"
                value={codeForm.code}
                onChange={(e) =>
                  setCodeForm({ ...codeForm, code: e.target.value.toUpperCase() })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Phần Thưởng <span className="text-rose-500">*</span>
              </label>
              <textarea
                required
                rows={2}
                placeholder="VD: 300 Energy, 500,000 Vàng, 10 Vé Gacha"
                value={codeForm.reward_desc}
                onChange={(e) =>
                  setCodeForm({ ...codeForm, reward_desc: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 resize-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-600 dark:text-slate-300">
                  Hạn Sử Dụng
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={codeForm.is_permanent}
                    onChange={(e) =>
                      setCodeForm({ ...codeForm, is_permanent: e.target.checked })
                    }
                    className="rounded text-rose-500 focus:ring-rose-500 h-3.5 w-3.5"
                  />
                  <span className="text-[11px] text-slate-500">Vĩnh viễn</span>
                </label>
              </div>

              {!codeForm.is_permanent && (
                <input
                  type="datetime-local"
                  value={codeForm.expires_at}
                  onChange={(e) =>
                    setCodeForm({ ...codeForm, expires_at: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              )}
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="submit"
                disabled={submittingCode}
                className={`flex-1 py-2.5 rounded-xl text-white font-bold flex items-center justify-center gap-2 shadow-md transition-colors disabled:opacity-50 ${
                  editingCodeId
                    ? "bg-cyan-600 hover:bg-cyan-500"
                    : "bg-rose-600 hover:bg-rose-500"
                }`}
              >
                {submittingCode ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : editingCodeId ? (
                  <Save className="h-4 w-4" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>{editingCodeId ? "Lưu Thay Đổi" : "Lưu Mã Code Mới"}</span>
              </button>

              {editingCodeId && (
                <button
                  type="button"
                  onClick={handleCancelEditCode}
                  className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Cột phải: Danh sách Code hiện có */}
      <div className="lg:col-span-2">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Gift className="h-4 w-4 text-rose-500" />
                Danh Sách Giftcode Hiện Có ({codes.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bấm &quot;Sửa&quot; để chỉnh sửa nội dung, hoặc bật/tắt trạng thái
                hoạt động
              </p>
            </div>
            <button
              type="button"
              onClick={fetchCodes}
              disabled={loadingCodes}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              title="Làm mới"
            >
              <RefreshCw
                className={`h-4 w-4 ${loadingCodes ? "animate-spin" : ""}`}
              />
            </button>
          </div>

          {loadingCodes ? (
            <div className="py-12 flex justify-center text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-rose-500" />
            </div>
          ) : codes.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 italic">
              Chưa có mã code nào trong cơ sở dữ liệu. Hãy thêm mã mới ở cột bên
              trái!
            </div>
          ) : (
            <div className="space-y-2.5">
              {codes.map((codeItem) => (
                <div
                  key={codeItem.id}
                  className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    editingCodeId === codeItem.id
                      ? "ring-2 ring-cyan-500 bg-cyan-500/5 border-cyan-500/40"
                      : codeItem.is_active
                      ? "bg-slate-50/80 dark:bg-slate-950/60 border-slate-200/90 dark:border-slate-800"
                      : "bg-slate-100/40 dark:bg-slate-950/20 border-dashed border-slate-300 dark:border-slate-850 opacity-60"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-cyan-400 font-mono font-black text-sm tracking-wide shadow-2xs border border-slate-700/60">
                        {codeItem.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          codeItem.is_active
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                            : "bg-slate-500/15 text-slate-500 border border-slate-500/30"
                        }`}
                      >
                        {codeItem.is_active ? "Đang hoạt động" : "Đã tắt"}
                      </span>
                      {codeItem.expires_at ? (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Hết hạn:{" "}
                          {new Date(codeItem.expires_at).toLocaleDateString(
                            "vi-VN"
                          )}
                        </span>
                      ) : (
                        <span className="text-[11px] text-amber-500 font-medium">
                          Vĩnh viễn
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 break-words">
                      {codeItem.reward_desc}
                    </p>
                  </div>

                  {/* Nút thao tác: Sửa, Tạm tắt, Xóa */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => handleStartEditCode(codeItem)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 flex items-center gap-1 transition-colors"
                      title="Sửa mã code"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Sửa</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleToggleCodeActive(codeItem.id, codeItem.is_active)
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        codeItem.is_active
                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25 border border-amber-500/30"
                          : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30"
                      }`}
                    >
                      {codeItem.is_active ? "Tắt" : "Bật"}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteCode(codeItem.id, codeItem.code)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors"
                      title="Xóa mã code"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
