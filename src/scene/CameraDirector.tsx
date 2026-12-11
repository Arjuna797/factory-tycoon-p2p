import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import gsap from 'gsap';
import { useUi } from '@/state/uiStore';
import { useSettings } from '@/state/settingsStore';
import { zoneById, overviewCamera, type V3 } from './layout';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';

// Camera moves must finish in real time even when frames are slow (low-end GPUs, software rendering).
gsap.ticker.lagSmoothing(0);

type Shot = { pos: V3; target: V3; dur: number };

const intro: Shot[] = [
  { pos: [-78, 24, 50], target: [-36, 2, 20], dur: 0 },
  { pos: [-44, 7.5, 37], target: [-8, 0.8, 22], dur: 3.2 },
  { pos: [-34, 4.5, 8.5], target: [0, 1.4, 2], dur: 3 },
  { pos: [12, 4.2, 7.8], target: [36, 1.6, 1], dur: 3.2 },
  { pos: [30, 21, 40], target: [51, 5.5, 21], dur: 2.6 },
];

export function CameraDirector() {
  const controls = useRef<OrbitImpl>(null);
  const { camera } = useThree();
  const screen = useUi((s) => s.screen);
  const focusNonce = useUi((s) => s.focusNonce);
  const focusZone = useUi((s) => s.focusZone);
  const cinematic = useUi((s) => s.cinematic);
  const reduced = useSettings((s) => s.reducedMotion);
  const flying = useRef<gsap.core.Tween | gsap.core.Timeline | null>(null);
  const orbitT = useRef(0);
  useEffect(() => {
    controls.current?.target.set(...overviewCamera.target);
  }, []);

  const fly = (pos: V3, target: V3, dur = 1.5, onDone?: () => void) => {
    const c = controls.current;
    if (!c) return;
    flying.current?.kill();
    if (reduced || dur === 0) {
      camera.position.set(...pos);
      c.target.set(...target);
      c.update();
      onDone?.();
      return;
    }
    const p = { x: camera.position.x, y: camera.position.y, z: camera.position.z, tx: c.target.x, ty: c.target.y, tz: c.target.z };
    c.enabled = false;
    flying.current = gsap.to(p, {
      x: pos[0], y: pos[1], z: pos[2], tx: target[0], ty: target[1], tz: target[2], duration: dur, ease: 'power3.inOut',
      onUpdate: () => {
        camera.position.set(p.x, p.y, p.z);
        c.target.set(p.tx, p.ty, p.tz);
        c.update();
      },
      onComplete: () => {
        c.enabled = true;
        flying.current = null;
        onDone?.();
      },
    });
  };

  useEffect(() => {
    if (screen === 'game' && !cinematic) fly(overviewCamera.pos, overviewCamera.target, 1.8);
  }, [screen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!focusZone || screen !== 'game' || cinematic) return;
    const z = zoneById[focusZone];
    fly(z.camera.pos, z.camera.target, 1.5);
  }, [focusNonce]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const done = () => {
      const ui = useUi.getState();
      if (ui.cinematic === 'intro') {
        ui.setCinematic(null);
        const s = useSettings.getState();
        if (s.experience === 'new' && !s.tutorialDone) ui.setTutorial(0);
        else if (s.experience === 'expert' && !s.tutorialDone) ui.setTutorial(0);
      } else if (ui.cinematic === 'cycle') ui.setCinematic(null);
    };
    if (cinematic === 'intro') {
      if (reduced) {
        fly(intro[intro.length - 1].pos, intro[intro.length - 1].target, 0, () => setTimeout(done, 1500));
        return;
      }
      flying.current?.kill();
      c.enabled = false;
      camera.position.set(...intro[0].pos);
      c.target.set(...intro[0].target);
      const p = { x: intro[0].pos[0], y: intro[0].pos[1], z: intro[0].pos[2], tx: intro[0].target[0], ty: intro[0].target[1], tz: intro[0].target[2] };
      const tl = gsap.timeline({
        onUpdate: () => {
          camera.position.set(p.x, p.y, p.z);
          c.target.set(p.tx, p.ty, p.tz);
          c.update();
        },
        onComplete: () => {
          c.enabled = true;
          done();
        },
      });
      intro.slice(1).forEach((s) => tl.to(p, { x: s.pos[0], y: s.pos[1], z: s.pos[2], tx: s.target[0], ty: s.target[1], tz: s.target[2], duration: s.dur, ease: 'power2.inOut' }));
      flying.current = tl;
      return () => {
        tl.kill();
        c.enabled = true;
      };
    }
    if (cinematic === 'cycle') {
      fly([96, 80, 118], [0, 0, -6], 1.8, () => setTimeout(done, 5200));
    }
    if (!cinematic && flying.current && !flying.current.isActive()) c.enabled = true;
  }, [cinematic]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    if (screen !== 'game') {
      c.enabled = false;
      orbitT.current += dt * (reduced ? 0.01 : 0.035);
      const a = orbitT.current;
      camera.position.set(Math.cos(a) * 118 + 6, 46 + Math.sin(a * 0.7) * 8, Math.sin(a) * 96);
      c.target.set(4, 2, -2);
      c.update();
    } else if (!flying.current && !cinematic && !c.enabled) {
      c.enabled = true;
    }
  });

  return <OrbitControls ref={controls as never} makeDefault enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI * 0.47} minDistance={5} maxDistance={260} />;
}
