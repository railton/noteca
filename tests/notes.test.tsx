import { render, screen, fireEvent } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { NoteList, NoteRow } from "../src/features/notes/Notes";
import {
  closeAfterWork,
  edit,
  flush,
  openNote,
  reload,
  run,
  toSummary,
  useWorkspace,
} from "../src/stores/workspace";
import { db } from "../src/repositories/local";
vi.mock("../src/repositories/local", () => ({ db: vi.fn() }));
const note = {
  id: "n",
  projectId: "p",
  title: "Nota",
  bodyMarkdown: "**teste**",
  revision: 0,
  createdAt: "2025-12-01",
  updatedAt: "2025-12-02",
};
const summary = toSummary(note);
it("exibe prévia e abre ações por teclado", () => {
  const menu = vi.fn();
  render(<NoteRow note={summary} selected open={vi.fn()} menu={menu} />);
  expect(screen.getByText("teste")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Ações da nota Nota" }));
  expect(menu).toHaveBeenCalledOnce();
});
it("retém a alteração e impede a troca em caso de falha", async () => {
  useWorkspace.setState({ current: note, notes: [summary] });
  vi.mocked(db).mockRejectedValueOnce(Error("disco"));
  edit({ title: "Novo" });
  const navigate = vi.fn();
  await run(navigate);
  expect(navigate).not.toHaveBeenCalled();
  expect(useWorkspace.getState().status).toBe("failed");
  expect(useWorkspace.getState().current?.title).toBe("Novo");
  vi.mocked(db).mockResolvedValueOnce("2025-12-03");
  await flush();
  expect(useWorkspace.getState().current?.revision).toBe(1);
});
it("salva a edição recebida enquanto a escrita anterior está em andamento", async () => {
  useWorkspace.setState({ current: note, notes: [summary], status: "saved" });
  vi.mocked(db)
    .mockImplementationOnce(async () => {
      edit({ bodyMarkdown: "segunda" });
      return "2025-12-03";
    })
    .mockResolvedValueOnce("2025-12-04");
  edit({ bodyMarkdown: "primeira" });
  await flush();
  expect(useWorkspace.getState().current).toMatchObject({
    revision: 2,
    bodyMarkdown: "segunda",
  });
  expect(useWorkspace.getState().status).toBe("saved");
});
it("carrega apenas a nota ativa sob demanda e atualiza prévia sem base64", async () => {
  const other = {
    ...note,
    id: "n2",
    title: "Segunda",
    bodyMarkdown: "![Imagem colada](data:image/png;base64,AAAA) Texto",
  };
  const mockDb = vi.mocked(db);
  mockDb.mockReset();
  mockDb.mockImplementation(async (op, args) => {
    if (op === "load") {
      return {
        projects: [
          {
            id: "p",
            name: "Projeto",
            createdAt: "2025-12-01",
            updatedAt: "2025-12-02",
          },
        ],
        notes: [summary, toSummary(other)],
        preferences: {},
      };
    }
    if (op === "note") {
      const id = (args as { id: string }).id;
      return id === "n" ? note : other;
    }
    return null;
  });

  await reload("p", "n", true);
  expect(useWorkspace.getState().current?.id).toBe("n");
  expect(useWorkspace.getState().notes[1].preview).not.toContain("base64");
  expect(
    mockDb.mock.calls.filter(([op]) => op === "note").map(([, a]) => a),
  ).toEqual([{ id: "n" }]);

  await openNote("n2");
  expect(useWorkspace.getState().current?.bodyMarkdown).toBe(
    other.bodyMarkdown,
  );
});

it("limita a lista, navega e acompanha a seleção em dez mil notas", () => {
  const notes = Array.from({ length: 10000 }, (_, index) => ({
    ...summary,
    id: String(index),
    title: "Registro " + index,
  }));
  const props = { notes, open: vi.fn(), menu: vi.fn() };
  const { rerender, container } = render(<NoteList {...props} currentId="0" />);
  expect(container.querySelectorAll(".item")).toHaveLength(100);
  fireEvent.click(screen.getByRole("button", { name: "Próximas notas" }));
  fireEvent.click(screen.getByText("Registro 100"));
  expect(props.open).toHaveBeenCalledWith(notes[100]);
  rerender(<NoteList {...props} currentId="9999" />);
  expect(screen.getByText("Registro 9999")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Notas anteriores" }));
  expect(screen.getByText("Registro 9800")).toBeTruthy();
});

it("aguarda operação em andamento antes de fechar a janela", async () => {
  useWorkspace.setState({
    current: note,
    notes: [summary],
    status: "saved",
    blocked: false,
    busy: false,
  });
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const pending = run(() => gate);
  expect(useWorkspace.getState().busy).toBe(true);
  const destroy = vi.fn().mockResolvedValue(undefined);
  const closing = closeAfterWork(destroy);
  await Promise.resolve();
  expect(destroy).not.toHaveBeenCalled();
  finish();
  await pending;
  await closing;
  expect(destroy).toHaveBeenCalledOnce();
});
