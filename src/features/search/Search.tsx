import { useEffect, useState } from "react";
import { Search as Magnifier } from "lucide-react";
import type { Hit, NoteSummary } from "../../types";
import { db } from "../../repositories/local";
import { report, useWorkspace } from "../../stores/workspace";
import { useI18n } from "../../i18n/useI18n";
import { snippetText } from "./snippet";
export function Search({ open }: { open: (n: NoteSummary) => void }) {
  const { t } = useI18n();
  const [query, set] = useState("");
  const [hits, results] = useState<Hit[] | null>(null);
  const [index, select] = useState(0);
  const { notes, projects } = useWorkspace();
  useEffect(() => {
    let active = true;
    results(null);
    select(0);
    const timer = setTimeout(() => {
      if (query.trim())
        db("search", { query })
          .then((rows) => {
            if (active) results(rows);
          })
          .catch(report);
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, notes]);
  const choose = (id: string) => {
    const n = notes.find((n) => n.id === id);
    if (n) {
      set("");
      open(n);
    }
  };
  return (
    <div
      className="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set("");
      }}
    >
      <Magnifier />
      <input
        id="search"
        role="combobox"
        aria-label={t.searchLabel}
        aria-expanded={!!hits}
        aria-controls="results"
        aria-activedescendant={hits?.length ? "hit" + index : undefined}
        placeholder={t.searchPlaceholder}
        value={query}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            set("");
            e.currentTarget.blur();
          }
          if (!hits?.length) return;
          if (e.key === "Enter") choose(hits[index].id);
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const next =
              (index + (e.key === "ArrowUp" ? -1 : 1) + hits.length) %
              hits.length;
            select(next);
            document
              .getElementById("hit" + next)
              ?.scrollIntoView({ block: "nearest" });
          }
        }}
      />
      <kbd>Ctrl + K</kbd>
      {hits && (
        <div id="results" className="popup" role="listbox">
          {!hits.length && <p>{t.noNotesFound}</p>}
          {hits.map(({ id, snippet }, i) => {
            const n = notes.find((n) => n.id === id);
            return (
              <button
                key={id}
                id={"hit" + i}
                role="option"
                aria-selected={i === index}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(id)}
              >
                <strong>
                  {n?.title} ·{" "}
                  {projects.find((p) => p.id === n?.projectId)?.name}
                </strong>
                <small>{snippetText(snippet)}</small>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
