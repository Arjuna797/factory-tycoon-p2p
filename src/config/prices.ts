/**
 * All prices are fictional and illustrative. Teachers can edit them here.
 * Currency: INR unless the field says USD.
 */
export const prices = {
  usdInr: 83.5,
  cellUsd: { 'V-100001': 2.1, 'V-100002': 2.04 },
  /** Typical quotation replies used in Chapter 3 (Ningbo is cheaper per cell but slower and riskier). */
  quotes: {
    'V-100001': { priceUsd: 2.1, leadDays: 35, incoterms: 'FOB', freightPerCellInr: 4.6, score: 92 },
    'V-100002': { priceUsd: 2.04, leadDays: 48, incoterms: 'FOB', freightPerCellInr: 6.4, score: 71 },
  },
  bmsInr: 4_850,
  motorInr: 18_400,
  tyreInr: 1_650,
  seatInr: 3_900,
  glovesInr: 145,
  calibrationServiceInr: 48_000,
  subconFeeInr: 2_600,
  freightFixedInr: 650_000,
  customsDutyPct: 0.075,
  gstPct: 0.18,
  scooterSalePriceInr: 112_000,
  downtimePerHourInr: 25_000,
  latePaymentPctPerDay: 0.0005,
  holdingCostPctPerDay: 0.0002,
} as const;
