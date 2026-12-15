import { Editor, type JSONContent } from "@tiptap/core";
import { expect, it } from "vitest";
import { editorExtensions } from "../src/features/editor/extensions";
import { insertPlainText } from "../src/features/editor/paste";
import { source, visual } from "../src/features/editor/markdown";

function table(rows = 3, cols = 2) {
  const editor = new Editor({
    element: null,
    extensions: editorExtensions,
    content: visual(""),
  });
  expect(editor.commands.insertTable({ rows, cols, withHeaderRow: true })).toBe(
    true,
  );
  return editor;
}

function checkSaved(editor: Editor) {
  const markdown = source(editor.getJSON());
  const restored = new Editor({
    element: null,
    extensions: editorExtensions,
    content: visual(markdown),
  });
  try {
    expect(restored.getJSON()).toEqual(editor.getJSON());
  } finally {
    restored.destroy();
  }
}

it.each([
  [1, 1],
  [1, 4],
  [2, 1],
  [2, 5],
  [4, 4],
  [7, 3],
])("insere %i linhas e %i colunas e mantém células vazias", (rows, cols) => {
  const e = table(rows, cols);
  try {
    const grid = e.state.doc.firstChild!;
    expect(grid.childCount).toBe(rows);
    for (let r = 0; r < rows; r++) {
      expect(grid.child(r).childCount).toBe(cols);
      expect(grid.child(r).firstChild!.type.name).toBe(
        r === 0 ? "tableHeader" : "tableCell",
      );
    }
    checkSaved(e);
  } finally {
    e.destroy();
  }
});

it.each([
  "Nome completo ",
  "  Valor em R$  ",
  "Açaí | café",
  "Ação em 12/03",
  "50% de desconto",
  "um  meio  e fim",
  "Página https://exemplo.org",
  "Contato teste@exemplo.org",
  "www.exemplo.org",
  "Texto com * e _",
])("permite salvar cada tecla no Visual ao digitar %j", (value) => {
  const e = table();
  try {
    for (const char of value) {
      e.view.dispatch(e.state.tr.insertText(char));
      checkSaved(e);
    }
    expect(e.state.doc.firstChild!.firstChild!.firstChild!.textContent).toBe(
      value,
    );
  } finally {
    e.destroy();
  }
});

it("preserva quebras, espaços, textos formatados e pipes no corpo da tabela", () => {
  const e = table(2, 2);
  try {
    e.commands.goToNextCell();
    e.commands.goToNextCell();
    e.commands.insertContent({
      type: "text",
      text: "Item | A ",
      marks: [{ type: "bold" }],
    });
    e.commands.setHardBreak();
    e.commands.insertContent({ type: "text", text: " nova linha" });
    checkSaved(e);
    expect(
      e.state.doc.firstChild!.child(1).firstChild!.firstChild!.child(1).type
        .name,
    ).toBe("hardBreak");
  } finally {
    e.destroy();
  }
});

it("mantém os dados ao navegar, adicionar linha e coluna e remover a tabela", () => {
  const e = table(2, 2);
  try {
    for (const value of ["Produto", "Quantidade", "Pão", "10"]) {
      e.view.dispatch(e.state.tr.insertText(value));
      checkSaved(e);
      e.commands.goToNextCell();
    }
    expect(e.commands.addRowAfter()).toBe(true);
    expect(e.commands.addColumnAfter()).toBe(true);
    expect(e.state.doc.firstChild!.childCount).toBe(3);
    expect(e.state.doc.firstChild!.firstChild!.childCount).toBe(3);
    checkSaved(e);
    expect(e.commands.deleteTable()).toBe(true);
    expect(source(e.getJSON()).trim()).toBe("");
  } finally {
    e.destroy();
  }
});

it("não achata células mescladas na gravação", () => {
  const e = table();
  try {
    const doc: JSONContent = e.getJSON();
    doc.content![0].content![0].content![0].attrs = { colspan: 2, rowspan: 1 };
    expect(() => source(doc)).toThrow();
  } finally {
    e.destroy();
  }
});

it.each([
  "Introdução\n\nDepois",
  "Produtos\n\n- Arroz\n- Café",
  "## Projeto\n\n- [x] Planejar\n- [ ] Revisar",
])(
  "insere uma tabela entre blocos sem alterar o texto ao redor em %j",
  (body) => {
    const e = new Editor({
      element: null,
      extensions: editorExtensions,
      content: visual(body),
    });
    try {
      const before = e.getJSON().content!;
      e.commands.setTextSelection(e.state.doc.firstChild!.nodeSize - 1);
      e.commands.insertTable({ rows: 2, cols: 3, withHeaderRow: true });
      e.view.dispatch(e.state.tr.insertText("Status "));
      const after = e.getJSON().content!;
      expect(after[1].type).toBe("table");
      expect([after[0], after[2]]).toEqual(before);
      checkSaved(e);
    } finally {
      e.destroy();
    }
  },
);

it.each(["um\r\ndois", "um\n\ndois", "a\tb", "um|dois"])(
  "colagem %j",
  (value) => {
    const e = table();
    try {
      insertPlainText(e.view, value);
      checkSaved(e);
    } finally {
      e.destroy();
    }
  },
);

it("alterna negrito e itálico na mesma célula", () => {
  const e = table();
  try {
    e.commands.toggleBold();
    e.view.dispatch(e.state.tr.insertText("A"));
    e.commands.toggleItalic();
    e.view.dispatch(e.state.tr.insertText("B"));
    e.commands.toggleItalic();
    e.view.dispatch(e.state.tr.insertText("C"));
    checkSaved(e);
  } finally {
    e.destroy();
  }
});
