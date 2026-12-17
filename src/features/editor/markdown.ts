import type { JSONContent } from "@tiptap/core";
import type { Root, Nodes } from "mdast";
import { toString } from "mdast-util-to-string";
import { unified } from "unified";
import parse from "remark-parse";
import stringify from "remark-stringify";
import gfm from "remark-gfm";

const processor = unified()
  .use(parse)
  .use(gfm)
  .use(stringify, {
    bullet: "-",
    emphasis: "*",
    rule: "-",
    handlers: {
      text(node, parent, state, info) {
        const escaped = state.safe(node.value, info);
        // GFM interprets spaces at cell boundaries as table padding.
        if (parent?.type !== "tableCell") return escaped;
        const encode = (run: string) =>
          run.replace(/ /g, "&#32;").replace(/\t/g, "&#9;");
        let result = escaped;
        if (parent.children[0] === node)
          result = result.replace(/^[ \t]+/, encode);
        if (parent.children.at(-1) === node)
          result = result.replace(/[ \t]+$/, encode);
        return result;
      },
    },
  });
// GFM's second pass can turn escaped plain text into a link without a
// source position. Keep those strings literal. Parsed Markdown links have a position.
function normalize(node: Nodes) {
  if (node.type === "list" || node.type === "listItem") node.spread = false;
  if (!("children" in node)) return;
  const children: Nodes[] = node.children;
  for (let i = 0; i < children.length; i++) {
    let child = children[i];
    if (
      child.type === "link" &&
      !child.position &&
      child.children.length === 1 &&
      child.children[0].type === "text"
    ) {
      child = children[i] = child.children[0];
    }
    const prev = children[i - 1];
    if (prev?.type === "text" && child.type === "text") {
      prev.value += child.value;
      children.splice(i--, 1);
    } else normalize(child);
  }
}
function tree(text: string) {
  const doc = processor.parse(text);
  normalize(doc);
  return doc;
}
export const plain = (text: string) =>
  tree(text)
    .children.filter((n) => n.type !== "html" || !columnMarker.test(n.value))
    .map((n) => toString(n))
    .join(" ");
export const allowed = (url: string) =>
  /^(https?:\/\/|mailto:)[^\s<>]+$/i.test(url);
export const localImage = (url: string) =>
  /^images\/(?:[a-f0-9]{64}|img-(?:[a-f0-9]{8}){1,8})\.(png|jpg|webp|gif)$/.test(
    url,
  );
export const allowedImage = (url: string) =>
  localImage(url) ||
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/]+=*$/i.test(url);
export function imported(name: string, text: string) {
  const first = tree(text).children[0];
  if (
    first?.type === "heading" &&
    first.depth === 1 &&
    first.children.length === 1 &&
    first.children[0].type === "text" &&
    first.position?.start.offset === 0
  ) {
    return {
      title: first.children[0].value,
      body: text.slice(first.position.end.offset).replace(/^(\r?\n){1,2}/, ""),
    };
  }
  return { title: name, body: text };
}
export function exported(title: string, text: string) {
  const first = tree(text).children[0];
  if (
    first?.type === "heading" &&
    first.depth === 1 &&
    toString(first) === title
  )
    return text;
  return (
    processor
      .stringify({
        type: "root",
        children: [
          {
            type: "heading",
            depth: 1,
            children: [{ type: "text", value: title }],
          },
        ],
      })
      .trimEnd() +
    "\n\n" +
    text
  );
}
const unsupported = (): never => {
  throw new Error(
    "Este conteúdo precisa do modo Markdown para ser preservado.",
  );
};
type Marks = NonNullable<JSONContent["marks"]>;
const columnMarker = /^<!-- noteca-columns:([0-9]+(?:,[0-9]+)*) -->$/;
function convert(n: Nodes, marks: Marks = []): JSONContent[] {
  const children = (m = marks) => {
    if (!("children" in n)) return [];
    let widths: number[] | undefined;
    return n.children.flatMap((child, index) => {
      if (child.type === "html" && n.children[index + 1]?.type === "table") {
        const match = columnMarker.exec(child.value);
        if (!match) return unsupported();
        widths = match[1].split(",").map(Number);
        return [];
      }
      const result = convert(child, m);
      if (widths) {
        const columns = widths;
        const rows = result[0].content;
        if (
          !rows ||
          rows[0]?.content?.length !== columns.length ||
          columns.some((w) => w !== 0 && (w < 96 || w > 100000))
        )
          return unsupported();
        for (const row of rows)
          row.content?.forEach((cell, i) => {
            if (columns[i]) cell.attrs = { colwidth: [columns[i]] };
          });
        widths = undefined;
      }
      return result;
    });
  };
  const block = (
    type: string,
    attrs?: JSONContent["attrs"],
    content = children(),
  ) => [{ type, attrs, content }];
  switch (n.type) {
    case "root":
      return block(
        "doc",
        undefined,
        n.children.length ? children() : [{ type: "paragraph" }],
      );
    case "text":
      return [{ type: "text", text: n.value, marks }];
    case "paragraph":
      return block("paragraph");
    case "heading":
      return block("heading", { level: n.depth });
    case "strong":
    case "emphasis":
    case "delete":
      return children([
        ...marks,
        {
          type:
            n.type === "strong"
              ? "bold"
              : n.type === "emphasis"
                ? "italic"
                : "strike",
        },
      ]);
    case "link":
      if (!allowed(n.url) || n.title) return unsupported();
      return children([...marks, { type: "link", attrs: { href: n.url } }]);
    case "image":
      if (marks.length || !allowedImage(n.url)) return unsupported();
      if (n.title && !/^noteca-width=([1-9][0-9]|100)%$/.test(n.title))
        return unsupported();
      return [
        {
          type: "image",
          attrs: {
            src: n.url,
            alt: n.alt ?? "",
            width: n.title?.split("=")[1] ?? null,
          },
        },
      ];
    case "inlineCode":
      if (marks.length) return unsupported();
      return [{ type: "text", text: n.value, marks: [{ type: "code" }] }];
    case "code":
      if (n.meta) return unsupported();
      return block(
        "codeBlock",
        { language: n.lang ?? null },
        n.value ? [{ type: "text", text: n.value }] : [],
      );
    case "break":
      return [{ type: "hardBreak" }];
    case "thematicBreak":
      return [{ type: "horizontalRule" }];
    case "blockquote":
      return block("blockquote");
    case "list": {
      const task = n.children.some((i) => i.checked != null);
      if (task && (n.ordered || n.children.some((i) => i.checked == null)))
        return unsupported();
      return block(
        task ? "taskList" : n.ordered ? "orderedList" : "bulletList",
        n.ordered ? { start: n.start ?? 1 } : undefined,
      );
    }
    case "listItem":
      if (!n.children.length && n.checked == null)
        return block("listItem", undefined, [{ type: "paragraph" }]);
      if (n.children[0]?.type !== "paragraph") return unsupported();
      return n.checked == null
        ? block("listItem")
        : block("taskItem", { checked: n.checked });
    case "table": {
      if (
        n.align?.some(Boolean) ||
        n.children.some(
          (r) => r.children.length !== n.children[0].children.length,
        )
      )
        return unsupported();
      return block(
        "table",
        undefined,
        n.children.map((row, i) => ({
          type: "tableRow",
          content: row.children.map((cell) => ({
            type: i ? "tableCell" : "tableHeader",
            content: [
              {
                type: "paragraph",
                content: cell.children
                  .flatMap((c) => convert(c))
                  .flatMap(splitCellLines),
              },
            ],
          })),
        })),
      );
    }
    default:
      return unsupported();
  }
}
function splitCellLines(node: JSONContent): JSONContent[] {
  if (node.type !== "text" || !node.text?.includes("\n")) return [node];
  const parts: JSONContent[] = [];
  for (const [index, text] of node.text.split("\n").entries()) {
    if (index) parts.push({ type: "hardBreak" });
    if (text) parts.push({ ...node, text });
  }
  return parts;
}
// Representação intermediária validada pela comparação com o parser GFM.
interface Branch {
  type: string;
  children?: Branch[];
  [key: string]: unknown;
}
function back(n: JSONContent): Branch {
  const children = (n.content ?? []).flatMap((child): Branch[] => {
    const node = back(child);
    if (child.type === "table") {
      const widths = child.content?.[0]?.content?.map(
        (c) => c.attrs?.colwidth?.[0] ?? 0,
      );
      if (widths?.some(Boolean)) {
        if (
          widths.some(
            (w) => !Number.isInteger(w) || (w !== 0 && (w < 96 || w > 100000)),
          )
        )
          return unsupported();
        return [
          {
            type: "html",
            value: "<!-- noteca-columns:" + widths.join(",") + " -->",
          },
          node,
        ];
      }
    }
    return [node];
  });
  // Empty visual paragraphs at block boundaries have no Markdown equivalent.
  if (n.type === "doc")
    return {
      type: "root",
      children: children.filter(
        (c) => c.type !== "paragraph" || c.children?.length,
      ),
    };

  const simple: Record<string, string> = {
    doc: "root",
    paragraph: "paragraph",
    blockquote: "blockquote",
    horizontalRule: "thematicBreak",
    hardBreak: "break",
    table: "table",
    tableRow: "tableRow",
  };
  if (n.type && simple[n.type]) return { type: simple[n.type], children };
  switch (n.type) {
    case "heading":
      return { type: "heading", depth: n.attrs?.level, children };
    case "text": {
      let result: Branch = { type: "text", value: n.text };
      for (const m of [...(n.marks ?? [])].reverse()) {
        if (m.type === "code") result = { type: "inlineCode", value: n.text };
        else if (m.type === "link" && allowed(m.attrs?.href))
          result = { type: "link", url: m.attrs?.href, children: [result] };
        else if (["bold", "italic", "strike"].includes(m.type))
          result = {
            type:
              m.type === "bold"
                ? "strong"
                : m.type === "italic"
                  ? "emphasis"
                  : "delete",
            children: [result],
          };
        else return unsupported();
      }
      return result;
    }
    case "codeBlock":
      return {
        type: "code",
        value: n.content?.[0]?.text ?? "",
        lang: n.attrs?.language,
      };
    case "image": {
      const src = String(n.attrs?.src ?? "");
      if (!allowedImage(src)) return unsupported();
      return {
        type: "image",
        url: src,
        alt: String(n.attrs?.alt ?? ""),
        title: n.attrs?.width ? "noteca-width=" + n.attrs.width : null,
      };
    }
    case "bulletList":
    case "orderedList":
    case "taskList":
      return {
        type: "list",
        ordered: n.type === "orderedList",
        spread: false,
        start: n.attrs?.start,
        children,
      };
    case "listItem":
    case "taskItem":
      return {
        type: "listItem",
        spread: false,
        checked: n.attrs?.checked,
        children,
      };
    case "tableCell":
    case "tableHeader":
      if (children.length !== 1 || children[0].type !== "paragraph")
        return unsupported();
      if ((n.attrs?.rowspan ?? 1) !== 1 || (n.attrs?.colspan ?? 1) !== 1)
        return unsupported();
      // Remark escapes a literal newline in a GFM cell as a numeric entity.
      return {
        type: "tableCell",
        children: children[0].children?.map((child) =>
          child.type === "break" ? { type: "text", value: "\n" } : child,
        ),
      };
    default:
      return unsupported();
  }
}
const canonical = (root: Root) => processor.stringify(root);
export function visual(text: string) {
  if (/^---[ \t]*\r?\n[\s\S]*?\n---[ \t]*(?:\r?\n|$)/.test(text))
    return unsupported();
  const original = tree(text);
  const doc = convert(original)[0];
  if (text.trim() && canonical(original) !== canonical(back(doc) as Root))
    return unsupported();
  return doc;
}
export function source(doc: JSONContent) {
  const root = back(doc) as Root;
  const result = canonical(root);
  // Reparse before accepting visual changes, including marks or table syntax.
  if (canonical(tree(result)).trimEnd() !== result.trimEnd())
    return unsupported();
  return result;
}

// Only change parsed inline image destinations. Code examples and other text stay verbatim.
export async function extractImages(
  text: string,
  save: (url: string) => Promise<string>,
) {
  const edits: { start: number; url: string }[] = [];
  function visit(n: Nodes) {
    if (
      n.type === "image" &&
      n.url.startsWith("data:image/") &&
      allowedImage(n.url) &&
      n.position
    ) {
      const { start, end } = n.position;
      const raw = text.slice(start.offset!, end.offset!);
      const pos = raw.lastIndexOf(n.url);
      if (pos >= 0) edits.push({ start: start.offset! + pos, url: n.url });
    }
    if ("children" in n) n.children.forEach(visit);
  }
  if (!text.includes("data:image/")) return text;
  visit(tree(text));
  let result = text;
  for (const { start, url } of edits.reverse()) {
    const name = await save(url);
    result = result.slice(0, start) + name + result.slice(start + url.length);
  }
  return result;
}
