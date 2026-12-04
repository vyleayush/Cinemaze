'use client';
import { useEffect, useRef } from 'react';
import { motion, useReducedMotion, type PanInfo } from 'motion/react';
import { X } from 'lucide-react';
import { EASINGS, SPRINGS } from '@/lib/motion';

export default function Dialog({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const reduce = useReducedMotion();

  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement;
    dialog?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog?.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 95 || info.velocity.y > 420) {
      close.current();
    }
  };

  return (
    <dialog
      ref={ref}
      className={`dialog ${wide ? 'wide' : ''}`}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close.current();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close.current();
      }}
    >
      <motion.div
        className="dialog-inner"
        initial={reduce ? false : { opacity: 0, transform: 'scale(0.97) translateY(14px)' }}
        animate={{ opacity: 1, transform: 'scale(1) translateY(0px)' }}
        transition={reduce ? { duration: 0.08 } : SPRINGS.sheet}
        drag={reduce ? false : 'y'}
        dragConstraints={{ top: 0, bottom: 220 }}
        dragElastic={{ top: 0, bottom: 0.28 }}
        onDragEnd={handleDragEnd}
      >
        <div className="sheet-grabber" aria-hidden="true" />
        <button
          className="icon-button glass dialog-close"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={21} />
        </button>
        {children}
      </motion.div>
    </dialog>
  );
}
