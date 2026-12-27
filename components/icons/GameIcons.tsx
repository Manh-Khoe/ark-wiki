import React from "react";

export type GameIconProps = React.SVGProps<SVGSVGElement>;

/**
 * 1. CrossedSwordsIcon — Song đại kiếm góc cạnh bản dày đặt chéo (Khắc Chế PvP & Đội Hình Tấn Công)
 * Có rãnh tách âm bản tại điểm giao nhau để rõ 2 lưỡi kiếm ở cỡ 16px–20px.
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
      {/* Thanh kiếm phụ phía sau (chéo trên-trái -> dưới-phải, ngắt rãnh sạch quanh giao điểm) */}
      <g transform="translate(12 12) rotate(-45)">
        {/* Nửa lưỡi trên */}
        <path d="M0 -13.2L-2.1 -9.5V-3.1H2.1V-9.5L0 -13.2Z" />
        {/* Chuôi + chắn tay + đốc kiếm phía dưới */}
        <path d="M-4.3 3.1H4.3V5.1H1.2V9.1L2.2 10.6L0 12.2L-2.2 10.6L-1.2 9.1V5.1H-4.3V3.1Z" />
      </g>
      {/* Thanh kiếm chính phía trước (chéo trên-phải -> dưới-trái, liền khối sắc nét) */}
      <g transform="translate(12 12) rotate(45)">
        <path d="M0 -13.2L-2.1 -9.5V3.1H-4.3V5.1H-1.2V9.1L-2.2 10.6L0 12.2L2.2 10.6L1.2 9.1V5.1H4.3V3.1H2.1V-9.5L0 -13.2Z" />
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
 * 4. HuntBeastIcon — Đầu mãnh thú / rồng săn mồi hướng trái theo phong cách Hunt của Ark Re:Code
 */
export function HuntBeastIcon({ className = "w-5 h-5", ...props }: GameIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Sừng lớn phía sau vểnh mạnh lên đỉnh */}
      <path d="M10.8 7.5L15.8 2L17.9 2.4L14.2 8.2L10.8 7.5Z" />
      {/* Sừng phụ nhỏ phía trước */}
      <path d="M7.6 8.3L10.4 3.4L12.1 3.9L10.2 8.6L7.6 8.3Z" />
      {/* Đầu mãnh thú hướng trái (mõm sắc + hàm dưới + mắt cắt âm bản) */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2.1 13.8L7.4 8.8L13.5 8.1L16.2 10.6L14.8 13.8L11.2 15.2L9.1 14L6.8 15.2L9.7 16.5L12.6 16.1L10.4 18.6L6.4 18.2L2.1 15.4V13.8ZM6.8 11.4L9.8 10.7L8.9 12.6L6.8 11.4Z"
      />
      {/* 3 dải bờm lửa/lông vuốt cong mạnh về phía sau & dưới, tách rãnh âm bản rõ nét */}
      <path d="M16.9 8.2L21.9 5.6L19.9 10.2L16.1 11.9L16.9 8.2Z" />
      <path d="M15.3 13.1L22 11.8L19.1 16.4L13.7 16.6L15.3 13.1Z" />
      <path d="M12.3 17.6L18.4 17.6L14.2 21.8L9.6 21.2L12.3 17.6Z" />
    </svg>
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
 * 7. HallOfFameIcon — Vương miện 3 đỉnh khối đặc trong vòng nguyệt quế đối xứng (BXH Header & 20 Cảnh Giới)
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
      {/* Vương miện 3 đỉnh khối đặc ở trung tâm */}
      <path d="M6.8 14.3L6 7.8L9.6 10.4L12 6.2L14.4 10.4L18 7.8L17.2 14.3H6.8Z" />
      <rect x="7.1" y="15.1" width="9.8" height="1.7" rx="0.6" />
      {/* Nhánh nguyệt quế trái (dày sắc nét ở 24px–32px) */}
      <path d="M5.4 17.7C3.3 15.6 2.6 12.1 3.7 8.4L5.4 9.5C4.5 12.1 5 14.7 6.8 16.5L5.4 17.7Z" />
      <path d="M3.1 6.7L5.7 5.5L5.3 8.4L3.1 6.7Z" />
      <path d="M1.9 10.9L4.3 10.3L3.7 13.1L1.9 10.9Z" />
      <path d="M2.8 15.8L5.3 15.2L5.8 17.9L2.8 15.8Z" />
      <path d="M6.2 18.8L10.8 20.6L10.1 22.1C7.9 21.7 6.2 20.6 5 19.2L6.2 18.8Z" />
      {/* Nhánh nguyệt quế phải (đối xứng qua x = 12) */}
      <g transform="translate(24,0) scale(-1,1)">
        <path d="M5.4 17.7C3.3 15.6 2.6 12.1 3.7 8.4L5.4 9.5C4.5 12.1 5 14.7 6.8 16.5L5.4 17.7Z" />
        <path d="M3.1 6.7L5.7 5.5L5.3 8.4L3.1 6.7Z" />
        <path d="M1.9 10.9L4.3 10.3L3.7 13.1L1.9 10.9Z" />
        <path d="M2.8 15.8L5.3 15.2L5.8 17.9L2.8 15.8Z" />
        <path d="M6.2 18.8L10.8 20.6L10.1 22.1C7.9 21.7 6.2 20.6 5 19.2L6.2 18.8Z" />
      </g>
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
 * 9. GuildCrestIcon — Huy hiệu Guild Battle Ark Re:Code giản lược sắc nét ở cỡ 16px–18px
 * Lõi giọt nước ở giữa, đỉnh nhọn trung tâm + 2 mũi chéo (10:30 & 1:30), 2 cánh cong ngang & đuôi khiên V.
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
      {/* Đỉnh nhọn trung tâm */}
      <path d="M12 1.6L14.1 6.7L12 5.9L9.9 6.7L12 1.6Z" />
      {/* 2 mũi nhọn chéo 10:30 & 1:30 */}
      <path d="M4.4 4.1L9.6 7.5L7.4 9.7L4.4 4.1Z" />
      <path d="M19.6 4.1L14.4 7.5L16.6 9.7L19.6 4.1Z" />
      {/* 2 cánh cong ôm ngang hai bên */}
      <path d="M1.6 9.4L7.1 10.7C6.6 12.4 6.7 14.3 7.5 16L4.2 14.7L1.6 9.4Z" />
      <path d="M22.4 9.4L16.9 10.7C17.4 12.4 17.3 14.3 16.5 16L19.8 14.7L22.4 9.4Z" />
      {/* Lõi giọt nước/hạt nhân ở giữa */}
      <path d="M12 7.4C14 9.6 15.3 11.7 15.3 13.7C15.3 15.7 13.8 17.3 12 17.3C10.2 17.3 8.7 15.7 8.7 13.7C8.7 11.7 10 9.6 12 7.4Z" />
      {/* Đuôi khiên vát nhọn chữ V phía dưới */}
      <path d="M5.6 16.4L12 19L18.4 16.4L12 22.5L5.6 16.4Z" />
    </svg>
  );
}

/**
 * 10. ArenaColosseumIcon — Đấu trường tròn 3/4 Ark Re:Code (màn hình đỉnh sau + vành oval + ô vòm dọc)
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
      {/* Màn hình đỉnh nhỏ ở mép sau đấu trường */}
      <rect x="8.6" y="2.2" width="6.8" height="2.7" rx="0.7" />
      {/* Vành oval sân đấu phía trên (khoét sàn đấu) */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 5.9C6.2 5.9 2.1 7.85 2.1 10.3C2.1 12.75 6.2 14.7 12 14.7C17.8 14.7 21.9 12.75 21.9 10.3C21.9 7.85 17.8 5.9 12 5.9ZM12 7.8C15.8 7.8 18.6 8.95 18.6 10.3C18.6 11.65 15.8 12.8 12 12.8C8.2 12.8 5.4 11.65 5.4 10.3C5.4 8.95 8.2 7.8 12 7.8Z"
      />
      {/* Thân đấu trường cong phía dưới khoét 5 ô vòm dọc rõ nét */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2.2 12.1V17.1C2.2 19.6 6.5 21.4 12 21.4C17.5 21.4 21.8 19.6 21.8 17.1V12.1C19.8 14.2 16.2 15.5 12 15.5C7.8 15.5 4.2 14.2 2.2 12.1ZM4.3 15.3C4.3 14.7 4.8 14.4 5.3 14.6C5.8 14.8 6.1 15.2 6.1 15.8V17.8C5.4 17.5 4.8 17.1 4.3 16.6V15.3ZM7.6 16.3C7.6 15.6 8.1 15.2 8.7 15.3C9.3 15.4 9.7 15.9 9.7 16.6V19.1C8.9 18.9 8.2 18.7 7.6 18.4V16.3ZM11 16.9C11 16.2 11.45 15.8 12 15.8C12.55 15.8 13 16.2 13 16.9V19.5C12.66 19.52 12.33 19.53 12 19.53C11.67 19.53 11.34 19.52 11 19.5V16.9ZM14.3 16.6C14.3 15.9 14.7 15.4 15.3 15.3C15.9 15.2 16.4 15.6 16.4 16.3V18.4C15.8 18.7 15.1 18.9 14.3 19.1V16.6ZM17.9 15.8C17.9 15.2 18.2 14.8 18.7 14.6C19.2 14.4 19.7 14.7 19.7 15.3V16.6C19.2 17.1 18.6 17.5 17.9 17.8V15.8Z"
      />
    </svg>
  );
}
