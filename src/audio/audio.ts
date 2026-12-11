import { Howl, Howler } from 'howler';

export type Sfx = 'click' | 'success' | 'warning' | 'alarm' | 'reverse' | 'fail' | 'payment' | 'scan' | 'whoosh';

const base = import.meta.env.BASE_URL;
const sounds = new Map<string, Howl>();
let unlocked = false;
let hum: Howl | null = null;

function get(name: string, loop = false): Howl {
  let h = sounds.get(name);
  if (!h) {
    h = new Howl({ src: [`${base}audio/${name}.wav`], loop, volume: loop ? 0.18 : 0.55, preload: true });
    sounds.set(name, h);
  }
  return h;
}

/** Audio stays silent until the first user interaction (browser autoplay rules + "mute by default"). */
export const audio = {
  unlock() {
    unlocked = true;
  },
  setVolume(v: number, muted: boolean) {
    Howler.volume(v);
    Howler.mute(muted);
    if (!muted && unlocked) this.ambient(true);
    if (muted) hum?.pause();
  },
  play(name: Sfx) {
    if (!unlocked) return;
    try {
      get(name).play();
    } catch {
      /* audio is optional */
    }
  },
  ambient(on: boolean) {
    if (!unlocked) return;
    hum ??= get('hum', true);
    if (on && !hum.playing()) hum.play();
    if (!on) hum.pause();
  },
};

export const captions: Record<Sfx, string> = {
  click: '', success: '[chime: success]', warning: '[two-tone: warning]', alarm: '[alarm beeps: reorder point]', reverse: '[truck reversing beeps]',
  fail: '[low buzz: inspection failed]', payment: '[bright chime: payment sent]', scan: '[scanner sweep]', whoosh: '[whoosh: document sent]',
};
