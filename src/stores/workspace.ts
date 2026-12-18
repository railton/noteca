import { create } from "zustand";
import type {
  FeatureFlags,
  Note,
  NoteSummary,
  Prefs,
  Snapshot,
  TagCount,
  View,
} from "../types";
import { db } from "../repositories/local";
import { getMessages } from "../i18n";

export const defaultFeatures: FeatureFlags = {
  favorites: true,
  tags: true,
  recents: true,
  archive: true,
  trash: true,
  history: true,
};

/** Tamanho padrão do texto das notas (v3: escala do editor dos mockups). */
export const defaultFontSize = 18;

const defaults: Prefs = {
  theme: "system",
  language: "system",
  editorMode: "visual",
  noteSort: "updated-desc",
  projectsWidth: 240,
  notesWidth: 340,
  features: defaultFeatures,
  checkUpdates: true,
};

export function resolveFeatures(partial?: Partial<FeatureFlags>): FeatureFlags {
  return { ...defaultFeatures, ...partial };
}

export function previewText(body: string): string {
  return body.replace(/data:image\/[^)\s]+/gi, "").slice(0, 280);
}

export function toSummary(note: Note): NoteSummary {
  return {
    id: note.id,
    projectId: note.projectId,
    title: note.title,
    preview: previewText(note.bodyMarkdown),
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    revision: note.revision,
    favorite: note.favorite ?? false,
    archivedAt: note.archivedAt ?? null,
    deletedAt: note.deletedAt ?? null,
    tags: note.tags ?? [],
  };
}

export function filterNotesForView(
  notes: NoteSummary[],
  view: View | null,
): NoteSummary[] {
  if (!view) return [];
  switch (view.kind) {
    case "project":
      return notes.filter(
        (n) => n.projectId === view.projectId && !n.deletedAt && !n.archivedAt,
      );
    case "favorites":
      return notes.filter((n) => n.favorite && !n.deletedAt && !n.archivedAt);
    case "recents":
      return notes
        .filter((n) => !n.deletedAt && !n.archivedAt)
        .slice()
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 20);
    case "archive":
      return notes.filter((n) => !!n.archivedAt && !n.deletedAt);
    case "trash":
      return notes.filter((n) => !!n.deletedAt);
    case "tag": {
      const target = view.tag.toLowerCase();
      return notes.filter(
        (n) =>
          !n.deletedAt &&
          (n.tags ?? []).some((tag) => tag.toLowerCase() === target),
      );
    }
  }
}

type Workspace = Omit<Snapshot, "preferences" | "tags"> & {
  tags: TagCount[];
  prefs: Prefs;
  view: View | null;
  current?: Note;
  error: string;
  status: "saved" | "pending" | "failed";
  busy: boolean;
  blocked: boolean;
  imageCount: number;
  generation: number;
};

export const useWorkspace = create<Workspace>(() => ({
  notes: [],
  projects: [],
  tags: [],
  prefs: defaults,
  view: null,
  error: "",
  status: "saved",
  busy: false,
  blocked: false,
  imageCount: 0,
  generation: 0,
}));

const { getState: get, setState: set } = useWorkspace;
export const report = (e: unknown) =>
  set({ error: e instanceof Error ? e.message : String(e) });

let preferences = Promise.resolve();
export const waitPreferences = () => preferences;
export function prefer(update: Partial<Prefs>) {
  const prev = get().prefs;
  const features = update.features
    ? { ...resolveFeatures(prev.features), ...update.features }
    : resolveFeatures(prev.features);
  const value: Prefs = { ...prev, ...update, features };
  let nextView = get().view;
  let nextCurrent = get().current;
  if (nextView && nextView.kind !== "project") {
    const enabled =
      nextView.kind === "tag" ? features.tags : features[nextView.kind];
    if (!enabled) {
      const fallbackProject =
        get().projects.find((p) => p.id === value.lastProjectId) ??
        get().projects[0];
      nextView = fallbackProject
        ? { kind: "project", projectId: fallbackProject.id }
        : null;
      if (nextCurrent?.deletedAt || nextCurrent?.archivedAt) {
        nextCurrent = undefined;
      }
    }
  }
  set({ prefs: value, view: nextView, current: nextCurrent });
  preferences = preferences
    .then(async () => {
      await db("preferences", { value });
    })
    .catch(report);
}

export async function reload(
  project?: string,
  id?: string,
  reset = false,
  nextView?: View,
) {
  const data = await db("load", {});
  const mergedPrefs: Prefs = reset
    ? {
        ...defaults,
        ...data.preferences,
        features: resolveFeatures(data.preferences.features),
      }
    : {
        ...get().prefs,
        features: resolveFeatures(get().prefs.features),
      };
  const features = resolveFeatures(mergedPrefs.features);
  const pid = project ?? mergedPrefs.lastProjectId;
  const active = data.projects.find((p) => p.id === pid) ?? data.projects[0];

  const fallbackView: View | null =
    project && active ? { kind: "project", projectId: active.id } : get().view;
  let view: View | null = nextView ?? fallbackView;
  if (reset || !view) {
    view = active ? { kind: "project", projectId: active.id } : null;
  } else if (view.kind === "project") {
    const viewProjectId = view.projectId;
    const exists = data.projects.some((p) => p.id === viewProjectId);
    view = exists
      ? view
      : active
        ? { kind: "project", projectId: active.id }
        : null;
  } else {
    const enabled = view.kind === "tag" ? features.tags : features[view.kind];
    if (!enabled) {
      view = active ? { kind: "project", projectId: active.id } : null;
    }
  }

  const list = filterNotesForView(data.notes, view);
  const targetId = id ?? mergedPrefs.lastNoteId;
  const selected = list.find((n) => n.id === targetId) ?? list[0];
  const current = selected ? await db("note", { id: selected.id }) : undefined;

  set({
    generation: get().generation + Number(reset),
    projects: data.projects,
    notes: data.notes,
    tags: data.tags ?? [],
    view,
    current,
    prefs: mergedPrefs,
    status: "saved",
  });
  prefer({
    lastProjectId: view?.kind === "project" ? view.projectId : active?.id,
    lastNoteId: current?.id,
  });
}

export async function selectView(view: View) {
  const list = filterNotesForView(get().notes, view);
  const first = list[0];
  const current = first ? await db("note", { id: first.id }) : undefined;
  set({ view, current, status: "saved" });
  if (view.kind === "project") {
    prefer({ lastProjectId: view.projectId, lastNoteId: current?.id });
  } else if (current) {
    prefer({ lastNoteId: current.id });
  }
}

export async function openNote(id: string) {
  const current = await db("note", { id });
  set({ current, status: "saved" });
  prefer({ lastProjectId: current.projectId, lastNoteId: current.id });
}

let timer: number | undefined, draftTimer: number | undefined;
let queue = Promise.resolve();
function enqueue(draft: boolean) {
  const task = queue.then(async () => {
    const { current: n, status } = get();
    if (!n || n.deletedAt || status === "saved") return;
    try {
      const updatedAt = await db("write", {
        id: n.id,
        title: n.title,
        body: n.bodyMarkdown,
        revision: n.revision,
        draft,
      });
      if (draft) return;
      const saved = { ...n, revision: n.revision + 1, updatedAt };
      const summary = toSummary(saved);
      const { current, notes } = get();
      if (current?.id !== n.id) return;
      set({
        notes: notes.map((x) => (x.id === n.id ? summary : x)),
        current:
          current === n
            ? saved
            : { ...current, revision: saved.revision, updatedAt },
        status: current === n ? "saved" : "pending",
      });
    } catch (e) {
      set({ status: "failed" });
      throw e;
    }
  });
  queue = task.catch(() => {});
  return task;
}

export function edit(change: Partial<Pick<Note, "title" | "bodyMarkdown">>) {
  const { current } = get();
  if (!current || current.deletedAt) return;
  set({ current: { ...current, ...change }, status: "pending" });
  if (draftTimer === undefined)
    draftTimer = window.setTimeout(() => {
      draftTimer = undefined;
      void enqueue(true).catch(report);
    }, 150);
  clearTimeout(timer);
  timer = window.setTimeout(() => void enqueue(false).catch(report), 600);
}

let images = Promise.resolve();

export function queueImage(work: () => Promise<void>) {
  set({ imageCount: get().imageCount + 1 });
  images = images
    .then(work)
    .catch(report)
    .finally(() => {
      set({ imageCount: get().imageCount - 1 });
    });
}
export const processingImages = () => get().imageCount > 0;
export async function flush() {
  while (processingImages()) await images;

  if (get().blocked)
    throw Error(getMessages(get().prefs.language).fixFormattingBeforeLeaving);
  clearTimeout(timer);
  clearTimeout(draftTimer);
  draftTimer = undefined;
  do {
    await enqueue(false);
  } while (
    get().status === "pending" &&
    get().current &&
    !get().current?.deletedAt
  );
  await preferences;
}

let activeRun: Promise<void> = Promise.resolve();

export async function run(work: () => Promise<void>) {
  if (get().busy) return;
  set({ busy: true, error: "" });
  const task = (async () => {
    try {
      await flush();
      await work();
    } catch (e) {
      report(e);
    } finally {
      set({ busy: false });
    }
  })();
  activeRun = task;
  await task;
}

export async function closeAfterWork(close: () => Promise<void>) {
  while (get().busy) await activeRun;
  await run(close);
}
