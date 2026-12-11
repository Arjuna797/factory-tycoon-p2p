import { useState } from 'react';
import { motion } from 'framer-motion';
import { useUi } from '@/state/uiStore';
import { formatGameDateTime } from '@/domain/engine/simClock';
import { openTransaction } from './actions';
import { useG, useDispatch } from './hooks';
import { Icon } from './common/Icon';

export function AlertsPopover() {
  const alerts = useG((g) => g.alerts);
  const dispatch = useDispatch();
  const close = () => useUi.getState().setAlerts(false);
  return (
    <motion.div className="popover glass" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} role="dialog" aria-label="Alerts">
      <div className="popover-head">
        <Icon name="bell" /> Alerts
        <div className="spacer" style={{ flex: 1 }} />
        <button className="btn sm ghost" onClick={() => dispatch({ type: 'MARK_READ', kind: 'alert' })}>Mark all read</button>
        <button className="icon-btn" onClick={close} aria-label="Close"><Icon name="x" size={14} /></button>
      </div>
      <div className="scroll">
        {alerts.length === 0 && <div className="empty">No alerts yet.</div>}
        {alerts.map((a) => (
          <div key={a.id} className={`msg-item ${a.read ? '' : 'unread'}`} onClick={() => { dispatch({ type: 'MARK_READ', kind: 'alert', id: a.id }); if (a.tcode) { openTransaction(a.tcode); close(); } }}>
            <span className="dot" />
            <div>
              <b>{a.severity === 'critical' ? '✖ ' : a.severity === 'warning' ? '⚠ ' : a.severity === 'success' ? '✔ ' : ''}{a.title}</b>
              <p>{a.body}</p>
              <span className="meta">{formatGameDateTime(a.at)}{a.tcode ? ` · ${a.tcode}` : ''}</span>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

export function InboxPopover() {
  const now = useG((g) => g.now);
  const inbox = useG((g) => g.inbox);
  const dispatch = useDispatch();
  const [openId, setOpenId] = useState<string | null>(null);
  const visible = inbox.filter((m) => m.at <= now);
  const close = () => useUi.getState().setInbox(false);
  const action = (kind: string, ref?: string): { label: string; tcode: string; params: Record<string, string> } | null => {
    if (kind === 'quotation') return { label: 'Enter in ME47', tcode: 'ME47', params: { rfq: ref ?? '' } };
    if (kind === 'invoice') return { label: 'Post in MIRO', tcode: 'MIRO', params: { po: ref ?? '' } };
    if (kind === 'dc-invoice') return { label: 'Post delivery costs (MIRO)', tcode: 'MIRO', params: { po: ref ?? '', layout: 'dc' } };
    return null;
  };
  return (
    <motion.div className="popover glass" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} role="dialog" aria-label="Inbox">
      <div className="popover-head">
        <Icon name="mail" /> Inbox
        <div style={{ flex: 1 }} />
        <button className="btn sm ghost" onClick={() => dispatch({ type: 'MARK_READ', kind: 'inbox' })}>Mark all read</button>
        <button className="icon-btn" onClick={close} aria-label="Close"><Icon name="x" size={14} /></button>
      </div>
      <div className="scroll">
        {visible.length === 0 && <div className="empty">No messages.</div>}
        {visible.map((m) => {
          const a = action(m.kind, m.ref);
          return (
            <div key={m.id} className={`msg-item ${m.read ? '' : 'unread'}`} onClick={() => { setOpenId(openId === m.id ? null : m.id); dispatch({ type: 'MARK_READ', kind: 'inbox', id: m.id }); }}>
              <span className="dot" />
              <div>
                <span className="meta">{m.from} · {formatGameDateTime(m.at)}</span>
                <div><b>{m.subject}</b></div>
                {openId === m.id && (
                  <>
                    <p>{m.body}</p>
                    {a && (
                      <button className="btn sm primary" style={{ marginTop: 8 }} onClick={(e) => { e.stopPropagation(); openTransaction(a.tcode, a.params); close(); }}>
                        {a.label}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
