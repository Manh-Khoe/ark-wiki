"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { ChevronDown, Check } from "lucide-react";

export interface CustomSelectOption<T extends string = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  description?: string;
}

interface CustomSelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: CustomSelectOption<T>[];
  placeholder?: string;
  icon?: React.ReactNode;
  ariaLabel?: string;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  align?: "left" | "right" | "auto";
  size?: "sm" | "md";
  disabled?: boolean;
}

export default function CustomSelect<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = "Chọn...",
  icon,
  ariaLabel,
  className = "",
  buttonClassName = "",
  menuClassName = "",
  align = "auto",
  size = "md",
  disabled = false,
}: CustomSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [resolvedAlign, setResolvedAlign] = useState<"left" | "right">(
    align === "left" ? "left" : "right"
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  const computeAlignment = useCallback(() => {
    if (align === "left" || align === "right") {
      setResolvedAlign(align);
      return;
    }
    if (!triggerRef.current || typeof window === "undefined") {
      setResolvedAlign("right");
      return;
    }
    const rect = triggerRef.current.getBoundingClientRect();
    const estimatedMenuWidth = Math.max(rect.width, 210);
    const spaceRight = window.innerWidth - rect.left;
    const spaceLeft = rect.right;

    if (spaceRight < estimatedMenuWidth + 12 && spaceLeft >= spaceRight) {
      setResolvedAlign("right");
    } else {
      setResolvedAlign("left");
    }
  }, [align]);

  useEffect(() => {
    if (!isOpen) return;
    computeAlignment();

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("resize", computeAlignment);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("resize", computeAlignment);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, computeAlignment]);

  const heightClass = size === "sm" ? "min-h-[34px] py-1 px-2.5 text-[11px]" : "min-h-[36px] py-1.5 px-3 text-xs";

  return (
    <div ref={containerRef} className={`relative inline-block max-w-full ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (disabled) return;
          if (!isOpen) computeAlignment();
          setIsOpen((prev) => !prev);
        }}
        className={`${heightClass} w-full inline-flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 transition outline-none focus:border-cyan-500 dark:focus:border-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed ${buttonClassName}`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {icon && <span className="shrink-0 text-slate-400">{icon}</span>}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-cyan-500" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-full mt-1.5 z-50 min-w-full w-max max-w-[calc(100vw-1.5rem)] max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-1.5 animate-in fade-in slide-in-from-top-1 duration-150 ${
            resolvedAlign === "right" ? "right-0" : "left-0"
          } ${menuClassName}`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left text-xs transition-colors ${
                  isSelected
                    ? "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-bold"
                    : "font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                  <span className="min-w-0">
                    <span className="block truncate">{opt.label}</span>
                    {opt.description && (
                      <span className="block text-[10px] font-normal text-slate-400 truncate">
                        {opt.description}
                      </span>
                    )}
                  </span>
                </span>
                <Check
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isSelected ? "text-cyan-500 opacity-100" : "opacity-0"
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
