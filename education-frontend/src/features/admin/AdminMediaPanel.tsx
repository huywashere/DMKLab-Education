"use client";

import { useEffect, useRef, useState } from "react";
import { CloudUpload, FileVideo, HardDrive, RefreshCw, Trash2, Video } from "@/components/icons";
import {
  api,
  readVideoDuration,
  uploadFileToStorage,
  UPLOAD_ACCEPT,
  type MediaAssetItem,
  type MediaLessonOption,
  type StorageProviderInfo,
  type UploadedMediaResult,
} from "@/lib/api";
import { formatBytes, getErrorMessage } from "@/lib/utils";

const formatDuration = (secs: number) => {
  const h = Math.floor(secs / 3600);
  const m = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
  const s = String(Math.floor(secs % 60)).padStart(2, "0");
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
};

const lessonOptionLabel = (l: MediaLessonOption) =>
  `${l.gradeName} · ${l.subjectName} · ${l.title}${l.hasVideo ? " (đã có video)" : ""}${l.published ? "" : " [chưa xuất bản]"}`;

const categoryLabel = { VIDEO: "Video", IMAGE: "Ảnh", DOCUMENT: "Tài liệu" } as const;

type Props = {
  /** Gọi sau mỗi thao tác ghi (tải lên, gắn bài) để trang cha làm mới nhật ký kiểm toán. */
  onActivity?: () => void;
};

/**
 * Tab "Media & video": tải tệp thẳng từ trình duyệt lên kho lưu trữ (Cloudinary hoặc R2) bằng chữ ký
 * backend cấp, lưu vào danh sách tệp và gắn video vào bài học.
 */
export function AdminMediaPanel({ onActivity }: Props) {
  const [storage, setStorage] = useState<StorageProviderInfo | null>(null);
  const [assets, setAssets] = useState<MediaAssetItem[]>([]);
  const [lessonOptions, setLessonOptions] = useState<MediaLessonOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [uploadLessonId, setUploadLessonId] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState<UploadedMediaResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchAll = () =>
    Promise.all([api.getStorageStatus(), api.getMediaAssets(), api.getMediaLessonOptions()]);

  const reload = () => {
    setLoading(true);
    setListError(null);
    fetchAll()
      .then(([info, list, lessons]) => {
        setStorage(info);
        setAssets(list);
        setLessonOptions(lessons);
      })
      .catch((err) => setListError(getErrorMessage(err, "Không tải được danh sách tệp.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let cancelled = false;
    fetchAll()
      .then(([info, list, lessons]) => {
        if (cancelled) return;
        setStorage(info);
        setAssets(list);
        setLessonOptions(lessons);
      })
      .catch((err) => !cancelled && setListError(getErrorMessage(err, "Không tải được danh sách tệp.")))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAssign = async (asset: MediaAssetItem, lessonId: string) => {
    setAssigningId(asset.id);
    setListError(null);
    try {
      const updated = await api.assignMediaToLesson(asset.id, lessonId, asset.durationSeconds ?? undefined);
      setAssets((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setLessonOptions((prev) => prev.map((l) => (l.id === lessonId ? { ...l, hasVideo: true } : l)));
      onActivity?.();
    } catch (err) {
      setListError(getErrorMessage(err, "Không gắn được video vào bài học."));
    } finally {
      setAssigningId(null);
    }
  };

  const handleDelete = async (asset: MediaAssetItem) => {
    const effect =
      asset.category === "VIDEO"
        ? asset.lessonTitle
          ? ` Bài "${asset.lessonTitle}" sẽ không còn video.`
          : " Bài học nào đang phát video này sẽ không còn video."
        : asset.category === "DOCUMENT"
          ? " Tài liệu cũng biến mất khỏi thư viện và gia sư AI."
          : "";
    if (!window.confirm(`Xoá hẳn "${asset.originalFilename}" khỏi kho lưu trữ?${effect} Không khôi phục được.`)) return;
    setDeletingId(asset.id);
    setListError(null);
    try {
      await api.deleteMediaAsset(asset.id);
      onActivity?.();
      reload(); // tải lại cả danh sách bài để cờ "(đã có video)" đúng
    } catch (err) {
      setListError(getErrorMessage(err, "Không xoá được tệp."));
    } finally {
      setDeletingId(null);
    }
  };

  const handleUpload = async (file: File) => {
    setUploadError(null);
    setUploaded(null);
    setIsUploading(true);
    setProgress(0);
    setStatus(`Đang xin chữ ký tải lên cho "${file.name}"...`);
    try {
      const target = await api.requestPresignedUploadUrl(file.name, file.type, file.size);
      if (!target.isLiveConfigured) throw new Error(target.message || "Kho lưu trữ chưa được cấu hình.");

      const durationSeconds = await readVideoDuration(file);
      setStatus(`Đang tải ${formatBytes(file.size)} lên ${target.provider}...`);
      const result = await uploadFileToStorage(file, target, setProgress);
      setProgress(100);
      setUploaded(result);

      setStatus("Đang lưu vào danh sách tệp...");
      const isVideo = file.type.startsWith("video/");
      const saved = await api.registerMediaAsset({
        storageKey: result.storageKey,
        filename: file.name,
        contentType: file.type,
        sizeBytes: result.bytes || file.size,
        lessonId: isVideo && uploadLessonId ? uploadLessonId : undefined,
        durationSeconds,
      });
      setAssets((prev) => [saved, ...prev.filter((a) => a.id !== saved.id)]);
      if (saved.lessonId) {
        setLessonOptions((prev) => prev.map((l) => (l.id === saved.lessonId ? { ...l, hasVideo: true } : l)));
      }
      setStatus(saved.lessonTitle ? `Đã tải lên và gắn vào bài "${saved.lessonTitle}".` : "Đã tải lên.");
      onActivity?.();
    } catch (err) {
      setUploadError(getErrorMessage(err, "Tải lên thất bại."));
      setStatus(null);
      setProgress(null);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const configured = storage?.configured ?? false;
  const border = "border-[#e9e9e9] dark:border-[#292929]";

  return (
    <section className="min-h-[65vh] bg-white text-[#171717] dark:bg-[#111] dark:text-white" aria-label="Media và video">
      <div className={`flex flex-col gap-4 border-b ${border} px-6 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8`}>
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg border border-[#e9e9e9] dark:border-[#333]">
            <Video className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Media & video</h2>
            <p className="mt-0.5 text-sm text-[#777] dark:text-[#aaa]">
              Trình duyệt tải thẳng lên kho lưu trữ bằng chữ ký do backend cấp; khóa bí mật không rời máy chủ.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="inline-flex h-9 shrink-0 items-center gap-2 self-start rounded-full border border-[#e9e9e9] px-4 text-xs font-medium hover:bg-[#f4f4f4] disabled:opacity-50 dark:border-[#333] dark:hover:bg-[#242424] sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" /> Làm mới
        </button>
      </div>

      {/* Trạng thái kho lưu trữ: lấy từ GET /admin/storage/status */}
      <div className={`grid border-b ${border} sm:grid-cols-3`}>
        {[
          { label: "Kho lưu trữ", value: storage?.activeProvider || "—" },
          {
            label: "Trạng thái",
            value: storage ? (configured ? "Đã kết nối" : "Chưa cấu hình") : "—",
            tone: storage ? (configured ? "text-emerald-600" : "text-amber-600") : "",
          },
          { label: "Tệp đã tải lên", value: loading ? "—" : String(assets.length) },
        ].map((fact) => (
          <div key={fact.label} className={`min-h-28 border-b border-r ${border} p-6`}>
            <span className="inline-flex items-center gap-2 text-sm text-[#666] dark:text-[#bbb]">
              <HardDrive className="h-4 w-4" aria-hidden="true" /> {fact.label}
            </span>
            <p className={`mt-5 text-lg font-semibold ${fact.tone ?? ""}`}>{fact.value}</p>
          </div>
        ))}
      </div>

      {storage && !configured && (
        <div role="status" className="border-b border-amber-200 bg-amber-50 px-6 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200 sm:px-8">
          {storage.guide}
        </div>
      )}

      <div className="space-y-6 p-6 sm:p-8">
        {/* Khu tải lên */}
        <div className="rounded-xl border border-[#e9e9e9] p-5 dark:border-[#333]">
          <div className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center">
            <label htmlFor="upload-lesson" className="shrink-0 font-medium">
              Gắn video vào bài học
            </label>
            <select
              id="upload-lesson"
              value={uploadLessonId}
              onChange={(e) => setUploadLessonId(e.target.value)}
              disabled={isUploading}
              className="flex-1 rounded-lg border border-[#e9e9e9] bg-white px-3 py-2 text-sm disabled:opacity-50 dark:border-[#333] dark:bg-[#191919]"
            >
              <option value="">Không gắn (chỉ lưu tệp)</option>
              {lessonOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {lessonOptionLabel(l)}
                </option>
              ))}
            </select>
          </div>
          <p className="mt-1 text-xs text-[#777] dark:text-[#aaa]">
            Chỉ áp dụng cho video. Gắn video sẽ thay video hiện tại của bài; học sinh thấy ngay sau khi tải xong.
          </p>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file && !isUploading) handleUpload(file);
            }}
            className="mt-4 space-y-3 rounded-xl border-2 border-dashed border-[#e0e0e0] bg-[#fafafa] p-8 text-center dark:border-[#333] dark:bg-[#191919]"
          >
            <CloudUpload className="mx-auto h-10 w-10 text-[#999]" aria-hidden="true" />
            <p className="text-sm font-medium">Kéo thả tệp vào đây hoặc chọn tệp</p>
            <p className="text-xs text-[#777] dark:text-[#aaa]">
              Video .mp4, .m4v, .mov, .webm (tối đa 100 MB) · Ảnh .png, .jpg, .webp, .svg (10 MB) · Tài liệu .pdf (10 MB)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept={UPLOAD_ACCEPT}
              className="hidden"
              data-testid="media-file-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUpload(file);
              }}
            />

            {progress !== null && (
              <div className="mx-auto max-w-md space-y-2 pt-1">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#e9e9e9] dark:bg-[#333]">
                  <div className="h-full rounded-full bg-[#111] transition-all dark:bg-white" style={{ width: `${progress}%` }} />
                </div>
                <p className="text-xs font-medium" role="status">
                  {status} {isUploading && `${progress}%`}
                </p>
              </div>
            )}
            {uploadError && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {uploadError}
              </p>
            )}
            {uploaded && (
              <div className="mx-auto max-w-md space-y-1 break-all rounded-lg border border-[#e9e9e9] bg-white p-3 text-left font-mono text-[11px] dark:border-[#333] dark:bg-[#111]">
                <p>Nhà cung cấp: {uploaded.provider}</p>
                <p>Storage key: {uploaded.storageKey}</p>
                <p>Dung lượng: {formatBytes(uploaded.bytes)}</p>
                {uploaded.url && (
                  <p>
                    URL:{" "}
                    <a href={uploaded.url} target="_blank" rel="noopener noreferrer" className="underline">
                      {uploaded.url}
                    </a>
                  </p>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading || (storage !== null && !configured)}
              className="inline-flex h-9 items-center gap-2 rounded-full bg-[#111] px-5 text-xs font-semibold text-white hover:bg-[#333] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-[#111]"
            >
              <FileVideo className="h-4 w-4" aria-hidden="true" />
              {isUploading ? "Đang tải lên..." : "Chọn tệp để tải lên"}
            </button>
          </div>
        </div>

        {/* Danh sách tệp */}
        <div className="overflow-hidden rounded-xl border border-[#e9e9e9] dark:border-[#333]">
          <div className="flex items-center justify-between border-b border-[#e9e9e9] px-4 py-3 text-sm font-medium dark:border-[#333]">
            <span>Tệp đã tải lên</span>
            <span className="text-xs font-normal text-[#777]">{assets.length} tệp</span>
          </div>
          {listError && (
            <p role="alert" className="px-4 pt-3 text-xs font-medium text-rose-600">
              {listError}
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#e9e9e9] text-xs text-[#777] dark:border-[#333]">
                  <th className="p-3 font-medium">Tên tệp</th>
                  <th className="p-3 font-medium">Loại</th>
                  <th className="p-3 font-medium">Dung lượng</th>
                  <th className="p-3 font-medium">Thời lượng</th>
                  <th className="p-3 font-medium">Bài học</th>
                  <th className="p-3 font-medium">Phát</th>
                  <th className="p-3 font-medium">
                    <span className="sr-only">Xoá</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f0f0] dark:divide-[#262626]">
                {assets.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#777]">
                      {loading ? "Đang tải danh sách tệp..." : "Chưa có tệp nào được tải lên."}
                    </td>
                  </tr>
                )}
                {assets.map((m) => (
                  <tr key={m.id}>
                    <td className="max-w-[220px] truncate p-3 font-medium" title={m.originalFilename}>
                      {m.originalFilename}
                    </td>
                    <td className="p-3">{categoryLabel[m.category]}</td>
                    <td className="p-3 tabular-nums">{formatBytes(m.sizeBytes)}</td>
                    <td className="p-3 tabular-nums">{m.durationSeconds ? formatDuration(m.durationSeconds) : "—"}</td>
                    <td className="min-w-[220px] p-3">
                      {m.category !== "VIDEO" ? (
                        <span className="text-[#999]">—</span>
                      ) : (
                        <select
                          aria-label={`Gắn ${m.originalFilename} vào bài học`}
                          value={m.lessonId ?? ""}
                          disabled={assigningId === m.id}
                          onChange={(e) => e.target.value && handleAssign(m, e.target.value)}
                          className="w-full rounded-lg border border-[#e9e9e9] bg-white px-2 py-1.5 text-xs disabled:opacity-50 dark:border-[#333] dark:bg-[#191919]"
                        >
                          <option value="">— Chưa gắn bài học —</option>
                          {lessonOptions.map((l) => (
                            <option key={l.id} value={l.id}>
                              {lessonOptionLabel(l)}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="p-3">
                      <a href={m.hlsUrl || m.url} target="_blank" rel="noopener noreferrer" className="font-medium underline">
                        {m.hlsUrl ? "HLS" : "Mở tệp"}
                      </a>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(m)}
                        disabled={deletingId !== null}
                        aria-label={`Xoá ${m.originalFilename}`}
                        title="Xoá tệp"
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#e9e9e9] px-3 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:border-[#333] dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {deletingId === m.id ? "Đang xoá..." : "Xoá"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
