"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { BookOpen, ChevronLeft, ChevronRight, ExternalLink, FileText, Search } from "lucide-react";
import library from "@/data/document-library.json";

type Document = {
  id: string;
  title: string;
  category: string;
  pageCount: number;
  originalSize: number;
  parts: { file: string; startPage: number; endPage: number; size: number; sha256: string; url: string | null }[];
};

const documentsData: Document[] = library;

export default function DocumentsPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Tất cả");
  const [selectedId, setSelectedId] = useState(documentsData[0]?.id ?? "");
  const [partIndex, setPartIndex] = useState(0);
  const localPreview = useSyncExternalStore(
    () => () => {},
    () => ["localhost", "127.0.0.1"].includes(window.location.hostname),
    () => false,
  );

  const categories = useMemo(
    () => ["Tất cả", ...Array.from(new Set(documentsData.map((document) => document.category)))],
    [],
  );
  const documents = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("vi");
    return documentsData.filter(
      (document) =>
        (category === "Tất cả" || document.category === category) &&
        document.title.toLocaleLowerCase("vi").includes(normalized),
    );
  }, [query, category]);
  const selected: Document | undefined = documentsData.find((document) => document.id === selectedId);
  const part = selected?.parts[partIndex];
  const partUrl = part?.url ?? (localPreview && selected && part ? `/api/local-documents/${selected.id}/${partIndex + 1}` : null);
  const readyCount = documentsData.filter((document) => document.parts.every((item) => item.url || localPreview)).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="font-bold text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500">DMKLab Education</Link>
          <nav className="flex items-center gap-4 text-sm font-medium">
            <Link href="/books" className="text-slate-600 hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500">Tủ sách K-12</Link>
            <span aria-current="page" className="text-blue-700">Tài liệu PDF</span>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800">
            <BookOpen className="h-4 w-4" /> Thư viện học tập
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Tài liệu PDF</h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Tìm và đọc tài liệu theo chủ đề. {documentsData.length} tài liệu, {readyCount} tài liệu đã sẵn sàng trực tuyến.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <label className="relative block">
              <span className="sr-only">Tìm tài liệu</span>
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Tìm tên tài liệu..."
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              />
            </label>
            <label className="mt-3 block text-sm font-medium text-slate-700">
              Chủ đề
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {categories.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <div className="mt-4 max-h-[65vh] space-y-1 overflow-y-auto" aria-label="Danh sách tài liệu">
              {documents.map((document) => {
                const ready = document.parts.every((item) => item.url || localPreview);
                return (
                  <button
                    key={document.id}
                    type="button"
                    onClick={() => { setSelectedId(document.id); setPartIndex(0); }}
                    className={`flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left focus-visible:ring-2 focus-visible:ring-blue-500 ${selectedId === document.id ? "bg-blue-50 text-blue-900" : "text-slate-700 hover:bg-slate-100"}`}
                  >
                    <FileText className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-snug">{document.title}</span>
                      <span className="mt-1 block text-xs text-slate-500">{document.category} · {document.pageCount} trang · {ready ? "Đọc ngay" : "Đang chuẩn bị"}</span>
                    </span>
                  </button>
                );
              })}
              {documents.length === 0 && <p className="px-3 py-6 text-sm text-slate-500">Không tìm thấy tài liệu.</p>}
            </div>
          </aside>

          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-label="Trình đọc PDF">
            {selected && part ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-blue-700">{selected.category}</p>
                    <h2 className="mt-1 text-xl font-bold leading-tight">{selected.title}</h2>
                    <p className="mt-1 text-sm text-slate-600">Trang {part.startPage}–{part.endPage} / {selected.pageCount}</p>
                  </div>
                  {partUrl && <a href={partUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-blue-500">Mở PDF <ExternalLink className="h-4 w-4" /></a>}
                </div>
                {selected.parts.length > 1 && (
                  <div className="my-4 flex items-center gap-3" aria-label="Chuyển phần tài liệu">
                    <button type="button" onClick={() => setPartIndex((index) => Math.max(0, index - 1))} disabled={partIndex === 0} className="rounded-lg border border-slate-300 p-2 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-blue-500" aria-label="Phần trước"><ChevronLeft className="h-4 w-4" /></button>
                    <span className="text-sm font-medium">Phần {partIndex + 1} / {selected.parts.length}</span>
                    <button type="button" onClick={() => setPartIndex((index) => Math.min(selected.parts.length - 1, index + 1))} disabled={partIndex === selected.parts.length - 1} className="rounded-lg border border-slate-300 p-2 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-blue-500" aria-label="Phần tiếp"><ChevronRight className="h-4 w-4" /></button>
                  </div>
                )}
                {partUrl ? (
                  <iframe key={partUrl} src={`${partUrl}#toolbar=1&navpanes=0`} title={`${selected.title}, phần ${partIndex + 1}`} className="mt-4 h-[72vh] min-h-[500px] w-full rounded-lg border border-slate-200" />
                ) : (
                  <div className="mt-4 flex min-h-[500px] items-center justify-center rounded-lg bg-slate-100 px-6 text-center text-slate-600">Tài liệu này đang được chuẩn bị để đọc trực tuyến.</div>
                )}
              </>
            ) : <p className="py-20 text-center text-slate-600">Chọn một tài liệu để đọc.</p>}
          </section>
        </div>
      </main>
    </div>
  );
}
