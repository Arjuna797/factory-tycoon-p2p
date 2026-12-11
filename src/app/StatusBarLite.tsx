import { useUi } from '@/state/uiStore';

/** Status line on the main menu (load errors etc.). */
export function StatusBarLite() {
  const status = useUi((s) => s.status);
  if (!status) return null;
  return (
    <div role="status" style={{ position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 10, padding: '8px 14px', borderRadius: 10, background: 'rgba(11,18,27,0.92)', border: '1px solid var(--border)', fontSize: 13, color: status.severity === 'error' ? '#ff9a9d' : undefined }}>
      {status.text}
    </div>
  );
}
