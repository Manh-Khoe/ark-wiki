import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const BUCKET_NAME = "game-assets";
const USER_AGENT =
  "Mozilla/5.0 (compatible; ArkReCodeHub-ImageMigrator/1.0; +https://github.com/Manh-Khoe/ark-wiki)";
const DELAY_MS = 250;
const RETRY_DELAY_MS = 1200;

const TARGET_TABLES = [
  { table: "master_characters", column: "avatar_url", folder: "characters" },
  { table: "master_bonds", column: "thumbnail_url", folder: "bonds" },
  { table: "master_gears", column: "icon", folder: "gears" },
];

const isDryRun = process.argv.includes("--dry-run");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, ".env.local"));
loadEnvFile(path.join(ROOT_DIR, ".env"));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";

if (!supabaseUrl) {
  console.error(
    "[LỖI] Thiếu NEXT_PUBLIC_SUPABASE_URL trong .env.local hoặc biến môi trường."
  );
  process.exit(1);
}

if (!serviceRoleKey) {
  console.error(`
[LỖI] Thiếu SUPABASE_SERVICE_ROLE_KEY.
Cách lấy key:
  1. Mở Supabase Dashboard → chọn dự án → Settings → API.
  2. Sao chép giá trị "service_role" (secret key — tuyệt đối KHÔNG commit lên Git).
  3. Thêm dòng sau vào file .env.local (hoặc truyền qua biến môi trường khi chạy):
     SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
`);
  process.exit(1);
}

let supabaseHost = "";
try {
  supabaseHost = new URL(supabaseUrl).hostname.toLowerCase();
} catch {
  console.error("[LỖI] NEXT_PUBLIC_SUPABASE_URL không phải URL hợp lệ.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isExternalUrl(rawUrl) {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.hostname.toLowerCase() !== supabaseHost;
  } catch {
    return false;
  }
}

function getExtFromMimeOrUrl(contentType, rawUrl) {
  const mime = (contentType || "").split(";")[0].trim().toLowerCase();
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg" || mime === "image/jpg") return "jpg";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  if (mime === "image/avif") return "avif";
  if (mime === "image/svg+xml") return "svg";

  try {
    const pathname = new URL(rawUrl).pathname.toLowerCase();
    const match = pathname.match(/\.(png|jpe?g|webp|gif|avif|svg)$/);
    if (match) return match[1] === "jpeg" ? "jpg" : match[1];
  } catch {}
  return "png";
}

function sanitizeIdForPath(id) {
  return (
    String(id || "item")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item"
  );
}

async function fetchImageWithRetry(url) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
        },
        redirect: "follow",
      });

      if (res.status === 429 || res.status >= 500) {
        if (attempt === 1) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        return { ok: false, reason: `HTTP ${res.status}` };
      }

      if (!res.ok) {
        return { ok: false, reason: `HTTP ${res.status}` };
      }

      const contentType = (res.headers.get("content-type") || "").trim();
      if (!contentType.toLowerCase().startsWith("image/")) {
        return {
          ok: false,
          reason: `Content-Type không phải ảnh (${contentType || "trống"})`,
        };
      }

      const arrayBuffer = await res.arrayBuffer();
      return {
        ok: true,
        buffer: Buffer.from(arrayBuffer),
        contentType: contentType.split(";")[0].trim(),
      };
    } catch (err) {
      if (attempt === 1) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      return { ok: false, reason: err?.message || "Lỗi mạng không xác định" };
    }
  }
  return { ok: false, reason: "Không thể tải ảnh sau 2 lần thử" };
}

async function main() {
  console.log("==================================================");
  console.log(
    isDryRun
      ? "CHẾ ĐỘ --dry-run (CHỈ QUÉT, KHÔNG UPLOAD & KHÔNG GHI DB)"
      : "CHẾ ĐỘ CHẠY THẬT (DI CHUYỂN ẢNH VỀ SUPABASE STORAGE)"
  );
  console.log(`Bucket đích: ${BUCKET_NAME}`);
  console.log(`Supabase Host: ${supabaseHost}`);
  console.log("==================================================\n");

  const summary = [];
  const failures = [];

  for (const target of TARGET_TABLES) {
    const { table, column, folder } = target;
    const { data: rows, error } = await supabase
      .from(table)
      .select(`id, name, ${column}`)
      .order("name", { ascending: true });

    if (error) {
      console.error(`[LỖI] Không thể đọc bảng ${table}:`, error.message);
      summary.push({
        table,
        column,
        total: 0,
        external: 0,
        migrated: 0,
        skipped: 0,
        failed: 1,
      });
      failures.push({
        table,
        id: "-",
        name: "-",
        url: "-",
        reason: `Lỗi đọc bảng: ${error.message}`,
      });
      continue;
    }

    const list = rows || [];
    const externalRows = list.filter((r) => isExternalUrl(r[column]));
    const skippedCount = list.length - externalRows.length;
    let migratedCount = 0;
    let failedCount = 0;

    console.log(
      `→ Bảng ${table} (${column} → ${folder}/): tổng ${list.length} bản ghi | ${externalRows.length} ảnh ngoài | ${skippedCount} bỏ qua`
    );

    if (isDryRun) {
      for (const row of externalRows.slice(0, 10)) {
        console.log(`   [DRY-RUN] ${row.name} (${row.id}): ${row[column]}`);
      }
      if (externalRows.length > 10) {
        console.log(
          `   ... và ${externalRows.length - 10} ảnh ngoài khác.`
        );
      }
      summary.push({
        table,
        column,
        total: list.length,
        external: externalRows.length,
        migrated: 0,
        skipped: skippedCount,
        failed: 0,
      });
      console.log("");
      continue;
    }

    for (let i = 0; i < externalRows.length; i++) {
      const row = externalRows[i];
      const sourceUrl = String(row[column]).trim();

      const download = await fetchImageWithRetry(sourceUrl);
      if (!download.ok) {
        failedCount++;
        failures.push({
          table,
          id: row.id,
          name: row.name,
          url: sourceUrl,
          reason: download.reason,
        });
        console.log(
          `   [LỖI] ${table} / ${row.name}: ${download.reason}`
        );
        await sleep(DELAY_MS);
        continue;
      }

      const ext = getExtFromMimeOrUrl(download.contentType, sourceUrl);
      const safeId = sanitizeIdForPath(row.id);
      const storagePath = `${folder}/${safeId}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storagePath, download.buffer, {
          contentType: download.contentType,
          cacheControl: "31536000",
          upsert: true,
        });

      if (uploadErr) {
        failedCount++;
        failures.push({
          table,
          id: row.id,
          name: row.name,
          url: sourceUrl,
          reason: `Lỗi upload Storage: ${uploadErr.message}`,
        });
        console.log(
          `   [LỖI] Upload ${storagePath}: ${uploadErr.message}`
        );
        await sleep(DELAY_MS);
        continue;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from(BUCKET_NAME).getPublicUrl(storagePath);

      const { error: updateErr } = await supabase
        .from(table)
        .update({ [column]: publicUrl })
        .eq("id", row.id);

      if (updateErr) {
        failedCount++;
        failures.push({
          table,
          id: row.id,
          name: row.name,
          url: sourceUrl,
          reason: `Đã upload nhưng lỗi update DB: ${updateErr.message}`,
        });
        console.log(
          `   [LỖI] Update DB ${table}/${row.id}: ${updateErr.message}`
        );
      } else {
        migratedCount++;
        console.log(
          `   [${i + 1}/${externalRows.length}] OK ${row.name} → ${storagePath}`
        );
      }

      await sleep(DELAY_MS);
    }

    summary.push({
      table,
      column,
      total: list.length,
      external: externalRows.length,
      migrated: migratedCount,
      skipped: skippedCount,
      failed: failedCount,
    });
    console.log("");
  }

  console.log("================ BÁO CÁO TỔNG KẾT ================");
  for (const s of summary) {
    console.log(
      `- ${s.table}.${s.column}: tổng ${s.total} | ảnh ngoài ${s.external} | thành công ${s.migrated} | bỏ qua ${s.skipped} | lỗi ${s.failed}`
    );
  }
  if (failures.length > 0) {
    console.log("\nDanh sách ảnh lỗi cần kiểm tra tay:");
    for (const f of failures) {
      console.log(`  • [${f.table}] ${f.name} (${f.id}) — ${f.reason} — ${f.url}`);
    }
  } else {
    console.log("\nKhông có lỗi nào.");
  }
}

main().catch((err) => {
  console.error("[LỖI NGHIÊM TRỌNG]", err);
  process.exit(1);
});
