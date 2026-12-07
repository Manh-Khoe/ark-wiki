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
          <div className="min-h-screen flex items-center justify-center p-8 text-slate-500 dark:text-slate-400 text-sm">
            Loading GVG Speed Calculator...
          </div>
        }
      >
        <GVGCalculator />
      </Suspense>
    </main>
  );
}
