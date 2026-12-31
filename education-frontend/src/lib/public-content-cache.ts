import { cacheLife } from "next/cache";
import libraryFallback from "@/data/library-fallback.json";
import featuredSnapshot from "@/data/featured-snapshot.json";
import gradesSnapshot from "@/data/grades-snapshot.json";
import subjectsSnapshot from "@/data/subjects-snapshot.json";
import articlesSnapshot from "@/data/articles-snapshot.json";

type PublicList = { success: boolean; data: unknown[] };

async function loadPublicList(path: string, fallback: PublicList): Promise<PublicList> {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base || base.includes("localhost")) return fallback;

  try {
    const response = await fetch(`${base.replace(/\/$/, "")}${path}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) return fallback;
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "success" in body && "data" in body &&
        body.success === true && Array.isArray(body.data)) {
      return body as PublicList;
    }
  } catch {
    // Render có thể đang khởi động; giữ bản công khai gần nhất cho người đọc.
  }
  return fallback;
}

export async function getCachedLibrary(): Promise<PublicList> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 604_800 });
  return loadPublicList("/public/library", { success: true, data: libraryFallback });
}

export async function getCachedFeatured(): Promise<PublicList> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 604_800 });
  return loadPublicList("/catalog/lessons/featured?limit=24", featuredSnapshot);
}

export async function getCachedGrades(): Promise<PublicList> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 604_800 });
  return loadPublicList("/grades", gradesSnapshot);
}

export async function getCachedSubjects(): Promise<PublicList> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 604_800 });
  return loadPublicList("/subjects", subjectsSnapshot);
}

export async function getCachedArticles(): Promise<PublicList> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 604_800 });
  return loadPublicList("/public/articles?limit=100", articlesSnapshot);
}
