import type { Material, Sloc, StockType } from '../documents/types';
import { prices } from '@/config/prices';

const cellLandedInr = Math.round(prices.cellUsd['V-100001'] * prices.usdInr * 1.1 * 100) / 100;

export const seedMaterials: Material[] = [
  {
    id: 'RM-1001', description: 'Li-ion Cell 21700, 3.6 V 5 Ah', type: 'ROH', baseUnit: 'EA', procurement: 'Imported (USD)',
    batchManaged: true, qiOnGr: true, reorderPoint: 60_000, safetyStock: 20_000, maxStock: 180_000, plannedDeliveryDays: 35,
    purchasingGroup: '001', valuation: 'V', standardPriceInr: cellLandedInr, stocked: true, weightKg: 0.07,
    notes: 'Batch-managed, quality inspection on GR, reorder-point planning (VB), moving-average price (V).',
  },
  {
    id: 'RM-1002', description: 'BMS Board 72 V', type: 'ROH', baseUnit: 'EA', procurement: 'Local',
    batchManaged: false, qiOnGr: false, reorderPoint: 150, safetyStock: 50, maxStock: 1_200, plannedDeliveryDays: 5,
    purchasingGroup: '001', valuation: 'V', standardPriceInr: prices.bmsInr, stocked: true, weightKg: 0.4, notes: '',
  },
  {
    id: 'RM-1003', description: 'Hub Motor 4 kW', type: 'ROH', baseUnit: 'EA', procurement: 'Local, scheduling agreement (JIT)',
    batchManaged: false, qiOnGr: false, reorderPoint: 60, safetyStock: 24, maxStock: 600, plannedDeliveryDays: 1,
    purchasingGroup: '002', valuation: 'V', standardPriceInr: prices.motorInr, stocked: true, weightKg: 9.5,
    notes: 'Delivered daily to line-side (LN01) against scheduling agreement; ERS vendor.',
  },
  {
    id: 'RM-1004', description: 'Tyre 90/90-12 Tubeless', type: 'ROH', baseUnit: 'EA', procurement: 'Local',
    batchManaged: false, qiOnGr: false, reorderPoint: 200, safetyStock: 80, maxStock: 2_000, plannedDeliveryDays: 4,
    purchasingGroup: '002', valuation: 'V', standardPriceInr: prices.tyreInr, stocked: true, weightKg: 3.2,
    notes: 'Vendor offers 2% cash discount within 10 days, net 30.',
  },
  {
    id: 'RM-1005', description: 'Seat Assembly', type: 'ROH', baseUnit: 'EA', procurement: 'Local',
    batchManaged: false, qiOnGr: false, reorderPoint: 100, safetyStock: 40, maxStock: 900, plannedDeliveryDays: 4,
    purchasingGroup: '002', valuation: 'V', standardPriceInr: prices.seatInr, stocked: true, weightKg: 2.8, notes: '',
  },
  {
    id: 'SF-2001', description: 'Battery Pack 72 V 3.2 kWh (20S9P)', type: 'HALB', baseUnit: 'EA', procurement: 'In-house or subcontracted',
    batchManaged: false, qiOnGr: false, reorderPoint: 0, safetyStock: 0, maxStock: 2_000, plannedDeliveryDays: 7,
    purchasingGroup: '001', valuation: 'V', standardPriceInr: 0, stocked: true, weightKg: 19,
    notes: 'BOM: 180 × RM-1001 + 1 × RM-1002. Subcontracted to V-100006 in peak season.',
  },
  {
    id: 'FG-3001', description: 'VoltRide S1 Electric Scooter', type: 'FERT', baseUnit: 'EA', procurement: 'In-house',
    batchManaged: false, qiOnGr: false, reorderPoint: 0, safetyStock: 0, maxStock: 5_000, plannedDeliveryDays: 0,
    purchasingGroup: '002', valuation: 'S', standardPriceInr: 0, stocked: true, weightKg: 92,
    notes: 'BOM: 1 × SF-2001, 1 × RM-1003, 2 × RM-1004, 1 × RM-1005.',
  },
  {
    id: 'NV-9001', description: 'Safety Gloves (pair)', type: 'NLAG', baseUnit: 'PR', procurement: 'Consumable — account assignment K',
    batchManaged: false, qiOnGr: false, reorderPoint: 0, safetyStock: 0, maxStock: 0, plannedDeliveryDays: 3,
    purchasingGroup: '003', valuation: 'S', standardPriceInr: prices.glovesInr, stocked: false, weightKg: 0.1,
    notes: 'Not stocked: goods receipt posts straight to cost centre 4100.',
  },
  {
    id: 'SV-9501', description: 'Torque-Tool Calibration', type: 'DIEN', baseUnit: 'AU', procurement: 'Service PO (item category D)',
    batchManaged: false, qiOnGr: false, reorderPoint: 0, safetyStock: 0, maxStock: 0, plannedDeliveryDays: 5,
    purchasingGroup: '003', valuation: 'S', standardPriceInr: prices.calibrationServiceInr, stocked: false, weightKg: 0,
    notes: 'Service accepted via service entry sheet (ML81N).',
  },
];

export interface OpeningStock {
  material: string;
  sloc: Sloc;
  batch: string;
  type: StockType;
  qty: number;
}

export const openingStock: OpeningStock[] = [
  { material: 'RM-1001', sloc: 'RM01', batch: 'CELL2611A', type: 'UNR', qty: 61_200 },
  { material: 'RM-1002', sloc: 'RM01', batch: '', type: 'UNR', qty: 1_200 },
  { material: 'RM-1003', sloc: 'LN01', batch: '', type: 'UNR', qty: 320 },
  { material: 'RM-1004', sloc: 'RM01', batch: '', type: 'UNR', qty: 900 },
  { material: 'RM-1005', sloc: 'RM01', batch: '', type: 'UNR', qty: 400 },
  { material: 'FG-3001', sloc: 'FG01', batch: '', type: 'UNR', qty: 320 },
];
