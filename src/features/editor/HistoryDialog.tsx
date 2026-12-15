import { useEffect, useState } from "react";
import { Dialog } from "../../components/Dialog";
import { db } from "../../repositories/local";
import { flush, reload, report, run } from "../../stores/workspace";
import { useI18n } from "../../i18n/useI18n";
import type { NoteVersion, NoteVersionSummary } from "../../types";
import styles from "./editor.module.css";

export function HistoryDialog({
  noteId,
  close,
}: {
  noteId: string;
  close: () => void;
}) {
  const { lang, t } = useI18n();
  const [versions, setVersions] = useState<NoteVersionSummary[]>([]);
  const [selected, setSelected] = useState<NoteVersion | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    flush()
      .catch(() => {})
      .then(() => db("listVersions", { id: noteId }))
      .then((rows) => {
        if (active) setVersions(rows);
      })
      .catch(report)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [noteId]);

  const inspect = (id: string) => {
    db("getVersion", { id }).then(setSelected).catch(report);
  };

  const restore = () => {
    if (!selected) return;
    void run(async () => {
      await db("restoreVersion", { noteId, versionId: selected.id });
      await reload(undefined, noteId, true);
      close();
    });
  };

  return (
    <Dialog title={t.historyTitle} close={close}>
      {loading ? (
        <small>{t.opening}</small>
      ) : !versions.length ? (
        <p>{t.historyEmpty}</p>
      ) : (
        <div className={styles.history}>
          <div className={styles.historyList} role="listbox">
            {versions.map((v) => (
              <button
                key={v.id}
                type="button"
                role="option"
                aria-selected={selected?.id === v.id}
                data-active={selected?.id === v.id}
                onClick={() => inspect(v.id)}
              >
                <strong>{v.title || t.untitled}</strong>
                <small>{new Date(v.createdAt).toLocaleString(lang)}</small>
                <small>{v.preview || t.noContent}</small>
              </button>
            ))}
          </div>
          {selected ? (
            <div className={styles.historyPreview}>
              <strong>{selected.title || t.untitled}</strong>
              <pre>{selected.bodyMarkdown || t.noContent}</pre>
            </div>
          ) : (
            <small>{t.historySelectHint}</small>
          )}
          <div className="row">
            <button type="button" onClick={close}>
              {t.cancel}
            </button>
            <button
              type="button"
              className="primary"
              disabled={!selected}
              onClick={restore}
            >
              {t.historyRestore}
            </button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
