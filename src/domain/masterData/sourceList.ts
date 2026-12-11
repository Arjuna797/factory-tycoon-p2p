import type { SourceListEntry } from '../documents/types';

export const seedSourceList: SourceListEntry[] = [
  { material: 'RM-1001', vendor: 'V-100001', fixed: true, blocked: false, validFrom: '2026-01-01', validTo: '2027-12-31' },
  { material: 'RM-1001', vendor: 'V-100002', fixed: false, blocked: false, validFrom: '2026-06-01', validTo: '2027-12-31' },
  { material: 'RM-1003', vendor: 'V-100003', fixed: true, blocked: false, validFrom: '2026-01-01', validTo: '2027-12-31' },
  { material: 'RM-1004', vendor: 'V-100004', fixed: true, blocked: false, validFrom: '2026-01-01', validTo: '2027-12-31' },
  { material: 'RM-1005', vendor: 'V-100005', fixed: true, blocked: false, validFrom: '2026-01-01', validTo: '2027-12-31' },
];
