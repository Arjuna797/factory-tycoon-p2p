import { useEffect } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { useSettings, type Quality } from '@/state/settingsStore';
import { useUi } from '@/state/uiStore';
import { Factory } from './Factory';
import { Offices } from './zones/Offices';
import { Store } from './zones/Store';
import { Production } from './zones/Production';
import { Dock } from './zones/Dock';
import { DocumentBeams, DustMotes } from './effects/Effects';
import { ZoneLabels } from './ZoneLabels';
import { CameraDirector } from './CameraDirector';
import { PostFX } from './PostFX';
import { overviewCamera } from './layout';
import { setCapture } from './capture';

interface Preset {
  dpr: [number, number];
  shadows: boolean;
  shadowMap: number;
  post: boolean;
  env: number;
  dust: number;
}

export const presets: Record<Quality, Preset> = {
  low: { dpr: [1, 1], shadows: false, shadowMap: 512, post: false, env: 64, dust: 0 },
  medium: { dpr: [1, 1.5], shadows: true, shadowMap: 1024, post: true, env: 128, dust: 250 },
  high: { dpr: [1, 1.75], shadows: true, shadowMap: 2048, post: true, env: 256, dust: 500 },
  ultra: { dpr: [1, 2], shadows: true, shadowMap: 4096, post: true, env: 512, dust: 800 },
};
const order: Quality[] = ['low', 'medium', 'high', 'ultra'];

function Lighting({ quality }: { quality: Quality }) {
  const p = presets[quality];
  return (
    <>
      <hemisphereLight args={['#eef4ff', '#7d8996', 0.55]} />
      <directionalLight
        position={[62, 95, 44]}
        intensity={2.3}
        color="#fff3e2"
        castShadow={p.shadows}
        shadow-mapSize={[p.shadowMap, p.shadowMap]}
        shadow-camera-left={-100}
        shadow-camera-right={100}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        shadow-camera-near={10}
        shadow-camera-far={320}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      <Environment resolution={p.env} frames={1} environmentIntensity={0.6}>
        {[-40, -14, 14, 40].map((x) => (
          <Lightformer key={x} form="rect" intensity={3.2} color="#f4f8ff" position={[x, 30, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 70, 1]} />
        ))}
        <Lightformer form="rect" intensity={1.4} color="#ffd9a8" position={[-80, 12, 0]} rotation={[0, Math.PI / 2, 0]} scale={[120, 10, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#9cc8ff" position={[80, 14, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[120, 10, 1]} />
        <Lightformer form="ring" intensity={2} color="#14b8a6" position={[0, 8, -70]} scale={14} />
      </Environment>
      <fog attach="fog" args={['#a7b6c4', 190, 620]} />
    </>
  );
}

function RendererSetup({ post }: { post: boolean }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    gl.toneMapping = post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.0;
  }, [gl, post]);
  useEffect(() => {
    setCapture(() => {
      gl.render(scene, camera);
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 160;
      const ctx = c.getContext('2d');
      if (!ctx) return undefined;
      const src = gl.domElement;
      const sh = (src.width * 160) / 320;
      ctx.drawImage(src, 0, Math.max(0, (src.height - sh) / 2), src.width, Math.min(src.height, sh), 0, 0, 320, 160);
      return c.toDataURL('image/jpeg', 0.7);
    });
    return () => setCapture(null);
  }, [gl, scene, camera]);
  return null;
}

/** The whole 3D plant. Mounted once and kept alive behind the splash, menu and game screens. */
export default function SceneRoot() {
  const quality = useSettings((s) => s.quality);
  const auto = useSettings((s) => s.autoQuality);
  const setSettings = useSettings((s) => s.set);
  const screen = useUi((s) => s.screen);
  const cine = useUi((s) => s.cinematic);
  const p = presets[quality];
  return (
    <Canvas
      shadows={p.shadows}
      dpr={p.dpr}
      gl={{ antialias: !p.post, powerPreference: 'high-performance', alpha: false, stencil: false }}
      camera={{ position: overviewCamera.pos, fov: 40, near: 0.5, far: 2200 }}
      aria-label="3D view of the VoltRide electric-scooter plant"
    >
      <PerformanceMonitor
        flipflops={2}
        onDecline={() => {
          if (!auto) return;
          const i = order.indexOf(useSettings.getState().quality);
          if (i > 0) setSettings({ quality: order[i - 1] });
        }}
      />
      <RendererSetup post={p.post} />
      <Lighting quality={quality} />
      <Factory quality={quality} />
      <Offices />
      <Store />
      <Production quality={quality} />
      <Dock />
      <DocumentBeams />
      {p.dust > 0 && <DustMotes count={p.dust} />}
      {screen === 'game' && !cine && <ZoneLabels />}
      <CameraDirector />
      {p.post && <PostFX quality={quality} />}
    </Canvas>
  );
}
