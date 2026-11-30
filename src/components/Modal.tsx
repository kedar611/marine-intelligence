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
    const viewport = window.visualViewport;
    const syncViewport = () => {
      if (!viewport || viewport.scale !== 1) return;
      dialog.style.setProperty('--dialog-height', `${viewport.height}px`);
      dialog.style.setProperty('--dialog-top', `${viewport.offsetTop}px`);
    };
    syncViewport();
    viewport?.addEventListener('resize', syncViewport);
    viewport?.addEventListener('scroll', syncViewport);
    return () => {
      viewport?.removeEventListener('resize', syncViewport);
      viewport?.removeEventListener('scroll', syncViewport);
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="app-dialog m-0 w-full max-w-none max-h-none bg-transparent text-slate-900 dark:text-slate-100 backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm open:grid place-items-center"
    >
      {children}
    </dialog>
  );
}
