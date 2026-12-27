import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Video bài giảng K-12",
  description: "Video bài giảng lớp 1 đến lớp 12 bám sát chương trình phổ thông: tìm theo tên bài, lọc theo lớp và môn.",
};

export default function VideoLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
