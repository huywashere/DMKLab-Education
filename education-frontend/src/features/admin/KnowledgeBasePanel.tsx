"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, FileText, RefreshCw, Sparkles, Trash2, Upload } from "@/components/icons";
import { api, KNOWLEDGE_ACCEPT, KnowledgeDocumentItem, KnowledgeTopic } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";

const MAX_KNOWLEDGE_BYTES = 10 * 1024 * 1024;

/**
 * Kho tri thức của gia sư AI: nạp tài liệu (PDF/.txt/.md) gắn với môn học và khối lớp,
 * đồng bộ bài học, vector hóa lại. Gia sư chỉ dùng tài liệu đúng chủ đề khi trả lời học sinh.
 */
export const KnowledgeBasePanel: React.FC = () => {
  const [documents, setDocuments] = useState<KnowledgeDocumentItem[]>([]);
  const [topics, setTopics] = useState<KnowledgeTopic[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState<null | "load" | "upload" | "sync" | "reindex" | string>("load"); // tải lần đầu khi mở
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Chỉ đặt state sau khi có kết quả, nên gọi được ngay trong effect lúc mở bảng.
  const fetchAll = useCallback(
    () =>
      Promise.all([api.getKnowledgeDocuments(), api.getKnowledgeTopics()])
        .then(([docs, tps]) => {
          setDocuments(docs);
          setTopics(tps);
        })
        .catch((err: unknown) => setError(getErrorMessage(err, "Không tải được kho tri thức")))
        .finally(() => setBusy(null)),
    []
  );

  const load = useCallback(async () => {
    setBusy("load");
    setError(null);
    await fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const handleUpload = async (file: File) => {
    setError(null);
    setNotice(null);
    if (file.size > MAX_KNOWLEDGE_BYTES) {
      setError("Tệp quá lớn: tối đa 10 MB.");
      return;
    }
    setBusy("upload");
    try {
      const doc = await api.uploadKnowledgeDocument(file, {
        title: title.trim() || undefined,
        subjectId: subjectId || undefined,
        gradeLevel: !subjectId && gradeLevel ? Number(gradeLevel) : undefined,
      });
      setNotice(
        `Đã nạp "${doc.title}": ${doc.chunkCount} đoạn` +
          (doc.embeddedChunkCount < doc.chunkCount
            ? `, ${doc.chunkCount - doc.embeddedChunkCount} đoạn chưa vector hóa (đang tìm theo từ khóa).`
            : ", đã vector hóa đầy đủ.")
      );
      setTitle("");
      await load();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Nạp tài liệu thất bại"));
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSync = async () => {
    setBusy("sync");
    setError(null);
    setNotice(null);
    try {
      const r = await api.syncKnowledgeLessons();
      setNotice(`Đã đồng bộ ${r.lessons} bài học (${r.chunks} đoạn, ${r.embeddedChunks} đã vector hóa).`);
      await load();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Đồng bộ bài học thất bại"));
    } finally {
      setBusy(null);
    }
  };

  const handleReindex = async () => {
    setBusy("reindex");
    setError(null);
    setNotice(null);
    try {
      const r = await api.reindexKnowledge();
      setNotice(
        r.embeddedChunks > 0
          ? `Đã vector hóa thêm ${r.embeddedChunks} đoạn.`
          : "Không còn đoạn nào cần vector hóa."
      );
      await load();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Vector hóa thất bại"));
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async (doc: KnowledgeDocumentItem) => {
    if (!window.confirm(`Xóa "${doc.title}" khỏi kho tri thức? Gia sư AI sẽ không dùng tài liệu này nữa.`)) {
      return;
    }
    setBusy(doc.id);
    setError(null);
    try {
      await api.deleteKnowledgeDocument(doc.id);
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Xóa tài liệu thất bại"));
    } finally {
      setBusy(null);
    }
  };

  const missingEmbeddings = documents.reduce((n, d) => n + (d.chunkCount - d.embeddedChunkCount), 0);

  return (
    <div className="mt-6 pt-6 border-t border-slate-200 space-y-4 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-slate-900">Kho tri thức AI</h3>
            <p className="text-slate-500">
              Tài liệu để gia sư AI tự học và trả lời đúng chủ đề. Gắn môn học để gia sư chỉ dùng tài liệu
              cho đúng môn đó.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSync}
            disabled={busy !== null}
            className="px-3 py-2 rounded-xl border border-indigo-200 text-indigo-800 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy === "sync" ? "animate-spin" : ""}`} />
            Đồng bộ bài học
          </button>
          <button
            type="button"
            onClick={handleReindex}
            disabled={busy !== null || missingEmbeddings === 0}
            title={missingEmbeddings === 0 ? "Mọi đoạn đều đã vector hóa" : `${missingEmbeddings} đoạn chưa vector hóa`}
            className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-50 font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className={`w-3.5 h-3.5 ${busy === "reindex" ? "animate-pulse" : ""}`} />
            Vector hóa ({missingEmbeddings})
          </button>
        </div>
      </div>

      {/* Form nạp tài liệu */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 p-4 rounded-xl bg-slate-50 border border-slate-200">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          placeholder="Tiêu đề (không bắt buộc)"
          className="px-3 py-2 rounded-lg border border-slate-200 bg-white outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <select
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 bg-white outline-none focus:ring-2 focus:ring-indigo-500"
          aria-label="Môn học"
        >
          <option value="">Tài liệu chung (mọi môn)</option>
          {topics.map((t) => (
            <option key={t.subjectId} value={t.subjectId}>
              {t.gradeName} · {t.subjectName}
            </option>
          ))}
        </select>
        <select
          value={subjectId ? "" : gradeLevel}
          onChange={(e) => setGradeLevel(e.target.value)}
          disabled={!!subjectId}
          className="px-3 py-2 rounded-lg border border-slate-200 bg-white outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
          aria-label="Khối lớp"
          title={subjectId ? "Khối lớp lấy theo môn học đã chọn" : undefined}
        >
          <option value="">{subjectId ? "Theo môn đã chọn" : "Mọi khối lớp"}</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((g) => (
            <option key={g} value={g}>
              Lớp {g}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy !== null}
          className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Upload className={`w-3.5 h-3.5 ${busy === "upload" ? "animate-bounce" : ""}`} />
          {busy === "upload" ? "Đang nạp..." : "Chọn tệp PDF / TXT / MD"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={KNOWLEDGE_ACCEPT}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleUpload(f);
          }}
        />
        <p className="md:col-span-4 text-[11px] text-slate-500">
          Tối đa 10 MB. PDF phải có chữ (PDF scan dạng ảnh chưa đọc được). Không nạp tài liệu chứa thông
          tin cá nhân của học sinh.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">{error}</div>
      )}
      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">{notice}</div>
      )}

      {/* Danh sách tài liệu */}
      <div className="rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-3 py-2 font-semibold">Tài liệu</th>
              <th className="px-3 py-2 font-semibold">Chủ đề</th>
              <th className="px-3 py-2 font-semibold">Đoạn</th>
              <th className="px-3 py-2 font-semibold sr-only">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {documents.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                  {busy === "load"
                    ? "Đang tải..."
                    : "Chưa có tài liệu. Hãy nạp tài liệu hoặc bấm “Đồng bộ bài học”."}
                </td>
              </tr>
            )}
            {documents.map((d) => (
              <tr key={d.id} className="border-t border-slate-100">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <div>
                      <p className="font-semibold text-slate-800">{d.title}</p>
                      <p className="text-[10px] text-slate-400">
                        {d.sourceType === "LESSON" ? "Bài học" : d.originalFilename} ·{" "}
                        {new Date(d.createdAt).toLocaleDateString("vi-VN")}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2 text-slate-600">
                  {d.subjectName ?? "Chung"}
                  {d.gradeLevel ? ` · Lớp ${d.gradeLevel}` : ""}
                </td>
                <td className="px-3 py-2 text-slate-600">
                  {d.embeddedChunkCount}/{d.chunkCount}
                </td>
                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => void handleDelete(d)}
                    disabled={busy !== null}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                    title="Xóa khỏi kho tri thức"
                    aria-label={`Xóa ${d.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
