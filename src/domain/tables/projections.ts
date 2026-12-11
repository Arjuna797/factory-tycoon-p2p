import type { GameState, GlAccount } from '../documents/types';
import { dateOf } from '../engine/simClock';
import { paymentTermsInfo } from '../masterData/vendors';
import { accountLabels } from '../engine/postingRules';

export type Cell = string | number | boolean;
export interface TableData {
  columns: string[];
  rows: Cell[][];
}

export interface TableMeta {
  name: string;
  description: string;
  group: 'Material' | 'Supplier' | 'Purchasing' | 'Inventory' | 'Quality' | 'Invoice' | 'Accounting' | 'Payment';
  keys: string[];
  doc?: 'PR' | 'RFQ' | 'PO' | 'GR' | 'QI' | 'INV' | 'PAY';
}

export const tableMeta: TableMeta[] = [
  { name: 'MARA', description: 'General material data', group: 'Material', keys: ['MATNR'] },
  { name: 'MARC', description: 'Plant data for material (MRP)', group: 'Material', keys: ['MATNR', 'WERKS'] },
  { name: 'MARD', description: 'Storage-location stock', group: 'Inventory', keys: ['MATNR', 'WERKS', 'LGORT'], doc: 'GR' },
  { name: 'MCHB', description: 'Batch stock', group: 'Inventory', keys: ['MATNR', 'WERKS', 'LGORT', 'CHARG'], doc: 'GR' },
  { name: 'MSLB', description: 'Special stock with vendor (O)', group: 'Inventory', keys: ['MATNR', 'LIFNR', 'CHARG'] },
  { name: 'MCHA', description: 'Batches', group: 'Material', keys: ['MATNR', 'CHARG'] },
  { name: 'MBEW', description: 'Material valuation', group: 'Material', keys: ['MATNR', 'BWKEY'] },
  { name: 'BUT000', description: 'Business partner', group: 'Supplier', keys: ['PARTNER'] },
  { name: 'LFA1', description: 'Supplier master (general)', group: 'Supplier', keys: ['LIFNR'] },
  { name: 'LFB1', description: 'Supplier master (company code)', group: 'Supplier', keys: ['LIFNR', 'BUKRS'] },
  { name: 'LFM1', description: 'Supplier master (purchasing org)', group: 'Supplier', keys: ['LIFNR', 'EKORG'] },
  { name: 'EINA', description: 'Purchasing info record — general', group: 'Purchasing', keys: ['INFNR'] },
  { name: 'EINE', description: 'Purchasing info record — purch. org', group: 'Purchasing', keys: ['INFNR', 'EKORG'] },
  { name: 'EORD', description: 'Source list', group: 'Purchasing', keys: ['MATNR', 'WERKS', 'ZEORD'] },
  { name: 'EBAN', description: 'Purchase requisition', group: 'Purchasing', keys: ['BANFN', 'BNFPO'], doc: 'PR' },
  { name: 'EKKO', description: 'Purchasing document header', group: 'Purchasing', keys: ['EBELN'], doc: 'PO' },
  { name: 'EKPO', description: 'Purchasing document item', group: 'Purchasing', keys: ['EBELN', 'EBELP'], doc: 'PO' },
  { name: 'EKET', description: 'Schedule lines', group: 'Purchasing', keys: ['EBELN', 'EBELP', 'ETENR'], doc: 'PO' },
  { name: 'EKBE', description: 'PO history', group: 'Purchasing', keys: ['EBELN', 'EBELP', 'BELNR'], doc: 'GR' },
  { name: 'RESB', description: 'Reservations (subcontracting components)', group: 'Purchasing', keys: ['EBELN', 'EBELP', 'MATNR'] },
  { name: 'MATDOC', description: 'Material documents (goods movements)', group: 'Inventory', keys: ['MBLNR', 'MJAHR', 'ZEILE'], doc: 'GR' },
  { name: 'QALS', description: 'Inspection lot', group: 'Quality', keys: ['PRUEFLOS'], doc: 'QI' },
  { name: 'QAVE', description: 'Usage decision', group: 'Quality', keys: ['PRUEFLOS'], doc: 'QI' },
  { name: 'ESSR', description: 'Service entry sheet header', group: 'Purchasing', keys: ['LBLNI'], doc: 'GR' },
  { name: 'RBKP', description: 'Invoice document header', group: 'Invoice', keys: ['BELNR', 'GJAHR'], doc: 'INV' },
  { name: 'RSEG', description: 'Invoice document item', group: 'Invoice', keys: ['BELNR', 'GJAHR', 'BUZEI'], doc: 'INV' },
  { name: 'BKPF', description: 'Accounting document header', group: 'Accounting', keys: ['BUKRS', 'BELNR', 'GJAHR'] },
  { name: 'ACDOCA', description: 'Universal journal entry line items', group: 'Accounting', keys: ['RBUKRS', 'BELNR', 'DOCLN'] },
  { name: 'BSIK', description: 'Vendor open items (view)', group: 'Accounting', keys: ['LIFNR', 'BELNR'], doc: 'INV' },
  { name: 'BSAK', description: 'Vendor cleared items (view)', group: 'Accounting', keys: ['LIFNR', 'BELNR'], doc: 'PAY' },
  { name: 'REGUH', description: 'Payment run — payee data', group: 'Payment', keys: ['LAUFD', 'LAUFI', 'LIFNR'], doc: 'PAY' },
  { name: 'REGUP', description: 'Payment run — paid items', group: 'Payment', keys: ['LAUFD', 'LAUFI', 'BELNR'], doc: 'PAY' },
];

const glNumber: Record<GlAccount, string> = {
  INVENTORY_RM: '13100000', INVENTORY_SF: '13200000', GRIR: '21100000', FREIGHT_CLR: '21300000', CUSTOMS_CLR: '21310000', VENDOR: '21000000',
  BANK: '11010000', CONSUMPTION: '51100000', COSTCENTER_EXP: '61000000', CASH_DISCOUNT: '71000000', EXCH_DIFF: '72000000', INPUT_TAX: '15400000',
  REVENUE: '41000000', DOWNTIME_COST: '63000000', HOLDING_COST: '63100000', PRICE_DIFF: '52000000',
};
export const glAccountNumber = (a: GlAccount) => glNumber[a];
export const glAccountLabel = (a: string) => accountLabels[a] ?? a;

const yesNo = (b: boolean) => (b ? 'X' : '');
const pstyp = (c: string) => (c === 'L' ? '3' : c === 'D' ? '9' : '0');

export function projectTable(s: GameState, name: string): TableData {
  switch (name) {
    case 'MARA':
      return { columns: ['MATNR', 'MAKTX', 'MTART', 'MEINS', 'XCHPF', 'BRGEW'], rows: s.materials.map((m) => [m.id, m.description, m.type, m.baseUnit, yesNo(m.batchManaged), m.weightKg]) };
    case 'MARC':
      return { columns: ['MATNR', 'WERKS', 'DISMM', 'MINBE', 'EISBE', 'MABST', 'PLIFZ', 'EKGRP', 'QMATV'], rows: s.materials.map((m) => [m.id, '1000', m.reorderPoint ? 'VB' : 'ND', m.reorderPoint, m.safetyStock, m.maxStock, m.plannedDeliveryDays, m.purchasingGroup, yesNo(m.qiOnGr)]) };
    case 'MARD': {
      const map = new Map<string, Cell[]>();
      for (const r of s.stock.filter((x) => !x.special)) {
        const k = `${r.material}|${r.sloc}`;
        const row = map.get(k) ?? [r.material, '1000', r.sloc, 0, 0, 0];
        const idx = r.type === 'UNR' ? 3 : r.type === 'QI' ? 4 : 5;
        row[idx] = (row[idx] as number) + r.qty;
        map.set(k, row);
      }
      return { columns: ['MATNR', 'WERKS', 'LGORT', 'LABST', 'INSME', 'SPEME'], rows: [...map.values()] };
    }
    case 'MCHB': {
      const map = new Map<string, Cell[]>();
      for (const r of s.stock.filter((x) => x.batch && !x.special)) {
        const k = `${r.material}|${r.sloc}|${r.batch}`;
        const row = map.get(k) ?? [r.material, '1000', r.sloc, r.batch, 0, 0, 0];
        const idx = r.type === 'UNR' ? 4 : r.type === 'QI' ? 5 : 6;
        row[idx] = (row[idx] as number) + r.qty;
        map.set(k, row);
      }
      return { columns: ['MATNR', 'WERKS', 'LGORT', 'CHARG', 'CLABS', 'CINSM', 'CSPEM'], rows: [...map.values()] };
    }
    case 'MSLB':
      return { columns: ['MATNR', 'WERKS', 'SOBKZ', 'LIFNR', 'CHARG', 'LBLAB'], rows: s.stock.filter((r) => r.special === 'O').map((r) => [r.material, '1000', 'O', r.specialVendor ?? '', r.batch, r.qty]) };
    case 'MCHA': {
      const batches = new Set<string>();
      const rows: Cell[][] = [];
      for (const r of [...s.stock, ...s.matDocs.flatMap((m) => m.items)]) {
        const k = `${r.material}|${r.batch}`;
        if (r.batch && !batches.has(k)) {
          batches.add(k);
          rows.push([r.material, r.batch, '1000']);
        }
      }
      return { columns: ['MATNR', 'CHARG', 'WERKS'], rows };
    }
    case 'MBEW':
      return { columns: ['MATNR', 'BWKEY', 'VPRSV', 'LBKUM', 'SALK3', 'VERPR'], rows: s.valuation.map((v) => [v.material, '1000', 'V', v.qty, Math.round(v.valueInr * 100) / 100, v.qty > 0 ? Math.round((v.valueInr / v.qty) * 100) / 100 : 0]) };
    case 'BUT000':
      return { columns: ['PARTNER', 'BU_GROUP', 'NAME_ORG1', 'COUNTRY', 'CITY1'], rows: s.vendors.map((v) => [v.id, 'SUPL', v.name, v.country, v.city]) };
    case 'LFA1':
      return { columns: ['LIFNR', 'NAME1', 'LAND1', 'ORT01', 'BANK'], rows: s.vendors.map((v) => [v.id, v.name, v.country, v.city, v.bank]) };
    case 'LFB1':
      return { columns: ['LIFNR', 'BUKRS', 'AKONT', 'ZTERM', 'ZTERM_TEXT'], rows: s.vendors.map((v) => [v.id, '1000', '21000000', v.paymentTerms, paymentTermsInfo[v.paymentTerms].label]) };
    case 'LFM1':
      return { columns: ['LIFNR', 'EKORG', 'WAERS', 'INCO1', 'WEBRE', 'XERSY', 'EKGRP'], rows: s.vendors.map((v) => [v.id, '1000', v.currency, v.incoterms, 'X', yesNo(v.ers), v.purchasingGroup]) };
    case 'EINA':
      return { columns: ['INFNR', 'MATNR', 'LIFNR', 'MEINS'], rows: s.infoRecords.map((r) => [r.id, r.material, r.vendor, 'EA']) };
    case 'EINE':
      return { columns: ['INFNR', 'EKORG', 'WERKS', 'NETPR', 'WAERS', 'PEINH', 'APLFZ', 'MINBM'], rows: s.infoRecords.map((r) => [r.id, '1000', '1000', r.price, r.currency, r.per, r.plannedDeliveryDays, r.minQty]) };
    case 'EORD':
      return { columns: ['MATNR', 'WERKS', 'ZEORD', 'LIFNR', 'FLIFN', 'NOTKZ', 'VDATU', 'BDATU'], rows: s.sourceList.map((e, i) => [e.material, '1000', String(i + 1).padStart(5, '0'), e.vendor, yesNo(e.fixed), yesNo(e.blocked), e.validFrom, e.validTo]) };
    case 'EBAN':
      return { columns: ['BANFN', 'BNFPO', 'MATNR', 'MENGE', 'MEINS', 'LFDAT', 'WERKS', 'LGORT', 'EKGRP', 'KNTTP', 'PSTYP', 'FRGKZ', 'STATU', 'EBELN', 'ESTKZ'], rows: s.prs.map((p) => [p.number, p.item, p.material, p.qty, p.unit, p.deliveryDate, p.plant, p.sloc, p.purchasingGroup, p.accountAssignment, pstyp(p.itemCategory), p.released ? '2' : p.releaseRequired ? '1' : '', p.status === 'ordered' ? 'B' : p.status === 'rfq' ? 'A' : 'N', p.poNumber ?? '', p.createdBy === 'mrp' ? 'B' : 'R']) };
    case 'EKKO': {
      const rfqs: Cell[][] = s.rfqs.map((r) => [r.number, 'A', 'AN', r.vendor, s.vendors.find((v) => v.id === r.vendor)?.currency ?? '', '', r.quotation?.incoterms ?? '', '', '', dateOf(r.createdAt), r.status]);
      const pos: Cell[][] = s.pos.map((p) => [p.number, p.kind === 'LP' ? 'L' : 'F', p.kind, p.vendor, p.currency, p.exchangeRate, p.incoterms, p.paymentTerms, p.releaseRequired ? (p.released ? 'R' : 'B') : '', dateOf(p.createdAt), p.outputSent ? 'sent' : 'new']);
      return { columns: ['EBELN', 'BSTYP', 'BSART', 'LIFNR', 'WAERS', 'WKURS', 'INCO1', 'ZTERM', 'FRGKE', 'AEDAT', 'STATUS'], rows: [...rfqs, ...pos] };
    }
    case 'EKPO': {
      const rows: Cell[][] = s.rfqs.map((r) => [r.number, 10, r.material, r.qty, r.quotation?.price ?? 0, '0', '', '', '', '']);
      for (const p of s.pos) for (const i of p.items) rows.push([p.number, i.item, i.material, i.qty, i.netPrice, pstyp(i.itemCategory), i.accountAssignment, i.sloc, yesNo(i.deliveryCompleted), yesNo(i.grBasedIv)]);
      return { columns: ['EBELN', 'EBELP', 'MATNR', 'MENGE', 'NETPR', 'PSTYP', 'KNTTP', 'LGORT', 'ELIKZ', 'WEBRE'], rows };
    }
    case 'EKET': {
      const rows: Cell[][] = [];
      for (const p of s.pos.filter((x) => x.kind === 'NB')) for (const i of p.items) rows.push([p.number, i.item, 1, i.deliveryDate, i.qty, i.grQty - i.returnedQty]);
      for (const l of s.scheduleLines) rows.push([l.po, l.item, l.line, l.date, l.qty, l.grQty]);
      return { columns: ['EBELN', 'EBELP', 'ETENR', 'EINDT', 'MENGE', 'WEMNG'], rows };
    }
    case 'EKBE': {
      const rows: Cell[][] = [];
      for (const m of s.matDocs) for (const it of m.items) if (it.po && (it.movementType === '101' || it.movementType === '122')) rows.push([it.po, it.poItem ?? 10, '1', m.number, it.line, it.movementType, it.qty, it.valueInr, m.postingDate]);
      for (const inv of s.invoices) for (const it of inv.items) rows.push([it.po, it.poItem, '2', inv.number, it.item, '', it.qty, it.amount, inv.postingDate]);
      for (const sh of s.ses) rows.push([sh.po, sh.poItem, '9', sh.number, 1, '', 1, sh.valueInr, dateOf(sh.createdAt)]);
      return { columns: ['EBELN', 'EBELP', 'VGABE', 'BELNR', 'BUZEI', 'BWART', 'MENGE', 'DMBTR/WRBTR', 'BUDAT'], rows };
    }
    case 'RESB': {
      const rows: Cell[][] = [];
      for (const p of s.pos) for (const c of p.components) rows.push([p.number, c.item, c.material, c.qty, c.providedQty, c.consumedQty]);
      return { columns: ['EBELN', 'EBELP', 'MATNR', 'BDMNG', 'PROVIDED', 'ENMNG'], rows };
    }
    case 'MATDOC': {
      const rows: Cell[][] = [];
      for (const m of s.matDocs) for (const it of m.items) rows.push([m.number, m.year, it.line, it.movementType, it.material, it.qty, '1000', it.sloc, it.batch, it.stockType === 'QI' ? 'X' : it.stockType === 'BLK' ? 'S' : '', it.special ?? '', it.po ?? '', it.poItem ?? '', it.valueInr, m.postingDate]);
      return { columns: ['MBLNR', 'MJAHR', 'ZEILE', 'BWART', 'MATNR', 'MENGE', 'WERKS', 'LGORT', 'CHARG', 'INSMK', 'SOBKZ', 'EBELN', 'EBELP', 'DMBTR', 'BUDAT'], rows };
    }
    case 'QALS':
      return { columns: ['PRUEFLOS', 'ART', 'MATNR', 'CHARG', 'LOSMENGE', 'EBELN', 'MBLNR', 'ENSTEHDAT', 'STAT'], rows: s.inspLots.map((l) => [l.number, '01', l.material, l.batch, l.qty, l.po, l.matDoc, dateOf(l.createdAt), l.decision ? 'UD' : l.resultsRecorded ? 'RREC' : 'REL']) };
    case 'QAVE':
      return { columns: ['PRUEFLOS', 'VCODE', 'ACCEPTED', 'REJECTED', 'VDATUM'], rows: s.inspLots.filter((l) => l.decision).map((l) => [l.number, l.decision!.code, l.decision!.acceptedQty, l.decision!.rejectedQty, dateOf(l.decision!.decidedAt)]) };
    case 'ESSR':
      return { columns: ['LBLNI', 'EBELN', 'EBELP', 'TXZ01', 'NETWR', 'KZABN'], rows: s.ses.map((x) => [x.number, x.po, x.poItem, x.description, x.valueInr, yesNo(x.accepted)]) };
    case 'RBKP':
      return { columns: ['BELNR', 'GJAHR', 'LIFNR', 'XBLNR', 'BLDAT', 'BUDAT', 'WAERS', 'KURSF', 'RMWWR', 'WMWST1', 'ZLSPR', 'IVTYP'], rows: s.invoices.map((i) => [i.number, i.year, i.vendor, i.reference, i.invoiceDate, i.postingDate, i.currency, i.exchangeRate, i.grossAmount, i.taxAmount, i.paymentBlock, i.origin === 'MRRL' ? 'ERS' : i.creditMemo ? 'CM' : '']) };
    case 'RSEG': {
      const rows: Cell[][] = [];
      for (const i of s.invoices) for (const it of i.items) rows.push([i.number, i.year, it.item, it.po, it.poItem, it.qty, it.amount, it.deliveryCost ?? '']);
      return { columns: ['BELNR', 'GJAHR', 'BUZEI', 'EBELN', 'EBELP', 'MENGE', 'WRBTR', 'KSCHL'], rows };
    }
    case 'BKPF':
      return { columns: ['BUKRS', 'BELNR', 'GJAHR', 'BLART', 'BUDAT', 'XBLNR', 'AWTYP'], rows: s.fiDocs.map((f) => ['1000', f.number, f.year, f.type, f.postingDate, f.reference, f.source]) };
    case 'ACDOCA': {
      const rows: Cell[][] = [];
      for (const f of s.fiDocs) for (const l of f.lines) rows.push(['1000', f.number, l.line, glNumber[l.account], accountLabels[l.account], l.dc === 'D' ? 'S' : 'H', l.dc === 'D' ? l.amountInr : -l.amountInr, l.vendor ?? '', l.material ?? '', l.po ?? '', l.costCenter ?? '', l.text]);
      return { columns: ['RBUKRS', 'BELNR', 'DOCLN', 'RACCT', 'TXT20', 'DRCRK', 'HSL', 'LIFNR', 'MATNR', 'EBELN', 'RCNTR', 'SGTXT'], rows };
    }
    case 'BSIK':
      return { columns: ['LIFNR', 'BELNR', 'XBLNR', 'DMBTR', 'ZFBDT', 'NETDT', 'SKFBT', 'ZLSPR', 'EBELN'], rows: s.openItems.filter((o) => !o.cleared).map((o) => [o.vendor, o.fiDoc, o.reference, o.amountInr, o.baselineDate, o.dueDate, o.discountPct ? o.discountDate : '', o.blocked ? 'R' : '', o.po]) };
    case 'BSAK':
      return { columns: ['LIFNR', 'BELNR', 'XBLNR', 'DMBTR', 'AUGBL', 'NETDT'], rows: s.openItems.filter((o) => o.cleared).map((o) => [o.vendor, o.fiDoc, o.reference, o.amountInr, o.clearingDoc ?? '', o.dueDate]) };
    case 'REGUH':
      return { columns: ['LAUFD', 'LAUFI', 'ZBUKR', 'LIFNR', 'VBLNR', 'RZAWE', 'RBETR', 'RSKON'], rows: s.payments.map((p) => [p.runDate, p.runId, '1000', p.vendor, p.number, p.method, p.paidInr, p.discountInr]) };
    case 'REGUP': {
      const rows: Cell[][] = [];
      for (const p of s.payments) for (const i of p.items) rows.push([p.runDate, p.runId, p.vendor, i.invoice, i.amountInr, i.discountInr]);
      return { columns: ['LAUFD', 'LAUFI', 'LIFNR', 'BELNR', 'WRBTR', 'SKNTO'], rows };
    }
    default:
      return { columns: [], rows: [] };
  }
}

/** Which tables a T-code reads or writes — used to pulse tables in the Data Model view. */
export const tablesByTcode: Record<string, string[]> = {
  MM03: ['MARA', 'MARC', 'MARD', 'MBEW'], BP: ['BUT000', 'LFA1', 'LFB1', 'LFM1'], ME13: ['EINA', 'EINE'], ME03: ['EORD'], ME01: ['EORD'],
  MMBE: ['MARD', 'MCHB'], MB52: ['MARD'], MB51: ['MATDOC'], MD04: ['MARC', 'MARD', 'EBAN', 'EKET'], MD01N: ['MARC', 'EBAN'],
  ME51N: ['EBAN'], ME54N: ['EBAN'], ME5A: ['EBAN'], ME41: ['EKKO', 'EKPO', 'EBAN'], ME47: ['EKPO'], ME49: ['EKPO', 'EINE'],
  ME21N: ['EKKO', 'EKPO', 'EKET', 'EBAN'], ME29N: ['EKKO'], ME9F: ['EKKO'], ME23N: ['EKKO', 'EKPO', 'EKBE'], ME2M: ['EKPO'], ME2N: ['EKKO'],
  MIGO: ['MATDOC', 'MARD', 'MCHB', 'EKBE', 'QALS', 'BKPF', 'ACDOCA'], QA32: ['QALS'], QA11: ['QAVE', 'MATDOC', 'MCHB'],
  MIRO: ['RBKP', 'RSEG', 'EKBE', 'BKPF', 'ACDOCA', 'BSIK'], MRBR: ['RBKP', 'BSIK'], MR11: ['BKPF', 'ACDOCA'], FBL1N: ['BSIK', 'BSAK'],
  F110: ['REGUH', 'REGUP', 'BSAK', 'BKPF', 'ACDOCA'], 'F-53': ['BSAK', 'BKPF', 'ACDOCA'],
  ME31L: ['EKKO', 'EKPO'], ME38: ['EKET'], MRRL: ['RBKP', 'RSEG', 'ACDOCA'], ME2O: ['RESB', 'MSLB', 'MATDOC'], ML81N: ['ESSR', 'EKBE', 'ACDOCA'],
  ME61: ['LFA1'], ME80FN: ['EKKO', 'EKPO'], SE16N: [],
};
