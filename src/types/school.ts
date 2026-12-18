export const DEFAULT_SCHOOL_CLASSES = [
  'Nursery',
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
] as const;

export type SchoolClass = string;

export const SCHOOL_CLASSES: string[] = [...DEFAULT_SCHOOL_CLASSES];

export type NavSection =
  | 'dashboard'
  | 'students'
  | 'fees'
  | 'staff'
  | 'exams'
  | 'studio'
  | 'whatsapp'
  | 'backup'
  | 'maintenance'
  | 'settings';

export type Gender = 'Male' | 'Female';
export type StudentStatus = 'Active' | 'TC Issued' | 'Passed Out';
export type PaymentMode = 'Cash' | 'UPI' | 'Bank Transfer';
export type StaffCategory = 'Teacher' | 'Support Staff';
export type ExamTerm = 'Quarterly' | 'Half Yearly' | 'Annual Examination';
export type PrinterMode = 'color' | 'bw';
export type DocPageSize = 'A4' | 'A5' | 'Half-A4';

export type StudentDocType =
  | 'Passport Photo'
  | 'Aadhaar Scan (Optional)'
  | 'Parent ID (Optional)'
  | 'Birth Certificate'
  | 'Previous School TC'
  | 'Custom Document';

export interface StudentDocument {
  id: string;
  label: string;
  docType: StudentDocType;
  dataUrl: string;
  mimeType: string;
  uploadedAt: string;
  parentConsentConfirmed: boolean;
}

export interface Student {
  id: string;
  admissionNo: string;
  srNo?: string;
  rollNo: number;
  name: string;
  fatherName: string;
  fatherOccupation?: string;
  motherName: string;
  className: SchoolClass;
  section?: string;
  gender: Gender;
  dob: string;
  phone: string;
  address: string;
  admissionDate: string;
  aadhaarMasked?: string; // Optional last-4 or masked value (never required by default)
  penApaarId?: string;
  bloodGroup?: string;
  category?: string;
  religion?: string;
  previousSchool?: string;
  transportRoute?: string;
  isThirdSiblingConcession?: boolean;
  monthlyFeeOverride?: number;
  parentConsentForDocs?: boolean;
  photoDataUrl?: string | null;
  documents?: StudentDocument[];
  status: StudentStatus;
}

export type FeeChargeType = 'School Fee' | 'Admission Fee' | 'Exam Fee' | 'Other';

export interface FeeReceipt {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  className: SchoolClass;
  monthLabel: string;
  coveredMonths?: string[]; // e.g. ['Apr', 'May'] for 12-month visual fee card
  feeType?: FeeChargeType;
  amount: number;
  paymentMode: PaymentMode;
  date: string;
  remarks: string;
}

export interface StaffMember {
  id: string;
  employeeId: string;
  name: string;
  category: StaffCategory;
  designation: string;
  subject: string;
  classTeacherOf: string;
  qualification: string;
  phone: string;
  joiningDate: string;
  monthlySalary: number;
  salaryPaidThisMonth?: boolean;
  salaryPaidMonths: string[]; // e.g. ['2026-12']
  status: 'Active' | 'On Leave';
}

export interface SubjectMark {
  subject: string;
  oralObtained?: number;
  oralMax?: number;
  writtenObtained?: number;
  writtenMax?: number;
  obtained: number;
  maxMarks: number;
  isAbsent?: boolean;
}

export interface ExamRecord {
  id: string;
  studentId: string;
  term: ExamTerm;
  className: SchoolClass;
  marks: SubjectMark[];
  totalAttendance?: string; // Manual entry from physical register, e.g. "182 / 200"
  conduct?: string;
  promotedTo?: string;
  remarks: string;
}

export interface StudioDocument {
  id: string;
  title: string;
  category: 'Letterhead' | 'Notice' | 'Certificate' | 'Application' | 'Circular' | 'Custom';
  pageSize: DocPageSize;
  htmlContent: string;
  updatedAt: string;
}

export interface ClassFeeConfig {
  monthlySchoolFee: number;
  admissionFee: number;
  examFeePerTerm: number;
  // Legacy field support for seamless demo backup import
  monthlyTuition?: number;
  annualCharges?: number;
}

export interface GradeRule {
  grade: string;
  minPercentage: number;
  remark: string;
}

export interface SchoolNotice {
  id: string;
  title: string;
  category: 'General' | 'Exam' | 'Holiday' | 'Fee Reminder' | 'PTM';
  audience: string;
  date: string;
  content: string;
  issuedBy: string;
}

export interface ExamFeeToggles {
  quarterly: boolean;
  halfYearly: boolean;
  annual: boolean;
}

export interface SubjectGroupsConfig {
  prePrimary: string[]; // Nursery, LKG, UKG
  primaryAndUpper: string[]; // Class 1 – Class 8
}

export interface SchoolSettings {
  schoolName: string;
  schoolShortName: string;
  board: string;
  affiliationNo: string;
  udiseCode: string;
  principalName: string;
  principalPhone: string;
  managerName: string;
  managerPhone: string;
  address: string;
  phone: string;
  email: string;
  academicSession: string;
  sessionStartMonth: string; // 'April'
  sessionEndMonth: string; // 'March'
  feeMonthsElapsed: number; // 1 to 12
  activeExamFees: ExamFeeToggles;
  thirdSiblingMonthlyFee: number; // 100
  classes: string[];
  sectionsByClass: Record<string, string[]>;
  subjectsConfig: SubjectGroupsConfig;
  gradeScale: GradeRule[];
  passPercentage: number;
  excludeAbsentFromRank: boolean;
  customLogoDataUrl: string | null;
  upiQrDataUrl: string | null;
  upiId?: string;
  printerMode: PrinterMode;
  showSplashOnLaunch: boolean;
  setupCompleted: boolean;
  adminEmail: string;
  adminPassword: string;
  feeStructure: Record<string, ClassFeeConfig>;
  theme: 'light' | 'dark';
  lastBackupAt: string | null;
  lastHealthCheckAt: string | null;
}

export interface SchoolDatabase {
  schemaVersion: number;
  settings: SchoolSettings;
  students: Student[];
  receipts: FeeReceipt[];
  staff: StaffMember[];
  exams: ExamRecord[];
  studioDocs: StudioDocument[];
  notices: SchoolNotice[];
}

export interface HealthIssue {
  id: string;
  severity: 'ok' | 'warning' | 'error';
  category: 'Storage' | 'Integrity' | 'Privacy' | 'Backup' | 'Assessment' | 'Ready';
  title: string;
  detail: string;
  autoFixable?: boolean;
  fixType?:
    | 'deduplicate-students'
    | 'deduplicate-receipts'
    | 'clean-orphan-records'
    | 'normalize-classes'
    | 'normalize-fees';
}

export interface SystemHealthReport {
  checkedAt: string;
  status: 'healthy' | 'attention' | 'critical';
  issues: HealthIssue[];
  counts: {
    students: number;
    staff: number;
    receipts: number;
    exams: number;
    studioDocs: number;
    documentsUploaded: number;
  };
  storageUsedBytes: number | null;
  storageQuotaBytes: number | null;
}
