export interface EmployeeRecord {
  Employee_ID: string;
  Department: string;
  Job_Level: string;
  Location: string;
  Gender: string;
  Age: number;
  Tenure_Years: number;
  Annual_CTC_Lakh: number;
  Work_Mode: string;
  Commute_Minutes: number;
  Overtime: 'Yes' | 'No';
  Job_Satisfaction: number;
  Work_Life_Balance: number;
  Manager_Rating: number;
  Performance_Rating: number;
  Years_Since_Promotion: number;
  Training_Hours: number;
  Attrition: 'Yes' | 'No';
  Exit_Date: string;
  Exit_Type: 'Voluntary' | 'Involuntary' | '';
  Exit_Reason: string;
}

export const REQUIRED_COLUMNS: (keyof EmployeeRecord)[] = [
  'Employee_ID',
  'Department',
  'Job_Level',
  'Location',
  'Gender',
  'Age',
  'Tenure_Years',
  'Annual_CTC_Lakh',
  'Work_Mode',
  'Commute_Minutes',
  'Overtime',
  'Job_Satisfaction',
  'Work_Life_Balance',
  'Manager_Rating',
  'Performance_Rating',
  'Years_Since_Promotion',
  'Training_Hours',
  'Attrition',
  'Exit_Date',
  'Exit_Type',
  'Exit_Reason',
];

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(rng: () => number, items: Array<[T, number]>): T {
  const total = items.reduce((sum, [, w]) => sum + w, 0);
  let r = rng() * total;
  for (const [val, w] of items) {
    r -= w;
    if (r <= 0) return val;
  }
  return items[items.length - 1][0];
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function generateBuiltinDataset(): EmployeeRecord[] {
  const rng = createRng(20250401);
  const records: EmployeeRecord[] = [];

  const departments: Array<[string, number]> = [
    ['Engineering', 0.25],
    ['Sales', 0.20],
    ['Operations', 0.18],
    ['Customer Success', 0.14],
    ['Product', 0.09],
    ['Finance', 0.08],
    ['People & HR', 0.06],
  ];

  const jobLevels: Array<[string, number]> = [
    ['Associate', 0.34],
    ['Senior', 0.31],
    ['Lead', 0.18],
    ['Manager', 0.12],
    ['Director', 0.05],
  ];

  const locations: Array<[string, number]> = [
    ['Bengaluru', 0.32],
    ['Mumbai', 0.22],
    ['Hyderabad', 0.18],
    ['Pune', 0.15],
    ['Delhi NCR', 0.13],
  ];

  const genders: Array<[string, number]> = [
    ['Male', 0.54],
    ['Female', 0.44],
    ['Non-Binary', 0.02],
  ];

  const levelBaseCTC: Record<string, [number, number]> = {
    Associate: [5.5, 11.5],
    Senior: [12.0, 21.0],
    Lead: [21.5, 32.0],
    Manager: [30.0, 44.0],
    Director: [45.0, 68.0],
  };

  const levelBaseAge: Record<string, [number, number]> = {
    Associate: [22, 29],
    Senior: [26, 36],
    Lead: [29, 41],
    Manager: [32, 47],
    Director: [37, 56],
  };

  // Monthly exit weights (Apr 2025 -> Mar 2026) with post-appraisal spike in May-Jun and Jan-Feb
  const months: Array<[string, number]> = [
    ['2025-04', 0.07],
    ['2025-05', 0.11],
    ['2025-06', 0.12],
    ['2025-07', 0.08],
    ['2025-08', 0.07],
    ['2025-09', 0.08],
    ['2025-10', 0.07],
    ['2025-11', 0.06],
    ['2025-12', 0.06],
    ['2026-01', 0.10],
    ['2026-02', 0.10],
    ['2026-03', 0.08],
  ];

  for (let i = 1; i <= 1200; i++) {
    const Employee_ID = `EMP${String(i).padStart(4, '0')}`;
    const Department = pickWeighted(rng, departments);
    const Job_Level = pickWeighted(rng, jobLevels);
    const Location = pickWeighted(rng, locations);
    const Gender = pickWeighted(rng, genders);

    const [minAge, maxAge] = levelBaseAge[Job_Level];
    const Age = Math.round(minAge + rng() * (maxAge - minAge));

    // Tenure skewed realistic by level
    let maxTenure = Job_Level === 'Associate' ? 3.5 : Job_Level === 'Senior' ? 6.5 : 12.0;
    const rawTenure = Math.pow(rng(), 1.35) * maxTenure + 0.15;
    const Tenure_Years = Math.round(clamp(rawTenure, 0.2, 14.0) * 10) / 10;

    // CTC within level + dept premium
    const [ctcMin, ctcMax] = levelBaseCTC[Job_Level];
    const deptMult =
      Department === 'Engineering' || Department === 'Product'
        ? 1.12
        : Department === 'Sales'
          ? 1.04
          : Department === 'Operations'
            ? 0.92
            : 1.0;
    const Annual_CTC_Lakh =
      Math.round((ctcMin + rng() * (ctcMax - ctcMin)) * deptMult * 10) / 10;

    const Work_Mode =
      Department === 'Operations'
        ? pickWeighted(rng, [['Onsite', 0.68], ['Hybrid', 0.26], ['Remote', 0.06]])
        : Department === 'Sales'
          ? pickWeighted(rng, [['Onsite', 0.52], ['Hybrid', 0.38], ['Remote', 0.10]])
          : pickWeighted(rng, [['Hybrid', 0.54], ['Remote', 0.26], ['Onsite', 0.20]]);

    const Commute_Minutes =
      Work_Mode === 'Remote'
        ? 0
        : Location === 'Bengaluru' || Location === 'Mumbai'
          ? Math.round(25 + rng() * 68)
          : Math.round(12 + rng() * 52);

    const Overtime: 'Yes' | 'No' =
      Department === 'Sales'
        ? rng() < 0.44
          ? 'Yes'
          : 'No'
        : Department === 'Operations'
          ? rng() < 0.41
            ? 'Yes'
            : 'No'
          : Department === 'Customer Success'
            ? rng() < 0.34
              ? 'Yes'
              : 'No'
            : rng() < 0.22
              ? 'Yes'
              : 'No';

    const Work_Life_Balance = clamp(
      Math.round(
        (Overtime === 'Yes' ? 2.2 : 3.7) + (Work_Mode === 'Remote' ? 0.5 : 0) + (rng() - 0.5) * 2.4
      ),
      1,
      5
    );

    const Manager_Rating = clamp(
      Math.round(
        (Department === 'Sales' && Job_Level === 'Associate' ? 2.7 : 3.5) + (rng() - 0.48) * 2.5
      ),
      1,
      5
    );

    const Job_Satisfaction = clamp(
      Math.round(
        2.1 +
          (Work_Life_Balance >= 4 ? 0.9 : Work_Life_Balance <= 2 ? -0.7 : 0.2) +
          (Manager_Rating >= 4 ? 0.7 : Manager_Rating <= 2 ? -0.6 : 0.1) +
          (rng() - 0.5) * 1.8
      ),
      1,
      5
    );

    const Performance_Rating = pickWeighted(rng, [
      [1, 0.04],
      [2, 0.12],
      [3, 0.48],
      [4, 0.26],
      [5, 0.10],
    ]);

    const Years_Since_Promotion = clamp(
      Math.round(
        Math.min(Tenure_Years, rng() * (Performance_Rating >= 4 ? 4.8 : 5.5))
      ),
      0,
      7
    );

    const Training_Hours = Math.round(6 + rng() * 64);

    // Attrition probability model (grounded, multi-factor, realistic ~18.5% overall)
    let risk = 0.035;
    if (Department === 'Sales') risk += 0.085;
    if (Department === 'Operations') risk += 0.065;
    if (Department === 'Customer Success') risk += 0.04;
    if (Department === 'Engineering' && Job_Level === 'Senior') risk += 0.025;

    if (Job_Level === 'Associate') risk += 0.055;
    if (Job_Level === 'Senior') risk += 0.02;
    if (Job_Level === 'Director') risk -= 0.02;

    if (Location === 'Bengaluru') risk += 0.02;
    if (Location === 'Mumbai') risk += 0.015;

    if (Overtime === 'Yes') risk += 0.095;
    if (Work_Life_Balance <= 2) risk += 0.075;
    else if (Work_Life_Balance >= 4) risk -= 0.025;

    if (Job_Satisfaction <= 2) risk += 0.085;
    else if (Job_Satisfaction >= 4) risk -= 0.03;

    if (Manager_Rating <= 2) risk += 0.075;
    else if (Manager_Rating >= 4) risk -= 0.02;

    if (Years_Since_Promotion >= 4) risk += 0.07;
    if (Tenure_Years < 1.0) risk += 0.065;
    if (Commute_Minutes >= 60 && Work_Mode === 'Onsite') risk += 0.045;

    // Lower pay within level nudges attrition slightly
    const levelMid = (ctcMin + ctcMax) / 2;
    if (Annual_CTC_Lakh < levelMid * 0.88) risk += 0.035;

    // Strong performers with high promotion gap or low manager score leave more
    if (Performance_Rating >= 4 && Years_Since_Promotion >= 3) risk += 0.065;
    if (Performance_Rating <= 2) risk += 0.045; // involuntary risk

    const finalProb = clamp(risk, 0.025, 0.62);
    const Attrition: 'Yes' | 'No' = rng() < finalProb ? 'Yes' : 'No';

    let Exit_Date = '';
    let Exit_Type: 'Voluntary' | 'Involuntary' | '' = '';
    let Exit_Reason = '';

    if (Attrition === 'Yes') {
      const ym = pickWeighted(rng, months);
      const day = Math.round(1 + rng() * 27);
      Exit_Date = `${ym}-${String(day).padStart(2, '0')}`;

      const involProb = Performance_Rating <= 2 ? 0.68 : Department === 'Operations' ? 0.24 : 0.16;
      Exit_Type = rng() < involProb ? 'Involuntary' : 'Voluntary';

      if (Exit_Type === 'Involuntary') {
        Exit_Reason =
          Performance_Rating <= 2
            ? rng() < 0.72
              ? 'Performance Separation'
              : 'Role Redundancy'
            : rng() < 0.65
              ? 'Role Redundancy'
              : 'Performance Separation';
      } else {
        const reasonWeights: Array<[string, number]> = [
          ['Better Compensation', Annual_CTC_Lakh < levelMid ? 0.34 : 0.22],
          ['Workload & Burnout', Overtime === 'Yes' || Work_Life_Balance <= 2 ? 0.34 : 0.12],
          ['Limited Career Growth', Years_Since_Promotion >= 3 || Performance_Rating >= 4 ? 0.30 : 0.15],
          ['Manager Relationship', Manager_Rating <= 2 ? 0.28 : 0.09],
          ['Commute & Flexibility', Commute_Minutes >= 55 && Work_Mode === 'Onsite' ? 0.22 : 0.06],
          ['Relocation / Personal', 0.09],
        ];
        Exit_Reason = pickWeighted(rng, reasonWeights);
      }
    }

    records.push({
      Employee_ID,
      Department,
      Job_Level,
      Location,
      Gender,
      Age,
      Tenure_Years,
      Annual_CTC_Lakh,
      Work_Mode,
      Commute_Minutes,
      Overtime,
      Job_Satisfaction,
      Work_Life_Balance,
      Manager_Rating,
      Performance_Rating,
      Years_Since_Promotion,
      Training_Hours,
      Attrition,
      Exit_Date,
      Exit_Type,
      Exit_Reason,
    });
  }

  return records;
}
