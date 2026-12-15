import { useState } from "react";
import { Dialog } from "../../components/Dialog";
import { useI18n } from "../../i18n/useI18n";
import styles from "./editor.module.css";

export type TableSize = { rows: number; cols: number };
export function TableDialog({
  close,
  insert,
}: {
  close: () => void;
  insert: (size: TableSize) => boolean;
}) {
  const { t } = useI18n();
  const [rows, setRows] = useState("3");
  const [cols, setCols] = useState("2");
  const [failed, setFailed] = useState(false);
  const valid = (text: string, max: number) =>
    /^\d+$/.test(text) && Number(text) > 0 && Number(text) <= max;
  const ready = valid(rows, 100) && valid(cols, 20);
  return (
    <Dialog title={t.insertTable} close={close}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready) return;
          if (insert({ rows: Number(rows), cols: Number(cols) })) close();
          else setFailed(true);
        }}
      >
        <div className={styles.dimensions}>
          <label>
            {t.rows}
            <input
              type="number"
              min="1"
              max="100"
              required
              value={rows}
              onChange={(e) => setRows(e.target.value)}
              aria-describedby="table-hint"
            />
          </label>
          <label>
            {t.columns}
            <input
              type="number"
              min="1"
              max="20"
              required
              value={cols}
              onChange={(e) => setCols(e.target.value)}
              aria-describedby="table-hint"
            />
          </label>
        </div>
        <small id="table-hint">{t.tableHint}</small>
        {failed && <p role="alert">{t.tableInsertError}</p>}
        <div className="row">
          <button type="button" onClick={close}>
            {t.cancel}
          </button>
          <button type="submit" className="primary" disabled={!ready}>
            {t.insertTable}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
