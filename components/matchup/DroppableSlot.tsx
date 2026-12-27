"use client";

import React from "react";
import { useDroppable } from "@dnd-kit/core";
import { Character } from "@/data/mockCharacters";
import CharacterCard from "./CharacterCard";
import { Plus, Lock } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface DroppableSlotProps {
  slotId: string;
  slotIndex: number;
  label?: string;
  teamType: "enemy" | "ally" | "neutral";
  character: Character | null;
  bond?: string | null;
  gears?: string[];
  onRemove: (slotId: string) => void;
  onOpenEquipment?: (slotId: string) => void;
  onSelectSlot?: (slotId: string, teamType: "enemy" | "ally" | "neutral", slotIndex: number) => void;
  isSelected?: boolean;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  hideLabelOnMobile?: boolean;
}

export default function DroppableSlot({
  slotId,
  slotIndex,
  label,
  teamType,
  character,
  bond,
  gears,
  onRemove,
  onOpenEquipment,
  onSelectSlot,
  isSelected,
  size = "md",
  disabled = false,
  hideLabelOnMobile = false,
}: DroppableSlotProps) {
  const { language } = useLanguage();
  const isVi = language === "vi";
  const { isOver, setNodeRef } = useDroppable({
    id: slotId,
    disabled,
    data: {
      slotId,
      teamType,
      currentCharacter: character,
    },
  });

  const sizeClasses = hideLabelOnMobile || size === "md"
    ? "w-full max-w-[76px] mx-auto md:mx-0 md:max-w-none md:w-20"
    : {
        sm: "w-14 sm:w-16",
        lg: "w-20 sm:w-24",
      }[size];

  const getBorderColor = () => {
    if (disabled) {
      return "border-slate-300/60 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/50 opacity-75 cursor-not-allowed";
    }
    if (isOver) {
      return "border-cyan-400 bg-cyan-500/15 ring-2 ring-cyan-400/50";
    }
    if (isSelected) {
      return "border-cyan-500 bg-cyan-500/20 ring-2 ring-cyan-500 shadow-md shadow-cyan-500/20";
    }
    if (teamType === "enemy") {
      return "border-rose-400/40 dark:border-rose-900/50 bg-rose-500/5 hover:border-rose-500/60";
    }
    return "border-cyan-400/40 dark:border-cyan-900/50 bg-cyan-500/5 hover:border-cyan-500/60";
  };

  return (
    <div className={`flex flex-col items-center ${sizeClasses}`}>
      {/* Slot Label (ẩn đồng nhất trên Mobile cho cả GVG 3v3 & Arena 4v4 để kích thước 2 chế độ bằng nhau tuyệt đối) */}
      <span
        className={`text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1 truncate max-w-full inline-flex items-center gap-0.5 ${
          hideLabelOnMobile || size === "md" ? "hidden md:inline-flex" : ""
        }`}
      >
        <span>{label || `#${slotIndex + 1}`}</span>
        {disabled && <Lock className="h-2.5 w-2.5 text-amber-500 shrink-0" />}
      </span>

      <div ref={setNodeRef} className={`w-full relative ${disabled ? "opacity-85" : ""}`}>
        {character ? (
          <CharacterCard
            character={character}
            bond={teamType === "enemy" ? null : bond}
            gears={teamType === "enemy" ? [] : gears}
            onRemove={disabled ? undefined : () => onRemove(slotId)}
            onOpenEquipment={
              !disabled && teamType === "ally" && onOpenEquipment
                ? () => onOpenEquipment(slotId)
                : undefined
            }
            isDraggable={!disabled}
            isSelected={isSelected}
            dragIdPrefix="slot"
            source="slot"
            fromSlotId={slotId}
            size={size}
            fluidOnMobile={hideLabelOnMobile || size === "md"}
          />
        ) : (
          <div className="flex flex-col items-center">
            <div
              onClick={() => {
                if (disabled) return;
                onSelectSlot?.(slotId, teamType, slotIndex);
              }}
              className={`aspect-square w-full rounded-md border-2 border-dashed flex flex-col items-center justify-center transition-all ${
                disabled ? "cursor-not-allowed" : "cursor-pointer"
              } ${getBorderColor()}`}
              title={
                disabled
                  ? isVi
                    ? "Đội hình phòng thủ đang được khóa khi sửa bài"
                    : "Defense team is locked while editing"
                  : isVi
                  ? "Bấm để chọn nhanh tướng vào ô này"
                  : "Tap to quickly pick a hero for this slot"
              }
            >
              {disabled ? (
                <Lock className="h-3.5 w-3.5 text-amber-500/80" />
              ) : (
                <Plus
                  className={`h-4 w-4 stroke-[2.5] ${
                    isSelected ? "text-cyan-500" : "text-slate-400 dark:text-slate-500"
                  }`}
                />
              )}
              <span
                className={`text-[9.5px] font-bold mt-0.5 ${
                  isSelected
                    ? "text-cyan-600 dark:text-cyan-400 font-black"
                    : "text-slate-400 dark:text-slate-500"
                }`}
              >
                {isVi ? `Ô ${slotIndex + 1}` : `Slot ${slotIndex + 1}`}
              </span>
            </div>
            <span
              className={`mt-1 w-full text-center text-slate-400 dark:text-slate-600 truncate leading-tight ${
                hideLabelOnMobile || size === "md"
                  ? "text-[10px] md:text-xs"
                  : "text-[11px] sm:text-xs"
              }`}
            >
              {isVi ? "[Trống]" : "[Empty]"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
