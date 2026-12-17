import { render, fireEvent, waitFor } from "@testing-library/react";
import { it, expect, vi, beforeEach } from "vitest";
import { Editor } from "../src/features/editor/Editor";
import {
  MAX_IMAGE_BYTES,
  clipboardImages,
  imageAlt,
  readImageDataUrl,
} from "../src/features/editor/image";
import { clipboardImage } from "../src/repositories/local";
import {
  queueImage,
  flush,
  toSummary,
  useWorkspace,
} from "../src/stores/workspace";

vi.mock("@tauri-apps/api/core", () => ({
  convertFileSrc: (name: string) => "notecaimg://localhost/" + name,
}));
vi.mock("../src/repositories/local", () => ({
  storeImage: vi.fn().mockResolvedValue("images/" + "a".repeat(64) + ".png"),
  db: vi.fn().mockResolvedValue("2025-12-03"),
  exportFile: vi.fn(),
  clipboardImage: vi.fn().mockResolvedValue(null),
}));

const pngBytes = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  ),
  (c) => c.charCodeAt(0),
);

const note = {
  id: "n-img",
  projectId: "p-img",
  title: "Nota com imagem",
  bodyMarkdown: "Antes",
  revision: 0,
  createdAt: "2025-12-01",
  updatedAt: "2025-12-02",
};

beforeEach(() => {
  useWorkspace.setState({
    current: { ...note },
    notes: [toSummary(note)],
    prefs: {
      theme: "light",
      language: "pt-BR",
      editorMode: "visual",
      noteSort: "updated-desc",
      projectsWidth: 240,
      notesWidth: 340,
    },
    status: "saved",
    blocked: false,
    error: undefined,
  });
});

it("valida formato, tamanho e texto alternativo de imagens coladas", async () => {
  const png = new File([pngBytes], "image.png", { type: "image/png" });
  expect(imageAlt(png)).toBe("Imagem colada");
  expect(imageAlt(new File([pngBytes], "captura-tela.png"))).toBe(
    "captura-tela",
  );
  const url = await readImageDataUrl(png);
  expect(url.startsWith("data:image/png;base64,")).toBe(true);

  const svg = new File(["<svg></svg>"], "x.svg", { type: "image/svg+xml" });
  await expect(readImageDataUrl(svg)).rejects.toThrow(/não suportado/);

  const huge = new Blob([new Uint8Array(MAX_IMAGE_BYTES + 1)], {
    type: "image/png",
  });
  await expect(readImageDataUrl(huge)).rejects.toThrow(/10 MB/);

  const mockData = {
    items: [{ kind: "file", type: "image/png", getAsFile: () => png }],
    files: [png],
  } as unknown as DataTransfer;
  expect(clipboardImages(mockData)).toEqual([png]);
});

function pasteFile(target: Element, file: File) {
  const ev = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(ev, "clipboardData", {
    value: {
      items: [{ kind: "file", type: file.type, getAsFile: () => file }],
      files: [file],
      getData: () => "",
    },
  });
  target.dispatchEvent(ev);
}

it("cola imagem capturada no editor visual e gera Markdown canônico", async () => {
  const { container } = render(
    <Editor note={{ ...note }} expanded={false} toggle={vi.fn()} />,
  );
  const tiptap = await waitFor(() => {
    const el = container.querySelector(".tiptap");
    expect(el).toBeTruthy();
    return el!;
  });

  const file = new File([pngBytes], "image.png", { type: "image/png" });
  pasteFile(tiptap, file);

  await waitFor(() => {
    const img = container.querySelector(".tiptap img[src]");
    expect(img).toBeTruthy();
    expect(img?.getAttribute("src")).toContain("notecaimg://localhost/");
    expect(img?.getAttribute("alt")).toBe("Imagem colada");
  });

  expect(useWorkspace.getState().blocked).toBe(false);
  expect(useWorkspace.getState().current?.bodyMarkdown).toMatch(
    /!\[Imagem colada\]\(images\/[a-f0-9]{64}\.png/,
  );

  const svg = new File(["<svg/>"], "bad.svg", { type: "image/svg+xml" });
  pasteFile(tiptap, svg);

  await waitFor(() => {
    expect(useWorkspace.getState().error).toMatch(/não suportado/);
  });
  expect(container.querySelectorAll(".tiptap img[src]")).toHaveLength(1);
});

it("usa fallback nativo via IPC quando clipboardData vem vazio (WebKitGTK/Wayland)", async () => {
  const sampleDataUrl =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  vi.mocked(clipboardImage).mockResolvedValueOnce(sampleDataUrl);

  const { container } = render(
    <Editor note={{ ...note }} expanded={false} toggle={vi.fn()} />,
  );
  const tiptap = await waitFor(() => {
    const el = container.querySelector(".tiptap");
    expect(el).toBeTruthy();
    return el!;
  });

  const emptyPaste = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(emptyPaste, "clipboardData", {
    value: { items: [], files: [], getData: () => "" },
  });
  tiptap.dispatchEvent(emptyPaste);

  await waitFor(() => {
    const img = container.querySelector(".tiptap img[src]");
    expect(img?.getAttribute("src")).toContain("notecaimg://localhost/");
  });

  vi.mocked(clipboardImage).mockResolvedValueOnce(sampleDataUrl);
  fireEvent.keyDown(tiptap, { key: "v", ctrlKey: true });

  await waitFor(() => {
    expect(container.querySelectorAll(".tiptap img[src]")).toHaveLength(2);
  });
});

it("aguarda a fila de imagens antes de liberar o fechamento", async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const order: string[] = [];
  queueImage(async () => {
    await gate;
    order.push("primeira");
  });
  queueImage(async () => {
    order.push("segunda");
  });
  const close = flush().then(() => order.push("fechar"));
  await Promise.resolve();
  expect(useWorkspace.getState().imageCount).toBe(2);
  release();
  await close;
  expect(order).toEqual(["primeira", "segunda", "fechar"]);
  expect(useWorkspace.getState().imageCount).toBe(0);
});
