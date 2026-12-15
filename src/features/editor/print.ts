import { Editor } from "@tiptap/core";
import { DOMSerializer } from "@tiptap/pm/model";
import { editorExtensions } from "./extensions";
import { visual } from "./markdown";
import styles from "./editor.module.css";

// Use the same restricted document schema as the editor, never raw note HTML.
export function printable(title: string, markdown: string) {
  const page = document.createElement("article");
  page.className = styles.print;
  const heading = document.createElement("h1");
  heading.textContent = title;
  page.append(heading);
  try {
    const editor = new Editor({
      element: null,
      extensions: editorExtensions,
      content: visual(markdown),
    });
    try {
      page.append(
        DOMSerializer.fromSchema(editor.schema).serializeFragment(
          editor.state.doc.content,
        ),
      );
      page.querySelectorAll("img").forEach((img) => (img.loading = "eager"));
    } finally {
      editor.destroy();
    }
  } catch {
    const pre = document.createElement("pre");
    pre.textContent = markdown;
    page.append(pre);
  }
  return page;
}
export async function printNote(title: string, markdown: string) {
  document.querySelector("body > ." + styles.print)?.remove();
  const page = printable(title, markdown);
  document.body.append(page);
  const cleanup = () => page.remove();
  window.addEventListener("afterprint", cleanup, { once: true });
  try {
    await Promise.all(
      Array.from(page.querySelectorAll("img"), (image) => image.decode()),
    );
    window.print();
  } catch (error) {
    cleanup();
    throw error;
  }
}
