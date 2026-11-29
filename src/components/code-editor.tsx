"use client";

import Editor, { type OnMount } from "@monaco-editor/react";
import dynamic from "next/dynamic";
import { LANGUAGES } from "@/lib/utils";
import { isTouchFirst, useClientValue } from "@/lib/device";

// Phones and tablets get CodeMirror (works with on-screen keyboards); only they download it.
const TouchCodeEditor = dynamic(() => import("./code-editor-touch"), {
  ssr: false,
  loading: () => <div className="p-4 text-sm text-stone-400">Loading editor…</div>,
});

type Props = {
  value: string;
  language: "cpp" | "java" | "python";
  onChange?: (value: string) => void;
  readOnly?: boolean;
  height?: string | number;
  /** Called when the student tries to paste (blocked). */
  onPasteBlocked?: () => void;
  blockPaste?: boolean;
};

export function CodeEditor(props: Props) {
  const touch = useClientValue(isTouchFirst, null as boolean | null);
  if (touch === null) return <div className="p-4 text-sm text-stone-400">Loading editor…</div>;
  return touch ? <TouchCodeEditor {...props} /> : <MonacoCodeEditor {...props} />;
}

function MonacoCodeEditor({
  value,
  language,
  onChange,
  readOnly = false,
  height = "100%",
  onPasteBlocked,
  blockPaste = false,
}: Props) {
  const monacoLang = LANGUAGES.find((l) => l.id === language)?.monaco ?? "plaintext";

  const handleMount: OnMount = (editor, monaco) => {
    if (!blockPaste) return;
    const block = () => onPasteBlocked?.();
    // Ctrl/Cmd+V and Shift+Insert become no-ops (document-level paste is also blocked).
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyV, block);
    editor.addCommand(monaco.KeyMod.Shift | monaco.KeyCode.Insert, block);
    // Copy/cut out of the editor is blocked too.
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyC, () => {});
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyX, () => {});
  };

  return (
    <Editor
      height={height}
      language={monacoLang}
      value={value}
      theme="vs-dark"
      onChange={(v) => onChange?.(v ?? "")}
      onMount={handleMount}
      options={{
        readOnly,
        minimap: { enabled: false },
        fontSize: 14,
        tabSize: 4,
        scrollBeyondLastLine: false,
        automaticLayout: true,
        contextmenu: false,
        dragAndDrop: false,
        dropIntoEditor: { enabled: false },
        pasteAs: { enabled: false },
        quickSuggestions: false,
        suggestOnTriggerCharacters: false,
        wordBasedSuggestions: "off",
        parameterHints: { enabled: false },
        renderLineHighlight: readOnly ? "none" : "line",
      }}
      loading={<div className="p-4 text-sm text-stone-400">Loading editor…</div>}
    />
  );
}
