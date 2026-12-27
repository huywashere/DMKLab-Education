"use client";

import { useCallback, useEffect, useState } from "react";
import { Mail, RefreshCw } from "@/components/icons";
import { api, type ContactMessage } from "@/lib/api";

const STATUS_LABEL: Record<ContactMessage["status"], string> = { NEW: "Mới", READ: "Đã đọc", RESOLVED: "Đã xử lý" };
const STATUS_TONE: Record<ContactMessage["status"], string> = {
  NEW: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  READ: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  RESOLVED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
};

/** Hộp thư từ form liên hệ trên web: đọc, trả lời qua email, đánh dấu đã xử lý. */
export function AdminContactInbox({ onActivity }: { onActivity?: () => void }) {
  const [filter, setFilter] = useState<"ALL" | ContactMessage["status"]>("NEW");
  const [messages, setMessages] = useState<ContactMessage[] | null>(null);
  const [newCount, setNewCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const inbox = await api.getContactMessages(filter);
      setMessages(inbox.messages);
      setNewCount(inbox.newCount);
      setError(null);
    } catch (err) {
      setMessages([]);
      setError(err instanceof Error ? err.message : "Không thể tải tin nhắn.");
    }
  }, [filter]);

  useEffect(() => {
    let cancelled = false;
    api.getContactMessages(filter)
      .then((inbox) => { if (!cancelled) { setMessages(inbox.messages); setNewCount(inbox.newCount); setError(null); } })
      .catch((err) => { if (!cancelled) { setMessages([]); setError(err instanceof Error ? err.message : "Không thể tải tin nhắn."); } });
    return () => { cancelled = true; };
  }, [filter]);

  const setStatus = async (m: ContactMessage, status: ContactMessage["status"]) => {
    try {
      await api.setContactMessageStatus(m.id, status);
      await load();
      onActivity?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể cập nhật tin nhắn.");
    }
  };

  return (
    <section className="space-y-5 bg-white p-4 text-sm dark:bg-[#111] sm:p-6 lg:p-8" aria-label="Hộp thư liên hệ">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <Mail className="h-5 w-5" aria-hidden="true" /> Hộp thư liên hệ
          </h3>
          <p className="mt-0.5 text-slate-500">Tin nhắn gửi từ form liên hệ trên web. {newCount > 0 ? `${newCount} tin chưa đọc.` : "Không có tin mới."}</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Lọc theo trạng thái" className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-[#161616] dark:text-slate-200">
            <option value="NEW">Tin mới</option>
            <option value="READ">Đã đọc</option>
            <option value="RESOLVED">Đã xử lý</option>
            <option value="ALL">Tất cả</option>
          </select>
          <button type="button" onClick={load} aria-label="Tải lại" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && <p role="alert" className="text-xs font-medium text-rose-600">{error}</p>}
      {messages === null && <p className="text-slate-500">Đang tải...</p>}
      {messages?.length === 0 && !error && <p className="text-slate-500">Không có tin nhắn nào.</p>}

      <ul className="space-y-3">
        {messages?.map((m) => (
          <li key={m.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 dark:text-white">{m.subject || "(Không có chủ đề)"}</p>
                <p className="text-xs text-slate-500">
                  {m.fullName} · {m.email}{m.phone ? ` · ${m.phone}` : ""}{m.senderRole ? ` · ${m.senderRole}` : ""}{m.grade ? ` · ${m.grade}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${STATUS_TONE[m.status]}`}>{STATUS_LABEL[m.status]}</span>
                <time className="text-[11px] text-slate-400" dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleString("vi-VN")}</time>
              </div>
            </div>
            {/* Hiển thị dạng chữ thuần: React tự escape nên nội dung người gửi không chạy được mã. */}
            <p className="mt-3 whitespace-pre-wrap break-words text-slate-700 dark:text-slate-300">{m.message}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: " + (m.subject || "Liên hệ DMKLab"))}`}
                onClick={() => { if (m.status === "NEW") void setStatus(m, "READ"); }}
                className="rounded-full bg-[#171717] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#333]"
              >
                Trả lời qua email
              </a>
              {m.status === "NEW" && (
                <button type="button" onClick={() => setStatus(m, "READ")} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800">Đánh dấu đã đọc</button>
              )}
              {m.status !== "RESOLVED" ? (
                <button type="button" onClick={() => setStatus(m, "RESOLVED")} className="rounded-full border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950">Đã xử lý xong</button>
              ) : (
                <button type="button" onClick={() => setStatus(m, "NEW")} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800">Mở lại</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
