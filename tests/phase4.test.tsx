import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Settings } from "../src/features/settings/Settings";
import { Actions } from "../src/components/Actions";
import { HistoryDialog } from "../src/features/editor/HistoryDialog";
import {
  defaultFeatures,
  filterNotesForView,
  toSummary,
  useWorkspace,
} from "../src/stores/workspace";
import { db } from "../src/repositories/local";

vi.mock("../src/repositories/local", () => ({
  db: vi.fn().mockResolvedValue(null),
  file: vi.fn().mockResolvedValue(false),
  exportFile: vi.fn().mockResolvedValue(true),
}));

const project = {
  id: "p1",
  name: "Projeto",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const activeNote = toSummary({
  id: "n1",
  projectId: "p1",
  title: "Ativa",
  bodyMarkdown: "Corpo 1",
  revision: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  favorite: true,
  tags: ["Estudo"],
});

const archivedNote = toSummary({
  id: "n2",
  projectId: "p1",
  title: "Arquivada",
  bodyMarkdown: "Corpo 2",
  revision: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-03T00:00:00.000Z",
  archivedAt: "2026-01-03T00:00:00.000Z",
});

const trashedNote = toSummary({
  id: "n3",
  projectId: "p1",
  title: "Apagada",
  bodyMarkdown: "Corpo 3",
  revision: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-04T00:00:00.000Z",
  deletedAt: "2026-01-04T00:00:00.000Z",
  tags: ["Estudo"],
});

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value() {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value() {
      this.open = false;
    },
  });
  useWorkspace.setState({
    projects: [project],
    notes: [activeNote, archivedNote, trashedNote],
    tags: [{ name: "Estudo", count: 1 }],
    view: { kind: "project", projectId: "p1" },
    prefs: {
      theme: "light",
      language: "pt-BR",
      editorMode: "visual",
      noteSort: "updated-desc",
      projectsWidth: 240,
      notesWidth: 340,
      lastProjectId: "p1",
      features: { ...defaultFeatures },
    },
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("filtra corretamente projetos, favoritos, recentes, arquivo, lixeira e tags", () => {
  const all = [activeNote, archivedNote, trashedNote];
  expect(
    filterNotesForView(all, { kind: "project", projectId: "p1" }).map(
      (n) => n.id,
    ),
  ).toEqual(["n1"]);
  expect(
    filterNotesForView(all, { kind: "favorites" }).map((n) => n.id),
  ).toEqual(["n1"]);
  expect(filterNotesForView(all, { kind: "archive" }).map((n) => n.id)).toEqual(
    ["n2"],
  );
  expect(filterNotesForView(all, { kind: "trash" }).map((n) => n.id)).toEqual([
    "n3",
  ]);
  expect(
    filterNotesForView(all, { kind: "tag", tag: "estudo" }).map((n) => n.id),
  ).toEqual(["n1"]);
});

it("desabilita recursos nas configurações e sai da visão ativa desabilitada", () => {
  useWorkspace.setState({ view: { kind: "favorites" } });
  render(<Settings close={vi.fn()} />);

  const favSwitch = screen.getByRole("switch", { name: "Favoritos" });
  expect((favSwitch as HTMLInputElement).checked).toBe(true);
  fireEvent.click(favSwitch);

  expect(useWorkspace.getState().prefs.features?.favorites).toBe(false);
  expect(useWorkspace.getState().view).toEqual({
    kind: "project",
    projectId: "p1",
  });
});

it("oculta ações no menu da nota quando os recursos estão desabilitados", () => {
  useWorkspace.setState((s) => ({
    prefs: {
      ...s.prefs,
      features: {
        ...defaultFeatures,
        favorites: false,
        archive: false,
        trash: false,
      },
    },
  }));
  render(
    <Actions
      modal={{ kind: "actions", item: activeNote }}
      close={vi.fn()}
      created={vi.fn()}
    />,
  );
  expect(screen.queryByText("Remover dos favoritos")).toBeNull();
  expect(screen.queryByText("Arquivar")).toBeNull();
  expect(screen.queryByText("Mover para lixeira")).toBeNull();
  expect(screen.getByText("Excluir")).toBeTruthy();
});

it("lista, visualiza e restaura versão no histórico", async () => {
  const mockDb = vi.mocked(db);
  mockDb.mockImplementation(async (op) => {
    if (op === "listVersions") {
      return [
        {
          id: "v1",
          noteId: "n1",
          title: "Anterior",
          preview: "Texto antigo",
          createdAt: "2026-01-01T10:00:00.000Z",
        },
      ];
    }
    if (op === "getVersion") {
      return {
        id: "v1",
        noteId: "n1",
        title: "Anterior",
        bodyMarkdown: "Texto antigo completo",
        createdAt: "2026-01-01T10:00:00.000Z",
      };
    }
    if (op === "load") {
      return {
        projects: [project],
        notes: [activeNote],
        tags: [],
        preferences: {},
      };
    }
    if (op === "note") {
      return { ...activeNote, bodyMarkdown: "Texto antigo completo" };
    }
    return null;
  });

  const close = vi.fn();
  render(<HistoryDialog noteId="n1" close={close} />);

  const option = await screen.findByRole("option");
  fireEvent.click(option);
  await screen.findByText("Texto antigo completo");
  fireEvent.click(
    screen.getByRole("button", { name: "Restaurar esta versão" }),
  );

  await waitFor(() => {
    expect(mockDb).toHaveBeenCalledWith("restoreVersion", {
      noteId: "n1",
      versionId: "v1",
    });
    expect(close).toHaveBeenCalled();
  });
});
