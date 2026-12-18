"use client";

import React, { useState, useEffect } from "react";
import { ArrowUp } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface BackToTopButtonProps {
  threshold?: number;
  bottomClassName?: string;
  className?: string;
}

export default function BackToTopButton({
  threshold = 350,
  bottomClassName = "bottom-20 right-3 md:bottom-6 md:right-6",
  className = "",
}: BackToTopButtonProps) {
  const { language } = useLanguage();
  const isVi = language === "vi";
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > threshold);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [threshold]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label={isVi ? "Cuộn lên đầu trang" : "Scroll to top"}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={`fixed ${bottomClassName} z-40 inline-flex items-center gap-1.5 rounded-lg bg-white/95 dark:bg-[#131822]/95 text-slate-900 dark:text-slate-100 hover:border-cyan-500 hover:text-cyan-600 dark:hover:border-cyan-400 dark:hover:text-cyan-400 px-3 py-2 text-[11px] font-bold shadow-sm border border-[#CBD5E1] dark:border-white/[0.12] backdrop-blur-md active:scale-95 transition-all duration-200 ${
        visible
          ? "opacity-100 translate-y-0 pointer-events-auto"
          : "opacity-0 translate-y-3 pointer-events-none"
      } ${className}`}
    >
      <ArrowUp className="h-3.5 w-3.5 shrink-0" />
      <span>{isVi ? "Lên đầu" : "Top"}</span>
    </button>
  );
}
