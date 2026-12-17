import { it, expect } from "vitest";
import { Editor } from "@tiptap/core";
import { editorExtensions } from "../src/features/editor/extensions";
import { insertClipboard } from "../src/features/editor/paste";
import { plain, visual, source } from "../src/features/editor/markdown";

it("cola trechos do Word e do navegador sem executar scripts ou abrir links inseguros", () => {
  const e = new Editor({ extensions: editorExtensions, content: visual("") });
  const html =
    '<p class="MsoNormal" onclick="bad()"><b>Exemplo</b> <i>texto</i> <a href="javascript:bad()">inseguro</a> <a href="https://example.org">site</a></p><script>bad()</script>';
  expect(
    insertClipboard(e.view, {
      getData: (type) => (type === "text/html" ? html : ""),
    }),
  ).toBe(true);
  const md = source(e.getJSON());
  expect(md).toContain("**Exemplo**");
  expect(md).toContain("*texto*");
  expect(md).toContain("[site](https://example.org)");
  expect(md).toContain("inseguro");
  expect(md).not.toContain("bad()");
  e.destroy();
});
it("preserva a largura por coluna e rejeita comentários alterados", () => {
  const text =
    "<!-- noteca-columns:192,0 -->\n\n| A | B |\n|---|---|\n| X | Y |";
  const doc = visual(text);
  expect(visual(source(doc))).toEqual(doc);
  expect(plain(text)).not.toContain("noteca-columns");
  for (const widths of [
    "192",
    "1,0",
    "1000000,0",
    "0,0",
    "192,0,0",
    "192,0<script>",
  ])
    expect(() => visual(text.replace("192,0", widths))).toThrow();
});
it("mantém o conteúdo de nota extensa com 50 imagens e tabelas", () => {
  const body = Array.from(
    { length: 50 },
    (_, i) =>
      "## Parte " +
      i +
      "\n\n" +
      "descrição ".repeat(80).trim() +
      '\n\n![Foto](data:image/png;base64,AAAA "noteca-width=37%")\n\n| A | B |\n|---|---|\n| X | Y |',
  ).join("\n\n");
  const doc = visual(body);
  const saved = source(doc);
  expect(visual(saved)).toEqual(doc);
  expect(saved.match(/noteca-width/g)).toHaveLength(50);
});

it("extrai imagens antigas sem tocar em exemplos de código, título ou tamanho", async () => {
  const { extractImages } = await import("../src/features/editor/markdown");
  const url = "data:image/png;base64," + "AAAA".repeat(32000);
  const key = "images/" + "b".repeat(64) + ".png";
  const original = "![Foto](" + url + ' "noteca-width=50%")';
  const code = "\n\n`" + original + "`";
  const edited = await extractImages(original + code, async (data) => {
    expect(data).toBe(url);
    return key;
  });
  expect(edited).toBe(original.replace(url, key) + code);
  expect(visual(source(visual(edited)))).toEqual(visual(edited));
});
