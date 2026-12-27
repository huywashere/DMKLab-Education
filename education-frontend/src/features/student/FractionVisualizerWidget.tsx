"use client";

import React, { useState } from "react";
import { RotateCcw, Sliders } from "@/components/icons";

/** Mô phỏng trực quan phân số (chia hình, tô phần, quy đồng). Chỉ dùng cho bài học về phân số. */
export const FractionVisualizerWidget: React.FC = () => {
  const [denominator, setDenominator] = useState<number>(6);
  const [selectedSlices, setSelectedSlices] = useState<number[]>([0, 1, 2]); // default 3/6 = 1/2

  const toggleSlice = (idx: number) => {
    setSelectedSlices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const numerator = selectedSlices.length;

  // Tính ước chung lớn nhất (GCD) để rút gọn phân số
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const commonDivisor = numerator > 0 ? gcd(numerator, denominator) : 1;
  const simplifiedNumerator = numerator / commonDivisor;
  const simplifiedDenominator = denominator / commonDivisor;
  const isEquivalentToOneHalf = numerator * 2 === denominator;

  const resetWidget = () => {
    setSelectedSlices([0, 1, 2]);
    setDenominator(6);
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F9F7F5] dark:bg-[#08152B] p-5 sm:p-6 space-y-5">
      {/* Widget Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-3.5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#5146C9] flex items-center justify-center text-white font-bold text-xs shadow-xs">
            ½
          </div>
          <div>
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <span>Mô Phỏng Trực Quan: Rút Gọn & Quy Đồng Mẫu Số</span>
              <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-[#5146C9] dark:text-blue-300">
                Thực hành tay
              </span>
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Nhấp vào các ô để tô màu tử số và quan sát sự biến đổi phân số tương đương
            </p>
          </div>
        </div>

        <button
          onClick={resetWidget}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Đặt lại</span>
        </button>
      </div>

      {/* Control: Denominator Selector */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5 text-[#5146C9]" />
          <span>Chọn số phần chia (Mẫu số):</span>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {[2, 3, 4, 6, 8, 12].map((d) => (
            <button
              key={d}
              onClick={() => {
                setDenominator(d);
                // Giữ lại các slice hợp lệ
                setSelectedSlices((prev) => prev.filter((i) => i < d));
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                denominator === d
                  ? "bg-[#5146C9] text-white border-[#5146C9] shadow-xs scale-105"
                  : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
              }`}
            >
              Chia {d} phần
            </button>
          ))}
        </div>
      </div>

      {/* Visual Interactive Fraction Bar */}
      <div className="space-y-3">
        <div className="flex justify-between items-center text-xs font-bold text-slate-600 dark:text-slate-400">
          <span>Thanh phân số trực quan ({numerator}/{denominator}):</span>
          <span className="text-emerald-600 dark:text-emerald-400 font-black">
            Đã chọn {numerator} phần
          </span>
        </div>

        {/* Clickable Slices Bar */}
        <div className="w-full h-14 bg-white dark:bg-slate-900 rounded-2xl p-1.5 border border-slate-300 dark:border-slate-700 flex gap-1 shadow-inner overflow-hidden">
          {Array.from({ length: denominator }).map((_, i) => {
            const isSelected = selectedSlices.includes(i);
            return (
              <button
                key={i}
                onClick={() => toggleSlice(i)}
                className={`flex-1 h-full rounded-xl transition-all duration-200 flex flex-col items-center justify-center font-black text-xs cursor-pointer select-none border ${
                  isSelected
                    ? "bg-[#14BF96] text-white border-[#0FA882] shadow-sm scale-[0.98]"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 border-dashed border-slate-300 dark:border-slate-600"
                }`}
                title={`Nhấp để ${isSelected ? "bỏ chọn" : "chọn"} phần ${i + 1}`}
              >
                <span>{i + 1}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Realtime Live Insight Box */}
      <div className="rounded-xl bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* Fraction Equation */}
          <div className="flex items-center gap-3 text-lg font-black text-slate-900 dark:text-white">
            <div className="flex flex-col items-center leading-none">
              <span className="text-[#14BF96] pb-1">{numerator}</span>
              <span className="w-6 h-0.5 bg-slate-900 dark:bg-white" />
              <span className="pt-1">{denominator}</span>
            </div>

            <span className="text-slate-400">=</span>

            <div className="flex flex-col items-center leading-none">
              <span className="text-[#5146C9] pb-1">{simplifiedNumerator}</span>
              <span className="w-6 h-0.5 bg-slate-900 dark:bg-white" />
              <span className="pt-1">{simplifiedDenominator}</span>
            </div>
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
            <p className="font-bold text-slate-900 dark:text-white">
              {simplifiedNumerator === numerator
                ? "Đây đã là phân số tối giản!"
                : `Rút gọn bằng cách chia cả tử và mẫu cho ${commonDivisor}`}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isEquivalentToOneHalf
                ? "Tuyệt vời! Phân số này có giá trị đúng bằng một nửa (1/2)."
                : `Giá trị tương đương: ${((numerator / denominator) * 100).toFixed(1)}%`}
            </p>
          </div>
        </div>

        {isEquivalentToOneHalf && (
          <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0">
            Chuẩn Một Nửa (50%) ✨
          </span>
        )}
      </div>
    </div>
  );
};
