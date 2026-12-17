import { useState } from "react";
import { Folder } from "lucide-react";
import { Dialog } from "./Dialog";
import { Select } from "./Select";
import { Settings } from "../features/settings/Settings";
import { exported } from "../features/editor/markdown";
import { db, exportFile, type Change } from "../repositories/local";
import {
  reload,
  resolveFeatures,
  run,
  useWorkspace,
} from "../stores/workspace";
import { useI18n } from "../i18n/useI18n";
import type { NoteSummary, Project } from "../types";

export type Modal =
  | { kind: "settings" | "create" | "emptyTrash" }
  | {
      kind: "actions" | "rename" | "delete" | "move";
      item: NoteSummary | Project;
    };

export function Actions({
  modal,
  close,
  created,
  record,
}: {
  modal: Modal;
  close: () => void;
  created: () => void;
  record?: (change: Change, label: string) => void;
}) {
  const { t } = useI18n();
  const { projects, notes, current, prefs } = useWorkspace();
  const features = resolveFeatures(prefs.features);
  const item = "item" in modal ? modal.item : undefined;
  const note = item && "projectId" in item ? item : undefined;
  const name = item ? ("name" in item ? item.name : item.title) : "";
  const [value, change] = useState(name);
  const [kind, set] = useState(modal.kind);
  const alternatives = projects.filter((p) => p.id !== note?.projectId);
  const [target, move] = useState(alternatives[0]?.id);
  const [confirmed, confirm] = useState(false);
  if (kind === "settings") return <Settings close={close} />;
  const noun = note ? t.nounNote : t.nounProject;
  const count = notes.filter((n) => n.projectId === item?.id).length;
  const trashCount = notes.filter((n) => !!n.deletedAt).length;
  const title =
    kind === "actions"
      ? name
      : kind === "create"
        ? t.createProject
        : kind === "emptyTrash"
          ? t.emptyTrash
          : kind === "rename"
            ? t.renameTitle(noun)
            : kind === "move"
              ? t.moveNoteTitle
              : t.deleteTitle(noun);
  const duplicate =
    !note &&
    projects.some(
      (p) =>
        p.id !== item?.id &&
        p.name.toLowerCase() === value.trim().toLowerCase(),
    );
  const perform = () =>
    run(async () => {
      if (kind === "emptyTrash") {
        await db("emptyTrash", {});
        await reload();
      } else if (kind === "delete" && item) {
        if (note) await db("deleteNote", { id: item.id });
        else await db("deleteProject", { id: item.id, count });
        await reload();
      } else if (kind === "move" && note) {
        await db("move", { id: note.id, project: target });
        record?.(
          { id: note.id, from: note.projectId, to: target },
          t.moved(1, alternatives.find((p) => p.id === target)!.name),
        );
        await reload(target, note.id);
      } else if (note) {
        const revision = useWorkspace
          .getState()
          .notes.find((x) => x.id === note.id)!.revision;
        await db("renameNote", {
          id: note.id,
          title: value.trim(),
          revision,
        });
        await reload();
      } else {
        if (duplicate && !confirmed) {
          confirm(true);
          return;
        }
        const id = await db("project", { id: item?.id, name: value.trim() });
        await reload(id ?? prefs.lastProjectId);
        if (id) created();
      }
      close();
    });
  return (
    <Dialog title={title} close={close}>
      {kind === "actions" ? (
        <>
          {note?.deletedAt ? (
            <>
              <button
                onClick={() =>
                  run(async () => {
                    await db("restoreNote", { id: note.id });
                    await reload(note.projectId, note.id);
                    close();
                  })
                }
              >
                {t.restoreNote}
              </button>
              <button className="danger" onClick={() => set("delete")}>
                {t.deletePermanently}
              </button>
            </>
          ) : (
            <>
              <button onClick={() => set("rename")}>{t.rename}</button>
              {note && (
                <>
                  <button
                    onClick={() =>
                      run(async () => {
                        const original = await db("note", { id: note.id });
                        const id = await db("create", {
                          project: original.projectId,
                          title: t.copyOf(original.title),
                          body: original.bodyMarkdown,
                        });
                        await reload(original.projectId, id);
                        close();
                        created();
                      })
                    }
                  >
                    {t.duplicateNote}
                  </button>
                  {features.favorites && (
                    <button
                      onClick={() =>
                        run(async () => {
                          await db("favorite", {
                            id: note.id,
                            favorite: !note.favorite,
                          });
                          await reload();
                          close();
                        })
                      }
                    >
                      {note.favorite ? t.removeFavorite : t.addFavorite}
                    </button>
                  )}
                  {features.archive && (
                    <button
                      onClick={() =>
                        run(async () => {
                          await db("archive", {
                            id: note.id,
                            archived: !note.archivedAt,
                          });
                          await reload();
                          close();
                        })
                      }
                    >
                      {note.archivedAt ? t.unarchiveNote : t.archiveNote}
                    </button>
                  )}
                  <button
                    disabled={!alternatives.length}
                    onClick={() => set("move")}
                  >
                    {t.moveToAnotherProject}
                  </button>
                  <button
                    onClick={() =>
                      run(async () => {
                        const full =
                          current?.id === note.id
                            ? current
                            : await db("note", { id: note.id });
                        await exportFile(
                          full.title,
                          exported(full.title, full.bodyMarkdown),
                        );
                        close();
                      })
                    }
                  >
                    {t.exportMarkdown}
                  </button>
                </>
              )}
              {note && features.trash ? (
                <button
                  className="danger"
                  onClick={() =>
                    run(async () => {
                      await db("trashNote", { id: note.id });
                      record?.(
                        { id: note.id, from: note.projectId, to: null },
                        t.trashedCount(1),
                      );
                      await reload();
                      close();
                    })
                  }
                >
                  {t.moveToTrash}
                </button>
              ) : (
                <button className="danger" onClick={() => set("delete")}>
                  {t.delete}
                </button>
              )}
            </>
          )}
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void perform();
          }}
        >
          {kind === "emptyTrash" ? (
            <p>{t.emptyTrashConfirm(trashCount)}</p>
          ) : kind === "delete" ? (
            <p>{t.deleteConfirm(name, !!note, count)}</p>
          ) : kind === "move" ? (
            <Select
              label={t.destinationProject}
              value={target ?? ""}
              options={alternatives.map((p) => ({
                value: p.id,
                label:
                  p.name +
                  (alternatives.filter((x) => x.name === p.name).length > 1
                    ? ` · ${p.id.slice(0, 6)}`
                    : ""),
                icon: <Folder size={16} aria-hidden="true" />,
              }))}
              onChange={(next) => move(next)}
            />
          ) : (
            <label>
              {note ? t.noteTitleLabel : t.projectNameLabel}
              <input
                ref={(el) => {
                  if (el && document.activeElement !== el) el.focus();
                }}
                value={value}
                onChange={(e) => {
                  change(e.target.value);
                  confirm(false);
                }}
              />
            </label>
          )}
          {confirmed && <p>{t.duplicateProjectWarning}</p>}
          <div className="row">
            <button type="button" onClick={close}>
              {t.cancel}
            </button>
            <button
              className={
                kind === "delete" || kind === "emptyTrash"
                  ? "destructive"
                  : "primary"
              }
              disabled={
                kind !== "move" &&
                kind !== "delete" &&
                kind !== "emptyTrash" &&
                !value.trim()
              }
            >
              {kind === "emptyTrash"
                ? t.emptyTrash
                : kind === "delete"
                  ? note?.deletedAt
                    ? t.deletePermanently
                    : t.delete
                  : kind === "create"
                    ? t.create
                    : kind === "move"
                      ? t.move
                      : t.save}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
