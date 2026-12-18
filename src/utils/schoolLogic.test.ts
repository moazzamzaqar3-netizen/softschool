import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoRepairDatabase,
  buildCsvContent,
  buildWhatsAppUrl,
  calculateCbseGrade,
  calculateReportCardSummary,
  computeClassRanks,
  computeStudentFeeSummary,
  createEmptyProductionDatabase,
  DEFAULT_GRADE_SCALE,
  generateNextAdmissionNo,
  generateNextReceiptNo,
  groupStudentsByFamily,
  maskAadhaarInput,
  normalizeImportedDatabase,
  parseStudentsCsv,
  promoteAcademicSession,
  runSystemHealthCheck,
  usesOralWrittenSplit,
  validateAdmissionForm,
  validateFeeCollection,
} from './schoolLogic';
import { sanitizeDocumentHtml } from './cryptoBackup';
import { createFreshOnboardingDatabase, DEFAULT_FEE_STRUCTURE, DEFAULT_SETTINGS } from '../data/seedData';
import { ExamRecord, FeeReceipt, SchoolDatabase, Student } from '../types/school';

function makeTestDatabase(): SchoolDatabase {
  const base = createFreshOnboardingDatabase();
  const baseStu: Omit<Student, 'id' | 'admissionNo' | 'rollNo' | 'name' | 'className'> = {
    fatherName: 'Father Test',
    motherName: 'Mother Test',
    gender: 'Male',
    dob: '2015-01-01',
    phone: '9837000001',
    address: 'Sambhal',
    admissionDate: '2026-04-01',
    status: 'Active',
  };
  return {
    ...base,
    settings: { ...base.settings, feeMonthsElapsed: 8 },
    students: [
      { ...baseStu, id: 'stu-01', admissionNo: 'HNM-2026-1001', rollNo: 1, name: 'Sib One', className: 'Class 8' },
      { ...baseStu, id: 'stu-02', admissionNo: 'HNM-2026-1002', rollNo: 1, name: 'Sib Two', className: 'Class 5' },
      { ...baseStu, id: 'stu-03', admissionNo: 'HNM-2026-1003', rollNo: 1, name: 'Sib Three', className: 'Nursery', isThirdSiblingConcession: true },
      { ...baseStu, id: 'stu-04', admissionNo: 'HNM-2026-1004', rollNo: 2, name: 'Other A', className: 'Class 8', phone: '9837000002' },
      { ...baseStu, id: 'stu-05', admissionNo: 'HNM-2026-1005', rollNo: 3, name: 'Other B', className: 'Class 8', phone: '9837000003' },
      { ...baseStu, id: 'stu-06', admissionNo: 'HNM-2026-1006', rollNo: 1, name: 'Other C', className: 'Class 2', phone: '9837000004' },
    ],
  };
}

test('CBSE grade boundaries follow configurable scale', () => {
  assert.equal(calculateCbseGrade(95, DEFAULT_GRADE_SCALE).grade, 'A1');
  assert.equal(calculateCbseGrade(82, DEFAULT_GRADE_SCALE).grade, 'A2');
  assert.equal(calculateCbseGrade(72, DEFAULT_GRADE_SCALE).grade, 'B1');
  assert.equal(calculateCbseGrade(33, DEFAULT_GRADE_SCALE).grade, 'D');
  assert.equal(calculateCbseGrade(25, DEFAULT_GRADE_SCALE).grade, 'E');

  const customScale = [
    { grade: 'A+', minPercentage: 85, remark: 'Distinction' },
    { grade: 'P', minPercentage: 40, remark: 'Pass' },
    { grade: 'F', minPercentage: 0, remark: 'Fail' },
  ];
  assert.equal(calculateCbseGrade(86, customScale).grade, 'A+');
  assert.equal(calculateCbseGrade(50, customScale).grade, 'P');
});

test('Oral + Written split applies to Nursery–Class 2 and direct 100 to Class 3–8', () => {
  assert.equal(usesOralWrittenSplit('Nursery'), true);
  assert.equal(usesOralWrittenSplit('UKG'), true);
  assert.equal(usesOralWrittenSplit('Class 2'), true);
  assert.equal(usesOralWrittenSplit('Class 3'), false);
  assert.equal(usesOralWrittenSplit('Class 8'), false);
});

test('Class rank handles tie scores (1, 2, 2, 4), absent students, and variable subject max marks', () => {
  const records: ExamRecord[] = [
    {
      id: 'e1',
      studentId: 's1',
      term: 'Half Yearly',
      className: 'Class 8',
      marks: [
        { subject: 'Maths', obtained: 90, maxMarks: 100 },
        { subject: 'GK', obtained: 45, maxMarks: 50 }, // 135/150 = 90%
      ],
      remarks: '',
    },
    {
      id: 'e2',
      studentId: 's2',
      term: 'Half Yearly',
      className: 'Class 8',
      marks: [
        { subject: 'Maths', obtained: 80, maxMarks: 100 },
        { subject: 'GK', obtained: 40, maxMarks: 50 }, // 120/150 = 80%
      ],
      remarks: '',
    },
    {
      id: 'e3',
      studentId: 's3',
      term: 'Half Yearly',
      className: 'Class 8',
      marks: [
        { subject: 'Maths', obtained: 80, maxMarks: 100 },
        { subject: 'GK', obtained: 40, maxMarks: 50 }, // Tied 80%
      ],
      remarks: '',
    },
    {
      id: 'e4',
      studentId: 's4',
      term: 'Half Yearly',
      className: 'Class 8',
      marks: [
        { subject: 'Maths', obtained: 60, maxMarks: 100 },
        { subject: 'GK', obtained: 30, maxMarks: 50 }, // 90/150 = 60% -> Rank 4
      ],
      remarks: '',
    },
    {
      id: 'e5',
      studentId: 's5',
      term: 'Half Yearly',
      className: 'Class 8',
      marks: [
        { subject: 'Maths', obtained: 0, maxMarks: 100, isAbsent: true },
        { subject: 'GK', obtained: 49, maxMarks: 50 },
      ],
      remarks: '',
    },
  ];
  const ids = new Set(['s1', 's2', 's3', 's4', 's5']);
  const ranks = computeClassRanks(records, ids, DEFAULT_GRADE_SCALE, 33, true);

  assert.equal(ranks.get('s1')?.rank, 1);
  assert.equal(ranks.get('s2')?.rank, 2);
  assert.equal(ranks.get('s3')?.rank, 2);
  assert.equal(ranks.get('s4')?.rank, 4);
  assert.equal(ranks.get('s5')?.rank, null);
  assert.equal(ranks.get('s5')?.summary.hasAbsentSubject, true);
  assert.equal(ranks.get('s5')?.summary.passed, false);
});

test('Report card summary fails if any individual subject is below pass percentage', () => {
  const summary = calculateReportCardSummary(
    [
      { subject: 'Hindi', obtained: 95, maxMarks: 100 },
      { subject: 'Maths', obtained: 25, maxMarks: 100 },
    ],
    DEFAULT_GRADE_SCALE,
    33
  );
  assert.equal(summary.passed, false);
  assert.equal(summary.percentage, 60);
});

test('HNM exact school fee calculation with 3 exam fee toggles and 3rd sibling ₹100 rule', () => {
  const normalStudent: Student = {
    id: 'st-norm',
    admissionNo: 'HNM-2026-1001',
    rollNo: 1,
    name: 'Test Student',
    fatherName: 'Father',
    motherName: 'Mother',
    className: 'Class 8',
    gender: 'Male',
    dob: '2012-01-01',
    phone: '9837000001',
    address: 'Sambhal',
    admissionDate: '2026-04-01',
    status: 'Active',
  };
  const summary = computeStudentFeeSummary(
    normalStudent,
    [],
    DEFAULT_FEE_STRUCTURE,
    6,
    { quarterly: true, halfYearly: true, annual: false },
    100
  );
  // 6 * 700 + 2 * 500 = 4200 + 1000 = 5200
  assert.equal(summary.monthlyFee, 700);
  assert.equal(summary.expectedSchoolFee, 4200);
  assert.equal(summary.expectedExamFee, 1000);
  assert.equal(summary.expectedToDate, 5200);
  assert.equal(summary.status, 'Pending');

  const thirdSibling: Student = {
    ...normalStudent,
    id: 'st-sib3',
    className: 'Class 2',
    isThirdSiblingConcession: true,
  };
  const receipts: FeeReceipt[] = [
    {
      id: 'r1',
      receiptNo: 'RCP-2026-5001',
      studentId: 'st-sib3',
      studentName: 'Test Student',
      admissionNo: 'HNM-2026-1001',
      className: 'Class 2',
      monthLabel: 'Apr – Sep + 2 Exams',
      coveredMonths: ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'],
      feeType: 'School Fee',
      amount: 1200,
      paymentMode: 'Cash',
      date: '2026-10-01',
      remarks: '',
    },
  ];
  const sibSummary = computeStudentFeeSummary(
    thirdSibling,
    receipts,
    DEFAULT_FEE_STRUCTURE,
    6,
    { quarterly: true, halfYearly: true, annual: false },
    100
  );
  // 6 * 100 + 2 * 300 = 1200 -> fully paid!
  assert.equal(sibSummary.monthlyFee, 100);
  assert.equal(sibSummary.expectedToDate, 1200);
  assert.equal(sibSummary.pendingBalance, 0);
  assert.equal(sibSummary.status, 'Paid');
});

test('Family grouping links siblings by 10-digit mobile number', () => {
  const db = makeTestDatabase();
  const families = groupStudentsByFamily(db.students, db.receipts, db.settings);
  assert.equal(families.length, 1);
  assert.equal(families[0].students.length, 3);
});

test('Aadhaar masking keeps only last 4 digits', () => {
  assert.equal(maskAadhaarInput('1234 5678 9012'), 'XXXX-XXXX-9012');
  assert.equal(maskAadhaarInput(''), '');
});

test('WhatsApp URL normalizes Indian phone numbers properly', () => {
  const url = buildWhatsAppUrl('9837647730', 'Assalamu Alaikum');
  assert.ok(url?.startsWith('https://wa.me/919837647730?text='));
  assert.equal(buildWhatsAppUrl('12345', 'Invalid'), null);
});

test('Document Studio HTML sanitizer removes script tags and inline event handlers', () => {
  const dirty = '<p onclick="alert(1)">Hello</p><script>evil()</script><strong>World</strong>';
  const clean = sanitizeDocumentHtml(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('onclick'), false);
  assert.equal(clean.includes('<strong>World</strong>'), true);
});

test('Admission and fee validations reject invalid inputs cleanly', () => {
  assert.equal(
    validateAdmissionForm({
      name: '',
      fatherName: 'Father',
      motherName: 'Mother',
      className: 'Class 1',
      phone: '123',
      dob: '',
      address: 'UP',
    }).valid,
    false
  );
  assert.equal(
    validateFeeCollection({ studentId: 's1', amount: 0, monthLabel: 'April', date: '2026-04-01' })
      .valid,
    false
  );
});

test('Session promotion advances classes and graduates Class 8', () => {
  const db = makeTestDatabase();
  const res = promoteAcademicSession(db.students, db.settings.classes);
  assert.equal(res.graduatedCount, 3); // 3 active Class 8 students in fixture
  assert.equal(res.promotedCount, 3); // Nursery, Class 2, Class 5
  assert.equal(res.students.find((s) => s.id === 'stu-01')?.status, 'Passed Out');
  assert.equal(res.students.find((s) => s.id === 'stu-02')?.className, 'Class 6');
});

test('Bulk CSV parser imports valid rows and skips invalid rows with clear errors', () => {
  const csv = [
    'Name,Class,Father,Mother,Gender,DOB,Mobile,Address,FeeOverride,SRNo,PEN',
    'Bilal Khan,3,Salim Khan,Shama,Male,2017-04-12,9837556677,"Deepa Sarai, Sambhal",0,SR-999,PEN-12',
    'Bad Row,Class 99,Father,Mother,Male,2017-04-12,123,Addr,,,',
  ].join('\n');
  const res = parseStudentsCsv(csv, [], DEFAULT_SETTINGS.classes, '2026-04-01');
  assert.equal(res.imported.length, 1);
  assert.equal(res.imported[0].className, 'Class 3');
  assert.equal(res.imported[0].srNo, 'SR-999');
  assert.equal(res.errors.length, 1);
});

test('Health self-check detects duplicates & orphan records and auto-repair fixes them', () => {
  const db = makeTestDatabase();
  db.students.push({ ...db.students[0], id: 'stu-dup', name: 'Duplicate Kid' });
  db.exams.push({
    id: 'orphan-1',
    studentId: 'ghost-id',
    term: 'Half Yearly',
    className: 'Class 8',
    marks: [],
    remarks: '',
  });
  const reportBefore = runSystemHealthCheck(db, {
    indexedDbAvailable: true,
    usedBytes: 1024,
    quotaBytes: 1024 * 1024 * 500,
  });
  assert.equal(reportBefore.status, 'attention');
  const repaired = autoRepairDatabase(db);
  assert.ok(repaired.fixedCount >= 2);
  const reportAfter = runSystemHealthCheck(repaired.repairedDb, {
    indexedDbAvailable: true,
    usedBytes: 1024,
    quotaBytes: 1024 * 1024 * 500,
  });
  assert.equal(
    reportAfter.issues.some((i) => i.autoFixable),
    false
  );
});

test('Legacy demo backup normalization and fresh production database work cleanly', () => {
  const fresh = createEmptyProductionDatabase(DEFAULT_SETTINGS);
  assert.equal(fresh.students.length, 0);
  assert.equal(fresh.settings.udiseCode, '098681301610');

  const legacyNormalized = normalizeImportedDatabase(
    {
      settings: {
        ...DEFAULT_SETTINGS,
        feeStructure: {
          Nursery: { monthlyTuition: 550, annualCharges: 1200, monthlySchoolFee: undefined as unknown as number, admissionFee: 1000, examFeePerTerm: 300 },
        },
      },
      staff: [
        {
          id: 'old-1',
          employeeId: 'E1',
          name: 'Old Teacher',
          category: 'Teacher',
          designation: 'Teacher',
          subject: 'Urdu',
          classTeacherOf: 'LKG',
          qualification: 'B.A.',
          phone: '9837000000',
          joiningDate: '2020-01-01',
          monthlySalary: 10000,
          salaryPaidThisMonth: true,
          salaryPaidMonths: undefined as unknown as string[],
          status: 'Active',
        },
      ],
      exams: [
        {
          id: 'ox1',
          studentId: 's1',
          term: 'Unit Test 1' as unknown as 'Quarterly',
          className: 'LKG',
          marks: [],
          remarks: '',
        },
      ],
    },
    DEFAULT_SETTINGS
  );

  assert.equal(legacyNormalized.settings.feeStructure.Nursery.monthlySchoolFee, 550);
  assert.equal(legacyNormalized.staff[0].salaryPaidMonths.length, 1);
  assert.equal(legacyNormalized.exams[0].term, 'Quarterly');
  assert.ok(generateNextAdmissionNo([], 2026).startsWith('HNM-2026-'));
  assert.ok(generateNextReceiptNo([], 2026).startsWith('RCP-2026-'));
  assert.equal(buildCsvContent(['A', 'B'], [['1,2', 'He said "hi"']]), 'A,B\n"1,2","He said ""hi"""');
});
