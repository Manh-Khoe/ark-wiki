"use client";

import React from "react";
import { Character, getElementConfig } from "@/data/mockCharacters";
import DroppableSlot from "./DroppableSlot";
import { Crosshair, ShieldCheck, ShieldAlert, RotateCcw, Info, Sparkles } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface SingleCounterTabProps {
  targetCharacter: Character | null;
  strongCounters: (Character | null)[];
  weakCounters: (Character | null)[];
  onRemoveSlot: (slotId: string) => void;
  onClearSingle: () => void;
}

export default function SingleCounterTab({
  targetCharacter,
  strongCounters,
  weakCounters,
  onRemoveSlot,
  onClearSingle,
}: SingleCounterTabProps) {
  const { language, t } = useLanguage();
  const isVi = language === "vi";

  const getElementalAdvice = () => {
    if (!targetCharacter) return null;
    const el = targetCharacter.element.toLowerCase();
    if (el.includes("flame") || el.includes("hỏa")) {
      return isVi
        ? {
            favored: "Thủy (Tăng 15% sát thương và chính xác)",
            disfavored: "Mộc (Bị giảm sát thương và dễ đánh trượt)",
          }
        : {
            favored: "Water (+15% Damage & Hit Chance)",
            disfavored: "Nature (Reduced Damage & Higher Miss Rate)",
          };
    }
    if (el.includes("water") || el.includes("thủy")) {
      return isVi
        ? {
            favored: "Mộc (Tăng 15% sát thương và chính xác)",
            disfavored: "Hỏa (Sát thương giảm đáng kể)",
          }
        : {
            favored: "Nature (+15% Damage & Hit Chance)",
            disfavored: "Flame (Significantly Reduced Damage)",
          };
    }
    if (el.includes("nature") || el.includes("mộc")) {
      return isVi
        ? {
            favored: "Hỏa (Tăng 15% sát thương và bạo kích)",
            disfavored: "Thủy (Sát thương bị giảm)",
          }
        : {
            favored: "Flame (+15% Damage & Critical Rate)",
            disfavored: "Water (Reduced Damage)",
          };
    }
    if (el.includes("light") || el.includes("quang")) {
      return isVi
        ? {
            favored: "Ám (Tương khắc song phương - đôi bên tăng 15% sát thương)",
            disfavored: "Không bị giảm bởi hệ cơ bản (Hỏa / Thủy / Mộc)",
          }
        : {
            favored: "Dark (Mutual Advantage — both deal +15% Damage)",
            disfavored: "Neutral against basic elements (Flame / Water / Nature)",
          };
    }
    if (el.includes("dark") || el.includes("ám")) {
      return isVi
        ? {
            favored: "Quang (Tương khắc song phương - đôi bên tăng 15% sát thương)",
            disfavored: "Không bị giảm bởi hệ cơ bản (Hỏa / Thủy / Mộc)",
          }
        : {
            favored: "Light (Mutual Advantage — both deal +15% Damage)",
            disfavored: "Neutral against basic elements (Flame / Water / Nature)",
          };
    }
    return null;
  };

  const advice = getElementalAdvice();

  return (
    <div className="sticky top-16 z-30 w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md p-3 sm:p-4 shadow-md transition-all">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2 font-bold text-xs sm:text-sm text-slate-900 dark:text-white uppercase tracking-wider">
          <Crosshair className="h-4 w-4 text-cyan-500" />
          <span>{isVi ? "Tra Cứu Khắc Chế Đơn Mục Tiêu" : "Single Target Counter Lookup"}</span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
            <Sparkles className="h-3 w-3" />
            Coming Soon
          </span>
        </div>

        <button
          type="button"
          onClick={onClearSingle}
          className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 transition"
        >
          <RotateCcw className="h-3 w-3" />
          <span>{t("common_reset", "Đặt lại")}</span>
        </button>
      </div>

      {/* Coming Soon Banner */}
      <div className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 flex items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
          <span>
            <strong className="font-extrabold">Coming Soon —</strong>{" "}
            {isVi
              ? "Tính năng đang phát triển, sẽ ra mắt cùng hệ thống Chi Tiết Tướng. Bạn vẫn có thể kéo thả tướng để xem trước khắc chế hệ."
              : "This feature is under development and will launch alongside the Hero Details system. You can still preview slots and element matchups."}
          </span>
        </div>
      </div>

      {/* Main Single Counter Arena */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4">
        {/* Left: Tướng Khắc Chế (Counters) */}
        <div className="flex-1 w-full flex flex-col items-center sm:items-start">
          <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{isVi ? "Tướng Khắc Chế (Ưu thế)" : "Strong Counters (Advantage)"}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-2.5 justify-items-center sm:justify-items-start">
            {strongCounters.map((char, idx) => (
              <DroppableSlot
                key={`single-strong-${idx}`}
                slotId={`single-strong-${idx}`}
                slotIndex={idx}
                label={isVi ? `Ưu thế ${idx + 1}` : `Strong ${idx + 1}`}
                teamType="ally"
                character={char}
                onRemove={onRemoveSlot}
                size="md"
              />
            ))}
          </div>
        </div>

        {/* Center: Tướng Mục Tiêu */}
        <div className="shrink-0 flex flex-col items-center justify-center p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-[10px] font-bold uppercase text-cyan-600 dark:text-cyan-400 mb-1">
            {isVi ? "Mục Tiêu" : "Target"}
          </span>
          <DroppableSlot
            slotId="single-target"
            slotIndex={0}
            teamType="enemy"
            character={targetCharacter}
            onRemove={onRemoveSlot}
            size="md"
          />
        </div>

        {/* Right: Bị Khắc Chế */}
        <div className="flex-1 w-full flex flex-col items-center sm:items-end">
          <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>{isVi ? "Bị Khắc Chế (Yếu thế)" : "Weak Against (Disadvantage)"}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-2.5 justify-items-center sm:justify-items-end">
            {weakCounters.map((char, idx) => (
              <DroppableSlot
                key={`single-weak-${idx}`}
                slotId={`single-weak-${idx}`}
                slotIndex={idx}
                label={isVi ? `Yếu thế ${idx + 1}` : `Weak ${idx + 1}`}
                teamType="enemy"
                character={char}
                onRemove={onRemoveSlot}
                size="md"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Advice notification */}
      {advice && targetCharacter && (
        <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <Info className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
          {isVi ? (
            <span>
              <b>{targetCharacter.name} (Hệ {getElementConfig(targetCharacter.element).label}):</b> Nên dùng {advice.favored}. Tránh dùng {advice.disfavored}.
            </span>
          ) : (
            <span>
              <b>{targetCharacter.name} ({targetCharacter.element}):</b> Prefer {advice.favored}. Avoid {advice.disfavored}.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
