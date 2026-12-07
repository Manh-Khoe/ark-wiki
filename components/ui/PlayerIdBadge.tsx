"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";

interface PlayerIdBadgeProps {
  playerId?: string | null;
  className?: string;
  size?: "sm" | "md";
}

export default function PlayerIdBadge({
  playerId,
  className = "",
  size = "md",
}: PlayerIdBadgeProps) {
  const [copied, setCopied] = useState(false);

  if (!playerId || playerId.trim() === "") return null;

  const rawId = playerId.trim().replace(/^#/, "");
  const displayId = `#${rawId}`;

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(rawId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error("Failed to copy player ID:", err);
    }
  };

  const isSmall = size === "sm";

  return (
    <div
      onClick={handleCopy}
      className={`group relative inline-flex items-center cursor-pointer select-none rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-800/80 px-2.5 py-1 font-mono transition-all hover:border-cyan-500/50 hover:bg-cyan-500/5 ${className}`}
      title="Bấm để sao chép UID trong game"
    >
      {/* Base Text */}
      <span
        className={`tracking-wider font-semibold text-slate-700 dark:text-slate-300 transition-opacity ${
          isSmall ? "text-[11px]" : "text-xs"
        } ${copied ? "opacity-20" : "group-hover:opacity-30 group-active:opacity-30"}`}
      >
        {displayId}
      </span>

      {/* Floating Pill Overlay on Hover / Active or Copied */}
      <div
        className={`absolute inset-0 flex items-center justify-center transition-all ${
          copied
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 group-hover:opacity-100 group-active:opacity-100 pointer-events-none group-hover:pointer-events-auto"
        }`}
      >
        {copied ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-md animate-in fade-in zoom-in-95 duration-150">
            <Check className="h-2.5 w-2.5 stroke-[3]" />
            <span>Đã chép</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-[10px] font-bold text-slate-800 dark:text-slate-100 shadow-md">
            <Copy className="h-2.5 w-2.5 text-cyan-500" />
            <span>Copy</span>
          </span>
        )}
      </div>
    </div>
  );
}
