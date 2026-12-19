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
  bottomClassName = "bottom-[76px] right-3 md:bottom-6 md:right-6",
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
      className={`fixed ${bottomClassName} z-40 inline-flex items-center justify-center gap-1.5 w-10 h-10 md:w-auto md:h-auto md:px-3.5 md:py-2 rounded-full bg-slate-900/90 dark:bg-cyan-600/95 hover:bg-slate-800 dark:hover:bg-cyan-500 text-white text-[11px] font-bold shadow-lg border border-white/15 backdrop-blur-md active:scale-95 transition-all duration-200 ${
        visible
          ? "opacity-100 translate-y-0 pointer-events-auto"
          : "opacity-0 translate-y-3 pointer-events-none"
      } ${className}`}
    >
      <ArrowUp className="h-4 w-4 md:h-3.5 md:w-3.5 shrink-0" />
      <span className="hidden md:inline">{isVi ? "Lên đầu" : "Top"}</span>
    </button>
  );
}
