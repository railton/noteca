import { useEffect, type DragEvent } from "react";
import { storeImage, droppedImage } from "../../repositories/local";
import { queueImage, useWorkspace } from "../../stores/workspace";
import { optimizeNativeImage, imageAlt, readImageDataUrl } from "./image";

const formats: Record<string, string> = {
  png: "png",
  jpg: "jpeg",
  jpeg: "jpeg",
  webp: "webp",
  gif: "gif",
};

type NativeDrop = { tokens: string[]; x: number; y: number };
export function useImageDrop(
  noteId: string,
  at: (x: number, y: number) => (src: string, alt: string) => void,
) {
  useEffect(() => {
    function drop(event: Event) {
      const { tokens, x, y } = (event as CustomEvent<NativeDrop>).detail;
      if (!document.elementFromPoint(x, y)?.closest("[data-image-drop]"))
        return;
      const insert = at(x, y);
      for (const token of tokens)
        queueImage(async () => {
          const { url, name } = await droppedImage(token);
          const src = await storeImage(await optimizeNativeImage(url));
          if (useWorkspace.getState().current?.id === noteId)
            insert(src, imageAlt({ name }));
        });
    }
    window.addEventListener("noteca-images", drop);
    return () => window.removeEventListener("noteca-images", drop);
  }, [noteId, at]);
  return {
    "data-image-drop": "",
    onDragOverCapture(e: DragEvent) {
      if (!Array.from(e.dataTransfer.types).includes("Files")) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = "copy";
    },
    onDropCapture(e: DragEvent) {
      const files = Array.from(e.dataTransfer.files);
      if (!files.length) return;
      e.preventDefault();
      e.stopPropagation();
      const insert = at(e.clientX, e.clientY);
      for (const file of files) {
        queueImage(async () => {
          const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
          const format = formats[ext];
          const blob =
            (!file.type || file.type === "application/octet-stream") && format
              ? file.slice(0, file.size, "image/" + format)
              : file;
          const src = await storeImage(await readImageDataUrl(blob));
          if (useWorkspace.getState().current?.id === noteId)
            insert(src, imageAlt(file));
        });
      }
    },
  };
}
