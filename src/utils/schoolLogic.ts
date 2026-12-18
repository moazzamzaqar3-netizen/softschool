import {
  ClassFeeConfig,
  DEFAULT_SCHOOL_CLASSES,
  ExamRecord,
  ExamTerm,
  FeeReceipt,
  Gender,
  GradeRule,
  HealthIssue,
  SchoolClass,
  SchoolDatabase,
  SchoolSettings,
  StaffMember,
  Student,
  SubjectGroupsConfig,
  SubjectMark,
  SystemHealthReport,
} from '../types/school';

export const SESSION_MONTHS = [
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
  'Jan',
  'Feb',
  'Mar',
] as const;

export const DEFAULT_GRADE_SCALE: GradeRule[] = [
  { grade: 'A1', minPercentage: 91, remark: 'Outstanding' },
  { grade: 'A2', minPercentage: 81, remark: 'Excellent' },
  { grade: 'B1', minPercentage: 71, remark: 'Very Good' },
  { grade: 'B2', minPercentage: 61, remark: 'Good' },
  { grade: 'C1', minPercentage: 51, remark: 'Satisfactory' },
  { grade: 'C2', minPercentage: 41, remark: 'Fair' },
  { grade: 'D', minPercentage: 33, remark: 'Needs Improvement' },
  { grade: 'E', minPercentage: 0, remark: 'Essential Repeat' },
];

export const DEFAULT_SUBJECTS_CONFIG: SubjectGroupsConfig = {
  prePrimary: ['Hindi', 'English', 'Maths', 'Urdu'],
  primaryAndUpper: [
    'Hindi',
    'English Reader',
    'Maths',
    'Urdu',
    'Science',
    'Social Science',
    'GK',
    'Drawing',
    'Computer',
    'English Grammar',
    'Hindi Grammar',
  ],
};

export function getTodayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentYearMonth(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatYearMonthLabel(yearMonth: string): string {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  if (!Number.isFinite(year) || monthIdx < 0 || monthIdx > 11) {
    return yearMonth;
  }
  return `${months[monthIdx]} ${year}`;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatOrdinalRank(rank: number | null): string {
  if (rank === null || rank < 1) return '—';
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

export function maskAadhaarInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  const last4 = digits.slice(-4);
  return `XXXX-XXXX-${last4.padStart(4, 'X')}`;
}

export function normalizeIndianPhoneForWhatsApp(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return null;
}

export function buildWhatsAppUrl(phone: string, message: string): string | null {
  const normalized = normalizeIndianPhoneForWhatsApp(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export interface AdmissionFormInput {
  name: string;
  fatherName: string;
  motherName: string;
  className: SchoolClass;
  phone: string;
  dob: string;
  address: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateAdmissionForm(input: AdmissionFormInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.name.trim() || input.name.trim().length < 2) {
    errors.name = 'Enter student full name (at least 2 characters).';
  }
  if (!input.fatherName.trim() || input.fatherName.trim().length < 2) {
    errors.fatherName = "Enter father's full name.";
  }
  if (!input.motherName.trim() || input.motherName.trim().length < 2) {
    errors.motherName = "Enter mother's full name.";
  }
  const cleanPhone = input.phone.replace(/\D/g, '');
  if (cleanPhone.length !== 10) {
    errors.phone = 'Enter a valid 10-digit parent mobile number.';
  }
  if (!input.dob.trim()) {
    errors.dob = 'Select date of birth.';
  }
  if (!input.address.trim() || input.address.trim().length < 4) {
    errors.address = 'Enter residential address.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface FeeCollectionInput {
  studentId: string;
  amount: number;
  monthLabel: string;
  date: string;
}

export function validateFeeCollection(input: FeeCollectionInput): ValidationResult {
  const errors: Record<string, string> = {};
  if (!input.studentId) {
    errors.studentId = 'Select a student.';
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    errors.amount = 'Enter a valid fee amount greater than ₹0.';
  }
  if (!input.monthLabel.trim()) {
    errors.monthLabel = 'Specify fee month or term.';
  }
  if (!input.date.trim()) {
    errors.date = 'Select payment date.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function usesOralWrittenSplit(className: SchoolClass): boolean {
  const normalized = className.trim().toLowerCase();
  return (
    normalized === 'nursery' ||
    normalized === 'lkg' ||
    normalized === 'ukg' ||
    normalized === 'class 1' ||
    normalized === 'class 2'
  );
}

export function getSubjectsForClass(
  className: SchoolClass,
  subjectsConfig: SubjectGroupsConfig = DEFAULT_SUBJECTS_CONFIG
): string[] {
  const normalized = className.trim().toLowerCase();
  if (normalized === 'nursery' || normalized === 'lkg' || normalized === 'ukg') {
    return subjectsConfig.prePrimary;
  }
  return subjectsConfig.primaryAndUpper;
}

export function calculateCbseGrade(
  percentage: number,
  gradeScale: GradeRule[] = DEFAULT_GRADE_SCALE
): { grade: string; remark: string } {
  const sorted = [...gradeScale].sort((a, b) => b.minPercentage - a.minPercentage);
  for (const rule of sorted) {
    if (percentage >= rule.minPercentage) {
      return { grade: rule.grade, remark: rule.remark };
    }
  }
  const fallback = sorted[sorted.length - 1];
  return fallback
    ? { grade: fallback.grade, remark: fallback.remark }
    : { grade: 'E', remark: 'Essential Repeat' };
}

export interface ReportCardSummary {
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  remark: string;
  passed: boolean;
  hasAbsentSubject: boolean;
  absentCount: number;
}

export function calculateReportCardSummary(
  marks: SubjectMark[],
  gradeScale: GradeRule[] = DEFAULT_GRADE_SCALE,
  passPercentage = 33
): ReportCardSummary {
  const absentCount = marks.filter((m) => m.isAbsent).length;
  const hasAbsentSubject = absentCount > 0;
  const totalObtained = marks.reduce((sum, item) => {
    if (item.isAbsent) return sum;
    return sum + Math.max(0, Number(item.obtained) || 0);
  }, 0);
  const totalMax = marks.reduce((sum, item) => sum + Math.max(1, Number(item.maxMarks) || 1), 0);
  const percentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
  const { grade, remark } = calculateCbseGrade(percentage, gradeScale);
  const threshold = Math.max(0, Math.min(100, passPercentage)) / 100;

  const passedAllSubjects =
    marks.length > 0 &&
    marks.every((item) => {
      if (item.isAbsent) return false;
      return item.maxMarks > 0 && item.obtained / item.maxMarks >= threshold;
    });

  return {
    totalObtained,
    totalMax,
    percentage,
    grade: hasAbsentSubject && absentCount === marks.length ? 'AB' : grade,
    remark: hasAbsentSubject ? `${remark} (Absent in ${absentCount})` : remark,
    passed: passedAllSubjects && percentage >= passPercentage,
    hasAbsentSubject,
    absentCount,
  };
}

export interface RankedExamResult {
  studentId: string;
  summary: ReportCardSummary;
  rank: number | null;
}

/**
 * Standard competition ranking (1st, 2nd, 2nd, 4th) weighted by total percentage.
 * Handles absent students and variable subject max marks cleanly.
 */
export function computeClassRanks(
  records: ExamRecord[],
  activeStudentIds: Set<string>,
  gradeScale: GradeRule[] = DEFAULT_GRADE_SCALE,
  passPercentage = 33,
  excludeAbsentFromRank = true
): Map<string, RankedExamResult> {
  const results = new Map<string, RankedExamResult>();
  const rankCandidates: Array<{ studentId: string; percentage: number }> = [];

  for (const rec of records) {
    if (!activeStudentIds.has(rec.studentId)) continue;
    const summary = calculateReportCardSummary(rec.marks, gradeScale, passPercentage);
    results.set(rec.studentId, { studentId: rec.studentId, summary, rank: null });
    if (excludeAbsentFromRank && summary.hasAbsentSubject) {
      continue;
    }
    rankCandidates.push({ studentId: rec.studentId, percentage: summary.percentage });
  }

  // Sort strictly descending by exact weighted percentage
  rankCandidates.sort((a, b) => b.percentage - a.percentage);

  let lastScore: number | null = null;
  let lastRank = 0;

  for (let i = 0; i < rankCandidates.length; i += 1) {
    const candidate = rankCandidates[i];
    const rank = lastScore !== null && candidate.percentage === lastScore ? lastRank : i + 1;
    lastScore = candidate.percentage;
    lastRank = rank;
    const existing = results.get(candidate.studentId);
    if (existing) {
      existing.rank = rank;
    }
  }

  return results;
}

export interface StudentFeeSummary {
  monthlyFee: number;
  expectedSchoolFee: number;
  expectedExamFee: number;
  activeExamTermsCount: number;
  expectedToDate: number;
  totalPaid: number;
  admissionFeePaid: number;
  pendingBalance: number;
  coveredMonths: Set<string>;
  status: 'Paid' | 'Partial' | 'Pending';
}

export function getClassFeeConfig(
  feeStructure: Record<string, ClassFeeConfig>,
  className: string
): ClassFeeConfig {
  const found = feeStructure[className];
  if (found) {
    return {
      monthlySchoolFee: found.monthlySchoolFee ?? found.monthlyTuition ?? 600,
      admissionFee: found.admissionFee ?? 1000,
      examFeePerTerm: found.examFeePerTerm ?? 300,
    };
  }
  const isUpper = ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'].includes(className);
  return {
    monthlySchoolFee: isUpper ? 700 : 600,
    admissionFee: 1000,
    examFeePerTerm: isUpper ? 500 : 300,
  };
}

export function computeStudentFeeSummary(
  student: Student,
  receipts: FeeReceipt[],
  feeStructure: Record<string, ClassFeeConfig>,
  monthsElapsed = 8,
  activeExamFees = { quarterly: true, halfYearly: true, annual: false },
  thirdSiblingMonthlyFee = 100
): StudentFeeSummary {
  const config = getClassFeeConfig(feeStructure, student.className);
  const monthlyFee = student.isThirdSiblingConcession
    ? thirdSiblingMonthlyFee
    : student.monthlyFeeOverride ?? config.monthlySchoolFee;

  const clampedMonths = Math.max(1, Math.min(12, Math.round(monthsElapsed)));
  const expectedSchoolFee = monthlyFee * clampedMonths;

  const activeExamTermsCount =
    (activeExamFees.quarterly ? 1 : 0) +
    (activeExamFees.halfYearly ? 1 : 0) +
    (activeExamFees.annual ? 1 : 0);
  const expectedExamFee = config.examFeePerTerm * activeExamTermsCount;

  const studentReceipts = receipts.filter((r) => r.studentId === student.id);
  const admissionFeePaid = studentReceipts
    .filter((r) => r.feeType === 'Admission Fee')
    .reduce((sum, r) => sum + r.amount, 0);

  // Regular school + exam receipts count against recurring expected dues
  const recurringPaid = studentReceipts
    .filter((r) => r.feeType !== 'Admission Fee')
    .reduce((sum, r) => sum + r.amount, 0);
  const totalPaid = recurringPaid + admissionFeePaid;

  const expectedToDate = expectedSchoolFee + expectedExamFee;
  const pendingBalance = Math.max(0, expectedToDate - recurringPaid);

  const coveredMonths = new Set<string>();
  for (const r of studentReceipts) {
    if (Array.isArray(r.coveredMonths)) {
      for (const m of r.coveredMonths) {
        coveredMonths.add(m);
      }
    }
  }

  let status: 'Paid' | 'Partial' | 'Pending' = 'Pending';
  if (pendingBalance === 0 && expectedToDate > 0) {
    status = 'Paid';
  } else if (recurringPaid > 0) {
    status = 'Partial';
  }

  return {
    monthlyFee,
    expectedSchoolFee,
    expectedExamFee,
    activeExamTermsCount,
    expectedToDate,
    totalPaid,
    admissionFeePaid,
    pendingBalance,
    coveredMonths,
    status,
  };
}

export interface FamilyGroup {
  phoneKey: string;
  fatherName: string;
  students: Student[];
  totalPending: number;
}

export function groupStudentsByFamily(
  students: Student[],
  receipts: FeeReceipt[],
  settings: SchoolSettings
): FamilyGroup[] {
  const map = new Map<string, Student[]>();
  for (const s of students) {
    if (s.status !== 'Active') continue;
    const key = s.phone.replace(/\D/g, '').slice(-10) || s.fatherName.trim().toLowerCase();
    const list = map.get(key) ?? [];
    list.push(s);
    map.set(key, list);
  }

  const groups: FamilyGroup[] = [];
  for (const [phoneKey, members] of map.entries()) {
    if (members.length < 2) continue;
    const totalPending = members.reduce(
      (sum, stu) =>
        sum +
        computeStudentFeeSummary(
          stu,
          receipts,
          settings.feeStructure,
          settings.feeMonthsElapsed,
          settings.activeExamFees,
          settings.thirdSiblingMonthlyFee
        ).pendingBalance,
      0
    );
    groups.push({
      phoneKey,
      fatherName: members[0].fatherName,
      students: members,
      totalPending,
    });
  }
  return groups.sort((a, b) => b.students.length - a.students.length);
}

export function generateNextAdmissionNo(students: Student[], year = new Date().getFullYear()): string {
  const maxNum = students.reduce((max, s) => {
    const match = s.admissionNo.match(/(\d+)$/);
    const num = match ? parseInt(match[1], 10) : 0;
    return Math.max(max, num);
  }, 1000);
  return `HNM-${year}-${String(maxNum + 1).padStart(4, '0')}`;
}

export function generateNextReceiptNo(receipts: FeeReceipt[], year = new Date().getFullYear()): string {
  const maxNum = receipts.reduce((max, r) => {
    const match = r.receiptNo.match(/(\d+)$/);
    const num = match ? parseInt(match[1], 10) : 0;
    return Math.max(max, num);
  }, 5000);
  return `RCP-${year}-${String(maxNum + 1).padStart(4, '0')}`;
}

export function getNextRollNoForClass(students: Student[], className: SchoolClass): number {
  const classStudents = students.filter((s) => s.className === className && s.status === 'Active');
  const maxRoll = classStudents.reduce((max, s) => Math.max(max, s.rollNo), 0);
  return maxRoll + 1;
}

export interface DashboardMetrics {
  activeStudents: number;
  totalCollected: number;
  totalPending: number;
  collectionRate: number;
  teacherCount: number;
  supportStaffCount: number;
  monthlyPayroll: number;
  classCounts: Array<{
    className: SchoolClass;
    count: number;
    collectedAmount: number;
    pendingAmount: number;
  }>;
}

export function computeDashboardMetrics(
  students: Student[],
  staff: StaffMember[],
  receipts: FeeReceipt[],
  settings: SchoolSettings
): DashboardMetrics {
  const activeStudentsList = students.filter((s) => s.status === 'Active');

  let totalCollected = 0;
  let totalPending = 0;
  const classMap = new Map<
    string,
    { count: number; collectedAmount: number; pendingAmount: number }
  >();
  for (const cls of settings.classes) {
    classMap.set(cls, { count: 0, collectedAmount: 0, pendingAmount: 0 });
  }

  for (const student of activeStudentsList) {
    const summary = computeStudentFeeSummary(
      student,
      receipts,
      settings.feeStructure,
      settings.feeMonthsElapsed,
      settings.activeExamFees,
      settings.thirdSiblingMonthlyFee
    );
    totalCollected += summary.totalPaid;
    totalPending += summary.pendingBalance;
    const entry = classMap.get(student.className) ?? {
      count: 0,
      collectedAmount: 0,
      pendingAmount: 0,
    };
    entry.count += 1;
    entry.collectedAmount += summary.totalPaid;
    entry.pendingAmount += summary.pendingBalance;
    classMap.set(student.className, entry);
  }

  const totalExpected = totalCollected + totalPending;
  const collectionRate = totalExpected > 0 ? Math.round((totalCollected / totalExpected) * 100) : 0;

  const teacherCount = staff.filter((s) => s.category === 'Teacher').length;
  const supportStaffCount = staff.filter((s) => s.category === 'Support Staff').length;
  const monthlyPayroll = staff.reduce((sum, s) => sum + s.monthlySalary, 0);

  const classCounts = settings.classes.map((className) => {
    const entry = classMap.get(className) ?? { count: 0, collectedAmount: 0, pendingAmount: 0 };
    return {
      className,
      count: entry.count,
      collectedAmount: entry.collectedAmount,
      pendingAmount: entry.pendingAmount,
    };
  });

  return {
    activeStudents: activeStudentsList.length,
    totalCollected,
    totalPending,
    collectionRate,
    teacherCount,
    supportStaffCount,
    monthlyPayroll,
    classCounts,
  };
}

export function buildCsvContent(headers: string[], rows: Array<Array<string | number>>): string {
  const escapeCell = (val: string | number) => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
}

export interface SessionPromotionResult {
  students: Student[];
  promotedCount: number;
  graduatedCount: number;
}

export function promoteAcademicSession(
  students: Student[],
  classes: string[] = [...DEFAULT_SCHOOL_CLASSES]
): SessionPromotionResult {
  let promotedCount = 0;
  let graduatedCount = 0;
  const rollCounter: Record<string, number> = {};

  const updated: Student[] = students.map((student) => {
    if (student.status !== 'Active') {
      return student;
    }
    const idx = classes.indexOf(student.className);
    if (idx === -1 || idx === classes.length - 1) {
      graduatedCount += 1;
      return { ...student, status: 'Passed Out' };
    }
    const nextClass = classes[idx + 1];
    const nextRoll = (rollCounter[nextClass] ?? 0) + 1;
    rollCounter[nextClass] = nextRoll;
    promotedCount += 1;
    return {
      ...student,
      className: nextClass,
      rollNo: nextRoll,
    };
  });

  return { students: updated, promotedCount, graduatedCount };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeClassLabel(raw: string, classes: string[]): SchoolClass | null {
  const clean = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  const found = classes.find((cls) => cls.toLowerCase() === clean);
  if (found) return found;
  const numMatch = clean.match(/^([1-9]|1[0-2])(st|nd|rd|th)?$/);
  if (numMatch) {
    const candidate = `Class ${numMatch[1]}`;
    if (classes.includes(candidate)) return candidate;
  }
  return null;
}

export interface CsvImportResult {
  imported: Student[];
  errors: string[];
}

export function parseStudentsCsv(
  csvText: string,
  existingStudents: Student[],
  classes: string[] = [...DEFAULT_SCHOOL_CLASSES],
  admissionDate = getTodayIso()
): CsvImportResult {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      imported: [],
      errors: ['CSV file must contain a header row and at least one student row.'],
    };
  }

  const imported: Student[] = [];
  const errors: string[] = [];
  const workingList: Student[] = [...existingStudents];
  const year = Number(admissionDate.slice(0, 4)) || new Date().getFullYear();

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const [
      name = '',
      rawClass = '',
      fatherName = '',
      motherName = '',
      rawGender = 'Male',
      dob = '',
      phone = '',
      address = '',
      rawOverride = '',
      rawSrNo = '',
      rawPen = '',
    ] = cols;

    const className = normalizeClassLabel(rawClass, classes);
    const cleanPhone = phone.replace(/\D/g, '');

    if (!name.trim() || !className || !fatherName.trim() || cleanPhone.length !== 10) {
      errors.push(
        `Row ${i + 1}: Needs valid Name, Class, Father's Name, and 10-digit Mobile.`
      );
      continue;
    }

    const gender: Gender = rawGender.trim().toLowerCase().startsWith('f') ? 'Female' : 'Male';
    const overrideNum = Number(rawOverride);
    const monthlyFeeOverride = Number.isFinite(overrideNum) && overrideNum > 0 ? overrideNum : undefined;

    const student: Student = {
      id: `stu-imp-${Date.now()}-${i}`,
      admissionNo: generateNextAdmissionNo(workingList, year),
      srNo: rawSrNo.trim() || undefined,
      rollNo: getNextRollNoForClass(workingList, className),
      name: name.trim(),
      fatherName: fatherName.trim(),
      motherName: motherName.trim() || '—',
      className,
      gender,
      dob: dob.trim() || '2018-01-01',
      phone: cleanPhone,
      address: address.trim() || 'Deepa Sarai, Sambhal',
      admissionDate,
      penApaarId: rawPen.trim() || undefined,
      monthlyFeeOverride,
      documents: [],
      status: 'Active',
    };

    workingList.push(student);
    imported.push(student);
  }

  return { imported, errors };
}

export function createEmptyProductionDatabase(existingSettings: SchoolSettings): SchoolDatabase {
  return {
    schemaVersion: 2,
    settings: {
      ...existingSettings,
      feeMonthsElapsed: 1,
      setupCompleted: true,
    },
    students: [],
    receipts: [],
    staff: [],
    exams: [],
    studioDocs: [],
    notices: [],
  };
}

function normalizeExamTerm(term: string): ExamTerm {
  if (term === 'Unit Test 1') return 'Quarterly';
  if (term === 'Annual Exam') return 'Annual Examination';
  if (term === 'Quarterly' || term === 'Half Yearly' || term === 'Annual Examination') return term;
  return 'Half Yearly';
}

export function normalizeImportedDatabase(
  raw: Partial<SchoolDatabase> & { attendance?: unknown },
  fallbackSettings: SchoolSettings
): SchoolDatabase {
  const defaultMonth = getCurrentYearMonth();
  const rawSettings = raw.settings ?? fallbackSettings;

  const classes =
    Array.isArray(rawSettings.classes) && rawSettings.classes.length > 0
      ? rawSettings.classes
      : fallbackSettings.classes;

  const normalizedFees: Record<string, ClassFeeConfig> = { ...fallbackSettings.feeStructure };
  if (rawSettings.feeStructure && typeof rawSettings.feeStructure === 'object') {
    for (const [cls, cfg] of Object.entries(rawSettings.feeStructure)) {
      const legacyCfg = cfg as ClassFeeConfig;
      normalizedFees[cls] = {
        monthlySchoolFee:
          typeof legacyCfg.monthlySchoolFee === 'number'
            ? legacyCfg.monthlySchoolFee
            : typeof legacyCfg.monthlyTuition === 'number'
            ? legacyCfg.monthlyTuition
            : fallbackSettings.feeStructure[cls]?.monthlySchoolFee ?? 600,
        admissionFee:
          typeof legacyCfg.admissionFee === 'number'
            ? legacyCfg.admissionFee
            : fallbackSettings.feeStructure[cls]?.admissionFee ?? 1000,
        examFeePerTerm:
          typeof legacyCfg.examFeePerTerm === 'number'
            ? legacyCfg.examFeePerTerm
            : fallbackSettings.feeStructure[cls]?.examFeePerTerm ?? 300,
      };
    }
  }

  const mergedSettings: SchoolSettings = {
    ...fallbackSettings,
    ...rawSettings,
    classes,
    feeStructure: normalizedFees,
    feeMonthsElapsed:
      typeof rawSettings.feeMonthsElapsed === 'number' &&
      rawSettings.feeMonthsElapsed >= 1 &&
      rawSettings.feeMonthsElapsed <= 12
        ? rawSettings.feeMonthsElapsed
        : fallbackSettings.feeMonthsElapsed,
    activeExamFees: rawSettings.activeExamFees ?? fallbackSettings.activeExamFees,
    thirdSiblingMonthlyFee:
      typeof rawSettings.thirdSiblingMonthlyFee === 'number'
        ? rawSettings.thirdSiblingMonthlyFee
        : fallbackSettings.thirdSiblingMonthlyFee,
    subjectsConfig: rawSettings.subjectsConfig ?? fallbackSettings.subjectsConfig,
    gradeScale:
      Array.isArray(rawSettings.gradeScale) && rawSettings.gradeScale.length > 0
        ? rawSettings.gradeScale
        : fallbackSettings.gradeScale,
    passPercentage:
      typeof rawSettings.passPercentage === 'number'
        ? rawSettings.passPercentage
        : fallbackSettings.passPercentage,
    excludeAbsentFromRank:
      typeof rawSettings.excludeAbsentFromRank === 'boolean'
        ? rawSettings.excludeAbsentFromRank
        : fallbackSettings.excludeAbsentFromRank,
    printerMode: rawSettings.printerMode === 'bw' ? 'bw' : 'color',
    setupCompleted:
      typeof rawSettings.setupCompleted === 'boolean' ? rawSettings.setupCompleted : true,
    lastBackupAt: rawSettings.lastBackupAt ?? null,
    lastHealthCheckAt: rawSettings.lastHealthCheckAt ?? null,
  };

  const normalizedStaff: StaffMember[] = Array.isArray(raw.staff)
    ? raw.staff.map((member) => ({
        ...member,
        salaryPaidMonths: Array.isArray(member.salaryPaidMonths)
          ? member.salaryPaidMonths
          : member.salaryPaidThisMonth
          ? [defaultMonth]
          : [],
      }))
    : [];

  const normalizedExams: ExamRecord[] = Array.isArray(raw.exams)
    ? raw.exams.map((ex) => ({
        ...ex,
        term: normalizeExamTerm(ex.term),
      }))
    : [];

  const normalizedStudents: Student[] = Array.isArray(raw.students)
    ? raw.students.map((stu) => ({
        ...stu,
        documents: Array.isArray(stu.documents) ? stu.documents : [],
      }))
    : [];

  return {
    schemaVersion: 2,
    settings: mergedSettings,
    students: normalizedStudents,
    receipts: Array.isArray(raw.receipts) ? raw.receipts : [],
    staff: normalizedStaff,
    exams: normalizedExams,
    studioDocs: Array.isArray(raw.studioDocs) ? raw.studioDocs : [],
    notices: Array.isArray(raw.notices) ? raw.notices : [],
  };
}

/**
 * Built-in Self-Check Diagnostic Engine (runs client-side with zero telemetry).
 */
export function runSystemHealthCheck(
  db: SchoolDatabase,
  storageInfo: {
    indexedDbAvailable: boolean;
    usedBytes: number | null;
    quotaBytes: number | null;
  }
): SystemHealthReport {
  const issues: HealthIssue[] = [];
  const documentsUploaded = db.students.reduce(
    (sum, s) => sum + (Array.isArray(s.documents) ? s.documents.length : 0),
    0
  );

  // 1. Storage health
  if (storageInfo.indexedDbAvailable) {
    const pctUsed =
      storageInfo.usedBytes !== null &&
      storageInfo.quotaBytes !== null &&
      storageInfo.quotaBytes > 0
        ? Math.round((storageInfo.usedBytes / storageInfo.quotaBytes) * 100)
        : 0;
    issues.push({
      id: 'storage-idb',
      severity: pctUsed > 80 ? 'warning' : 'ok',
      category: 'Storage',
      title: 'High-Capacity IndexedDB Storage Active',
      detail:
        storageInfo.quotaBytes !== null
          ? `Browser storage engine healthy (${pctUsed}% used of allocated quota).`
          : 'IndexedDB database is active and ready for high-capacity records.',
    });
  } else {
    issues.push({
      id: 'storage-missing',
      severity: 'error',
      category: 'Storage',
      title: 'IndexedDB Unavailable',
      detail: 'Your browser blocked IndexedDB (possibly Private/Incognito mode). Use regular Chrome/Edge for permanent saving.',
    });
  }

  // 2. Duplicate admission numbers
  const seenAdm = new Set<string>();
  let dupAdmCount = 0;
  for (const s of db.students) {
    const key = s.admissionNo.trim().toLowerCase();
    if (seenAdm.has(key)) dupAdmCount += 1;
    seenAdm.add(key);
  }
  issues.push(
    dupAdmCount > 0
      ? {
          id: 'dup-adm',
          severity: 'warning',
          category: 'Integrity',
          title: `${dupAdmCount} Duplicate Admission Number(s) Found`,
          detail: 'Auto-repair can reassign unique sequential admission numbers while keeping student names and records intact.',
          autoFixable: true,
          fixType: 'deduplicate-students',
        }
      : {
          id: 'dup-adm-ok',
          severity: 'ok',
          category: 'Integrity',
          title: 'Admission Numbers Unique',
          detail: `Verified ${db.students.length} student records with zero duplicate admission numbers.`,
        }
  );

  // 3. Duplicate receipt numbers
  const seenRcp = new Set<string>();
  let dupRcpCount = 0;
  for (const r of db.receipts) {
    const key = r.receiptNo.trim().toLowerCase();
    if (seenRcp.has(key)) dupRcpCount += 1;
    seenRcp.add(key);
  }
  if (dupRcpCount > 0) {
    issues.push({
      id: 'dup-rcp',
      severity: 'warning',
      category: 'Integrity',
      title: `${dupRcpCount} Duplicate Receipt Number(s) Found`,
      detail: 'Auto-repair can reassign unique sequential receipt numbers safely.',
      autoFixable: true,
      fixType: 'deduplicate-receipts',
    });
  } else {
    issues.push({
      id: 'dup-rcp-ok',
      severity: 'ok',
      category: 'Integrity',
      title: 'Fee Receipt Numbers Verified',
      detail: `Verified ${db.receipts.length} fee receipts with zero duplicates.`,
    });
  }

  // 4. Orphaned exam records
  const studentIdSet = new Set(db.students.map((s) => s.id));
  const orphanExams = db.exams.filter((e) => !studentIdSet.has(e.studentId)).length;
  if (orphanExams > 0) {
    issues.push({
      id: 'orphan-exams',
      severity: 'warning',
      category: 'Integrity',
      title: `${orphanExams} Orphaned Exam Record(s) Detected`,
      detail: 'Some marks belong to students who were deleted earlier. Auto-repair can clean them up.',
      autoFixable: true,
      fixType: 'clean-orphan-records',
    });
  }

  // 5. Missing class fee configs
  const missingFeeClasses = db.settings.classes.filter((cls) => !db.settings.feeStructure[cls]);
  if (missingFeeClasses.length > 0) {
    issues.push({
      id: 'missing-fees',
      severity: 'warning',
      category: 'Integrity',
      title: `Missing Fee Config for ${missingFeeClasses.join(', ')}`,
      detail: 'Auto-repair will initialize standard HNM fee values for these classes.',
      autoFixable: true,
      fixType: 'normalize-fees',
    });
  }

  // 6. Privacy & Sensitive document consent audit
  const docsMissingConsent = db.students.reduce((sum, s) => {
    const flagged = (s.documents ?? []).filter(
      (d) =>
        (d.docType === 'Aadhaar Scan (Optional)' || d.docType === 'Parent ID (Optional)') &&
        !d.parentConsentConfirmed
    ).length;
    return sum + flagged;
  }, 0);
  issues.push(
    docsMissingConsent > 0
      ? {
          id: 'privacy-consent',
          severity: 'warning',
          category: 'Privacy',
          title: `${docsMissingConsent} ID Scan(s) Missing Consent Flag`,
          detail: 'Confirm parent consent in the student Document Locker or delete unnecessary ID scans.',
        }
      : {
          id: 'privacy-ok',
          severity: 'ok',
          category: 'Privacy',
          title: 'Document Privacy & Consent Clean',
          detail: 'Aadhaar stays optional and all uploaded identity scans have consent confirmed.',
        }
  );

  // 7. Backup freshness
  const daysSinceBackup = db.settings.lastBackupAt
    ? Math.floor((Date.now() - new Date(db.settings.lastBackupAt).getTime()) / (1000 * 60 * 60 * 24))
    : null;
  if (daysSinceBackup === null) {
    issues.push({
      id: 'backup-never',
      severity: 'warning',
      category: 'Backup',
      title: 'No Backup Copy Saved Yet',
      detail: 'Open Backup Vault and download your first plain or encrypted backup copy for Google Drive / Pendrive.',
    });
  } else if (daysSinceBackup > 7) {
    issues.push({
      id: 'backup-stale',
      severity: 'warning',
      category: 'Backup',
      title: `Last Backup Was ${daysSinceBackup} Days Ago`,
      detail: 'Recommended weekly Saturday backup to protect school records from accidental browser resets.',
    });
  } else {
    issues.push({
      id: 'backup-fresh',
      severity: 'ok',
      category: 'Backup',
      title: 'Backup Copy Up to Date',
      detail: `Last backup saved ${daysSinceBackup === 0 ? 'today' : `${daysSinceBackup} day(s) ago`}.`,
    });
  }

  // 8. Grade scale check
  const hasZeroMin = db.settings.gradeScale.some((g) => g.minPercentage === 0);
  issues.push(
    hasZeroMin
      ? {
          id: 'grade-scale-ok',
          severity: 'ok',
          category: 'Assessment',
          title: 'CBSE Grade Scale Complete',
          detail: `${db.settings.gradeScale.length} grade bands configured with ${db.settings.passPercentage}% pass rule.`,
        }
      : {
          id: 'grade-scale-warn',
          severity: 'warning',
          category: 'Assessment',
          title: 'Lowest Grade Band Should Start at 0%',
          detail: 'Update your grade rules in Settings so very low scores map cleanly to a grade.',
        }
  );

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarning = issues.some((i) => i.severity === 'warning');

  return {
    checkedAt: new Date().toISOString(),
    status: hasError ? 'critical' : hasWarning ? 'attention' : 'healthy',
    issues,
    counts: {
      students: db.students.length,
      staff: db.staff.length,
      receipts: db.receipts.length,
      exams: db.exams.length,
      studioDocs: db.studioDocs.length,
      documentsUploaded,
    },
    storageUsedBytes: storageInfo.usedBytes,
    storageQuotaBytes: storageInfo.quotaBytes,
  };
}

export function autoRepairDatabase(db: SchoolDatabase): {
  repairedDb: SchoolDatabase;
  fixedCount: number;
  actions: string[];
} {
  let fixedCount = 0;
  const actions: string[] = [];

  // 1. Deduplicate student admission numbers
  const seenAdm = new Set<string>();
  let nextAdmList = [...db.students];
  const updatedStudents = db.students.map((stu) => {
    const key = stu.admissionNo.trim().toLowerCase();
    if (!seenAdm.has(key)) {
      seenAdm.add(key);
      return stu;
    }
    const newAdm = generateNextAdmissionNo(nextAdmList);
    const updated = { ...stu, admissionNo: newAdm };
    nextAdmList.push(updated);
    seenAdm.add(newAdm.toLowerCase());
    fixedCount += 1;
    actions.push(`Reassigned duplicate Admission No. for ${stu.name} → ${newAdm}`);
    return updated;
  });

  // 2. Deduplicate receipt numbers
  const seenRcp = new Set<string>();
  let nextRcpList = [...db.receipts];
  const updatedReceipts = db.receipts.map((rcp) => {
    const key = rcp.receiptNo.trim().toLowerCase();
    if (!seenRcp.has(key)) {
      seenRcp.add(key);
      return rcp;
    }
    const newRcp = generateNextReceiptNo(nextRcpList);
    const updated = { ...rcp, receiptNo: newRcp };
    nextRcpList.push(updated);
    seenRcp.add(newRcp.toLowerCase());
    fixedCount += 1;
    actions.push(`Reassigned duplicate Receipt No. → ${newRcp}`);
    return updated;
  });

  // 3. Remove orphaned exams
  const studentIdSet = new Set(updatedStudents.map((s) => s.id));
  const cleanedExams = db.exams.filter((ex) => studentIdSet.has(ex.studentId));
  const removedExams = db.exams.length - cleanedExams.length;
  if (removedExams > 0) {
    fixedCount += removedExams;
    actions.push(`Cleaned ${removedExams} orphaned exam record(s) belonging to removed students.`);
  }

  // 4. Normalize missing class fees
  const updatedFees = { ...db.settings.feeStructure };
  for (const cls of db.settings.classes) {
    if (!updatedFees[cls]) {
      updatedFees[cls] = getClassFeeConfig(updatedFees, cls);
      fixedCount += 1;
      actions.push(`Initialized missing fee config for ${cls}.`);
    }
  }

  return {
    repairedDb: {
      ...db,
      students: updatedStudents,
      receipts: updatedReceipts,
      exams: cleanedExams,
      settings: {
        ...db.settings,
        feeStructure: updatedFees,
        lastHealthCheckAt: new Date().toISOString(),
      },
    },
    fixedCount,
    actions,
  };
}
