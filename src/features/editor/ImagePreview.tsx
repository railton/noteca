import { useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/useI18n";
import styles from "./editor.module.css";

export function ImagePreview({
  image,
  close,
}: {
  image: HTMLImageElement;
  close: () => void;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(false);
  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      className={styles.viewer}
      ref={dialog}
      aria-label={t.previewImage}
      onClose={close}
    >
      <div className="row">
        <button onClick={() => setZoom(!zoom)}>
          {zoom ? t.fitImage : "100%"}
        </button>
        <button onClick={() => dialog.current?.close()}>{t.close}</button>
      </div>
      <div>
        <img data-zoom={zoom} src={image.src} alt={image.alt} />
      </div>
    </dialog>
  );
}
