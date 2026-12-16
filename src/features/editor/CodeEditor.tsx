import { basicSetup } from "codemirror";
import { EditorView } from "@codemirror/view";
import { markdown } from "@codemirror/lang-markdown";
import { useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/useI18n";
import { edit } from "../../stores/workspace";
import { FindBar } from "./FindBar";
import { positions, remember } from "./positions";
import styles from "./editor.module.css";
export default function CodeEditor({
  noteId,
  initial,
}: {
  noteId: string;
  initial: string;
}) {
  const { t } = useI18n();
  const parent = useRef<HTMLDivElement>(null);
  const label = t.noteMarkdownAria;
  const [target, setTarget] = useState<EditorView>();
  useLayoutEffect(() => {
    const key = "m:" + noteId;
    const last = positions.get(key);
    const length = initial.replace(/\r\n/g, "\n").length;
    const view = new EditorView({
      parent: parent.current!,
      doc: initial,
      selection: last
        ? {
            anchor: Math.min(last.from, length),
            head: Math.min(last.to, length),
          }
        : undefined,
      extensions: [
        basicSetup,
        markdown(),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": label }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged)
            edit({ bodyMarkdown: update.state.doc.toString() });
        }),
      ],
    });
    setTarget(view);
    if (last) view.scrollDOM.scrollTop = last.top;
    return () => {
      const { anchor, head } = view.state.selection.main;
      remember(key, { from: anchor, to: head, top: view.scrollDOM.scrollTop });
      view.destroy();
    };
  }, [label, noteId]);
  return (
    <>
      {target && <FindBar target={target} />}
      <div ref={parent} className={styles.code} />
    </>
  );
}
