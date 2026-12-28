"use client";

import React, {
  useEffect,
  useRef,
  useState,
  useImperativeHandle,
  forwardRef,
} from "react";
import { Loader } from "@/components/ui/Loader";
import "@vidstack/react/player/styles/default/theme.css";
import "@vidstack/react/player/styles/default/layouts/video.css";
import {
  MediaPlayer,
  MediaProvider,
  Track,
  Poster,
  isHLSProvider,
  type MediaPlayerInstance,
  type MediaTimeUpdateEventDetail,
} from "@vidstack/react";
import {
  DefaultVideoLayout,
  defaultLayoutIcons,
} from "@vidstack/react/player/layouts/default";
import {
  type VidstackPlayerHandle,
  type VidstackPlayerProps,
  type VidstackChapter,
  VIETNAMESE_TRANSLATIONS,
  generateChaptersVtt,
} from "@/lib/video-helpers";

export * from "@/lib/video-helpers";

export const VidstackPlayer = forwardRef<VidstackPlayerHandle, VidstackPlayerProps>(
  (
    {
      src = "",
      poster,
      title = "Video bài học DMKLab",
      initialTime = 0,
      chapters = [],
      subtitlesUrl,
      defaultSubtitles = false,
      onTimeUpdate,
      onPlay,
      onPause,
      onEnded,
      onReady,
      className = "",
      ambientGlow = true,
    },
    ref
  ) => {
    const playerRef = useRef<MediaPlayerInstance | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    const [isClient, setIsClient] = useState(false);
    const [subtitlesBlobUrl, setSubtitlesBlobUrl] = useState<string | null>(null);
    const [chaptersBlobUrl, setChaptersBlobUrl] = useState<string | null>(null);

    const safeInitialTime = Math.max(
      0,
      isNaN(initialTime) || !isFinite(initialTime) ? 0 : initialTime
    );

    // Skip animation state
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentSec, setCurrentSec] = useState(safeInitialTime);
    const [durationSec, setDurationSec] = useState(0);
    const [skipBadge, setSkipBadge] = useState<"-10s" | "+10s" | null>(null);

    const skipTimerRef = useRef<NodeJS.Timeout | null>(null);
    const hasResumedRef = useRef(false);
    const hasFiredReadyRef = useRef(false);
    const prevSrcRef = useRef(src);
    const prevInitialTimeRef = useRef(safeInitialTime);
    const currentSecRef = useRef(safeInitialTime);
    const durationSecRef = useRef(0);
    const isPlayingRef = useRef(false);

    useEffect(() => {
      currentSecRef.current = currentSec;
    }, [currentSec]);

    useEffect(() => {
      durationSecRef.current = durationSec;
    }, [durationSec]);

    useEffect(() => {
      isPlayingRef.current = isPlaying;
    }, [isPlaying]);

    // Client mount detection and timer cleanup
    useEffect(() => {
      setIsClient(true);
      return () => {
        if (skipTimerRef.current) clearTimeout(skipTimerRef.current);
      };
    }, []);

    // Chỉ gắn phụ đề khi bài học có tệp phụ đề thật. Không dùng phụ đề mẫu: nội dung mẫu
    // (về phân số) sẽ hiện sai trên video của môn khác.
    useEffect(() => {
      if (!isClient) return;
      setSubtitlesBlobUrl(subtitlesUrl || null);
    }, [isClient, subtitlesUrl]);

    // Tạo blob URL cho chapters VTT (chỉ tạo lại khi nội dung chapters hoặc mốc duration thay đổi thực sự)
    const safeChapters = Array.isArray(chapters) ? chapters : [];
    const chaptersSerialized = JSON.stringify(safeChapters);
    const normalizedDuration = Math.round((durationSec || 0) / 10) * 10;
    useEffect(() => {
      const parsedChapters: VidstackChapter[] = JSON.parse(chaptersSerialized);
      if (!isClient || parsedChapters.length === 0) {
        setChaptersBlobUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
        return;
      }
      const vtt = generateChaptersVtt(parsedChapters, normalizedDuration || 3600);
      const blob = new Blob([vtt], { type: "text/vtt" });
      const blobUrl = URL.createObjectURL(blob);
      setChaptersBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return blobUrl;
      });
      return () => {
        URL.revokeObjectURL(blobUrl);
      };
    }, [isClient, chaptersSerialized, normalizedDuration]);

    // Reset cờ khôi phục thời gian và ready khi nguồn video hoặc initialTime thay đổi
    useEffect(() => {
      const srcChanged = prevSrcRef.current !== src;
      const initialTimeChanged = prevInitialTimeRef.current !== safeInitialTime;

      if (srcChanged || initialTimeChanged) {
        prevSrcRef.current = src;
        prevInitialTimeRef.current = safeInitialTime;
        hasResumedRef.current = false;
        hasFiredReadyRef.current = false;
        setCurrentSec(safeInitialTime);

        // Nếu nguồn video không đổi (chỉ đổi initialTime) và player đã canPlay thì seek ngay
        if (!srcChanged && playerRef.current && playerRef.current.state?.canPlay) {
          try {
            playerRef.current.currentTime = safeInitialTime;
            hasResumedRef.current = true;
          } catch {
            // Player may still be initializing
          }
        }
      }
    }, [src, safeInitialTime]);

    // Hiển thị hiệu ứng tua nhanh/lùi (+10s hoặc -10s)
    const triggerSkip = (type: "-10s" | "+10s") => {
      setSkipBadge(type);
      if (skipTimerRef.current) clearTimeout(skipTimerRef.current);
      skipTimerRef.current = setTimeout(() => {
        setSkipBadge(null);
      }, 700);
    };

    // Double click to skip 10s left or right
    const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
      // Bỏ qua nếu người dùng nhấp đúp vào nút bấm hoặc thanh điều khiển của player
      if (
        (e.target as HTMLElement)?.closest(
          "button, [role='button'], a, input, [role='slider'], [data-media-slider], .vds-controls"
        )
      ) {
        return;
      }
      if (!containerRef.current || !playerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const width = rect.width;
      if (width <= 0) return;
      const clickX = e.clientX - rect.left;

      const rawCurrent = playerRef.current.currentTime;
      const cur = Math.max(
        0,
        typeof rawCurrent === "number" && !isNaN(rawCurrent) && isFinite(rawCurrent)
          ? rawCurrent
          : (currentSec || 0)
      );

      if (clickX < width * 0.35) {
        // Rewind 10s
        const target = Math.max(0, cur - 10);
        try {
          playerRef.current.currentTime = target;
        } catch {
          // Gracefully ignore early seek if media not ready
        }
        setCurrentSec(target);
        triggerSkip("-10s");
      } else if (clickX > width * 0.65) {
        // Fast forward 10s
        const rawDur = playerRef.current.duration;
        const maxDur = Math.max(
          cur,
          typeof rawDur === "number" && !isNaN(rawDur) && isFinite(rawDur)
            ? rawDur
            : (durationSec || 999999)
        );
        const target = Math.min(maxDur, cur + 10);
        try {
          playerRef.current.currentTime = target;
        } catch {
          // Gracefully ignore early seek if media not ready
        }
        setCurrentSec(target);
        triggerSkip("+10s");
      }
    };

    // Expose stable imperative handle to parent component
    useImperativeHandle(
      ref,
      () => ({
        play: () => {
          return playerRef.current?.play().catch(() => {
            // Gracefully handle media not ready or autoplay restriction
            return undefined;
          });
        },
        pause: () => {
          playerRef.current?.pause();
        },
        seekTo: (seconds: number) => {
          const safeSeconds = Math.max(
            0,
            isNaN(seconds) || !isFinite(seconds) ? 0 : seconds
          );
          if (playerRef.current) {
            try {
              playerRef.current.currentTime = safeSeconds;
            } catch {
              // Gracefully handle seek on unready media
            }
          }
          setCurrentSec(safeSeconds);
        },
        getCurrentTime: () => {
          if (playerRef.current) {
            const rawCur = playerRef.current.currentTime;
            const stateCur = playerRef.current.state?.currentTime;
            const cur = typeof rawCur === "number" && !isNaN(rawCur) && isFinite(rawCur)
              ? rawCur
              : (typeof stateCur === "number" && !isNaN(stateCur) && isFinite(stateCur)
                  ? stateCur
                  : (currentSecRef.current || 0));
            return cur;
          }
          return currentSecRef.current || 0;
        },
        getDuration: () => {
          if (playerRef.current) {
            const rawDur = playerRef.current.duration;
            const stateDur = playerRef.current.state?.duration;
            const dur = typeof rawDur === "number" && !isNaN(rawDur) && isFinite(rawDur) && rawDur > 0
              ? rawDur
              : (typeof stateDur === "number" && !isNaN(stateDur) && isFinite(stateDur) && stateDur > 0
                  ? stateDur
                  : (durationSecRef.current || 0));
            return dur;
          }
          return durationSecRef.current || 0;
        },
        getIsPlaying: () => {
          if (playerRef.current) {
            return !playerRef.current.paused || Boolean(playerRef.current.state?.playing);
          }
          return isPlayingRef.current;
        },
        get rawPlayer() {
          return playerRef.current;
        },
      }),
      []
    );

    // Xử lý sự kiện MediaPlayer
    const handleCanPlay = () => {
      // Khôi phục mốc initialTime chính xác khi video sẵn sàng
      if (!hasResumedRef.current) {
        hasResumedRef.current = true;
        const targetTime = safeInitialTime;
        if (playerRef.current) {
          try {
            playerRef.current.currentTime = targetTime;
          } catch {
            // Gracefully handle early seek
          }
        }
      }
      const rawDur = playerRef.current?.duration;
      if (typeof rawDur === "number" && !isNaN(rawDur) && isFinite(rawDur) && rawDur > 0) {
        setDurationSec(rawDur);
      }
      if (onReady && playerRef.current && !hasFiredReadyRef.current) {
        hasFiredReadyRef.current = true;
        onReady(playerRef.current);
      }
    };

    const handleDurationChange = (detail: number) => {
      if (typeof detail === "number" && !isNaN(detail) && isFinite(detail) && detail > 0) {
        setDurationSec(detail);
      }
    };

    const handleTimeUpdate = (detail: MediaTimeUpdateEventDetail) => {
      const curTime = typeof detail?.currentTime === "number" && !isNaN(detail.currentTime)
        ? detail.currentTime
        : (playerRef.current?.currentTime || 0);
      setCurrentSec(curTime);
      const rawDur = playerRef.current?.duration;
      const dur = typeof rawDur === "number" && !isNaN(rawDur) && isFinite(rawDur) && rawDur > 0
        ? rawDur
        : (durationSec || 0);
      if (dur > 0 && dur !== durationSec) {
        setDurationSec(dur);
      }
      if (onTimeUpdate) {
        onTimeUpdate(curTime, dur);
      }
    };

    const handlePlay = () => {
      setIsPlaying(true);
      if (onPlay) onPlay();
    };

    const handlePause = () => {
      setIsPlaying(false);
      if (onPause) onPause();
    };

    const handleEnded = () => {
      setIsPlaying(false);
      if (onEnded) onEnded();
    };

    // Chuẩn hóa MediaSrc object có type tường minh để Vidstack provider loader nhận diện chuẩn HLS (.m3u8) và MP4/WebM
    const normalizedMediaSrc = typeof src === "string" && src
      ? {
          src,
          type: src.includes(".m3u8")
            ? ("application/x-mpegurl" as const)
            : src.includes(".webm")
            ? ("video/webm" as const)
            : ("video/mp4" as const),
        }
      : src || undefined;

    return (
      <div className={`relative group/player ${className}`}>
        {/* 1. Dynamic Ambient Backlight Glow (Cinema Effect) */}
        {ambientGlow && (
          <div
            aria-hidden="true"
            className={`absolute -inset-3 sm:-inset-5 bg-gradient-to-tr from-blue-600/30 via-indigo-600/25 to-teal-400/25 blur-2xl sm:blur-3xl rounded-3xl transition-all duration-700 pointer-events-none ${
              isPlaying ? "opacity-85 scale-100" : "opacity-40 scale-95"
            }`}
          />
        )}

        {/* 2. Main Player Frame */}
        <div
          ref={containerRef}
          onDoubleClick={handleDoubleClick}
          className="relative dmklab-vidstack-container bg-slate-950 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border border-slate-800/80 transition-shadow duration-300"
        >
          {/* Quick Double-Tap Skip Indicator Visual Ripple */}
          {skipBadge && (
            <div className="absolute inset-0 z-30 pointer-events-none flex items-center justify-around">
              {skipBadge === "-10s" ? (
                <div className="flex flex-col items-center justify-center w-24 h-24 rounded-full bg-slate-950/85 backdrop-blur-md text-white border border-white/20 shadow-2xl animate-in zoom-in-75 duration-200">
                  <span className="text-xl font-black">⏪ 10s</span>
                  <span className="text-[10px] text-slate-300 font-bold uppercase tracking-wider">
                    Lùi lại
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center w-24 h-24 rounded-full bg-slate-950/85 backdrop-blur-md text-white border border-white/20 shadow-2xl animate-in zoom-in-75 duration-200">
                  <span className="text-xl font-black">10s ⏩</span>
                  <span className="text-[10px] text-slate-300 font-bold uppercase tracking-wider">
                    Tua nhanh
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Vidstack Media Player Engine */}
          {isClient ? (
            <MediaPlayer
              ref={playerRef}
              className="w-full aspect-video bg-slate-950 text-white font-sans ring-0 outline-none"
              title={title}
              src={normalizedMediaSrc}
              poster={poster}
              currentTime={safeInitialTime}
              crossOrigin
              playsInline
              onLoadedMetadata={handleCanPlay}
              onCanPlay={handleCanPlay}
              onCanPlayThrough={handleCanPlay}
              onDurationChange={handleDurationChange}
              onTimeUpdate={handleTimeUpdate}
              onPlay={handlePlay}
              onPause={handlePause}
              onEnded={handleEnded}
              onProviderChange={(provider) => {
                // hls.js mặc định đoán mạng 500 kbps nên mở đầu bằng bản thấp nhất (mờ); đoán 5 Mbps để vào thẳng 720p/1080p, mạng yếu thì tự hạ.
                if (isHLSProvider(provider)) provider.config = { abrEwmaDefaultEstimate: 5_000_000 };
              }}
            >
              <MediaProvider>
                {poster && (
                  <Poster
                    className="vds-poster object-cover"
                    src={poster}
                    alt={title}
                  />
                )}
                {subtitlesBlobUrl && (
                  <Track
                    src={subtitlesBlobUrl}
                    kind="subtitles"
                    label="Tiếng Việt"
                    lang="vi"
                    default={defaultSubtitles}
                  />
                )}
                {chaptersBlobUrl && (
                  <Track
                    src={chaptersBlobUrl}
                    kind="chapters"
                    label="Mục lục"
                    lang="vi"
                    default
                  />
                )}
              </MediaProvider>

              {/* Default Vidstack Video Layout with full Vietnamese localization */}
              <DefaultVideoLayout
                icons={defaultLayoutIcons}
                translations={VIETNAMESE_TRANSLATIONS}
                // Mặc định Vidstack dùng bố cục điện thoại khi cao < 380px: khung 16:9 rộng ~640px trên máy tính
                // chỉ cao ~360px nên mất thanh điều khiển đầy đủ. Chỉ xét chiều rộng.
                smallLayoutWhen={({ width }) => width < 576}
              />
            </MediaPlayer>
          ) : (
            <div className="w-full aspect-video bg-slate-950 flex flex-col items-center justify-center text-white gap-3">
              <Loader size={44} label="Đang chuẩn bị trình phát" />
              <span className="text-xs font-medium text-slate-300">
                Đang chuẩn bị trình phát Vidstack Player...
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }
);

VidstackPlayer.displayName = "VidstackPlayer";

// Backward compatibility export
export const PlyrVideoPlayer = VidstackPlayer;
