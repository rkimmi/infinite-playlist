"use client";

import { ReactNode, useEffect, useId, useRef } from "react";

type ModalProps = {
  title: string;
  onClose: () => void;
  /** Whether clicking outside the modal closes it. Defaults to true. */
  closeOnBackdropClick?: boolean;
  children: ReactNode;
};

/**
 * Open if rendered. 'Closes' when its parent stops rendering it.
 * Calls onClose by default on Esc, and on backdrop click unless closeOnBackdropClick is false
 */
export default function Modal({
  title,
  onClose,
  closeOnBackdropClick = true,
  children,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (closeOnBackdropClick && event.target === event.currentTarget) onClose();
      }}
      style={{
        width: "min(440px, calc(100% - 2rem))",
        padding: "1.5rem",
        border: "1px solid #ddd",
        borderRadius: 12,
        fontFamily: "system-ui",
      }}
    >
      <h2 id={titleId} style={{ marginTop: 0, fontSize: 18 }}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
