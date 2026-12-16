import { DOMParser, Fragment, Slice } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import { allowed, source } from "./markdown";

export function insertPlainText(view: EditorView, text: string) {
  const { schema, selection, storedMarks, tr } = view.state;
  const { $from } = selection;
  const cell = $from.depth > 0 && $from.node(-1).type.name;
  if (
    (cell !== "tableCell" && cell !== "tableHeader") ||
    !/[\r\n]/.test(text)
  ) {
    view.dispatch(tr.insertText(text));
    return;
  }

  // GFM cells contain one paragraph. Paste all lines as a single undo step.
  const marks = storedMarks ?? $from.marks();
  const content = text.split(/\r\n?|\n/).flatMap((line, index) => {
    const nodes = index ? [schema.nodes.hardBreak.create()] : [];
    if (line) nodes.push(schema.text(line, marks));
    return nodes;
  });
  view.dispatch(tr.replaceSelection(new Slice(Fragment.from(content), 0, 0)));
}

// Accept only a rectangular spreadsheet, never Office HTML or executable markup.
function spreadsheet(view: EditorView, text: string) {
  const rows = text
    .replace(/\r\n?/g, "\n")
    .replace(/\n$/, "")
    .split("\n")
    .map((line) => line.split("\t"));
  if (
    rows.length < 2 ||
    rows[0].length < 2 ||
    rows.length * rows[0].length > 5000 ||
    rows.some((row) => row.length !== rows[0].length)
  )
    return false;
  const { schema } = view.state;
  const n = schema.nodes;
  const table = n.table.create(
    null,
    rows.map((row, i) =>
      n.tableRow.create(
        null,
        row.map((value) =>
          (i ? n.tableCell : n.tableHeader).create(
            null,
            n.paragraph.create(null, value ? schema.text(value) : null),
          ),
        ),
      ),
    ),
  );
  return insertChecked(view, new Slice(Fragment.from(table), 0, 0));
}

function insertChecked(view: EditorView, slice: Slice) {
  const tr = view.state.tr.replaceSelection(slice);
  if (!tr.docChanged) return false;
  try {
    source(tr.doc.toJSON());
  } catch {
    return false;
  }
  view.dispatch(tr.scrollIntoView());
  return true;
}

export function insertClipboard(
  view: EditorView,
  clipboard: Pick<DataTransfer, "getData">,
) {
  const text = clipboard.getData("text/plain");
  const html = clipboard.getData("text/html");
  const { $from } = view.state.selection;
  if (
    $from.parent.type.spec.code ||
    ($from.depth > 0 && /table(Cell|Header)/.test($from.node(-1).type.name))
  )
    return false;
  if (text.includes("\t") && text.includes("\n") && spreadsheet(view, text))
    return true;
  if (html) {
    // Template content is inert. Rebuild allowed elements without styles, handlers or remote resources.
    const template = document.createElement("template");
    template.innerHTML = html;
    const root = document.createElement("div");
    function copy(node: Node, parent: HTMLElement) {
      if (node.nodeType === Node.TEXT_NODE) {
        parent.append(node.textContent ?? "");
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const element = node as HTMLElement;
      let tag = element.localName;
      if (tag === "span") {
        if (/^(bold|[7-9]00)$/.test(element.style.fontWeight)) tag = "strong";
        else if (element.style.fontStyle === "italic") tag = "em";
      }
      if (
        /^(script|style|iframe|object|svg|template|head|noscript|link|meta)$/.test(
          tag,
        )
      )
        return;

      const href = element.getAttribute("href") ?? "";
      let next = parent;
      if (
        /^(p|div|h[1-6]|blockquote|b|strong|i|em|s|del|strike|ul|ol|li|pre|code|br)$/.test(
          tag,
        ) ||
        (tag === "a" && allowed(href))
      ) {
        next = document.createElement(tag === "div" ? "p" : tag);
        if (tag === "a") next.setAttribute("href", href);
        parent.append(next);
      }
      for (const child of node.childNodes) copy(child, next);
    }
    if (!template.content.querySelector("table,img,video,audio")) {
      for (const child of template.content.childNodes) copy(child, root);
      const rich = DOMParser.fromSchema(view.state.schema).parseSlice(root);
      if (root.textContent?.trim() && insertChecked(view, rich)) return true;
    }
    if (template.content.querySelector("table") && !text) {
      const rows = Array.from(template.content.querySelectorAll("tr"), (row) =>
        Array.from(row.cells, (c) => c.textContent ?? "").join("\t"),
      ).join("\n");
      if (spreadsheet(view, rows)) return true;
      if (rows) {
        insertPlainText(view, rows);
        return true;
      }
    }
  }
  if (html && text && !/[\r\n]/.test(text)) {
    insertPlainText(view, text);
    return true;
  }
  if (text && /[\r\n]/.test(text)) {
    const { schema } = view.state;
    const blocks = text
      .split(/\r\n?|\n/)
      .map((line) =>
        schema.nodes.paragraph.create(null, line ? schema.text(line) : null),
      );
    return insertChecked(view, new Slice(Fragment.from(blocks), 1, 1));
  }
  return false;
}
