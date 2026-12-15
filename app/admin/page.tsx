"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { User } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "@/utils/supabase";
import { REAL_CHARACTERS } from "@/data/mockCharacters";
import BackButton from "@/components/ui/BackButton";
import AdminGiftcodeTab from "@/components/admin/AdminGiftcodeTab";
import AdminTelemetryTab, { MasterCharacterItem } from "@/components/admin/AdminTelemetryTab";
import AdminMasterDataTab from "@/components/admin/AdminMasterDataTab";
import AdminModerationTab from "@/components/admin/AdminModerationTab";
import { ConfirmModal, ImagePreviewModal } from "@/components/admin/AdminModals";
import { ShieldAlert, Gift, Sparkles, Database, Users, CheckCircle2, AlertTriangle, Loader2, Monitor } from "lucide-react";

type AdminTab = "codes" | "meta" | "master" | "moderation";

const STANDARD_ROLES = ["Warrior", "Vanguard", "Defender", "Caster", "Sniper", "Medic"];
const STANDARD_BOND_CLASSES = ["Any", "Warrior", "Vanguard", "Defender", "Caster", "Sniper", "Medic"];
const TABS: { id: AdminTab; label: string; icon: React.ElementType }[] = [
  { id: "codes", label: "1. Kho Giftcode", icon: Gift },
  { id: "meta", label: "2. Meta & Telemetry", icon: Sparkles },
  { id: "master", label: "3. Dữ Liệu Game & Tag", icon: Database },
  { id: "moderation", label: "4. Kiểm Duyệt & Thành Viên", icon: Users },
];

export default function AdminPage() {
  const router = useRouter();

  // Auth & Admin state
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Tab & Shared Data State
  const [activeTab, setActiveTab] = useState<AdminTab>("codes");
  const [mobileHeavyUnlocked, setMobileHeavyUnlocked] = useState<{
    meta: boolean;
    master: boolean;
  }>({ meta: false, master: false });
  const [dynamicRoles, setDynamicRoles] = useState<string[]>(STANDARD_ROLES);
  const [dynamicBondClasses, setDynamicBondClasses] = useState<string[]>(STANDARD_BOND_CLASSES);
  const [characterList, setCharacterList] = useState<MasterCharacterItem[]>([]);
  const [characterMap, setCharacterMap] = useState<Map<string, MasterCharacterItem>>(new Map());

  // Toast feedback state
  const [toastMessage, setToastMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const showToast = useCallback((text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Shared Modals state
  const [confirmModalState, setConfirmModalState] = useState<{
    isOpen: boolean;
    title: string;
    message: React.ReactNode;
    confirmText?: string;
    isDanger?: boolean;
    isLoading?: boolean;
    children?: React.ReactNode;
    onConfirm?: () => Promise<void> | void;
  }>({ isOpen: false, title: "", message: "" });

  const openConfirmModal = useCallback((opts: {
    title: string;
    message: React.ReactNode;
    confirmText?: string;
    isDanger?: boolean;
    children?: React.ReactNode;
    onConfirm: () => Promise<void> | void;
  }) => {
    setConfirmModalState({ isOpen: true, ...opts });
  }, []);

  const [previewImage, setPreviewImage] = useState<{ isOpen: boolean; url: string | null; title?: string }>({
    isOpen: false,
    url: null,
  });
  const openImagePreview = useCallback((url: string, title?: string) => {
    setPreviewImage({ isOpen: true, url, title });
  }, []);

  // 1. Auth Check & Route Protection
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsCheckingAuth(false);
      return;
    }

    let verifiedUserId: string | null = null;
    const verifyAdmin = async (user: User | null) => {
      if (!user) {
        verifiedUserId = null;
        setIsAdmin(false);
        setCurrentUser(null);
        router.replace("/");
        return;
      }
      setCurrentUser((prev) => (prev?.id === user.id ? prev : user));
      if (verifiedUserId === user.id) {
        return;
      }
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (error || !profile || profile.role !== "admin") {
        verifiedUserId = null;
        setIsAdmin(false);
        router.replace("/");
        return;
      }
      verifiedUserId = user.id;
      setIsAdmin(true);
      setIsCheckingAuth(false);
    };

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => verifyAdmin(session?.user ?? null))
      .catch(() => router.replace("/"));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED" && session?.user?.id && verifiedUserId === session.user.id) {
        return;
      }
      verifyAdmin(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  // 2. Fetch Characters list & build lookup map
  const fetchCharacters = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const { data, error } = await supabase
        .from("master_characters")
        .select("id, name, element, role, avatar_url, meta_build, is_active, rarity")
        .order("name", { ascending: true });

      const map = new Map<string, MasterCharacterItem>();
      REAL_CHARACTERS.forEach((rc) => {
        const item: MasterCharacterItem = { id: rc.id, name: rc.name, element: rc.element, role: rc.role, avatar_url: rc.avatarUrl, rarity: rc.rarity ?? rc.stars ?? 5, is_active: true, meta_build: null };
        map.set(rc.name.toLowerCase().trim(), item);
        map.set(rc.id.toLowerCase().trim(), item);
      });

      if (!error && data && data.length > 0) {
        const normalized = data.map((c) => ({
          ...c,
          rarity: [3, 4, 5].includes(Number(c.rarity)) ? Number(c.rarity) : 5,
        }));
        setCharacterList(normalized);
        normalized.forEach((c) => {
          map.set(c.name.toLowerCase().trim(), c);
          map.set(c.id.toLowerCase().trim(), c);
        });
        const distinct = Array.from(new Set([...STANDARD_ROLES, ...normalized.map((c) => c.role).filter((r) => r && STANDARD_ROLES.includes(r as any))]));
        setDynamicRoles(distinct as string[]);
      } else {
        setCharacterList(REAL_CHARACTERS.map((rc) => ({ id: rc.id, name: rc.name, element: rc.element, role: rc.role, avatar_url: rc.avatarUrl, rarity: rc.rarity ?? rc.stars ?? 5, is_active: true, meta_build: null })));
      }
      setCharacterMap(map);
    } catch (err) {
      console.error("Lỗi khi tải danh sách tướng:", err);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) fetchCharacters();
  }, [isAdmin, fetchCharacters]);

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl max-w-sm w-full text-center">
          <div className="p-3 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-8 w-8 animate-pulse" />
          </div>
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">Khu Vực Quản Trị Hệ Thống</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Đang kiểm tra quyền hạn Administrator...</p>
          <Loader2 className="h-5 w-5 animate-spin text-rose-500 mt-2" />
        </div>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="min-h-screen pb-16 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-5 duration-300">
          <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-sm font-medium border backdrop-blur-md ${toastMessage.type === "success" ? "bg-emerald-500/90 text-white border-emerald-400/30" : "bg-rose-500/90 text-white border-rose-400/30"}`}>
            {toastMessage.type === "success" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* Header & Tab Bar */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BackButton />
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                Quản Trị Hệ Thống Ark Re:Code
              </h1>
              <p className="hidden md:block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Bảng điều khiển & Phân phối dữ liệu dành riêng cho Admin
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-block text-[11px] px-2.5 py-1 rounded-full font-medium bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 shrink-0">
            Admin Control Panel
          </span>
        </div>

        {/* 4 Tabs Navigation */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center gap-1 overflow-x-auto scrollbar-none border-t border-slate-100 dark:border-slate-800/80">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 sm:py-3 text-xs font-semibold whitespace-nowrap border-b-2 transition-all ${
                  isActive ? "border-rose-500 text-rose-600 dark:text-rose-400 bg-rose-50/50 dark:bg-rose-950/20" : "border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Tab Content */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6">
        {activeTab === "codes" && <AdminGiftcodeTab showToast={showToast} openConfirmModal={openConfirmModal} />}
        {activeTab === "meta" && (
          <>
            {!mobileHeavyUnlocked.meta && (
              <div className="md:hidden rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-center space-y-3">
                <div className="mx-auto h-10 w-10 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Monitor className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                  Mục nhập liệu dữ liệu lớn này được tối ưu hiển thị cho máy tính.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setMobileHeavyUnlocked((prev) => ({ ...prev, meta: true }))
                  }
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-xs hover:opacity-90 transition-opacity"
                >
                  Vẫn mở trên điện thoại
                </button>
              </div>
            )}
            <div className={mobileHeavyUnlocked.meta ? "block" : "hidden md:block"}>
              <AdminTelemetryTab
                characterList={characterList}
                setCharacterList={setCharacterList}
                characterMap={characterMap}
                showToast={showToast}
                openImagePreview={openImagePreview}
              />
            </div>
          </>
        )}
        {activeTab === "master" && (
          <>
            {!mobileHeavyUnlocked.master && (
              <div className="md:hidden rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-center space-y-3">
                <div className="mx-auto h-10 w-10 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Monitor className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                  Mục nhập liệu dữ liệu lớn này được tối ưu hiển thị cho máy tính.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setMobileHeavyUnlocked((prev) => ({ ...prev, master: true }))
                  }
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-xs hover:opacity-90 transition-opacity"
                >
                  Vẫn mở trên điện thoại
                </button>
              </div>
            )}
            <div className={mobileHeavyUnlocked.master ? "block" : "hidden md:block"}>
              <AdminMasterDataTab
                characterList={characterList}
                characterMap={characterMap}
                dynamicRoles={dynamicRoles}
                dynamicBondClasses={dynamicBondClasses}
                setDynamicBondClasses={setDynamicBondClasses}
                showToast={showToast}
                openConfirmModal={openConfirmModal}
                openImagePreview={openImagePreview}
                onRefreshCharacters={fetchCharacters}
              />
            </div>
          </>
        )}
        {activeTab === "moderation" && (
          <AdminModerationTab
            characterMap={characterMap}
            currentUser={currentUser}
            showToast={showToast}
            openConfirmModal={openConfirmModal}
            openImagePreview={openImagePreview}
          />
        )}
      </main>

      {/* Shared Modals */}
      <ConfirmModal
        isOpen={confirmModalState.isOpen}
        title={confirmModalState.title}
        message={confirmModalState.message}
        confirmText={confirmModalState.confirmText}
        isDanger={confirmModalState.isDanger}
        isLoading={confirmModalState.isLoading}
        onConfirm={async () => {
          if (confirmModalState.onConfirm) {
            setConfirmModalState((prev) => ({ ...prev, isLoading: true }));
            try {
              await confirmModalState.onConfirm();
            } finally {
              setConfirmModalState((prev) => ({ ...prev, isLoading: false, isOpen: false }));
            }
          } else {
            setConfirmModalState((prev) => ({ ...prev, isOpen: false }));
          }
        }}
        onCancel={() => setConfirmModalState((prev) => ({ ...prev, isOpen: false }))}
      >
        {confirmModalState.children}
      </ConfirmModal>

      <ImagePreviewModal
        isOpen={previewImage.isOpen}
        imageUrl={previewImage.url || ""}
        title={previewImage.title}
        onClose={() => setPreviewImage({ isOpen: false, url: null })}
      />
    </div>
  );
}
