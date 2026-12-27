import styles from "./AiTutorMascot.module.css";

interface AiTutorMascotProps {
  className?: string;
}

/** DMKLab's own animated AI tutor mark, shared by the feature and navigation. */
export function AiTutorMascot({ className = "" }: AiTutorMascotProps) {
  return (
    <span className={`${styles.mascot} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" fill="none" role="presentation">
        <defs>
          <linearGradient id="dmkTutorGreen" x1="18" y1="16" x2="82" y2="86" gradientUnits="userSpaceOnUse">
            <stop stopColor="#16C883" />
            <stop offset=".57" stopColor="#5DD940" />
            <stop offset="1" stopColor="#C9E73F" />
          </linearGradient>
        </defs>
        <path className={styles.body} d="M50 7C61 7 64 20 71 26C77 32 89 34 91 46C93 57 81 63 77 70C73 78 73 90 61 93C51 96 44 87 35 84C26 81 12 80 9 69C6 59 17 51 18 43C20 34 16 23 26 18C34 13 40 7 50 7Z" fill="url(#dmkTutorGreen)" />
        <g className={styles.eye}>
          <path d="M37 34C37 27 43 23 50 23H58C65 23 69 28 69 35V48H37V34Z" fill="white" />
          <path d="M50 30H58V46H50V30Z" fill="#172A22" />
        </g>
      </svg>
    </span>
  );
}
