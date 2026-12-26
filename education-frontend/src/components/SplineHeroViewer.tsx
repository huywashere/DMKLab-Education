"use client";

import React, { useState, useEffect, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { Bot, Box, Compass, MousePointer, Zap, ZapOff, CheckCircle } from "lucide-react";

// Dynamically import Spline to avoid SSR issues with WebGL canvas
const Spline = dynamic(() => import("@splinetool/react-spline"), {
  ssr: false,
  loading: () => <SplineLoadingSkeleton />,
});

const SplineLoadingSkeleton: React.FC = () => (
  <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-slate-50/80 dark:bg-slate-900/50">
    <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-900/60 flex items-center justify-center text-[#1865F2] dark:text-blue-300">
      <Compass className="w-6 h-6 animate-spin" />
    </div>
    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Đang tải mô hình 3D…</p>
  </div>
);

/** Quá thời gian này mà cảnh 3D chưa hiện (mạng chậm, bị chặn) thì báo và gợi ý chế độ nhẹ. */
const SCENE_TIMEOUT_MS = 15000;

/** Máy bật "tiết kiệm dữ liệu" hoặc "giảm chuyển động": mặc định dùng chế độ nhẹ, không tải 3D. */
const subscribeNoop = () => () => {};
const prefersLiteByDevice = () => {
  try {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    return Boolean(conn?.saveData) || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

interface SplineHeroViewerProps {
  isVi?: boolean;
}

export const SplineHeroViewer: React.FC<SplineHeroViewerProps> = ({ isVi = true }) => {
  const [activePreset, setActivePreset] = useState<"robot" | "quantum">("robot");
  const [splineKey, setSplineKey] = useState<number>(0);
  // null = người dùng chưa tự chọn: theo lựa chọn đã lưu, nếu không có thì theo cài đặt của máy.
  const [liteChoice, setLiteChoice] = useState<boolean | null>(null);
  const savedLite = useSyncExternalStore(
    subscribeNoop,
    () => {
      try {
        const v = localStorage.getItem("dmklab_lite_mode");
        return v === null ? null : v === "true";
      } catch {
        return null;
      }
    },
    () => null
  );
  const deviceLite = useSyncExternalStore(subscribeNoop, prefersLiteByDevice, () => false);
  const isLiteMode = liteChoice ?? savedLite ?? deviceLite;

  const toggleLiteMode = () => {
    const next = !isLiteMode;
    setLiteChoice(next);
    try {
      localStorage.setItem("dmklab_lite_mode", String(next));
    } catch {}
  };

  // Trạng thái tải của cảnh 3D hiện tại, gắn với splineKey để đổi cảnh là tự về "đang tải".
  const [loadedKey, setLoadedKey] = useState<number | null>(null);
  const [timedOutKey, setTimedOutKey] = useState<number | null>(null);
  const sceneLoaded = loadedKey === splineKey;
  const sceneTimedOut = timedOutKey === splineKey && !sceneLoaded;

  useEffect(() => {
    if (isLiteMode || sceneLoaded) return;
    const key = splineKey;
    const timer = setTimeout(() => setTimedOutKey(key), SCENE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isLiteMode, sceneLoaded, splineKey]);

  // Official high-performance verified Spline Community 3D Scenes
  const SCENES = {
    // Interactive AI Mascot Robot (Tracks cursor movement, responds to clicks)
    robot: {
      url: "https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode",
      title: isVi ? "Gia Sư Trợ Lý AI 3D" : "Socratic 3D AI Tutor",
      subtitle: isVi ? "Tự động hướng mắt theo chuột" : "Tracks cursor dynamically",
      tag: "Interactive Bot",
      badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    },
    // Quantum Crystal Cube (Reflective physics-based 3D geometric artifact)
    quantum: {
      url: "https://prod.spline.design/6Wq1Q7YGyM-iab9i/scene.splinecode",
      title: isVi ? "Khối Không Gian Toán Học" : "3D Quantum Geometry",
      subtitle: isVi ? "Vật lý quang học phản xạ ánh sáng" : "Reflective optics simulation",
      tag: "Math & Physics",
      badgeColor: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
    },
  };

  const currentScene = SCENES[activePreset];

  const handleSwitchPreset = (preset: "robot" | "quantum") => {
    setActivePreset(preset);
    setSplineKey((prev) => prev + 1); // Refresh canvas cleanly
  };

  return (
    <div className="w-full max-w-[450px] sm:max-w-[500px] bg-white dark:bg-[#0B172E] rounded-[36px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.1)] border border-slate-200 dark:border-slate-800 p-5 sm:p-7 flex flex-col relative select-none overflow-hidden">
      
      {/* 1. Header Toolbar: Preset Switcher & Lite Mode Toggle */}
      <div className="w-full flex items-center justify-between pb-3.5 mb-3 border-b border-slate-100 dark:border-slate-800 gap-2">
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-full">
          <button
            type="button"
            onClick={() => handleSwitchPreset("robot")}
            className={`px-3 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              activePreset === "robot"
                ? "bg-[#1865F2] text-white shadow-xs scale-102"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>{isVi ? "Robot AI 3D" : "AI Robot"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchPreset("quantum")}
            className={`px-3 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              activePreset === "quantum"
                ? "bg-[#1865F2] text-white shadow-xs scale-102"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>{isVi ? "Toán Học 3D" : "3D Math Cube"}</span>
          </button>
        </div>

        {/* Lite Mode Button & Live Status Badge */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleLiteMode}
            title={isLiteMode ? "Chuyển sang 3D WebGL (Đầy đủ hiệu ứng)" : "Chuyển sang chế độ Tiết kiệm pin & CPU (Thích hợp cho máy yếu/học sinh)"}
            className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-tight border flex items-center gap-1 transition-all cursor-pointer ${
              isLiteMode
                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700 font-extrabold"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-200"
            }`}
          >
            {isLiteMode ? <Zap className="w-3 h-3 text-amber-500 fill-amber-500" /> : <ZapOff className="w-3 h-3 text-slate-400" />}
            <span>{isLiteMode ? "Lite Mode" : "Tiết kiệm"}</span>
          </button>

          <span className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-1 rounded-full border ${currentScene.badgeColor}`}>
            {isLiteMode ? "Lite" : "3D"}
          </span>
        </div>
      </div>

      {/* 2. Interactive Stage: Either WebGL Spline OR Zero-GPU Lite Mode Vector Card */}
      <div className="relative w-full aspect-square max-w-[340px] sm:max-w-[360px] mx-auto rounded-3xl overflow-hidden bg-slate-50/50 dark:bg-[#071328] border border-slate-200/80 dark:border-slate-800 flex items-center justify-center">
        {isLiteMode ? (
          <div className="w-full h-full p-6 flex flex-col items-center justify-center text-center space-y-4 bg-radial from-blue-50/80 to-transparent dark:from-blue-950/20">
            <div className="w-24 h-24 rounded-3xl bg-blue-100 dark:bg-blue-900/40 border border-blue-200 dark:border-blue-800 flex items-center justify-center shadow-lg relative">
              {activePreset === "robot" ? (
                <Bot className="w-12 h-12 text-[#1865F2] dark:text-blue-400 animate-bounce" />
              ) : (
                <Box className="w-12 h-12 text-[#1865F2] dark:text-blue-400" />
              )}
              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px]">
                ✓
              </span>
            </div>
            <div>
              <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                {currentScene.title}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Chế độ nhẹ: không tải mô hình 3D
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 px-3 py-1 rounded-full">
              <CheckCircle className="w-3 h-3" />
              <span>Phù hợp máy yếu và mạng chậm</span>
            </div>
          </div>
        ) : (
          <>
            <Spline
              key={splineKey}
              scene={currentScene.url}
              onLoad={() => setLoadedKey(splineKey)}
              className="w-full h-full cursor-grab active:cursor-grabbing"
            />
            {!sceneLoaded && (
              <div className="absolute inset-0">
                {sceneTimedOut ? (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-slate-50 dark:bg-slate-900">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {isVi ? "Mô hình 3D tải lâu hơn bình thường." : "The 3D model is taking a while to load."}
                    </p>
                    <button
                      type="button"
                      onClick={toggleLiteMode}
                      className="px-3 py-1.5 rounded-full bg-[#1865F2] text-white text-xs font-bold cursor-pointer"
                    >
                      {isVi ? "Dùng chế độ nhẹ" : "Use lite mode"}
                    </button>
                  </div>
                ) : (
                  <SplineLoadingSkeleton />
                )}
              </div>
            )}
            {sceneLoaded && (
              <div className="absolute bottom-3 inset-x-0 mx-auto w-fit px-3 py-1 rounded-full bg-slate-900/70 backdrop-blur-xs text-white text-[10px] font-semibold flex items-center gap-1.5 shadow-md pointer-events-none">
                <MousePointer className="w-3 h-3 text-[#14BF96]" />
                <span>{isVi ? "Rê chuột hoặc kéo để xoay 360°" : "Hover or drag to rotate 360°"}</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. Spline Info Footer */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
        <div className="flex items-center justify-between text-xs">
          <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-2">
            <span>{currentScene.title}</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">
              • {currentScene.subtitle}
            </span>
          </h4>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-normal">
          {activePreset === "robot"
            ? isVi
              ? "Trợ lý 3D Socratic thông minh tự động liếc nhìn theo từng cử động chuột và tương tác trực tiếp khi nhấp."
              : "Interactive Socratic 3D companion responding directly to cursor movement and clicks."
            : isVi
              ? "Mô phỏng hình học không gian và tinh thể vật lý lượng tử với hiệu ứng đổ bóng & phản quang chân thực."
              : "Spatial geometry and quantum physics simulation with realistic realtime reflections."}
        </p>
      </div>
    </div>
  );
};

