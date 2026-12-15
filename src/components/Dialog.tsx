import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useWorkspace } from "../stores/workspace";
import { useI18n } from "../i18n/useI18n";
export function Dialog({
  title,
  close,
  size = "default",
  children,
}: {
  title: string;
  close: () => void;
  size?: "default" | "wide";
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { error, busy } = useWorkspace();
  const { t } = useI18n();
  useEffect(() => {
    const d = ref.current!;
    const prev = document.activeElement;
    d.showModal();
    d.querySelector("input")?.select();
    return () => {
      d.close();
      if (prev instanceof HTMLElement) prev.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      data-size={size}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="row">
        <h2 id="dialog-title">{title}</h2>
        <button disabled={busy} aria-label={t.close} onClick={close}>
          <X />
        </button>
      </div>
      <fieldset disabled={busy}>{children}</fieldset>
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
