"use client";

import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useLayoutEffect,
} from "react";
import { createPortal } from "react-dom";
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
  title?: string;
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
  maxHeight: number;
  openUpward: boolean;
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
  title,
}: CustomSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [menuCoords, setMenuCoords] = useState<MenuCoords | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const computePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return;

    const rect = triggerRef.current.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const margin = 12;
    const gap = 6;

    const measuredMenuWidth = menuRef.current?.offsetWidth || 0;
    const measuredMenuHeight = menuRef.current?.scrollHeight || 0;
    const estimatedMenuHeight = Math.min(
      measuredMenuHeight > 0 ? measuredMenuHeight : options.length * 40 + 16,
      256
    );
    const minWidth = Math.max(rect.width, 160);
    const effectiveWidth = Math.min(
      Math.max(measuredMenuWidth, minWidth),
      viewportW - margin * 2
    );

    const spaceBelow = viewportH - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const openUpward =
      spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      120,
      Math.min(256, openUpward ? spaceAbove : spaceBelow)
    );

    // Horizontal alignment & viewport clamping
    let preferRight = align === "right";
    if (align === "auto") {
      const spaceRight = viewportW - rect.left - margin;
      const spaceLeft = rect.right - margin;
      preferRight = spaceRight < effectiveWidth && spaceLeft >= spaceRight;
    }

    let left = preferRight ? rect.right - effectiveWidth : rect.left;
    if (left + effectiveWidth > viewportW - margin) {
      left = viewportW - margin - effectiveWidth;
    }
    if (left < margin) {
      left = margin;
    }

    const nextCoords: MenuCoords = openUpward
      ? {
          bottom: viewportH - rect.top + gap,
          left,
          minWidth: rect.width,
          maxHeight,
          openUpward: true,
        }
      : {
          top: rect.bottom + gap,
          left,
          minWidth: rect.width,
          maxHeight,
          openUpward: false,
        };

    setMenuCoords((prev) => {
      if (
        prev &&
        prev.top === nextCoords.top &&
        prev.bottom === nextCoords.bottom &&
        prev.left === nextCoords.left &&
        prev.minWidth === nextCoords.minWidth &&
        prev.maxHeight === nextCoords.maxHeight &&
        prev.openUpward === nextCoords.openUpward
      ) {
        return prev;
      }
      return nextCoords;
    });
  }, [align, options.length]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setMenuCoords(null);
      return;
    }
    computePosition();
  }, [isOpen, Boolean(menuCoords), computePosition, options.length]);

  useEffect(() => {
    if (!isOpen) return;
    computePosition();

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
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

    const handleScrollOrResize = () => {
      computePosition();
    };

    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, computePosition]);

  const heightClass =
    size === "sm"
      ? "min-h-[34px] py-1 px-2.5 text-[11px]"
      : "min-h-[36px] py-1.5 px-3 text-xs";

  const dropdownContent =
    isOpen && isMounted && menuCoords
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: "fixed",
              left: `${menuCoords.left}px`,
              top:
                menuCoords.top !== undefined ? `${menuCoords.top}px` : undefined,
              bottom:
                menuCoords.bottom !== undefined
                  ? `${menuCoords.bottom}px`
                  : undefined,
              minWidth: `${menuCoords.minWidth}px`,
              maxHeight: `${menuCoords.maxHeight}px`,
              maxWidth: "calc(100vw - 1.5rem)",
              zIndex: 99999,
            }}
            className={`w-max overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-1.5 animate-in fade-in duration-150 ${
              menuCoords.openUpward
                ? "slide-in-from-bottom-1"
                : "slide-in-from-top-1"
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
          </div>,
          document.body
        )
      : null;

  return (
    <div
      ref={containerRef}
      className={`relative inline-block max-w-full ${className}`}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (disabled) return;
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

      {dropdownContent}
    </div>
  );
}
