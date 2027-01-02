"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  supabase,
  isSupabaseConfigured,
  MasterBondRecord,
  MasterGearRecord,
  MasterTagRecord,
  getTagColorClasses,
  TACTICAL_TAGS,
  invalidateMetaBuildsCache,
  normalizeVietnamese,
  matchesVietnameseSearch,
  sanitizeSafeUrl,
  sanitizeTextInput,
} from "@/utils/supabase";
import { BONDS, GEARS, getElementConfig } from "@/data/mockCharacters";
import { MasterCharacterItem } from "./AdminTelemetryTab";
import {
  Database,
  Plus,
  Edit3,
  X,
  Save,
  Loader2,
  Trash2,
  Upload,
  CloudDownload,
  Search,
  Eye,
  Tag as TagIcon,
  Palette,
  Check,
  Languages,
  Shield,
  ArrowUpDown,
  RotateCcw,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import CustomSelect from "@/components/ui/CustomSelect";
import BackToTopButton from "@/components/ui/BackToTopButton";

const STANDARD_ROLES = [
  "Warrior",
  "Vanguard",
  "Defender",
  "Caster",
  "Sniper",
  "Medic",
] as const;

const STANDARD_BOND_CLASSES = [
  "Any",
  "Warrior",
  "Vanguard",
  "Defender",
  "Caster",
  "Sniper",
  "Medic",
] as const;

type CanonicalElement = "Flame" | "Water" | "Nature" | "Light" | "Dark";

function normalizeAdminElement(el?: string | null): CanonicalElement {
  const val = (el || "").toLowerCase().trim();
  if (val === "fire" || val === "flame" || val === "hỏa") return "Flame";
  if (val === "water" || val === "thủy") return "Water";
  if (val === "wind" || val === "nature" || val === "earth" || val === "mộc") return "Nature";
  if (val === "light" || val === "quang") return "Light";
  if (val === "dark" || val === "ám") return "Dark";
  return "Flame";
}

function getSupabaseHost(): string | null {
  try {
    const raw = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    if (!raw) return null;
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function isExternalImageUrl(rawUrl?: string | null): boolean {
  const trimmed = (rawUrl || "").trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const host = new URL(trimmed).hostname.toLowerCase();
    const supabaseHost = getSupabaseHost();
    if (supabaseHost && host === supabaseHost) return false;
    if (!supabaseHost && host.endsWith(".supabase.co")) return false;
    return true;
  } catch {
    return false;
  }
}

function getExtensionFromMime(mime?: string | null): string {
  const clean = (mime || "").split(";")[0].trim().toLowerCase();
  if (clean === "image/png") return "png";
  if (clean === "image/jpeg" || clean === "image/jpg") return "jpg";
  if (clean === "image/webp") return "webp";
  if (clean === "image/gif") return "gif";
  if (clean === "image/avif") return "avif";
  if (clean === "image/svg+xml") return "svg";
  return "png";
}

// 12 Mã màu Hex gợi ý nhanh chuẩn cho Tag Chiến Thuật
const PRESET_TAG_COLORS = [
  { hex: "#F43F5E", name: "Rose" },
  { hex: "#EF4444", name: "Đỏ" },
  { hex: "#F97316", name: "Cam" },
  { hex: "#F59E0B", name: "Hổ Phách" },
  { hex: "#EAB308", name: "Vàng" },
  { hex: "#10B981", name: "Lục" },
  { hex: "#06B6D4", name: "Cyan" },
  { hex: "#0EA5E9", name: "Sky" },
  { hex: "#3B82F6", name: "Lam" },
  { hex: "#8B5CF6", name: "Tím" },
  { hex: "#D946EF", name: "Hồng" },
  { hex: "#64748B", name: "Xám" },
];

interface AdminMasterDataTabProps {
  characterList: MasterCharacterItem[];
  characterMap: Map<string, MasterCharacterItem>;
  dynamicRoles: string[];
  dynamicBondClasses: string[];
  setDynamicBondClasses: React.Dispatch<React.SetStateAction<string[]>>;
  showToast: (text: string, type?: "success" | "error") => void;
  openConfirmModal: (opts: {
    title: string;
    message: React.ReactNode;
    confirmText?: string;
    isDanger?: boolean;
    onConfirm: () => Promise<void> | void;
  }) => void;
  openImagePreview: (url: string, title?: string) => void;
  onRefreshCharacters: () => Promise<void>;
}

export default function AdminMasterDataTab({
  characterList,
  characterMap,
  dynamicRoles,
  dynamicBondClasses,
  setDynamicBondClasses,
  showToast,
  openConfirmModal,
  openImagePreview,
  onRefreshCharacters,
}: AdminMasterDataTabProps) {
  const { hideNsfwBonds } = useLanguage();
  const [masterSubTab, setMasterSubTab] = useState<
    "char" | "bond" | "gear" | "tag"
  >("char");
  const [submittingMaster, setSubmittingMaster] = useState(false);

  // Storage garbage collection: Theo dõi các file vừa tải lên trong phiên sửa hiện tại
  const [pendingUploads, setPendingUploads] = useState<string[]>([]);
  const [uploadingAsset, setUploadingAsset] = useState<string | null>(null);
  const [rehostingAsset, setRehostingAsset] = useState<string | null>(null);

  // File input refs
  const charFileInputRef = useRef<HTMLInputElement>(null);
  const bondFileInputRef = useRef<HTMLInputElement>(null);
  const gearFileInputRef = useRef<HTMLInputElement>(null);

  // Subtab 1: Tướng (`master_characters`)
  const [showCharForm, setShowCharForm] = useState(false);
  const [editingCharId, setEditingCharId] = useState<string | null>(null);
  const [charMasterSearch, setCharMasterSearch] = useState("");
  const [charElementFilter, setCharElementFilter] = useState<string>("all");
  const [charRoleFilter, setCharRoleFilter] = useState<string>("all");
  const [charRarityFilter, setCharRarityFilter] = useState<string>("all");
  const [charStatusFilter, setCharStatusFilter] = useState<string>("all");
  const [charSortBy, setCharSortBy] = useState<
    "name_asc" | "name_desc" | "rarity_desc" | "rarity_asc" | "element" | "role"
  >("name_asc");
  const [charVisibleCount, setCharVisibleCount] = useState<number>(24);
  const [charForm, setCharForm] = useState({
    name: "",
    element: "Flame",
    role: "Warrior",
    rarity: 5,
    avatar_url: "",
  });

  // Subtab 2: Bond (`master_bonds`)
  const [showBondForm, setShowBondForm] = useState(false);
  const [bondsList, setBondsList] = useState<MasterBondRecord[]>([]);
  const [editingBondId, setEditingBondId] = useState<string | null>(null);
  const [bondSearch, setBondSearch] = useState("");
  const [bondClassFilter, setBondClassFilter] = useState<string>("all");
  const [bondStatusFilter, setBondStatusFilter] = useState<string>("all");
  const [bondDataFilter, setBondDataFilter] = useState<
    "all" | "missing_image" | "missing_vi" | "complete"
  >("all");
  const [bondSortBy, setBondSortBy] = useState<
    "name_asc" | "name_desc" | "class" | "inactive_first" | "active_first"
  >("name_asc");
  const [bondVisibleCount, setBondVisibleCount] = useState<number>(24);
  const [bondForm, setBondForm] = useState({
    name: "",
    name_vi: "",
    class: "Any",
    thumbnail_url: "",
  });
  // Chế độ Bảng Dịch Nhanh Tiếng Việt cho Bond
  const [isQuickTranslateMode, setIsQuickTranslateMode] = useState(false);
  const [translateFilter, setTranslateFilter] = useState<"all" | "untranslated">("all");
  const [quickTranslations, setQuickTranslations] = useState<Record<string, string>>({});
  const [savingBondId, setSavingBondId] = useState<string | null>(null);

  // Subtab 3: Gear (`master_gears`)
  const [showGearForm, setShowGearForm] = useState(false);
  const [gearsList, setGearsList] = useState<MasterGearRecord[]>([]);
  const [editingGearId, setEditingGearId] = useState<string | null>(null);
  const [gearSearch, setGearSearch] = useState("");
  const [gearForm, setGearForm] = useState({
    name: "",
    requires: 4,
    icon: "",
    effect: "",
  });

  // Subtab 4: Tag Chiến Thuật (`master_tags`)
  const [showTagForm, setShowTagForm] = useState(false);
  const [tagsList, setTagsList] = useState<MasterTagRecord[]>([]);
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [tagSearch, setTagSearch] = useState("");
  const [tagForm, setTagForm] = useState<{
    id: string;
    label: string;
    color_scheme: string;
    sort_order: number;
    is_active: boolean;
  }>({
    id: "",
    label: "",
    color_scheme: "#F59E0B",
    sort_order: 10,
    is_active: true,
  });

  // Cleanup helper: Dọn các file ảnh chưa commit trên Supabase Storage
  const cleanupPendingUploads = async () => {
    if (pendingUploads.length > 0 && isSupabaseConfigured) {
      try {
        await supabase.storage.from("game-assets").remove(pendingUploads);
        setPendingUploads([]);
      } catch (err) {
        console.warn("Không thể xóa file rác khỏi Supabase Storage:", err);
      }
    }
  };

  const handleUploadFile = async (
    file: File | Blob,
    folder: "characters" | "bonds" | "gears",
    onSuccess: (publicUrl: string) => void,
    options?: { preferredName?: string; successMessage?: string }
  ) => {
    if (!isSupabaseConfigured) {
      showToast("Supabase chưa được cấu hình", "error");
      return;
    }

    setUploadingAsset(folder);
    try {
      const originalName = file instanceof File ? file.name : "";
      const extFromName = originalName.includes(".")
        ? originalName.split(".").pop()?.toLowerCase()
        : "";
      const fileExt =
        extFromName && /^[a-z0-9]{2,5}$/.test(extFromName)
          ? extFromName
          : getExtensionFromMime(file.type);

      const baseRaw =
        options?.preferredName?.trim() ||
        originalName.replace(/\.[^/.]+$/, "") ||
        folder;
      const cleanName =
        normalizeVietnamese(baseRaw)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") || folder;
      const filePath = `${folder}/${cleanName}-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("game-assets")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: true,
          contentType: file.type || undefined,
        });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("game-assets").getPublicUrl(filePath);

      // Thêm vào danh sách file chờ commit
      setPendingUploads((prev) => [...prev, filePath]);

      onSuccess(publicUrl);
      showToast(options?.successMessage || "Tải ảnh lên thành công!");
    } catch (err: any) {
      showToast(err.message || "Lỗi tải ảnh lên", "error");
    } finally {
      setUploadingAsset(null);
    }
  };

  const handlePasteImage = (
    e: React.ClipboardEvent,
    folder: "characters" | "bonds" | "gears",
    preferredName: string,
    onSuccess: (publicUrl: string) => void
  ) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageItem = items.find((item) => item.type.startsWith("image/"));
    let imageFile: File | null = imageItem ? imageItem.getAsFile() : null;

    if (!imageFile) {
      const files = Array.from(e.clipboardData?.files || []);
      imageFile = files.find((f) => f.type.startsWith("image/")) || null;
    }

    if (!imageFile) return;

    e.preventDefault();
    handleUploadFile(imageFile, folder, onSuccess, {
      preferredName,
      successMessage: "Đã dán và lưu ảnh về kho thành công!",
    });
  };

  const handleRehostExternalImage = async (
    rawUrl: string,
    folder: "characters" | "bonds" | "gears",
    preferredName: string,
    onSuccess: (publicUrl: string) => void
  ) => {
    const trimmed = rawUrl.trim();
    if (!isExternalImageUrl(trimmed)) return;
    if (!isSupabaseConfigured) {
      showToast("Supabase chưa được cấu hình", "error");
      return;
    }

    setRehostingAsset(folder);
    try {
      const res = await fetch(trimmed, { mode: "cors" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const contentType = res.headers.get("content-type") || "";
      const blob = await res.blob();
      const effectiveMime = contentType.startsWith("image/")
        ? contentType
        : blob.type;
      if (!effectiveMime || !effectiveMime.startsWith("image/")) {
        throw new Error("Không phải dữ liệu hình ảnh");
      }

      const ext = getExtensionFromMime(effectiveMime);
      const safeName =
        normalizeVietnamese(preferredName || folder)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") || folder;
      const file = new File([blob], `${safeName}.${ext}`, {
        type: effectiveMime.split(";")[0].trim(),
      });

      await handleUploadFile(file, folder, onSuccess, {
        preferredName: safeName,
        successMessage: "Đã lưu ảnh về kho Supabase!",
      });
    } catch {
      showToast(
        "Nguồn ảnh chặn tải tự động (CORS). Hãy chuột phải vào ảnh chọn 'Sao chép hình ảnh' rồi nhấn Ctrl+V vào ô này.",
        "error"
      );
    } finally {
      setRehostingAsset(null);
    }
  };

  const fetchBonds = async () => {
    if (!isSupabaseConfigured) return;
    try {
      const { data, error } = await supabase
        .from("master_bonds")
        .select("*")
        .order("name", { ascending: true });

      if (!error && data && data.length > 0) {
        setBondsList(data);
        const distinctClasses = Array.from(
          new Set([
            ...STANDARD_BOND_CLASSES,
            ...data
              .map((b) => b.class)
              .filter((c) => c && STANDARD_BOND_CLASSES.includes(c as any)),
          ])
        );
        setDynamicBondClasses(distinctClasses as string[]);
      } else {
        setBondsList(
          BONDS.map((b) => ({
            id: b.id,
            name: b.name,
            class: b.class,
            thumbnail_url: b.thumbnailUrl,
          }))
        );
      }
    } catch (err) {
      console.error("Lỗi khi tải bonds:", err);
    }
  };

  const fetchGears = async () => {
    if (!isSupabaseConfigured) return;
    try {
      const { data, error } = await supabase
        .from("master_gears")
        .select("*")
        .order("name", { ascending: true });

      if (!error && data && data.length > 0) {
        setGearsList(data);
      } else {
        setGearsList(
          GEARS.map((g) => ({
            id: g.id,
            name: g.name,
            requires: g.requires,
            icon: g.icon,
            effect: g.effect,
          }))
        );
      }
    } catch (err) {
      console.error("Lỗi khi tải gears:", err);
    }
  };

  // Reset phân trang về 24 khi thay đổi bộ lọc / sắp xếp Tướng
  useEffect(() => {
    setCharVisibleCount(24);
  }, [
    charMasterSearch,
    charElementFilter,
    charRoleFilter,
    charRarityFilter,
    charStatusFilter,
    charSortBy,
  ]);

  // Reset phân trang về 24 khi thay đổi bộ lọc / sắp xếp Bond
  useEffect(() => {
    setBondVisibleCount(24);
  }, [bondSearch, bondClassFilter, bondStatusFilter, bondDataFilter, bondSortBy]);

  const charRoleFilterOptions = useMemo(() => {
    const merged = Array.from(new Set([...STANDARD_ROLES, ...dynamicRoles]));
    return [
      { value: "all", label: "Class: Tất cả" },
      ...merged.map((r) => ({ value: r, label: r })),
    ];
  }, [dynamicRoles]);

  const filteredAndSortedChars = useMemo(() => {
    const filtered = characterList.filter((c) => {
      if (!matchesVietnameseSearch(c.name, charMasterSearch)) return false;

      if (charElementFilter !== "all") {
        if (normalizeAdminElement(c.element) !== charElementFilter) return false;
      }

      if (charRoleFilter !== "all") {
        if ((c.role || "Warrior").toLowerCase() !== charRoleFilter.toLowerCase()) {
          return false;
        }
      }

      if (charRarityFilter !== "all") {
        if (String(c.rarity ?? 5) !== charRarityFilter) return false;
      }

      if (charStatusFilter === "active" && c.is_active === false) return false;
      if (charStatusFilter === "inactive" && c.is_active !== false) return false;

      return true;
    });

    filtered.sort((a, b) => {
      if (charSortBy === "name_asc") return a.name.localeCompare(b.name, "vi");
      if (charSortBy === "name_desc") return b.name.localeCompare(a.name, "vi");
      if (charSortBy === "rarity_desc") {
        return (b.rarity ?? 5) - (a.rarity ?? 5) || a.name.localeCompare(b.name, "vi");
      }
      if (charSortBy === "rarity_asc") {
        return (a.rarity ?? 5) - (b.rarity ?? 5) || a.name.localeCompare(b.name, "vi");
      }
      if (charSortBy === "element") {
        return (
          normalizeAdminElement(a.element).localeCompare(normalizeAdminElement(b.element)) ||
          a.name.localeCompare(b.name, "vi")
        );
      }
      if (charSortBy === "role") {
        return (
          (a.role || "Warrior").localeCompare(b.role || "Warrior") ||
          a.name.localeCompare(b.name, "vi")
        );
      }
      return 0;
    });

    return filtered;
  }, [
    characterList,
    charMasterSearch,
    charElementFilter,
    charRoleFilter,
    charRarityFilter,
    charStatusFilter,
    charSortBy,
  ]);

  const hasCharFilterCriteria = Boolean(
    charMasterSearch.trim() ||
      charElementFilter !== "all" ||
      charRoleFilter !== "all" ||
      charRarityFilter !== "all" ||
      charStatusFilter !== "all"
  );
  const hasCharResettableState = hasCharFilterCriteria || charSortBy !== "name_asc";

  const isBondMissingImage = (bond: MasterBondRecord) => {
    const url = (bond.thumbnail_url || "").trim().toLowerCase();
    if (!url) return true;
    if (
      url.includes("placeholder") ||
      url.includes("default-bond") ||
      url.includes("no-image")
    ) {
      return true;
    }
    return false;
  };

  const bondClassFilterOptions = useMemo(() => {
    const merged = Array.from(
      new Set([...STANDARD_BOND_CLASSES, ...dynamicBondClasses])
    );
    return [
      { value: "all", label: "Class: Tất cả" },
      ...merged.map((c) => ({ value: c, label: c })),
    ];
  }, [dynamicBondClasses]);

  const filteredAndSortedBonds = useMemo(() => {
    const filtered = bondsList.filter((b) => {
      if (
        !matchesVietnameseSearch(b.name, bondSearch) &&
        !matchesVietnameseSearch(b.name_vi, bondSearch)
      ) {
        return false;
      }

      if (bondClassFilter !== "all") {
        if ((b.class || "Any").toLowerCase() !== bondClassFilter.toLowerCase()) {
          return false;
        }
      }

      if (bondStatusFilter === "active" && b.is_active === false) return false;
      if (bondStatusFilter === "inactive" && b.is_active !== false) return false;

      if (bondDataFilter !== "all") {
        const missingImg = isBondMissingImage(b);
        const missingVi = !b.name_vi || !b.name_vi.trim();
        if (bondDataFilter === "missing_image" && !missingImg) return false;
        if (bondDataFilter === "missing_vi" && !missingVi) return false;
        if (bondDataFilter === "complete" && (missingImg || missingVi)) return false;
      }

      return true;
    });

    filtered.sort((a, b) => {
      if (bondSortBy === "name_asc") return a.name.localeCompare(b.name, "vi");
      if (bondSortBy === "name_desc") return b.name.localeCompare(a.name, "vi");
      if (bondSortBy === "class") {
        return (
          (a.class || "Any").localeCompare(b.class || "Any") ||
          a.name.localeCompare(b.name, "vi")
        );
      }
      if (bondSortBy === "inactive_first") {
        return (
          Number(a.is_active !== false) - Number(b.is_active !== false) ||
          a.name.localeCompare(b.name, "vi")
        );
      }
      if (bondSortBy === "active_first") {
        return (
          Number(b.is_active !== false) - Number(a.is_active !== false) ||
          a.name.localeCompare(b.name, "vi")
        );
      }
      return 0;
    });

    return filtered;
  }, [
    bondsList,
    bondSearch,
    bondClassFilter,
    bondStatusFilter,
    bondDataFilter,
    bondSortBy,
  ]);

  const hasBondFilterCriteria = Boolean(
    bondSearch.trim() ||
      bondClassFilter !== "all" ||
      bondStatusFilter !== "all" ||
      bondDataFilter !== "all"
  );
  const hasBondResettableState = hasBondFilterCriteria || bondSortBy !== "name_asc";

  const fetchTags = async () => {
    if (!isSupabaseConfigured) return;
    try {
      const { data, error } = await supabase
        .from("master_tags")
        .select("*")
        .order("sort_order", { ascending: true });

      if (!error && data && data.length > 0) {
        setTagsList(
          data.map((t: any) => ({
            ...t,
            color_scheme: t.color_scheme || t.color || "#F59E0B",
          }))
        );
      } else {
        setTagsList([]);
      }
    } catch (err) {
      console.error("Lỗi khi tải tags:", err);
    }
  };

  useEffect(() => {
    fetchBonds();
    fetchGears();
    fetchTags();
  }, []);

  // Handlers CRUD Tướng
  const handleSaveCharMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeTextInput(charForm.name, 80);
    if (!cleanName) {
      showToast("Vui lòng nhập tên tướng!", "error");
      return;
    }

    // Kiểm tra trùng tên tướng (không phân biệt hoa/thường) trước khi gọi DB
    const duplicateChar = characterList.find(
      (c) =>
        c.name.trim().toLowerCase() === cleanName.toLowerCase() &&
        c.id !== editingCharId
    );
    if (duplicateChar) {
      const hiddenHint =
        duplicateChar.is_active === false
          ? " (hiện đang bị ẩn — hãy lọc Trạng thái: Đang ẩn để bật lại)"
          : "";
      showToast(
        `Tướng "${duplicateChar.name}" đã tồn tại trong danh sách${hiddenHint}.`,
        "error"
      );
      return;
    }

    setSubmittingMaster(true);
    try {
      const baseSlug =
        normalizeVietnamese(cleanName)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") || `hero-${Date.now()}`;

      let recordId = editingCharId || "";
      if (!editingCharId) {
        const existingIds = new Set(
          characterList.map((c) => c.id.toLowerCase())
        );
        let candidate = `char-${baseSlug}`;
        let suffix = 2;
        while (existingIds.has(candidate.toLowerCase())) {
          candidate = `char-${baseSlug}-${suffix}`;
          suffix += 1;
        }
        recordId = candidate;
      }

      const payload = {
        name: cleanName,
        element: normalizeAdminElement(charForm.element),
        role: charForm.role,
        rarity: [3, 4, 5].includes(Number(charForm.rarity)) ? Number(charForm.rarity) : 5,
        avatar_url: sanitizeSafeUrl(charForm.avatar_url) || undefined,
      };

      if (editingCharId) {
        const { error } = await supabase
          .from("master_characters")
          .update(payload)
          .eq("id", editingCharId);
        if (error) throw error;
        showToast(`Đã cập nhật tướng ${payload.name}`);
      } else {
        const { error } = await supabase
          .from("master_characters")
          .insert([{ id: recordId, ...payload, is_active: true }]);
        if (error) {
          const msgLower = String(error.message || "").toLowerCase();
          const isPkeyCollision =
            error.code === "23505" &&
            msgLower.includes("master_characters_pkey");
          if (isPkeyCollision) {
            const fallbackId = `char-${baseSlug}-${Date.now().toString(36).slice(-4)}`;
            const { error: retryErr } = await supabase
              .from("master_characters")
              .insert([{ id: fallbackId, ...payload, is_active: true }]);
            if (retryErr) throw retryErr;
          } else {
            throw error;
          }
        }
        showToast(`Đã thêm tướng mới: ${payload.name}`);
      }

      invalidateMetaBuildsCache();
      // Đã lưu thành công -> Xóa danh sách file chờ dọn dẹp
      setPendingUploads([]);
      setEditingCharId(null);
      setShowCharForm(false);
      setCharForm({
        name: "",
        element: "Flame",
        role: "Warrior",
        rarity: 5,
        avatar_url: "",
      });
      await onRefreshCharacters();
    } catch (err: any) {
      const msgLower = String(err?.message || "").toLowerCase();
      if (
        err?.code === "23505" ||
        msgLower.includes("master_characters_name_key") ||
        msgLower.includes("master_characters_pkey") ||
        msgLower.includes("duplicate key")
      ) {
        showToast("Tướng này đã tồn tại trong danh sách!", "error");
      } else {
        showToast(err?.message || "Lỗi lưu tướng", "error");
      }
    } finally {
      setSubmittingMaster(false);
    }
  };

  const handleCancelChar = async () => {
    await cleanupPendingUploads();
    setEditingCharId(null);
    setShowCharForm(false);
    setCharForm({
      name: "",
      element: "Flame",
      role: "Warrior",
      rarity: 5,
      avatar_url: "",
    });
  };

  const handleDeleteChar = (id: string, name: string) => {
    openConfirmModal({
      title: "Xác nhận xóa Tướng",
      message: (
        <span>
          Bạn có chắc chắn muốn xóa tướng{" "}
          <strong className="text-rose-600 dark:text-rose-400 font-bold">
            {name}
          </strong>{" "}
          khỏi cơ sở dữ liệu? Toàn bộ thiết lập Meta Build của tướng này sẽ bị xóa.
        </span>
      ),
      confirmText: "Xóa Tướng",
      isDanger: true,
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from("master_characters")
            .delete()
            .eq("id", id);
          if (error) throw error;
          showToast(`Đã xóa tướng ${name}`);
          if (editingCharId === id) handleCancelChar();
          await onRefreshCharacters();
        } catch (err: any) {
          showToast(err.message || "Lỗi xóa tướng", "error");
        }
      },
    });
  };

  const handleToggleCharacterActive = async (char: MasterCharacterItem) => {
    try {
      const currentActive = char.is_active !== false;
      const nextActive = !currentActive;

      const { data: updated, error } = await supabase
        .from("master_characters")
        .update({ is_active: nextActive })
        .eq("id", char.id)
        .select("id");

      if (error) throw error;

      if (!updated || updated.length === 0) {
        const { error: upsertErr } = await supabase
          .from("master_characters")
          .upsert([
            {
              id: char.id,
              name: char.name,
              element: normalizeAdminElement(char.element),
              role: char.role || "Warrior",
              avatar_url: char.avatar_url || null,
              is_active: nextActive,
            },
          ]);
        if (upsertErr) throw upsertErr;
      }

      showToast(
        `Đã ${nextActive ? "bật hiển thị" : "ẩn"} tướng "${char.name}"`
      );
      await onRefreshCharacters();
    } catch (err: any) {
      showToast(err.message || "Lỗi cập nhật trạng thái tướng", "error");
    }
  };

  const handleQuickUpdateCharRarity = async (
    char: MasterCharacterItem,
    nextRarity: 5 | 4 | 3
  ) => {
    const currentRarity = [3, 4, 5].includes(Number(char.rarity)) ? Number(char.rarity) : 5;
    if (currentRarity === nextRarity) return;
    try {
      const { data: updated, error } = await supabase
        .from("master_characters")
        .update({ rarity: nextRarity })
        .eq("id", char.id)
        .select("id");

      if (error) throw error;

      if (!updated || updated.length === 0) {
        const { error: upsertErr } = await supabase
          .from("master_characters")
          .upsert([
            {
              id: char.id,
              name: char.name,
              element: normalizeAdminElement(char.element),
              role: char.role || "Warrior",
              rarity: nextRarity,
              avatar_url: char.avatar_url || null,
              is_active: char.is_active !== false,
            },
          ]);
        if (upsertErr) throw upsertErr;
      }

      invalidateMetaBuildsCache();
      showToast(`Đã chuyển độ hiếm "${char.name}" thành ${nextRarity}★`);
      await onRefreshCharacters();
    } catch (err: any) {
      showToast(err.message || "Lỗi cập nhật độ hiếm tướng", "error");
    }
  };

  // Handlers CRUD Bond
  const handleSaveBond = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bondForm.name.trim()) {
      showToast("Vui lòng nhập tên Bond!", "error");
      return;
    }
    setSubmittingMaster(true);
    try {
      const slug = bondForm.name.trim().toLowerCase().replace(/\s+/g, "-");
      const recordId = editingBondId || `bond-${slug}`;
      const payload = {
        name: sanitizeTextInput(bondForm.name, 100),
        name_vi: sanitizeTextInput(bondForm.name_vi, 120) || null,
        class: bondForm.class,
        thumbnail_url: sanitizeSafeUrl(bondForm.thumbnail_url) || undefined,
      };

      if (editingBondId) {
        const { error } = await supabase
          .from("master_bonds")
          .update(payload)
          .eq("id", editingBondId);
        if (error) throw error;
        showToast(`Đã cập nhật Bond ${payload.name}`);
      } else {
        const { error } = await supabase
          .from("master_bonds")
          .insert([{ id: recordId, ...payload, is_active: true }]);
        if (error) throw error;
        showToast(`Đã thêm Bond mới: ${payload.name}`);
      }

      setPendingUploads([]);
      setEditingBondId(null);
      setShowBondForm(false);
      setBondForm({ name: "", name_vi: "", class: "Any", thumbnail_url: "" });
      fetchBonds();
    } catch (err: any) {
      showToast(err.message || "Lỗi lưu Bond", "error");
    } finally {
      setSubmittingMaster(false);
    }
  };

  const handleCancelBond = async () => {
    await cleanupPendingUploads();
    setEditingBondId(null);
    setShowBondForm(false);
    setBondForm({ name: "", name_vi: "", class: "Any", thumbnail_url: "" });
  };

  // Lưu nhanh bản dịch tiếng Việt cho 1 dòng Bond
  const handleQuickSaveBondVi = async (bondId: string, enName: string) => {
    const rawVal = quickTranslations[bondId];
    const viVal = (rawVal !== undefined ? rawVal : (bondsList.find((b) => b.id === bondId)?.name_vi || "")).trim();
    setSavingBondId(bondId);
    try {
      const { error } = await supabase
        .from("master_bonds")
        .update({ name_vi: viVal || null })
        .eq("id", bondId);
      if (error) throw error;
      showToast(`Đã lưu bản dịch cho "${enName}"`);
      setBondsList((prev) =>
        prev.map((b) => (b.id === bondId ? { ...b, name_vi: viVal || null } : b))
      );
    } catch (err: any) {
      showToast(err.message || "Lỗi lưu bản dịch tiếng Việt", "error");
    } finally {
      setSavingBondId(null);
    }
  };

  const handleToggleBondActive = async (bond: MasterBondRecord) => {
    try {
      const currentActive = bond.is_active !== false;
      const nextActive = !currentActive;

      const { data: updated, error } = await supabase
        .from("master_bonds")
        .update({ is_active: nextActive })
        .eq("id", bond.id)
        .select("id");

      if (error) throw error;

      if (!updated || updated.length === 0) {
        const { error: upsertErr } = await supabase
          .from("master_bonds")
          .upsert([
            {
              id: bond.id,
              name: bond.name,
              name_vi: bond.name_vi || null,
              class: bond.class || "Any",
              thumbnail_url: bond.thumbnail_url || null,
              is_active: nextActive,
            },
          ]);
        if (upsertErr) throw upsertErr;
      }

      setBondsList((prev) =>
        prev.map((b) =>
          b.id === bond.id ? { ...b, is_active: nextActive } : b
        )
      );
      showToast(
        `Đã ${nextActive ? "bật hiển thị" : "ẩn"} Bond "${bond.name}"`
      );
    } catch (err: any) {
      showToast(err.message || "Lỗi cập nhật trạng thái Bond", "error");
    }
  };

  const handleDeleteBond = (id: string, name: string) => {
    openConfirmModal({
      title: "Xác nhận xóa Bond",
      message: (
        <span>
          Bạn có chắc muốn xóa Bond{" "}
          <strong className="text-amber-600 dark:text-amber-400 font-bold">
            {name}
          </strong>{" "}
          không?
        </span>
      ),
      confirmText: "Xóa Bond",
      isDanger: true,
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from("master_bonds")
            .delete()
            .eq("id", id);
          if (error) throw error;
          showToast(`Đã xóa Bond ${name}`);
          if (editingBondId === id) handleCancelBond();
          fetchBonds();
        } catch (err: any) {
          showToast(err.message || "Lỗi xóa Bond", "error");
        }
      },
    });
  };

  // Handlers CRUD Gear
  const handleSaveGear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gearForm.name.trim()) {
      showToast("Vui lòng nhập tên Set Gear!", "error");
      return;
    }
    setSubmittingMaster(true);
    try {
      const slug = gearForm.name.trim().toLowerCase().replace(/\s+/g, "-");
      const recordId = editingGearId || `gear-${slug}`;
      const payload = {
        name: sanitizeTextInput(gearForm.name, 80),
        requires: Number(gearForm.requires),
        icon: sanitizeSafeUrl(gearForm.icon) || undefined,
        effect: sanitizeTextInput(gearForm.effect, 300) || undefined,
      };

      if (editingGearId) {
        const { error } = await supabase
          .from("master_gears")
          .update(payload)
          .eq("id", editingGearId);
        if (error) throw error;
        showToast(`Đã cập nhật Set Gear ${payload.name}`);
      } else {
        const { error } = await supabase
          .from("master_gears")
          .insert([{ id: recordId, ...payload }]);
        if (error) throw error;
        showToast(`Đã thêm Set Gear mới: ${payload.name}`);
      }

      setPendingUploads([]);
      setEditingGearId(null);
      setShowGearForm(false);
      setGearForm({ name: "", requires: 4, icon: "", effect: "" });
      fetchGears();
    } catch (err: any) {
      showToast(err.message || "Lỗi lưu Set Gear", "error");
    } finally {
      setSubmittingMaster(false);
    }
  };

  const handleCancelGear = async () => {
    await cleanupPendingUploads();
    setEditingGearId(null);
    setShowGearForm(false);
    setGearForm({ name: "", requires: 4, icon: "", effect: "" });
  };

  const handleDeleteGear = (id: string, name: string) => {
    openConfirmModal({
      title: "Xác nhận xóa Set Gear",
      message: (
        <span>
          Bạn có chắc muốn xóa Set Gear{" "}
          <strong className="text-cyan-600 dark:text-cyan-400 font-bold">
            {name}
          </strong>{" "}
          không?
        </span>
      ),
      confirmText: "Xóa Gear",
      isDanger: true,
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from("master_gears")
            .delete()
            .eq("id", id);
          if (error) throw error;
          showToast(`Đã xóa Set Gear ${name}`);
          if (editingGearId === id) handleCancelGear();
          fetchGears();
        } catch (err: any) {
          showToast(err.message || "Lỗi xóa Set Gear", "error");
        }
      },
    });
  };

  // Handlers CRUD Tag Chiến Thuật
  const handleSaveTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagForm.label.trim()) {
      showToast("Vui lòng nhập tên nhãn Tag!", "error");
      return;
    }
    setSubmittingMaster(true);
    try {
      const rawSlugSource = tagForm.id.trim() || tagForm.label.trim();
      const cleanSlug = normalizeVietnamese(rawSlugSource)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

      const payload = {
        label: sanitizeTextInput(tagForm.label, 60),
        color_scheme: sanitizeTextInput(tagForm.color_scheme, 30) || "#F59E0B",
        sort_order: Number(tagForm.sort_order) || 10,
        is_active: Boolean(tagForm.is_active),
      };

      const hasSlugCol =
        tagsList.length > 0
          ? Object.prototype.hasOwnProperty.call(tagsList[0], "slug")
          : null;

      if (editingTagId) {
        const updatePayload =
          hasSlugCol && cleanSlug ? { ...payload, slug: cleanSlug } : payload;
        const { error } = await supabase
          .from("master_tags")
          .update(updatePayload)
          .eq("id", editingTagId);
        if (error) throw error;
        showToast(`Đã cập nhật Tag chiến thuật "${payload.label}"`);
      } else {
        // Tuyệt đối KHÔNG truyền id dạng slug vào cột UUID — để Supabase tự sinh UUID mặc định
        const tryInsertWithSlug = hasSlugCol === true || (hasSlugCol === null && Boolean(cleanSlug));
        const insertPayload = tryInsertWithSlug
          ? { ...payload, slug: cleanSlug }
          : payload;

        const { error } = await supabase
          .from("master_tags")
          .insert([insertPayload]);

        if (error) {
          const isMissingSlugCol =
            tryInsertWithSlug &&
            (error.code === "PGRST204" ||
              (error.message && error.message.toLowerCase().includes("slug")));

          if (isMissingSlugCol) {
            const { error: retryErr } = await supabase
              .from("master_tags")
              .insert([payload]);
            if (retryErr) throw retryErr;
          } else {
            throw error;
          }
        }
        showToast(`Đã thêm Tag chiến thuật mới: "${payload.label}"`);
      }

      setEditingTagId(null);
      setShowTagForm(false);
      setTagForm({
        id: "",
        label: "",
        color_scheme: "#F59E0B",
        sort_order: 10,
        is_active: true,
      });
      fetchTags();
    } catch (err: any) {
      showToast(err.message || "Lỗi lưu Tag chiến thuật", "error");
    } finally {
      setSubmittingMaster(false);
    }
  };

  const handleToggleTagActive = async (tag: MasterTagRecord) => {
    try {
      const nextActive = !tag.is_active;
      const { error } = await supabase
        .from("master_tags")
        .update({ is_active: nextActive })
        .eq("id", tag.id);
      if (error) throw error;
      setTagsList((prev) =>
        prev.map((t) =>
          t.id === tag.id ? { ...t, is_active: nextActive } : t
        )
      );
      showToast(`Đã ${nextActive ? "bật" : "tắt"} Tag "${tag.label}"`);
    } catch (err: any) {
      showToast(err.message || "Lỗi cập nhật trạng thái Tag", "error");
    }
  };

  const handleDeleteTag = (id: string, label: string) => {
    openConfirmModal({
      title: "Xác nhận xóa Tag Chiến Thuật",
      message: (
        <span>
          Bạn có chắc muốn xóa Tag chiến thuật{" "}
          <strong className="text-emerald-600 dark:text-emerald-400 font-bold">
            {label}
          </strong>{" "}
          (<code>{id}</code>) không?
        </span>
      ),
      confirmText: "Xóa Tag",
      isDanger: true,
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from("master_tags")
            .delete()
            .eq("id", id);
          if (error) throw error;
          showToast(`Đã xóa Tag "${label}"`);
          if (editingTagId === id) {
            setEditingTagId(null);
            setTagForm({
              id: "",
              label: "",
              color_scheme: "#F59E0B",
              sort_order: 10,
              is_active: true,
            });
          }
          fetchTags();
        } catch (err: any) {
          showToast(err.message || "Lỗi xóa Tag", "error");
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Sub-tabs Selector */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4 text-xs font-bold overflow-x-auto scrollbar-none pb-0.5">
        <button
          type="button"
          onClick={() => setMasterSubTab("char")}
          className={`pb-2.5 transition-colors relative whitespace-nowrap ${
            masterSubTab === "char"
              ? "text-rose-500 border-b-2 border-rose-500 font-black"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          1. Tướng (Characters - {characterList.length})
        </button>
        <button
          type="button"
          onClick={() => setMasterSubTab("bond")}
          className={`pb-2.5 transition-colors relative whitespace-nowrap ${
            masterSubTab === "bond"
              ? "text-amber-500 border-b-2 border-amber-500 font-black"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          2. Bond (Bonds - {bondsList.length})
        </button>
        <button
          type="button"
          onClick={() => setMasterSubTab("gear")}
          className={`pb-2.5 transition-colors relative whitespace-nowrap ${
            masterSubTab === "gear"
              ? "text-cyan-500 border-b-2 border-cyan-500 font-black"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          3. Set Gear (Gears - {gearsList.length})
        </button>
        <button
          type="button"
          onClick={() => setMasterSubTab("tag")}
          className={`pb-2.5 transition-colors relative whitespace-nowrap ${
            masterSubTab === "tag"
              ? "text-emerald-500 border-b-2 border-emerald-500 font-black"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          4. Tag Chiến Thuật (Tags - {tagsList.length})
        </button>
      </div>

      {/* Sub-tab 1: Tướng (Characters) */}
      {masterSubTab === "char" && (
        <div className="space-y-4">
          {!showCharForm && !editingCharId ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingCharId(null);
                  setCharForm({
                    name: "",
                    element: "Flame",
                    role: "Warrior",
                    rarity: 5,
                    avatar_url: "",
                  });
                  setShowCharForm(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm Tướng mới</span>
              </button>
            </div>
          ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm max-w-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                {editingCharId ? (
                  <Edit3 className="h-4 w-4 text-cyan-500" />
                ) : (
                  <Plus className="h-4 w-4 text-rose-500" />
                )}
                {editingCharId
                  ? `Cập Nhật Tướng: ${charForm.name}`
                  : "Thêm Tướng Mới Vào Database"}
              </h3>
              <button
                type="button"
                onClick={handleCancelChar}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1"
              >
                <X className="h-3.5 w-3.5" />
                <span>{editingCharId ? "Hủy sửa" : "Đóng"}</span>
              </button>
            </div>

            <form onSubmit={handleSaveCharMaster} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tên Tướng <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="VD: Veritte, Chloe, Aoi..."
                  value={charForm.name}
                  onChange={(e) =>
                    setCharForm({ ...charForm, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Nguyên Tố (Element)
                  </label>
                  <CustomSelect
                    value={charForm.element}
                    onChange={(val) =>
                      setCharForm({ ...charForm, element: val })
                    }
                    ariaLabel="Chọn nguyên tố tướng"
                    className="w-full"
                    buttonClassName="!rounded-xl !py-2 !bg-slate-50 dark:!bg-slate-950 !border-slate-300 dark:!border-slate-700"
                    options={[
                      { value: "Flame", label: "Hỏa (Flame)" },
                      { value: "Water", label: "Thủy (Water)" },
                      { value: "Nature", label: "Phong / Tự Nhiên (Nature)" },
                      { value: "Light", label: "Quang (Light)" },
                      { value: "Dark", label: "Ám (Dark)" },
                    ]}
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Vai Trò (Role / Class)
                  </label>
                  <CustomSelect
                    value={charForm.role}
                    onChange={(val) => setCharForm({ ...charForm, role: val })}
                    ariaLabel="Chọn vai trò tướng"
                    className="w-full"
                    buttonClassName="!rounded-xl !py-2 !bg-slate-50 dark:!bg-slate-950 !border-slate-300 dark:!border-slate-700"
                    options={dynamicRoles.map((r) => ({ value: r, label: r }))}
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Độ hiếm / Số sao (Rarity)
                  </label>
                  <CustomSelect
                    value={String(charForm.rarity)}
                    onChange={(val) =>
                      setCharForm({
                        ...charForm,
                        rarity: Number(val) || 5,
                      })
                    }
                    ariaLabel="Chọn độ hiếm tướng"
                    className="w-full"
                    buttonClassName="!rounded-xl !py-2 !bg-slate-50 dark:!bg-slate-950 !border-slate-300 dark:!border-slate-700 !font-bold"
                    options={[
                      { value: "5", label: "5★ (SSR / Legend)" },
                      { value: "4", label: "4★ (SR / Elite)" },
                      { value: "3", label: "3★ (R / Normal)" },
                    ]}
                  />
                </div>
              </div>

              {/* URL Avatar + Upload */}
              <div
                onPaste={(e) =>
                  handlePasteImage(e, "characters", charForm.name, (url) =>
                    setCharForm((prev) => ({ ...prev, avatar_url: url }))
                  )
                }
              >
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  URL Avatar Tướng & Upload File
                </label>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="VD: /icons/characters/chloe.png hoặc URL ảnh"
                    value={charForm.avatar_url}
                    onChange={(e) =>
                      setCharForm({ ...charForm, avatar_url: e.target.value })
                    }
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  <input
                    type="file"
                    ref={charFileInputRef}
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleUploadFile(
                          file,
                          "characters",
                          (url) =>
                            setCharForm((prev) => ({ ...prev, avatar_url: url })),
                          { preferredName: charForm.name }
                        );
                      }
                    }}
                  />
                  {isExternalImageUrl(charForm.avatar_url) && (
                    <button
                      type="button"
                      onClick={() =>
                        handleRehostExternalImage(
                          charForm.avatar_url,
                          "characters",
                          charForm.name,
                          (url) =>
                            setCharForm((prev) => ({ ...prev, avatar_url: url }))
                        )
                      }
                      disabled={
                        uploadingAsset === "characters" ||
                        rehostingAsset === "characters"
                      }
                      className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/40 font-semibold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
                      title="Tải ảnh ngoài và lưu về kho Supabase Storage"
                    >
                      {rehostingAsset === "characters" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CloudDownload className="h-3.5 w-3.5" />
                      )}
                      <span>Lưu về kho</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => charFileInputRef.current?.click()}
                    disabled={
                      uploadingAsset === "characters" ||
                      rehostingAsset === "characters"
                    }
                    className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 font-semibold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
                  >
                    {uploadingAsset === "characters" ? (
                      <Loader2 className="h-4 w-4 animate-spin text-rose-500" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    <span>Tải ảnh lên</span>
                  </button>
                </div>
                <p className="mt-1 text-[10.5px] text-slate-500 dark:text-slate-400">
                  Mẹo: Chuột phải ảnh trên web chọn &apos;Sao chép hình ảnh&apos; rồi nhấn Ctrl+V vào ô này để tự lưu về kho.
                </p>

                {/* Image Preview with click to zoom */}
                {charForm.avatar_url && (
                  <div
                    onClick={() =>
                      openImagePreview(
                        charForm.avatar_url,
                        charForm.name || "Avatar Tướng"
                      )
                    }
                    className="mt-2 flex items-center gap-2 p-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 w-fit cursor-pointer hover:border-cyan-500 transition-colors group"
                    title="Bấm để phóng to ảnh"
                  >
                    <img
                      src={charForm.avatar_url}
                      alt="Avatar Preview"
                      className="h-8 w-8 rounded-lg object-cover"
                    />
                    <span className="text-[11px] text-slate-500 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 flex items-center gap-1 font-medium">
                      <Eye className="h-3 w-3" />
                      Phóng to xem ảnh
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                {editingCharId && (
                  <button
                    type="button"
                    onClick={handleCancelChar}
                    className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                  >
                    Hủy
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submittingMaster}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
                >
                  {submittingMaster ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : editingCharId ? (
                    <Save className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  <span>
                    {editingCharId ? "Lưu Thay Đổi Tướng" : "Thêm Tướng"}
                  </span>
                </button>
              </div>
            </form>
          </div>
          )}

          {/* Danh sách Tướng hiện có */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Danh Sách Tướng Đã Lưu ({characterList.length})
                </h3>
                {hasCharFilterCriteria && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[11px] font-bold">
                    Hiển thị {filteredAndSortedChars.length} / {characterList.length} tướng
                  </span>
                )}
              </div>

              {hasCharResettableState && (
                <button
                  type="button"
                  onClick={() => {
                    setCharMasterSearch("");
                    setCharElementFilter("all");
                    setCharRoleFilter("all");
                    setCharRarityFilter("all");
                    setCharStatusFilter("all");
                    setCharSortBy("name_asc");
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 self-start sm:self-auto transition-colors"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Đặt lại</span>
                </button>
              )}
            </div>

            {/* Thanh Tìm kiếm + Bộ lọc + Sắp xếp Tướng */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              <div className="relative col-span-2 sm:col-span-3 lg:col-span-2">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Tìm tướng theo tên (không dấu)..."
                  value={charMasterSearch}
                  onChange={(e) => setCharMasterSearch(e.target.value)}
                  className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <CustomSelect
                value={charElementFilter}
                onChange={setCharElementFilter}
                ariaLabel="Lọc theo hệ"
                size="sm"
                className="w-full"
                options={[
                  { value: "all", label: "Hệ: Tất cả" },
                  { value: "Flame", label: "Flame" },
                  { value: "Water", label: "Water" },
                  { value: "Nature", label: "Nature" },
                  { value: "Light", label: "Light" },
                  { value: "Dark", label: "Dark" },
                ]}
              />

              <CustomSelect
                value={charRoleFilter}
                onChange={setCharRoleFilter}
                ariaLabel="Lọc theo Class"
                size="sm"
                className="w-full"
                options={charRoleFilterOptions}
              />

              <CustomSelect
                value={charRarityFilter}
                onChange={setCharRarityFilter}
                ariaLabel="Lọc theo số sao"
                size="sm"
                className="w-full"
                options={[
                  { value: "all", label: "Sao: Tất cả" },
                  { value: "5", label: "5★" },
                  { value: "4", label: "4★" },
                  { value: "3", label: "3★" },
                ]}
              />

              <CustomSelect
                value={charStatusFilter}
                onChange={setCharStatusFilter}
                ariaLabel="Lọc theo trạng thái"
                size="sm"
                className="w-full"
                options={[
                  { value: "all", label: "Trạng thái: Tất cả" },
                  { value: "active", label: "Đang bật" },
                  { value: "inactive", label: "Đang ẩn" },
                ]}
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
              <span className="text-[11px] text-slate-400">
                Hiển thị {Math.min(charVisibleCount, filteredAndSortedChars.length)} /{" "}
                {filteredAndSortedChars.length} tướng
              </span>
              <CustomSelect
                value={charSortBy}
                onChange={(val) =>
                  setCharSortBy(
                    val as
                      | "name_asc"
                      | "name_desc"
                      | "rarity_desc"
                      | "rarity_asc"
                      | "element"
                      | "role"
                  )
                }
                icon={<ArrowUpDown className="h-3 w-3" />}
                ariaLabel="Sắp xếp tướng"
                size="sm"
                align="right"
                options={[
                  { value: "name_asc", label: "Tên A → Z" },
                  { value: "name_desc", label: "Tên Z → A" },
                  { value: "rarity_desc", label: "Sao cao → thấp" },
                  { value: "rarity_asc", label: "Sao thấp → cao" },
                  { value: "element", label: "Theo Hệ" },
                  { value: "role", label: "Theo Class" },
                ]}
              />
            </div>

            {filteredAndSortedChars.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400 italic">
                Không tìm thấy tướng nào khớp với bộ lọc hiện tại.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {filteredAndSortedChars
                    .slice(0, charVisibleCount)
                    .map((char) => {
                  const isCharActive = char.is_active !== false;
                  const charRarity = [3, 4, 5].includes(Number(char.rarity)) ? Number(char.rarity) : 5;
                  return (
                  <div
                    key={char.id}
                    className={`p-3 rounded-xl border transition-opacity flex flex-col gap-2 ${
                      isCharActive
                        ? "border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40"
                        : "border-slate-200/60 dark:border-slate-800/60 bg-slate-100/50 dark:bg-slate-900/40 opacity-60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {char.avatar_url ? (
                          <div
                            className="relative group shrink-0 cursor-pointer"
                            onClick={() =>
                              openImagePreview(char.avatar_url!, char.name)
                            }
                            title="Bấm để phóng to ảnh"
                          >
                            <img
                              src={char.avatar_url}
                              alt={char.name}
                              loading="lazy"
                              className="h-8 w-8 rounded-lg object-cover group-hover:ring-2 ring-cyan-500 transition-all"
                            />
                            <div className="absolute inset-0 bg-black/40 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <Eye className="h-3 w-3 text-white" />
                            </div>
                          </div>
                        ) : (
                          <div className="h-8 w-8 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-500 font-bold text-xs flex items-center justify-center shrink-0">
                            {char.name.slice(0, 2)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {char.name}
                            </span>
                            <span
                              className={`px-1.5 py-0.2 rounded text-[9.5px] font-extrabold border shrink-0 ${
                                charRarity === 5
                                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                                  : charRarity === 4
                                  ? "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30"
                                  : "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30"
                              }`}
                            >
                              {charRarity}★
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 block capitalize">
                            {char.role || "Warrior"} • {normalizeAdminElement(char.element)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleCharacterActive(char)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                            isCharActive
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
                              : "bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700 hover:bg-slate-300 dark:hover:bg-slate-700"
                          }`}
                          title={isCharActive ? "Bấm để ẩn" : "Bấm để bật"}
                        >
                          {isCharActive ? "Đang bật" : "Đang ẩn"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCharId(char.id);
                            setShowCharForm(true);
                            setCharForm({
                              name: char.name,
                              element: normalizeAdminElement(char.element),
                              role: char.role || "Warrior",
                              rarity: charRarity,
                              avatar_url: char.avatar_url || "",
                            });
                            window.scrollTo({ top: 120, behavior: "smooth" });
                          }}
                          className="p-1.5 rounded-lg text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/15"
                          title="Sửa tướng"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteChar(char.id, char.name)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15"
                          title="Xóa tướng"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Chuyển nhanh Độ hiếm (5★ / 4★ / 3★) */}
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60">
                      <span className="text-[10px] font-semibold text-slate-400">
                        Đổi nhanh sao:
                      </span>
                      <div className="flex items-center gap-1">
                        {([5, 4, 3] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => handleQuickUpdateCharRarity(char, r)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border transition-colors ${
                              charRarity === r
                                ? r === 5
                                  ? "bg-amber-500 text-slate-950 border-amber-400"
                                  : r === 4
                                  ? "bg-purple-500 text-white border-purple-400"
                                  : "bg-sky-500 text-white border-sky-400"
                                : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400"
                            }`}
                          >
                            {r}★
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  );
                })}
                </div>

                {charVisibleCount < filteredAndSortedChars.length && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setCharVisibleCount((prev) => prev + 24)}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      Xem thêm ({filteredAndSortedChars.length - charVisibleCount} tướng còn lại)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Sub-tab 2: Bond (Bonds) */}
      {masterSubTab === "bond" && (
        <div className="space-y-4">
          {!showBondForm && !editingBondId && !isQuickTranslateMode ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingBondId(null);
                  setBondForm({ name: "", name_vi: "", class: "Any", thumbnail_url: "" });
                  setShowBondForm(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm Bond mới</span>
              </button>
              <button
                type="button"
                onClick={() => setIsQuickTranslateMode(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 hover:bg-amber-500/20"
              >
                <Languages className="h-3.5 w-3.5" />
                <span>Bảng Dịch Nhanh Tiếng Việt</span>
              </button>
            </div>
          ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                {editingBondId ? (
                  <Edit3 className="h-4 w-4 text-cyan-500" />
                ) : (
                  <Plus className="h-4 w-4 text-amber-500" />
                )}
                {isQuickTranslateMode
                  ? "Bảng Dịch Nhanh Tiếng Việt Cho 131 Bond"
                  : editingBondId
                  ? `Cập Nhật Bond: ${bondForm.name}`
                  : "Thêm Bond Mới Vào Database"}
              </h3>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setIsQuickTranslateMode(!isQuickTranslateMode)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 hover:bg-amber-500/20"
                >
                  <Languages className="h-3.5 w-3.5" />
                  <span>{isQuickTranslateMode ? "Quay lại Form Quản Lý" : "Bảng Dịch Nhanh Tiếng Việt"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isQuickTranslateMode) setIsQuickTranslateMode(false);
                    handleCancelBond();
                  }}
                  className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>{editingBondId ? "Hủy sửa" : "Đóng"}</span>
                </button>
              </div>
            </div>

            {isQuickTranslateMode ? (
              /* ================= BẢNG DỊCH NHANH TIẾNG VIỆT ================= */
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Languages className="h-4 w-4 text-amber-500" />
                      Công Cụ Dịch Nhanh Tên Tiếng Việt Cho 131 Bond
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Tiến độ:{" "}
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {bondsList.filter((b) => b.name_vi && b.name_vi.trim()).length}
                      </span>{" "}
                      / {bondsList.length} Bond đã có tên tiếng Việt
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTranslateFilter("all")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        translateFilter === "all"
                          ? "bg-amber-500 text-white shadow-xs"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                      }`}
                    >
                      Tất cả ({bondsList.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTranslateFilter("untranslated")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        translateFilter === "untranslated"
                          ? "bg-rose-500 text-white shadow-xs"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                      }`}
                    >
                      Chưa dịch ({bondsList.filter((b) => !b.name_vi || !b.name_vi.trim()).length})
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Tìm nhanh theo tên tiếng Anh hoặc tên tiếng Việt..."
                    value={bondSearch}
                    onChange={(e) => setBondSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div className="space-y-2">
                  {bondsList
                    .filter((b) => {
                      const matchFilter =
                        translateFilter === "all" || !b.name_vi || !b.name_vi.trim();
                      const matchSearch =
                        matchesVietnameseSearch(b.name, bondSearch) ||
                        matchesVietnameseSearch(b.name_vi, bondSearch);
                      return matchFilter && matchSearch;
                    })
                    .map((bond) => {
                      const currentVi =
                        quickTranslations[bond.id] !== undefined
                          ? quickTranslations[bond.id]
                          : bond.name_vi || "";
                      const isSaving = savingBondId === bond.id;

                      return (
                        <div
                          key={bond.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 hover:border-amber-400/50 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0 sm:w-1/3 shrink-0">
                            {hideNsfwBonds ? (
                              <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex flex-col items-center justify-center shrink-0" title="Đã ẩn ảnh Bond (SFW)">
                                <Shield className="h-3.5 w-3.5" />
                              </div>
                            ) : bond.thumbnail_url ? (
                              <img
                                src={bond.thumbnail_url}
                                alt={bond.name}
                                loading="lazy"
                                className="h-8 w-8 rounded-lg object-cover shrink-0 cursor-pointer"
                                onClick={() => openImagePreview(bond.thumbnail_url!, bond.name)}
                              />
                            ) : (
                              <div className="h-8 w-8 rounded-lg bg-amber-950 text-amber-300 font-bold text-xs flex items-center justify-center shrink-0">
                                {bond.name.slice(0, 2)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <span className="font-bold text-xs text-slate-900 dark:text-white block truncate">
                                {bond.name}
                              </span>
                              <span className="text-[10px] text-slate-400 block">
                                Class: {bond.class || "All"}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-1">
                            <input
                              type="text"
                              placeholder="Nhập tên tiếng Việt (VD: Giấc Mộng Ngọt Ngào)..."
                              value={currentVi}
                              onChange={(e) =>
                                setQuickTranslations({
                                  ...quickTranslations,
                                  [bond.id]: e.target.value,
                                })
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleQuickSaveBondVi(bond.id, bond.name);
                                }
                              }}
                              className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />
                            <button
                              type="button"
                              onClick={() => handleQuickSaveBondVi(bond.id, bond.name)}
                              disabled={isSaving}
                              className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all bg-emerald-500 hover:bg-emerald-600 text-white shrink-0 flex items-center gap-1 shadow-xs disabled:opacity-50"
                              title="Lưu bản dịch (hoặc bấm Enter)"
                            >
                              {isSaving ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              <span>Lưu</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ) : (
              /* ================= FORM THÊM / SỬA BOND ================= */
              <form onSubmit={handleSaveBond} className="space-y-3.5 text-xs max-w-2xl">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Tên Bond (Tiếng Anh) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Sweet Dreams hoặc War Cry"
                    value={bondForm.name}
                    onChange={(e) =>
                      setBondForm({ ...bondForm, name: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Tên tiếng Việt (name_vi - không bắt buộc)
                  </label>
                  <input
                    type="text"
                    placeholder="VD: Giấc Mộng Ngọt Ngào (dùng để tìm kiếm nhanh)"
                    value={bondForm.name_vi}
                    onChange={(e) =>
                      setBondForm({ ...bondForm, name_vi: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Hệ / Class Tương Thích
                  </label>
                  <CustomSelect
                    value={bondForm.class}
                    onChange={(val) =>
                      setBondForm({ ...bondForm, class: val })
                    }
                    ariaLabel="Chọn class tương thích cho Bond"
                    className="w-full"
                    buttonClassName="!rounded-xl !py-2 !bg-slate-50 dark:!bg-slate-950 !border-slate-300 dark:!border-slate-700"
                    options={dynamicBondClasses.map((c) => ({
                      value: c,
                      label: c === "Any" ? "Any (Dùng chung toàn bộ class)" : c,
                    }))}
                  />
                </div>

                {/* URL Thumbnail + Upload */}
                <div
                  onPaste={(e) =>
                    handlePasteImage(e, "bonds", bondForm.name, (url) =>
                      setBondForm((prev) => ({ ...prev, thumbnail_url: url }))
                    )
                  }
                >
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    URL Thumbnail Bond & Upload File
                  </label>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="VD: /icons/bonds/sweet-dreams.png hoặc URL ảnh"
                      value={bondForm.thumbnail_url}
                      onChange={(e) =>
                        setBondForm({ ...bondForm, thumbnail_url: e.target.value })
                      }
                      className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <input
                      type="file"
                      ref={bondFileInputRef}
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleUploadFile(
                            file,
                            "bonds",
                            (url) =>
                              setBondForm((prev) => ({
                                ...prev,
                                thumbnail_url: url,
                              })),
                            { preferredName: bondForm.name }
                          );
                        }
                      }}
                    />
                    {isExternalImageUrl(bondForm.thumbnail_url) && (
                      <button
                        type="button"
                        onClick={() =>
                          handleRehostExternalImage(
                            bondForm.thumbnail_url,
                            "bonds",
                            bondForm.name,
                            (url) =>
                              setBondForm((prev) => ({
                                ...prev,
                                thumbnail_url: url,
                              }))
                          )
                        }
                        disabled={
                          uploadingAsset === "bonds" ||
                          rehostingAsset === "bonds"
                        }
                        className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/40 font-semibold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
                        title="Tải ảnh ngoài và lưu về kho Supabase Storage"
                      >
                        {rehostingAsset === "bonds" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CloudDownload className="h-3.5 w-3.5" />
                        )}
                        <span>Lưu về kho</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => bondFileInputRef.current?.click()}
                      disabled={
                        uploadingAsset === "bonds" ||
                        rehostingAsset === "bonds"
                      }
                      className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 font-semibold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
                    >
                      {uploadingAsset === "bonds" ? (
                        <Loader2 className="h-4 w-4 animate-spin text-amber-500" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>Tải ảnh lên</span>
                    </button>
                  </div>
                  <p className="mt-1 text-[10.5px] text-slate-500 dark:text-slate-400">
                    Mẹo: Chuột phải ảnh trên web chọn &apos;Sao chép hình ảnh&apos; rồi nhấn Ctrl+V vào ô này để tự lưu về kho.
                  </p>

                  {/* Bond Image Preview with zoom */}
                  {bondForm.thumbnail_url && (
                    hideNsfwBonds ? (
                      <div className="mt-2 flex items-center gap-2 p-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 w-fit">
                        <div className="h-8 w-8 rounded-lg bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-amber-600 dark:text-amber-400">
                          <Shield className="h-4 w-4" />
                        </div>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Đã ẩn ảnh Bond (Chế độ SFW) • {bondForm.class || "Any"}
                        </span>
                      </div>
                    ) : (
                      <div
                        onClick={() =>
                          openImagePreview(
                            bondForm.thumbnail_url,
                            bondForm.name || "Thumbnail Bond"
                          )
                        }
                        className="mt-2 flex items-center gap-2 p-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 w-fit cursor-pointer hover:border-amber-500 transition-colors group"
                        title="Bấm để phóng to ảnh"
                      >
                        <img
                          src={bondForm.thumbnail_url}
                          alt="Bond Preview"
                          className="h-8 w-8 rounded-lg object-cover"
                        />
                        <span className="text-[11px] text-slate-500 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1 font-medium">
                          <Eye className="h-3 w-3" />
                          Phóng to xem ảnh
                        </span>
                      </div>
                    )
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  {editingBondId && (
                    <button
                      type="button"
                      onClick={handleCancelBond}
                      className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                    >
                      Hủy
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={submittingMaster}
                    className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
                  >
                    {submittingMaster ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : editingBondId ? (
                      <Save className="h-4 w-4" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    <span>{editingBondId ? "Lưu Thay Đổi Bond" : "Thêm Bond"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
          )}

          {/* Danh sách Bond hiện có */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Danh Sách Bond Đã Lưu ({bondsList.length})
                </h3>
                {hasBondFilterCriteria && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-[11px] font-bold">
                    Hiển thị {filteredAndSortedBonds.length} / {bondsList.length} Bond
                  </span>
                )}
              </div>

              {hasBondResettableState && (
                <button
                  type="button"
                  onClick={() => {
                    setBondSearch("");
                    setBondClassFilter("all");
                    setBondStatusFilter("all");
                    setBondDataFilter("all");
                    setBondSortBy("name_asc");
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 self-start sm:self-auto transition-colors"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Đặt lại</span>
                </button>
              )}
            </div>

            {/* Thanh Tìm kiếm + Bộ lọc + Sắp xếp Bond */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              <div className="relative col-span-2 sm:col-span-3 lg:col-span-2">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Tìm Bond theo tên EN hoặc VI..."
                  value={bondSearch}
                  onChange={(e) => setBondSearch(e.target.value)}
                  className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <CustomSelect
                value={bondClassFilter}
                onChange={setBondClassFilter}
                ariaLabel="Lọc Bond theo Class"
                size="sm"
                className="w-full"
                options={bondClassFilterOptions}
              />

              <CustomSelect
                value={bondStatusFilter}
                onChange={setBondStatusFilter}
                ariaLabel="Lọc Bond theo trạng thái"
                size="sm"
                className="w-full"
                options={[
                  { value: "all", label: "Trạng thái: Tất cả" },
                  { value: "active", label: "Đang bật" },
                  { value: "inactive", label: "Đang ẩn" },
                ]}
              />

              <CustomSelect
                value={bondDataFilter}
                onChange={(val) =>
                  setBondDataFilter(
                    val as "all" | "missing_image" | "missing_vi" | "complete"
                  )
                }
                ariaLabel="Lọc Bond theo tình trạng dữ liệu"
                size="sm"
                className="col-span-2 sm:col-span-1 w-full"
                options={[
                  { value: "all", label: "Dữ liệu: Tất cả" },
                  { value: "missing_image", label: "Thiếu ảnh" },
                  { value: "missing_vi", label: "Thiếu tên tiếng Việt" },
                  { value: "complete", label: "Đầy đủ thông tin" },
                ]}
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
              <span className="text-[11px] text-slate-400">
                Hiển thị {Math.min(bondVisibleCount, filteredAndSortedBonds.length)} /{" "}
                {filteredAndSortedBonds.length} Bond
              </span>
              <CustomSelect
                value={bondSortBy}
                onChange={(val) =>
                  setBondSortBy(
                    val as
                      | "name_asc"
                      | "name_desc"
                      | "class"
                      | "inactive_first"
                      | "active_first"
                  )
                }
                icon={<ArrowUpDown className="h-3 w-3" />}
                ariaLabel="Sắp xếp Bond"
                size="sm"
                align="right"
                options={[
                  { value: "name_asc", label: "Tên A → Z" },
                  { value: "name_desc", label: "Tên Z → A" },
                  { value: "class", label: "Theo Class" },
                  { value: "inactive_first", label: "Đang ẩn lên đầu" },
                  { value: "active_first", label: "Đang bật lên đầu" },
                ]}
              />
            </div>

            {filteredAndSortedBonds.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400 italic">
                Không tìm thấy Bond nào khớp với bộ lọc hiện tại.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {filteredAndSortedBonds
                    .slice(0, bondVisibleCount)
                    .map((bond) => {
                  const isBondActive = bond.is_active !== false;
                  return (
                  <div
                    key={bond.id}
                    className={`p-3 rounded-xl border transition-opacity flex items-center justify-between gap-2 ${
                      isBondActive
                        ? "border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40"
                        : "border-slate-200/60 dark:border-slate-800/60 bg-slate-100/50 dark:bg-slate-900/40 opacity-60"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {hideNsfwBonds ? (
                        <div
                          className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0"
                          title={`SFW: Class ${bond.class || "Any"}`}
                        >
                          <Shield className="h-4 w-4" />
                        </div>
                      ) : bond.thumbnail_url ? (
                        <div
                          className="relative group shrink-0 cursor-pointer"
                          onClick={() =>
                            openImagePreview(bond.thumbnail_url!, bond.name)
                          }
                          title="Bấm để phóng to ảnh"
                        >
                          <img
                            src={bond.thumbnail_url}
                            alt={bond.name}
                            loading="lazy"
                            className="h-8 w-8 rounded-lg object-cover group-hover:ring-2 ring-amber-500 transition-all"
                          />
                          <div className="absolute inset-0 bg-black/40 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Eye className="h-3 w-3 text-white" />
                          </div>
                        </div>
                      ) : (
                        <div className="h-8 w-8 rounded-lg bg-amber-950 text-amber-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {bond.name.slice(0, 2)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="font-bold text-xs text-slate-900 dark:text-white block truncate">
                          {bond.name}
                        </span>
                        {bond.name_vi && (
                          <span className="text-[10px] text-amber-600 dark:text-amber-400 block truncate font-medium">
                            VI: {bond.name_vi}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400 block capitalize">
                          Class: {bond.class || "All"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleBondActive(bond)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                          isBondActive
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
                            : "bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700 hover:bg-slate-300 dark:hover:bg-slate-700"
                        }`}
                        title={isBondActive ? "Bấm để ẩn" : "Bấm để bật"}
                      >
                        {isBondActive ? "Đang bật" : "Đang ẩn"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsQuickTranslateMode(false);
                          setEditingBondId(bond.id);
                          setShowBondForm(true);
                          setBondForm({
                            name: bond.name,
                            name_vi: bond.name_vi || "",
                            class: bond.class || "Any",
                            thumbnail_url: bond.thumbnail_url || "",
                          });
                          window.scrollTo({ top: 120, behavior: "smooth" });
                        }}
                        className="p-1.5 rounded-lg text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/15"
                        title="Sửa Bond"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBond(bond.id, bond.name)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15"
                        title="Xóa Bond"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  );
                })}
                </div>

                {bondVisibleCount < filteredAndSortedBonds.length && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setBondVisibleCount((prev) => prev + 24)}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      Xem thêm ({filteredAndSortedBonds.length - bondVisibleCount} Bond còn lại)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Sub-tab 3: Set Gear (Gears) */}
      {masterSubTab === "gear" && (
        <div className="space-y-4">
          {!showGearForm && !editingGearId ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingGearId(null);
                  setGearForm({ name: "", requires: 4, icon: "", effect: "" });
                  setShowGearForm(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm Set Gear mới</span>
              </button>
            </div>
          ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm max-w-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                {editingGearId ? (
                  <Edit3 className="h-4 w-4 text-cyan-500" />
                ) : (
                  <Plus className="h-4 w-4 text-cyan-500" />
                )}
                {editingGearId
                  ? `Cập Nhật Set Gear: ${gearForm.name}`
                  : "Thêm Set Gear Mới Vào Database"}
              </h3>
              <button
                type="button"
                onClick={handleCancelGear}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1"
              >
                <X className="h-3.5 w-3.5" />
                <span>{editingGearId ? "Hủy sửa" : "Đóng"}</span>
              </button>
            </div>

            <form onSubmit={handleSaveGear} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tên Set Gear <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="VD: Speed hoặc Immunity"
                  value={gearForm.name}
                  onChange={(e) =>
                    setGearForm({ ...gearForm, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Số Món Kích Hoạt
                </label>
                <CustomSelect
                  value={String(gearForm.requires)}
                  onChange={(val) =>
                    setGearForm({
                      ...gearForm,
                      requires: Number(val) || 4,
                    })
                  }
                  ariaLabel="Chọn số món kích hoạt Gear"
                  className="w-full"
                  buttonClassName="!rounded-xl !py-2 !bg-slate-50 dark:!bg-slate-950 !border-slate-300 dark:!border-slate-700"
                  options={[
                    { value: "2", label: "2 Món" },
                    { value: "4", label: "4 Món" },
                  ]}
                />
              </div>

              {/* URL Icon + Upload */}
              <div
                onPaste={(e) =>
                  handlePasteImage(e, "gears", gearForm.name, (url) =>
                    setGearForm((prev) => ({ ...prev, icon: url }))
                  )
                }
              >
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  URL Icon Set Gear & Upload File
                </label>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="VD: /icons/gear/speed.png hoặc URL ảnh"
                    value={gearForm.icon}
                    onChange={(e) =>
                      setGearForm({ ...gearForm, icon: e.target.value })
                    }
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                  <input
                    type="file"
                    ref={gearFileInputRef}
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleUploadFile(
                          file,
                          "gears",
                          (url) =>
                            setGearForm((prev) => ({ ...prev, icon: url })),
                          { preferredName: gearForm.name }
                        );
                      }
                    }}
                  />
                  {isExternalImageUrl(gearForm.icon) && (
                    <button
                      type="button"
                      onClick={() =>
                        handleRehostExternalImage(
                          gearForm.icon,
                          "gears",
                          gearForm.name,
                          (url) =>
                            setGearForm((prev) => ({ ...prev, icon: url }))
                        )
                      }
                      disabled={
                        uploadingAsset === "gears" ||
                        rehostingAsset === "gears"
                      }
                      className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/40 font-semibold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
                      title="Tải ảnh ngoài và lưu về kho Supabase Storage"
                    >
                      {rehostingAsset === "gears" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CloudDownload className="h-3.5 w-3.5" />
                      )}
                      <span>Lưu về kho</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => gearFileInputRef.current?.click()}
                    disabled={
                      uploadingAsset === "gears" ||
                      rehostingAsset === "gears"
                    }
                    className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 font-semibold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
                  >
                    {uploadingAsset === "gears" ? (
                      <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    <span>Tải ảnh lên</span>
                  </button>
                </div>
                <p className="mt-1 text-[10.5px] text-slate-500 dark:text-slate-400">
                  Mẹo: Chuột phải ảnh trên web chọn &apos;Sao chép hình ảnh&apos; rồi nhấn Ctrl+V vào ô này để tự lưu về kho.
                </p>

                {/* Gear Icon Preview with zoom */}
                {gearForm.icon && (
                  <div
                    onClick={() =>
                      openImagePreview(gearForm.icon, gearForm.name || "Icon Gear")
                    }
                    className="mt-2 flex items-center gap-2 p-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 w-fit cursor-pointer hover:border-cyan-500 transition-colors group"
                    title="Bấm để phóng to ảnh"
                  >
                    <img
                      src={gearForm.icon}
                      alt="Gear Preview"
                      className="h-8 w-8 object-contain"
                    />
                    <span className="text-[11px] text-slate-500 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 flex items-center gap-1 font-medium">
                      <Eye className="h-3 w-3" />
                      Phóng to xem ảnh
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Mô Tả Hiệu Ứng Bộ
                </label>
                <textarea
                  rows={2}
                  placeholder="VD: Tăng Tốc độ thêm 25%"
                  value={gearForm.effect}
                  onChange={(e) =>
                    setGearForm({ ...gearForm, effect: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                {editingGearId && (
                  <button
                    type="button"
                    onClick={handleCancelGear}
                    className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                  >
                    Hủy
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submittingMaster}
                  className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
                >
                  {submittingMaster ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : editingGearId ? (
                    <Save className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  <span>{editingGearId ? "Lưu Thay Đổi Gear" : "Thêm Gear"}</span>
                </button>
              </div>
            </form>
          </div>
          )}

          {/* Danh sách Gear hiện có */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Danh Sách Set Gear Đã Lưu ({gearsList.length})
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Tìm gear theo tên..."
                  value={gearSearch}
                  onChange={(e) => setGearSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {gearsList
                .filter((g) => {
                  if (!gearSearch.trim()) return true;
                  return (
                    matchesVietnameseSearch(g.name, gearSearch) ||
                    matchesVietnameseSearch(g.effect, gearSearch)
                  );
                })
                .map((gear) => (
                  <div
                    key={gear.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {gear.icon ? (
                        <div
                          className="relative group shrink-0 cursor-pointer"
                          onClick={() =>
                            openImagePreview(gear.icon!, gear.name)
                          }
                          title="Bấm để phóng to ảnh"
                        >
                          <img
                            src={gear.icon}
                            alt={gear.name}
                            loading="lazy"
                            className="h-8 w-8 object-contain shrink-0 group-hover:scale-110 transition-transform"
                          />
                        </div>
                      ) : (
                        <div className="h-8 w-8 rounded-lg bg-cyan-950 text-cyan-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {gear.requires}M
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="font-bold text-xs text-slate-900 dark:text-white block truncate">
                          {gear.name} ({gear.requires} món)
                        </span>
                        <span className="text-[10px] text-slate-400 block truncate">
                          {gear.effect || "Hiệu ứng bộ"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGearId(gear.id);
                          setShowGearForm(true);
                          setGearForm({
                            name: gear.name,
                            requires: gear.requires,
                            icon: gear.icon || "",
                            effect: gear.effect || "",
                          });
                          window.scrollTo({ top: 120, behavior: "smooth" });
                        }}
                        className="p-1.5 rounded-lg text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/15"
                        title="Sửa Gear"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteGear(gear.id, gear.name)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15"
                        title="Xóa Gear"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Sub-tab 4: Tag Chiến Thuật (Tags) with Color Picker */}
      {masterSubTab === "tag" && (
        <div className="space-y-4">
          {!showTagForm && !editingTagId ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingTagId(null);
                  setTagForm({
                    id: "",
                    label: "",
                    color_scheme: "#F59E0B",
                    sort_order: 10,
                    is_active: true,
                  });
                  setShowTagForm(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm Tag mới</span>
              </button>
            </div>
          ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm max-w-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                {editingTagId ? (
                  <Edit3 className="h-4 w-4 text-emerald-500" />
                ) : (
                  <Plus className="h-4 w-4 text-emerald-500" />
                )}
                {editingTagId
                  ? `Cập Nhật Tag Chiến Thuật: ${tagForm.label}`
                  : "Thêm Tag Chiến Thuật Mới"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingTagId(null);
                  setShowTagForm(false);
                  setTagForm({
                    id: "",
                    label: "",
                    color_scheme: "#F59E0B",
                    sort_order: 10,
                    is_active: true,
                  });
                }}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1"
              >
                <X className="h-3.5 w-3.5" />
                <span>{editingTagId ? "Hủy sửa" : "Đóng"}</span>
              </button>
            </div>

            <form onSubmit={handleSaveTag} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tên Nhãn Tag <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="VD: Thiêu Đốt, Khống Chế, Dồn Sát Thương, Hồi Phục..."
                  value={tagForm.label}
                  onChange={(e) =>
                    setTagForm({ ...tagForm, label: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Slug URL (Tùy chọn){" "}
                  <span className="text-slate-400 font-normal">
                    (ID UUID tự sinh bởi hệ thống; để trống slug sẽ tự chuẩn hóa tiếng Việt)
                  </span>
                </label>
                <input
                  type="text"
                  placeholder="VD: khac-che, toc-do, hoi-phuc..."
                  value={tagForm.id}
                  onChange={(e) =>
                    setTagForm({ ...tagForm, id: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
              </div>

              {/* Bảng chọn màu tự do (Full Color Picker + Preset Palette) */}
              <div className="space-y-2">
                <label className="block font-semibold text-slate-600 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Palette className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Màu Sắc Tag (Bảng màu tự do & Gợi ý nhanh)</span>
                  </span>
                </label>

                {/* 12 Gợi ý màu nhanh */}
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                  {PRESET_TAG_COLORS.map((c) => {
                    const isSelected =
                      tagForm.color_scheme.toUpperCase() === c.hex.toUpperCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() =>
                          setTagForm((prev) => ({ ...prev, color_scheme: c.hex }))
                        }
                        className={`p-1.5 rounded-xl border flex items-center gap-1.5 transition-all text-left ${
                          isSelected
                            ? "border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-500/10 font-bold"
                            : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full shrink-0 shadow-xs"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span className="text-[10px] text-slate-700 dark:text-slate-300 truncate">
                          {c.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Color Input trực tiếp & Input Hex */}
                <div className="flex items-center gap-2 pt-1">
                  <div className="relative flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex-1">
                    <input
                      type="color"
                      value={
                        tagForm.color_scheme.startsWith("#") &&
                        tagForm.color_scheme.length === 7
                          ? tagForm.color_scheme
                          : "#F59E0B"
                      }
                      onChange={(e) =>
                        setTagForm((prev) => ({
                          ...prev,
                          color_scheme: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-7 rounded border-0 cursor-pointer bg-transparent"
                      title="Chọn màu tự do"
                    />
                    <input
                      type="text"
                      placeholder="Mã màu Hex (VD: #F43F5E hoặc rose)"
                      value={tagForm.color_scheme}
                      onChange={(e) =>
                        setTagForm((prev) => ({
                          ...prev,
                          color_scheme: e.target.value,
                        }))
                      }
                      className="w-full bg-transparent text-xs font-mono font-bold text-slate-800 dark:text-slate-200 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Thứ tự sắp xếp & Trạng thái hoạt động */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Thứ Tự Sắp Xếp (sort_order)
                  </label>
                  <input
                    type="number"
                    value={tagForm.sort_order}
                    onChange={(e) =>
                      setTagForm({
                        ...tagForm,
                        sort_order: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Số nhỏ hơn sẽ hiển thị trước
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Trạng Thái Kích Hoạt
                  </label>
                  <label className="flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer mt-0.5">
                    <input
                      type="checkbox"
                      checked={tagForm.is_active}
                      onChange={(e) =>
                        setTagForm({ ...tagForm, is_active: e.target.checked })
                      }
                      className="h-4 w-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700"
                    />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {tagForm.is_active
                        ? "Đang bật (Hiển thị)"
                        : "Tạm tắt (Ẩn)"}
                    </span>
                  </label>
                </div>
              </div>

              {/* Live Preview Badge */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                    Xem trước hiển thị Tag:
                  </span>
                  {(() => {
                    const previewStyles = getTagColorClasses(tagForm.color_scheme);
                    return (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          style={
                            tagForm.is_active
                              ? previewStyles.customActiveStyle
                              : previewStyles.customStyle
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border transition-all ${
                            tagForm.is_active
                              ? previewStyles.activeClass
                              : `${previewStyles.bgClass} ${previewStyles.textClass} ${previewStyles.borderClass} opacity-60 line-through`
                          }`}
                        >
                          <TagIcon className="h-3 w-3" />
                          {tagForm.label.trim() || "Tên Tag Chiến Thuật"}
                        </span>
                        <span
                          style={previewStyles.customStyle}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border ${previewStyles.bgClass} ${previewStyles.textClass} ${previewStyles.borderClass}`}
                        >
                          Thẻ viền thường
                        </span>
                      </div>
                    );
                  })()}
                </div>
                <span className="text-[10px] text-slate-400 font-mono">
                  Màu: {tagForm.color_scheme}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                {editingTagId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTagId(null);
                      setTagForm({
                        id: "",
                        label: "",
                        color_scheme: "#F59E0B",
                        sort_order: 10,
                        is_active: true,
                      });
                    }}
                    className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                  >
                    Hủy
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submittingMaster}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
                >
                  {submittingMaster ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : editingTagId ? (
                    <Save className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  <span>
                    {editingTagId ? "Lưu Thay Đổi Tag" : "Thêm Tag Mới"}
                  </span>
                </button>
              </div>
            </form>
          </div>
          )}

          {/* Danh sách Tag Chiến Thuật hiện tại */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <TagIcon className="h-4 w-4 text-emerald-500" />
                  Danh Sách Tag Chiến Thuật ({tagsList.length} tag)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tag bật sẽ hiển thị trên Bàn Chiến Thuật GVG và Bảng Xếp Hạng Meta để người dùng lọc
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Tìm tag theo tên hoặc id..."
                  value={tagSearch}
                  onChange={(e) => setTagSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {tagsList
                .filter((t) => {
                  if (!tagSearch.trim()) return true;
                  return (
                    matchesVietnameseSearch(t.label, tagSearch) ||
                    matchesVietnameseSearch(t.slug, tagSearch) ||
                    matchesVietnameseSearch(t.id, tagSearch)
                  );
                })
                .map((tag) => {
                  const scheme = tag.color_scheme || tag.color || "#F59E0B";
                  const colorClasses = getTagColorClasses(scheme);
                  return (
                    <div
                      key={tag.id}
                      className={`p-3 rounded-xl border transition-all flex flex-col gap-2.5 ${
                        tag.is_active
                          ? "border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40"
                          : "border-slate-200/50 dark:border-slate-800/50 bg-slate-100/40 dark:bg-slate-900/40 opacity-70"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          style={
                            tag.is_active
                              ? colorClasses.customActiveStyle
                              : colorClasses.customStyle
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border whitespace-nowrap ${
                            tag.is_active
                              ? colorClasses.activeClass
                              : `${colorClasses.bgClass} ${colorClasses.textClass} ${colorClasses.borderClass}`
                          }`}
                        >
                          <TagIcon className="h-3 w-3 shrink-0" />
                          <span>{tag.label}</span>
                        </span>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleTagActive(tag)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap transition-colors ${
                              tag.is_active
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
                                : "bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700 hover:bg-slate-300 dark:hover:bg-slate-700"
                            }`}
                            title={tag.is_active ? "Bấm để tắt" : "Bấm để bật"}
                          >
                            {tag.is_active ? "Đang bật" : "Đã tắt"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTagId(tag.id);
                              setShowTagForm(true);
                              setTagForm({
                                id: tag.slug || "",
                                label: tag.label,
                                color_scheme: scheme,
                                sort_order: tag.sort_order ?? 10,
                                is_active: tag.is_active ?? true,
                              });
                              window.scrollTo({ top: 120, behavior: "smooth" });
                            }}
                            className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15"
                            title="Sửa Tag"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTag(tag.id, tag.label)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15"
                            title="Xóa Tag"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-mono text-slate-500 dark:text-slate-400 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60">
                        <span className="whitespace-nowrap">
                          Thứ tự: <strong className="text-slate-700 dark:text-slate-300">{tag.sort_order ?? 10}</strong>
                        </span>
                        <span className="whitespace-nowrap">
                          Màu: <strong className="text-slate-700 dark:text-slate-300">{scheme}</strong>
                        </span>
                        {tag.slug ? (
                          <span className="whitespace-nowrap text-slate-400">
                            Slug: {tag.slug}
                          </span>
                        ) : (
                          <span className="whitespace-nowrap text-slate-400">
                            #{tag.id.slice(0, 8)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}
      <BackToTopButton />
    </div>
  );
}
