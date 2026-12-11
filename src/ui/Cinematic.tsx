import { AnimatePresence, motion } from 'framer-motion';
import { useUi } from '@/state/uiStore';
import { useSettings } from '@/state/settingsStore';

export function CinematicOverlay() {
  const cine = useUi((s) => s.cinematic);
  const setCine = useUi((s) => s.setCinematic);
  const setTutorial = useUi((s) => s.setTutorial);
  const s = useSettings();
  const skip = () => {
    setCine(null);
    if (cine === 'intro' && s.experience === 'new' && !s.tutorialDone) setTutorial(0);
  };
  return (
    <>
      <div className={`letterbox top ${cine ? 'on' : ''}`} />
      <div className={`letterbox bottom ${cine ? 'on' : ''}`} />
      <AnimatePresence>
        {cine && (
          <motion.div className="cine-title" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: cine === 'intro' ? 1.4 : 0.6, duration: 1 }}>
            {cine === 'intro' ? (
              <>
                <h1>Factory Tycoon: <span style={{ color: '#2dd4bf' }}>P2P Edition</span></h1>
                <p>Plant 1000 · Pune EV Plant</p>
              </>
            ) : (
              <>
                <h1>Cycle complete</h1>
                <p>PR → RFQ → PO → GR → QI → Invoice → Payment</p>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {cine && (
        <button className="btn skip-btn" onClick={skip} style={{ zIndex: 47 }}>
          Skip ›
        </button>
      )}
    </>
  );
}
