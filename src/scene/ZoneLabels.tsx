import { Html } from '@react-three/drei';
import { zones } from './layout';
import { useUi } from '@/state/uiStore';
import { openTransaction } from '@/ui/actions';
import { registry } from '@/domain/transactions/registry';

export function ZoneLabels() {
  const focus = useUi((s) => s.focusZone);
  const flyTo = useUi((s) => s.flyTo);
  const setCard = useUi((s) => s.setCard);
  return (
    <>
      {zones.map((z) => (
        <Html key={z.id} position={z.label} zIndexRange={[3, 0]} center={false}>
          <div className={`zone-label ${focus === z.id ? 'active' : ''}`}>
            <button
              className="pill"
              onClick={() => {
                flyTo(z.id);
                setCard(z.tcodes[0]);
              }}
              aria-label={`Fly to ${z.name}`}
              title={z.blurb}
            >
              {z.hotkey && <span className="kbd">{z.hotkey}</span>}
              {z.short}
            </button>
            {focus === z.id ? (
              <div className="glass" style={{ padding: 6, display: 'flex', flexWrap: 'wrap', gap: 4, maxWidth: 260, justifyContent: 'center', borderRadius: 10 }}>
                {z.tcodes.map((t) => (
                  <button key={t} className="btn sm" style={{ height: 24 }} onClick={() => openTransaction(t)} title={registry[t]?.name}>
                    <span className="mono">{t}</span>
                  </button>
                ))}
              </div>
            ) : (
              <span className="stem" />
            )}
          </div>
        </Html>
      ))}
    </>
  );
}
