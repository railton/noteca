import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type DragEvent,
} from "react";
import { Trash2, X } from "lucide-react";
import type { NoteSummary, Project } from "../../types";
import { db, type Change } from "../../repositories/local";
import { run, reload, useWorkspace } from "../../stores/workspace";
import { useI18n } from "../../i18n/useI18n";
import css from "../../themes/app.module.css";
import { MoveSelect } from "./MoveSelect";

const format = "application/x-noteca-notes";
export function useNoteSelection(
  list: NoteSummary[],
  projects: Project[],
  scope: string,
  currentId: string | undefined,
  trash: boolean,
  clearDrop: () => void,
) {
  const { t } = useI18n();
  const [ids, setIds] = useState<string[]>([]);
  const [last, setLast] = useState<{ changes: Change[]; label: string }>();
  const [pauseNotice, setPauseNotice] = useState(false);
  const generation = useWorkspace((s) => s.generation);
  useEffect(() => setLast(undefined), [generation]);
  const notes = useWorkspace((s) => s.notes);
  useEffect(() => {
    // After a manual restore or permanent deletion the inverse no longer applies.
    setLast((previous) => {
      if (!previous) return;
      const destinations = new Map(
        notes.map((n) => [n.id, n.deletedAt ? null : n.projectId]),
      );
      return previous.changes.every((c) => destinations.get(c.id) === c.to)
        ? previous
        : undefined;
    });
  }, [notes]);
  const anchor = useRef("");
  const editorFocus = useRef<HTMLElement | null>(null);
  function rememberFocus() {
    const element = document.activeElement;
    editorFocus.current =
      element instanceof HTMLElement &&
      element.matches(".tiptap,.cm-content,#note-title")
        ? element
        : null;
  }
  const drag = useRef<NoteSummary[]>([]);
  const chosen = new Set(ids);
  const selection = list.filter((n) => !n.deletedAt && chosen.has(n.id));
  const clear = () => {
    setIds([]);
    anchor.current = "";
  };
  useEffect(() => {
    clear();
    drag.current = [];
  }, [scope]);
  useEffect(() => {
    setPauseNotice(false);
  }, [last]);
  useEffect(() => {
    if (!last || pauseNotice) return;
    const timer = window.setTimeout(() => setLast(undefined), 15000);
    return () => clearTimeout(timer);
  }, [last, pauseNotice]);
  useEffect(() => {
    if (!last) return;
    const onUndoKey = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.shiftKey ||
        !(e.ctrlKey || e.metaKey) ||
        e.key.toLowerCase() !== "z"
      )
        return;
      if (
        useWorkspace.getState().busy ||
        document.querySelector("dialog[open]")
      )
        return;
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.isContentEditable ||
          active.closest(
            ".tiptap,.cm-editor,.ProseMirror,[contenteditable='true']",
          ))
      )
        return;
      e.preventDefault();
      void apply(
        last.changes.map(({ id, from, to }) => ({
          id,
          from: to,
          to: from,
        })),
      );
    };
    window.addEventListener("keydown", onUndoKey);
    return () => window.removeEventListener("keydown", onUndoKey);
  }, [last]);
  useEffect(() => {
    if (!ids.length) return;
    const key = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector("dialog[open]")
      )
        clear();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [ids.length]);
  function select(n: NoteSummary, e: MouseEvent) {
    const toggle =
      e.ctrlKey ||
      e.metaKey ||
      (ids.length > 0 && (e.target as Element).closest("svg") !== null);
    if (n.deletedAt || (!toggle && !e.shiftKey)) {
      clear();
      return false;
    }
    const start = list.findIndex(
      (item) => item.id === (anchor.current || currentId),
    );
    if (e.shiftKey && start >= 0) {
      const end = list.indexOf(n);
      const range = list
        .slice(Math.min(start, end), Math.max(start, end) + 1)
        .map((item) => item.id);
      setIds(toggle ? [...new Set([...ids, ...range])] : range);
    } else {
      anchor.current = n.id;
      const next = new Set(
        ids.length ? ids : currentId && currentId !== n.id ? [currentId] : [],
      );
      if (next.has(n.id)) next.delete(n.id);
      else next.add(n.id);
      setIds([...next]);
    }
    return true;
  }
  function apply(changes: Change[], label?: string) {
    if (!changes.length) return;
    return run(async () => {
      await db("batch", { changes });
      clear();
      setLast(label ? { changes, label } : undefined);
      await reload();
    });
  }
  function move(notes: NoteSummary[], project: Project) {
    const changes = notes
      .filter((n) => n.projectId !== project.id)
      .map((n) => ({ id: n.id, from: n.projectId, to: project.id }));
    return apply(changes, t.moved(changes.length, project.name));
  }
  function remove() {
    if (window.confirm(t.trashSelection(selection.length)))
      apply(
        selection.map((n) => ({ id: n.id, from: n.projectId, to: null })),
        t.trashedCount(selection.length),
      );
  }
  function end() {
    drag.current = [];
    clearDrop();
  }
  function start(n: NoteSummary, e: DragEvent) {
    drag.current = chosen.has(n.id) ? selection : [n];
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData(format, n.id);
  }
  function accepts(e: DragEvent, p: Project) {
    return (
      e.dataTransfer.types.includes(format) &&
      drag.current.some((n) => n.projectId !== p.id)
    );
  }
  function drop(e: DragEvent, p: Project) {
    if (accepts(e, p)) {
      const previous = editorFocus.current;
      void move(drag.current, p)?.then(() => {
        if (previous)
          requestAnimationFrame(() => {
            if (
              previous.isConnected &&
              document.activeElement === document.body
            )
              previous.focus({ preventScroll: true });
          });
      });
    }
    end();
  }
  const bar = selection.length > 0 && (
    <div
      className={css.batch}
      role="group"
      aria-label={t.selectedCount(selection.length)}
    >
      <strong aria-live="polite">{t.selectedCount(selection.length)}</strong>
      <MoveSelect
        projects={projects}
        canMoveTo={(p) => selection.some((n) => n.projectId !== p.id)}
        onSelect={(dest) => {
          void move(selection, dest);
        }}
      />
      {trash && (
        <button
          title={t.moveToTrash}
          aria-label={t.moveToTrash}
          onClick={remove}
        >
          <Trash2 />
        </button>
      )}
      <button title={t.cancel + " · Esc"} aria-label={t.cancel} onClick={clear}>
        <X />
      </button>
    </div>
  );
  const notice = last && (
    <div
      role="status"
      className={css.batchNotice}
      onMouseEnter={() => setPauseNotice(true)}
      onMouseLeave={() => setPauseNotice(false)}
      onFocus={() => setPauseNotice(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setPauseNotice(false);
      }}
    >
      {last.label}
      <button
        title={t.undo + " · Ctrl+Z"}
        onClick={() =>
          apply(
            last.changes.map(({ id, from, to }) => ({
              id,
              from: to,
              to: from,
            })),
          )
        }
      >
        {t.undo}
      </button>
      <button aria-label={t.close} onClick={() => setLast(undefined)}>
        <X />
      </button>
    </div>
  );
  return {
    record: (change: Change, label: string) => {
      clear();
      setLast({ changes: [change], label });
    },
    bar,
    notice,
    accepts,
    drop,
    rows: { chosen, select, start, end, clear, rememberFocus },
  };
}
export type SelectionRows = ReturnType<typeof useNoteSelection>["rows"];
