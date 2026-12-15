import { Extension, Node, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit, TableCell, TableHeader } from "@tiptap/extension-table";
import { allowed, allowedImage } from "./markdown";

// GFM cells contain inline content. Keep Enter inside the current cell.
const cellKeys = Extension.create({
  name: "cellKeys",
  priority: 1100,
  addKeyboardShortcuts() {
    const lineBreak = () =>
      this.editor.isActive("table") && this.editor.commands.setHardBreak();
    return { Enter: lineBreak, "Shift-Enter": lineBreak };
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
        src,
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
    table: { cellMinWidth: 96, renderWrapper: true },
    tableCell: false,
    tableHeader: false,
  }),
  TableCell.extend({ content: "paragraph" }),
  TableHeader.extend({ content: "paragraph" }),
  pastedImage,
  cellKeys,
];
