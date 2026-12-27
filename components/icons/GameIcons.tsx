import React from "react";

export type GameIconProps = React.SVGProps<SVGSVGElement>;

/**
 * 1. CrossedSwordsIcon — Song đại kiếm ATK bản rộng dày lực (Khắc Chế PvP & Đội Hình Tấn Công)
 * Lưỡi rộng vát nhọn sắc, chắn tay & chuôi ngắn đậm, rãnh âm bản gọn ở giao điểm cực rõ ở 16px–20px.
 */
export function CrossedSwordsIcon({ className = "w-5 h-5", ...props }: GameIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Kiếm phụ phía sau (chéo trên-trái -> dưới-phải, ngắt rãnh âm bản quanh giao điểm) */}
      <g transform="translate(12 12) rotate(-45)">
        <path d="M0 -13.1L-2.7 -9.2V-3.9H2.7V-9.2L0 -13.1Z" />
        <path d="M-4.6 3.7H4.6V5.8H1.7V9.4L2.5 10.6L0 12.1L-2.5 10.6L-1.7 9.4V5.8H-4.6V3.7Z" />
      </g>
      {/* Kiếm chính phía trước (chéo trên-phải -> dưới-trái, bản dày liền khối) */}
      <g transform="translate(12 12) rotate(45)">
        <path d="M0 -13.1L-2.7 -9.2V3.7H-4.6V5.8H-1.7V9.4L-2.5 10.6L0 12.1L2.5 10.6L1.7 9.4V5.8H4.6V3.7H2.7V-9.2L0 -13.1Z" />
      </g>
    </svg>
  );
}

/**
 * 2. ShieldStarIcon — Khiên chiến binh viền đặc + rãnh tách mỏng + khoét sao 4 cánh giữa tâm
 */
export function ShieldStarIcon({ className = "w-5 h-5", ...props }: GameIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Viền ngoài đặc có rãnh tách âm bản quanh lõi khiên */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 1.6L3.2 4.8V11.2C3.2 16.6 6.9 20.9 12 22.6C17.1 20.9 20.8 16.6 20.8 11.2V4.8L12 1.6ZM12 3.7L18.9 6.2V11.1C18.9 15.5 15.9 18.9 12 20.5C8.1 18.9 5.1 15.5 5.1 11.1V6.2L12 3.7Z"
      />
      {/* Lõi khiên đặc khoét ngôi sao 4 cánh sắc nhọn ở tâm */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 4.9L6.4 7V11.1C6.4 14.8 8.8 17.8 12 19.2C15.2 17.8 17.6 14.8 17.6 11.1V7L12 4.9ZM12 7.3L13.1 10.6L16.3 11.7L13.1 12.8L12 16.1L10.9 12.8L7.7 11.7L10.9 10.6L12 7.3Z"
      />
    </svg>
  );
}

/**
 * 3. CombatRecordIcon — Kiếm dựng mũi hướng xuống bên trái + 3 thanh ngang xếp tầng bên phải (Meta Tier List)
 */
export function CombatRecordIcon({ className = "w-5 h-5", ...props }: GameIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Chuôi kiếm trên cùng */}
      <path d="M5.2 2.2H7.8V4.4H5.2V2.2Z" />
      {/* Chắn tay ngang sắc nét */}
      <path d="M2.6 5.1H10.4V7.3H2.6V5.1Z" />
      {/* Lưỡi đại kiếm vát nhọn xuống dưới */}
      <path d="M4.8 8.1H8.2V17.4L6.5 21.8L4.8 17.4V8.1Z" />
      {/* 3 thanh ngang dày xếp tầng bên phải */}
      <rect x="11.8" y="4.5" width="9.8" height="3.2" rx="1" />
      <rect x="11.8" y="10.2" width="9.8" height="3.2" rx="1" />
      <rect x="11.8" y="15.9" width="6.8" height="3.2" rx="1" />
    </svg>
  );
}

/**
 * 4. HuntBeastIcon — Ảnh gốc đầu thú Hunt từ Ark Re:Code phủ màu qua CSS Mask (tự đổi màu Dark/Light)
 */
export function HuntBeastIcon({
  className = "w-5 h-5",
  style,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block bg-current shrink-0 ${className}`}
      style={{
        maskImage: "url('/icons/hunt-beast.png')",
        WebkitMaskImage: "url('/icons/hunt-beast.png')",
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
        ...style,
      }}
      {...props}
    />
  );
}

/**
 * 5. SpeedChevronIcon — Đôi mũi tên kép hướng lên (^^) nét đặc bản dày (Tính Tốc GVG)
 */
export function SpeedChevronIcon({ className = "w-5 h-5", ...props }: GameIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Mũi tên tầng trên */}
      <path d="M12 3.1L3.3 11.4L5.8 13.9L12 7.9L18.2 13.9L20.7 11.4L12 3.1Z" />
      {/* Mũi tên tầng dưới */}
      <path d="M12 10.1L3.3 18.4L5.8 20.9L12 14.9L18.2 20.9L20.7 18.4L12 10.1Z" />
    </svg>
  );
}

/**
 * 6. RankingPodiumIcon — Bục vinh danh 3 bậc khối đặc + khoét sao 5 cánh ở bậc #1
 */
export function RankingPodiumIcon({ className = "w-5 h-5", ...props }: GameIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Bậc #2 bên trái (cao vừa) */}
      <rect x="2.2" y="10.2" width="5.6" height="8.4" rx="0.8" />
      {/* Bậc #3 bên phải (thấp nhất) */}
      <rect x="16.2" y="13.2" width="5.6" height="5.4" rx="0.8" />
      {/* Bậc #1 chính giữa (cao nhất, khoét sao 5 cánh âm bản) */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M9.4 4.2H14.6C15.04 4.2 15.4 4.56 15.4 5V18.6H8.6V5C8.6 4.56 8.96 4.2 9.4 4.2ZM12 7.1L12.78 9.25H15.05L13.22 10.58L13.92 12.72L12 11.4L10.08 12.72L10.78 10.58L8.95 9.25H11.22L12 7.1Z"
      />
      {/* Thanh đế ngang */}
      <rect x="1.5" y="19.8" width="21" height="2" rx="0.8" />
    </svg>
  );
}

/**
 * 7. HallOfFameIcon — Vương miện 3 đỉnh khối đặc sắc nét (BXH Header & 20 Cảnh Giới, đồng bộ Top 1)
 */
export function HallOfFameIcon({ className = "w-6 h-6", ...props }: GameIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* 3 đỉnh vương miện cân đối có chóp kim cương nhỏ + khoét chấm ngọc âm bản */}
      <circle cx="3.2" cy="7.2" r="1.45" />
      <path d="M12 2.9L13.55 4.8L12 6.7L10.45 4.8L12 2.9Z" />
      <circle cx="20.8" cy="7.2" r="1.45" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4 9.1L8.5 11.7L12 7.1L15.5 11.7L20 9.1L18.8 16.9H5.2L4 9.1ZM12 12.1L13.25 13.6L12 15.1L10.75 13.6L12 12.1ZM7.4 13.6C7.4 12.95 7.9 12.5 8.5 12.5C9.1 12.5 9.6 12.95 9.6 13.6C9.6 14.2 9.1 14.7 8.5 14.7C7.9 14.7 7.4 14.2 7.4 13.6ZM14.4 13.6C14.4 12.95 14.9 12.5 15.5 12.5C16.1 12.5 16.6 12.95 16.6 13.6C16.6 14.2 16.1 14.7 15.5 14.7C14.9 14.7 14.4 14.2 14.4 13.6Z"
      />
      {/* Thanh đế bo gọn dưới chân vương miện */}
      <rect x="5" y="18.1" width="14" height="2.6" rx="1.1" />
    </svg>
  );
}

/**
 * 8. GiftBoxIcon — Hộp quà khối đặc + nơ sắc gọn + rãnh tách nắp & ruy-băng dọc âm bản (Kho Code)
 */
export function GiftBoxIcon({ className = "w-5 h-5", ...props }: GameIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Nơ ruy-băng trái */}
      <path d="M11.1 6.6H7.2C5.7 6.6 4.7 5.4 5.1 4C5.5 2.7 7 2.2 8.2 2.9L11.1 4.9V6.6Z" />
      {/* Nơ ruy-băng phải */}
      <path d="M12.9 6.6H16.8C18.3 6.6 19.3 5.4 18.9 4C18.5 2.7 17 2.2 15.8 2.9L12.9 4.9V6.6Z" />
      {/* Nắp hộp trái & phải (cắt rãnh dọc âm bản ở giữa) */}
      <rect x="2.6" y="7.2" width="8.3" height="3.8" rx="0.8" />
      <rect x="13.1" y="7.2" width="8.3" height="3.8" rx="0.8" />
      {/* Thân hộp trái & phải (cắt rãnh ngang dưới nắp & rãnh ruy-băng dọc giữa) */}
      <path d="M4.1 12.2H10.9V21H5.1C4.55 21 4.1 20.55 4.1 20V12.2Z" />
      <path d="M13.1 12.2H19.9V20C19.9 20.55 19.45 21 18.9 21H13.1V12.2Z" />
    </svg>
  );
}

/**
 * 9. GuildCrestIcon — Tháp Pháo Đài Bang Hội (Fortress Tower) khối đặc sắc nét ở 16px (GVG 3v3)
 */
export function GuildCrestIcon({ className = "w-4 h-4", ...props }: GameIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Đỉnh tháp 3 răng cưa sắc nét + cổ pháo đài */}
      <path d="M4 3H8V5.8H10V3H14V5.8H16V3H20V8.2L18 9.8H6L4 8.2V3Z" />
      {/* Thân tháp vát nhẹ + cổng vòm âm bản ở giữa */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M6.2 11.2H17.8L19.1 20.8H4.9L6.2 11.2ZM9.4 20.8V16.6C9.4 15.1 10.55 13.9 12 13.9C13.45 13.9 14.6 15.1 14.6 16.6V20.8H9.4Z"
      />
    </svg>
  );
}

/**
 * 10. ArenaColosseumIcon — Mũ Giáp Đấu Sĩ (Gladiator Helm) đối xứng chính diện cực rõ ở 16px (Arena 4v4)
 */
export function ArenaColosseumIcon({ className = "w-4 h-4", ...props }: GameIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Mào mũ đấu sĩ trên đỉnh */}
      <path d="M9.6 2H14.4L15.1 4.8H8.9L9.6 2Z" />
      {/* Vòm giáp + giáp má + khoét khe mặt chữ T/Y sắc nét */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4.2 11.5C4.2 7.2 7.6 5.2 12 5.2C16.4 5.2 19.8 7.2 19.8 11.5V16.4L15.9 21.3L13.1 19.4V13.8H16.5L17.4 11.4L12 10.1L6.6 11.4L7.5 13.8H10.9V19.4L8.1 21.3L4.2 16.4V11.5Z"
      />
    </svg>
  );
}
