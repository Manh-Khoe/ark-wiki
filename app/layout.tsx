import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LanguageProvider } from "@/contexts/LanguageContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "vietnamese"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "vietnamese"],
});

export const metadata: Metadata = {
  title: "Ark Re:Code Web Hub",
  description:
    "Cổng công cụ chiến thuật Ark Re:Code - Tính toán tốc độ GVG Monte Carlo, kho giftcode cập nhật liên tục, ma trận khắc chế và tier list meta.",
  keywords: [
    "Ark Re:Code",
    "GVG Speed Calculator",
    "Ark Re:Code Giftcode",
    "Ark Re:Code Tier List",
    "Tính tốc GVG",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} min-h-[100dvh] overflow-x-clip antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('ark_theme');var isDark=t==='dark'||(t!=='light'&&(t==='system'?window.matchMedia('(prefers-color-scheme: dark)').matches:true));var root=document.documentElement;if(isDark){root.classList.add('dark');root.style.colorScheme='dark';}else{root.classList.remove('dark');root.style.colorScheme='light';}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-[100dvh] overflow-x-clip flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 selection:bg-cyan-500 selection:text-slate-950 font-sans transition-colors duration-150">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          storageKey="ark_theme"
          enableSystem
          disableTransitionOnChange
        >
          <LanguageProvider>
            <Navbar />
            <div className="flex-1 flex flex-col pb-20 md:pb-0 scroll-mt-14 md:scroll-mt-16">{children}</div>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
