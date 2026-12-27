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
    <main className="min-h-screen bg-[#FBFAF3] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg bg-white rounded-[28px] ring-1 ring-[#1D2540]/10 p-8 text-sm leading-relaxed text-[#1D2540]/85 space-y-4">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#5146C9] dark:text-[#B4ACF7]">DMKLab · Phụ huynh</p>
        <h1 className="text-2xl font-bold tracking-[-0.015em] text-[#1D2540]">Xác nhận của phụ huynh</h1>

        {state.kind === "loading" && (
          <p className="flex items-center gap-3">
            <Loader size={24} label="Đang tải thông tin" />
            Đang tải thông tin...
          </p>
        )}

        {state.kind === "error" && (
          <p role="alert" className="p-4 rounded-2xl bg-[#FCE4DB] text-[#8A3A22]">
            {state.message}
          </p>
        )}

        {state.kind === "done" && (
          <p role="status" className="p-4 rounded-2xl bg-[#DDF0E9] text-[#1F5B48]">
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
                className="flex-1 min-h-12 rounded-full bg-[#CC4A25] hover:bg-[#B53F1E] text-white font-bold cursor-pointer disabled:opacity-50"
              >
                Đồng ý cho con học
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => decide(false)}
                className="flex-1 min-h-12 rounded-full ring-1 ring-[#1D2540]/20 text-[#1D2540] hover:bg-[#FBFAF3] font-semibold cursor-pointer disabled:opacity-50"
              >
                Không đồng ý
              </button>
            </div>
          </>
        )}

        <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#B8431F] hover:underline">
          Về trang chủ DMKLab
        </Link>
      </div>
    </main>
  );
}
