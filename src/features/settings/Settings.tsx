import { useState } from "react";
import { useBackup } from "../../stores/backup";
import { Dialog } from "../../components/Dialog";
import { file } from "../../repositories/local";
import {
  prefer,
  run,
  report,
  reload,
  resolveFeatures,
  useWorkspace,
} from "../../stores/workspace";
import {
  checkForUpdates,
  downloadAndInstallUpdate,
  openDownloadPage,
  useUpdater,
} from "../../stores/updater";
import { useI18n } from "../../i18n/useI18n";
import type { FeatureFlags } from "../../types";
import { ThemeSelect } from "./ThemeSelect";
import { LanguageSelect } from "./LanguageSelect";
import styles from "./settings.module.css";

export function Settings({ close }: { close: () => void }) {
  const { t } = useI18n();
  const prefs = useWorkspace((s) => s.prefs);
  const backup = useBackup();
  const features = resolveFeatures(prefs.features);
  const checkUpdatesEnabled = prefs.checkUpdates !== false;
  const updater = useUpdater();
  const [preview, set] = useState<{ projects: number; notes: number } | null>(
    null,
  );
  const [saved, success] = useState(false);

  const featureItems: ReadonlyArray<[keyof FeatureFlags, string]> = [
    ["favorites", t.featureFavorites],
    ["tags", t.featureTags],
    ["recents", t.featureRecents],
    ["archive", t.featureArchive],
    ["trash", t.featureTrash],
    ["history", t.featureHistory],
  ];

  const currentVersion = updater.info?.currentVersion ?? __APP_VERSION__;
  const updateBusy =
    updater.status === "checking" ||
    updater.status === "downloading" ||
    updater.status === "installing";
  const pct =
    updater.progress?.total && updater.progress.total > 0
      ? Math.min(
          100,
          Math.round(
            (updater.progress.downloaded / updater.progress.total) * 100,
          ),
        )
      : null;

  return (
    <Dialog
      title={t.settings}
      size="wide"
      close={() => {
        if (preview) file("cancel").catch(report);
        close();
      }}
    >
      <div className={styles.sections}>
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h3>{t.settingsAppearance}</h3>
          </div>
          <div className={styles.twoCol}>
            <ThemeSelect
              value={prefs.theme}
              onChange={(theme) => prefer({ theme })}
            />
            <LanguageSelect
              value={prefs.language}
              onChange={(language) => prefer({ language })}
            />
          </div>
        </section>
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h3>
              {t.visualMode} / {t.markdownMode}
            </h3>
          </div>
          <div className={styles.twoCol}>
            <label>
              {t.editorFont}
              <select
                value={prefs.fontFamily ?? "system"}
                onChange={(e) =>
                  prefer({
                    fontFamily: e.target.value as "system" | "mono" | "serif",
                  })
                }
              >
                <option value="system">{t.sans}</option>
                <option value="serif">{t.serif}</option>
                <option value="mono">{t.mono}</option>
              </select>
            </label>
            <label>
              {t.fontSize}
              <select
                value={prefs.fontSize ?? 15}
                onChange={(e) => prefer({ fontSize: Number(e.target.value) })}
              >
                {Array.from({ length: 13 }, (_, i) => (
                  <option key={i} value={12 + i}>
                    {12 + i} px
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={prefs.spellcheck ?? false}
              onChange={(e) => prefer({ spellcheck: e.target.checked })}
            />
            {t.spellcheck}
          </label>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h3>{t.featuresTitle}</h3>
          </div>
          <p>{t.featuresDesc}</p>
          <div className={styles.features}>
            {featureItems.map(([key, label]) => (
              <label key={key} className={styles.toggle}>
                <input
                  type="checkbox"
                  role="switch"
                  checked={features[key]}
                  onChange={(e) =>
                    prefer({
                      features: { ...features, [key]: e.target.checked },
                    })
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h3>{t.updatesTitle}</h3>
            <span className={styles.version}>
              {t.updatesCurrentVersion(currentVersion)}
            </span>
          </div>
          <p>{t.updatesDesc}</p>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              role="switch"
              checked={checkUpdatesEnabled}
              onChange={(e) => prefer({ checkUpdates: e.target.checked })}
            />
            <span>{t.updatesAutoCheck}</span>
          </label>
          <div className={styles.actionRow}>
            <button
              type="button"
              disabled={updateBusy}
              onClick={() => void checkForUpdates(false)}
            >
              {updater.status === "checking"
                ? t.updatesChecking
                : t.updatesCheckNow}
            </button>
            {updater.status === "up-to-date" && (
              <small role="status">{t.updatesUpToDate}</small>
            )}
          </div>
          {updater.info?.available && updater.info.version && (
            <div className={styles.updateBox}>
              <strong>{t.updatesAvailable(updater.info.version)}</strong>
              {!updater.info.canAutoInstall && <p>{t.updatesManualNote}</p>}
              {(updater.status === "downloading" ||
                updater.status === "installing") && (
                <>
                  <small role="status">
                    {updater.status === "installing"
                      ? t.updatesInstalling
                      : t.updatesDownloading(pct)}
                  </small>
                  <div className={styles.progressBar}>
                    <div
                      className={styles.progressFill}
                      style={{
                        width:
                          updater.status === "installing"
                            ? "100%"
                            : `${pct ?? 35}%`,
                      }}
                    />
                  </div>
                </>
              )}
              <div className={styles.actionRow}>
                {updater.info.canAutoInstall ? (
                  <button
                    type="button"
                    className="primary"
                    disabled={updateBusy}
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
            </div>
          )}
          {updater.error && <p role="alert">{updater.error}</p>}
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h3>{t.localStorageTitle}</h3>
          </div>
          <p>{t.localStorageDesc}</p>
          <label>
            {t.autoBackup}
            <select
              value={prefs.backupHours ?? 0}
              onChange={(e) => prefer({ backupHours: Number(e.target.value) })}
            >
              {[0, 1, 6, 24, 168].map((hours, i) => (
                <option key={hours} value={hours}>
                  {t.intervals[i]}
                </option>
              ))}
            </select>
          </label>
          <p>{t.backupDetails}</p>
          {!!prefs.backupHours && backup.saved && (
            <p role="status">
              {t.lastBackup} {new Date(backup.saved).toLocaleString()}
              <br />
              {backup.directory}
            </p>
          )}
          <div className={styles.actionRow}>
            <button
              type="button"
              onClick={() =>
                run(async () => {
                  success(false);
                  success(await file("backup"));
                })
              }
            >
              {t.exportBackup}
            </button>
            <button
              type="button"
              onClick={() => run(async () => set(await file("preview")))}
            >
              {t.chooseBackup}
            </button>
            {saved && <small role="status">{t.backupSaved}</small>}
          </div>
          {preview && (
            <div className={styles.restoreBox}>
              <p>{t.restoreSummary(preview.projects, preview.notes)}</p>
              <div className="row">
                <button
                  type="button"
                  onClick={() => {
                    file("cancel").catch(report);
                    close();
                  }}
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  className="destructive"
                  onClick={() =>
                    run(async () => {
                      await file("restore");
                      await reload(undefined, undefined, true);
                      close();
                    })
                  }
                >
                  {t.replaceAllData}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </Dialog>
  );
}
