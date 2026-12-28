"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

// Địa chỉ live gateway, ví dụ wss://dmklab.edu.vn/ws. Để trống (như bản trên Vercel) thì tắt hẳn tính năng này.
const WS_URL = process.env.NEXT_PUBLIC_LIVE_GATEWAY_WS || "";

/**
 * Kết nối live gateway khi đang mở một bài học:
 * - `activeStudents`: số học sinh (đã đăng nhập) đang mở bài này, tính cả em.
 * - `sendHeartbeat`: gửi vị trí xem video qua WebSocket; gateway gom lại và ghi về backend mỗi phút.
 *   Trả false khi chưa kết nối (chưa đăng nhập, gateway tắt, mất mạng) để trang lưu qua REST như cũ.
 */
export function useLiveLesson(lessonId: string) {
  const [presence, setPresence] = useState({ lessonId: "", count: 0 });
  const wsRef = useRef<WebSocket | null>(null);
  const readyRef = useRef(false);
  const lessonRef = useRef(lessonId);

  useEffect(() => {
    if (!WS_URL) return;
    let stopped = false;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const connect = async () => {
      if (stopped) return;
      const token = api.getToken() ?? ((await api.restoreSession()) ? api.getToken() : null);
      if (stopped || !token) return; // khách chưa đăng nhập: không có phần realtime

      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;
      // Token gửi trong tin đầu tiên, không đặt trên URL để không lọt vào log của nginx.
      ws.onopen = () => ws.send(JSON.stringify({ type: "AUTH", token }));
      ws.onmessage = (e) => {
        // Gateway có thể gộp nhiều tin vào một khung, mỗi tin một dòng.
        for (const line of String(e.data).split("\n")) {
          let msg: { type?: string; lessonId?: string; activeStudents?: number };
          try {
            msg = JSON.parse(line);
          } catch {
            continue;
          }
          if (msg.type === "AUTH_OK") {
            readyRef.current = true;
            retry = 0;
            ws.send(JSON.stringify({ type: "JOIN_ROOM", lessonId: lessonRef.current }));
          } else if (msg.type === "ROOM_PRESENCE" && msg.lessonId) {
            setPresence({ lessonId: msg.lessonId, count: msg.activeStudents ?? 0 });
          }
        }
      };
      ws.onclose = (e) => {
        readyRef.current = false;
        wsRef.current = null;
        setPresence({ lessonId: "", count: 0 });
        if (stopped) return;
        // 4401: token bị từ chối, làm mới trước khi thử lại. Còn lại (token hết hạn, rớt mạng): thử lại chậm dần, tối đa 30 giây.
        if (e.code === 4401) void api.restoreSession(true);
        timer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry++));
      };
    };

    void connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      readyRef.current = false;
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, []);

  // Đổi bài trong danh sách: chuyển phòng trên kết nối đang có.
  useEffect(() => {
    lessonRef.current = lessonId;
    if (readyRef.current) wsRef.current?.send(JSON.stringify({ type: "JOIN_ROOM", lessonId }));
  }, [lessonId]);

  const sendHeartbeat = useCallback((positionSeconds: number) => {
    const ws = wsRef.current;
    if (!readyRef.current || !ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify({ type: "HEARTBEAT", lessonId: lessonRef.current, positionSeconds }));
    return true;
  }, []);

  return { activeStudents: presence.lessonId === lessonId ? presence.count : 0, sendHeartbeat };
}
