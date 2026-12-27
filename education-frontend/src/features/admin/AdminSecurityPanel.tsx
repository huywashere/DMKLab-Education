"use client";

import { useEffect, useState } from "react";
import { LockKeyhole, RefreshCw, ShieldAlert, ShieldCheck, TriangleAlert } from "@/components/icons";
import { api, type SecurityHealthReport } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";

const statusStyle = {
  PASS: { label: "Đạt", badge: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300", icon: ShieldCheck },
  WARN: { label: "Cảnh báo", badge: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300", icon: TriangleAlert },
  FAIL: { label: "Lỗi", badge: "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-300", icon: ShieldAlert },
} as const;

/**
 * Tab "Bảo vệ dữ liệu": kết quả tự kiểm tra cấu hình bảo mật của máy chủ (GET /admin/security/health).
 * Máy chủ chỉ trả trạng thái và mô tả, không trả giá trị bí mật nào.
 */
export function AdminSecurityPanel() {
  const [report, setReport] = useState<SecurityHealthReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const run = () => {
    setLoading(true);
    setError(null);
    api
      .getSecurityHealth()
      .then(setReport)
      .catch((err) => {
        setReport(null);
        setError(getErrorMessage(err, "Không chạy được kiểm tra bảo mật."));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let cancelled = false;
    api
      .getSecurityHealth()
      .then((r) => !cancelled && setReport(r))
      .catch((err) => !cancelled && setError(getErrorMessage(err, "Không chạy được kiểm tra bảo mật.")))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const scoreTone = !report
    ? "text-[#171717] dark:text-white"
    : report.failures > 0
      ? "text-rose-600"
      : report.warnings > 0
        ? "text-amber-600"
        : "text-emerald-600";

  return (
    <section className="min-h-[65vh] bg-white text-[#171717] dark:bg-[#111] dark:text-white" aria-label="Bảo vệ dữ liệu">
      <div className="flex flex-col gap-4 border-b border-[#e9e9e9] px-6 py-7 dark:border-[#292929] sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg border border-[#e9e9e9] dark:border-[#333]">
            <LockKeyhole className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Kiểm tra cấu hình bảo mật</h2>
            <p className="mt-0.5 text-sm text-[#777] dark:text-[#aaa]">
              Máy chủ tự kiểm tra khóa JWT, khóa nội bộ, CORS, tài khoản mẫu, quản trị viên, email, lưu trữ, SSO và Redis.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={run}
          disabled={loading}
          className="inline-flex h-9 shrink-0 items-center gap-2 self-start rounded-full bg-[#111] px-4 text-xs font-semibold text-white hover:bg-[#333] disabled:opacity-50 dark:bg-white dark:text-[#111] dark:hover:bg-[#ddd] sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          {loading ? "Đang kiểm tra..." : "Kiểm tra lại"}
        </button>
      </div>

      {error && (
        <div role="alert" className="border-b border-rose-200 bg-rose-50 px-6 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200 sm:px-8">
          {error}
        </div>
      )}

      <div className="grid border-b border-[#e9e9e9] dark:border-[#292929] sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Điểm cấu hình", value: report ? `${report.score} / 100` : "—", tone: scoreTone },
          { label: "Đạt", value: report ? String(report.passed) : "—", tone: "" },
          { label: "Cảnh báo", value: report ? String(report.warnings) : "—", tone: report?.warnings ? "text-amber-600" : "" },
          { label: "Lỗi", value: report ? String(report.failures) : "—", tone: report?.failures ? "text-rose-600" : "" },
        ].map((fact) => (
          <div key={fact.label} className="min-h-32 border-b border-r border-[#e9e9e9] p-6 dark:border-[#292929]">
            <span className="text-sm text-[#666] dark:text-[#bbb]">{fact.label}</span>
            <p className={`mt-6 text-3xl font-semibold tabular-nums tracking-tight ${fact.tone}`}>{fact.value}</p>
          </div>
        ))}
      </div>

      <div className="p-6 sm:p-8">
        {report && (
          <p className="mb-4 text-xs text-[#777] dark:text-[#aaa]">
            Kiểm tra lúc {new Date(report.checkedAt).toLocaleString("vi-VN")}. Không giá trị bí mật nào được gửi về trình duyệt.
          </p>
        )}
        {!report && loading && <p className="text-sm text-[#777]">Đang chạy kiểm tra trên máy chủ...</p>}
        {report && (
          <ul className="grid gap-3 md:grid-cols-2">
            {report.checks.map((check) => {
              const style = statusStyle[check.status];
              const Icon = style.icon;
              return (
                <li key={check.id} className="rounded-xl border border-[#e9e9e9] p-4 dark:border-[#333]">
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-sm font-medium">
                      <Icon className="h-4 w-4 shrink-0 text-[#777]" aria-hidden="true" />
                      {check.title}
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${style.badge}`}>{style.label}</span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-[#666] dark:text-[#bbb]">{check.detail}</p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
