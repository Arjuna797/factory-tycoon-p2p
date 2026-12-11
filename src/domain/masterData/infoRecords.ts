import type { InfoRecord } from '../documents/types';
import { prices } from '@/config/prices';

export const seedInfoRecords: InfoRecord[] = [
  { id: '5300000101', vendor: 'V-100001', material: 'RM-1001', price: prices.cellUsd['V-100001'], currency: 'USD', per: 1, plannedDeliveryDays: 35, minQty: 20_000 },
  { id: '5300000102', vendor: 'V-100002', material: 'RM-1001', price: prices.cellUsd['V-100002'], currency: 'USD', per: 1, plannedDeliveryDays: 48, minQty: 50_000 },
  { id: '5300000103', vendor: 'V-100003', material: 'RM-1003', price: prices.motorInr, currency: 'INR', per: 1, plannedDeliveryDays: 1, minQty: 1 },
  { id: '5300000104', vendor: 'V-100003', material: 'RM-1002', price: prices.bmsInr, currency: 'INR', per: 1, plannedDeliveryDays: 5, minQty: 50 },
  { id: '5300000105', vendor: 'V-100004', material: 'RM-1004', price: prices.tyreInr, currency: 'INR', per: 1, plannedDeliveryDays: 4, minQty: 100 },
  { id: '5300000106', vendor: 'V-100005', material: 'RM-1005', price: prices.seatInr, currency: 'INR', per: 1, plannedDeliveryDays: 4, minQty: 50 },
  { id: '5300000107', vendor: 'V-100006', material: 'SF-2001', price: prices.subconFeeInr, currency: 'INR', per: 1, plannedDeliveryDays: 7, minQty: 100 },
  { id: '5300000108', vendor: 'V-100009', material: 'NV-9001', price: prices.glovesInr, currency: 'INR', per: 1, plannedDeliveryDays: 3, minQty: 50 },
  { id: '5300000109', vendor: 'V-100008', material: 'SV-9501', price: prices.calibrationServiceInr, currency: 'INR', per: 1, plannedDeliveryDays: 5, minQty: 1 },
];
