"use client";

import { CodeEditor } from "@/components/code-editor";
import { LANGUAGES } from "@/lib/utils";

export function CodeView({ code, language }: { code: string; language: "cpp" | "java" | "python" }) {
  const lines = Math.min(Math.max(code.split("\n").length, 6), 40);
  return (
    <div className="overflow-hidden rounded-lg border border-stone-800">
      <div className="flex h-8 items-center justify-between bg-[#252526] px-3 text-xs text-stone-300">
        <span>{LANGUAGES.find((l) => l.id === language)?.label ?? language}</span>
        <span>{code.split("\n").length} lines</span>
      </div>
      <CodeEditor value={code} language={language} readOnly height={lines * 20 + 16} />
    </div>
  );
}
