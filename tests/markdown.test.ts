import { it, expect } from "vitest";
import {
  visual,
  source,
  imported,
  exported,
  allowed,
  allowedImage,
  plain,
} from "../src/features/editor/markdown";
import { Editor } from "@tiptap/core";
import { editorExtensions } from "../src/features/editor/extensions";
const samplePng =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
it.each([
  "# Um\n\n###### Seis",
  "**forte** *ênfase* ~~tachado~~",
  "- [x] pronto\n- [ ] depois",
  "1. um\n2. dois",
  "-",
  "1.",
  "- um\n\n- dois",
  "- [x] teste\n- [ ] item\n\n| Nome | Status |\n| --- | --- |\n| Ana | OK |",
  "- um\n  - dois",
  "[link](https://example.org)",
  "> citação",
  "`abc`",
  "```ts\nconst x = 1\n```",
  "| Nome | Estado |\n| --- | --- |\n| a | b |",
  `![Imagem colada](${samplePng})`,
  `![](${samplePng})`,
  "---",
])("preserva %s", (text) => {
  const doc = visual(text);
  const editor = new Editor({
    extensions: editorExtensions,
    content: doc,
  });
  try {
    expect(visual(source(editor.getJSON()))).toEqual(doc);
  } finally {
    editor.destroy();
  }
});
it.each([
  "<script>alert(1)</script>",
  "![figura](a.png)",
  "![remota](https://example.org/a.png)",
  "![svg](data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=)",
  `![com titulo](${samplePng} "t")`,
  "Texto[^1]\n\n[^1]: rodapé",
  "[x](javascript:alert)",
])("mantém na fonte %s", (text) => expect(() => visual(text)).toThrow());
it("mantém título separado e valida links e imagens", () => {
  expect(imported("a", exported("Título", "Texto"))).toEqual({
    title: "Título",
    body: "Texto",
  });
  expect(exported("A", "# A")).toBe("# A");
  expect(imported("a", "# **A**").body).toBe("# **A**");
  expect(allowed("javascript:abc")).toBe(false);
  expect(allowedImage(samplePng)).toBe(true);
  expect(allowedImage("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")).toBe(
    false,
  );
  expect(plain(`Texto\n\n![Imagem colada](${samplePng})`)).not.toContain(
    "base64",
  );
});
