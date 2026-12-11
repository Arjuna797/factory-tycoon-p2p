import { EffectComposer, Bloom, N8AO, SMAA, ToneMapping, Vignette, DepthOfField } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useUi } from '@/state/uiStore';
import type { Quality } from '@/state/settingsStore';

export function PostFX({ quality }: { quality: Quality }) {
  const cine = useUi((s) => s.cinematic);
  const ao = quality === 'high' || quality === 'ultra';
  const dof = quality === 'ultra' && !!cine;
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {ao ? <N8AO aoRadius={2.2} intensity={2.2} distanceFalloff={1} halfRes={quality === 'high'} quality={quality === 'ultra' ? 'high' : 'medium'} /> : <></>}
      <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.92} luminanceSmoothing={0.25} radius={0.7} />
      {dof ? <DepthOfField focusDistance={0.02} focalLength={0.06} bokehScale={2.4} /> : <></>}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.28} darkness={0.42} eskil={false} />
      <SMAA />
    </EffectComposer>
  );
}
