import { invoke } from "@tauri-apps/api/core";
import type {
  Snapshot,
  Prefs,
  Hit,
  Note,
  NoteVersion,
  NoteVersionSummary,
  TrayInfo,
  UpdateInfo,
} from "../types";
type Command = {
  load: [object, Snapshot];
  note: [{ id: string }, Note];
  project: [{ id?: string; name: string }, string | null];
  deleteProject: [{ id: string; count: number }, null];
  importNotes: [
    { project: string; notes: { title: string; body: string }[] },
    string,
  ];
  create: [{ project: string; title: string; body: string }, string];
  batch: [{ changes: Change[] }, null];
  move: [{ id: string; project: string }, null];
  deleteNote: [{ id: string }, null];
  trashNote: [{ id: string }, null];
  restoreNote: [{ id: string }, null];
  emptyTrash: [object, null];
  favorite: [{ id: string; favorite: boolean }, null];
  archive: [{ id: string; archived: boolean }, null];
  setTags: [{ id: string; tags: string[] }, string[]];
  listVersions: [{ id: string }, NoteVersionSummary[]];
  getVersion: [{ id: string }, NoteVersion];
  restoreVersion: [{ noteId: string; versionId: string }, Note];
  renameNote: [{ id: string; title: string; revision: number }, string];
  write: [
    {
      id: string;
      title: string;
      body: string;
      revision: number;
      draft: boolean;
    },
    string,
  ];
  preferences: [{ value: Prefs }, null];
  search: [{ query: string }, Hit[]];
};
export const db = <K extends keyof Command>(op: K, args: Command[K][0]) =>
  invoke<Command[K][1]>("request", {
    input: { kind: "db", action: { op, ...args } },
  });
export type Problem = { title: string; file: string; history: boolean };
export type StorageInfo = {
  database: number;
  images: number;
  backups: number;
  unused: number;
  unusedBytes: number;
};
export type CleanupResult = {
  removed: number;
  freedBytes: number;
  failed: number;
  storage: StorageInfo;
};
type Files = {
  storageInfo: StorageInfo;
  cleanUnusedImages: CleanupResult;
  trayInfo: TrayInfo;
  hideToTray: boolean;
  frontendReady: null;
  quit: null;
  cancelQuit: null;
  checkBackup: { issues: Problem[] };
  partialBackup: boolean;
  openData: null;
  import: { name: string; text: string }[] | null;
  autoBackup: { saved: string; directory: string } | null;
  backup: boolean | { issues: Problem[] };
  preview: { issues?: Problem[]; projects: number; notes: number } | null;
  cancel: null;
  restore: null;
};
export const file = <K extends keyof Files>(kind: K) =>
  invoke<Files[K]>("request", { input: { kind } });
export const exportFile = (name: string, text: string) =>
  invoke<boolean>("request", { input: { kind: "export", name, text } });
export const clipboardImage = () =>
  invoke<string | null>("request", { input: { kind: "clipboardImage" } });
export const checkUpdate = () =>
  invoke<UpdateInfo>("request", { input: { kind: "checkUpdate" } });
export const installUpdate = () =>
  invoke<{ installed?: boolean }>("request", {
    input: { kind: "installUpdate" },
  });
export const openReleases = () =>
  invoke<boolean>("request", { input: { kind: "openReleases" } });

export type Change = { id: string; from: string | null; to: string | null };
export const storeImage = (url: string) =>
  invoke<string>("request", { input: { kind: "storeImage", url } });
export const droppedImage = (token: string) =>
  invoke<{ name: string; url: string }>("request", {
    input: { kind: "droppedImage", token },
  });
