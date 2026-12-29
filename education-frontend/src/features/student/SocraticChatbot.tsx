"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChatMessage, User } from "@/types";
import { AiTutorMascot } from "./home/AiTutorMascot";
import {
  PiArrowUpBold,
  PiXBold,
  PiImageBold,
  PiSparkleBold,
  PiCaretDownBold,
  PiCheckBold,
} from "react-icons/pi";
import { motion, AnimatePresence } from "framer-motion";
import { api, ApiError } from "@/lib/api";
import { renderFormattedContent } from "./chatFormatting";
import { Trash2 } from "@/components/icons";

// Lời hỏi han linh vật thỉnh thoảng nói (bong bóng cạnh nút gia sư). Bấm vào thì mở chat và câu hỏi thành tin nhắn đầu.
const NUDGES = [
  "Hôm nay em học có mệt không? Có bài nào khó cứ hỏi thầy/cô nhé.",
  "Em đang ôn môn gì đó? Kể thầy/cô nghe với.",
  "Có bài tập nào làm em bí không? Chụp đề gửi thầy/cô xem cùng nha.",
  "Tuần này em có bài kiểm tra nào không? Mình ôn cùng nhau nhé.",
  "Học lâu rồi, em nghỉ tay uống nước chưa?",
  "Bài hôm nay em hiểu tới đâu rồi? Chỗ nào chưa rõ thầy/cô giảng lại.",
  "Có công thức nào em hay quên không? Hỏi thầy/cô liền nha.",
  "Hôm nay em đã học được điều gì mới? Kể thầy/cô một điều thôi cũng được.",
  "Em thấy môn nào khó nhất dạo này? Mình chia nhỏ ra học dần nhé.",
  "Có bài nào em làm sai mà chưa hiểu vì sao không? Gửi thầy/cô xem cùng.",
  "Em muốn thầy/cô ra thử một câu luyện tập nhỏ không?",
  "Sắp thi rồi phải không em? Thầy/cô lên lịch ôn cùng em nhé.",
  "Có từ hay khái niệm nào em đọc mà chưa hiểu không?",
  "Hôm nay em muốn ôn Toán, Văn hay Tiếng Anh?",
  "Em có cần thầy/cô tóm tắt lại bài vừa học trong vài dòng không?",
  "Bài tập về nhà hôm nay nhiều không em? Bài nào khó cứ hỏi nhé.",
  "Em thử giải thích lại bài vừa học cho thầy/cô nghe xem nào?",
  "Có dạng bài nào em hay nhầm không? Mình luyện riêng dạng đó nhé.",
  "Em đang đặt mục tiêu gì cho tuần này? Thầy/cô giúp em chia nhỏ ra.",
  "Học xong một bài rồi, em có muốn làm vài câu trắc nghiệm kiểm tra lại không?",
];
const NUDGE_OFF_KEY = "dmk-tutor-nudge-off";

interface SocraticChatbotProps {
  /** null khi chưa đăng nhập: khách vẫn hỏi được nhưng giới hạn câu/ngày và không lưu lịch sử. */
  currentUser: User | null;
  isOpen: boolean;
  onClose: () => void;
  onOpen?: () => void;
  /** Mở trang đăng nhập khi khách đã hết lượt hỏi trong ngày. */
  onRequireLogin?: () => void;
  activeLessonTitle?: string;
  /** Id bài học đang xem: gửi kèm để gia sư tìm tài liệu đúng bài/môn. */
  activeLessonId?: string;
  activeSubject?: string;
  activeBookTitle?: string;
  activeChapterTitle?: string;
  onNavigateToLesson?: (lessonId: string) => void;
  /** Câu hỏi soạn sẵn: điền vào ô nhập khi khung chat mở (học sinh sửa rồi tự bấm gửi). */
  draftPrompt?: string;
  onDraftConsumed?: () => void;
}

// Nhắc học sinh không gửi thông tin cá nhân (chỉ cảnh báo, không chặn).
const piiWarningFor = (text: string): string | null => {
  if (/(\+84|0)(3|5|7|8|9)[0-9]{7,}/.test(text)) return "Em đừng gửi số điện thoại cá nhân vào đây nhé.";
  if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text)) return "Em đừng gửi địa chỉ email cá nhân vào đây nhé.";
  if (/\b[0-9]{9,12}\b/.test(text)) return "Có vẻ đây là số định danh (CCCD). Em đừng chia sẻ số này nhé.";
  return null;
};

// Gia sư DMKLab là luồng sư phạm, tìm tài liệu và tự chọn model của backend.
// Một model tự host thật, nếu được cấu hình sau này, xuất hiện riêng với nhãn "Model DMKLab tự host".
// Các model còn lại có tên dễ hiểu cho học sinh thay vì tên kỹ thuật.
const DEFAULT_TUTOR_LABEL = "Gia sư DMKLab";
const MODEL_LABELS: Record<string, string> = {
  dmklab: "Model DMKLab tự host",
  gemini: "Gia sư 1",
  gemini35: "Gia sư 2",
  groq: "Gia sư 3",
  qwen: "Gia sư 4",
  openai: "Gia sư 5",
};
const MODEL_ORDER = Object.keys(MODEL_LABELS);
const modelRank = (id: string) => (MODEL_ORDER.includes(id) ? MODEL_ORDER.indexOf(id) : MODEL_ORDER.length);
// Dùng khi chưa tải được danh sách từ máy chủ (token hết hạn, mạng chậm). Model nào không bật thì máy chủ tự chọn model khác.
// shortcut: danh sách viết tay, phải sửa cùng application.yml khi thêm/bớt model.
const FALLBACK_MODELS = [
  { id: "gemini", model: "gemini-2.5-flash", vision: true },
  { id: "gemini35", model: "gemini-3.5-flash", vision: true },
  { id: "groq", model: "openai/gpt-oss-120b", vision: false },
  { id: "qwen", model: "qwen/qwen3.8-27b", vision: false },
];
// Máy chủ nhận tối đa khoảng 2 MB; ảnh được thu nhỏ trước khi gửi nên hiếm khi chạm mức này.
const MAX_IMAGE_CHARS = 2_900_000;

/** Thu nhỏ ảnh (cạnh dài tối đa 1600px) và chuyển sang JPEG để gửi nhanh, tốn ít token. */
async function compressImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#fff"; // ảnh PNG trong suốt không bị nền đen khi sang JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** Khung hỏi đáp với gia sư AI: tin nhắn, ô hỏi, đính kèm ảnh đề bài và chọn model. */
export const SocraticChatbot: React.FC<SocraticChatbotProps> = ({
  currentUser,
  isOpen,
  onClose,
  onOpen,
  onRequireLogin,
  activeLessonTitle,
  activeLessonId,
  activeSubject,
  activeBookTitle,
  activeChapterTitle,
  draftPrompt,
  onDraftConsumed,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      // Báo trước: thầy cô quản trị đọc được câu hỏi của tài khoản đã đăng nhập (để trả lời thêm).
      content: `Chào ${currentUser?.fullName || "em"}! Em gửi câu hỏi hoặc chụp ảnh đề bài, thầy/cô sẽ giải từng bước và ghi rõ đáp án.${
        currentUser ? " Thầy cô trên lớp có thể xem câu hỏi của em để giải đáp thêm." : ""
      }`,
      timestamp: "",
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const replySeq = useRef(0);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [alert, setAlert] = useState<string | null>(null);
  const [models, setModels] = useState<{ id: string; model: string; vision: boolean }[]>(FALLBACK_MODELS);
  const [preferredModel, setPreferredModel] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loginPrompt, setLoginPrompt] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Bấm ra ngoài menu chọn gia sư thì đóng menu.
  useEffect(() => {
    if (!pickerOpen) return;
    const close = (e: PointerEvent) => {
      if (!pickerRef.current?.contains(e.target as Node)) setPickerOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [pickerOpen]);

  const context = activeChapterTitle
    ? `${activeBookTitle ? activeBookTitle + " - " : ""}${activeChapterTitle}`
    : activeLessonTitle;
  const piiWarning = piiWarningFor(input);

  // Điền câu hỏi soạn sẵn (ví dụ từ nút "Hỏi AI về đoạn này" trong video) khi khung chat mở.
  // Đặt state ngay lúc render (cách React khuyên) thay vì trong effect để không render thừa một lượt.
  const [filledDraft, setFilledDraft] = useState<string | null>(null);
  if (isOpen && draftPrompt && draftPrompt !== filledDraft) {
    setFilledDraft(draftPrompt);
    setInput(draftPrompt);
  } else if (!draftPrompt && filledDraft !== null) {
    setFilledDraft(null); // cha đã xoá bản nháp: lần sau hỏi lại đúng câu đó vẫn điền được
  }
  useEffect(() => {
    if (!isOpen || !draftPrompt) return;
    onDraftConsumed?.();
    inputRef.current?.focus();
  }, [isOpen, draftPrompt, onDraftConsumed]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  // Khung chat đóng: cứ ~6s đầu rồi mỗi ~40s, linh vật hỏi han một câu ngẫu nhiên trong 9s. Bấm × thì im đến hết phiên trình duyệt.
  const [nudge, setNudge] = useState<string | null>(null);
  const hasLauncher = Boolean(onOpen);
  useEffect(() => {
    if (isOpen || !hasLauncher) return;
    let last = -1;
    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      if (sessionStorage.getItem(NUDGE_OFF_KEY)) return;
      let i = Math.floor(Math.random() * NUDGES.length);
      if (i === last) i = (i + 1) % NUDGES.length;
      last = i;
      setNudge(NUDGES[i]);
      timer = setTimeout(hide, 9000);
    };
    const hide = () => {
      setNudge(null);
      timer = setTimeout(show, 30000);
    };
    timer = setTimeout(show, 6000);
    return () => {
      clearTimeout(timer);
      setNudge(null);
    };
  }, [isOpen, hasLauncher]);

  const answerNudge = () => {
    if (nudge) {
      setMessages((prev) => [...prev, { id: `nudge-${Date.now()}`, role: "assistant", content: nudge, timestamp: "" }]);
    }
    setNudge(null);
    onOpen?.();
  };
  // Xoá cuộc trò chuyện: tài khoản thì máy chủ mở phiên mới rỗng (để AI không đọc lại tin cũ); khách chỉ có tin trên máy.
  const hasChat = messages.some((m) => m.id !== "welcome");
  const clearChat = async () => {
    if (isTyping || !hasChat) return;
    if (!window.confirm("Xoá toàn bộ cuộc trò chuyện này? Em sẽ bắt đầu lại từ đầu.")) return;
    try {
      if (currentUser) setSessionId(await api.startNewLearningSession());
      setMessages((prev) => [prev[0]]);
      setInput("");
      setImage(null);
      setAlert(null);
    } catch (err) {
      setAlert(err instanceof Error ? err.message : "Chưa xoá được cuộc trò chuyện, em thử lại nhé.");
    }
  };

  const dismissNudge = () => {
    sessionStorage.setItem(NUDGE_OFF_KEY, "1");
    setNudge(null);
  };

  // Học sinh đã đăng nhập: mở khung chat thì tải lại phiên gần nhất, gồm cả câu trả lời của thầy/cô từ trang quản trị.
  const userId = currentUser?.id;
  const historyLoadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen || !userId || historyLoadedFor.current === userId) return;
    let alive = true;
    api.getLatestLearningSession().then(({ sessionId: sid, messages: saved }) => {
      if (!alive) return;
      historyLoadedFor.current = userId;
      if (!sid || saved.length === 0) return;
      setSessionId(sid);
      // Chỉ chèn khi em chưa gửi gì trong lần mở này, để không xáo trộn tin đang có.
      // Lịch sử nằm giữa lời chào và câu hỏi han (nếu có) để câu hỏi han vẫn là tin mới nhất.
      setMessages((prev) =>
        prev.some((m) => m.role === "user")
          ? prev
          : [
              prev[0],
              ...saved.map((m) => ({
                id: m.id,
                role: m.senderRole === "USER" ? ("user" as const) : ("assistant" as const),
                fromTeacher: m.senderRole === "TEACHER",
                content: m.content,
                timestamp: new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              })),
              ...prev.slice(1),
            ]
      );
    });
    return () => {
      alive = false;
    };
  }, [isOpen, userId]);

  // Danh sách model đang bật trên máy chủ (khách cũng xem được). Tải lại khi đăng nhập/đăng xuất.
  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    api.getAiModels().then((list) => {
      if (alive) setModels(list.length > 0 ? [...list].sort((a, b) => modelRank(a.id) - modelRank(b.id)) : FALLBACK_MODELS);
    });
    return () => {
      alive = false;
    };
  }, [isOpen, userId]);

  const chosen = models.find((m) => m.id === preferredModel);
  const labelForModel = (model: string) => {
    const entry = [...models, ...FALLBACK_MODELS].find((m) => m.model === model);
    return entry ? MODEL_LABELS[entry.id] ?? entry.id : "gia sư AI";
  };
  const visionNote =
    image && chosen && !chosen.vision ? `${MODEL_LABELS[chosen.id] ?? chosen.id} không đọc được ảnh, câu này sẽ do gia sư khác trả lời.` : null;

  const handlePickImage = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif|heic|heif)$/i.test(file.type)) {
      setAlert("Em chỉ gửi được ảnh (PNG, JPG, WEBP) thôi nhé.");
      return;
    }
    try {
      const dataUrl = await compressImage(file);
      if (dataUrl.length > MAX_IMAGE_CHARS) {
        setAlert("Ảnh quá lớn, em chụp gần hơn hoặc cắt bớt ảnh nhé.");
        return;
      }
      setImage(dataUrl);
      setAlert(null);
      inputRef.current?.focus();
    } catch {
      setAlert("Không đọc được ảnh này, em thử ảnh khác nhé.");
    }
  };

  const handleSend = async (textToSend?: string) => {
    const attached = textToSend === undefined ? image : null;
    const text = (textToSend ?? input).trim() || (attached ? "Thầy xem giúp em bài trong ảnh này với ạ." : "");
    if (!text || isTyping) return;

    // Khách chưa đăng nhập vẫn hỏi được (máy chủ giới hạn theo ngày, không lưu lịch sử): gửi kèm vài tin gần nhất làm ngữ cảnh.
    const guestHistory = currentUser
      ? undefined
      : messages
          .filter((m) => m.id !== "welcome" && m.content.trim())
          .slice(-10)
          .map((m) => ({ role: m.role === "assistant" ? ("assistant" as const) : ("user" as const), content: m.content.slice(0, 2000) }));

    const time = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", content: text, timestamp: time(), imageUrl: attached ?? undefined },
    ]);
    setInput("");
    setImage(null);
    setAlert(null);
    setIsTyping(true);

    // Em trả lời câu hỏi han của linh vật: máy chủ không biết câu hỏi đó (chỉ hiện trên máy), nên gửi kèm để gia sư hiểu đúng ý.
    // Khách đã có câu hỏi han trong guestHistory nên không cần.
    const lastMsg = messages[messages.length - 1];
    const sendText =
      currentUser && lastMsg?.id.startsWith("nudge-") && text.length < 1800 ? `(Em trả lời câu thầy/cô hỏi: "${lastMsg.content}")\n${text}` : text;

    // Câu trả lời hiện dần vào một tin nháp, xong thì thay bằng tin đầy đủ (gợi ý, đáp án, model).
    const replyId = `a-stream-${++replySeq.current}`;
    let draft = "";
    const showDraft = (content: string) =>
      setMessages((prev) =>
        prev.some((m) => m.id === replyId)
          ? prev.map((m) => (m.id === replyId ? { ...m, content } : m))
          : [...prev, { id: replyId, role: "assistant", content, timestamp: time() }]
      );
    const dropDraft = () => setMessages((prev) => prev.filter((m) => m.id !== replyId));

    try {
      const res = await api.sendLearningChat(sendText, activeLessonId, sessionId, {
        mode: "SOLVE",
        gradeLevel: currentUser?.gradeLevel || undefined,
        contextLessonTitle: context,
        contextSubject: activeSubject,
        preferredModel: preferredModel || undefined,
        imageDataUrl: attached ?? undefined,
        history: guestHistory,
        onDelta: (t) => showDraft((draft += t)),
        onReset: () => {
          draft = "";
          dropDraft();
        },
      });
      if (res.sessionId) setSessionId(res.sessionId);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== replyId),
        {
          id: replyId,
          role: "assistant",
          content: res.reply,
          timestamp: time(),
          stepByStepHints: res.stepByStepHints,
          finalAnswer: res.finalAnswer,
          quickReplies: res.quickReplies,
          engine: res.engine,
          model: res.model,
        },
      ]);
    } catch (err: unknown) {
      dropDraft();
      // Khách hết lượt trong ngày: hiện nút đăng nhập cạnh thông báo.
      setLoginPrompt(!currentUser && err instanceof ApiError && err.status === 429);
      // 400: câu hỏi không hợp lệ; 429: hết lượt hoặc gửi quá nhanh. Lỗi khác: mạng/máy chủ.
      setAlert(
        err instanceof ApiError && (err.status === 400 || err.status === 429)
          ? err.message
          : "Gia sư chưa trả lời được (mạng hoặc máy chủ đang bận). Em thử gửi lại sau ít phút nhé."
      );
    } finally {
      setIsTyping(false);
    }
  };

  if (!isOpen) {
    if (!onOpen) return null;
    return (
      // Điện thoại đã có nút "Gia sư AI" ở thanh dưới nên nút nổi chỉ hiện từ md; lời hỏi han thì hiện ở mọi màn hình,
      // trên điện thoại nằm ngay trên thanh dưới.
      <div className="dmk-ai-tutor-trigger fixed bottom-[76px] right-4 z-40">
        <AnimatePresence>
          {nudge && (
            <motion.div
              key={nudge}
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.2 }}
              role="status"
              className="absolute bottom-0 right-0 md:bottom-10 md:right-full md:mr-1 w-[min(16rem,calc(100vw-2rem))] rounded-2xl rounded-br-md bg-white p-3 pr-9 text-sm text-[#1D2540] shadow-[0_14px_36px_-14px_rgba(29,37,64,0.4)] ring-1 ring-black/5 dark:bg-[#15253B] dark:text-white dark:ring-white/10"
            >
              <button type="button" onClick={answerNudge} className="block text-left font-medium leading-snug cursor-pointer">
                {nudge}
                <span className="mt-1.5 block text-xs font-bold text-[#CC4A25] dark:text-[#FF8A65]">Trả lời gia sư →</span>
              </button>
              <button
                type="button"
                onClick={dismissNudge}
                aria-label="Tắt lời hỏi han của gia sư"
                title="Tắt lời hỏi han"
                className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 cursor-pointer"
              >
                <PiXBold className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <motion.button
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          onClick={onOpen}
          className="group hidden md:flex w-20 flex-col items-center justify-center gap-0.5 rounded-xl p-1 text-[#111111] transition dark:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23876A]"
          title="Hỏi gia sư AI"
          aria-label="Mở gia sư AI"
        >
          <AiTutorMascot className="!h-14 !w-14" />
          <span className="pointer-events-none whitespace-nowrap rounded-full bg-white/95 px-2 py-1 text-[11px] font-semibold shadow-sm opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:opacity-100 dark:bg-[#15253B] -translate-y-1">
            Hỏi gia sư
          </span>
        </motion.button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      role="dialog"
      aria-label="Gia sư AI"
      className="fixed bottom-4 sm:bottom-6 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[420px] h-[600px] max-h-[calc(100vh-4.5rem)] bg-white dark:bg-[#0B1120] text-[#111111] dark:text-slate-100 rounded-3xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.25)] border border-[#EBEBEB] dark:border-slate-800 flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 flex items-center gap-3 border-b border-[#EBEBEB] dark:border-slate-800 shrink-0">
        <span className="w-9 h-9 rounded-full bg-[#111111] dark:bg-white text-white dark:text-[#111111] grid place-items-center shrink-0">
          <AiTutorMascot className="!h-7 !w-7" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Gia sư AI</p>
          <p className="text-xs text-[#6B6B6B] dark:text-slate-400 truncate" title={context}>
            {context ? `Đang hỏi về: ${context}` : "Giải từng bước, có đáp án"}
          </p>
        </div>
        <button
          type="button"
          onClick={clearChat}
          disabled={!hasChat || isTyping}
          className="w-9 h-9 rounded-full grid place-items-center text-[#6B6B6B] hover:text-[#B8431F] hover:bg-[#FCE4DB] dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[#6B6B6B]"
          title="Xoá cuộc trò chuyện"
          aria-label="Xoá cuộc trò chuyện"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full grid place-items-center text-[#6B6B6B] hover:text-[#111111] hover:bg-[#F3F3F3] dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer"
          title="Đóng"
          aria-label="Đóng gia sư AI"
        >
          <PiXBold className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3" aria-live="polite" aria-busy={isTyping}>
        {messages.map((m) => {
          const isBot = m.role === "assistant";
          return (
            <div key={m.id} className={`flex ${isBot ? "justify-start" : "justify-end"}`}>
              <div
                className={`max-w-[85%] px-3.5 py-2.5 text-sm leading-relaxed space-y-2 ${
                  m.fromTeacher
                    ? "rounded-[18px] rounded-bl-[6px] bg-[#ECFDF3] dark:bg-emerald-950/50 border border-[#A7F3D0] dark:border-emerald-900"
                    : isBot
                    ? "rounded-[18px] rounded-bl-[6px] bg-[#F3F3F3] dark:bg-slate-900"
                    : "rounded-[18px] rounded-br-[6px] bg-[#111111] dark:bg-white text-white dark:text-[#111111]"
                }`}
              >
                {m.fromTeacher && (
                  <p className="text-[11px] font-semibold text-[#047857] dark:text-emerald-300">Thầy/cô trả lời</p>
                )}
                {m.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- ảnh data URL tạm thời trong phiên, không qua next/image
                  <img src={m.imageUrl} alt="Ảnh em gửi kèm" className="max-h-48 rounded-xl" />
                )}
                <div className="whitespace-pre-line">
                  {/* Có ô đáp án riêng thì bỏ dòng "Đáp án: ..." trong lời giải để không lặp. */}
                  {isBot
                    ? renderFormattedContent(m.finalAnswer ? m.content.replace(/^\s*\**đáp án\**\s*:.*$/gimu, "").trim() : m.content)
                    : m.content}
                </div>

                {isBot && m.stepByStepHints && m.stepByStepHints.length > 0 && (
                  <ol className="space-y-1 text-[13px] list-decimal pl-5 marker:text-[#6B6B6B]">
                    {m.stepByStepHints.map((hint, i) => (
                      <li key={i}>{hint}</li>
                    ))}
                  </ol>
                )}

                {isBot && m.finalAnswer && (
                  <p className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-[#E5E5E5] dark:border-slate-700">
                    <span className="block text-[11px] font-medium text-[#6B6B6B] dark:text-slate-400">Đáp án</span>
                    <span className="block text-base font-semibold break-words">{m.finalAnswer}</span>
                  </p>
                )}

                {/* Câu trả lời từ bộ gợi ý soạn sẵn phía máy chủ khi mô hình AI không sẵn sàng: nói rõ. */}
                {isBot && m.engine === "FALLBACK" && (
                  <p className="text-xs text-[#B45309] dark:text-amber-300">Gia sư AI tạm chưa sẵn sàng, đây là gợi ý soạn sẵn.</p>
                )}
                {isBot && m.engine === "OPENAI" && m.model && (
                  <p className="text-[11px] text-[#9A9A9A] dark:text-slate-500">
                    Trả lời bởi {labelForModel(m.model)}
                  </p>
                )}

                {isBot && m.quickReplies && m.quickReplies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {m.quickReplies.map((qr) => (
                      <button
                        key={qr}
                        disabled={isTyping}
                        onClick={() => handleSend(qr)}
                        className="px-3 py-1.5 rounded-full text-xs bg-white dark:bg-slate-800 border border-[#E5E5E5] dark:border-slate-700 hover:border-[#9A9A9A] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {qr}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isTyping && messages[messages.length - 1]?.role !== "assistant" && (
          <div className="flex justify-start">
            <div className="px-4 py-3 rounded-[18px] rounded-bl-[6px] bg-[#F3F3F3] dark:bg-slate-900 flex items-center gap-1.5" aria-label="Gia sư đang trả lời">
              <span className="w-1.5 h-1.5 rounded-full bg-[#9A9A9A] animate-bounce" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#9A9A9A] animate-bounce [animation-delay:0.15s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#9A9A9A] animate-bounce [animation-delay:0.3s]" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 pt-0 shrink-0">
        {(alert || piiWarning || visionNote) && (
          <p role="alert" className="mb-2 px-3 py-2 rounded-xl bg-[#FFF4E5] dark:bg-amber-950/50 text-xs text-[#9A3412] dark:text-amber-200">
            {piiWarning ?? alert ?? visionNote}
            {!piiWarning && alert && loginPrompt && onRequireLogin && (
              <button type="button" onClick={onRequireLogin} className="ml-1 font-semibold underline cursor-pointer">
                Đăng nhập
              </button>
            )}
          </p>
        )}
        <div className="rounded-[22px] border border-[#E5E5E5] dark:border-slate-700 focus-within:border-[#111111] dark:focus-within:border-slate-400 p-1.5 transition-colors">
          {image && (
            <div className="relative inline-block m-1.5 mb-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- ảnh xem trước dạng data URL */}
              <img src={image} alt="Ảnh sẽ gửi kèm" className="h-16 rounded-lg border border-[#E5E5E5] dark:border-slate-700" />
              <button
                type="button"
                onClick={() => setImage(null)}
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#111111] text-white grid place-items-center cursor-pointer"
                aria-label="Bỏ ảnh đính kèm"
                title="Bỏ ảnh"
              >
                <PiXBold className="w-3 h-3" />
              </button>
            </div>
          )}
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Hỏi gia sư…"
            aria-label="Câu hỏi cho gia sư AI"
            // outline-none! (important): vòng focus chung trong globals.css thắng utility thường; khung ngoài đã đổi viền khi focus.
            className="w-full bg-transparent text-sm resize-none outline-none! px-2.5 py-2 max-h-32 placeholder:text-[#9A9A9A]"
          />
          <div className="flex items-center gap-1.5">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              handlePickImage(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={isTyping}
            className="w-9 h-9 rounded-full grid place-items-center text-[#6B6B6B] hover:text-[#111111] hover:bg-[#F3F3F3] dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40"
            title="Tải ảnh đề bài lên"
            aria-label="Tải ảnh đề bài lên"
          >
            <PiImageBold className="w-[18px] h-[18px]" />
          </button>
          <div
            ref={pickerRef}
            className="relative"
            onKeyDown={(e) => {
              if (e.key === "Escape" && pickerOpen) {
                e.stopPropagation();
                setPickerOpen(false);
              }
            }}
          >
            <button
              type="button"
              onClick={() => setPickerOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={pickerOpen}
              aria-label={`Chọn gia sư (đang chọn: ${chosen ? MODEL_LABELS[chosen.id] ?? chosen.id : DEFAULT_TUTOR_LABEL})`}
              className="h-9 inline-flex items-center gap-1.5 rounded-full pl-2.5 pr-2 text-xs font-medium text-[#3D3D3D] dark:text-slate-200 hover:bg-[#F3F3F3] dark:hover:bg-slate-800 aria-expanded:bg-[#F3F3F3] dark:aria-expanded:bg-slate-800 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
            >
              <PiSparkleBold className="w-3.5 h-3.5 text-[#6B6B6B]" />
              {chosen ? MODEL_LABELS[chosen.id] ?? chosen.id : DEFAULT_TUTOR_LABEL}
              <PiCaretDownBold className={`w-3 h-3 text-[#9A9A9A] transition-transform ${pickerOpen ? "rotate-180" : ""}`} />
            </button>
            {pickerOpen && (
              <div
                role="menu"
                aria-label="Chọn gia sư"
                className="absolute bottom-full left-0 mb-2 w-60 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#EBEBEB] dark:border-slate-700 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.18)] z-10"
              >
                {[{ id: "", vision: true }, ...models].map((m) => {
                  const selected = m.id === preferredModel;
                  return (
                    <button
                      key={m.id || "auto"}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => {
                        setPreferredModel(m.id);
                        setPickerOpen(false);
                        inputRef.current?.focus();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left hover:bg-[#F5F5F5] dark:hover:bg-slate-800 focus:outline-none focus-visible:bg-[#F5F5F5] dark:focus-visible:bg-slate-800 cursor-pointer"
                    >
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium">{m.id ? MODEL_LABELS[m.id] ?? m.id : DEFAULT_TUTOR_LABEL}</span>
                        <span className="block text-[11px] text-[#8A8A8A] dark:text-slate-400">
                          {!m.id ? "Dùng bài học DMKLab, tự chọn model phù hợp" : m.vision ? "Đọc được ảnh đề bài" : "Trả lời nhanh, không đọc ảnh"}
                        </span>
                      </span>
                      {selected && <PiCheckBold className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <span className="flex-1" />
          <button
            type="button"
            disabled={(!input.trim() && !image) || isTyping}
            onClick={() => handleSend()}
            className="w-9 h-9 rounded-full bg-[#111111] dark:bg-white text-white dark:text-[#111111] grid place-items-center shrink-0 disabled:opacity-25 transition-opacity cursor-pointer"
            title="Gửi"
            aria-label="Gửi câu hỏi"
          >
            <PiArrowUpBold className="w-4 h-4" />
          </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
