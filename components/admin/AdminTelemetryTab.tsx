"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  supabase,
  isSupabaseConfigured,
  MatchupRecord,
  invalidateMetaBuildsCache,
  formatShortCharName,
  matchesVietnameseSearch,
} from "@/utils/supabase";
import { getElementConfig } from "@/data/mockCharacters";
import CustomSelect from "@/components/ui/CustomSelect";
import BackToTopButton from "@/components/ui/BackToTopButton";
import {
  Sparkles,
  Shield,
  Search,
  Save,
  Loader2,
  RefreshCw,
  Edit3,
  X,
  Swords,
  ChevronRight,
  Eye,
  ArrowUpDown,
} from "lucide-react";

export interface MasterCharacterItem {
  id: string;
  name: string;
  element?: string;
  role?: string;
  avatar_url?: string;
  rarity?: number;
  is_active?: boolean;
  meta_build?: {
    top_bond?: string;
    bond_rate?: number;
    top_sets?: string;
    set_rate?: number;
  } | null;
}

interface AdminTelemetryTabProps {
  characterList: MasterCharacterItem[];
  setCharacterList: React.Dispatch<React.SetStateAction<MasterCharacterItem[]>>;
  characterMap: Map<string, MasterCharacterItem>;
  showToast: (text: string, type?: "success" | "error") => void;
  openImagePreview: (url: string, title?: string) => void;
}

export default function AdminTelemetryTab({
  characterList,
  setCharacterList,
  characterMap,
  showToast,
  openImagePreview,
}: AdminTelemetryTabProps) {
  // Khối A: Build Tướng
  const [selectedCharId, setSelectedCharId] = useState<string>("");
  const [charSearch, setCharSearch] = useState("");
  const [charMetaForm, setCharMetaForm] = useState({
    top_bond: "",
    bond_rate: 0,
    top_sets: "",
    set_rate: 0,
  });
  const [savingCharMeta, setSavingCharMeta] = useState(false);

  // Khối B: Matchups & Đội hình thủ trực quan
  const [matchupsList, setMatchupsList] = useState<MatchupRecord[]>([]);
  const [defenseMembersMap, setDefenseMembersMap] = useState<
    Record<string, string[]>
  >({});
  const [loadingMatchups, setLoadingMatchups] = useState(false);
  const [matchupFilterMode, setMatchupFilterMode] = useState<
    "all" | "gvg" | "arena"
  >("all");
  const [matchupCharSearch, setMatchupCharSearch] = useState("");
  const [matchupSortBy, setMatchupSortBy] = useState<
    "default" | "missing_winrate_first" | "winrate_desc" | "winrate_asc"
  >("default");
  const [matchupVisibleCount, setMatchupVisibleCount] = useState<number>(15);
  const [editingMatchupId, setEditingMatchupId] = useState<string | null>(null);
  const [matchupForm, setMatchupForm] = useState({
    def_win_rate: 0,
    sample_matches: 0,
  });
  const [savingMatchup, setSavingMatchup] = useState(false);

  const fetchMatchupsWithDefense = async () => {
    if (!isSupabaseConfigured) return;
    setLoadingMatchups(true);
    try {
      const { data: matchups, error } = await supabase
        .from("matchups")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);

      if (error || !matchups) return;
      setMatchupsList(matchups);

      // Query team_members để lấy tên các tướng thủ
      const matchupIds = matchups.map((m) => m.id);
      if (matchupIds.length > 0) {
        const { data: members } = await supabase
          .from("team_members")
          .select("parent_id, character_name, slot_index")
          .in("parent_id", matchupIds)
          .eq("team_type", "defense")
          .order("slot_index", { ascending: true });

        const defMap: Record<string, string[]> = {};
        if (members) {
          members.forEach((m) => {
            if (!defMap[m.parent_id]) defMap[m.parent_id] = [];
            defMap[m.parent_id].push(m.character_name);
          });
        }
        setDefenseMembersMap(defMap);
      }
    } catch (err) {
      console.error("Lỗi khi tải matchups:", err);
    } finally {
      setLoadingMatchups(false);
    }
  };

  useEffect(() => {
    fetchMatchupsWithDefense();
  }, []);

  const handleSelectCharacter = (char: MasterCharacterItem) => {
    setSelectedCharId(char.id);
    setCharMetaForm({
      top_bond: char.meta_build?.top_bond || "",
      bond_rate: char.meta_build?.bond_rate || 0,
      top_sets: char.meta_build?.top_sets || "",
      set_rate: char.meta_build?.set_rate || 0,
    });
  };

  const handleSaveCharMeta = async () => {
    if (!selectedCharId) {
      showToast("Vui lòng chọn một tướng trước khi lưu!", "error");
      return;
    }

    setSavingCharMeta(true);
    try {
      const charObj = characterList.find((c) => c.id === selectedCharId);
      if (!charObj) return;

      const metaBuildPayload = {
        top_bond: charMetaForm.top_bond.trim() || undefined,
        bond_rate:
          charMetaForm.bond_rate > 0 ? Number(charMetaForm.bond_rate) : undefined,
        top_sets: charMetaForm.top_sets.trim() || undefined,
        set_rate:
          charMetaForm.set_rate > 0 ? Number(charMetaForm.set_rate) : undefined,
      };

      const { error } = await supabase
        .from("master_characters")
        .update({ meta_build: metaBuildPayload })
        .eq("id", selectedCharId);

      if (error) throw error;

      invalidateMetaBuildsCache();

      setCharacterList((prev) =>
        prev.map((c) =>
          c.id === selectedCharId
            ? { ...c, meta_build: metaBuildPayload }
            : c
        )
      );

      showToast(`Đã lưu Meta Build cho "${charObj.name}" thành công!`);
    } catch (err: any) {
      showToast(err.message || "Lỗi lưu Meta Build", "error");
    } finally {
      setSavingCharMeta(false);
    }
  };

  // Helper giải mã danh sách tướng thủ (từ team_members hoặc tách từ hash)
  const getDefenseTeamNames = (matchup: MatchupRecord): string[] => {
    if (
      defenseMembersMap[matchup.id] &&
      defenseMembersMap[matchup.id].length > 0
    ) {
      return defenseMembersMap[matchup.id];
    }
    // Fallback: Phân rã hash
    if (matchup.matchup_hash) {
      const matched: string[] = [];
      const hash = matchup.matchup_hash.toLowerCase();
      for (const char of characterMap.values()) {
        const slug = char.name
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "-")
          .replace(/-+/g, "-");
        if (hash.includes(slug) && !matched.includes(char.name)) {
          matched.push(char.name);
        }
      }
      if (matched.length > 0) return matched;
      return matchup.matchup_hash
        .split("-")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  };

  useEffect(() => {
    setMatchupVisibleCount(15);
  }, [matchupFilterMode, matchupCharSearch, matchupSortBy]);

  const filteredAndSortedMatchups = useMemo(() => {
    const filtered = matchupsList.filter((m) => {
      if (matchupFilterMode !== "all" && m.mode !== matchupFilterMode) {
        return false;
      }
      if (!matchupCharSearch.trim()) return true;
      const defNames = getDefenseTeamNames(m);
      return defNames.some((n) => matchesVietnameseSearch(n, matchupCharSearch));
    });

    if (matchupSortBy === "missing_winrate_first") {
      filtered.sort((a, b) => {
        const aMissing = !a.def_win_rate || Number(a.def_win_rate) <= 0 ? 0 : 1;
        const bMissing = !b.def_win_rate || Number(b.def_win_rate) <= 0 ? 0 : 1;
        if (aMissing !== bMissing) return aMissing - bMissing;
        return (
          new Date(b.created_at || 0).getTime() -
          new Date(a.created_at || 0).getTime()
        );
      });
    } else if (matchupSortBy === "winrate_desc") {
      filtered.sort(
        (a, b) => (Number(b.def_win_rate) || -1) - (Number(a.def_win_rate) || -1)
      );
    } else if (matchupSortBy === "winrate_asc") {
      filtered.sort((a, b) => {
        const aVal = a.def_win_rate ? Number(a.def_win_rate) : 9999;
        const bVal = b.def_win_rate ? Number(b.def_win_rate) : 9999;
        return aVal - bVal;
      });
    }

    return filtered;
  }, [
    matchupsList,
    matchupFilterMode,
    matchupCharSearch,
    matchupSortBy,
    defenseMembersMap,
    characterMap,
  ]);

  const handleSaveMatchupTelemetry = async (matchupId: string) => {
    setSavingMatchup(true);
    try {
      const { error } = await supabase
        .from("matchups")
        .update({
          def_win_rate: Number(matchupForm.def_win_rate),
          sample_matches: Number(matchupForm.sample_matches),
        })
        .eq("id", matchupId);

      if (error) throw error;

      setMatchupsList((prev) =>
        prev.map((m) =>
          m.id === matchupId
            ? {
                ...m,
                def_win_rate: Number(matchupForm.def_win_rate),
                sample_matches: Number(matchupForm.sample_matches),
              }
            : m
        )
      );

      setEditingMatchupId(null);
      showToast("Đã cập nhật tỷ lệ thắng thủ thành công!");
    } catch (err: any) {
      showToast(err.message || "Lỗi khi lưu tỷ lệ thắng", "error");
    } finally {
      setSavingMatchup(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* KHỐI A: CẬP NHẬT TOP BOND & GEAR CHO TƯỚNG */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cột trái: Danh sách tướng chọn */}
        <div className="lg:col-span-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-500" />
              1. Chọn Tướng Cần Cập Nhật
            </h3>
            <span className="text-[11px] font-mono font-bold text-slate-400">
              {characterList.length} tướng
            </span>
          </div>

          <div className="relative mb-3">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm tên tướng..."
              value={charSearch}
              onChange={(e) => setCharSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="max-h-80 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
            {characterList
              .filter((c) => matchesVietnameseSearch(c.name, charSearch))
              .map((c) => {
                const isSelected = selectedCharId === c.id;
                const hasBuild =
                  c.meta_build?.top_bond || c.meta_build?.top_sets;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCharacter(c)}
                    className={`w-full p-2 rounded-xl text-left flex items-center justify-between transition-all ${
                      isSelected
                        ? "bg-cyan-500/15 border border-cyan-500/40 text-cyan-700 dark:text-cyan-300 font-bold"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {c.avatar_url ? (
                        <div
                          className="relative group shrink-0 cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            openImagePreview(c.avatar_url!, c.name);
                          }}
                          title="Bấm để phóng to ảnh"
                        >
                          <img
                            src={c.avatar_url}
                            alt={c.name}
                            loading="lazy"
                            className="h-7 w-7 rounded-lg object-cover group-hover:ring-2 ring-cyan-500 transition-all"
                          />
                          <div className="absolute inset-0 bg-black/40 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Eye className="h-3 w-3 text-white" />
                          </div>
                        </div>
                      ) : (
                        <div className="h-7 w-7 rounded-lg bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-[10px] font-bold text-slate-500">
                          {c.name.slice(0, 2)}
                        </div>
                      )}
                      <span className="text-xs truncate">{c.name}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {hasBuild && (
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                      )}
                      <ChevronRight className="h-3 w-3 text-slate-400" />
                    </div>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Cột phải: Form nhập số liệu Build */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-cyan-500" />
                2. Thiết Lập Build Phổ Biến (Top Guild)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dữ liệu này sẽ xuất hiện trên Tooltip và Modal Trang Bị của tướng
              </p>
            </div>
            {selectedCharId && (
              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                {characterList.find((c) => c.id === selectedCharId)?.name}
              </span>
            )}
          </div>

          {!selectedCharId ? (
            <div className="py-16 text-center text-xs text-slate-400 italic">
              ← Vui lòng chọn một nhân vật ở danh sách bên trái để chỉnh sửa
              thông số
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              {/* Top Bond & Tỷ lệ % */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-2.5">
                <span className="font-bold text-slate-700 dark:text-slate-200 block">
                  Top Bond Phổ Biến
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Tên Bond (hoặc ID)
                    </label>
                    <input
                      type="text"
                      placeholder="VD: Sweet Dreams hoặc bond-sweet-dreams"
                      value={charMetaForm.top_bond}
                      onChange={(e) =>
                        setCharMetaForm({
                          ...charMetaForm,
                          top_bond: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Tỷ Lệ Sử Dụng (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="VD: 85"
                      value={charMetaForm.bond_rate || ""}
                      onChange={(e) =>
                        setCharMetaForm({
                          ...charMetaForm,
                          bond_rate: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Top Sets Gear & Tỷ lệ % */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-2.5">
                <span className="font-bold text-slate-700 dark:text-slate-200 block">
                  Bộ Trang Bị Chuẩn (Gear Sets)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Tên Các Set Gear
                    </label>
                    <input
                      type="text"
                      placeholder="VD: Speed + Immunity hoặc Destruction + Critical"
                      value={charMetaForm.top_sets}
                      onChange={(e) =>
                        setCharMetaForm({
                          ...charMetaForm,
                          top_sets: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Tỷ Lệ Sử Dụng (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="VD: 72"
                      value={charMetaForm.set_rate || ""}
                      onChange={(e) =>
                        setCharMetaForm({
                          ...charMetaForm,
                          set_rate: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveCharMeta}
                  disabled={savingCharMeta}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center gap-2 shadow-md transition-all disabled:opacity-50"
                >
                  {savingCharMeta ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>Lưu Meta Build Tướng</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* KHỐI B: CẬP NHẬT TỶ LỆ THẮNG THỦ CỦA ĐỘI HÌNH TRỰC QUAN */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Shield className="h-4 w-4 text-rose-500" />
              Cập Nhật Tỷ Lệ Thắng Thủ (Đội Hình Trực Quan)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Nhập tỷ lệ thắng thủ (%) và số mẫu trận từ Bot Discord để cập nhật
              Meta Tier List
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Bộ lọc Mode */}
            <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMatchupFilterMode("all")}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  matchupFilterMode === "all"
                    ? "bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs font-bold"
                    : "text-slate-500"
                }`}
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => setMatchupFilterMode("gvg")}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  matchupFilterMode === "gvg"
                    ? "bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs font-bold"
                    : "text-slate-500"
                }`}
              >
                GVG (3v3)
              </button>
              <button
                type="button"
                onClick={() => setMatchupFilterMode("arena")}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  matchupFilterMode === "arena"
                    ? "bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs font-bold"
                    : "text-slate-500"
                }`}
              >
                Arena (4v4)
              </button>
            </div>

            <button
              type="button"
              onClick={fetchMatchupsWithDefense}
              disabled={loadingMatchups}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              title="Làm mới"
            >
              <RefreshCw
                className={`h-4 w-4 ${loadingMatchups ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Search, Sắp xếp & Bộ đếm Tướng trong Matchup */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo tên tướng thủ..."
              value={matchupCharSearch}
              onChange={(e) => setMatchupCharSearch(e.target.value)}
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2">
            <span className="text-[11px] text-slate-400 whitespace-nowrap">
              Đang hiển thị {Math.min(matchupVisibleCount, filteredAndSortedMatchups.length)} /{" "}
              {filteredAndSortedMatchups.length} đội hình
            </span>
            <CustomSelect
              value={matchupSortBy}
              onChange={(val) =>
                setMatchupSortBy(
                  val as
                    | "default"
                    | "missing_winrate_first"
                    | "winrate_desc"
                    | "winrate_asc"
                )
              }
              icon={<ArrowUpDown className="h-3 w-3" />}
              ariaLabel="Sắp xếp đội hình thủ"
              size="sm"
              align="right"
              options={[
                { value: "default", label: "Mặc định" },
                { value: "missing_winrate_first", label: "Chưa có % thắng lên đầu" },
                { value: "winrate_desc", label: "Tỷ lệ thắng cao → thấp" },
                { value: "winrate_asc", label: "Tỷ lệ thắng thấp → cao" },
              ]}
            />
          </div>
        </div>

        {loadingMatchups ? (
          <div className="py-12 flex justify-center text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin text-rose-500" />
          </div>
        ) : filteredAndSortedMatchups.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400 italic">
            Không tìm thấy đề bài phòng thủ nào phù hợp.
          </div>
        ) : (
          <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredAndSortedMatchups
              .slice(0, matchupVisibleCount)
              .map((matchup) => {
                const defNames = getDefenseTeamNames(matchup);
                const isEditing = editingMatchupId === matchup.id;

                return (
                  <div
                    key={matchup.id}
                    className={`p-3.5 rounded-xl border transition-all ${
                      isEditing
                        ? "ring-2 ring-rose-500 bg-rose-500/5 border-rose-500/40"
                        : "bg-slate-50/70 dark:bg-slate-950/40 border-slate-200/90 dark:border-slate-800"
                    }`}
                  >
                    {/* Header: Mode & Hash */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {matchup.mode === "arena" ? "Arena 4v4" : "GVG 3v3"}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 truncate max-w-[180px]">
                          #{matchup.id.slice(0, 8)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {matchup.def_win_rate ? (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                              matchup.def_win_rate >= 18
                                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30"
                                : "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30"
                            }`}
                          >
                            Thủ thắng: {matchup.def_win_rate}%
                          </span>
                        ) : (
                          <span className="text-[10.5px] text-slate-400 italic">
                            Chưa có % thủ
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Danh sách Avatar & Tên tướng thủ trực quan */}
                    <div className="flex items-center gap-2 py-1.5 flex-wrap">
                      {defNames.map((name, idx) => {
                        const charData =
                          characterMap.get(name.toLowerCase().trim()) ||
                          characterMap.get(
                            name.toLowerCase().replace(/[^a-z0-9]/g, "-")
                          );
                        const elConfig = charData?.element
                          ? getElementConfig(charData.element)
                          : null;

                        return (
                          <div
                            key={idx}
                            className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs"
                          >
                            {charData?.avatar_url ? (
                              <div
                                className="relative group shrink-0 cursor-pointer"
                                onClick={() =>
                                  openImagePreview(charData.avatar_url!, name)
                                }
                                title="Bấm để phóng to ảnh"
                              >
                                <img
                                  src={charData.avatar_url}
                                  alt={name}
                                  loading="lazy"
                                  className="h-6 w-6 rounded-lg object-cover group-hover:ring-2 ring-rose-500 transition-all"
                                />
                                <div className="absolute inset-0 bg-black/40 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                  <Eye className="h-2.5 w-2.5 text-white" />
                                </div>
                              </div>
                            ) : (
                              <div className="h-6 w-6 rounded-lg bg-slate-200 dark:bg-slate-800 text-[10px] font-bold flex items-center justify-center text-slate-500">
                                {name.slice(0, 2)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <span
                                title={charData?.name || name}
                                className="text-[11px] font-bold text-slate-800 dark:text-slate-200 block whitespace-nowrap"
                              >
                                {formatShortCharName(charData?.name || name)}
                              </span>
                              {elConfig && (
                                <span
                                  className="text-[9px] font-semibold block capitalize leading-none"
                                  style={{ color: elConfig.color }}
                                >
                                  {charData?.element}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Form chỉnh sửa Tỷ lệ thắng thủ */}
                    {isEditing ? (
                      <div className="mt-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                              Tỷ lệ thắng thủ (%)
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              max="100"
                              value={matchupForm.def_win_rate || ""}
                              onChange={(e) =>
                                setMatchupForm({
                                  ...matchupForm,
                                  def_win_rate: Number(e.target.value),
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                              Số mẫu trận
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={matchupForm.sample_matches || ""}
                              onChange={(e) =>
                                setMatchupForm({
                                  ...matchupForm,
                                  sample_matches: Number(e.target.value),
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingMatchupId(null)}
                            className="px-2.5 py-1 rounded-lg text-xs text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveMatchupTelemetry(matchup.id)
                            }
                            disabled={savingMatchup}
                            className="px-3 py-1 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1 shadow-sm"
                          >
                            {savingMatchup ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Save className="h-3 w-3" />
                            )}
                            <span>Lưu Tỷ Lệ</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs">
                        <span className="text-[11px] text-slate-400">
                          Mẫu trận:{" "}
                          <strong className="text-slate-600 dark:text-slate-300 font-mono">
                            {matchup.sample_matches || 0}
                          </strong>
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingMatchupId(matchup.id);
                            setMatchupForm({
                              def_win_rate: matchup.def_win_rate || 0,
                              sample_matches: matchup.sample_matches || 0,
                            });
                          }}
                          className="px-2 py-1 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-1 transition-colors"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Chỉnh sửa %</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>

          {matchupVisibleCount < filteredAndSortedMatchups.length && (
            <div className="pt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setMatchupVisibleCount((prev) => prev + 15)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
              >
                Xem thêm ({filteredAndSortedMatchups.length - matchupVisibleCount} đội hình còn lại)
              </button>
            </div>
          )}
          </>
        )}
      </div>
      <BackToTopButton />
    </div>
  );
}
