import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileCheck2,
  FolderLock,
  IdCard,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  FeeReceipt,
  Gender,
  SchoolSettings,
  Student,
  StudentDocType,
  StudentDocument,
  StudentStatus,
} from '../types/school';
import {
  buildCsvContent,
  formatINR,
  generateNextAdmissionNo,
  getClassFeeConfig,
  getNextRollNoForClass,
  getTodayIso,
  groupStudentsByFamily,
  maskAadhaarInput,
  parseStudentsCsv,
  validateAdmissionForm,
} from '../utils/schoolLogic';
import { PrintHeader } from './PrintHeader';
import { SchoolLogo } from './SchoolLogo';

interface StudentsViewProps {
  settings: SchoolSettings;
  students: Student[];
  receipts: FeeReceipt[];
  initialClassFilter?: string;
  autoOpenNewModal?: boolean;
  onAutoOpenConsumed?: () => void;
  onAddStudent: (student: Student) => void;
  onBulkAddStudents: (newStudents: Student[]) => void;
  onUpdateStudent: (student: Student) => void;
  onDeleteStudent: (studentId: string) => void;
}

const DOC_TYPES: StudentDocType[] = [
  'Passport Photo',
  'Aadhaar Scan (Optional)',
  'Parent ID (Optional)',
  'Birth Certificate',
  'Previous School TC',
  'Custom Document',
];

const EMPTY_FORM = (defaultClass: string) => ({
  admissionNo: '',
  srNo: '',
  name: '',
  fatherName: '',
  fatherOccupation: '',
  motherName: '',
  className: defaultClass,
  section: '',
  gender: 'Male' as Gender,
  dob: '2017-05-10',
  phone: '',
  address: '',
  aadhaarMasked: '',
  penApaarId: '',
  bloodGroup: '',
  category: 'General',
  religion: 'Islam',
  previousSchool: '',
  transportRoute: '',
  isThirdSiblingConcession: false,
  monthlyFeeOverride: '',
  photoDataUrl: null as string | null,
  status: 'Active' as StudentStatus,
});

function resizeImageToDataUrl(file: File, maxPx = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('File read failed'));
      reader.readAsDataURL(file);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  settings,
  students,
  receipts,
  initialClassFilter = 'All',
  autoOpenNewModal = false,
  onAutoOpenConsumed,
  onAddStudent,
  onBulkAddStudents,
  onUpdateStudent,
  onDeleteStudent,
}) => {
  const defaultClass = settings.classes[0] ?? 'Nursery';
  const [viewMode, setViewMode] = useState<'directory' | 'families'>('directory');
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>(initialClassFilter);
  const [statusFilter, setStatusFilter] = useState<StudentStatus | 'All'>('Active');

  const [showModal, setShowModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [form, setForm] = useState(() => EMPTY_FORM(defaultClass));
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [idCardStudent, setIdCardStudent] = useState<Student | null>(null);
  const [showBatchIdModal, setShowBatchIdModal] = useState(false);
  const [admissionPrintStudent, setAdmissionPrintStudent] = useState<Student | null>(null);
  const [certStudent, setCertStudent] = useState<Student | null>(null);
  const [certType, setCertType] = useState<'bonafide' | 'character' | 'tc'>('bonafide');
  const [tcReason, setTcReason] = useState('Parent relocation');

  const [lockerStudent, setLockerStudent] = useState<Student | null>(null);
  const [newDocType, setNewDocType] = useState<StudentDocType>('Birth Certificate');
  const [newDocLabel, setNewDocLabel] = useState('');
  const [newDocConsent, setNewDocConsent] = useState(false);
  const [docStatusMsg, setDocStatusMsg] = useState('');
  const docFileInputRef = useRef<HTMLInputElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importSummary, setImportSummary] = useState<{ imported: number; errors: string[] } | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setClassFilter(initialClassFilter);
  }, [initialClassFilter]);

  useEffect(() => {
    if (autoOpenNewModal) {
      openNewAdmission();
      onAutoOpenConsumed?.();
    }
  }, [autoOpenNewModal]);

  // Keep lockerStudent synced after updates
  useEffect(() => {
    if (lockerStudent) {
      const updated = students.find((s) => s.id === lockerStudent.id);
      if (updated) setLockerStudent(updated);
    }
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => (statusFilter === 'All' ? true : s.status === statusFilter))
      .filter((s) => (classFilter === 'All' ? true : s.className === classFilter))
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q) ||
          (s.srNo ?? '').toLowerCase().includes(q) ||
          s.fatherName.toLowerCase().includes(q) ||
          s.phone.includes(q)
        );
      })
      .sort((a, b) => {
        const clsDiff = settings.classes.indexOf(a.className) - settings.classes.indexOf(b.className);
        if (clsDiff !== 0) return clsDiff;
        return a.rollNo - b.rollNo;
      });
  }, [students, classFilter, statusFilter, searchQuery, settings.classes]);

  const familyGroups = useMemo(
    () => groupStudentsByFamily(students, receipts, settings),
    [students, receipts, settings]
  );

  const openNewAdmission = () => {
    setEditingStudent(null);
    setForm({
      ...EMPTY_FORM(classFilter !== 'All' ? classFilter : defaultClass),
      admissionNo: generateNextAdmissionNo(students),
    });
    setFormErrors({});
    setShowModal(true);
  };

  const openEditStudent = (student: Student) => {
    setEditingStudent(student);
    setForm({
      admissionNo: student.admissionNo,
      srNo: student.srNo ?? '',
      name: student.name,
      fatherName: student.fatherName,
      fatherOccupation: student.fatherOccupation ?? '',
      motherName: student.motherName,
      className: student.className,
      section: student.section ?? '',
      gender: student.gender,
      dob: student.dob,
      phone: student.phone,
      address: student.address,
      aadhaarMasked: student.aadhaarMasked ?? '',
      penApaarId: student.penApaarId ?? '',
      bloodGroup: student.bloodGroup ?? '',
      category: student.category ?? 'General',
      religion: student.religion ?? 'Islam',
      previousSchool: student.previousSchool ?? '',
      transportRoute: student.transportRoute ?? '',
      isThirdSiblingConcession: Boolean(student.isThirdSiblingConcession),
      monthlyFeeOverride: student.monthlyFeeOverride ? String(student.monthlyFeeOverride) : '',
      photoDataUrl: student.photoDataUrl ?? null,
      status: student.status,
    });
    setFormErrors({});
    setShowModal(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4_000_000) return;
    const dataUrl = await resizeImageToDataUrl(file, 360);
    setForm((prev) => ({ ...prev, photoDataUrl: dataUrl }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateAdmissionForm(form);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    const overrideNum = Number(form.monthlyFeeOverride);
    const monthlyFeeOverride =
      form.monthlyFeeOverride.trim() !== '' && Number.isFinite(overrideNum) && overrideNum >= 0
        ? overrideNum
        : undefined;

    const cleanAadhaar = form.aadhaarMasked.trim() ? maskAadhaarInput(form.aadhaarMasked) : undefined;

    if (editingStudent) {
      onUpdateStudent({
        ...editingStudent,
        admissionNo: form.admissionNo.trim() || editingStudent.admissionNo,
        srNo: form.srNo.trim() || undefined,
        name: form.name.trim(),
        fatherName: form.fatherName.trim(),
        fatherOccupation: form.fatherOccupation.trim() || undefined,
        motherName: form.motherName.trim(),
        className: form.className,
        section: form.section.trim() || undefined,
        gender: form.gender,
        dob: form.dob,
        phone: form.phone.replace(/\D/g, ''),
        address: form.address.trim(),
        aadhaarMasked: cleanAadhaar,
        penApaarId: form.penApaarId.trim() || undefined,
        bloodGroup: form.bloodGroup.trim() || undefined,
        category: form.category.trim() || undefined,
        religion: form.religion.trim() || undefined,
        previousSchool: form.previousSchool.trim() || undefined,
        transportRoute: form.transportRoute.trim() || undefined,
        isThirdSiblingConcession: form.isThirdSiblingConcession,
        monthlyFeeOverride,
        photoDataUrl: form.photoDataUrl,
        status: form.status,
      });
    } else {
      const newStudent: Student = {
        id: `stu-${Date.now()}`,
        admissionNo: form.admissionNo.trim() || generateNextAdmissionNo(students),
        srNo: form.srNo.trim() || undefined,
        rollNo: getNextRollNoForClass(students, form.className),
        name: form.name.trim(),
        fatherName: form.fatherName.trim(),
        fatherOccupation: form.fatherOccupation.trim() || undefined,
        motherName: form.motherName.trim(),
        className: form.className,
        section: form.section.trim() || undefined,
        gender: form.gender,
        dob: form.dob,
        phone: form.phone.replace(/\D/g, ''),
        address: form.address.trim(),
        admissionDate: getTodayIso(),
        aadhaarMasked: cleanAadhaar,
        penApaarId: form.penApaarId.trim() || undefined,
        bloodGroup: form.bloodGroup.trim() || undefined,
        category: form.category.trim() || undefined,
        religion: form.religion.trim() || undefined,
        previousSchool: form.previousSchool.trim() || undefined,
        transportRoute: form.transportRoute.trim() || undefined,
        isThirdSiblingConcession: form.isThirdSiblingConcession,
        monthlyFeeOverride,
        photoDataUrl: form.photoDataUrl,
        documents: [],
        status: 'Active',
      };
      onAddStudent(newStudent);
    }

    setShowModal(false);
  };

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !lockerStudent) return;
    setDocStatusMsg('');

    const isSensitive =
      newDocType === 'Aadhaar Scan (Optional)' || newDocType === 'Parent ID (Optional)';
    if (isSensitive && !newDocConsent) {
      setDocStatusMsg('Please confirm parent consent before uploading optional identity scans.');
      if (docFileInputRef.current) docFileInputRef.current.value = '';
      return;
    }
    if (file.size > 3_500_000) {
      setDocStatusMsg('File is too large. Please upload images/PDFs smaller than 3.5 MB.');
      if (docFileInputRef.current) docFileInputRef.current.value = '';
      return;
    }

    const dataUrl = await resizeImageToDataUrl(file, 1000);
    const docItem: StudentDocument = {
      id: `sdoc-${Date.now()}`,
      label: newDocLabel.trim() || newDocType,
      docType: newDocType,
      dataUrl,
      mimeType: file.type.startsWith('image/') ? 'image/jpeg' : file.type || 'application/octet-stream',
      uploadedAt: getTodayIso(),
      parentConsentConfirmed: !isSensitive || newDocConsent,
    };
    const nextDocs = [...(lockerStudent.documents ?? []), docItem];
    onUpdateStudent({
      ...lockerStudent,
      documents: nextDocs,
      parentConsentForDocs: lockerStudent.parentConsentForDocs || newDocConsent,
      photoDataUrl:
        newDocType === 'Passport Photo' ? dataUrl : lockerStudent.photoDataUrl,
    });
    setNewDocLabel('');
    setNewDocConsent(false);
    setDocStatusMsg('Document saved securely inside browser IndexedDB locker.');
    if (docFileInputRef.current) docFileInputRef.current.value = '';
  };

  const handleDeleteDocument = (docId: string) => {
    if (!lockerStudent) return;
    const nextDocs = (lockerStudent.documents ?? []).filter((d) => d.id !== docId);
    onUpdateStudent({ ...lockerStudent, documents: nextDocs });
    setDocStatusMsg('Document permanently deleted from this student record.');
  };

  const handleExportCsv = () => {
    const csv = buildCsvContent(
      [
        'Admission No',
        'SR No',
        'Roll No',
        'Student Name',
        'Class',
        'Father Name',
        'Mother Name',
        'Gender',
        'DOB',
        'Mobile',
        'Address',
        'Monthly Fee',
        '3rd Sibling',
        'Status',
      ],
      filteredStudents.map((s) => {
        const feeCfg = getClassFeeConfig(settings.feeStructure, s.className);
        const effFee = s.isThirdSiblingConcession
          ? settings.thirdSiblingMonthlyFee
          : s.monthlyFeeOverride ?? feeCfg.monthlySchoolFee;
        return [
          s.admissionNo,
          s.srNo ?? '',
          s.rollNo,
          s.name,
          s.className,
          s.fatherName,
          s.motherName,
          s.gender,
          s.dob,
          s.phone,
          s.address,
          effFee,
          s.isThirdSiblingConcession ? 'Yes' : 'No',
          s.status,
        ];
      })
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HNM-Students-${getTodayIso()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsvTemplate = () => {
    const template = buildCsvContent(
      [
        'Student Name',
        'Class',
        'Father Name',
        'Mother Name',
        'Gender',
        'DOB (YYYY-MM-DD)',
        'Mobile (10 digits)',
        'Address',
        'Fee Override (Optional)',
        'SR No (Optional)',
        'PEN/APAAR (Optional)',
      ],
      [['Bilal Khan', 'Class 1', 'Salim Khan', 'Shama Begum', 'Male', '2019-05-12', '9837001122', 'Deepa Sarai, Sambhal', '', 'SR-501', '']]
    );
    const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'HNM-Student-Import-Template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = parseStudentsCsv(String(reader.result), students, settings.classes, getTodayIso());
      if (result.imported.length > 0) {
        onBulkAddStudents(result.imported);
      }
      setImportSummary({ imported: result.imported.length, errors: result.errors });
      if (csvInputRef.current) csvInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const isBw = settings.printerMode === 'bw';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Students &amp; Admissions
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {filteredStudents.length} shown · No fixed licence cap · Editable SR/Admission register, family grouping &amp; private document locker
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={() => setShowBatchIdModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-45 cursor-pointer whitespace-nowrap"
          >
            <IdCard className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Batch IDs</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setImportSummary(null);
              setShowImportModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={openNewAdmission}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Admission</span>
          </button>
        </div>
      </div>

      {/* View Switcher */}
      <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'directory'}
          onClick={() => setViewMode('directory')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
            viewMode === 'directory'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Student Directory
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'families'}
          onClick={() => setViewMode('families')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
            viewMode === 'families'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Users className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Family / Siblings ({familyGroups.length})</span>
        </button>
      </div>

      {viewMode === 'directory' ? (
        <>
          {/* Filter Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student, Admission/SR No., father name, or phone..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <select
              aria-label="Filter by class"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Classes</option>
              {settings.classes.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StudentStatus | 'All')}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="Active">Active Students</option>
              <option value="TC Issued">TC Issued</option>
              <option value="Passed Out">Passed Out</option>
              <option value="All">All Statuses</option>
            </select>
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                    <th className="py-3 px-4">Adm / SR No.</th>
                    <th className="py-3 px-4">Student &amp; Parents</th>
                    <th className="py-3 px-4">Class</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4 text-right">Monthly School Fee</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-sm text-slate-500 dark:text-slate-400">
                        No students match your filter. Add a new admission or import students via CSV.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((stu) => {
                      const feeCfg = getClassFeeConfig(settings.feeStructure, stu.className);
                      const effFee = stu.isThirdSiblingConcession
                        ? settings.thirdSiblingMonthlyFee
                        : stu.monthlyFeeOverride ?? feeCfg.monthlySchoolFee;
                      const docCount = stu.documents?.length ?? 0;
                      return (
                        <tr key={stu.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                            <p className="text-slate-800 dark:text-slate-200">{stu.admissionNo}</p>
                            {stu.srNo && <p className="text-slate-500">SR: {stu.srNo}</p>}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {stu.name}
                              {stu.status !== 'Active' && (
                                <span className="ml-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                                  ({stu.status})
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              S/D of {stu.fatherName} &amp; {stu.motherName}
                            </p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-medium text-slate-800 dark:text-slate-200">
                              {stu.className}
                              {stu.section ? ` (${stu.section})` : ''}
                            </p>
                            <p className="text-xs text-slate-500">Roll #{stu.rollNo} · {stu.gender}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-mono text-xs text-slate-800 dark:text-slate-200">{stu.phone}</p>
                            <p className="text-xs text-slate-500 truncate max-w-[170px]">{stu.address}</p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {formatINR(effFee)}
                            </p>
                            {stu.isThirdSiblingConcession && (
                              <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                                3rd Sibling Rate
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setDocStatusMsg('');
                                  setLockerStudent(stu);
                                }}
                                aria-label={`Document locker for ${stu.name}`}
                                title={`Document Locker (${docCount})`}
                                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <FolderLock className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setIdCardStudent(stu)}
                                aria-label={`ID Card for ${stu.name}`}
                                title="Student ID Card"
                                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <IdCard className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setAdmissionPrintStudent(stu)}
                                aria-label={`Admission form for ${stu.name}`}
                                title="Print Admission Form"
                                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Printer className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCertType('bonafide');
                                  setCertStudent(stu);
                                }}
                                aria-label={`Certificate for ${stu.name}`}
                                title="Bonafide / Character / TC"
                                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <FileCheck2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditStudent(stu)}
                                aria-label={`Edit ${stu.name}`}
                                title="Edit Record"
                                className="p-1.5 rounded-md text-[#7F1D1D] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(stu)}
                                aria-label={`Delete ${stu.name}`}
                                title="Delete"
                                className="p-1.5 rounded-md text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Family / Siblings View */
        <div className="space-y-4">
          {familyGroups.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No sibling groups detected yet. Students sharing the same 10-digit parent mobile number are automatically grouped here to help apply the 3rd Sibling ₹{settings.thirdSiblingMonthlyFee}/month rule.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {familyGroups.map((fam) => (
                <div
                  key={fam.phoneKey}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {fam.fatherName}&apos;s Family ({fam.students.length} siblings)
                      </h2>
                      <p className="text-xs font-mono text-slate-500">Mobile: {fam.phoneKey}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">Combined Due</p>
                      <p className="text-sm font-bold font-mono tabular-nums text-[#7F1D1D] dark:text-rose-400">
                        {formatINR(fam.totalPending)}
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                    {fam.students.map((member) => (
                      <div key={member.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <div>
                          <p className="font-medium text-slate-900 dark:text-slate-100">{member.name}</p>
                          <p className="text-xs text-slate-500">{member.className} · {member.admissionNo}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateStudent({
                              ...member,
                              isThirdSiblingConcession: !member.isThirdSiblingConcession,
                            })
                          }
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border cursor-pointer ${
                            member.isThirdSiblingConcession
                              ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                              : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {member.isThirdSiblingConcession
                            ? `3rd Sibling ₹${settings.thirdSiblingMonthlyFee}/m`
                            : 'Apply ₹100 Rule'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Student Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-form-title"
        >
          <div className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h2 id="student-form-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingStudent ? `Edit Student — ${editingStudent.name}` : 'New Student Admission'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close student form"
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1">
              <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="w-16 h-20 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden flex items-center justify-center text-[10px] text-slate-400">
                  {form.photoDataUrl ? (
                    <img src={form.photoDataUrl} alt="Student preview" className="w-full h-full object-cover" />
                  ) : (
                    <span>Photo</span>
                  )}
                </div>
                <div className="space-y-1.5">
                  <input ref={photoInputRef} type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    Upload Passport Photo
                  </button>
                  <p className="text-[11px] text-slate-500">Printed on ID Card &amp; Admission Form. Optional.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="stu-adm" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Admission No. (Editable for Old Registers)
                  </label>
                  <input
                    id="stu-adm"
                    type="text"
                    value={form.admissionNo}
                    onChange={(e) => setForm({ ...form, admissionNo: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="stu-sr" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Scholar Register (SR) No.
                  </label>
                  <input
                    id="stu-sr"
                    type="text"
                    value={form.srNo}
                    onChange={(e) => setForm({ ...form, srNo: e.target.value })}
                    placeholder="e.g. SR-410"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="stu-class" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Class *
                  </label>
                  <select
                    id="stu-class"
                    value={form.className}
                    onChange={(e) => setForm({ ...form, className: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {settings.classes.map((cls) => (
                      <option key={cls} value={cls}>{cls}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="stu-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Student Full Name *
                  </label>
                  <input
                    id="stu-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  {formErrors.name && <p className="text-[11px] text-red-600 mt-0.5">{formErrors.name}</p>}
                </div>

                <div>
                  <label htmlFor="stu-father" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Father&apos;s Name *
                  </label>
                  <input
                    id="stu-father"
                    type="text"
                    value={form.fatherName}
                    onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  {formErrors.fatherName && <p className="text-[11px] text-red-600 mt-0.5">{formErrors.fatherName}</p>}
                </div>

                <div>
                  <label htmlFor="stu-mother" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Mother&apos;s Name *
                  </label>
                  <input
                    id="stu-mother"
                    type="text"
                    value={form.motherName}
                    onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  {formErrors.motherName && <p className="text-[11px] text-red-600 mt-0.5">{formErrors.motherName}</p>}
                </div>

                <div>
                  <label htmlFor="stu-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Parent Mobile (10 digits) *
                  </label>
                  <input
                    id="stu-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  {formErrors.phone && <p className="text-[11px] text-red-600 mt-0.5">{formErrors.phone}</p>}
                </div>

                <div>
                  <label htmlFor="stu-dob" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Date of Birth *
                  </label>
                  <input
                    id="stu-dob"
                    type="date"
                    value={form.dob}
                    onChange={(e) => setForm({ ...form, dob: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="stu-gender" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Gender
                  </label>
                  <select
                    id="stu-gender"
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="stu-address" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Full Residential Address *
                  </label>
                  <input
                    id="stu-address"
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  {formErrors.address && <p className="text-[11px] text-red-600 mt-0.5">{formErrors.address}</p>}
                </div>

                <div>
                  <label htmlFor="stu-occ" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Father&apos;s Occupation
                  </label>
                  <input
                    id="stu-occ"
                    type="text"
                    value={form.fatherOccupation}
                    onChange={(e) => setForm({ ...form, fatherOccupation: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="stu-aadhaar" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Aadhaar Last 4 Digits (Optional, Masked)
                  </label>
                  <input
                    id="stu-aadhaar"
                    type="text"
                    value={form.aadhaarMasked}
                    onChange={(e) => setForm({ ...form, aadhaarMasked: e.target.value })}
                    placeholder="Optional — auto masked"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="stu-pen" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    PEN / APAAR ID (Optional)
                  </label>
                  <input
                    id="stu-pen"
                    type="text"
                    value={form.penApaarId}
                    onChange={(e) => setForm({ ...form, penApaarId: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="stu-blood" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Blood Group
                  </label>
                  <input
                    id="stu-blood"
                    type="text"
                    value={form.bloodGroup}
                    onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                    placeholder="e.g. B+, O+"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="stu-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    id="stu-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="General">General</option>
                    <option value="OBC">OBC</option>
                    <option value="SC">SC</option>
                    <option value="ST">ST</option>
                    <option value="Minority">Minority</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="stu-rel" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Religion
                  </label>
                  <input
                    id="stu-rel"
                    type="text"
                    value={form.religion}
                    onChange={(e) => setForm({ ...form, religion: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="stu-prev" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Previous School Name
                  </label>
                  <input
                    id="stu-prev"
                    type="text"
                    value={form.previousSchool}
                    onChange={(e) => setForm({ ...form, previousSchool: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="stu-override" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Custom Monthly Fee Override (₹)
                  </label>
                  <input
                    id="stu-override"
                    type="number"
                    min="0"
                    value={form.monthlyFeeOverride}
                    onChange={(e) => setForm({ ...form, monthlyFeeOverride: e.target.value })}
                    placeholder="Optional concession"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                {editingStudent && (
                  <div>
                    <label htmlFor="stu-status" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Student Status
                    </label>
                    <select
                      id="stu-status"
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Active">Active</option>
                      <option value="TC Issued">TC Issued</option>
                      <option value="Passed Out">Passed Out</option>
                    </select>
                  </div>
                )}

                <label className="sm:col-span-2 lg:col-span-3 flex items-center gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isThirdSiblingConcession}
                    onChange={(e) => setForm({ ...form, isThirdSiblingConcession: e.target.checked })}
                    className="w-4 h-4 accent-[#7F1D1D]"
                  />
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    Apply <strong>3rd Sibling Concession</strong> (Monthly School Fee set to ₹{settings.thirdSiblingMonthlyFee}/month)
                  </span>
                </label>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold rounded-lg bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white cursor-pointer"
                >
                  {editingStudent ? 'Save Changes' : 'Save Admission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Digital Document Locker Modal (Privacy-First) */}
      {lockerStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Student Digital Document Locker"
        >
          <div className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Document Locker — {lockerStudent.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Private local IndexedDB storage · Aadhaar uploads are strictly optional &amp; require parent consent
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLockerStudent(null)}
                aria-label="Close document locker"
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="doc-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Document Category
                    </label>
                    <select
                      id="doc-type"
                      value={newDocType}
                      onChange={(e) => setNewDocType(e.target.value as StudentDocType)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {DOC_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="doc-label" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Custom Title (Optional)
                    </label>
                    <input
                      id="doc-label"
                      type="text"
                      value={newDocLabel}
                      onChange={(e) => setNewDocLabel(e.target.value)}
                      placeholder="e.g. Caste Certificate"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                {(newDocType === 'Aadhaar Scan (Optional)' || newDocType === 'Parent ID (Optional)') && (
                  <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newDocConsent}
                      onChange={(e) => setNewDocConsent(e.target.checked)}
                      className="mt-0.5 accent-[#7F1D1D]"
                    />
                    <span>
                      Parent/Guardian consent obtained to store this optional identity copy privately on this school office device. Use encrypted backups (`.hnmenc`) when exporting.
                    </span>
                  </label>
                )}

                <div className="flex items-center gap-3">
                  <input
                    ref={docFileInputRef}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleUploadDocument}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => docFileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo / PDF</span>
                  </button>
                  {docStatusMsg && (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {docStatusMsg}
                    </span>
                  )}
                </div>
              </div>

              {(lockerStudent.documents ?? []).length === 0 ? (
                <p className="text-sm text-center text-slate-500 py-6">
                  No documents attached to this student yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                  {(lockerStudent.documents ?? []).map((doc) => (
                    <div key={doc.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {doc.mimeType.startsWith('image/') && (
                          <img src={doc.dataUrl} alt={doc.label} className="w-11 h-11 rounded object-cover border border-slate-200 dark:border-slate-700 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {doc.label}
                          </p>
                          <p className="text-xs text-slate-500">
                            {doc.docType} · Uploaded {doc.uploadedAt}
                            {doc.parentConsentConfirmed ? ' · Consent confirmed' : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={doc.dataUrl}
                          download={`${lockerStudent.name}-${doc.label}`}
                          className="text-xs font-semibold text-[#7F1D1D] dark:text-rose-400 hover:underline"
                        >
                          Download
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteDocument(doc.id)}
                          aria-label={`Delete ${doc.label}`}
                          className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Printable Single Student ID Card */}
      {idCardStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Student ID Card"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="no-print px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Student ID Card Preview</h2>
              <button type="button" onClick={() => setIdCardStudent(null)} className="p-1.5 cursor-pointer" aria-label="Close ID card">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 flex justify-center">
              <div className={`print-only-sheet w-80 rounded-lg border-2 p-4 bg-white text-slate-900 ${isBw ? 'border-slate-900' : 'border-[#7F1D1D]'}`}>
                <PrintHeader settings={settings} documentTitle="STUDENT IDENTITY CARD" compact />
                <div className="mt-3 flex gap-3 items-center">
                  <div className="w-16 h-20 border border-slate-300 rounded overflow-hidden shrink-0 flex items-center justify-center text-[10px] text-slate-400">
                    {idCardStudent.photoDataUrl ? (
                      <img src={idCardStudent.photoDataUrl} alt={idCardStudent.name} className="w-full h-full object-cover" />
                    ) : (
                      <span>Photo</span>
                    )}
                  </div>
                  <div className="text-[11px] space-y-0.5 leading-snug">
                    <p className="text-xs font-extrabold uppercase text-slate-900">{idCardStudent.name}</p>
                    <p><strong>Class:</strong> {idCardStudent.className} (Roll #{idCardStudent.rollNo})</p>
                    <p><strong>Father:</strong> {idCardStudent.fatherName}</p>
                    <p><strong>DOB:</strong> {idCardStudent.dob}</p>
                    <p><strong>Adm No.:</strong> <span className="font-mono">{idCardStudent.admissionNo}</span></p>
                    <p><strong>Phone:</strong> <span className="font-mono">{idCardStudent.phone}</span></p>
                  </div>
                </div>
                <div className="mt-4 pt-2 border-t border-slate-200 flex justify-between text-[9px] text-slate-600">
                  <span>Session {settings.academicSession}</span>
                  <span className="font-bold text-slate-900">Principal: {settings.principalName}</span>
                </div>
              </div>
            </div>
            <div className="no-print px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button type="button" onClick={() => setIdCardStudent(null)} className="px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Close</button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#7F1D1D] text-white cursor-pointer">
                <Printer className="w-3.5 h-3.5" />
                <span>Print ID Card</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch ID Cards (6 per A4) */}
      {showBatchIdModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Batch Student ID Cards"
        >
          <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="no-print px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h2 className="text-sm font-semibold">Batch ID Cards ({filteredStudents.length} students)</h2>
              <button type="button" onClick={() => setShowBatchIdModal(false)} className="p-1.5 cursor-pointer" aria-label="Close batch IDs">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              <div className="print-only-sheet grid grid-cols-2 gap-3 bg-white text-slate-900">
                {filteredStudents.map((stu) => (
                  <div key={stu.id} className={`border-2 rounded-lg p-3 ${isBw ? 'border-slate-900' : 'border-[#7F1D1D]'}`}>
                    <div className="flex items-center gap-2 border-b pb-1.5 border-slate-300">
                      <SchoolLogo customLogoDataUrl={settings.customLogoDataUrl} schoolName={settings.schoolShortName} size="sm" />
                      <div className="min-w-0">
                        <p className={`text-[10px] font-extrabold uppercase truncate ${isBw ? 'text-slate-900' : 'text-[#7F1D1D]'}`}>
                          {settings.schoolShortName}
                        </p>
                        <p className="text-[8px] text-slate-600 truncate">Affi: {settings.affiliationNo} · {settings.principalPhone}</p>
                      </div>
                    </div>
                    <div className="mt-2 flex gap-2.5 items-center text-[10px]">
                      <div className="w-12 h-14 border border-slate-300 rounded overflow-hidden shrink-0 flex items-center justify-center text-[8px] text-slate-400">
                        {stu.photoDataUrl ? <img src={stu.photoDataUrl} alt={stu.name} className="w-full h-full object-cover" /> : 'Photo'}
                      </div>
                      <div className="leading-tight space-y-0.5">
                        <p className="font-bold text-[11px] uppercase">{stu.name}</p>
                        <p>{stu.className} · Roll #{stu.rollNo}</p>
                        <p>F: {stu.fatherName}</p>
                        <p className="font-mono">{stu.phone}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="no-print px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0">
              <button type="button" onClick={() => setShowBatchIdModal(false)} className="px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Close</button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#7F1D1D] text-white cursor-pointer">
                <Printer className="w-3.5 h-3.5" />
                <span>Print All ID Cards</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Official Admission Form */}
      {admissionPrintStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Printable Admission Form"
        >
          <div className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="no-print px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h2 className="text-sm font-semibold">Admission Form — {admissionPrintStudent.name}</h2>
              <button type="button" onClick={() => setAdmissionPrintStudent(null)} className="p-1.5 cursor-pointer" aria-label="Close admission form">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <div className={`print-only-sheet border-2 rounded-lg p-6 bg-white text-slate-900 ${isBw ? 'border-slate-900' : 'border-[#7F1D1D]'}`}>
                <PrintHeader settings={settings} documentTitle={`ADMISSION FORM — SESSION ${settings.academicSession}`} />
                <div className="mt-4 flex justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <p><strong>Admission No.:</strong> <span className="font-mono">{admissionPrintStudent.admissionNo}</span></p>
                    <p><strong>SR No.:</strong> <span className="font-mono">{admissionPrintStudent.srNo ?? '—'}</span></p>
                    <p><strong>Date of Admission:</strong> {admissionPrintStudent.admissionDate}</p>
                    <p><strong>Class Admitted:</strong> {admissionPrintStudent.className}</p>
                  </div>
                  <div className="w-20 h-24 border border-slate-400 flex items-center justify-center text-[10px] text-slate-500 overflow-hidden">
                    {admissionPrintStudent.photoDataUrl ? (
                      <img src={admissionPrintStudent.photoDataUrl} alt={admissionPrintStudent.name} className="w-full h-full object-cover" />
                    ) : (
                      'Paste Photo'
                    )}
                  </div>
                </div>
                <table className="mt-4 w-full text-xs border border-slate-300 border-collapse">
                  <tbody className="divide-y divide-slate-300">
                    <tr><td className="p-2 font-semibold bg-slate-50 w-44">Student Name</td><td className="p-2 font-bold uppercase">{admissionPrintStudent.name}</td></tr>
                    <tr><td className="p-2 font-semibold bg-slate-50">Father&apos;s Name &amp; Occupation</td><td className="p-2">{admissionPrintStudent.fatherName} {admissionPrintStudent.fatherOccupation ? `(${admissionPrintStudent.fatherOccupation})` : ''}</td></tr>
                    <tr><td className="p-2 font-semibold bg-slate-50">Mother&apos;s Name</td><td className="p-2">{admissionPrintStudent.motherName}</td></tr>
                    <tr><td className="p-2 font-semibold bg-slate-50">Date of Birth / Gender</td><td className="p-2">{admissionPrintStudent.dob} · {admissionPrintStudent.gender}</td></tr>
                    <tr><td className="p-2 font-semibold bg-slate-50">Blood Group / Category / Religion</td><td className="p-2">{admissionPrintStudent.bloodGroup || '—'} · {admissionPrintStudent.category || '—'} · {admissionPrintStudent.religion || '—'}</td></tr>
                    <tr><td className="p-2 font-semibold bg-slate-50">Aadhaar (Masked) / PEN-APAAR</td><td className="p-2 font-mono">{admissionPrintStudent.aadhaarMasked || '—'} / {admissionPrintStudent.penApaarId || '—'}</td></tr>
                    <tr><td className="p-2 font-semibold bg-slate-50">Parent Mobile &amp; Address</td><td className="p-2">{admissionPrintStudent.phone} · {admissionPrintStudent.address}</td></tr>
                    <tr><td className="p-2 font-semibold bg-slate-50">Previous School</td><td className="p-2">{admissionPrintStudent.previousSchool || '—'}</td></tr>
                  </tbody>
                </table>
                <div className="mt-10 pt-4 border-t border-slate-300 flex justify-between text-xs">
                  <span>Parent / Guardian Signature</span>
                  <span>Manager ({settings.managerName})</span>
                  <span className="font-bold">Principal ({settings.principalName})</span>
                </div>
              </div>
            </div>
            <div className="no-print px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0">
              <button type="button" onClick={() => setAdmissionPrintStudent(null)} className="px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Close</button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#7F1D1D] text-white cursor-pointer">
                <Printer className="w-3.5 h-3.5" />
                <span>Print Admission Form</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Bonafide / Character / Transfer Certificate Modal */}
      {certStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Official Student Certificate"
        >
          <div className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="no-print px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    { id: 'bonafide', label: 'Bonafide' },
                    { id: 'character', label: 'Character' },
                    { id: 'tc', label: 'Transfer Certificate (TC)' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCertType(t.id)}
                    className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${
                      certType === t.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setCertStudent(null)} className="p-1.5 cursor-pointer" aria-label="Close certificate">
                <X className="w-4 h-4" />
              </button>
            </div>

            {certType === 'tc' && (
              <div className="no-print px-6 pt-3 flex items-center gap-3 text-xs">
                <label htmlFor="tc-reason" className="font-medium text-slate-600 dark:text-slate-400">Reason for Leaving:</label>
                <input
                  id="tc-reason"
                  type="text"
                  value={tcReason}
                  onChange={(e) => setTcReason(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            )}

            <div className="p-6 overflow-y-auto flex-1">
              <div className={`print-only-sheet border-2 rounded-lg p-6 bg-white text-slate-900 ${isBw ? 'border-slate-900' : 'border-[#7F1D1D]'}`}>
                <PrintHeader
                  settings={settings}
                  documentTitle={
                    certType === 'bonafide'
                      ? 'BONAFIDE STUDENT CERTIFICATE'
                      : certType === 'character'
                      ? 'CHARACTER CERTIFICATE'
                      : 'TRANSFER CERTIFICATE (TC) / SR EXTRACT'
                  }
                />
                <div className="mt-4 flex justify-between text-xs font-mono">
                  <span>Adm No.: {certStudent.admissionNo} {certStudent.srNo ? `· SR: ${certStudent.srNo}` : ''}</span>
                  <span>Date: {getTodayIso()}</span>
                </div>
                <p className="mt-6 text-sm leading-relaxed text-slate-800">
                  {certType === 'bonafide' && (
                    <>
                      This is to certify that <strong>{certStudent.name}</strong>, {certStudent.gender === 'Female' ? 'daughter' : 'son'} of <strong>{certStudent.fatherName}</strong> and <strong>{certStudent.motherName}</strong>, resident of <strong>{certStudent.address}</strong>, is a bonafide student of <strong>{settings.schoolName}</strong> studying in <strong>{certStudent.className}</strong> (Roll No. {certStudent.rollNo}) during session <strong>{settings.academicSession}</strong>. As per school Scholar Register, {certStudent.gender === 'Female' ? 'her' : 'his'} Date of Birth is <strong>{certStudent.dob}</strong>.
                    </>
                  )}
                  {certType === 'character' && (
                    <>
                      This is to certify that <strong>{certStudent.name}</strong>, {certStudent.gender === 'Female' ? 'daughter' : 'son'} of <strong>{certStudent.fatherName}</strong>, studying in <strong>{certStudent.className}</strong> (Admission No. {certStudent.admissionNo}) during academic session <strong>{settings.academicSession}</strong>, bears a <strong>Good &amp; Satisfactory Moral Character</strong>. {certStudent.gender === 'Female' ? 'She' : 'He'} has not been involved in any indisciplinary activity during {certStudent.gender === 'Female' ? 'her' : 'his'} stay in school.
                    </>
                  )}
                  {certType === 'tc' && (
                    <>
                      This is to certify that <strong>{certStudent.name}</strong>, {certStudent.gender === 'Female' ? 'daughter' : 'son'} of <strong>{certStudent.fatherName}</strong> and <strong>{certStudent.motherName}</strong>, admitted on <strong>{certStudent.admissionDate}</strong> (SR No. <strong>{certStudent.srNo || '—'}</strong>), last studied in <strong>{certStudent.className}</strong>. Date of Birth as per register: <strong>{certStudent.dob}</strong>. Reason for leaving: <strong>{tcReason}</strong>. All school dues stand cleared as of date.
                    </>
                  )}
                </p>
                <div className="mt-12 pt-4 border-t border-slate-300 flex justify-between items-end text-xs">
                  <span>School Seal</span>
                  <span>Manager ({settings.managerName})</span>
                  <span className="font-bold">Principal ({settings.principalName})</span>
                </div>
              </div>
            </div>

            <div className="no-print px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                {certType === 'tc' && certStudent.status === 'Active' && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateStudent({ ...certStudent, status: 'TC Issued' });
                      setCertStudent({ ...certStudent, status: 'TC Issued' });
                    }}
                    className="px-3 py-2 text-xs font-semibold rounded-lg border border-amber-600 text-amber-800 dark:text-amber-300 cursor-pointer"
                  >
                    Mark as TC Issued
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setCertStudent(null)} className="px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Close</button>
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#7F1D1D] text-white cursor-pointer">
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Certificate</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk CSV Import Modal */}
      {showImportModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Bulk CSV Student Import"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Bulk Student CSV Import</h2>
              <button type="button" onClick={() => setShowImportModal(false)} aria-label="Close import modal" className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Download the template CSV, fill student rows in Excel or Google Sheets, save as CSV, and upload here.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleDownloadCsvTemplate} className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">
                Download Template CSV
              </button>
              <input ref={csvInputRef} type="file" accept=".csv,text/csv" onChange={handleImportCsvFile} className="hidden" />
              <button type="button" onClick={() => csvInputRef.current?.click()} className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#7F1D1D] text-white cursor-pointer">
                Upload Filled CSV
              </button>
            </div>
            {importSummary && (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs space-y-1">
                <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Imported {importSummary.imported} student(s) successfully.
                </p>
                {importSummary.errors.map((err, i) => (
                  <p key={i} className="text-red-600 dark:text-red-400">{err}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold">Delete Student Record?</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Permanently remove <strong>{deleteTarget.name}</strong> ({deleteTarget.admissionNo}) and all attached locker documents?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  onDeleteStudent(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
