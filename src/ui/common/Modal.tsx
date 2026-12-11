import { useEffect, useRef, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Icon } from './Icon';

interface Props {
  title: ReactNode;
  tcode?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'narrow' | 'medium' | 'wide' | 'default';
  headExtra?: ReactNode;
  labelledBy?: string;
}

/** Large modal panel over a blurred scene. Esc closes; focus moves into the dialog. */
export function Modal({ title, tcode, onClose, children, footer, size = 'default', headExtra }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('input:not([readonly]), select, textarea, button.primary, button');
    first?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      prev?.focus?.({ preventScroll: true });
    };
  }, [onClose]);
  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div ref={ref} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : tcode} className={`modal glass ${size === 'default' ? '' : size}`} initial={{ y: 14, opacity: 0, scale: 0.99 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 10, opacity: 0 }} transition={{ duration: 0.28, ease: [0.33, 1, 0.68, 1] }}>
        <div className="modal-head">
          {tcode && <span className="tcode">{tcode}</span>}
          <h2>{title}</h2>
          <div className="spacer" />
          {headExtra}
          <button className="icon-btn" onClick={onClose} aria-label="Close (Esc)" title="Close (Esc)">
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </motion.div>
    </motion.div>
  );
}
