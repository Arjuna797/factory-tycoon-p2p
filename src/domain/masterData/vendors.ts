import type { Vendor } from '../documents/types';

export const seedVendors: Vendor[] = [
  { id: 'V-100001', name: 'Shenzhen VoltCell Technology Co.', country: 'CN', city: 'Shenzhen', currency: 'USD', paymentTerms: 'NT30', incoterms: 'FOB', bank: 'Bank of Pearl River · SWIFT BPRVCNSZ', role: 'Li-ion cells (main supplier)', ers: false, purchasingGroup: '001', lat: 22.54, lon: 114.06 },
  { id: 'V-100002', name: 'Ningbo Cellforce Ltd.', country: 'CN', city: 'Ningbo', currency: 'USD', paymentTerms: 'NT30', incoterms: 'FOB', bank: 'East Sea Commercial Bank · SWIFT ESCBCNNB', role: 'Li-ion cells (RFQ competitor)', ers: false, purchasingGroup: '001', lat: 29.87, lon: 121.54 },
  { id: 'V-100003', name: 'Pune Electro Motors', country: 'IN', city: 'Pune', currency: 'INR', paymentTerms: 'NT30', incoterms: 'DAP', bank: 'Sahyadri Co-operative Bank · IFSC SAHY0001021', role: 'Hub motors & BMS boards — scheduling agreement, ERS', ers: true, purchasingGroup: '002', lat: 18.52, lon: 73.86 },
  { id: 'V-100004', name: 'Deccan Tyres & Rubber', country: 'IN', city: 'Aurangabad', currency: 'INR', paymentTerms: 'D210', incoterms: 'DAP', bank: 'Godavari Bank · IFSC GODV0000412', role: 'Tyres', ers: false, purchasingGroup: '002', lat: 19.88, lon: 75.34 },
  { id: 'V-100005', name: 'Chakan Seating Systems', country: 'IN', city: 'Chakan', currency: 'INR', paymentTerms: 'NT30', incoterms: 'DAP', bank: 'Indrayani Bank · IFSC INDR0000188', role: 'Seat assemblies', ers: false, purchasingGroup: '002', lat: 18.76, lon: 73.86 },
  { id: 'V-100006', name: 'PowerPack Assemblers', country: 'IN', city: 'Bhosari, Pune', currency: 'INR', paymentTerms: 'NT15', incoterms: 'DAP', bank: 'Sahyadri Co-operative Bank · IFSC SAHY0001077', role: 'Battery-pack subcontractor', ers: false, purchasingGroup: '001', lat: 18.63, lon: 73.85 },
  { id: 'V-100007', name: 'BlueWave Logistics', country: 'IN', city: 'Navi Mumbai', currency: 'INR', paymentTerms: 'NT15', incoterms: '—', bank: 'Konkan Maritime Bank · IFSC KONK0000920', role: 'Freight forwarder & customs broker', ers: false, purchasingGroup: '001', lat: 18.95, lon: 72.95 },
  { id: 'V-100008', name: 'Precision Calibration Services', country: 'IN', city: 'Pune', currency: 'INR', paymentTerms: 'NT30', incoterms: '—', bank: 'Sahyadri Co-operative Bank · IFSC SAHY0001102', role: 'Calibration services', ers: false, purchasingGroup: '003', lat: 18.55, lon: 73.8 },
  { id: 'V-100009', name: 'Sahyadri Industrial Supplies', country: 'IN', city: 'Pimpri', currency: 'INR', paymentTerms: 'D210', incoterms: 'DAP', bank: 'Indrayani Bank · IFSC INDR0000301', role: 'Consumables & PPE', ers: false, purchasingGroup: '003', lat: 18.62, lon: 73.8 },
];

export const paymentTermsInfo: Record<string, { label: string; netDays: number; discountDays: number; discountPct: number }> = {
  NT30: { label: 'Net 30 days', netDays: 30, discountDays: 0, discountPct: 0 },
  NT45: { label: 'Net 45 days', netDays: 45, discountDays: 0, discountPct: 0 },
  NT15: { label: 'Net 15 days', netDays: 15, discountDays: 0, discountPct: 0 },
  D210: { label: '2% within 10 days, net 30', netDays: 30, discountDays: 10, discountPct: 0.02 },
};
