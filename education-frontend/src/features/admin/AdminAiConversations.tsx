"use client";

import { useEffect, useRef, useState } from "react";
import { MessageSquare, RefreshCw, Search, Send } from "@/components/icons";
import { api, type AiChatMessageItem, type AiConversationItem } from "@/lib/api";

const ROLE_LABEL: Record<AiChatMessageItem["senderRole"], string> = {
  USER: "Học sinh",
  ASSISTANT: "Gia sư AI",
  TEACHER: "Thầy/cô",
};

const fmt = (iso: string) => new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

/** Xem từng tài khoản đã hỏi gia sư AI những gì và trả lời trực tiếp. Học sinh thấy câu trả lời khi mở lại khung chat. */
export function AdminAiConversations({ onActivity }: { onActivity?: () => void }) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<AiConversationItem[] | null>(null);
  const [selected, setSelected] = useState<AiConversationItem | null>(null);
  const [thread, setThread] = useState<AiChatMessageItem[] | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const openedId = useRef<string | null>(null);
  const threadRef = useRef<HTMLOListElement>(null);

  // Luôn hiện tin mới nhất ở cuối khung hội thoại.
  useEffect(() => {
    if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [thread]);

  useEffect(() => {
    let cancelled = false;
    api.getAiConversations(search)
      .then((list) => { if (!cancelled) { setItems(list); setError(null); } })
      .catch((err) => { if (!cancelled) { setItems([]); setError(err instanceof Error ? err.message : "Không thể tải câu hỏi."); } });
    return () => { cancelled = true; };
  }, [search, reloadKey]);

  const open = async (c: AiConversationItem) => {
    setSelected(c);
    setThread(null);
    setReply("");
    openedId.current = c.sessionId;
    try {
      const messages = await api.getAiConversationMessages(c.sessionId);
      // Bấm nhanh sang hội thoại khác: bỏ kết quả về muộn của hội thoại cũ.
      if (openedId.current !== c.sessionId) return;
      setThread(messages);
      onActivity?.();
    } catch (err) {
      if (openedId.current !== c.sessionId) return;
      setThread([]);
      setError(err instanceof Error ? err.message : "Không thể tải hội thoại.");
    }
  };

  const send = async () => {
    if (!selected || !reply.trim() || sending) return;
    setSending(true);
    try {
      const saved = await api.replyAiConversation(selected.sessionId, reply.trim());
      setThread((t) => [...(t ?? []), saved]);
      setReply("");
      setItems((list) => list?.map((c) => (c.sessionId === selected.sessionId ? { ...c, answeredByTeacher: true } : c)) ?? null);
      setError(null);
      onActivity?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không gửi được câu trả lời.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="space-y-5 bg-white p-4 text-sm dark:bg-[#111] sm:p-6 lg:p-8" aria-label="Hỏi đáp gia sư AI">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <MessageSquare className="h-5 w-5" aria-hidden="true" /> Hỏi đáp gia sư AI
          </h3>
          <p className="mt-0.5 text-slate-500">
            Câu hỏi của từng tài khoản đã đăng nhập. Câu hỏi của khách không được lưu. Mỗi lần mở hội thoại được ghi vào nhật ký kiểm toán.
          </p>
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(query.trim());
          }}
        >
          <label className="relative">
            <span className="sr-only">Tìm theo tên hoặc nội dung câu hỏi</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tên, tài khoản hoặc câu hỏi…"
              className="w-56 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-[#161616] dark:text-slate-200"
            />
          </label>
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} aria-label="Tải lại" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>

      {error && <p role="alert" className="text-xs font-medium text-rose-600">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <ul className="max-h-[70vh] space-y-2 overflow-y-auto pr-1" aria-label="Danh sách hội thoại">
          {items === null && <li className="text-slate-500">Đang tải...</li>}
          {items?.length === 0 && !error && <li className="text-slate-500">Chưa có câu hỏi nào{search ? " khớp tìm kiếm" : ""}.</li>}
          {items?.map((c) => (
            <li key={c.sessionId}>
              <button
                type="button"
                onClick={() => open(c)}
                aria-current={selected?.sessionId === c.sessionId}
                className="w-full rounded-xl border border-slate-200 p-3 text-left transition-colors hover:bg-slate-50 aria-[current=true]:border-slate-900 aria-[current=true]:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900 dark:aria-[current=true]:border-slate-300 dark:aria-[current=true]:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 truncate font-semibold text-slate-900 dark:text-white">
                    {c.fullName} <span className="font-normal text-slate-500">@{c.username}</span>
                  </p>
                  <time className="shrink-0 text-[11px] text-slate-400" dateTime={c.lastMessageAt}>{fmt(c.lastMessageAt)}</time>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{c.lastQuestion ?? "(chưa có câu hỏi)"}</p>
                <div className="mt-2 flex items-center gap-2 text-[11px]">
                  <span className="text-slate-500">{c.questionCount} câu hỏi</span>
                  {c.answeredByTeacher && (
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Đã trả lời</span>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>

        <div className="flex min-h-[24rem] flex-col rounded-xl border border-slate-200 dark:border-slate-800">
          {!selected ? (
            <p className="m-auto p-6 text-center text-slate-500">Chọn một hội thoại để xem câu hỏi và trả lời học sinh.</p>
          ) : (
            <>
              <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                <p className="font-semibold text-slate-900 dark:text-white">{selected.fullName} <span className="font-normal text-slate-500">@{selected.username}</span></p>
                {selected.title && <p className="text-xs text-slate-500">Chủ đề: {selected.title}</p>}
              </div>
              <ol ref={threadRef} className="max-h-[52vh] flex-1 space-y-3 overflow-y-auto p-4" aria-label="Tin nhắn">
                {thread === null && <li className="text-slate-500">Đang tải...</li>}
                {thread?.map((m) => (
                  <li key={m.id} className={m.senderRole === "USER" ? "mr-8" : "ml-8"}>
                    <p className="mb-1 text-[11px] text-slate-500">
                      <span className={m.senderRole === "TEACHER" ? "font-semibold text-emerald-700 dark:text-emerald-400" : "font-semibold"}>{ROLE_LABEL[m.senderRole] ?? m.senderRole}</span>
                      {" · "}<time dateTime={m.createdAt}>{fmt(m.createdAt)}</time>
                    </p>
                    {/* Chữ thuần: React tự escape nên nội dung học sinh gửi không chạy được mã. */}
                    <p
                      className={`whitespace-pre-wrap break-words rounded-xl px-3 py-2 ${
                        m.senderRole === "USER"
                          ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                          : m.senderRole === "TEACHER"
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"
                            : "border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {m.content}
                    </p>
                  </li>
                ))}
              </ol>
              <form
                className="flex items-end gap-2 border-t border-slate-100 p-3 dark:border-slate-800"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <label className="flex-1">
                  <span className="sr-only">Trả lời học sinh</span>
                  <textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    maxLength={2000}
                    rows={2}
                    placeholder="Viết câu trả lời cho học sinh…"
                    className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#161616] dark:text-slate-100"
                  />
                </label>
                <button
                  type="submit"
                  disabled={!reply.trim() || sending}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-4 py-2 text-xs font-semibold text-white hover:bg-[#333] disabled:opacity-40"
                >
                  <Send className="h-4 w-4" aria-hidden="true" /> {sending ? "Đang gửi…" : "Gửi trả lời"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
