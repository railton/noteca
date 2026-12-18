import { useNoteSelection } from "./features/notes/selection";
import { useEffect, useState } from "react";
import {
  Settings as Gear,
  Folder,
  FolderOpen,
  Plus,
  ArrowLeft,
  ArrowDownUp,
  MoreHorizontal,
  FileUp,
  PanelLeft,
  X,
  Star,
  Clock,
  Archive,
  Trash2,
  Tag,
  ArrowDownToLine,
} from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import { isTauri } from "@tauri-apps/api/core";
import { Actions, type Modal } from "./components/Actions";
import { Select } from "./components/Select";
import { UpdateDialog } from "./features/updates/UpdateDialog";

import { NoteList } from "./features/notes/Notes";
import { Editor } from "./features/editor/Editor";
import { useAutomaticBackup } from "./stores/backup";
import { orderedProjects, reorder } from "./features/projects/order";
import { Divider } from "./features/projects/Divider";
import { Search } from "./features/search/Search";
import { imported } from "./features/editor/markdown";
import { db, file } from "./repositories/local";
import {
  closeAfterWork,
  filterNotesForView,
  flush,
  openNote,
  prefer,
  reload,
  report,
  resolveFeatures,
  run,
  selectView,
  useWorkspace,
} from "./stores/workspace";
import { checkForUpdates, useUpdater } from "./stores/updater";
import { useI18n } from "./i18n/useI18n";
import type { Project, NoteSummary, Prefs, View } from "./types";
import light from "./assets/brand/noteca-logo-light.svg";
import dark from "./assets/brand/noteca-logo-dark.svg";
import css from "./themes/app.module.css";

export function App() {
  const { lang, t } = useI18n();
  const {
    projects: allProjects,
    notes,
    tags,
    view,
    current,
    prefs,
    busy,
    error,
    blocked,
  } = useWorkspace();
  const features = resolveFeatures(prefs.features);
  const generation = useWorkspace((s) => s.generation);
  const updateInfo = useUpdater((s) => s.info);
  const updateDismissed = useUpdater((s) => s.dismissed);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [modal, show] = useState<Modal>();
  const [page, go] = useState("projects");
  const [wide, expand] = useState(false);
  const [width, resize] = useState(innerWidth);
  const [system, theme] = useState(
    matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [ready, start] = useState(false);
  useAutomaticBackup(ready);
  const projects = orderedProjects(allProjects, prefs.projectOrder);
  const [dropTarget, markDrop] = useState("");
  const moveProject = (id: string, target: string) => {
    const projectOrder = reorder(projects, id, target);
    if (projectOrder) prefer({ projectOrder });
  };
  const activeProject =
    view?.kind === "project"
      ? projects.find((p) => p.id === view.projectId)
      : projects.find((p) => p.id === prefs.lastProjectId);
  const activeView: View | null =
    view ??
    (activeProject ? { kind: "project", projectId: activeProject.id } : null);

  const rawList = filterNotesForView(notes, activeView);
  const list =
    activeView?.kind === "recents"
      ? rawList
      : rawList
          .slice()
          .sort((a, b) =>
            prefs.noteSort === "title-asc"
              ? a.title.localeCompare(b.title, lang)
              : prefs.noteSort === "created-desc"
                ? b.createdAt.localeCompare(a.createdAt)
                : b.updatedAt.localeCompare(a.updatedAt),
          );

  const batch = useNoteSelection(
    list,
    projects,
    JSON.stringify([activeView, generation, prefs.noteSort]),
    current?.id,
    features.trash,
    () => markDrop(""),
  );
  const color =
    prefs.theme === "system" ? (system ? "dark" : "light") : prefs.theme;
  const close = () => {
    show(undefined);
    useWorkspace.setState({ error: "" });
  };
  const menu = (item: Project | NoteSummary) =>
    run(async () =>
      show({
        kind: "actions",
        item:
          "projectId" in item
            ? useWorkspace.getState().notes.find((n) => n.id === item.id)!
            : item,
      }),
    );
  const open = (n: NoteSummary) =>
    run(async () => {
      await openNote(n.id);
      go("editor");
    });
  const switchView = (next: View) =>
    run(async () => {
      await selectView(next);
      go("notes");
    });
  const create = (fromFile = false) =>
    run(async () => {
      if (!activeProject) {
        show({ kind: "create" });
        return;
      }
      const input = fromFile ? await file("import") : null;
      if (fromFile && !input) return;
      const id = input
        ? await db("importNotes", {
            project: activeProject.id,
            notes: input.map((f) => imported(f.name, f.text)),
          })
        : await db("create", {
            project: activeProject.id,
            title: t.untitled,
            body: "",
          });
      await reload(activeProject.id, id);
      go("editor");
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLInputElement>("#note-title");
        el?.focus();
        el?.select();
      });
    });
  const init = () =>
    run(async () => {
      await reload(undefined, undefined, true);
      start(true);
      if (useWorkspace.getState().current) go("editor");
    });
  useEffect(() => {
    void init();
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.onchange = (e) => theme(e.matches);
    window.onresize = () => resize(innerWidth);
    const outside = (e: Event) =>
      document.querySelectorAll("details[open]").forEach((d) => {
        if (!d.contains(e.target as Node)) d.removeAttribute("open");
      });
    document.addEventListener("click", outside);
    let unlisten: (() => void) | undefined;
    let unlistenQuit: (() => void) | undefined;
    let disposed = false;
    if (isTauri()) {
      const w = getCurrentWindow();
      let closing = false;
      let quitting = false;
      const destroyWindow = () => {
        if (closing) return;
        closing = true;
        let done = false;
        void closeAfterWork(async () => {
          done = true;
          await file("quit").catch(() => w.destroy());
        }).finally(() => {
          closing = false;
          if (!done && quitting) {
            quitting = false;
            void file("cancelQuit").catch(() => {});
          }
        });
      };
      void Promise.all([
        listen("noteca-close-requested", () => {
          if (!quitting && useWorkspace.getState().prefs.trayClose) {
            if (closing) return;
            closing = true;
            void closeAfterWork(async () => {
              const hidden = await file("hideToTray");
              if (!hidden) await file("quit").catch(() => w.destroy());
            }).finally(() => {
              closing = false;
            });
            return;
          }
          destroyWindow();
        }),
        listen("noteca-quit", () => {
          quitting = true;
          destroyWindow();
        }),
      ])
        .then(([offClose, offQuit]) => {
          if (disposed) {
            offClose();
            offQuit();
            return;
          }
          unlisten = offClose;
          unlistenQuit = offQuit;
          return file("frontendReady");
        })
        .catch(report);
    }
    return () => {
      disposed = true;
      unlisten?.();
      unlistenQuit?.();
      media.onchange = null;
      window.onresize = null;
      document.removeEventListener("click", outside);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = color;
  }, [color]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    if (!ready || prefs.checkUpdates === false) return;
    const id = window.setTimeout(() => {
      void checkForUpdates(true);
    }, 300);
    return () => clearTimeout(id);
  }, [ready, prefs.checkUpdates]);
  useEffect(() => {
    window.onkeydown = (e) => {
      if (modal || busy || !ready || document.querySelector("dialog[open]"))
        return;
      if (e.key === "Escape") {
        document
          .querySelectorAll("details[open]")
          .forEach((d) => d.removeAttribute("open"));
        expand(false);
        return;
      }
      if (!e.ctrlKey && !e.metaKey) return;
      const key = e.key.toLowerCase();
      if (key === "k") document.getElementById("search")?.focus();
      else if (key === "n") {
        if (e.shiftKey) show({ kind: "create" });
        else void create();
      } else if (key === "s") void flush().catch(report);
      else if (key === ",") show({ kind: "settings" });
      else if (key === "f" && e.shiftKey && current) expand(!wide);
      else if (key === "m" && e.shiftKey && !blocked) {
        if (!e.repeat)
          document
            .querySelector<HTMLButtonElement>(
              '[data-editor-mode][aria-pressed="false"]',
            )
            ?.click();
      } else return;
      e.preventDefault();
    };
    return () => {
      window.onkeydown = null;
    };
  });
  const focus = (wide || blocked) && !!current;
  const projectsVisible =
    !focus && (width >= 1000 || page === "projects" || !activeView);
  const notesVisible =
    !focus &&
    (width >= 1000 ||
      (width >= 720 ? !projectsVisible : page === "notes" && !!activeView));
  const editorVisible =
    focus || width >= 720 || (!projectsVisible && !notesVisible);
  // Moldura v3: padding externo (2 × 8 px), vãos de 3 px e borda de 1 px em
  // cada painel. O editor mantém ao menos 480 px quando a lista de notas pode
  // ceder espaço; entre 720 e 742 px a lista fica nos 240 px mínimos e o
  // editor desce até 457 px.
  const chrome = projectsVisible ? 28 : 23;
  const pw = Math.min(prefs.projectsWidth, width - 788);
  const nw = Math.min(
    prefs.notesWidth,
    Math.max(
      width < 1000 ? 240 : 280,
      width - (projectsVisible ? pw : 0) - chrome - 480,
    ),
  );

  const favCount = notes.filter(
    (n) => !!n.favorite && !n.deletedAt && !n.archivedAt,
  ).length;
  const archiveCount = notes.filter(
    (n) => !!n.archivedAt && !n.deletedAt,
  ).length;
  const trashCount = notes.filter((n) => !!n.deletedAt).length;
  const showQuickNav =
    features.favorites ||
    features.recents ||
    features.archive ||
    features.trash;

  const projectView = (
    <section
      className={css.projects}
      onDragOver={(e) => {
        const panel = e.currentTarget;
        const box = panel.getBoundingClientRect();
        if (e.clientY < box.top + 42) panel.scrollTop -= 28;
        if (e.clientY > box.bottom - 42) panel.scrollTop += 28;
      }}
      style={{ width: width < 720 ? "100%" : width < 1000 ? 250 : pw }}
    >
      {showQuickNav && (
        <div className={css.navGroup}>
          {features.favorites && (
            <div
              className="item"
              data-active={activeView?.kind === "favorites"}
            >
              <button
                aria-current={activeView?.kind === "favorites"}
                onClick={() => void switchView({ kind: "favorites" })}
              >
                <Star />
                <span>{t.favorites}</span>
                <small>{favCount}</small>
              </button>
            </div>
          )}
          {features.recents && (
            <div className="item" data-active={activeView?.kind === "recents"}>
              <button
                aria-current={activeView?.kind === "recents"}
                onClick={() => void switchView({ kind: "recents" })}
              >
                <Clock />
                <span>{t.recents}</span>
              </button>
            </div>
          )}
          {features.archive && (
            <div className="item" data-active={activeView?.kind === "archive"}>
              <button
                aria-current={activeView?.kind === "archive"}
                onClick={() => void switchView({ kind: "archive" })}
              >
                <Archive />
                <span>{t.archive}</span>
                <small>{archiveCount}</small>
              </button>
            </div>
          )}
          {features.trash && (
            <div className="item" data-active={activeView?.kind === "trash"}>
              <button
                aria-current={activeView?.kind === "trash"}
                onClick={() => void switchView({ kind: "trash" })}
              >
                <Trash2 />
                <span>{t.trash}</span>
                <small>{trashCount}</small>
              </button>
            </div>
          )}
        </div>
      )}
      <div className="row">
        <h2>{t.projects}</h2>
        <button
          aria-label={t.createProject}
          title={t.createProject}
          onClick={() => show({ kind: "create" })}
        >
          <Plus />
        </button>
      </div>
      {!projects.length && (
        <button className="primary" onClick={() => show({ kind: "create" })}>
          {t.createProject}
        </button>
      )}
      {projects.map((p, index) => {
        const isCurrentProject =
          activeView?.kind === "project" && activeView.projectId === p.id;
        return (
          <div
            className="item"
            data-active={isCurrentProject}
            key={p.id}
            data-drop={dropTarget === p.id}
            onDragOver={(e) => {
              if (
                batch.accepts(e, p) ||
                e.dataTransfer.types.includes("application/x-noteca-project")
              ) {
                e.preventDefault();
                markDrop(p.id);
              }
            }}
            onDragLeave={() => markDrop("")}
            onDrop={(e) => {
              e.preventDefault();
              markDrop("");
              if (batch.accepts(e, p)) {
                batch.drop(e, p);
                return;
              }
              if (
                !e.dataTransfer.types.includes("application/x-noteca-project")
              )
                return;
              moveProject(
                e.dataTransfer.getData("application/x-noteca-project"),
                p.id,
              );
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              void menu(p);
            }}
          >
            <button
              aria-current={isCurrentProject}
              draggable
              title={t.projectOrder}
              aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("application/x-noteca-project", p.id);
              }}
              onDragEnd={() => markDrop("")}
              onKeyDown={(e) => {
                if (!e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key))
                  return;
                e.preventDefault();
                const next = projects[index + (e.key === "ArrowUp" ? -1 : 1)];
                if (next) moveProject(p.id, next.id);
              }}
              onClick={() =>
                void switchView({ kind: "project", projectId: p.id })
              }
            >
              {isCurrentProject ? <FolderOpen /> : <Folder />}
              <span>
                {p.name}
                {projects.filter((x) => x.name === p.name).length > 1
                  ? " · " + p.id.slice(0, 6)
                  : ""}
              </span>
              <small>
                {
                  notes.filter(
                    (n) =>
                      n.projectId === p.id && !n.deletedAt && !n.archivedAt,
                  ).length
                }
              </small>
            </button>
            <button
              aria-label={t.projectActions(p.name)}
              onClick={() => menu(p)}
            >
              <MoreHorizontal />
            </button>
          </div>
        );
      })}
      {features.tags && tags.length > 0 && (
        <div className={css.tagsGroup}>
          <h2>{t.tags}</h2>
          {tags.map((tag) => {
            const isActiveTag =
              activeView?.kind === "tag" &&
              activeView.tag.toLowerCase() === tag.name.toLowerCase();
            return (
              <div className="item" data-active={isActiveTag} key={tag.name}>
                <button
                  aria-current={isActiveTag}
                  onClick={() =>
                    void switchView({ kind: "tag", tag: tag.name })
                  }
                >
                  <Tag />
                  <span>{tag.name}</span>
                  <small>{tag.count}</small>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  const viewTitle =
    activeView?.kind === "project"
      ? (activeProject?.name ?? "")
      : activeView?.kind === "favorites"
        ? t.favorites
        : activeView?.kind === "recents"
          ? t.recents
          : activeView?.kind === "archive"
            ? t.archive
            : activeView?.kind === "trash"
              ? t.trash
              : activeView?.kind === "tag"
                ? `#${activeView.tag}`
                : "";

  const emptyMessage =
    activeView?.kind === "favorites"
      ? t.favoritesEmpty
      : activeView?.kind === "recents"
        ? t.recentsEmpty
        : activeView?.kind === "archive"
          ? t.archiveEmpty
          : activeView?.kind === "trash"
            ? t.trashEmpty
            : activeView?.kind === "tag"
              ? t.tagEmpty
              : t.projectEmpty;

  return (
    <>
      <header className={css.top}>
        <img
          src={color === "light" ? light : dark}
          alt="Noteca"
          width={122}
          height={40}
        />
        {width < 1000 && activeView && !focus && (
          <button
            aria-label={t.showProjects}
            onClick={() => run(async () => go("projects"))}
          >
            <PanelLeft />
          </button>
        )}
        <Search open={open} />
        <div className={css.topActions}>
          {updateInfo?.available && updateInfo.version && !updateDismissed && (
            <button
              className={css.updateBtn}
              title={t.updatesAvailable(updateInfo.version)}
              onClick={() => setUpdateOpen(true)}
            >
              <ArrowDownToLine />
              {t.updatesAvailableShort(updateInfo.version)}
            </button>
          )}
          <button
            aria-label={t.settings}
            title={t.settings}
            onClick={() => show({ kind: "settings" })}
          >
            <Gear />
          </button>
        </div>
      </header>
      {error && !modal && (
        <div className={css.error} role="alert">
          {error}
          <button aria-label={t.close} onClick={close}>
            <X />
          </button>
        </div>
      )}
      {!ready ? (
        <div className="empty">
          {busy ? t.opening : <button onClick={init}>{t.retry}</button>}
        </div>
      ) : (
        <main className={css.shell} inert={busy} aria-busy={busy}>
          {projectsVisible && projectView}
          {projectsVisible && width >= 1000 && <Divider projects />}
          {notesVisible && (
            <>
              <section
                className={css.notes}
                style={{ width: width < 720 ? "100%" : nw }}
              >
                {activeView ? (
                  <>
                    <div className={css.noteHead}>
                      <div className="row">
                        <h2 title={viewTitle}>
                          {activeView.kind === "project" && (
                            <FolderOpen aria-hidden="true" />
                          )}
                          <span>{viewTitle}</span>
                        </h2>
                        {activeView.kind === "project" && activeProject && (
                          <button
                            aria-label={t.projectOptions}
                            onClick={() => menu(activeProject)}
                          >
                            <MoreHorizontal />
                          </button>
                        )}
                      </div>
                      <small>{t.noteCount(list.length)}</small>
                      {batch.bar || (
                        <div className="row">
                          {activeView.kind === "project" ? (
                            <>
                              <button
                                className="primary"
                                onClick={() => create()}
                              >
                                <Plus />
                                {t.newNote}
                              </button>
                              <button
                                title={t.importMarkdown}
                                aria-label={t.importMarkdown}
                                onClick={() => create(true)}
                              >
                                <FileUp />
                              </button>
                            </>
                          ) : activeView.kind === "trash" && list.length > 0 ? (
                            <button
                              className="danger"
                              onClick={() => show({ kind: "emptyTrash" })}
                            >
                              {t.emptyTrash}
                            </button>
                          ) : null}
                          {activeView.kind !== "recents" && (
                            <Select
                              variant="icon"
                              align="right"
                              ariaLabel={t.sortNotes}
                              title={t.sortNotes}
                              icon={<ArrowDownUp aria-hidden="true" />}
                              value={prefs.noteSort ?? "updated-desc"}
                              options={[
                                { value: "updated-desc", label: t.sortUpdated },
                                { value: "created-desc", label: t.sortCreated },
                                { value: "title-asc", label: t.sortTitle },
                              ]}
                              onChange={(noteSort) =>
                                prefer({
                                  noteSort: noteSort as Prefs["noteSort"],
                                })
                              }
                            />
                          )}
                        </div>
                      )}
                    </div>
                    {!list.length && <p className="empty">{emptyMessage}</p>}
                    <NoteList
                      selection={batch.rows}
                      key={JSON.stringify([activeView, prefs.noteSort])}
                      notes={list}
                      currentId={current?.id}
                      open={open}
                      menu={menu}
                    />
                  </>
                ) : (
                  <p className="empty">{t.selectProject}</p>
                )}
              </section>
              {width >= 720 && <Divider />}
            </>
          )}
          {editorVisible && (
            <article className={css.article}>
              {width < 720 && !focus && (
                <button onClick={() => run(async () => go("notes"))}>
                  <ArrowLeft />
                  {t.notes}
                </button>
              )}
              {current ? (
                <Editor
                  key={current.id + ":" + generation}
                  note={current}
                  expanded={focus}
                  toggle={() => expand(!wide)}
                />
              ) : (
                <p className="empty">{t.selectOrCreateNote}</p>
              )}
            </article>
          )}
        </main>
      )}
      {batch.notice}
      {modal && (
        <Actions
          record={batch.record}
          modal={modal}
          close={close}
          created={() => {
            go("notes");
            expand(false);
          }}
        />
      )}
      {updateOpen && <UpdateDialog close={() => setUpdateOpen(false)} />}
    </>
  );
}
