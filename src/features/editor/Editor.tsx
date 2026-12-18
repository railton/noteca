import { useImageDrop } from "./drop";
import { ImagePreview } from "./ImagePreview";
import {
  lazy,
  Suspense,
  useLayoutEffect,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { EditorContent, useEditor, type Editor as Tip } from "@tiptap/react";
import { positions, remember } from "./positions";
import { insertPlainText, insertClipboard } from "./paste";
import { editorExtensions } from "./extensions";
import { FindBar } from "./FindBar";
import { ContextTools, TableTools } from "./ContextTools";
import { printNote } from "./print";
import { TableDialog } from "./TableDialog";
import { HistoryDialog } from "./HistoryDialog";
import { Select } from "../../components/Select";
import {
  Bold,
  Italic,
  Strikethrough,
  List,
  ListOrdered,
  ListChecks,
  Link,
  Quote,
  Code,
  SquareCode,
  Table,
  Minus,
  Undo2,
  Redo2,
  Maximize2,
  Minimize2,
  Eye,
  Check,
  Folder,
  FileDown,
  Printer,
  Search,
  MoreHorizontal,
  Star,
  History,
  X,
} from "lucide-react";
import {
  allowed,
  visual,
  source,
  plain,
  exported,
  extractImages,
} from "./markdown";
import {
  clipboardImages,
  imageAlt,
  readImageDataUrl,
  readNativeClipboardImage,
} from "./image";
import {
  defaultFontSize,
  queueImage,
  processingImages,
  edit,
  flush,
  prefer,
  reload,
  report,
  resolveFeatures,
  run,
  useWorkspace,
} from "../../stores/workspace";
import { db, exportFile, storeImage } from "../../repositories/local";
import { getMessages } from "../../i18n";
import { useI18n } from "../../i18n/useI18n";
import type { Note } from "../../types";
import styles from "./editor.module.css";

const CodeEditor = lazy(() => import("./CodeEditor"));

function Toolbar({ editor: e }: { editor: Tip }) {
  const { t } = useI18n();
  const [tableOpen, setTableOpen] = useState(false);
  const inCell = e.isActive("table");
  const disabled = (type: string) =>
    e.isActive("codeBlock")
      ? type !== "codeBlock"
      : inCell && !["bold", "italic", "strike", "link", "code"].includes(type);
  const [link, setLink] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const chain = () => e.chain().focus();
  const controls = [
    [t.bold, Bold, "bold", () => chain().toggleBold().run()],
    [t.italic, Italic, "italic", () => chain().toggleItalic().run()],
    [t.strike, Strikethrough, "strike", () => chain().toggleStrike().run()],
    [t.bulletList, List, "bulletList", () => chain().toggleBulletList().run()],
    [
      t.orderedList,
      ListOrdered,
      "orderedList",
      () => chain().toggleOrderedList().run(),
    ],
    [t.checklist, ListChecks, "taskList", () => chain().toggleTaskList().run()],
    [
      t.link,
      Link,
      "link",
      () => {
        setLink(e.getAttributes("link").href ?? "");
        dialog.current?.showModal();
      },
    ],
    [t.quote, Quote, "blockquote", () => chain().toggleBlockquote().run()],
    [t.inlineCode, Code, "code", () => chain().toggleCode().run()],
    [
      t.codeBlock,
      SquareCode,
      "codeBlock",
      () => chain().toggleCodeBlock().run(),
    ],
    [t.table, Table, "table", () => setTableOpen(true)],
    [
      t.separator,
      Minus,
      "horizontalRule",
      () => chain().setHorizontalRule().run(),
    ],
  ] as const;
  const shortcuts: Record<string, string> = {
    bold: "Ctrl+B",
    italic: "Ctrl+I",
    strike: "Ctrl+Shift+S",
    code: "Ctrl+E",
    codeBlock: "Ctrl+Alt+C",
    bulletList: "Ctrl+Shift+8",
    orderedList: "Ctrl+Shift+7",
  };
  const buttons = controls.map(([label, Icon, type, cmd]) => (
    <button
      key={type}
      title={shortcuts[type] ? label + " · " + shortcuts[type] : label}
      aria-label={label}
      aria-pressed={e.isActive(type)}
      disabled={disabled(type)}
      onClick={cmd}
    >
      <Icon />
    </button>
  ));
  return (
    <div className={styles.toolbar} role="group" aria-label={t.formatting}>
      <button
        aria-label={t.undo}
        title={t.undo + " · Ctrl+Z"}
        disabled={!e.can().undo()}
        onClick={() => chain().undo().run()}
      >
        <Undo2 />
      </button>
      <button
        aria-label={t.redo}
        title={t.redo + " · Ctrl+Shift+Z"}
        disabled={!e.can().redo()}
        onClick={() => chain().redo().run()}
      >
        <Redo2 />
      </button>
      <Select
        variant="compact"
        align="left"
        ariaLabel={t.textStyle}
        minListWidth={128}
        disabled={inCell || e.isActive("codeBlock")}
        value={Number(e.getAttributes("heading").level ?? 0)}
        options={[
          { value: 0, label: t.textNormal },
          ...[1, 2, 3, 4, 5, 6].map((i) => ({ value: i, label: `H${i}` })),
        ]}
        onChange={(level) => {
          if (level)
            chain()
              .setHeading({ level: level as 1 | 2 | 3 | 4 | 5 | 6 })
              .run();
          else chain().setParagraph().run();
        }}
      />
      {buttons.slice(0, 3)}
      <div className={styles.lists}>{buttons.slice(3, 6)}</div>
      <div className={styles.extra}>{buttons.slice(6)}</div>
      <details>
        <summary aria-label={t.moreTools} title={t.moreTools}>
          <MoreHorizontal />
        </summary>
        <div
          className="popup"
          onClick={(ev) =>
            ev.currentTarget.parentElement?.removeAttribute("open")
          }
        >
          {controls.map(([label, Icon, type, cmd]) => (
            <button key={type} disabled={disabled(type)} onClick={cmd}>
              <Icon />
              {label}
            </button>
          ))}
          {e.isActive("table") && <TableTools editor={e} />}
        </div>
      </details>
      {tableOpen && (
        <TableDialog
          close={() => setTableOpen(false)}
          insert={(size) => {
            const ok = e.commands.insertTable({ ...size, withHeaderRow: true });
            if (ok) e.commands.focus();
            return ok;
          }}
        />
      )}
      <dialog ref={dialog}>
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            dialog.current?.close();
            if (link)
              chain().extendMarkRange("link").setLink({ href: link }).run();
            else chain().extendMarkRange("link").unsetLink().run();
          }}
        >
          <h2>{t.editLink}</h2>
          <label>
            {t.linkAddressLabel}
            <input
              autoFocus
              value={link}
              onChange={(ev) => setLink(ev.target.value)}
            />
          </label>
          <div className="row">
            <button type="button" onClick={() => dialog.current?.close()}>
              {t.cancel}
            </button>
            <button className="primary" disabled={!!link && !allowed(link)}>
              {link ? t.apply : t.removeLink}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

function Visual({
  noteId,
  doc,
}: {
  noteId: string;
  doc: ReturnType<typeof visual>;
}) {
  const { t } = useI18n();
  const spellcheck = useWorkspace((s) => s.prefs.spellcheck ?? false);
  const [preview, show] = useState<HTMLImageElement>();
  const [missing, warn] = useState(false);
  const pasteHandled = useRef(false);
  const pasteTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(pasteTimer.current), []);

  const editor = useEditor({
    extensions: editorExtensions,
    content: doc,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: { "aria-label": t.noteContentAria },
      handleKeyDown(view, event) {
        if (
          (event.ctrlKey || event.metaKey) &&
          !event.altKey &&
          !event.shiftKey &&
          event.key.toLowerCase() === "v"
        ) {
          pasteHandled.current = false;
          clearTimeout(pasteTimer.current);
          pasteTimer.current = window.setTimeout(() => {
            if (
              pasteHandled.current ||
              view.isDestroyed ||
              useWorkspace.getState().current?.id !== noteId
            )
              return;
            queueImage(async () => {
              try {
                const data = await readNativeClipboardImage();
                const src = data && (await storeImage(data));
                if (
                  !src ||
                  view.isDestroyed ||
                  useWorkspace.getState().current?.id !== noteId
                )
                  return;
                const alt = getMessages(
                  useWorkspace.getState().prefs.language,
                ).pastedImageAlt;
                const node = view.state.schema.nodes.image?.create({
                  src,
                  alt,
                });
                if (!node) return;
                view.dispatch(
                  view.state.tr.replaceSelectionWith(node).scrollIntoView(),
                );
              } catch (err) {
                report(err);
              }
            });
          }, 80);
        }
        return false;
      },
      handlePaste(view, event) {
        pasteHandled.current = true;
        clearTimeout(pasteTimer.current);
        if (event.clipboardData && insertClipboard(view, event.clipboardData))
          return true;
        const images = clipboardImages(event.clipboardData);
        if (images.length) {
          event.preventDefault();
          queueImage(async () => {
            for (const file of images) {
              try {
                const src = await storeImage(await readImageDataUrl(file));
                if (
                  view.isDestroyed ||
                  useWorkspace.getState().current?.id !== noteId
                )
                  return;
                const node = view.state.schema.nodes.image?.create({
                  src,
                  alt: imageAlt(file),
                });
                if (!node) return;
                view.dispatch(
                  view.state.tr.replaceSelectionWith(node).scrollIntoView(),
                );
              } catch (err) {
                report(err);
              }
            }
          });
          return true;
        }
        const text = event.clipboardData?.getData("text/plain");
        if (text) {
          insertPlainText(view, text);
          return true;
        }
        event.preventDefault();
        queueImage(async () => {
          try {
            const data = await readNativeClipboardImage();
            const src = data && (await storeImage(data));
            if (
              !src ||
              view.isDestroyed ||
              useWorkspace.getState().current?.id !== noteId
            )
              return;
            const alt = getMessages(
              useWorkspace.getState().prefs.language,
            ).pastedImageAlt;
            const node = view.state.schema.nodes.image?.create({
              src,
              alt,
            });
            if (!node) return;
            view.dispatch(
              view.state.tr.replaceSelectionWith(node).scrollIntoView(),
            );
          } catch (err) {
            report(err);
          }
        });
        return true;
      },
      handleClick(_view, _pos, event) {
        if (event.target instanceof Element && event.target.closest("a")) {
          event.preventDefault();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      if (editor.isDestroyed || useWorkspace.getState().current?.id !== noteId)
        return;
      try {
        const bodyMarkdown = source(editor.getJSON());
        useWorkspace.setState({ blocked: false });
        edit({ bodyMarkdown });
      } catch {
        useWorkspace.setState({ blocked: true });
      }
    },
  });
  useLayoutEffect(() => {
    if (!editor) return;
    const container = editor.view.dom.parentElement;
    if (!container) return;
    const key = "v:" + noteId;
    const last = positions.get(key);
    if (last) {
      editor.commands.setTextSelection({ from: last.from, to: last.to });
      container.scrollTop = last.top;
    }
    return () => {
      const { from, to } = editor.state.selection;
      remember(key, { from, to, top: container.scrollTop });
    };
  }, [editor, noteId]);
  useEffect(() => {
    editor?.view.dom.setAttribute("aria-label", t.noteContentAria);
    if (editor) editor.view.dom.spellcheck = spellcheck;
  }, [editor, t.noteContentAria, spellcheck]);
  useEffect(() => {
    if (!editor) return;
    const check = () =>
      warn(!!editor.view.dom.querySelector("img[data-unavailable]"));
    editor.on("update", check);
    return () => {
      editor.off("update", check);
    };
  }, [editor]);
  const drop = useImageDrop(noteId, (left, top) => {
    if (!editor) return () => {};
    const view = editor.view;
    let pos = view.posAtCoords({ left, top })?.pos ?? view.state.selection.from;
    return (src, alt) => {
      if (view.isDestroyed) return;
      const node = view.state.schema.nodes.image.create({ src, alt });
      const tr = view.state.tr.insert(
        Math.min(pos, view.state.doc.content.size),
        node,
      );
      pos = tr.mapping.map(pos);
      view.dispatch(tr.scrollIntoView());
    };
  });
  return (
    editor && (
      <>
        <Toolbar editor={editor} />
        {preview && (
          <ImagePreview image={preview} close={() => show(undefined)} />
        )}
        {missing && (
          <small role="alert" className={styles.missing}>
            {t.missingImage}
          </small>
        )}
        <FindBar target={editor} />
        <EditorContent
          className={styles.visual}
          editor={editor}
          onErrorCapture={(e) => {
            const img = e.target;
            if (img instanceof HTMLImageElement && img.hasAttribute("src")) {
              img.dataset.unavailable = "true";
              img.title = t.missingImage;
              warn(true);
            }
          }}
          onDoubleClickCapture={(e) => {
            const img = e.target;
            if (img instanceof HTMLImageElement && img.naturalWidth) {
              e.preventDefault();
              e.stopPropagation();
              show(img);
            }
          }}
          {...drop}
        />
        <ContextTools editor={editor} preview={show} />
      </>
    )
  );
}

export function Editor({
  note,
  expanded,
  toggle,
}: {
  note: Note;
  expanded: boolean;
  toggle: () => void;
}) {
  const { lang, t } = useI18n();
  const { imageCount, status, prefs, blocked, projects } = useWorkspace();
  const project = projects.find((p) => p.id === note.projectId);
  const features = resolveFeatures(prefs.features);
  const [retry, refresh] = useState(0);
  const [reason, setReason] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [addingTag, setAddingTag] = useState(false);
  const [tagDraft, setTagDraft] = useState("");
  const trashed = !!note.deletedAt;
  const noteTags = note.tags ?? [];

  const updateTags = (next: string[]) =>
    run(async () => {
      const saved = await db("setTags", { id: note.id, tags: next });
      const cur = useWorkspace.getState().current;
      if (cur?.id === note.id) {
        useWorkspace.setState({ current: { ...cur, tags: saved } });
      }
      await reload(undefined, note.id);
    });

  const commitTag = (keepOpen = false) => {
    const clean = tagDraft.trim().replace(/^#+/, "");
    setTagDraft("");
    if (!keepOpen) setAddingTag(false);
    if (!clean) return;
    void updateTags([...noteTags, clean]);
  };
  // Keep a single parsed document per mounted note. Returning from Markdown
  // reuses the validation result instead of parsing and stringifying twice.
  const parsed = useRef<{
    text: string;
    doc: ReturnType<typeof visual>;
  } | null>(null);
  function parseOnce(text: string) {
    if (parsed.current?.text !== text)
      parsed.current = { text, doc: visual(text) };
    return parsed.current.doc;
  }
  const doc = useMemo(() => {
    if (prefs.editorMode === "markdown" || trashed) return null;
    try {
      return parseOnce(note.bodyMarkdown);
    } catch {
      return null;
    }
  }, [note.id, prefs.editorMode, retry, trashed]);
  const [words, setWords] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      const body = note.bodyMarkdown.replace(/data:image\/[^)\s]+/gi, "");
      setWords(plain(body).match(/[\p{L}\p{N}]+/gu)?.length ?? 0);
    }, 180);
    return () => clearTimeout(timer);
  }, [note.bodyMarkdown]);
  function mode(visualMode: boolean) {
    if (blocked || trashed || visualMode === !!doc) return;
    function switchMode() {
      const state = useWorkspace.getState();
      const current = state.current;
      if (state.blocked || current?.id !== note.id) return;
      if (visualMode) {
        try {
          parseOnce(current.bodyMarkdown);
        } catch {
          setReason(true);
          return;
        }
      }
      setReason(false);
      if (visualMode && state.prefs.editorMode === "visual")
        refresh((v) => v + 1);
      else prefer({ editorMode: visualMode ? "visual" : "markdown" });
    }
    if (
      processingImages() ||
      (!visualMode && note.bodyMarkdown.includes("data:image/"))
    ) {
      void run(async () => {
        const value = useWorkspace.getState().current;
        if (!visualMode && value?.id === note.id) {
          try {
            const bodyMarkdown = await extractImages(
              value.bodyMarkdown,
              storeImage,
            );
            if (bodyMarkdown !== value.bodyMarkdown) edit({ bodyMarkdown });
          } catch (error) {
            // Keep the original source editable if conversion cannot be completed.
            report(error);
          }
        }
        switchMode();
      });
    } else switchMode();
  }
  const title = note.title.trim() || t.untitled;
  useEffect(() => {
    const print = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        if (!blocked && !document.querySelector("dialog[open]"))
          void printNote(title, note.bodyMarkdown).catch(report);
      }
    };
    window.addEventListener("keydown", print);
    return () => window.removeEventListener("keydown", print);
  }, [title, note.bodyMarkdown, blocked]);
  const family =
    prefs.fontFamily === "serif"
      ? "Georgia, serif"
      : prefs.fontFamily === "mono"
        ? "var(--nt-font-mono)"
        : "var(--nt-font-ui)";
  return (
    <div
      className={styles.editor}
      data-expanded={expanded}
      style={
        {
          "--note-size": (prefs.fontSize ?? defaultFontSize) + "px",
          "--note-font": family,
        } as React.CSSProperties
      }
    >
      <div className={styles.header}>
        <div className="row">
          <input
            id="note-title"
            className={styles.titleInput}
            aria-label={t.noteTitleAria}
            value={note.title}
            placeholder={t.untitled}
            readOnly={trashed}
            onChange={(e) => edit({ title: e.target.value })}
            onBlur={() => {
              if (!trashed && !note.title.trim()) edit({ title: t.untitled });
            }}
          />
          {!trashed && features.favorites && (
            <button
              aria-label={note.favorite ? t.removeFavorite : t.addFavorite}
              title={note.favorite ? t.removeFavorite : t.addFavorite}
              aria-pressed={!!note.favorite}
              className={note.favorite ? styles.favoriteOn : undefined}
              onClick={() =>
                run(async () => {
                  const next = !note.favorite;
                  await db("favorite", { id: note.id, favorite: next });
                  const cur = useWorkspace.getState().current;
                  if (cur?.id === note.id) {
                    useWorkspace.setState({
                      current: { ...cur, favorite: next },
                    });
                  }
                  await reload(undefined, note.id);
                })
              }
            >
              <Star />
            </button>
          )}
          {!trashed && features.history && (
            <button
              aria-label={t.historyButton}
              title={t.historyButton}
              onClick={() => setHistoryOpen(true)}
            >
              <History />
            </button>
          )}
          {!trashed && (
            <button
              aria-label={t.findNote}
              title={t.findNote + " (Ctrl+H)"}
              onClick={() => window.dispatchEvent(new Event("noteca-find"))}
            >
              <Search />
            </button>
          )}
          <button
            aria-label={t.printNote}
            title={t.printNote + " (Ctrl+P)"}
            disabled={blocked}
            onClick={() =>
              void printNote(title, note.bodyMarkdown).catch(report)
            }
          >
            <Printer />
          </button>
          <button
            aria-label={t.exportMarkdown}
            title={t.exportMarkdown}
            onClick={() =>
              run(async () => {
                await exportFile(title, exported(title, note.bodyMarkdown));
              })
            }
          >
            <FileDown />
          </button>
        </div>
        <div className={styles.metaRow}>
          {project && (
            <small className={styles.location} title={project.name}>
              <Folder />
              <span>{project.name}</span>
            </small>
          )}
          <small title={new Date(note.updatedAt).toLocaleString(lang)}>
            {t.editedAt(
              new Date(note.updatedAt).toLocaleString(lang, {
                dateStyle: "short",
                timeStyle: "short",
              }),
            )}
          </small>
          {!trashed && features.tags && (
            <>
              <span className={styles.metaSep} aria-hidden="true">
                ·
              </span>
              <div className={styles.tagsInline}>
                {noteTags.map((tag) => (
                  <span key={tag} className={styles.tagItem}>
                    #{tag}
                    <button
                      type="button"
                      aria-label={t.removeTagAria(tag)}
                      onClick={() =>
                        void updateTags(noteTags.filter((item) => item !== tag))
                      }
                    >
                      <X />
                    </button>
                  </span>
                ))}
                {addingTag ? (
                  <input
                    className={styles.tagInput}
                    aria-label={t.addTagAria}
                    placeholder={t.addTagPlaceholder}
                    autoFocus
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitTag(false);
                      } else if (e.key === ",") {
                        e.preventDefault();
                        commitTag(true);
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        setTagDraft("");
                        setAddingTag(false);
                      }
                    }}
                    onBlur={() => commitTag(false)}
                  />
                ) : (
                  <button
                    type="button"
                    className={styles.addTagBtn}
                    aria-label={t.addTagAria}
                    onClick={() => setAddingTag(true)}
                  >
                    {t.addTagButton}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      {trashed && (
        <div className={styles.trashBanner} role="status">
          <span>{t.trashBanner}</span>
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                await db("restoreNote", { id: note.id });
                await reload(note.projectId, note.id);
              })
            }
          >
            {t.restoreNote}
          </button>
          <button
            className="danger"
            onClick={() =>
              run(async () => {
                if (!window.confirm(t.deleteConfirm(note.title, true, 1)))
                  return;
                await db("deleteNote", { id: note.id });
                await reload();
              })
            }
          >
            {t.deletePermanently}
          </button>
        </div>
      )}
      {blocked && <p role="alert">{t.incompatibleFormatting}</p>}
      {!trashed && ((!doc && prefs.editorMode === "visual") || reason) && (
        <small role="status">{t.incompatibleVisual}</small>
      )}
      {trashed ? (
        <pre className={styles.readonlyBody}>
          {note.bodyMarkdown || t.noContent}
        </pre>
      ) : doc ? (
        <Visual noteId={note.id} doc={doc} />
      ) : (
        <Suspense fallback={<small role="status">{t.markdownMode}…</small>}>
          <CodeEditor noteId={note.id} initial={note.bodyMarkdown} />
        </Suspense>
      )}
      {historyOpen && (
        <HistoryDialog noteId={note.id} close={() => setHistoryOpen(false)} />
      )}
      <footer className={styles.footer}>
        <div className={styles.modes}>
          <button
            data-editor-mode="visual"
            aria-pressed={!!doc}
            onClick={() => mode(true)}
          >
            <Eye /> {t.visualMode}
          </button>
          <button
            data-editor-mode="markdown"
            aria-pressed={!doc}
            onClick={() => mode(false)}
          >
            <Code /> {t.markdownMode}
          </button>
        </div>
        <small>{t.wordCount(words)}</small>
        {imageCount ? (
          <small role="status">{t.processingImage}</small>
        ) : blocked ? (
          <small>{t.pendingChange}</small>
        ) : status === "failed" ? (
          <button className="danger" onClick={() => flush().catch(report)}>
            {t.saveFailedRetry}
          </button>
        ) : (
          <small role="status" className={styles.save}>
            {status === "saved" && <Check aria-hidden="true" />}
            {status === "saved" ? t.savedLocally : t.saving}
          </small>
        )}
        <button
          aria-label={expanded ? t.restorePanels : t.expandEditor}
          title="Ctrl+Shift+F"
          onClick={toggle}
        >
          {expanded ? <Minimize2 /> : <Maximize2 />}
        </button>
      </footer>
    </div>
  );
}
