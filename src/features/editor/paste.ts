import { Fragment, Slice } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";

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
