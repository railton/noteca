import { Dialog } from "../../components/Dialog";
import {
  dismissUpdate,
  downloadAndInstallUpdate,
  openDownloadPage,
  useUpdater,
} from "../../stores/updater";
import { useI18n } from "../../i18n/useI18n";
import styles from "./updates.module.css";

export function UpdateDialog({ close }: { close: () => void }) {
  const { t } = useI18n();
  const { status, info, progress, error } = useUpdater();
  if (!info?.available || !info.version) return null;

  const busy = status === "downloading" || status === "installing";
  const pct =
    progress?.total && progress.total > 0
      ? Math.min(100, Math.round((progress.downloaded / progress.total) * 100))
      : null;

  return (
    <Dialog
      title={t.updatesDialogTitle}
      close={() => {
        if (!busy) close();
      }}
    >
      <div className={styles.versionLine}>
        {t.updatesVersionTransition(info.currentVersion, info.version)}
      </div>
      <div className={styles.notes}>
        <pre>{info.body?.trim() || t.updatesNoNotes}</pre>
      </div>
      {!info.canAutoInstall && <p>{t.updatesManualNote}</p>}
      {busy && (
        <div className={styles.progressWrap} role="status">
          <small>
            {status === "installing"
              ? t.updatesInstalling
              : t.updatesDownloading(pct)}
          </small>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{
                width: status === "installing" ? "100%" : `${pct ?? 35}%`,
              }}
            />
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div className={styles.actions}>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            dismissUpdate();
            close();
          }}
        >
          {t.updatesLater}
        </button>
        {info.canAutoInstall ? (
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => void downloadAndInstallUpdate()}
          >
            {t.updatesDownloadInstall}
          </button>
        ) : (
          <button
            type="button"
            className="primary"
            onClick={() => void openDownloadPage()}
          >
            {t.updatesOpenReleases}
          </button>
        )}
      </div>
    </Dialog>
  );
}
