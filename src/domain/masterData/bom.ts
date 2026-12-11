import type { BomItem } from '../documents/types';
import { gameConfig } from '@/config/gameConfig';

export const boms: Record<string, BomItem[]> = {
  'SF-2001': [
    { component: 'RM-1001', qty: gameConfig.production.cellsPerPack },
    { component: 'RM-1002', qty: 1 },
  ],
  'FG-3001': [
    { component: 'SF-2001', qty: 1 },
    { component: 'RM-1003', qty: 1 },
    { component: 'RM-1004', qty: 2 },
    { component: 'RM-1005', qty: 1 },
  ],
};

export const costCenters: Record<string, string> = { '4100': 'Assembly' };
export const storageLocations: Record<string, string> = { RM01: 'Raw Material Store', LN01: 'Line-side', FG01: 'Finished Goods' };
export const purchasingGroups: Record<string, string> = { '001': 'Electrical', '002': 'Mechanical', '003': 'Services' };
