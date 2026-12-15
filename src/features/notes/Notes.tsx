import { useMemo } from "react";
import { FileText, MoreHorizontal, Star } from "lucide-react";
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
}: {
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
      data-active={selected}
      onContextMenu={(e) => {
        e.preventDefault();
        menu();
      }}
    >
      <button aria-current={selected} onClick={open}>
        <FileText />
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
