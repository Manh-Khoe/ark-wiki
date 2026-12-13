"use client";

import React from "react";
import { useDroppable } from "@dnd-kit/core";
import { Character } from "@/data/mockCharacters";
import CharacterCard from "./CharacterCard";
import { Plus } from "lucide-react";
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
  hideLabelOnMobile = false,
}: DroppableSlotProps) {
  const { language } = useLanguage();
  const isVi = language === "vi";
  const { isOver, setNodeRef } = useDroppable({
    id: slotId,
    data: {
      slotId,
      teamType,
      currentCharacter: character,
    },
  });

  const sizeClasses = hideLabelOnMobile
    ? "w-full max-w-[76px] sm:max-w-none sm:w-20"
    : {
        sm: "w-14 sm:w-16",
        md: "w-16 sm:w-20",
        lg: "w-20 sm:w-24",
      }[size];

  const getBorderColor = () => {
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
      {/* Slot Label (ẩn trên Mobile ở chế độ Arena 4v4 để 4 ô thoáng đãng) */}
      <span
        className={`text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1 truncate max-w-full ${
          hideLabelOnMobile ? "hidden sm:inline" : ""
        }`}
      >
        {label || `#${slotIndex + 1}`}
      </span>

      <div ref={setNodeRef} className="w-full">
        {character ? (
          <CharacterCard
            character={character}
            bond={teamType === "enemy" ? null : bond}
            gears={teamType === "enemy" ? [] : gears}
            onRemove={() => onRemove(slotId)}
            onOpenEquipment={
              teamType === "ally" && onOpenEquipment
                ? () => onOpenEquipment(slotId)
                : undefined
            }
            isDraggable={true}
            isSelected={isSelected}
            dragIdPrefix="slot"
            source="slot"
            fromSlotId={slotId}
            size={size}
          />
        ) : (
          <div className="flex flex-col items-center">
            <div
              onClick={() => onSelectSlot?.(slotId, teamType, slotIndex)}
              className={`aspect-square w-full rounded-md border-2 border-dashed flex flex-col items-center justify-center transition-all cursor-pointer ${getBorderColor()}`}
              title={
                isVi
                  ? "Bấm để chọn nhanh tướng vào ô này"
                  : "Tap to quickly pick a hero for this slot"
              }
            >
              <Plus
                className={`h-4 w-4 stroke-[2.5] ${
                  isSelected ? "text-cyan-500" : "text-slate-400 dark:text-slate-500"
                }`}
              />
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
            <span className="mt-1 text-[11px] text-slate-400 dark:text-slate-600 truncate">
              {isVi ? "[Trống]" : "[Empty]"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
