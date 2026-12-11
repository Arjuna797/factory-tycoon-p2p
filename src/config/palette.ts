/** Scene, UI and document colours (Section 4 of the design brief). Mirrored as CSS variables in styles/tokens.css. */
export const scenePalette = {
  floor: '#D9DEE3',
  wall: '#E8ECEF',
  steel: '#3E5568',
  skylight: '#F4F8FF',
  safetyYellow: '#F2C230',
  accentLime: '#B5D334',
  scooterTeal: '#19B39B',
  scooterPearl: '#F5F7F8',
  graphite: '#2B2F33',
  alertAmber: '#FF9F1C',
  criticalRed: '#E5484D',
  successGreen: '#2BB673',
} as const;

export const uiPalette = {
  panel: '#0F1722',
  surface: '#16212E',
  border: '#263445',
  primary: '#14B8A6',
  secondary: '#3B82F6',
  text: '#E6EDF3',
  textMuted: '#9FB0C3',
} as const;

export type DocColorKey = 'PR' | 'RFQ' | 'PO' | 'GR' | 'QI' | 'INV' | 'PAY';

export const docColors: Record<DocColorKey, string> = {
  PR: '#8B5CF6',
  RFQ: '#06B6D4',
  PO: '#3B82F6',
  GR: '#22C55E',
  QI: '#F59E0B',
  INV: '#F97316',
  PAY: '#EAB308',
};

export const docLabels: Record<DocColorKey, string> = {
  PR: 'Purchase Requisition',
  RFQ: 'RFQ / Quotation',
  PO: 'Purchase Order',
  GR: 'Goods Receipt',
  QI: 'Inspection Lot',
  INV: 'Supplier Invoice',
  PAY: 'Payment',
};
