import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/core";
import { useI18n } from "../../i18n/useI18n";
import styles from "./editor.module.css";

export function ImageSize({
  editor,
  previewImage,
}: {
  editor: Editor;
  previewImage: (image: HTMLImageElement) => void;
}) {
  const { t } = useI18n();
  const [preview, setPreview] = useState<number>();
  const current = editor.getAttributes("image").width;
  const position = editor.state.selection.from;
  useEffect(() => {
    const image = editor.view.nodeDOM(position);
    if (!(image instanceof HTMLImageElement)) return;
    let width: number | undefined;
    let startX = 0;
    const parent = image.parentElement!;
    function move(e: PointerEvent) {
      if (
        !(image instanceof HTMLImageElement) ||
        !image.hasPointerCapture(e.pointerId)
      )
        return;
      if (width === undefined && Math.abs(e.clientX - startX) < 3) return;
      const { left } = image.getBoundingClientRect();
      width = Math.max(
        10,
        Math.min(
          100,
          Math.round((100 * (e.clientX - left)) / parent.clientWidth),
        ),
      );
      image.style.width = width + "%";
      setPreview(width);
    }
    function stop(e: PointerEvent) {
      if (!(image instanceof HTMLImageElement)) return;
      image.style.removeProperty("width");
      setPreview(undefined);
      if (
        e.type === "pointerup" &&
        width &&
        editor.state.selection.from === position
      )
        editor.commands.updateAttributes("image", { width: width + "%" });
      width = undefined;
    }
    image.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      startX = e.clientX;
      image.setPointerCapture(e.pointerId);
    };
    image.onpointermove = move;
    image.onpointerup = stop;
    image.onpointercancel = stop;
    return () => {
      image.onpointerdown =
        image.onpointermove =
        image.onpointerup =
        image.onpointercancel =
          null;
      image.style.removeProperty("width");
    };
  }, [editor, position]);
  return (
    <div className={styles.resize}>
      <button
        onClick={() => {
          const img = editor.view.nodeDOM(position);
          if (img instanceof HTMLImageElement && img.naturalWidth)
            previewImage(img);
        }}
      >
        {t.previewImage}
      </button>
      <span>{t.imageWidth}</span>
      {[null, "25%", "50%", "75%", "100%"].map((width) => (
        <button
          key={width ?? "none"}
          aria-pressed={current === width}
          onClick={() =>
            editor.chain().focus().updateAttributes("image", { width }).run()
          }
        >
          {width ?? t.originalSize}
        </button>
      ))}
      <small>{preview ? preview + "%" : t.dragImage}</small>
    </div>
  );
}
