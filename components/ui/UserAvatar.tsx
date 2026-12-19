"use client";

import React, { useEffect, useState } from "react";

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  sizeClass?: string;
  className?: string;
  textClass?: string;
  isLoading?: boolean;
}

export default function UserAvatar({
  src,
  name,
  sizeClass = "w-8 h-8",
  className = "",
  textClass = "text-xs",
  isLoading = false,
}: UserAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const cleanSrc = src?.trim() || "";
  const label = (name || "U").trim();
  const initial = label.charAt(0).toUpperCase() || "U";

  useEffect(() => {
    setImgError(false);
  }, [cleanSrc]);

  if (isLoading) {
    return (
      <div
        className={`${sizeClass} rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse shrink-0 ${className}`}
        aria-hidden="true"
      />
    );
  }

  if (cleanSrc && !imgError) {
    return (
      <img
        src={cleanSrc}
        alt={label}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-cyan-500 to-indigo-600 text-white font-bold flex items-center justify-center shrink-0 select-none ${textClass} ${className}`}
      aria-label={label}
    >
      {initial}
    </div>
  );
}
