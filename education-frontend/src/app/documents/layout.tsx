import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Thư viện tài liệu PDF | DMKLab Education",
  description: "Tìm và đọc tài liệu học tập trong thư viện DMKLab Education.",
};

export default function DocumentsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
