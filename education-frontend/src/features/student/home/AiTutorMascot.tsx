"use client";

import { useEffect, useRef, useState } from "react";
import "./AiTutorMascot.css";

interface AiTutorMascotProps {
  className?: string;
  interactive?: boolean;
}

/** DMKLab's own animated AI tutor mark, shared by the feature and navigation. */
export function AiTutorMascot({ className = "", interactive = false }: AiTutorMascotProps) {
  const [celebrating, setCelebrating] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (resetTimer.current) clearTimeout(resetTimer.current);
  }, []);

  const celebrate = () => {
    if (!interactive) return;
    if (resetTimer.current) clearTimeout(resetTimer.current);
    setCelebrating(false);
    requestAnimationFrame(() => setCelebrating(true));
    resetTimer.current = setTimeout(() => setCelebrating(false), 1500);
  };

  return (
    <span
      className={`dmk-ai-mascot ${celebrating ? "dmk-ai-mascot-celebrating" : ""} ${interactive ? "dmk-ai-mascot-interactive" : ""} ${className}`}
      aria-hidden={interactive ? undefined : true}
      aria-label={interactive ? "Chạm để gia sư AI chào em" : undefined}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? celebrate : undefined}
      onKeyDown={interactive ? (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          celebrate();
        }
      } : undefined}
    >
      <svg viewBox="0 0 100 100" fill="none" role="presentation">
        <defs>
          <linearGradient id="dmkTutorGreen" x1="50" y1="8" x2="54" y2="95" gradientUnits="userSpaceOnUse">
            <stop stopColor="#18C960" />
            <stop offset=".53" stopColor="#48D53E" />
            <stop offset="1" stopColor="#B9E52D" />
          </linearGradient>
        </defs>
        <path className="dmk-ai-mascot-body" d="M50 5C61 5 67 16 74 26C81 36 92 41 94 52C96 63 85 70 76 77C67 84 62 95 51 96C40 97 34 86 25 78C15 70 5 65 5 54C5 43 16 37 24 28C32 18 39 5 50 5Z" fill="url(#dmkTutorGreen)" />
        <g className="dmk-ai-mascot-eye">
          <path d="M31 28H69V58H31V28Z" fill="white" />
          <path className="dmk-ai-mascot-pupil" d="M43 28H59V48H43V28Z" fill="#152820" />
        </g>
        <path className="dmk-ai-mascot-smile" d="M37 67C46 76 58 76 66 66" stroke="#258B38" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  );
}
