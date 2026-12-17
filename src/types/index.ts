export type Project = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};
export type NoteSummary = Omit<Project, "name"> & {
  projectId: string;
  title: string;
  preview: string;
  revision: number;
  favorite?: boolean;
  archivedAt?: string | null;
  deletedAt?: string | null;
  tags?: string[];
};
export type Note = Omit<NoteSummary, "preview"> & {
  bodyMarkdown: string;
};
export type TagCount = {
  name: string;
  count: number;
};
export type NoteVersionSummary = {
  id: string;
  noteId: string;
  title: string;
  preview: string;
  createdAt: string;
};
export type NoteVersion = {
  id: string;
  noteId: string;
  title: string;
  bodyMarkdown: string;
  createdAt: string;
};
export type FeatureFlags = {
  favorites: boolean;
  tags: boolean;
  recents: boolean;
  archive: boolean;
  trash: boolean;
  history: boolean;
};
export type View =
  | { kind: "project"; projectId: string }
  | { kind: "favorites" }
  | { kind: "recents" }
  | { kind: "archive" }
  | { kind: "trash" }
  | { kind: "tag"; tag: string };
export type Language = "pt-BR" | "en";
export type Prefs = {
  theme: "system" | "light" | "dark";
  language: "system" | Language;
  editorMode: "visual" | "markdown";
  noteSort: "updated-desc" | "created-desc" | "title-asc";
  projectsWidth: number;
  notesWidth: number;
  lastProjectId?: string;
  lastNoteId?: string;
  features?: Partial<FeatureFlags>;
  checkUpdates?: boolean;
  backupHours?: number;
  projectOrder?: string[];
  fontFamily?: "system" | "serif" | "mono";
  fontSize?: number;
  spellcheck?: boolean;
  trayMinimize?: boolean;
  trayClose?: boolean;
  trayStartHidden?: boolean;
  globalShortcut?: string;
};
export type TrayInfo = {
  trayAvailable: boolean;
  wayland: boolean;
  toggleCommand: string;
  shortcutActive: boolean;
  shortcutError?: string | null;
};
export type UpdateInfo = {
  available: boolean;
  currentVersion: string;
  version?: string;
  date?: string;
  body?: string;
  canAutoInstall: boolean;
  releasesUrl: string;
};
export type UpdateProgress = {
  stage: "downloading" | "installing";
  downloaded: number;
  total?: number | null;
};
export type Snapshot = {
  projects: Project[];
  notes: NoteSummary[];
  tags?: TagCount[];
  preferences: Partial<Prefs>;
};
export type Hit = { id: string; snippet: string };

declare global {
  const __APP_VERSION__: string;
}
