import React from "react";

/** Hiện công thức $...$ (trong dòng) và $$...$$ (khối riêng) trong tin nhắn của gia sư AI. */
export const renderFormattedContent = (content: string) => {
  const parts = content.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g);
  return parts.map((part, index) => {
    if (part.startsWith("$$") && part.endsWith("$$")) {
      const formula = part.slice(2, -2).trim();
      return (
        <span
          key={index}
          className="block my-2 p-2 rounded-xl bg-blue-50/80 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-900/60 text-blue-900 dark:text-blue-200 font-mono font-bold text-center text-xs sm:text-sm overflow-x-auto"
        >
          {formula}
        </span>
      );
    } else if (part.startsWith("$") && part.endsWith("$")) {
      const formula = part.slice(1, -1).trim();
      return (
        <span
          key={index}
          className="inline-block px-1.5 py-0.5 mx-0.5 rounded-md bg-blue-50 dark:bg-blue-950/70 border border-blue-200/90 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-mono font-bold text-[11px] sm:text-xs shadow-xs"
        >
          {formula}
        </span>
      );
    }
    return <span key={index}>{part}</span>;
  });
};
