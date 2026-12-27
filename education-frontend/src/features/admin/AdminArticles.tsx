"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, FileText, Plus, RefreshCw, Trash2, Upload } from "@/components/icons";
import {
  api,
  uploadFileToStorage,
  type AdminArticle,
  type AdminArticleInput,
  type ArticleCategory,
} from "@/lib/api";

export const ARTICLE_CATEGORIES: Record<ArticleCategory, string> = {
  math: "Toán & STEM",
  ai: "Công nghệ AI",
  skills: "Kỹ năng học",
  parents: "Góc phụ huynh",
};

const EMPTY: AdminArticleInput = {
  title: "",
  excerpt: "",
  content: "",
  category: "skills",
  coverUrl: "",
  authorName: "Ban biên tập DMKLab",
  status: "DRAFT",
};

const FIELD =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5146C9] dark:border-slate-700 dark:bg-[#161616] dark:text-white";
const LABEL = "mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300";

/** Soạn bài viết blog: danh sách (cả nháp), viết mới, sửa, xoá. Bài "Đã đăng" hiện ở trang Bài viết và trang chủ. */
export function AdminArticles({ onActivity }: { onActivity?: () => void }) {
  const [articles, setArticles] = useState<AdminArticle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id?: string; form: AdminArticleInput } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api.getAdminArticles()
      .then((list) => { if (!cancelled) { setArticles(list); setError(null); } })
      .catch((err) => { if (!cancelled) { setArticles([]); setError(err instanceof Error ? err.message : "Không thể tải bài viết."); } });
    return () => { cancelled = true; };
  }, [reloadKey]);

  const set = <K extends keyof AdminArticleInput>(key: K, value: AdminArticleInput[K]) =>
    setEditing((e) => (e ? { ...e, form: { ...e.form, [key]: value } } : e));

  const save = async (status: AdminArticleInput["status"]) => {
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await api.saveAdminArticle({ ...editing.form, status, coverUrl: editing.form.coverUrl?.trim() || null }, editing.id);
      setEditing(null);
      setReloadKey((k) => k + 1);
      onActivity?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được bài viết.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (a: AdminArticle) => {
    if (!window.confirm(`Xoá hẳn bài "${a.title}"? Không khôi phục được.`)) return;
    try {
      await api.deleteAdminArticle(a.id);
      setReloadKey((k) => k + 1);
      onActivity?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không xoá được bài viết.");
    }
  };

  const uploadCover = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Ảnh bìa phải là tệp ảnh (PNG, JPG, WEBP).");
      return;
    }
    setError(null);
    setUploadPct(0);
    try {
      const target = await api.requestPresignedUploadUrl(file.name, file.type, file.size);
      const uploaded = await uploadFileToStorage(file, target, setUploadPct);
      const asset = await api.registerMediaAsset({
        storageKey: uploaded.storageKey,
        filename: file.name,
        contentType: file.type,
        sizeBytes: uploaded.bytes,
      });
      set("coverUrl", asset.url || uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được ảnh lên.");
    } finally {
      setUploadPct(null);
    }
  };

  if (editing) {
    const f = editing.form;
    return (
      <section className="space-y-5 bg-white p-4 text-sm dark:bg-[#111] sm:p-6 lg:p-8" aria-label="Soạn bài viết">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <button type="button" onClick={() => setEditing(null)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Danh sách bài viết
          </button>
          <div className="flex gap-2">
            <button type="button" disabled={saving} onClick={() => save("DRAFT")} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
              Lưu nháp
            </button>
            <button type="button" disabled={saving} onClick={() => save("PUBLISHED")} className="rounded-lg bg-[#5146C9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4239A8] disabled:opacity-50">
              {saving ? "Đang lưu..." : editing.id && f.status === "PUBLISHED" ? "Cập nhật bài đã đăng" : "Đăng bài"}
            </button>
          </div>
        </div>

        {error && <p role="alert" className="text-xs font-medium text-rose-600">{error}</p>}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="space-y-4">
            <div>
              <label htmlFor="art-title" className={LABEL}>Tiêu đề</label>
              <input id="art-title" value={f.title} maxLength={200} onChange={(e) => set("title", e.target.value)} className={`${FIELD} text-base font-semibold`} placeholder="Ví dụ: Ôn phân số trong 15 phút mỗi ngày" />
            </div>
            <div>
              <label htmlFor="art-excerpt" className={LABEL}>Tóm tắt (hiện trên thẻ bài viết)</label>
              <textarea id="art-excerpt" value={f.excerpt} maxLength={500} rows={2} onChange={(e) => set("excerpt", e.target.value)} className={FIELD} />
              <p className="mt-1 text-right text-[11px] text-slate-400">{f.excerpt.length}/500</p>
            </div>
            <div>
              <label htmlFor="art-content" className={LABEL}>Nội dung (mỗi đoạn cách nhau bằng một dòng trống)</label>
              <textarea id="art-content" value={f.content} maxLength={50000} rows={18} onChange={(e) => set("content", e.target.value)} className={`${FIELD} leading-relaxed`} />
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="art-category" className={LABEL}>Chuyên mục</label>
              <select id="art-category" value={f.category} onChange={(e) => set("category", e.target.value as ArticleCategory)} className={FIELD}>
                {Object.entries(ARTICLE_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="art-author" className={LABEL}>Tác giả</label>
              <input id="art-author" value={f.authorName} maxLength={100} onChange={(e) => set("authorName", e.target.value)} className={FIELD} />
            </div>
            <div>
              <span className={LABEL}>Ảnh bìa</span>
              {f.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- ảnh bìa nằm trên Cloudinary, chưa khai báo remotePatterns cho next/image
                <img src={f.coverUrl} alt="" className="mb-2 aspect-[16/10] w-full rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-700" />
              ) : (
                <div className="mb-2 grid aspect-[16/10] w-full place-items-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-400 dark:border-slate-700">Chưa có ảnh</div>
              )}
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploadPct !== null ? `Đang tải ${uploadPct}%` : "Tải ảnh lên"}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploadPct !== null}
                  onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) uploadCover(file); }} />
              </label>
              <label htmlFor="art-cover" className={`${LABEL} mt-2`}>hoặc dán đường dẫn ảnh (https://… hoặc /img-web/…)</label>
              <input id="art-cover" value={f.coverUrl ?? ""} maxLength={500} onChange={(e) => set("coverUrl", e.target.value)} className={FIELD} />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-5 bg-white p-4 text-sm dark:bg-[#111] sm:p-6 lg:p-8" aria-label="Bài viết">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <FileText className="h-5 w-5" aria-hidden="true" /> Bài viết
          </h3>
          <p className="mt-0.5 text-slate-500">Bài đã đăng hiện ở trang Bài viết và mục &quot;Đọc thêm&quot; trên trang chủ.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} aria-label="Tải lại" className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => { setError(null); setEditing({ form: { ...EMPTY } }); }} className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146C9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4239A8]">
            <Plus className="h-4 w-4" aria-hidden="true" /> Viết bài mới
          </button>
        </div>
      </div>

      {error && <p role="alert" className="text-xs font-medium text-rose-600">{error}</p>}
      {articles === null && <p className="text-slate-500">Đang tải...</p>}
      {articles?.length === 0 && !error && <p className="text-slate-500">Chưa có bài viết nào. Bấm &quot;Viết bài mới&quot; để bắt đầu.</p>}

      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
        {articles?.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-3 p-3 sm:p-4">
            {a.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- ảnh bìa nằm trên Cloudinary
              <img src={a.coverUrl} alt="" className="h-12 w-20 shrink-0 rounded-md object-cover" />
            ) : (
              <span className="grid h-12 w-20 shrink-0 place-items-center rounded-md bg-slate-100 dark:bg-slate-800"><FileText className="h-4 w-4 text-slate-400" aria-hidden="true" /></span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-slate-900 dark:text-white">{a.title}</p>
              <p className="text-xs text-slate-500">
                {ARTICLE_CATEGORIES[a.category]} · {a.authorName} · {a.readMinutes} phút đọc · sửa {new Date(a.updatedAt).toLocaleDateString("vi-VN")}
              </p>
            </div>
            <span className={`rounded px-2 py-0.5 text-[11px] font-bold ${a.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"}`}>
              {a.status === "PUBLISHED" ? "Đã đăng" : "Nháp"}
            </span>
            <button type="button" onClick={() => { setError(null); setEditing({ id: a.id, form: { title: a.title, excerpt: a.excerpt, content: a.content, category: a.category, coverUrl: a.coverUrl ?? "", authorName: a.authorName, status: a.status } }); }} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
              Sửa
            </button>
            <button type="button" onClick={() => remove(a)} aria-label={`Xoá bài ${a.title}`} className="grid h-8 w-8 place-items-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
