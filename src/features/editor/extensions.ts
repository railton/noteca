import { convertFileSrc } from "@tauri-apps/api/core";
import { Extension, Node, mergeAttributes } from "@tiptap/core";
import { Plugin, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit, TableCell, TableHeader } from "@tiptap/extension-table";
import { allowed, allowedImage, localImage } from "./markdown";

// GFM cells contain inline content. Keep Enter inside the current cell.
const cellKeys = Extension.create({
  name: "cellKeys",
  priority: 1100,
  addKeyboardShortcuts() {
    const lineBreak = () =>
      this.editor.isActive("table") && this.editor.commands.setHardBreak();
    return {
      Enter: lineBreak,
      "Shift-Enter": lineBreak,
      Tab: () => {
        if (!this.editor.isActive("codeBlock")) return false;
        const { state, view } = this.editor;
        const { from, to, $from, $to } = state.selection;
        if (!$from.sameParent($to)) return false;
        const text = state.doc.textBetween(from, to);
        view.dispatch(
          state.tr.insertText("  " + text.replace(/\n/g, "\n  "), from, to),
        );
        return true;
      },
      "Mod-Enter": () =>
        this.editor.isActive("codeBlock") && this.editor.commands.exitCode(),
    };
  },
});

// Keep the match visible while the search input has keyboard focus.
const selectionMarker = Extension.create({
  name: "selectionMarker",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations({ doc, selection }) {
            if (!(selection instanceof TextSelection) || selection.empty)
              return null;
            return DecorationSet.create(doc, [
              Decoration.inline(selection.from, selection.to, {
                "data-note-selection": "true",
              }),
            ]);
          },
        },
      }),
    ];
  },
});

const pastedImage = Node.create({
  name: "image",
  inline: true,
  group: "inline",
  atom: true,
  selectable: true,
  draggable: false,
  addAttributes() {
    return {
      src: { default: null },
      alt: { default: "" },
      width: { default: null, parseHTML: () => null },
    };
  },
  parseHTML() {
    return [{ tag: "img[src]" }];
  },
  renderHTML({ HTMLAttributes }) {
    const src = String(HTMLAttributes.src ?? "");
    if (!allowedImage(src)) return ["span", {}];
    return [
      "img",
      mergeAttributes(HTMLAttributes, {
        src: localImage(src) ? convertFileSrc(src.slice(7), "notecaimg") : src,
        alt: String(HTMLAttributes.alt ?? ""),
        loading: "lazy",
        decoding: "async",
      }),
    ];
  },
});

export const editorExtensions = [
  StarterKit.configure({
    underline: false,
    link: {
      openOnClick: false,
      autolink: false,
      linkOnPaste: false,
      isAllowedUri: allowed,
    },
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  TableKit.configure({
    table: { resizable: true, cellMinWidth: 96, renderWrapper: true },
    tableCell: false,
    tableHeader: false,
  }),
  TableCell.extend({ content: "paragraph" }),
  TableHeader.extend({ content: "paragraph" }),
  pastedImage,
  cellKeys,
  selectionMarker,
];
