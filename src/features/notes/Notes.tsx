import type { SelectionRows } from "./selection";
import { useMemo, useState, useRef, useLayoutEffect } from "react";
import styles from "../../themes/app.module.css";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  SquareCheck,
  Square,
  MoreHorizontal,
  Star,
} from "lucide-react";
import type { Language, NoteSummary } from "../../types";
import { plain } from "../editor/markdown";
import { resolveFeatures, useWorkspace } from "../../stores/workspace";
import { useI18n } from "../../i18n/useI18n";

function formatDate(value: string, lang: Language, todayLabel: string) {
  const d = new Date(value),
    today = new Date();
  const day =
    d.toDateString() === today.toDateString()
      ? todayLabel
      : d.toLocaleDateString(lang, { day: "2-digit", month: "short" });
  return (
    day +
    ", " +
    d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })
  );
}

export function NoteRow({
  note,
  selected,
  open,
  menu,
  selection,
}: {
  selection?: SelectionRows;
  note: NoteSummary;
  selected: boolean;
  open: () => void;
  menu: () => void;
}) {
  const { lang, t } = useI18n();
  const features = resolveFeatures(useWorkspace((s) => s.prefs.features));
  const summary = useMemo(() => plain(note.preview), [note.preview]);
  const tagLine =
    features.tags && note.tags?.length
      ? note.tags
          .slice(0, 3)
          .map((tag) => `#${tag}`)
          .join(" · ")
      : "";
  return (
    <div
      className="item"
      data-active={
        selection?.chosen.size ? selection.chosen.has(note.id) : selected
      }
      data-chosen={selection?.chosen.has(note.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        menu();
      }}
    >
      <button
        aria-current={selected}
        aria-pressed={
          selection?.chosen.size ? selection.chosen.has(note.id) : undefined
        }
        onPointerDown={selection?.rememberFocus}
        draggable={!!selection && !note.deletedAt}
        onDragStart={(e) => selection?.start(note, e)}
        onDragEnd={selection?.end}
        onClick={(e) => {
          if (!selection?.select(note, e)) open();
        }}
      >
        {selection?.chosen.size ? (
          selection.chosen.has(note.id) ? (
            <SquareCheck />
          ) : (
            <Square />
          )
        ) : (
          <FileText />
        )}
        <span>
          <strong>
            {note.title || t.untitled}
            {features.favorites && note.favorite && (
              <>
                {" "}
                <Star
                  size={12}
                  aria-label={t.favorites}
                  style={{ display: "inline", verticalAlign: "-1px" }}
                />
              </>
            )}
          </strong>
          <small>{summary || t.noContent}</small>
          <small>
            {formatDate(note.updatedAt, lang, t.today)}
            {tagLine ? ` · ${tagLine}` : ""}
          </small>
        </span>
      </button>
      <button aria-label={t.noteActions(note.title)} onClick={menu}>
        <MoreHorizontal />
      </button>
    </div>
  );
}

const pageSize = 100;

export function NoteList({
  notes,
  currentId,
  open,
  menu,
  selection,
}: {
  selection?: SelectionRows;
  notes: NoteSummary[];
  currentId?: string;
  open: (note: NoteSummary) => void;
  menu: (note: NoteSummary) => void;
}) {
  const { t } = useI18n();
  const pager = useRef<HTMLDivElement>(null);
  const selectedIndex = notes.findIndex((note) => note.id === currentId);
  const selectedPage = Math.floor(Math.max(0, selectedIndex) / pageSize);
  const [page, setPage] = useState(selectedPage);
  const lastPage = Math.max(0, Math.ceil(notes.length / pageSize) - 1);
  const index = Math.min(page, lastPage);
  const start = index * pageSize;
  useLayoutEffect(() => {
    setPage(selectedPage);
  }, [currentId, selectedPage]);
  useLayoutEffect(() => {
    const panel = pager.current?.closest("section");
    if (panel) panel.scrollTop = 0;
  }, [index]);
  return (
    <>
      {lastPage > 0 && (
        <div ref={pager} className={styles.pager}>
          <button
            aria-label={t.previousNotes}
            disabled={!index}
            onClick={() => setPage(index - 1)}
          >
            <ChevronLeft />
          </button>
          <small aria-live="polite">
            {start + 1}–{Math.min(start + pageSize, notes.length)} /{" "}
            {notes.length}
          </small>
          <button
            aria-label={t.nextNotes}
            disabled={index === lastPage}
            onClick={() => setPage(index + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      {notes.slice(start, start + pageSize).map((note) => (
        <NoteRow
          key={note.id}
          selection={selection}
          note={note}
          selected={currentId === note.id}
          open={() => open(note)}
          menu={() => {
            selection?.clear();
            menu(note);
          }}
        />
      ))}
    </>
  );
}
