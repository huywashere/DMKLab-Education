"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Loader } from "@/components/ui/Loader";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ask"; token: string; fullName: string; username: string }
  | { kind: "done"; message: string };

/**
 * Phụ huynh mở link trong email để đồng ý hoặc từ chối việc DMKLab xử lý dữ liệu của con
 * (Nghị định 13/2023/NĐ-CP, trẻ em dưới 16 tuổi). Link dùng một lần, hết hạn sau 7 ngày.
 */
export default function ParentConsentPage() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = async () => {
      const token = new URLSearchParams(window.location.search).get("token");
      if (!token) throw new Error("Link xác nhận không đầy đủ. Vui lòng mở lại link trong email.");
      const info = await api.getConsentRequest(token);
      setState({ kind: "ask", token, fullName: info.fullName, username: info.username });
    };
    load().catch((err: Error) => setState({ kind: "error", message: err.message }));
  }, []);

  const decide = async (approve: boolean) => {
    if (state.kind !== "ask") return;
    setBusy(true);
    try {
      setState({ kind: "done", message: await api.decideConsent(state.token, approve) });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error ? err.message : "Không ghi nhận được lựa chọn." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F7F8FA] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-sm text-slate-700 space-y-4">
        <h1 className="text-xl font-black text-[#1D2540]">Xác nhận của phụ huynh</h1>

        {state.kind === "loading" && (
          <p className="flex items-center gap-3">
            <Loader size={24} label="Đang tải thông tin" />
            Đang tải thông tin...
          </p>
        )}

        {state.kind === "error" && (
          <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">
            {state.message}
          </p>
        )}

        {state.kind === "done" && (
          <p role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800">
            {state.message}
          </p>
        )}

        {state.kind === "ask" && (
          <>
            <p>
              Học sinh <strong>{state.fullName}</strong> (tên đăng nhập <strong>{state.username}</strong>) đã tạo tài khoản
              học tập trên DMKLab và ghi email của Quý phụ huynh.
            </p>
            <p>
              Để con học, DMKLab lưu họ tên, email, tiến độ học và nội dung con trò chuyện với gia sư AI. Dữ liệu chỉ dùng để
              phục vụ việc học; Quý phụ huynh có thể yêu cầu tải về hoặc xoá bất cứ lúc nào từ trang hồ sơ của con.
            </p>
            <p>Nếu Quý phụ huynh không biết về tài khoản này, xin chọn &quot;Không đồng ý&quot;: tài khoản sẽ bị khoá ngay.</p>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => decide(true)}
                className="flex-1 min-h-11 rounded-full bg-[#5146C9] hover:bg-[#4239A8] text-white font-extrabold cursor-pointer disabled:opacity-50"
              >
                Đồng ý cho con học
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => decide(false)}
                className="flex-1 min-h-11 rounded-full border border-rose-300 text-rose-700 hover:bg-rose-50 font-bold cursor-pointer disabled:opacity-50"
              >
                Không đồng ý
              </button>
            </div>
          </>
        )}

        <Link href="/" className="inline-flex min-h-11 items-center text-xs font-bold text-[#5146C9] hover:underline">
          Về trang chủ DMKLab
        </Link>
      </div>
    </main>
  );
}
