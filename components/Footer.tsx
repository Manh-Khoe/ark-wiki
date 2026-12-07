import Link from "next/link";
import { Terminal } from "lucide-react";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white text-slate-600 dark:border-slate-800/80 dark:bg-slate-950/90 dark:text-slate-400 transition-colors duration-150">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          {/* Left: Branding & Disclaimer */}
          <div className="space-y-2 max-w-lg">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 dark:text-white tracking-wide">
                ARK RE:CODE WEB HUB
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500">| v1.0.0</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Dự án mã nguồn mở phi lợi nhuận phục vụ cộng đồng người chơi Ark Re:Code.
              Mọi tài nguyên đồ hoạ, tên nhân vật và bản quyền liên quan thuộc về nhà phát triển và phát hành chính thức.
            </p>
          </div>

          {/* Right: Quick Links & Engine Badge */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6 text-xs">
            <Link
              href="/gvg"
              className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
            >
              Máy Tính GVG
            </Link>
            <Link
              href="/codes"
              className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
            >
              Kho Code
            </Link>
            <Link
              href="/"
              className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
            >
              Ma Trận Khắc Chế
            </Link>
            <div className="flex items-center gap-1.5 text-slate-500 border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50 rounded-md px-2.5 py-1">
              <Terminal className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
              <span>Next.js 16 Engine</span>
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-100 dark:border-slate-800/60 pt-4 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 dark:text-slate-500 gap-2">
          <p>© {new Date().getFullYear()} Ark Re:Code Community Hub. All rights reserved.</p>
          <p className="flex items-center gap-1">
            Thiết kế tối ưu cho cộng đồng chiến thuật GVG
          </p>
        </div>
      </div>
    </footer>
  );
}
