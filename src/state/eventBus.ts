import type { EngineEvent } from '@/domain/engine/events';

type Handler = (e: EngineEvent) => void;
const handlers = new Set<Handler>();

/** Engine events fan out to the UI (toasts, audio) and the 3D scene (VFX). */
export const eventBus = {
  emit(events: EngineEvent[]) {
    for (const e of events) for (const h of handlers) h(e);
  },
  on(h: Handler): () => void {
    handlers.add(h);
    return () => handlers.delete(h);
  },
};
