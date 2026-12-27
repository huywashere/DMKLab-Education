"use client";

import { useCallback, useEffect, useState } from "react";
import { Database, RefreshCw, Shield } from "@/components/icons";
import { api, type BackendRateLimitStats } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";

type CacheStats = Awaited<ReturnType<typeof api.getCacheStats>>;

/** Chặn spam (rate limit) và bộ nhớ đệm: xem thống kê, gỡ chặn một khoá, xoá cache. Đặt dưới tab Bảo vệ dữ liệu. */
export function AdminOpsPanel({ onActivity }: { onActivity?: () => void }) {
  const [rate, setRate] = useState<BackendRateLimitStats | null>(null);
  const [cache, setCache] = useState<CacheStats>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [r, c] = await Promise.all([api.getRateLimitStats(), api.getCacheStats()]);
    setRate(r);
    setCache(c);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getRateLimitStats(), api.getCacheStats()]).then(([r, c]) => {
      if (!cancelled) { setRate(r); setCache(c); }
    });
    return () => { cancelled = true; };
  }, []);

  const act = async (fn: () => Promise<string>, fallback: string) => {
    setBusy(true);
    try {
      setNotice(await fn());
      await load();
      onActivity?.();
    } catch (err) {
      setNotice(getErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const blocked = rate?.activeBlockedDetails ?? [];

  return (
    <section className="grid gap-0 border-t border-[#e9e9e9] bg-white text-[#171717] dark:border-[#292929] dark:bg-[#111] dark:text-white lg:grid-cols-2" aria-label="Chặn spam và bộ nhớ đệm">
      <div className="border-b border-r border-[#e9e9e9] p-6 dark:border-[#292929] sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold"><Shield className="h-4 w-4" aria-hidden="true" /> Chặn spam (giới hạn tần suất)</h2>
          <button type="button" onClick={() => void load()} aria-label="Tải lại thống kê" className="grid h-8 w-8 place-items-center rounded-lg border border-[#e9e9e9] hover:bg-[#fafafa] dark:border-[#333] dark:hover:bg-[#1b1b1b]">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {rate ? (
          <>
            <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
              {[["Lượt kiểm tra", rate.totalChecked], ["Bị chặn", rate.totalThrottled], ["Đang bị chặn", rate.activeBlockedCount]].map(([k, v]) => (
                <div key={String(k)} className="rounded-lg border border-[#e9e9e9] p-3 dark:border-[#333]">
                  <dt className="text-[11px] text-[#777] dark:text-[#aaa]">{k}</dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums">{Number(v).toLocaleString("vi-VN")}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-[#777] dark:text-[#aaa]">Lưu ở: {rate.storageType || (rate.redisConnected ? "Redis" : "bộ nhớ máy chủ")}</p>
            {blocked.length === 0 ? (
              <p className="mt-4 text-sm text-[#777] dark:text-[#aaa]">Không có IP hay tài khoản nào đang bị chặn.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#e9e9e9] rounded-lg border border-[#e9e9e9] dark:divide-[#333] dark:border-[#333]">
                {blocked.map((b) => (
                  <li key={b.key} className="flex items-center justify-between gap-3 p-3 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-mono" title={b.key}>{b.key}</p>
                      <p className="text-[#777] dark:text-[#aaa]">{b.attempts}/{b.limit} lượt · còn {b.remainingSeconds}s</p>
                    </div>
                    <button type="button" disabled={busy} onClick={() => act(() => api.unblockRateLimitKey(b.key), "Không gỡ chặn được.")} className="shrink-0 rounded-full border border-[#e9e9e9] px-3 py-1 font-semibold hover:bg-[#fafafa] disabled:opacity-50 dark:border-[#333] dark:hover:bg-[#1b1b1b]">
                      Gỡ chặn
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="mt-4 text-sm text-[#777]">Chưa tải được thống kê.</p>
        )}
      </div>

      <div className="border-b border-[#e9e9e9] p-6 dark:border-[#292929] sm:p-8">
        <h2 className="flex items-center gap-2 text-base font-semibold"><Database className="h-4 w-4" aria-hidden="true" /> Bộ nhớ đệm</h2>
        {cache ? (
          <>
            <p className="mt-4 text-sm">{cache.cacheType}</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {cache.activeNamespaces.map((ns) => (
                <li key={ns}>
                  <button type="button" disabled={busy} onClick={() => act(() => api.clearServerCache(ns), "Không xoá được cache.")} title={`Xoá cache ${ns}`} className="rounded-full border border-[#e9e9e9] px-3 py-1 font-mono text-[11px] hover:bg-[#fafafa] disabled:opacity-50 dark:border-[#333] dark:hover:bg-[#1b1b1b]">
                    {ns}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-[#777] dark:text-[#aaa]">Bấm một mục để xoá riêng mục đó. Dùng khi sửa dữ liệu trực tiếp trong DB mà web chưa cập nhật.</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => { if (confirm("Xoá toàn bộ cache? Vài giây đầu web sẽ chậm hơn vì phải tải lại từ DB.")) void act(() => api.clearServerCache("all"), "Không xoá được cache."); }}
              className="mt-4 rounded-full bg-[#111] px-4 py-2 text-xs font-semibold text-white hover:bg-[#333] disabled:opacity-50 dark:bg-white dark:text-[#111]"
            >
              Xoá toàn bộ cache
            </button>
          </>
        ) : (
          <p className="mt-4 text-sm text-[#777]">Chưa tải được trạng thái cache.</p>
        )}
        {notice && <p role="status" className="mt-4 text-xs font-medium text-emerald-700 dark:text-emerald-400">{notice}</p>}
      </div>
    </section>
  );
}
