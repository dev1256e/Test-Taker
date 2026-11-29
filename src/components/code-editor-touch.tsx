"use client";

import { useEffect, useRef } from "react";
import { EditorState, Compartment } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { bracketMatching, indentOnInput, indentUnit } from "@codemirror/language";
import { closeBrackets } from "@codemirror/autocomplete";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { python } from "@codemirror/lang-python";
import { oneDark } from "@codemirror/theme-one-dark";

type Props = {
  value: string;
  language: "cpp" | "java" | "python";
  onChange?: (value: string) => void;
  readOnly?: boolean;
  height?: string | number;
  onPasteBlocked?: () => void;
  blockPaste?: boolean;
};

const langExt = (l: Props["language"]) => (l === "cpp" ? cpp() : l === "java" ? java() : python());

const theme = EditorView.theme({
  "&": { height: "100%", fontSize: "15px", backgroundColor: "#1e1e1e" },
  ".cm-scroller": { fontFamily: "ui-monospace, Menlo, Consolas, monospace", lineHeight: "1.55" },
  ".cm-gutters": { backgroundColor: "#1e1e1e", border: "none" },
  ".cm-content": { paddingBottom: "30vh" }, // room to scroll the last lines up comfortably
});

/**
 * Touch-friendly code editor (CodeMirror 6) for iPads and phones.
 * Same props as the Monaco-based CodeEditor.
 */
export default function TouchCodeEditor({
  value,
  language,
  onChange,
  readOnly = false,
  height = "100%",
  onPasteBlocked,
  blockPaste = false,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const langComp = useRef(new Compartment());
  const roComp = useRef(new Compartment());
  const cb = useRef({ onChange, onPasteBlocked, blockPaste });
  cb.current = { onChange, onPasteBlocked, blockPaste };

  useEffect(() => {
    if (!host.current) return;
    const blocked = (e: Event, report: boolean) => {
      if (!cb.current.blockPaste) return false;
      e.preventDefault();
      if (report) cb.current.onPasteBlocked?.();
      return true;
    };
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          drawSelection(),
          history(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          indentUnit.of("    "),
          EditorState.tabSize.of(4),
          keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
          langComp.current.of(langExt(language)),
          roComp.current.of([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
          oneDark,
          theme,
          EditorView.contentAttributes.of({
            autocorrect: "off",
            autocapitalize: "off",
            spellcheck: "false",
            autocomplete: "off",
            "data-gramm": "false",
          }),
          EditorView.domEventHandlers({
            paste: (e) => blocked(e, true),
            drop: (e) => blocked(e, true),
            copy: (e) => blocked(e, false),
            cut: (e) => blocked(e, false),
          }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) cb.current.onChange?.(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
    // Created once; later prop changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Outside value changes (e.g. switching language resets the starter code).
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const cur = v.state.doc.toString();
    if (cur !== value) v.dispatch({ changes: { from: 0, to: cur.length, insert: value } });
  }, [value]);

  useEffect(() => {
    view.current?.dispatch({ effects: langComp.current.reconfigure(langExt(language)) });
  }, [language]);

  useEffect(() => {
    view.current?.dispatch({
      effects: roComp.current.reconfigure([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
    });
  }, [readOnly]);

  return <div ref={host} style={{ height }} className="h-full overflow-hidden" data-editor="touch" />;
}
