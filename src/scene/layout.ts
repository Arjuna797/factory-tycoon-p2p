import type { ZoneId } from '@/domain/documents/types';

export type V3 = [number, number, number];

export interface ZoneDef {
  id: ZoneId;
  name: string;
  short: string;
  hotkey: string;
  label: V3;
  camera: { pos: V3; target: V3 };
  tcodes: string[];
  blurb: string;
}

export const HALL = { xMin: -60, xMax: 60, zMin: -36, zMax: 36, eave: 13, ridge: 17 };

export const zones: ZoneDef[] = [
  { id: 'purchasing', name: 'Purchasing Office', short: 'Purchasing', hotkey: '1', label: [51, 10.5, 22], camera: { pos: [30, 21, 40], target: [51, 5.5, 21] }, tcodes: ['ME51N', 'ME54N', 'ME41', 'ME47', 'ME49', 'ME21N', 'ME29N', 'ME9F', 'ME23N', 'ME31L', 'BP', 'ME13', 'ME03'], blurb: 'Glass cabin on the mezzanine — requisitions, RFQs, purchase orders and agreements.' },
  { id: 'sourcing', name: 'Global Sourcing Table', short: 'Sourcing', hotkey: '2', label: [47, 9.2, 18.5], camera: { pos: [40.5, 11, 27.5], target: [47, 6.3, 18.5] }, tcodes: ['ME41', 'ME49', 'ME23N'], blurb: 'Holographic map — vendor pins, the sea route Shenzhen → Nhava Sheva and the truck to Pune.' },
  { id: 'dock', name: 'Gate, Weighbridge & Receiving Dock', short: 'Dock', hotkey: '3', label: [-18, 9, -38], camera: { pos: [8, 7.5, -70], target: [-16, 2.6, -38] }, tcodes: ['MIGO'], blurb: 'Trucks weigh in, reverse to the dock and forklifts unload pallets.' },
  { id: 'quality', name: 'Quality Lab', short: 'Quality', hotkey: '4', label: [4, 6, -27], camera: { pos: [16, 9, -10], target: [4, 1.5, -27] }, tcodes: ['QA32', 'QA11'], blurb: 'Glass-walled lab with a scanning bench for cell batches.' },
  { id: 'store', name: 'Raw Material Store', short: 'Store', hotkey: '5', label: [-45, 12.5, -21], camera: { pos: [-18, 15, 2], target: [-45, 4, -21] }, tcodes: ['MMBE', 'MB52', 'MB51', 'ME2O'], blurb: 'High-bay racks with live stock counters above each bin.' },
  { id: 'packStation', name: 'Battery Pack Station', short: 'Pack line', hotkey: '6', label: [-18, 6, -13], camera: { pos: [-4, 10, 4], target: [-18, 1.5, -13] }, tcodes: ['MIGO', 'MD04'], blurb: 'In-house line assembling 180 cells + 1 BMS into each 72 V pack.' },
  { id: 'assembly', name: 'Scooter Assembly Line', short: 'Assembly', hotkey: '7', label: [4, 7, 2], camera: { pos: [14, 11, 26], target: [2, 1.2, 2] }, tcodes: ['ML81N', 'MD04'], blurb: 'Conveyor, tool balancers and AGVs; output flows to the finished-goods hall.' },
  { id: 'subcontractor', name: 'PowerPack Assemblers', short: 'Subcontractor', hotkey: '8', label: [90, 11, -7], camera: { pos: [58, 24, 34], target: [88, 3, -7] }, tcodes: ['ME2O', 'MIGO'], blurb: 'Subcontractor across the access road — assembles packs from our components.' },
  { id: 'finance', name: 'Finance Office', short: 'Finance', hotkey: '9', label: [51, 10.5, -22], camera: { pos: [30, 21, -4], target: [51, 5.5, -22] }, tcodes: ['MIRO', 'MRBR', 'MR11', 'MRRL', 'FBL1N', 'F110', 'F-53'], blurb: 'Invoice verification and the payment run.' },
  { id: 'control', name: 'Control Room', short: 'Control', hotkey: '0', label: [51, 7.5, 0], camera: { pos: [30, 9, 7], target: [56, 4, 0] }, tcodes: ['MM03', 'MD04', 'MD01N', 'ME38', 'ME61', 'SE16N'], blurb: 'Wall screens with KPIs, MRP and alerts.' },
  { id: 'plantHead', name: 'Plant Head Cabin', short: 'Plant head', hotkey: '', label: [56, 10.5, 33], camera: { pos: [40, 17, 46], target: [55, 5.5, 32] }, tcodes: ['ME54N', 'ME29N'], blurb: 'Approvals: requisition and purchase-order release.' },
];

export const zoneById = Object.fromEntries(zones.map((z) => [z.id, z])) as Record<ZoneId, ZoneDef>;

export const overviewCamera = { pos: [78, 58, 92] as V3, target: [4, 0, -4] as V3 };

/** World-space anchor where document beams start/end for each zone. */
export function zoneAnchor(id: ZoneId): V3 {
  const z = zoneById[id];
  return [z.label[0], Math.max(3, z.label[1] - 2.5), z.label[2]];
}
