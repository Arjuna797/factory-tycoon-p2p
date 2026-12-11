/** Global game tuning. Everything here is safe to change. */
export const gameConfig = {
  companyCode: '1000',
  companyName: 'VoltRide Mobility Pvt. Ltd.',
  plant: '1000',
  plantName: 'Pune EV Plant',
  purchasingOrg: '1000',
  currency: 'INR',
  startDate: '2026-12-01',
  startCashInr: 60_000_000,
  /** Game minutes per real second at 1× speed (1 game hour ≈ 10 real seconds). */
  gameMinutesPerSecondAt1x: 6,
  speeds: [0, 1, 5, 20] as const,
  /** PR / PO value (INR) above which a release (approval) is required. */
  releaseThresholdInr: 1_000_000,
  production: {
    packsPerDay: 8,
    scootersPerDay: 8,
    cellsPerPack: 180,
  },
  voyageDays: 18,
  vendorPrepDays: 3,
  roadDaysFromPort: 2,
  quoteReplyDays: 2,
  domesticLeadDays: 3,
  autosaveRealSeconds: 120,
} as const;

export const locale = 'en-IN';
