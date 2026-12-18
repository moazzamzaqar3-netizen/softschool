import {
  ClassFeeConfig,
  DEFAULT_SCHOOL_CLASSES,
  SchoolDatabase,
  SchoolSettings,
  StudioDocument,
} from '../types/school';
import {
  DEFAULT_GRADE_SCALE,
  DEFAULT_SUBJECTS_CONFIG,
  getTodayIso,
} from '../utils/schoolLogic';

export const TODAY_ISO = getTodayIso();

export const DEFAULT_FEE_STRUCTURE: Record<string, ClassFeeConfig> = {
  Nursery: { monthlySchoolFee: 600, admissionFee: 1000, examFeePerTerm: 300 },
  LKG: { monthlySchoolFee: 600, admissionFee: 1000, examFeePerTerm: 300 },
  UKG: { monthlySchoolFee: 600, admissionFee: 1000, examFeePerTerm: 300 },
  'Class 1': { monthlySchoolFee: 600, admissionFee: 1000, examFeePerTerm: 300 },
  'Class 2': { monthlySchoolFee: 600, admissionFee: 1000, examFeePerTerm: 300 },
  'Class 3': { monthlySchoolFee: 600, admissionFee: 1000, examFeePerTerm: 300 },
  'Class 4': { monthlySchoolFee: 600, admissionFee: 1000, examFeePerTerm: 300 },
  'Class 5': { monthlySchoolFee: 600, admissionFee: 1000, examFeePerTerm: 300 },
  'Class 6': { monthlySchoolFee: 700, admissionFee: 1000, examFeePerTerm: 500 },
  'Class 7': { monthlySchoolFee: 700, admissionFee: 1000, examFeePerTerm: 500 },
  'Class 8': { monthlySchoolFee: 700, admissionFee: 1000, examFeePerTerm: 500 },
};

export const DEFAULT_SETTINGS: SchoolSettings = {
  schoolName: 'HAFIZ NAZAIRUL ISLAM MEMORIAL PUBLIC SCHOOL',
  schoolShortName: 'HNM Public School',
  board: 'CBSE Pattern (Nursery – Class 8)',
  affiliationNo: 'UPSE-166',
  udiseCode: '098681301610',
  principalName: 'MOHD USMAN',
  principalPhone: '9837647730',
  managerName: 'ZAKI ANWAR',
  managerPhone: '9837485314',
  address: 'THANDI KOTHI ROAD, DEEPA SARAI, SAMBHAL',
  phone: '9837647730',
  email: 'principal@hnmpublicschool.in',
  academicSession: '2026–27',
  sessionStartMonth: 'April',
  sessionEndMonth: 'March',
  feeMonthsElapsed: 1,
  activeExamFees: {
    quarterly: false,
    halfYearly: false,
    annual: false,
  },
  thirdSiblingMonthlyFee: 100,
  classes: [...DEFAULT_SCHOOL_CLASSES],
  sectionsByClass: {},
  subjectsConfig: DEFAULT_SUBJECTS_CONFIG,
  gradeScale: DEFAULT_GRADE_SCALE,
  passPercentage: 33,
  excludeAbsentFromRank: true,
  customLogoDataUrl: null,
  upiQrDataUrl: null,
  upiId: '',
  printerMode: 'color',
  showSplashOnLaunch: true,
  setupCompleted: false,
  adminEmail: 'principal@hnmpublicschool.in',
  adminPassword: '',
  feeStructure: DEFAULT_FEE_STRUCTURE,
  theme: 'light',
  lastBackupAt: null,
  lastHealthCheckAt: null,
};

export const OFFICIAL_STUDIO_TEMPLATES: StudioDocument[] = [
  {
    id: 'doc-tpl-letterhead',
    title: 'Official School Letterhead',
    category: 'Letterhead',
    pageSize: 'A4',
    updatedAt: TODAY_ISO,
    htmlContent: `
      <p style="text-align: right;"><strong>Ref No.:</strong> HNM/2026/_____ &nbsp;&nbsp; <strong>Date:</strong> ${TODAY_ISO}</p>
      <p><strong>Subject:</strong> </p>
      <p>Respected Parents / Guardians,</p>
      <p>Type your official letter, circular, or notice content here.</p>
      <p style="margin-top: 24px;">Sincerely,</p>
    `.trim(),
  },
  {
    id: 'doc-tpl-ptm',
    title: 'Parent–Teacher Meeting Circular',
    category: 'Notice',
    pageSize: 'A5',
    updatedAt: TODAY_ISO,
    htmlContent: `
      <h2 style="text-align: center;">PARENT–TEACHER MEETING (PTM)</h2>
      <p>Dear Parents,</p>
      <p>A Parent–Teacher Meeting will be held on <strong>[Enter Date]</strong> from <strong>[Start Time]</strong> to <strong>[End Time]</strong> at the school campus.</p>
      <table>
        <thead>
          <tr><th>Classes</th><th>Reporting Time</th><th>Venue</th></tr>
        </thead>
        <tbody>
          <tr><td>Nursery – Class 2</td><td>—</td><td>Primary Wing</td></tr>
          <tr><td>Class 3 – Class 5</td><td>—</td><td>Middle Floor</td></tr>
          <tr><td>Class 6 – Class 8</td><td>—</td><td>Senior Block</td></tr>
        </tbody>
      </table>
      <p>Kindly clear any pending monthly school fee dues before collecting the progress report card.</p>
    `.trim(),
  },
];

export function createFreshOnboardingDatabase(): SchoolDatabase {
  return {
    schemaVersion: 2,
    settings: {
      ...DEFAULT_SETTINGS,
      setupCompleted: false,
      adminPassword: '',
      feeMonthsElapsed: 1,
    },
    students: [],
    receipts: [],
    staff: [],
    exams: [],
    studioDocs: OFFICIAL_STUDIO_TEMPLATES,
    notices: [],
  };
}
