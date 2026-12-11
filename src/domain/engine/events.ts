import type { DocColorKey } from '@/config/palette';
import type { Alert, ChapterScore, ShipmentStage, Shipment, StockType, ZoneId } from '../documents/types';

export type EngineEvent =
  | { type: 'DocumentCreated'; doc: DocColorKey; number: string; from: ZoneId; to: ZoneId; label: string }
  | { type: 'StockChanged'; material: string; sloc: string; delta: number; stockType: StockType | 'O' }
  | { type: 'FiPosted'; number: string; docType: string; total: number }
  | { type: 'AlertRaised'; severity: Alert['severity']; title: string; body: string; tcode?: string }
  | { type: 'StepCompleted'; stepId: string; title: string }
  | { type: 'ChapterCompleted'; chapter: number; score: ChapterScore }
  | { type: 'CycleComplete'; po: string }
  | { type: 'ShipmentStage'; shipment: string; po: string; stage: ShipmentStage; kind: Shipment['kind'] }
  | { type: 'TruckArrived'; ref: string; kind: 'import' | 'domestic' | 'jit' | 'subcon' }
  | { type: 'TruckUnloaded'; ref: string; pallets: number; kind: 'import' | 'domestic' | 'jit' | 'subcon' }
  | { type: 'InspectionResults'; lot: string; results: boolean[] }
  | { type: 'UsageDecision'; lot: string; accepted: number; rejected: number }
  | { type: 'ReturnDelivery'; po: string; qty: number }
  | { type: 'PaymentPosted'; vendor: string; amountInr: number; discountInr: number }
  | { type: 'LineStatus'; stopped: boolean; reason: string }
  | { type: 'ComponentsProvided'; po: string }
  | { type: 'ProductionTick'; cellsIssued: number; scooters: number; packs: number }
  | { type: 'ReorderAlarm'; material: string; on: boolean }
  | { type: 'InvoiceBlocked'; invoice: string; reasons: string[] }
  | { type: 'RandomEvent'; kind: string; text: string };

export interface StatusMessage {
  severity: 'success' | 'warning' | 'error' | 'info';
  text: string;
}
