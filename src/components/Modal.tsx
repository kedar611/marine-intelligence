import React, { useLayoutEffect, useRef } from 'react';

interface ModalProps {
  titleId: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function Modal({ titleId, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-0 w-full h-full max-w-none max-h-none bg-transparent p-4 text-slate-900 dark:text-slate-100 backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm open:grid place-items-center"
    >
      {children}
    </dialog>
  );
}
