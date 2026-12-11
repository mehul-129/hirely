import test from 'node:test';
import assert from 'node:assert/strict';
import { generateBuiltinDataset, REQUIRED_COLUMNS } from './dataset';
import {
  DEFAULT_FILTERS,
  buildStoryDesk,
  computeDriverGaps,
  computeKPIs,
  computeWatchlist,
  filterRecords,
  getCommuteBand,
  getPromotionBand,
  getTenureBand,
  validateUploadedRows,
} from './analytics';

test('builtin dataset has exactly 1,200 records with valid schema and exit date range', () => {
  const data = generateBuiltinDataset();
  assert.equal(data.length, 1200);

  const exits = data.filter((r) => r.Attrition === 'Yes');
  assert.ok(exits.length > 100 && exits.length < 400, `Unexpected exit count: ${exits.length}`);

  for (const r of data) {
    for (const col of REQUIRED_COLUMNS) {
      assert.ok(col in r, `Missing col ${col}`);
    }
    if (r.Attrition === 'Yes') {
      assert.ok(
        r.Exit_Date >= '2025-04-01' && r.Exit_Date <= '2026-03-31',
        `Exit date out of range: ${r.Exit_Date}`
      );
      assert.ok(r.Exit_Type === 'Voluntary' || r.Exit_Type === 'Involuntary');
      assert.ok(r.Exit_Reason.length > 0);
    } else {
      assert.equal(r.Exit_Date, '');
      assert.equal(r.Exit_Type, '');
      assert.equal(r.Exit_Reason, '');
    }
  }
});

test('derived bands map values into expected buckets', () => {
  assert.equal(getTenureBand(0.5), '<1 yr');
  assert.equal(getTenureBand(1.5), '1-2 yrs');
  assert.equal(getTenureBand(3.2), '2-5 yrs');
  assert.equal(getTenureBand(5.0), '5+ yrs');

  assert.equal(getPromotionBand(0), '0-1 yrs');
  assert.equal(getPromotionBand(2), '2-3 yrs');
  assert.equal(getPromotionBand(4), '4+ yrs');

  assert.equal(getCommuteBand(0), '0-20 min');
  assert.equal(getCommuteBand(35), '21-40 min');
  assert.equal(getCommuteBand(55), '41-60 min');
  assert.equal(getCommuteBand(75), '60+ min');
});

test('filtering, KPI math, replacement cost slider, and empty handling work accurately', () => {
  const data = generateBuiltinDataset();
  const kpi50 = computeKPIs(data, 50);
  const kpi100 = computeKPIs(data, 100);
  assert.equal(kpi50.headcount, 1200);
  assert.ok(Math.abs(kpi100.estimatedCostLakh - kpi50.estimatedCostLakh * 2) < 0.01);

  const salesOnly = filterRecords(data, { ...DEFAULT_FILTERS, department: 'Sales' });
  assert.ok(salesOnly.length > 0 && salesOnly.length < 1200);
  assert.ok(salesOnly.every((r) => r.Department === 'Sales'));

  const q1Filtered = filterRecords(data, { ...DEFAULT_FILTERS, exitPeriod: 'Q1' });
  const q1Exits = q1Filtered.filter((r) => r.Attrition === 'Yes');
  assert.ok(q1Exits.every((r) => r.Exit_Date >= '2025-04-01' && r.Exit_Date <= '2025-06-30'));

  const empty = filterRecords(data, { ...DEFAULT_FILTERS, department: 'NonExistentDept' });
  const emptyKpi = computeKPIs(empty, 50);
  assert.equal(emptyKpi.headcount, 0);
  assert.equal(emptyKpi.attritionRate, 0);
  assert.equal(emptyKpi.estimatedCostLakh, 0);
});

test('driver gaps, watchlist, and rule-based story desk produce consistent outputs', () => {
  const data = generateBuiltinDataset();
  const gaps = computeDriverGaps(data);
  assert.equal(gaps.length, 10);
  assert.ok(gaps[0].gapPP >= gaps[gaps.length - 1].gapPP);

  const watchlist = computeWatchlist(data, 10);
  assert.equal(watchlist.length, 10);
  assert.ok(!watchlist[0].smallSample);
  assert.ok(watchlist[0].rate >= watchlist[1].rate);

  const story = buildStoryDesk(data, 50);
  assert.equal(story.actions.length, 3);
  assert.equal(story.contextBullets.length, 3);
  assert.equal(story.insightBullets.length, 3);
  assert.ok(!story.insightBullets.join(' ').toLowerCase().includes('causes'));
});

test('upload validation catches missing columns and normalizes valid rows', () => {
  const invalid = validateUploadedRows([{ Employee_ID: 'E1', Department: 'Sales' }]);
  assert.equal(invalid.valid, false);
  assert.ok(invalid.missingColumns.includes('Attrition'));

  const validRow: Record<string, unknown> = {};
  for (const c of REQUIRED_COLUMNS) validRow[c] = '';
  validRow['Employee_ID'] = 'E100';
  validRow['Department'] = 'Engineering';
  validRow['Job_Level'] = 'Senior';
  validRow['Location'] = 'Bengaluru';
  validRow['Gender'] = 'Female';
  validRow['Age'] = 29;
  validRow['Tenure_Years'] = 2.4;
  validRow['Annual_CTC_Lakh'] = 18.5;
  validRow['Work_Mode'] = 'Hybrid';
  validRow['Commute_Minutes'] = 35;
  validRow['Overtime'] = 'Yes';
  validRow['Job_Satisfaction'] = 2;
  validRow['Work_Life_Balance'] = 2;
  validRow['Manager_Rating'] = 3;
  validRow['Performance_Rating'] = 5;
  validRow['Years_Since_Promotion'] = 3;
  validRow['Training_Hours'] = 20;
  validRow['Attrition'] = 'Yes';
  validRow['Exit_Date'] = '2025-09-12';
  validRow['Exit_Type'] = 'Voluntary';
  validRow['Exit_Reason'] = 'Workload & Burnout';

  const ok = validateUploadedRows([validRow]);
  assert.equal(ok.valid, true);
  assert.equal(ok.records.length, 1);
  assert.equal(ok.records[0].Performance_Rating, 5);
});
