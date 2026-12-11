import { AnimatePresence, motion } from 'framer-motion';
import { useUi } from '@/state/uiStore';
import { openTransaction } from './actions';
import { Icon } from './common/Icon';

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismissToast);
  return (
    <div className="toasts" aria-live="assertive">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} className={`toast glass ${t.severity}`} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} role="alert">
            <span className="bar" />
            <div>
              <b>
                {t.severity === 'critical' ? '✖ ' : t.severity === 'warning' ? '⚠ ' : t.severity === 'success' ? '✔ ' : 'ℹ '}
                {t.title}
              </b>
              <p>{t.body}</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
              <button className="icon-btn" style={{ width: 24, height: 24 }} onClick={() => dismiss(t.id)} aria-label="Dismiss">
                <Icon name="x" size={14} />
              </button>
              {t.tcode && (
                <button className="btn sm primary" onClick={() => { openTransaction(t.tcode!); dismiss(t.id); }}>
                  {t.tcode === 'MD04' ? 'Check MD04' : `Open ${t.tcode}`}
                </button>
              )}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
