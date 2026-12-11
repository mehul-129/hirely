import { EmployeeRecord, REQUIRED_COLUMNS } from './dataset';

export interface FilterState {
  department: string;
  jobLevel: string;
  location: string;
  workMode: string;
  overtime: string;
  exitPeriod: string; // 'ALL' | 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'YYYY-MM'
}

export const DEFAULT_FILTERS: FilterState = {
  department: 'ALL',
  jobLevel: 'ALL',
  location: 'ALL',
  workMode: 'ALL',
  overtime: 'ALL',
  exitPeriod: 'ALL',
};

export const JOB_LEVEL_ORDER = ['Associate', 'Senior', 'Lead', 'Manager', 'Director'];

export function getExitQuarter(exitDate: string): string {
  if (!exitDate || exitDate.length < 7) return '';
  const ym = exitDate.slice(0, 7);
  if (ym >= '2025-04' && ym <= '2025-06') return 'Q1';
  if (ym >= '2025-07' && ym <= '2025-09') return 'Q2';
  if (ym >= '2025-10' && ym <= '2025-12') return 'Q3';
  if (ym >= '2026-01' && ym <= '2026-03') return 'Q4';
  return '';
}

export function isAnyFilterActive(filters: FilterState): boolean {
  return (
    filters.department !== 'ALL' ||
    filters.jobLevel !== 'ALL' ||
    filters.location !== 'ALL' ||
    filters.workMode !== 'ALL' ||
    filters.overtime !== 'ALL' ||
    filters.exitPeriod !== 'ALL'
  );
}

export function filterRecords(records: EmployeeRecord[], filters: FilterState): EmployeeRecord[] {
  return records.filter((r) => {
    if (filters.department !== 'ALL' && r.Department !== filters.department) return false;
    if (filters.jobLevel !== 'ALL' && r.Job_Level !== filters.jobLevel) return false;
    if (filters.location !== 'ALL' && r.Location !== filters.location) return false;
    if (filters.workMode !== 'ALL' && r.Work_Mode !== filters.workMode) return false;
    if (filters.overtime !== 'ALL' && r.Overtime !== filters.overtime) return false;
    if (filters.exitPeriod !== 'ALL') {
      // Keep active stayers in the denominator; filter exits to the selected period
      if (r.Attrition === 'Yes') {
        if (!r.Exit_Date) return false;
        if (filters.exitPeriod.startsWith('Q')) {
          if (getExitQuarter(r.Exit_Date) !== filters.exitPeriod) return false;
        } else {
          if (!r.Exit_Date.startsWith(filters.exitPeriod)) return false;
        }
      }
    }
    return true;
  });
}

export function getTenureBand(years: number): string {
  if (years < 1) return '<1 yr';
  if (years < 2) return '1-2 yrs';
  if (years < 5) return '2-5 yrs';
  return '5+ yrs';
}

export function getPromotionBand(years: number): string {
  if (years <= 1) return '0-1 yrs';
  if (years <= 3) return '2-3 yrs';
  return '4+ yrs';
}

export function getCommuteBand(minutes: number): string {
  if (minutes <= 20) return '0-20 min';
  if (minutes <= 40) return '21-40 min';
  if (minutes <= 60) return '41-60 min';
  return '60+ min';
}

export function getTrainingBand(hours: number): string {
  if (hours < 15) return '<15 hrs';
  if (hours <= 30) return '15-30 hrs';
  if (hours <= 50) return '31-50 hrs';
  return '50+ hrs';
}

export function getAgeBand(age: number): string {
  if (age < 26) return '<26';
  if (age <= 35) return '26-35';
  if (age <= 45) return '36-45';
  return '46+';
}

export function isStrongPerformer(r: EmployeeRecord): boolean {
  return r.Performance_Rating === 4 || r.Performance_Rating === 5;
}

export function computeQuartileBounds(values: number[]): [number, number, number] {
  if (values.length === 0) return [0, 0, 0];
  const sorted = [...values].sort((a, b) => a - b);
  const q = (p: number) => {
    const idx = (sorted.length - 1) * p;
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  };
  return [q(0.25), q(0.5), q(0.75)];
}

export function getQuartileLabel(val: number, bounds: [number, number, number]): string {
  if (val <= bounds[0]) return 'Q1 (Lowest 25%)';
  if (val <= bounds[1]) return 'Q2 (25-50%)';
  if (val <= bounds[2]) return 'Q3 (50-75%)';
  return 'Q4 (Top 25%)';
}

export interface KPISummary {
  headcount: number;
  exits: number;
  attritionRate: number;
  voluntaryExits: number;
  involuntaryExits: number;
  voluntaryAttritionRate: number;
  voluntarySharePct: number;
  avgLeaverTenure: number;
  earlyAttritionPct: number;
  strongPerformerCount: number;
  strongPerformerExits: number;
  strongPerformerAttritionRate: number;
  otherPerformerAttritionRate: number;
  avgJobSatLeavers: number;
  avgJobSatStayers: number;
  avgLeaverCTC: number;
  estimatedCostLakh: number;
}

export function computeKPIs(records: EmployeeRecord[], replacementCostPct: number): KPISummary {
  const headcount = records.length;
  const leavers = records.filter((r) => r.Attrition === 'Yes');
  const stayers = records.filter((r) => r.Attrition === 'No');
  const exits = leavers.length;

  const attritionRate = headcount > 0 ? (exits / headcount) * 100 : 0;
  const voluntaryExits = leavers.filter((r) => r.Exit_Type === 'Voluntary').length;
  const involuntaryExits = leavers.filter((r) => r.Exit_Type === 'Involuntary').length;
  const voluntaryAttritionRate = headcount > 0 ? (voluntaryExits / headcount) * 100 : 0;
  const voluntarySharePct = exits > 0 ? (voluntaryExits / exits) * 100 : 0;

  const avgLeaverTenure =
    exits > 0 ? leavers.reduce((s, r) => s + r.Tenure_Years, 0) / exits : 0;

  const earlyLeavers = leavers.filter((r) => r.Tenure_Years < 1).length;
  const earlyAttritionPct = exits > 0 ? (earlyLeavers / exits) * 100 : 0;

  const strongAll = records.filter(isStrongPerformer);
  const strongExits = strongAll.filter((r) => r.Attrition === 'Yes').length;
  const strongPerformerAttritionRate =
    strongAll.length > 0 ? (strongExits / strongAll.length) * 100 : 0;

  const otherAll = records.filter((r) => !isStrongPerformer(r));
  const otherExits = otherAll.filter((r) => r.Attrition === 'Yes').length;
  const otherPerformerAttritionRate =
    otherAll.length > 0 ? (otherExits / otherAll.length) * 100 : 0;

  const avgJobSatLeavers =
    exits > 0 ? leavers.reduce((s, r) => s + r.Job_Satisfaction, 0) / exits : 0;
  const avgJobSatStayers =
    stayers.length > 0
      ? stayers.reduce((s, r) => s + r.Job_Satisfaction, 0) / stayers.length
      : 0;

  const avgLeaverCTC =
    exits > 0 ? leavers.reduce((s, r) => s + r.Annual_CTC_Lakh, 0) / exits : 0;
  const estimatedCostLakh = exits * avgLeaverCTC * (replacementCostPct / 100);

  return {
    headcount,
    exits,
    attritionRate,
    voluntaryExits,
    involuntaryExits,
    voluntaryAttritionRate,
    voluntarySharePct,
    avgLeaverTenure,
    earlyAttritionPct,
    strongPerformerCount: strongAll.length,
    strongPerformerExits: strongExits,
    strongPerformerAttritionRate,
    otherPerformerAttritionRate,
    avgJobSatLeavers,
    avgJobSatStayers,
    avgLeaverCTC,
    estimatedCostLakh,
  };
}

export interface GroupRate {
  label: string;
  headcount: number;
  exits: number;
  rate: number;
  smallSample: boolean;
}

export function computeGroupRates(
  records: EmployeeRecord[],
  keyFn: (r: EmployeeRecord) => string,
  sortBy: 'rate-desc' | 'ordered',
  orderedLabels?: string[]
): GroupRate[] {
  const map = new Map<string, { headcount: number; exits: number }>();
  if (orderedLabels) {
    for (const lbl of orderedLabels) {
      map.set(lbl, { headcount: 0, exits: 0 });
    }
  }
  for (const r of records) {
    const k = keyFn(r);
    const cur = map.get(k) ?? { headcount: 0, exits: 0 };
    cur.headcount += 1;
    if (r.Attrition === 'Yes') cur.exits += 1;
    map.set(k, cur);
  }

  const out: GroupRate[] = [];
  for (const [label, v] of map.entries()) {
    if (v.headcount === 0 && !orderedLabels) continue;
    out.push({
      label,
      headcount: v.headcount,
      exits: v.exits,
      rate: v.headcount > 0 ? (v.exits / v.headcount) * 100 : 0,
      smallSample: v.headcount > 0 && v.headcount < 10,
    });
  }

  if (sortBy === 'rate-desc') {
    out.sort((a, b) => b.rate - a.rate || b.exits - a.exits);
  }
  return out;
}

export interface DriverDefinition {
  id: string;
  label: string;
  orderedBands?: string[];
  getBand: (r: EmployeeRecord, payBounds: [number, number, number]) => string;
}

export const DRIVER_DEFINITIONS: DriverDefinition[] = [
  {
    id: 'Overtime',
    label: 'Overtime',
    orderedBands: ['No', 'Yes'],
    getBand: (r) => r.Overtime,
  },
  {
    id: 'Job_Satisfaction',
    label: 'Job Satisfaction',
    orderedBands: ['1', '2', '3', '4', '5'],
    getBand: (r) => String(r.Job_Satisfaction),
  },
  {
    id: 'Work_Life_Balance',
    label: 'Work-Life Balance',
    orderedBands: ['1', '2', '3', '4', '5'],
    getBand: (r) => String(r.Work_Life_Balance),
  },
  {
    id: 'Manager_Rating',
    label: 'Manager Rating',
    orderedBands: ['1', '2', '3', '4', '5'],
    getBand: (r) => String(r.Manager_Rating),
  },
  {
    id: 'Years_Since_Promotion',
    label: 'Years Since Promotion',
    orderedBands: ['0-1 yrs', '2-3 yrs', '4+ yrs'],
    getBand: (r) => getPromotionBand(r.Years_Since_Promotion),
  },
  {
    id: 'Tenure',
    label: 'Tenure Band',
    orderedBands: ['<1 yr', '1-2 yrs', '2-5 yrs', '5+ yrs'],
    getBand: (r) => getTenureBand(r.Tenure_Years),
  },
  {
    id: 'Pay_Band',
    label: 'Pay Band (CTC Quartile)',
    orderedBands: ['Q1 (Lowest 25%)', 'Q2 (25-50%)', 'Q3 (50-75%)', 'Q4 (Top 25%)'],
    getBand: (r, bounds) => getQuartileLabel(r.Annual_CTC_Lakh, bounds),
  },
  {
    id: 'Commute',
    label: 'Commute Band',
    orderedBands: ['0-20 min', '21-40 min', '41-60 min', '60+ min'],
    getBand: (r) => getCommuteBand(r.Commute_Minutes),
  },
  {
    id: 'Work_Mode',
    label: 'Work Mode',
    orderedBands: ['Remote', 'Hybrid', 'Onsite'],
    getBand: (r) => r.Work_Mode,
  },
  {
    id: 'Training_Hours',
    label: 'Training Hours Band',
    orderedBands: ['<15 hrs', '15-30 hrs', '31-50 hrs', '50+ hrs'],
    getBand: (r) => getTrainingBand(r.Training_Hours),
  },
];

export interface DriverGapSummary {
  id: string;
  label: string;
  gapPP: number;
  worstBand: string;
  worstRate: number;
  bestBand: string;
  bestRate: number;
  smallSampleInvolved: boolean;
}

export function computeDriverGaps(records: EmployeeRecord[]): DriverGapSummary[] {
  const bounds = computeQuartileBounds(records.map((r) => r.Annual_CTC_Lakh));
  const results: DriverGapSummary[] = [];

  for (const drv of DRIVER_DEFINITIONS) {
    const groups = computeGroupRates(
      records,
      (r) => drv.getBand(r, bounds),
      'ordered',
      drv.orderedBands
    ).filter((g) => g.headcount > 0);

    if (groups.length < 2) {
      results.push({
        id: drv.id,
        label: drv.label,
        gapPP: 0,
        worstBand: groups[0]?.label ?? '-',
        worstRate: groups[0]?.rate ?? 0,
        bestBand: groups[0]?.label ?? '-',
        bestRate: groups[0]?.rate ?? 0,
        smallSampleInvolved: groups.some((g) => g.smallSample),
      });
      continue;
    }

    const sorted = [...groups].sort((a, b) => b.rate - a.rate);
    const worst = sorted[0];
    const best = sorted[sorted.length - 1];
    results.push({
      id: drv.id,
      label: drv.label,
      gapPP: worst.rate - best.rate,
      worstBand: worst.label,
      worstRate: worst.rate,
      bestBand: best.label,
      bestRate: best.rate,
      smallSampleInvolved: worst.smallSample || best.smallSample,
    });
  }

  return results.sort((a, b) => b.gapPP - a.gapPP);
}

export interface SegmentWatchlistRow {
  segmentKey: string;
  department: string;
  jobLevel: string;
  location: string;
  headcount: number;
  exits: number;
  rate: number;
  avgCTC: number;
  topExitReason: string;
  mainDriver: string;
  smallSample: boolean;
}

export function computeWatchlist(records: EmployeeRecord[], limit = 10): SegmentWatchlistRow[] {
  const map = new Map<string, EmployeeRecord[]>();
  for (const r of records) {
    const key = `${r.Department} · ${r.Job_Level} · ${r.Location}`;
    const arr = map.get(key);
    if (arr) arr.push(r);
    else map.set(key, [r]);
  }

  const rows: SegmentWatchlistRow[] = [];
  for (const [segmentKey, segRecords] of map.entries()) {
    const leavers = segRecords.filter((r) => r.Attrition === 'Yes');
    if (leavers.length === 0) continue;

    const headcount = segRecords.length;
    const exits = leavers.length;
    const rate = (exits / headcount) * 100;
    const avgCTC = leavers.reduce((s, r) => s + r.Annual_CTC_Lakh, 0) / exits;

    // Top exit reason
    const reasonCounts = new Map<string, number>();
    for (const l of leavers) {
      const rsn = l.Exit_Reason || 'Unspecified';
      reasonCounts.set(rsn, (reasonCounts.get(rsn) ?? 0) + 1);
    }
    const topExitReason = [...reasonCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '-';

    // Main associated driver inside this segment (or dominant condition among leavers)
    const driverCandidates: Array<[string, number]> = [
      [
        'Overtime = Yes',
        leavers.filter((r) => r.Overtime === 'Yes').length / exits,
      ],
      [
        'Low WLB (1-2)',
        leavers.filter((r) => r.Work_Life_Balance <= 2).length / exits,
      ],
      [
        'Low Job Sat (1-2)',
        leavers.filter((r) => r.Job_Satisfaction <= 2).length / exits,
      ],
      [
        'Low Manager Rating (1-2)',
        leavers.filter((r) => r.Manager_Rating <= 2).length / exits,
      ],
      [
        'Promotion Gap 3+ yrs',
        leavers.filter((r) => r.Years_Since_Promotion >= 3).length / exits,
      ],
      [
        'Early Tenure (<1 yr)',
        leavers.filter((r) => r.Tenure_Years < 1).length / exits,
      ],
    ];
    driverCandidates.sort((a, b) => b[1] - a[1]);
    const mainDriver = `${driverCandidates[0][0]} (${Math.round(driverCandidates[0][1] * 100)}% of exits)`;

    rows.push({
      segmentKey,
      department: segRecords[0].Department,
      jobLevel: segRecords[0].Job_Level,
      location: segRecords[0].Location,
      headcount,
      exits,
      rate,
      avgCTC,
      topExitReason,
      mainDriver,
      smallSample: headcount < 10,
    });
  }

  return rows
    .sort((a, b) => {
      if (a.smallSample !== b.smallSample) return a.smallSample ? 1 : -1;
      return b.rate - a.rate || b.exits - a.exits;
    })
    .slice(0, limit);
}

export interface ActionItem {
  targetSegment: string;
  evidence: string;
  step: string;
  successMeasure: string;
  ownerRole: string;
  smallSample: boolean;
}

export interface StoryDeskOutput {
  headline: string;
  contextBullets: string[];
  insightBullets: string[];
  actions: ActionItem[];
  topTargetSegment: SegmentWatchlistRow | null;
}

export function buildStoryDesk(
  records: EmployeeRecord[],
  replacementCostPct: number
): StoryDeskOutput {
  const kpis = computeKPIs(records, replacementCostPct);
  if (kpis.headcount === 0) {
    return {
      headline: 'No employees match the current filters.',
      contextBullets: ['Adjust or reset filters to view attrition metrics and recommendations.'],
      insightBullets: ['Zero records selected; no associations can be computed.'],
      actions: [],
      topTargetSegment: null,
    };
  }

  const deptRates = computeGroupRates(records, (r) => r.Department, 'rate-desc');
  const topDept = deptRates[0];
  const watchlist = computeWatchlist(records, 10);
  const robustWatchlist = watchlist.filter((w) => !w.smallSample);
  const topHotspots = (robustWatchlist.length >= 3 ? robustWatchlist : watchlist).slice(0, 3);
  const driverGaps = computeDriverGaps(records);
  const topDrivers = driverGaps.slice(0, 3);

  const headline =
    kpis.exits === 0
      ? `Zero exits recorded across ${kpis.headcount} selected employees.`
      : `${topDept.label} leads attrition at ${topDept.rate.toFixed(1)}% (${kpis.attritionRate.toFixed(1)}% selection average), most strongly associated with ${topDrivers[0]?.label ?? 'workplace factors'}.`;

  const contextBullets = [
    `Selection covers ${kpis.headcount.toLocaleString()} employees with ${kpis.exits.toLocaleString()} exits (${kpis.attritionRate.toFixed(1)}% attrition rate).`,
    `${kpis.voluntaryExits} exits (${kpis.voluntarySharePct.toFixed(0)}%) were voluntary (${kpis.voluntaryAttritionRate.toFixed(1)}% voluntary attrition rate), while ${kpis.involuntaryExits} were involuntary.`,
    `Estimated replacement cost is INR ${kpis.estimatedCostLakh.toFixed(1)} lakh assuming ${replacementCostPct}% of leaver CTC (average leaver CTC: INR ${kpis.avgLeaverCTC.toFixed(1)} lakh).`,
  ];

  const hotspotText =
    topHotspots.length > 0
      ? topHotspots
          .map(
            (h) =>
              `${h.segmentKey} (${h.rate.toFixed(1)}%, ${h.exits}/${h.headcount}${h.smallSample ? ' — small sample, read with caution' : ''})`
          )
          .join('; ')
      : 'No exit hotspots in the current filter.';

  const driverText =
    topDrivers.length > 0
      ? topDrivers
          .map(
            (d) =>
              `${d.label} (${d.gapPP.toFixed(1)} pp gap: ${d.worstBand} at ${d.worstRate.toFixed(1)}% vs ${d.bestBand} at ${d.bestRate.toFixed(1)}%)`
          )
          .join('; ')
      : 'Insufficient variation to rank drivers.';

  const strongGap = kpis.strongPerformerAttritionRate - kpis.otherPerformerAttritionRate;
  const strongInsight = `Strong performers (rating 4-5) show ${kpis.strongPerformerAttritionRate.toFixed(1)}% attrition (${kpis.strongPerformerExits} exits) compared with ${kpis.otherPerformerAttritionRate.toFixed(1)}% for all other staff (${strongGap >= 0 ? '+' : ''}${strongGap.toFixed(1)} pp difference).`;

  const insightBullets = [
    `Top hotspot segments: ${hotspotText}.`,
    `Top factors associated with attrition (by worst-to-best band gap): ${driverText}.`,
    strongInsight,
  ];

  const stepForReason = (reason: string, driver: string): string => {
    if (reason.includes('Burnout') || driver.includes('Overtime') || driver.includes('WLB')) {
      return 'Cap recurring overtime via shift rebalancing, add peak-week backfill, and enforce 48-hour recovery blocks.';
    }
    if (reason.includes('Growth') || driver.includes('Promotion')) {
      return 'Run a 90-day career-path and promotion-readiness calibration for tenure 2+ yr staff with clear milestone criteria.';
    }
    if (reason.includes('Compensation')) {
      return 'Benchmark bottom-quartile pay bands within this level against market medians and fund targeted retention adjustments.';
    }
    if (reason.includes('Manager') || driver.includes('Manager')) {
      return 'Launch skip-level listening circles and targeted manager coaching for teams scoring 1-2 on manager ratings.';
    }
    if (reason.includes('Commute') || driver.includes('Early')) {
      return 'Introduce structured 30-60-90 day onboarding check-ins and flexible hybrid scheduling for high-commute hubs.';
    }
    return 'Hold structured stay interviews with at-risk cohorts and track action closure in bi-weekly people reviews.';
  };

  const actions: ActionItem[] = topHotspots.slice(0, 3).map((seg, idx) => {
    const targetRate = Math.max(5, Math.round(seg.rate * 0.7));
    const ownerRole =
      idx === 0
        ? `${seg.department} Head & Senior HRBP`
        : idx === 1
          ? `${seg.location} Site Lead & HRBP`
          : `Total Rewards Lead & ${seg.department} Manager`;

    return {
      targetSegment: seg.segmentKey,
      evidence: `${seg.rate.toFixed(1)}% attrition (${seg.exits} of ${seg.headcount} employees) · Top exit reason: ${seg.topExitReason}${seg.smallSample ? ' · Small sample (<10), read with caution' : ''}`,
      step: stepForReason(seg.topExitReason, seg.mainDriver),
      successMeasure: `Bring segment attrition below ${targetRate}% and lift stay-survey sentiment within 2 quarters.`,
      ownerRole,
      smallSample: seg.smallSample,
    };
  });

  // Pad to 3 actions if fewer than 3 hotspots exist in a narrow filter
  while (actions.length < 3 && kpis.exits > 0) {
    const drv = topDrivers[actions.length] ?? topDrivers[0];
    actions.push({
      targetSegment: `${topDept.label} (All Levels)`,
      evidence: `${drv ? `${drv.label} shows a ${drv.gapPP.toFixed(1)} pp gap (${drv.worstBand}: ${drv.worstRate.toFixed(1)}%)` : `${kpis.exits} exits across ${kpis.headcount} employees`}`,
      step: stepForReason('', drv?.label ?? ''),
      successMeasure: `Narrow ${drv?.label ?? 'driver'} band gap by at least 30% over the next 2 quarters.`,
      ownerRole: `${topDept.label} HRBP & People Analytics`,
      smallSample: kpis.headcount < 10,
    });
  }

  return {
    headline,
    contextBullets,
    insightBullets,
    actions: actions.slice(0, 3),
    topTargetSegment: topHotspots[0] ?? null,
  };
}

export function validateUploadedRows(rawRows: Record<string, unknown>[]): {
  valid: boolean;
  missingColumns: string[];
  records: EmployeeRecord[];
  error?: string;
} {
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return {
      valid: false,
      missingColumns: [],
      records: [],
      error: 'The uploaded file has no data rows.',
    };
  }
  const firstKeys = new Set(Object.keys(rawRows[0]).map((k) => k.trim()));
  const missingColumns = REQUIRED_COLUMNS.filter((col) => !firstKeys.has(col));
  if (missingColumns.length > 0) {
    return {
      valid: false,
      missingColumns,
      records: [],
      error: `Missing required columns: ${missingColumns.join(', ')}`,
    };
  }

  const records: EmployeeRecord[] = rawRows.map((row, idx) => {
    const attRaw = String(row['Attrition'] ?? 'No').trim();
    const Attrition: 'Yes' | 'No' = attRaw.toLowerCase() === 'yes' ? 'Yes' : 'No';
    const otRaw = String(row['Overtime'] ?? 'No').trim();
    const Overtime: 'Yes' | 'No' = otRaw.toLowerCase() === 'yes' ? 'Yes' : 'No';
    const exitTypeRaw = String(row['Exit_Type'] ?? '').trim();
    const Exit_Type: 'Voluntary' | 'Involuntary' | '' =
      Attrition === 'Yes'
        ? exitTypeRaw.toLowerCase() === 'involuntary'
          ? 'Involuntary'
          : 'Voluntary'
        : '';

    return {
      Employee_ID: String(row['Employee_ID'] ?? `ROW${idx + 1}`).trim(),
      Department: String(row['Department'] ?? 'Unknown').trim(),
      Job_Level: String(row['Job_Level'] ?? 'Associate').trim(),
      Location: String(row['Location'] ?? 'Unknown').trim(),
      Gender: String(row['Gender'] ?? 'Unspecified').trim(),
      Age: Number(row['Age']) || 30,
      Tenure_Years: Number(row['Tenure_Years']) || 0,
      Annual_CTC_Lakh: Number(row['Annual_CTC_Lakh']) || 10,
      Work_Mode: String(row['Work_Mode'] ?? 'Hybrid').trim(),
      Commute_Minutes: Number(row['Commute_Minutes']) || 0,
      Overtime,
      Job_Satisfaction: Number(row['Job_Satisfaction']) || 3,
      Work_Life_Balance: Number(row['Work_Life_Balance']) || 3,
      Manager_Rating: Number(row['Manager_Rating']) || 3,
      Performance_Rating: Number(row['Performance_Rating']) || 3,
      Years_Since_Promotion: Number(row['Years_Since_Promotion']) || 0,
      Training_Hours: Number(row['Training_Hours']) || 0,
      Attrition,
      Exit_Date: Attrition === 'Yes' ? String(row['Exit_Date'] ?? '').slice(0, 10) : '',
      Exit_Type,
      Exit_Reason: Attrition === 'Yes' ? String(row['Exit_Reason'] ?? 'Unspecified').trim() : '',
    };
  });

  return { valid: true, missingColumns: [], records };
}
