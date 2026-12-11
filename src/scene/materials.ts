import * as THREE from 'three';
import { scenePalette as P } from '@/config/palette';

/** Shared materials — created once, reused everywhere to keep draw state small. */
const std = (color: string, roughness = 0.6, metalness = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export const M = {
  floor: std('#cdd3d9', 0.3, 0.02),
  concrete: std('#97a1aa', 0.9),
  asphalt: std('#272d34', 0.95),
  grass: std('#5c7a52', 1),
  wall: std('#dde3e8', 0.85),
  wallDark: std('#cfd6dc', 0.8),
  steel: std(P.steel, 0.45, 0.55),
  steelLight: std('#6d8297', 0.45, 0.5),
  safety: std(P.safetyYellow, 0.55),
  lime: std(P.accentLime, 0.5),
  teal: std(P.scooterTeal, 0.28, 0.25),
  pearl: std(P.scooterPearl, 0.22, 0.2),
  graphite: std(P.graphite, 0.55, 0.3),
  rubber: std('#1c1f22', 0.9),
  chrome: std('#c9d1d8', 0.18, 0.9),
  cardboard: std('#b99a6c', 0.9),
  cardboardLight: std('#d9c3a0', 0.9),
  pallet: std('#8b6a43', 0.85),
  white: std('#f2f4f6', 0.5),
  darkPanel: std('#1a2430', 0.5, 0.2),
  desk: std('#e3e7ea', 0.6),
  workerBody: std('#6b7480', 0.8),
  skin: std('#c9a887', 0.8),
  helmet: std('#f3f5f7', 0.35),
  vest: std('#18b49b', 0.6),
  glass: new THREE.MeshStandardMaterial({ color: '#cfe7f3', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false }),
  glassFrame: std('#2b3a48', 0.4, 0.6),
  truckCab: std('#2f5f8a', 0.35, 0.3),
  truckBox: std('#e9edf1', 0.55),
  truckJit: std('#1c8f7f', 0.4, 0.2),
  red: std('#e5484d', 0.5),
  amberGlow: new THREE.MeshStandardMaterial({ color: '#ff9f1c', emissive: '#ff9f1c', emissiveIntensity: 3, toneMapped: false }),
  redGlow: new THREE.MeshStandardMaterial({ color: '#e5484d', emissive: '#ff2e36', emissiveIntensity: 3.2, toneMapped: false }),
  greenGlow: new THREE.MeshStandardMaterial({ color: '#2bb673', emissive: '#2bff8f', emissiveIntensity: 2.4, toneMapped: false }),
  tealGlow: new THREE.MeshStandardMaterial({ color: '#14b8a6', emissive: '#2fffe4', emissiveIntensity: 2.2, toneMapped: false }),
  whiteGlow: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f4f8ff', emissiveIntensity: 2.5, toneMapped: false }),
  skylight: new THREE.MeshStandardMaterial({ color: P.skylight, emissive: P.skylight, emissiveIntensity: 1.15, toneMapped: false, side: THREE.DoubleSide }),
  screen: new THREE.MeshStandardMaterial({ color: '#06121c', emissive: '#0c2a3a', emissiveIntensity: 1, roughness: 0.3 }),
};

export function glowMaterial(color: string, intensity = 2.6) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, toneMapped: false });
}
