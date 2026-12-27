import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import HomePage from "../../page";
import { lessonIdFromUrl, lessonPath } from "@/lib/lesson-path";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";

type Props = { params: Promise<{ slug: string }> };

/** Tiêu đề, mô tả và ảnh xem trước của bài học khi chia sẻ link (Zalo, Facebook) hoặc khi Google đọc trang. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const id = lessonIdFromUrl(`/bai-hoc/${slug}`);
  if (!id) return { title: "Không tìm thấy bài học" };
  try {
    const res = await fetch(`${API_BASE}/catalog/lessons/${encodeURIComponent(id)}`, { next: { revalidate: 600 } });
    const json = await res.json();
    const lesson = json?.data?.lesson as
      | { title: string; description?: string | null; thumbnailUrl?: string | null; subjectName?: string | null; gradeName?: string | null }
      | undefined;
    if (!res.ok || !lesson) return { title: "Bài học" };
    const where = [lesson.subjectName, lesson.gradeName].filter(Boolean).join(" · ");
    const description =
      lesson.description?.trim() || `Bài giảng${where ? ` ${where}` : ""} trên DMKLab Education: video, trắc nghiệm và gia sư AI giải từng bước.`;
    const title = `${lesson.title}${where ? ` (${where})` : ""}`; // layout tự thêm "| DMKLab Education"
    return {
      title,
      description,
      alternates: { canonical: lessonPath(id, lesson.title) },
      openGraph: { title, description, type: "article", ...(lesson.thumbnailUrl ? { images: [lesson.thumbnailUrl] } : {}) },
    };
  } catch {
    return { title: "Bài học" };
  }
}

// Tiêu đề trang lấy từ máy chủ theo từng bài lúc có người mở; báo Next.js điều đó là cố ý để phần còn lại vẫn dựng sẵn.
async function RuntimeMarker() {
  await connection();
  return null;
}

/** Trang bài học dùng chung giao diện trang chủ: trang chủ tự đọc id bài trong đường dẫn và mở bài. */
export default function LessonPage() {
  return (
    <>
      <HomePage />
      <Suspense>
        <RuntimeMarker />
      </Suspense>
    </>
  );
}
