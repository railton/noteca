import type { Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";
import { EditorView } from "@codemirror/view";

export type Target = Editor | EditorView;
type Match = { from: number; to: number };

export function findMatches(target: Target, query: string): Match[] {
  if (!query) return [];
  const pattern = new RegExp(
    query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    "giu",
  );
  const matches: Match[] = [];
  function scan(text: string, offset: number) {
    for (const match of text.matchAll(pattern)) {
      const from = offset + match.index;
      matches.push({ from, to: from + match[0].length });
    }
  }
  if (target instanceof EditorView) scan(target.state.doc.toString(), 0);
  else {
    // Adjacent text nodes may differ in formatting. Never match across cells or atoms.
    let text = "",
      offset = 0;
    target.state.doc.descendants((node, pos) => {
      if (!node.isText) return;
      if (pos !== offset + text.length) {
        if (text) scan(text, offset);
        offset = pos;
        text = "";
      }
      text += node.text;
    });
    if (text) scan(text, offset);
  }
  return matches;
}

export function selectMatch(target: Target, { from, to }: Match) {
  if (target instanceof EditorView) {
    target.dispatch({
      selection: { anchor: from, head: to },
      scrollIntoView: true,
    });
  } else {
    target.view.dispatch(
      target.state.tr
        .setSelection(TextSelection.create(target.state.doc, from, to))
        .scrollIntoView(),
    );
  }
}

export function replaceMatches(
  target: Target,
  matches: Match[],
  value: string,
) {
  if (!matches.length) return;
  if (target instanceof EditorView) {
    target.dispatch({
      changes: matches.map(({ from, to }) => ({ from, to, insert: value })),
      userEvent: "input.replace",
    });
  } else {
    const tr = closeHistory(target.state.tr);
    for (const { from, to } of [...matches].reverse()) {
      if (value)
        tr.replaceWith(
          from,
          to,
          target.schema.text(value, target.state.doc.nodeAt(from)?.marks),
        );
      else tr.delete(from, to);
    }
    target.view.dispatch(tr.scrollIntoView());
  }
}
