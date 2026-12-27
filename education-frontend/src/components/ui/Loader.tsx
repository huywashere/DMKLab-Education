import React from "react";

interface LoaderProps {
  /** Cạnh của vòng tải, tính bằng px. */
  size?: number;
  /** Chữ đọc cho trình đọc màn hình. */
  label?: string;
  className?: string;
}

/** Hiệu ứng tải của DMKLab: ba vòng cung xoay trong không gian 3D (CSS ở globals.css, lớp .dmk-loader). */
export const Loader: React.FC<LoaderProps> = ({ size = 48, label = "Đang tải", className = "" }) => (
  <span
    role="status"
    className={`dmk-loader ${className}`}
    style={{ width: size, height: size, "--dmk-loader-w": `${Math.max(1.5, size / 18)}px` } as React.CSSProperties}
  >
    <i aria-hidden="true" />
    <i aria-hidden="true" />
    <i aria-hidden="true" />
    <span className="sr-only">{label}</span>
  </span>
);

/** Vòng tải lớn đặt giữa vùng nội dung, dùng khi cả một trang đang tải. */
export const PageLoader: React.FC<{ label?: string }> = ({ label }) => (
  <div className="min-h-[60vh] grid place-items-center">
    <Loader size={56} label={label} />
  </div>
);
