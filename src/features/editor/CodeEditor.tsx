import { useImageDrop } from "./drop";
import { basicSetup } from "codemirror";
import { EditorView } from "@codemirror/view";
import { markdown } from "@codemirror/lang-markdown";
import { useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/useI18n";
import { clipboardImages, imageAlt, readImageDataUrl } from "./image";
import { storeImage } from "../../repositories/local";
import { edit, queueImage, useWorkspace } from "../../stores/workspace";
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
    let alive = true;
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
        EditorView.domEventHandlers({
          paste(event, target) {
            const files = clipboardImages(event.clipboardData);
            if (!files.length || event.clipboardData?.getData("text/plain"))
              return false;
            event.preventDefault();
            queueImage(async () => {
              for (const file of files) {
                const src = await storeImage(await readImageDataUrl(file));
                if (!alive || useWorkspace.getState().current?.id !== noteId)
                  return;
                target.dispatch(
                  target.state.replaceSelection(
                    "![" +
                      imageAlt(file).replaceAll("\\", "\\\\") +
                      "](" +
                      src +
                      ")",
                  ),
                );
              }
            });
            return true;
          },
        }),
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
      alive = false;
      view.destroy();
    };
  }, [label, noteId]);
  const drop = useImageDrop(noteId, (x, y) => {
    if (!target) return () => {};
    let pos = target.posAtCoords({ x, y }) ?? target.state.selection.main.head;
    return (src, alt) => {
      if (!parent.current?.contains(target.dom)) return;
      const reference = "![" + alt.replaceAll("\\", "\\\\") + "](" + src + ")";
      const from = Math.min(pos, target.state.doc.length);
      const line = target.state.doc.lineAt(from);
      const insert =
        from === line.from && line.length ? reference + "\n\n" : reference;
      pos = from + insert.length;
      target.dispatch({
        changes: { from, insert },
        selection: { anchor: pos },
        scrollIntoView: true,
      });
    };
  });
  return (
    <>
      {target && <FindBar target={target} />}
      <div ref={parent} className={styles.code} {...drop} />
    </>
  );
}
