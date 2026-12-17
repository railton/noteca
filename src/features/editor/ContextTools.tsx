import { ImageSize } from "./ImageSize";
import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { useI18n } from "../../i18n/useI18n";
import { Select } from "../../components/Select";
import styles from "./editor.module.css";

export function TableTools({ editor }: { editor: Editor }) {
  const { t } = useI18n();
  const header = editor.isActive("tableHeader");
  const command = () => editor.chain().focus();
  return (
    <>
      <button disabled={header} onClick={() => command().addRowBefore().run()}>
        {t.rowBefore}
      </button>
      <button onClick={() => command().addRowAfter().run()}>{t.addRow}</button>
      <button onClick={() => command().addColumnBefore().run()}>
        {t.columnBefore}
      </button>
      <button onClick={() => command().addColumnAfter().run()}>
        {t.addColumn}
      </button>
      <button
        className="danger"
        disabled={header}
        onClick={() => {
          if (window.confirm(t.confirmDelete)) command().deleteRow().run();
        }}
      >
        {t.deleteRow}
      </button>
      <button
        className="danger"
        onClick={() => {
          if (window.confirm(t.confirmDelete)) command().deleteColumn().run();
        }}
      >
        {t.deleteColumn}
      </button>
      <button
        className="danger"
        onClick={() => {
          if (window.confirm(t.confirmDelete)) command().deleteTable().run();
        }}
      >
        {t.deleteTable}
      </button>
    </>
  );
}

export function ContextTools({
  editor,
  preview,
}: {
  editor: Editor;
  preview: (image: HTMLImageElement) => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [point, setPoint] = useState<{ left: number; top: number }>();
  useEffect(() => {
    const dom = editor.view.dom;
    function context(event: MouseEvent) {
      if (event.shiftKey) return;
      event.preventDefault();
      const left = event.clientX,
        top = event.clientY;
      const hit = editor.view.posAtCoords({ left, top });
      const { from, to } = editor.state.selection;
      if (event.target instanceof HTMLImageElement) {
        editor.commands.setNodeSelection(editor.view.posAtDOM(event.target, 0));
      } else if (hit && (from === to || hit.pos < from || hit.pos > to))
        editor.commands.setTextSelection(hit.pos);
      setPoint({ left, top });
    }
    const outside = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) setPoint(undefined);
    };
    dom.addEventListener("contextmenu", context);
    window.addEventListener("pointerdown", outside);
    window.addEventListener("resize", outside);
    return () => {
      dom.removeEventListener("contextmenu", context);
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", outside);
    };
  }, [editor]);
  useEffect(() => {
    if (!point || !ref.current) return;
    const menu = ref.current;
    menu.style.left =
      Math.max(4, Math.min(point.left, innerWidth - menu.offsetWidth - 6)) +
      "px";
    menu.style.top =
      Math.max(4, Math.min(point.top, innerHeight - menu.offsetHeight - 6)) +
      "px";
    menu
      .querySelector<HTMLButtonElement>("button:not(:disabled)")
      ?.focus({ preventScroll: true });
  }, [point]);
  return (
    <>
      {editor.isActive("image") && (
        <ImageSize editor={editor} previewImage={preview} />
      )}
      {editor.isActive("codeBlock") && (
        <div className={styles.resize}>
          <Select
            variant="compact"
            align="left"
            label={t.codeLanguage}
            minListWidth={156}
            value={(editor.getAttributes("codeBlock").language as string) ?? ""}
            options={[
              { value: "", label: t.textNormal },
              ...Array.from(
                new Set([
                  "bash",
                  "css",
                  "html",
                  "javascript",
                  "json",
                  "python",
                  "rust",
                  "sql",
                  "typescript",
                  "yaml",
                  editor.getAttributes("codeBlock").language as string,
                ]),
              )
                .filter(Boolean)
                .map((name) => ({ value: name, label: name })),
            ]}
            onChange={(language) =>
              editor
                .chain()
                .focus()
                .updateAttributes("codeBlock", {
                  language: language || null,
                })
                .run()
            }
          />
          <small>{t.codeHint}</small>
        </div>
      )}
      {point && (
        <div
          ref={ref}
          className={"popup " + styles.context}
          style={point}
          onKeyDown={(e) => {
            if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
              e.preventDefault();
              const items = Array.from(
                e.currentTarget.querySelectorAll<HTMLButtonElement>(
                  "button:enabled",
                ),
              );
              const i = items.indexOf(e.target as HTMLButtonElement);
              const next =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? items.length - 1
                    : i + (e.key === "ArrowDown" ? 1 : -1);
              items[(next + items.length) % items.length]?.focus();
            }
            if (e.key === "Escape") {
              e.stopPropagation();
              setPoint(undefined);
              editor.commands.focus();
            }
          }}
          onBlur={(e) => {
            if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
              setPoint(undefined);
          }}
          onClick={() => setPoint(undefined)}
        >
          <button onClick={() => editor.chain().focus().selectAll().run()}>
            {t.selectAll}
          </button>
          <button
            onClick={() => window.dispatchEvent(new Event("noteca-find"))}
          >
            {t.findNote} <kbd>Ctrl+H</kbd>
          </button>
          {editor.isActive("table") ? (
            <TableTools editor={editor} />
          ) : (
            <>
              <button onClick={() => editor.chain().focus().toggleBold().run()}>
                {t.bold}
              </button>
              <button
                onClick={() => editor.chain().focus().toggleItalic().run()}
              >
                {t.italic}
              </button>
              <button
                disabled={!editor.can().undo()}
                onClick={() => editor.chain().focus().undo().run()}
              >
                {t.undo}
              </button>
              <button
                disabled={!editor.can().redo()}
                onClick={() => editor.chain().focus().redo().run()}
              >
                {t.redo}
              </button>
            </>
          )}
          <small>{t.nativeMenu}</small>
        </div>
      )}
    </>
  );
}
