"use client";

import React, { useState } from "react";
import { useBookmarks, type ReviewItem } from "@/lib/bookmarks/BookmarksContext";
import { REVIEW_STEPS_DAYS, whyWrongPrompt } from "@/lib/bookmarks/study-data";
import { PASTEL, EYEBROW, HEADING, CORAL_BTN, CORAL_OUTLINE } from "./home/pastel";

/**
 * "Cần ôn lại": các câu trắc nghiệm em làm sai, ôn từng câu ngay trên bảng điều khiển.
 * Đúng thì câu đó hẹn ôn lại sau 1, 3, 7 ngày rồi bỏ khỏi danh sách; sai thì ôn lại vào ngày mai.
 */
export function ReviewQueue({ onAskTutor }: { onAskTutor: (draft: string) => void }) {
  const { reviews, answerReviewItem, isSynced } = useBookmarks();
  // Mốc thời gian lấy một lần khi mở trang, để danh sách không nhảy khi em đang ôn.
  const [now] = useState(() => Date.now());
  // Câu đang ôn và lựa chọn của em; giữ bản chụp vì trả lời xong câu đó rời khỏi danh sách đến hạn.
  const [current, setCurrent] = useState<{ item: ReviewItem; chosen?: string; correct?: boolean } | null>(null);

  const due = reviews.filter((r) => r.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt);
  const later = reviews.length - due.length;
  const next = due.find((r) => r.id !== current?.item.id);
  const shown = current ?? (due[0] ? { item: due[0] } : null);

  const choose = (key: string) => {
    if (!shown || shown.chosen) return;
    const correct = answerReviewItem(shown.item.id, key);
    setCurrent({ item: { ...shown.item, lastChosen: key }, chosen: key, correct });
  };

  return (
    <section aria-labelledby="review-heading" className="rounded-[28px] bg-white dark:bg-[#0F1A2E] ring-1 ring-[#1D2540]/10 dark:ring-white/10 p-5 sm:p-7 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={EYEBROW}>Cần ôn lại</p>
          <h2 id="review-heading" className={`${HEADING} text-xl sm:text-2xl mt-1`}>
            {due.length > 0 ? `${due.length} câu cần ôn hôm nay` : "Hôm nay em không còn câu nào cần ôn"}
          </h2>
          <p className="text-sm text-[#1D2540]/60 dark:text-slate-400 mt-1">
            {reviews.length === 0
              ? "Làm trắc nghiệm ở mỗi bài, câu nào sai sẽ hiện ở đây để em ôn lại."
              : later > 0
                ? `${later} câu khác sẽ ôn lại vào những ngày tới.`
                : "Trả lời đúng ở các lần ôn sau 1, 3 và 7 ngày là câu đó được bỏ khỏi danh sách."}
            {!isSynced && reviews.length > 0 ? " Đăng nhập để giữ danh sách này trên mọi máy." : ""}
          </p>
        </div>
      </div>

      {shown && (
        <div className="rounded-3xl bg-[#FBFAF3] dark:bg-white/[0.03] ring-1 ring-[#1D2540]/8 dark:ring-white/10 p-4 sm:p-5 space-y-4">
          <p className="text-xs font-semibold text-[#1D2540]/60 dark:text-slate-400">{shown.item.lessonTitle}</p>
          <h3 className="font-bold text-base leading-snug text-[#1D2540] dark:text-white text-pretty">{shown.item.question}</h3>
          <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Chọn đáp án">
            {shown.item.options.map((o) => {
              const picked = shown.chosen === o.key;
              const reveal = Boolean(shown.chosen);
              const tone =
                reveal && o.key === shown.item.correctAnswer
                  ? `${PASTEL[3].card} ${PASTEL[3].ink} ring-2 ring-[#2F8F6F] dark:ring-[#7FD3B4]`
                  : reveal && picked
                    ? `${PASTEL[2].card} ${PASTEL[2].ink} ring-2 ring-[#CC4A25] dark:ring-[#FF9C7F]`
                    : "bg-white dark:bg-white/5 text-[#1D2540] dark:text-white ring-[#1D2540]/10 dark:ring-white/10 hover:ring-[#1D2540]/40";
              return (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => choose(o.key)}
                  disabled={reveal}
                  aria-pressed={picked}
                  className={`flex min-h-12 items-center gap-3 rounded-2xl px-4 py-2 text-left text-sm ring-1 transition-colors cursor-pointer disabled:cursor-default ${tone}`}
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#1D2540]/5 dark:bg-white/10 text-xs font-bold">{o.key}</span>
                  <span>{o.text}</span>
                </button>
              );
            })}
          </div>

          {shown.chosen && (
            <div role="status" className="space-y-3">
              <p className={`rounded-2xl p-4 text-sm leading-relaxed ${shown.correct ? `${PASTEL[3].card} ${PASTEL[3].ink}` : `${PASTEL[2].card} ${PASTEL[2].ink}`}`}>
                <strong>
                  {shown.correct
                    ? shown.item.streak >= REVIEW_STEPS_DAYS.length
                      ? "Đúng rồi! Em đã thuộc câu này, câu này được bỏ khỏi danh sách ôn."
                      : `Đúng rồi! Câu này sẽ ôn lại sau ${REVIEW_STEPS_DAYS[shown.item.streak]} ngày.`
                    : `Chưa đúng, đáp án là ${shown.item.correctAnswer}. Ngày mai em ôn lại câu này nhé.`}
                </strong>
                {shown.item.explanation ? <span className="block mt-1">{shown.item.explanation}</span> : null}
              </p>
              <div className="flex flex-wrap gap-2">
                {!shown.correct && (
                  <button type="button" onClick={() => onAskTutor(whyWrongPrompt(shown.item))} className={`group ${CORAL_OUTLINE} h-11`}>
                    Hỏi gia sư vì sao sai →
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCurrent(next ? { item: next } : null)}
                  className={`${CORAL_BTN} h-11`}
                >
                  {next ? "Câu tiếp theo" : "Xong lượt ôn"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
