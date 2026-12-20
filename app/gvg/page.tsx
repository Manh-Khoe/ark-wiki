import type { Metadata } from "next";
import { Suspense } from "react";
import GVGCalculator from "@/components/GVGCalculator";

export const metadata: Metadata = {
  title: "Máy Tính Tốc Độ GVG | Ark Re:Code Web Hub",
  description:
    "Công cụ mô phỏng và tính toán tốc độ GVG 4 cụm Tháp theo thuật toán Monte Carlo cho Ark Re:Code.",
};

export default function GVGPage() {
  return (
    <main className="w-full flex-1 bg-[#f5f7fb] dark:bg-slate-950 transition-colors duration-150">
      <Suspense
        fallback={
          <div className="max-w-[1420px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4">
            <div className="h-7 w-64 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
            <div className="h-11 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            <div className="h-72 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          </div>
        }
      >
        <GVGCalculator />
      </Suspense>
    </main>
  );
}
