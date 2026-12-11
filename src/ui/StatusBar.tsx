import { useUi } from '@/state/uiStore';
import { credits } from '@/config/credits';
import { useG } from './hooks';

const icon = { success: '✔', warning: '⚠', error: '✖', info: 'ℹ' } as const;

export function StatusBar() {
  const status = useUi((s) => s.status);
  const rate = useG((g) => g.usdInr);
  const difficulty = useG((g) => g.difficulty);
  return (
    <footer className="statusbar" role="status" aria-live="polite">
      {status ? (
        <span className={`msg ${status.severity}`}>
          <b aria-hidden>{icon[status.severity]}</b>
          <span className="sr-only">{status.severity}:</span>
          {status.text}
        </span>
      ) : (
        <span className="msg faint">Ready — type a T-code in the command field or click a zone in the plant.</span>
      )}
      <span className="right">
        <span>USD/INR {rate.toFixed(2)}</span>
        <span>{difficulty.toUpperCase()}</span>
        <span>Developed by {credits.developer}</span>
      </span>
    </footer>
  );
}
