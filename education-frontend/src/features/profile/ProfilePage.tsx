"use client";

import React, { useEffect, useState } from "react";
import { User } from "@/types";
import { api, type AuthSession } from "@/lib/api";
import {
  ShieldCheck,
  Key,
  Lock,
  Check,
  Copy,
  ArrowLeft,
  CheckCircle2,
  Smartphone,
  Laptop,
  Tablet,
  Mail,
  QrCode,
  AlertTriangle,
  ChevronRight,
} from "@/components/icons";
import {
  PiCalendarBlankDuotone,
  PiChartBarDuotone,
  PiFireFill,
  PiMedalDuotone,
  PiPencilSimpleFill,
  PiSignOutBold,
  PiSparkleFill,
  PiStarDuotone,
  PiVaultDuotone,
} from "react-icons/pi";
import { AVATAR_OPTIONS, PROFILE_BADGES } from "./profileData";
import { EYEBROW, HEADING, PASTEL } from "@/features/student/home/pastel";

interface ProfilePageProps {
  currentUser: User;
  onUpdateUser: (user: User) => void;
  onLogout: () => void;
  onBackToHome: () => void;
  onOpenAiChat?: () => void;
}

interface DeviceSession {
  id: string;
  device: string;
  browser: string;
  ip: string;
  lastActive: string;
  isCurrent: boolean;
  type: "laptop" | "smartphone" | "tablet";
}

/** Tên thiết bị đọc từ User-Agent: chỉ để người dùng nhận ra máy của mình, không dùng cho bảo mật. */
function toDeviceSession(s: AuthSession): DeviceSession {
  const ua = s.userAgent || "";
  const type = /iPad|Tablet/i.test(ua) ? "tablet" : /iPhone|Android.*Mobile|Mobile/i.test(ua) ? "smartphone" : "laptop";
  const os = /iPad/.test(ua) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android"
    : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "Thiết bị không rõ";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : ua ? "Ứng dụng khác" : "Không rõ trình duyệt";
  const minutes = Math.max(0, Math.round((Date.now() - new Date(s.lastUsedAt).getTime()) / 60000));
  const ago = minutes < 1 ? "vừa xong" : minutes < 60 ? `${minutes} phút trước`
    : minutes < 1440 ? `${Math.round(minutes / 60)} giờ trước` : `${Math.round(minutes / 1440)} ngày trước`;
  return {
    id: s.id,
    device: os,
    browser,
    ip: s.ipAddress || "không rõ",
    lastActive: s.current ? "Đang dùng" : `Hoạt động ${ago}`,
    isCurrent: s.current,
    type,
  };
}
const ROLE_LABEL: Record<string, string> = {
  STUDENT: "Học sinh",
  TEACHER: "Giáo viên",
  PARENT: "Phụ huynh",
  ADMIN: "Quản trị viên",
  SUPER_ADMIN: "Quản trị cấp cao",
};

export const ProfilePage: React.FC<ProfilePageProps> = ({
  currentUser,
  onUpdateUser,
  onLogout,
  onBackToHome,
  onOpenAiChat,
}) => {
  const [activeTab, setActiveTab] = useState<"overview" | "badges" | "security">("overview");
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editFullName, setEditFullName] = useState(currentUser.fullName);
  const [editBio, setEditBio] = useState(currentUser.bio || "");
  const [editAvatar, setEditAvatar] = useState(currentUser.avatarUrl);
  const [isUpdating, setIsUpdating] = useState(false);

  // Change password states
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordStatus, setPasswordStatus] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [isChangingPass, setIsChangingPass] = useState(false);

  // Copy token
  const [copiedToken, setCopiedToken] = useState(false);
  const rawToken = api.getToken() || "Chưa có token (Phiên khách)";

  // Xác minh email bằng mã 6 số gửi qua email.
  const isEmailVerified = Boolean(currentUser.emailVerified);
  const [isSendingVerifyEmail, setIsSendingVerifyEmail] = useState(false);
  const [emailVerifyMsg, setEmailVerifyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [emailCode, setEmailCode] = useState("");
  const [emailCodeSent, setEmailCodeSent] = useState(false);

  // Thiết bị đang đăng nhập: lấy từ backend (bảng auth_sessions).
  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [sessionsVersion, setSessionsVersion] = useState(0);
  const [sessionActionMsg, setSessionActionMsg] = useState<string | null>(null);

  // Xác thực 2 lớp (TOTP): bí mật do máy chủ tạo, chỉ hiện một lần lúc thiết lập.
  const is2FaEnabled = Boolean(currentUser.twoFactorEnabled);
  const [twoFaStep, setTwoFaStep] = useState<null | "setup" | "recovery" | "disable">(null);
  const [twoFaSetup, setTwoFaSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [twoFaCode, setTwoFaCode] = useState("");
  const [twoFaPassword, setTwoFaPassword] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [twoFaError, setTwoFaError] = useState<string | null>(null);
  const [twoFaBusy, setTwoFaBusy] = useState(false);

  // Tải dữ liệu và xoá tài khoản.
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteCode, setDeleteCode] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [dataBusy, setDataBusy] = useState(false);

  const earnedBadges = PROFILE_BADGES.filter((b) => b.earned(currentUser)).length;
  const joinedLabel = currentUser.createdAt
    ? `${String(new Date(currentUser.createdAt).getMonth() + 1).padStart(2, "0")}/${new Date(currentUser.createdAt).getFullYear()}`
    : "—";

  const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

  const handleSendVerificationEmail = async () => {
    setIsSendingVerifyEmail(true);
    setEmailVerifyMsg(null);
    try {
      setEmailVerifyMsg({ ok: true, text: await api.sendEmailVerificationCode() });
      setEmailCodeSent(true);
    } catch (err) {
      setEmailVerifyMsg({ ok: false, text: errorText(err, "Không gửi được mã xác minh.") });
    } finally {
      setIsSendingVerifyEmail(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSendingVerifyEmail(true);
    try {
      onUpdateUser(await api.verifyEmail(emailCode));
      setEmailVerifyMsg({ ok: true, text: "Email đã được xác minh." });
      setEmailCode("");
      setEmailCodeSent(false);
    } catch (err) {
      setEmailVerifyMsg({ ok: false, text: errorText(err, "Mã xác minh không đúng.") });
    } finally {
      setIsSendingVerifyEmail(false);
    }
  };

  const closeTwoFa = () => {
    setTwoFaStep(null);
    setTwoFaSetup(null);
    setTwoFaCode("");
    setTwoFaPassword("");
    setRecoveryCodes([]);
    setTwoFaError(null);
  };

  const startTwoFaSetup = async () => {
    setTwoFaError(null);
    setTwoFaBusy(true);
    try {
      setTwoFaSetup(await api.setupTwoFactor());
      setTwoFaStep("setup");
    } catch (err) {
      setTwoFaError(errorText(err, "Không tạo được mã thiết lập."));
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleEnableTwoFa = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaBusy(true);
    setTwoFaError(null);
    try {
      setRecoveryCodes(await api.enableTwoFactor(twoFaCode));
      setTwoFaStep("recovery");
      setTwoFaCode("");
      onUpdateUser({ ...currentUser, twoFactorEnabled: true });
    } catch (err) {
      setTwoFaError(errorText(err, "Mã xác thực không đúng."));
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleDisableTwoFa = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaBusy(true);
    setTwoFaError(null);
    try {
      await api.disableTwoFactor(twoFaPassword, twoFaCode);
      onUpdateUser({ ...currentUser, twoFactorEnabled: false });
      closeTwoFa();
    } catch (err) {
      setTwoFaError(errorText(err, "Không tắt được xác thực 2 lớp."));
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleExportData = async () => {
    setDataBusy(true);
    try {
      const url = URL.createObjectURL(await api.exportMyData());
      const link = document.createElement("a");
      link.href = url;
      link.download = `dmklab-du-lieu-${currentUser.username}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setSessionActionMsg(errorText(err, "Không tải được dữ liệu."));
    } finally {
      setDataBusy(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDataBusy(true);
    setDeleteError(null);
    try {
      await api.deleteMyAccount(deletePassword, is2FaEnabled ? deleteCode : undefined);
      setShowDeleteModal(false);
      onLogout();
    } catch (err) {
      setDeleteError(errorText(err, "Không xoá được tài khoản."));
    } finally {
      setDataBusy(false);
    }
  };

  useEffect(() => {
    if (activeTab !== "security") return;
    api.getSessions()
      .then((list) => setSessions(list.map(toDeviceSession)))
      .catch((err: Error) => setSessionActionMsg(err.message));
  }, [activeTab, sessionsVersion]);

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await api.revokeSession(sessionId);
      setSessionActionMsg("Đã đăng xuất thiết bị. Thiết bị đó phải đăng nhập lại.");
    } catch (err) {
      setSessionActionMsg((err as Error).message);
    }
    setSessionsVersion((v) => v + 1);
  };

  const handleRevokeAllOtherSessions = async () => {
    try {
      setSessionActionMsg(await api.revokeOtherSessions());
    } catch (err) {
      setSessionActionMsg((err as Error).message);
    }
    setSessionsVersion((v) => v + 1);
  };
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    try {
      const updated = await api.updateProfile({
        fullName: editFullName.trim(),
        avatarUrl: editAvatar,
        bio: editBio.trim(),
      });
      onUpdateUser(updated);
      setIsEditModalOpen(false);
    } catch (err) {
      alert(errorText(err, "Cập nhật thất bại"));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);

    if (newPassword !== confirmPassword) {
      setPasswordStatus({ success: false, message: "Mật khẩu xác nhận không khớp." });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordStatus({ success: false, message: "Mật khẩu mới phải từ 6 ký tự trở lên." });
      return;
    }

    setIsChangingPass(true);
    try {
      const msg = await api.changePassword(oldPassword, newPassword);
      setPasswordStatus({ success: true, message: msg || "Đổi mật khẩu thành công!" });
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordStatus({ success: false, message: errorText(err, "Đổi mật khẩu thất bại.") });
    } finally {
      setIsChangingPass(false);
    }
  };

  const handleCopyToken = () => {
    navigator.clipboard.writeText(rawToken);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#FBFAF3] dark:bg-[#0B1120] text-[#1D2540] dark:text-white pb-24 sm:pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-6 space-y-5 sm:space-y-6">
        <button
          onClick={onBackToHome}
          className="inline-flex items-center gap-1.5 h-10 text-sm font-semibold text-[#525569] dark:text-slate-300 hover:text-[#1D2540] dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Về trang chủ
        </button>

        {/* Thẻ hồ sơ: ảnh, tên, vai trò và hai nút chính. */}
        <section className={`rounded-[28px] sm:rounded-[36px] p-5 sm:p-8 ${PASTEL[1].card}`}>
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7">
            <div className="relative shrink-0 self-center sm:self-auto">
              <img
                src={currentUser.avatarUrl}
                alt=""
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-[28px] bg-white object-cover ring-4 ring-white/80 dark:ring-white/10"
              />
              <button
                onClick={() => setIsEditModalOpen(true)}
                aria-label="Đổi ảnh đại diện"
                className="absolute -bottom-1 -right-1 w-10 h-10 grid place-items-center rounded-full bg-[#1D2540] hover:bg-[#2E3961] text-white ring-4 ring-[#E8E4FC] dark:ring-[#272347] cursor-pointer"
              >
                <PiPencilSimpleFill className="w-4 h-4" />
              </button>
            </div>

            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className={EYEBROW}>
                {ROLE_LABEL[currentUser.role] ?? currentUser.role}
                {currentUser.gradeLevel ? ` · Lớp ${currentUser.gradeLevel}` : ""}
              </p>
              <h1 className={`mt-2 text-3xl sm:text-4xl leading-[1.15] break-words ${HEADING}`}>{currentUser.fullName}</h1>
              <p className="mt-2 text-sm text-[#525569] dark:text-slate-300 break-all">
                @{currentUser.username} · {currentUser.email}
              </p>
              {currentUser.bio && (
                <p className="mt-3 max-w-xl mx-auto sm:mx-0 text-[15px] leading-relaxed text-[#3B3F55] dark:text-slate-200">{currentUser.bio}</p>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-col gap-2 sm:w-44 shrink-0">
              <button
                onClick={() => setIsEditModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-full bg-[#1D2540] hover:bg-[#2E3961] text-white text-sm font-bold cursor-pointer"
              >
                <PiPencilSimpleFill className="w-4 h-4" />
                Sửa hồ sơ
              </button>
              <button
                onClick={onLogout}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-full bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/15 text-[#B8431F] dark:text-[#FF9C7F] text-sm font-bold cursor-pointer"
              >
                <PiSignOutBold className="w-4 h-4" />
                Đăng xuất
              </button>
            </div>
          </div>
        </section>

        {/* Số liệu thật của tài khoản: 2 cột trên điện thoại, 4 cột trên màn rộng. */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {(
            [
              ["Điểm năng lượng", (currentUser.energyPoints ?? 0).toLocaleString("vi-VN"), PiStarDuotone],
              ["Chuỗi ngày học", `${currentUser.streakDays ?? 0} ngày`, PiFireFill],
              ["Huy hiệu", `${earnedBadges} / ${PROFILE_BADGES.length}`, PiMedalDuotone],
              ["Tham gia", joinedLabel, PiCalendarBlankDuotone],
            ] as const
          ).map(([label, value, Icon], i) => {
            const tone = PASTEL[[0, 2, 3, 1][i]];
            return (
              <div key={label} className={`rounded-[24px] p-4 sm:p-5 ${tone.card}`}>
                <span className={`w-10 h-10 rounded-2xl bg-white/80 dark:bg-white/10 grid place-items-center ${tone.ink}`}>
                  <Icon className="w-5 h-5" />
                </span>
                <p className={`mt-3 text-sm font-semibold ${tone.ink}`}>{label}</p>
                <p className="mt-0.5 text-2xl sm:text-3xl font-bold tracking-[-0.01em] text-[#1D2540] dark:text-white">{value}</p>
              </div>
            );
          })}
        </div>

        {/* Tab dạng viên thuốc, cuộn ngang được trên màn hẹp. */}
        <div role="tablist" aria-label="Mục hồ sơ" className="grid grid-cols-3 sm:flex gap-2">
          {(
            [
              ["overview", "Tổng quan", PiChartBarDuotone],
              ["badges", "Huy hiệu", PiMedalDuotone],
              ["security", "Bảo mật", PiVaultDuotone],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              role="tab"
              aria-selected={activeTab === key}
              onClick={() => setActiveTab(key)}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 h-11 px-3 sm:px-5 rounded-full text-sm font-bold whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === key
                  ? "bg-[#1D2540] text-white dark:bg-white dark:text-[#1D2540]"
                  : "bg-white dark:bg-white/5 text-[#525569] dark:text-slate-300 ring-1 ring-[#E8E5DA] dark:ring-white/10 hover:text-[#1D2540] dark:hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {activeTab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
            <section className="lg:col-span-2 rounded-[28px] bg-white dark:bg-white/[0.04] ring-1 ring-[#E8E5DA] dark:ring-white/10 p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className={`text-xl ${HEADING}`}>Tài khoản</h2>
                <button
                  onClick={() => setActiveTab("security")}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-full text-sm font-semibold text-[#5146C9] dark:text-[#B9B2F5] hover:bg-[#E8E4FC] dark:hover:bg-white/10 cursor-pointer"
                >
                  Bảo mật <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6">
                {(
                  [
                    ["Tên đăng nhập", `@${currentUser.username}`],
                    ["Email", currentUser.email, isEmailVerified ? "Đã xác minh" : "Chưa xác minh"],
                    ["Vai trò", ROLE_LABEL[currentUser.role] ?? currentUser.role],
                    ["Lớp", currentUser.gradeLevel ? `Lớp ${currentUser.gradeLevel}` : "Chưa chọn"],
                    ["Ngày tham gia", joinedLabel],
                    ["Xác thực 2 lớp", is2FaEnabled ? "Đang bật" : "Chưa bật"],
                  ] as [string, string, string?][]
                ).map(([k, v, note]) => (
                  <div key={k} className="py-3 border-b border-[#F0EEE6] dark:border-white/10 min-w-0">
                    <dt className="text-xs font-semibold text-[#6B6E83] dark:text-slate-400">{k}</dt>
                    <dd className="mt-0.5 text-[15px] font-semibold break-all">
                      {v}
                      {note && (
                        <span
                          className={`ml-2 align-middle inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                            isEmailVerified ? "bg-[#DDF0E9] text-[#1F5B48]" : "bg-[#FCE4DB] text-[#8A3A22]"
                          }`}
                        >
                          {note}
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 sm:gap-5">
              <section className={`rounded-[28px] p-5 sm:p-6 ${PASTEL[3].card}`}>
                <h2 className={`text-lg ${HEADING}`}>Gia sư AI</h2>
                <p className={`mt-1.5 text-sm leading-relaxed ${PASTEL[3].ink}`}>Kẹt bài nào cứ hỏi, gia sư gợi ý từng bước và có đáp án.</p>
                {onOpenAiChat && (
                  <button
                    onClick={onOpenAiChat}
                    className="mt-4 inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full bg-[#CC4A25] hover:bg-[#B53F1E] text-white text-sm font-bold cursor-pointer"
                  >
                    <PiSparkleFill className="w-4 h-4" />
                    Hỏi gia sư
                  </button>
                )}
              </section>
              <section className={`rounded-[28px] p-5 sm:p-6 ${PASTEL[2].card}`}>
                <h2 className={`text-lg ${HEADING}`}>Tiến độ học tập</h2>
                <p className={`mt-1.5 text-sm leading-relaxed ${PASTEL[2].ink}`}>Bài đã học, điểm theo tuần và bảng xếp hạng nằm ở Bảng điều khiển.</p>
                <a
                  href="/dashboard"
                  className="mt-4 inline-flex items-center gap-1.5 h-11 px-5 rounded-full bg-white/80 hover:bg-white dark:bg-white/10 text-sm font-bold text-[#1D2540] dark:text-white"
                >
                  Mở bảng điều khiển <ChevronRight className="w-4 h-4" />
                </a>
              </section>
            </div>
          </div>
        )}

        {activeTab === "badges" && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {PROFILE_BADGES.map((b, i) => {
              const earned = b.earned(currentUser);
              const tone = PASTEL[i % PASTEL.length];
              return (
                <div
                  key={b.id}
                  className={`rounded-[24px] p-4 sm:p-5 ${
                    earned ? tone.card : "bg-white dark:bg-white/[0.03] ring-1 ring-dashed ring-[#D9D6CA] dark:ring-white/15"
                  }`}
                >
                  <span
                    className={`w-12 h-12 rounded-2xl grid place-items-center ${
                      earned ? `bg-white/80 dark:bg-white/10 ${tone.ink}` : "bg-[#F4F2EA] dark:bg-white/5 text-[#9A99A6]"
                    }`}
                  >
                    <b.Icon className="w-6 h-6" />
                  </span>
                  <p className="mt-3 font-bold leading-snug">{b.name}</p>
                  <p className="mt-1 text-sm text-[#525569] dark:text-slate-300 leading-snug">{b.desc}</p>
                  <p className={`mt-3 text-xs font-bold ${earned ? tone.ink : "text-[#9A99A6]"}`}>{earned ? "Đã đạt" : "Chưa đạt"}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────
            TAB 3: SECURITY & JWT SESSIONS
        ───────────────────────────────────────────────────────────── */}
        {activeTab === "security" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* JWT Active Session Card */}
            <div className="bg-white dark:bg-white/[0.04] rounded-[28px] ring-1 ring-[#E8E5DA] dark:ring-white/10 p-5 sm:p-7">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-lg tracking-[-0.01em] text-[#1D2540] dark:text-white">
                    Phiên Đăng Nhập JWT Hiện Tại
                  </h3>
                  <p className="text-xs text-slate-400">Bảo mật cao nhất chuẩn RFC 7519</p>
                </div>
              </div>

              <div className="space-y-3.5 text-xs">
                <div className="p-3.5 bg-slate-50 dark:bg-[#071328] rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Thuật toán chữ ký:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">HMAC-SHA512 (HS512)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Thời hạn Token:</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">24 Giờ (86,400s)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Trạng thái:</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Đang hoạt động (Authenticated)
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-slate-700 dark:text-slate-300 text-xs">
                      Access Token (Bearer Header):
                    </span>
                    <button
                      onClick={handleCopyToken}
                      className="text-xs font-bold text-[#5146C9] dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedToken ? "Đã chép!" : "Sao chép Token"}</span>
                    </button>
                  </div>
                  <div className="p-3 bg-slate-900 text-slate-300 font-mono text-xs rounded-2xl break-all max-h-28 overflow-y-auto leading-relaxed border border-slate-800">
                    {rawToken}
                  </div>
                </div>
              </div>
            </div>

            {/* Change Password Form */}
            <div className="bg-white dark:bg-white/[0.04] rounded-[28px] ring-1 ring-[#E8E5DA] dark:ring-white/10 p-5 sm:p-7">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-[#5146C9] flex items-center justify-center">
                  <Key className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-lg tracking-[-0.01em] text-[#1D2540] dark:text-white">Đổi Mật Khẩu Tài Khoản</h3>
                  <p className="text-xs text-slate-400">Mã hóa một chiều với BCrypt 10 rounds</p>
                </div>
              </div>

              {passwordStatus && (
                <div
                  className={`mb-4 p-3 rounded-2xl text-xs flex items-center gap-2 ${
                    passwordStatus.success
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                      : "bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                  }`}
                >
                  {passwordStatus.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Lock className="w-4 h-4 text-rose-500 shrink-0" />
                  )}
                  <span>{passwordStatus.message}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-3.5">
                <div>
                  <label htmlFor="prof_old_pass" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mật khẩu hiện tại
                  </label>
                  <input
                    id="prof_old_pass"
                    name="oldPassword"
                    autoComplete="current-password"
                    type="password"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    required
                    placeholder="Nhập mật khẩu hiện tại..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#071328] border border-slate-200 dark:border-slate-700 rounded-2xl text-xs focus:bg-white dark:focus:bg-[#0B172E] focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition"
                  />
                </div>

                <div>
                  <label htmlFor="prof_new_pass" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mật khẩu mới
                  </label>
                  <input
                    id="prof_new_pass"
                    name="newPassword"
                    autoComplete="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    placeholder="Tối thiểu 6 ký tự..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#071328] border border-slate-200 dark:border-slate-700 rounded-2xl text-xs focus:bg-white dark:focus:bg-[#0B172E] focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition"
                  />
                </div>

                <div>
                  <label htmlFor="prof_confirm_pass" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Xác nhận mật khẩu mới
                  </label>
                  <input
                    id="prof_confirm_pass"
                    name="confirmPassword"
                    autoComplete="new-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    placeholder="Nhập lại mật khẩu mới..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#071328] border border-slate-200 dark:border-slate-700 rounded-2xl text-xs focus:bg-white dark:focus:bg-[#0B172E] focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isChangingPass}
                  className="w-full py-2.5 px-4 bg-[#1D2540] hover:bg-[#2E3961] dark:bg-white dark:text-[#1D2540] text-white font-bold text-sm rounded-2xl shadow-xs transition cursor-pointer disabled:opacity-50"
                >
                  {isChangingPass ? "Đang xử lý..." : "Cập nhật mật khẩu mới"}
                </button>
              </form>
            </div>

            {/* Email Verification & 2FA Security Card */}
            <div className="bg-white dark:bg-white/[0.04] rounded-[28px] ring-1 ring-[#E8E5DA] dark:ring-white/10 p-5 sm:p-7">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-lg tracking-[-0.01em] text-[#1D2540] dark:text-white">
                    Xác Minh Email & Bảo Vệ 2 Lớp (2FA)
                  </h3>
                  <p className="text-xs text-slate-400">Bảo vệ tài khoản học tập chống giả mạo danh tính</p>
                </div>
              </div>

              {emailVerifyMsg && (
                <div
                  role="status"
                  className={`mb-4 p-3 rounded-2xl border text-xs flex items-center gap-2 ${
                    emailVerifyMsg.ok
                      ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
                      : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300"
                  }`}
                >
                  {emailVerifyMsg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                  <span>{emailVerifyMsg.text}</span>
                </div>
              )}

              <div className="space-y-4 text-xs">
                <div className="p-3.5 bg-slate-50 dark:bg-[#071328] rounded-2xl border border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-2 gap-2">
                    <span className="font-bold text-slate-700 dark:text-slate-300">Email tài khoản:</span>
                    <span className="font-mono text-slate-600 dark:text-slate-400 truncate">{currentUser.email}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Trạng thái xác minh:</span>
                    {isEmailVerified ? (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full text-xs">
                        <Check className="w-3.5 h-3.5" />
                        Đã xác minh
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-full text-xs">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Chưa xác minh
                      </span>
                    )}
                  </div>
                  {!isEmailVerified && (
                    <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      {emailCodeSent && (
                        <form onSubmit={handleVerifyEmail} className="flex gap-2">
                          <label htmlFor="email_verify_code" className="sr-only">Mã xác minh email</label>
                          <input
                            id="email_verify_code"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            required
                            value={emailCode}
                            onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ""))}
                            placeholder="Mã 6 số trong email"
                            className="flex-1 min-h-11 px-3 font-mono tracking-widest bg-white dark:bg-[#0B172E] border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5146C9]"
                          />
                          <button
                            type="submit"
                            disabled={isSendingVerifyEmail || emailCode.length !== 6}
                            className="min-h-11 px-4 rounded-2xl bg-[#1D2540] hover:bg-[#2E3961] dark:bg-white dark:text-[#1D2540] text-white font-bold disabled:opacity-50 cursor-pointer"
                          >
                            Xác minh
                          </button>
                        </form>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleSendVerificationEmail}
                          disabled={isSendingVerifyEmail}
                          className="min-h-11 px-3 rounded-2xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs transition cursor-pointer disabled:opacity-50"
                        >
                          {isSendingVerifyEmail ? "Đang gửi..." : emailCodeSent ? "Gửi lại mã" : "Gửi mã xác minh"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-3.5 bg-slate-50 dark:bg-[#071328] rounded-2xl border border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-purple-600" />
                      <span className="font-bold text-slate-800 dark:text-slate-200">Xác thực 2 lớp:</span>
                    </div>
                    <span
                      className={`text-xs font-black uppercase px-2 py-0.5 rounded-full ${
                        is2FaEnabled
                          ? "bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-400"
                      }`}
                    >
                      {is2FaEnabled ? "Đang bật" : "Chưa bật"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
                    {is2FaEnabled
                      ? "Mỗi lần đăng nhập cần thêm mã 6 số từ ứng dụng Authenticator trên điện thoại."
                      : "Khuyên dùng cho giáo viên và quản trị viên: kẻ biết mật khẩu vẫn không đăng nhập được nếu không có điện thoại của bạn."}
                  </p>
                  {twoFaError && !twoFaStep && <p role="alert" className="mb-2 text-xs text-rose-700">{twoFaError}</p>}
                  <button
                    type="button"
                    disabled={twoFaBusy}
                    onClick={() => (is2FaEnabled ? setTwoFaStep("disable") : startTwoFaSetup())}
                    className={`w-full min-h-11 px-3 rounded-2xl font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 border ${
                      is2FaEnabled
                        ? "bg-white dark:bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700"
                        : "bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{is2FaEnabled ? "Tắt xác thực 2 lớp" : "Bật xác thực 2 lớp"}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Dữ liệu cá nhân: tải về và xoá tài khoản (Nghị định 13/2023) */}
            <div className="bg-white dark:bg-white/[0.04] rounded-[28px] ring-1 ring-[#E8E5DA] dark:ring-white/10 p-5 sm:p-7">
              <h3 className="font-bold text-lg tracking-[-0.01em] text-[#1D2540] dark:text-white mb-1">Dữ liệu của bạn</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
                Tải về hồ sơ, tiến độ học và lịch sử trò chuyện với gia sư AI dưới dạng tệp JSON, hoặc xoá tài khoản.
              </p>
              <div className="flex flex-col sm:flex-row gap-2 text-xs">
                <button
                  type="button"
                  onClick={handleExportData}
                  disabled={dataBusy}
                  className="flex-1 min-h-11 px-3 rounded-2xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold cursor-pointer disabled:opacity-50"
                >
                  Tải dữ liệu của tôi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setShowDeleteModal(true);
                  }}
                  className="flex-1 min-h-11 px-3 rounded-2xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold cursor-pointer"
                >
                  Xoá tài khoản
                </button>
              </div>
            </div>
            {/* Active Sessions & Session Revocation Card */}
            <div className="bg-white dark:bg-white/[0.04] rounded-[28px] ring-1 ring-[#E8E5DA] dark:ring-white/10 p-5 sm:p-7">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 flex items-center justify-center">
                    <Laptop className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg tracking-[-0.01em] text-[#1D2540] dark:text-white">
                      Thiết Bị & Thu Hồi Phiên Đăng Nhập
                    </h3>
                    <p className="text-xs text-slate-400">Giám sát và đăng xuất từ xa khỏi các thiết bị lạ</p>
                  </div>
                </div>

                {sessions.length > 1 && (
                  <button
                    type="button"
                    onClick={handleRevokeAllOtherSessions}
                    className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 px-3 py-1.5 rounded-2xl border border-rose-200 dark:border-rose-900 transition cursor-pointer"
                  >
                    Thu hồi tất cả phiên khác
                  </button>
                )}
              </div>

              {sessionActionMsg && (
                <div className="mb-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{sessionActionMsg}</span>
                </div>
              )}

              <div className="space-y-3">
                {sessions.map((sess) => (
                  <div
                    key={sess.id}
                    className={`p-3.5 rounded-2xl border transition flex items-center justify-between ${
                      sess.isCurrent
                        ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900"
                        : "bg-slate-50 dark:bg-[#071328] border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-2xl flex items-center justify-center ${
                          sess.isCurrent
                            ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700"
                            : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {sess.type === "laptop" && <Laptop className="w-4 h-4" />}
                        {sess.type === "smartphone" && <Smartphone className="w-4 h-4" />}
                        {sess.type === "tablet" && <Tablet className="w-4 h-4" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900 dark:text-white">{sess.device}</span>
                          {sess.isCurrent && (
                            <span className="text-[9px] font-black uppercase bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                              Thiết bị này
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {sess.browser} · IP: <span className="font-mono">{sess.ip}</span>
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">{sess.lastActive}</p>
                      </div>
                    </div>

                    {!sess.isCurrent && (
                      <button
                        type="button"
                        onClick={() => handleRevokeSession(sess.id)}
                        className="text-xs font-bold text-rose-600 hover:text-rose-800 hover:bg-rose-50 px-2.5 py-1 rounded-lg transition cursor-pointer"
                      >
                        Thu hồi
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* XÁC THỰC 2 LỚP: thiết lập, mã dự phòng, tắt */}
      {twoFaStep && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="twofa_title">
          <div className="bg-[#FBFAF3] dark:bg-[#121730] rounded-[28px] max-w-md w-full p-6 shadow-[0_30px_80px_-24px_rgba(29,37,64,0.5)] ring-1 ring-[#E8E5DA] dark:ring-white/10 text-xs text-slate-700 dark:text-slate-300">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 id="twofa_title" className="font-bold text-lg tracking-[-0.01em] text-[#1D2540] dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-purple-600" />
                {twoFaStep === "disable" ? "Tắt xác thực 2 lớp" : twoFaStep === "recovery" ? "Lưu mã dự phòng" : "Bật xác thực 2 lớp"}
              </h3>
              {twoFaStep !== "recovery" && (
                <button type="button" onClick={closeTwoFa} aria-label="Đóng" className="min-h-11 min-w-11 text-slate-500 hover:text-slate-800 dark:hover:text-white font-bold cursor-pointer">
                  ✕
                </button>
              )}
            </div>

            {twoFaError && <p role="alert" className="mb-3 p-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700">{twoFaError}</p>}

            {twoFaStep === "setup" && twoFaSetup && (
              <form onSubmit={handleEnableTwoFa} className="space-y-4">
                <p>
                  1. Cài ứng dụng <strong>Google Authenticator</strong>, <strong>Microsoft Authenticator</strong> hoặc ứng dụng TOTP bất kỳ trên điện thoại.
                </p>
                <div>
                  <p className="mb-2">2. Trong ứng dụng chọn thêm tài khoản, nhập khoá thiết lập sau (loại: theo thời gian):</p>
                  <p className="font-mono font-bold text-sm text-center tracking-wider break-all p-3 bg-slate-100 dark:bg-[#071328] rounded-2xl select-all">
                    {twoFaSetup.secret.match(/.{1,4}/g)?.join(" ")}
                  </p>
                  <a href={twoFaSetup.otpauthUri} className="mt-2 inline-flex min-h-11 items-center font-bold text-[#5146C9] hover:underline">
                    Đang dùng điện thoại? Mở thẳng ứng dụng Authenticator
                  </a>
                </div>
                <div>
                  <label htmlFor="twofa_enable_code" className="block mb-1.5">3. Nhập mã 6 số ứng dụng đang hiện:</label>
                  <input
                    id="twofa_enable_code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={6}
                    required
                    value={twoFaCode}
                    onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, ""))}
                    className="w-full min-h-11 text-center font-mono text-lg font-black tracking-[0.4em] bg-slate-50 dark:bg-[#071328] border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <button type="submit" disabled={twoFaBusy || twoFaCode.length !== 6} className="w-full min-h-11 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold shadow-md cursor-pointer disabled:opacity-50">
                  {twoFaBusy ? "Đang kiểm tra..." : "Bật xác thực 2 lớp"}
                </button>
              </form>
            )}

            {twoFaStep === "recovery" && (
              <div className="space-y-4">
                <p>
                  Đã bật xác thực 2 lớp. Nếu mất điện thoại, bạn dùng một trong các <strong>mã dự phòng</strong> sau để đăng nhập (mỗi mã dùng một lần).
                  Hãy chép hoặc in ra và cất ở nơi an toàn: mã chỉ hiện <strong>một lần</strong>.
                </p>
                <ul className="grid grid-cols-2 gap-2 font-mono font-bold text-sm text-center p-3 bg-slate-100 dark:bg-[#071328] rounded-2xl select-all">
                  {recoveryCodes.map((c) => <li key={c}>{c}</li>)}
                </ul>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(recoveryCodes.join("\n"))}
                    className="flex-1 min-h-11 rounded-2xl border border-slate-300 dark:border-slate-700 font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Sao chép
                  </button>
                  <button type="button" onClick={closeTwoFa} className="flex-1 min-h-11 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold cursor-pointer">
                    Tôi đã lưu mã
                  </button>
                </div>
              </div>
            )}

            {twoFaStep === "disable" && (
              <form onSubmit={handleDisableTwoFa} className="space-y-3">
                <p>Tắt xác thực 2 lớp làm tài khoản kém an toàn hơn. Xác nhận bằng mật khẩu và một mã từ ứng dụng (hoặc mã dự phòng).</p>
                <div>
                  <label htmlFor="twofa_disable_password" className="block font-bold mb-1">Mật khẩu</label>
                  <input id="twofa_disable_password" type="password" autoComplete="current-password" required value={twoFaPassword} onChange={(e) => setTwoFaPassword(e.target.value)}
                    className="w-full min-h-11 px-3 bg-slate-50 dark:bg-[#071328] border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500" />
                </div>
                <div>
                  <label htmlFor="twofa_disable_code" className="block font-bold mb-1">Mã xác thực</label>
                  <input id="twofa_disable_code" autoComplete="one-time-code" required maxLength={9} value={twoFaCode} onChange={(e) => setTwoFaCode(e.target.value.trim())}
                    className="w-full min-h-11 px-3 font-mono tracking-widest bg-slate-50 dark:bg-[#071328] border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500" />
                </div>
                <button type="submit" disabled={twoFaBusy} className="w-full min-h-11 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white font-extrabold cursor-pointer disabled:opacity-50">
                  {twoFaBusy ? "Đang xử lý..." : "Tắt xác thực 2 lớp"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* XOÁ TÀI KHOẢN */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="delete_title">
          <form onSubmit={handleDeleteAccount} className="bg-[#FBFAF3] dark:bg-[#121730] rounded-[28px] max-w-md w-full p-6 shadow-[0_30px_80px_-24px_rgba(29,37,64,0.5)] ring-1 ring-[#E8E5DA] dark:ring-white/10 text-xs text-slate-700 dark:text-slate-300 space-y-3">
            <h3 id="delete_title" className="font-bold text-lg text-rose-700 dark:text-rose-400">Xoá tài khoản vĩnh viễn?</h3>
            <p>
              Họ tên, email, ảnh đại diện và lịch sử trò chuyện với gia sư AI sẽ bị xoá; bạn bị đăng xuất khỏi mọi thiết bị và
              <strong> không thể khôi phục</strong>. Tiến độ học được giữ ở dạng ẩn danh cho thống kê của lớp.
              Nên tải dữ liệu về trước khi xoá.
            </p>
            <p className="text-slate-500 dark:text-slate-400">Tài khoản tạo bằng Google/Microsoft chưa có mật khẩu: dùng &quot;Quên mật khẩu&quot; ở trang đăng nhập để đặt mật khẩu trước.</p>
            {deleteError && <p role="alert" className="p-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700">{deleteError}</p>}
            <div>
              <label htmlFor="delete_password" className="block font-bold mb-1">Mật khẩu</label>
              <input id="delete_password" type="password" autoComplete="current-password" required value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)}
                className="w-full min-h-11 px-3 bg-slate-50 dark:bg-[#071328] border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500" />
            </div>
            {is2FaEnabled && (
              <div>
                <label htmlFor="delete_code" className="block font-bold mb-1">Mã xác thực 2 lớp</label>
                <input id="delete_code" autoComplete="one-time-code" required maxLength={9} value={deleteCode} onChange={(e) => setDeleteCode(e.target.value.trim())}
                  className="w-full min-h-11 px-3 font-mono tracking-widest bg-slate-50 dark:bg-[#071328] border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500" />
              </div>
            )}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setShowDeleteModal(false)} className="flex-1 min-h-11 rounded-2xl border border-slate-300 dark:border-slate-700 font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                Huỷ
              </button>
              <button type="submit" disabled={dataBusy} className="flex-1 min-h-11 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold cursor-pointer disabled:opacity-50">
                {dataBusy ? "Đang xoá..." : "Xoá tài khoản"}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* EDIT PROFILE MODAL */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
          <div className="bg-[#FBFAF3] dark:bg-[#121730] rounded-[28px] max-w-md w-full p-6 shadow-[0_30px_80px_-24px_rgba(29,37,64,0.5)] ring-1 ring-[#E8E5DA] dark:ring-white/10">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-lg tracking-[-0.01em] text-[#1D2540] dark:text-white">Chỉnh sửa hồ sơ cá nhân</h3>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white font-bold text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Chọn ảnh đại diện Avatar cá nhân:
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {AVATAR_OPTIONS.map((av, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setEditAvatar(av)}
                      className={`p-1 rounded-2xl border-2 transition cursor-pointer flex items-center justify-center ${
                        editAvatar === av
                          ? "border-[#5146C9] bg-blue-50/50 ring-2 ring-blue-200"
                          : "border-slate-200 dark:border-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <img src={av} alt="avatar" className="w-12 h-12 rounded-full" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="prof_edit_name" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Họ và tên
                </label>
                <input
                  id="prof_edit_name"
                  name="fullName"
                  autoComplete="name"
                  type="text"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#071328] border border-slate-200 dark:border-slate-700 rounded-2xl text-xs focus:bg-white dark:focus:bg-[#0B172E] focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition"
                />
              </div>

              <div>
                <label htmlFor="prof_edit_bio" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tiểu sử (Bio)
                </label>
                <textarea
                  id="prof_edit_bio"
                  name="bio"
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  rows={3}
                  placeholder="Chia sẻ mục tiêu học tập của bạn..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#071328] border border-slate-200 dark:border-slate-700 rounded-2xl text-xs focus:bg-white dark:focus:bg-[#0B172E] focus:outline-none focus:ring-2 focus:ring-[#5146C9] transition"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="flex-1 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-bold text-xs text-slate-700 dark:text-slate-300 transition cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="flex-1 py-2.5 rounded-2xl bg-[#1D2540] hover:bg-[#2E3961] dark:bg-white dark:text-[#1D2540] text-white font-bold text-sm shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  {isUpdating ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
