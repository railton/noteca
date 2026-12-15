import { Editor } from "@tiptap/core";
import { it, expect } from "vitest";
import { editorExtensions } from "../src/features/editor/extensions";
import { visual, source } from "../src/features/editor/markdown";
import { printable } from "../src/features/editor/print";
import { findMatches, replaceMatches } from "../src/features/editor/find";
import { orderedProjects, reorder } from "../src/features/projects/order";

it("busca literal ignora caixa, preserva marcas e limites de célula", () => {
  const editor = new Editor({
    element: document.createElement("div"),
    extensions: editorExtensions,
    content: visual("**Café** e café.\n\n| a | b |\n| --- | --- |\n| c | d |"),
  });
  try {
    expect(findMatches(editor, ".")).toHaveLength(1);
    expect(findMatches(editor, "ab")).toHaveLength(0);
    expect(findMatches(editor, "fé e ca")).toHaveLength(1);
    const hits = findMatches(editor, "CAFÉ");
    expect(hits).toHaveLength(2);
    replaceMatches(editor, hits, "chá");
    expect(source(editor.getJSON())).toContain("**chá** e chá.");
    expect(editor.commands.undo()).toBe(true);
    expect(findMatches(editor, "café")).toHaveLength(2);
  } finally {
    editor.destroy();
  }
});

it("mantém imagem local, texto alternativo e largura entre modos", () => {
  const md = '![Foto](data:image/png;base64,AAAA "noteca-width=50%")';
  const doc = visual(md);
  expect(source(doc).trim()).toBe(md);
  expect(visual(source(doc))).toEqual(doc);
  expect(() => visual(md.replace("50%", "101%"))).toThrow();
});

it("prepara apenas a nota para impressão, sem interpretar HTML arbitrário", () => {
  const page = printable("Título", "## Proposta\n\n**texto**");
  expect(page.querySelector("strong")?.textContent).toBe("texto");
  expect(page.querySelector("h2")?.textContent).toBe("Proposta");
  const raw = printable("<b>teste</b>", "<script>alert(1)</script>");
  expect(raw.querySelector("script,b")).toBeNull();
  expect(raw.textContent).toContain("<script>");
});

it("mantém novos projetos ao final e descarta posições obsoletas", () => {
  const projects = ["a", "b", "c"].map((id) => ({
    id,
    name: id,
    createdAt: "",
    updatedAt: "",
  }));
  const order = reorder(projects, "a", "c");
  expect(order).toEqual(["b", "c", "a"]);
  expect(reorder(projects, "desconhecido", "a")).toBeUndefined();
  expect(orderedProjects(projects, ["x", "b"]).map((p) => p.id)).toEqual([
    "b",
    "a",
    "c",
  ]);
});
