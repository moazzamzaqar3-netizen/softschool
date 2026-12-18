import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  MessageCircle,
  Plus,
  Printer,
  Scissors,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  FeeChargeType,
  FeeReceipt,
  PaymentMode,
  SchoolSettings,
  Student,
} from '../types/school';
import {
  buildCsvContent,
  buildWhatsAppUrl,
  computeStudentFeeSummary,
  formatINR,
  generateNextReceiptNo,
  getClassFeeConfig,
  getTodayIso,
  SESSION_MONTHS,
  validateFeeCollection,
} from '../utils/schoolLogic';
import { PrintHeader } from './PrintHeader';

interface FeesViewProps {
  settings: SchoolSettings;
  students: Student[];
  receipts: FeeReceipt[];
  autoOpenCollectModal?: boolean;
  onAutoOpenConsumed?: () => void;
  onAddReceipt: (receipt: FeeReceipt) => void;
  onDeleteReceipt: (receiptId: string) => void;
  onUpdateSettings: (next: SchoolSettings) => void;
}

export const FeesView: React.FC<FeesViewProps> = ({
  settings,
  students,
  receipts,
  autoOpenCollectModal = false,
  onAutoOpenConsumed,
  onAddReceipt,
  onDeleteReceipt,
  onUpdateSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'ledger' | 'receipts'>('ledger');
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('All');
  const [showCollectModal, setShowCollectModal] = useState(false);

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Active'),
    [students]
  );

  const [selectedStudentId, setSelectedStudentId] = useState(activeStudents[0]?.id ?? '');
  const [feeType, setFeeType] = useState<FeeChargeType>('School Fee');
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [amountInput, setAmountInput] = useState('');
  const [monthLabel, setMonthLabel] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash');
  const [dateInput, setDateInput] = useState(getTodayIso());
  const [remarks, setRemarks] = useState('');
  const [formError, setFormError] = useState('');

  const [previewReceipt, setPreviewReceipt] = useState<FeeReceipt | null>(null);
  const [feeCardStudent, setFeeCardStudent] = useState<Student | null>(null);
  const [showDemandSlips, setShowDemandSlips] = useState(false);
  const [voidTarget, setVoidTarget] = useState<FeeReceipt | null>(null);

  useEffect(() => {
    if (autoOpenCollectModal) {
      openCollectForStudent(activeStudents[0]?.id ?? '');
      onAutoOpenConsumed?.();
    }
  }, [autoOpenCollectModal]);

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeStudents
      .filter((s) => (classFilter === 'All' ? true : s.className === classFilter))
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q) ||
          s.fatherName.toLowerCase().includes(q)
        );
      })
      .map((student) => ({
        student,
        summary: computeStudentFeeSummary(
          student,
          receipts,
          settings.feeStructure,
          settings.feeMonthsElapsed,
          settings.activeExamFees,
          settings.thirdSiblingMonthlyFee
        ),
      }));
  }, [activeStudents, receipts, settings, classFilter, searchQuery]);

  const totals = useMemo(() => {
    const collected = receipts.reduce((sum, r) => sum + r.amount, 0);
    const pending = rows.reduce((sum, r) => sum + r.summary.pendingBalance, 0);
    return { collected, pending };
  }, [receipts, rows]);

  const selectedStudent = activeStudents.find((s) => s.id === selectedStudentId);
  const selectedStudentSummary = selectedStudent
    ? computeStudentFeeSummary(
        selectedStudent,
        receipts,
        settings.feeStructure,
        settings.feeMonthsElapsed,
        settings.activeExamFees,
        settings.thirdSiblingMonthlyFee
      )
    : null;

  const openCollectForStudent = (studentId: string, presetType: FeeChargeType = 'School Fee') => {
    const stu = activeStudents.find((s) => s.id === studentId) ?? activeStudents[0];
    setSelectedStudentId(stu?.id ?? '');
    setFeeType(presetType);
    setSelectedMonths([]);
    setFormError('');
    setDateInput(getTodayIso());
    if (stu) {
      const cfg = getClassFeeConfig(settings.feeStructure, stu.className);
      const sum = computeStudentFeeSummary(
        stu,
        receipts,
        settings.feeStructure,
        settings.feeMonthsElapsed,
        settings.activeExamFees,
        settings.thirdSiblingMonthlyFee
      );
      if (presetType === 'Admission Fee') {
        setAmountInput(String(cfg.admissionFee));
        setMonthLabel(`New Admission Fee (${settings.academicSession})`);
      } else if (presetType === 'Exam Fee') {
        setAmountInput(String(cfg.examFeePerTerm));
        setMonthLabel('Examination Fee');
      } else {
        setAmountInput(String(sum.pendingBalance > 0 ? sum.pendingBalance : sum.monthlyFee));
        setMonthLabel(`School Fee (${settings.academicSession})`);
      }
    }
    setRemarks('');
    setShowCollectModal(true);
  };

  const toggleMonthChip = (m: string) => {
    setSelectedMonths((prev) => {
      const next = prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m];
      if (selectedStudent && feeType === 'School Fee' && next.length > 0) {
        const sum = computeStudentFeeSummary(
          selectedStudent,
          receipts,
          settings.feeStructure,
          settings.feeMonthsElapsed,
          settings.activeExamFees,
          settings.thirdSiblingMonthlyFee
        );
        setAmountInput(String(sum.monthlyFee * next.length));
        setMonthLabel(`School Fee: ${next.join(', ')}`);
      }
      return next;
    });
  };

  const handleSubmitFee = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountInput);
    const validation = validateFeeCollection({
      studentId: selectedStudentId,
      amount: numericAmount,
      monthLabel,
      date: dateInput,
    });
    if (!validation.valid) {
      setFormError(Object.values(validation.errors)[0] ?? 'Check payment fields.');
      return;
    }
    if (!selectedStudent) return;

    const newReceipt: FeeReceipt = {
      id: `rcp-${Date.now()}`,
      receiptNo: generateNextReceiptNo(receipts),
      studentId: selectedStudent.id,
      studentName: selectedStudent.name,
      admissionNo: selectedStudent.admissionNo,
      className: selectedStudent.className,
      monthLabel: monthLabel.trim(),
      coveredMonths: selectedMonths.length > 0 ? selectedMonths : undefined,
      feeType,
      amount: numericAmount,
      paymentMode,
      date: dateInput,
      remarks: remarks.trim(),
    };
    onAddReceipt(newReceipt);
    setShowCollectModal(false);
    setPreviewReceipt(newReceipt);
  };

  const handleExportPendingCsv = () => {
    const defaulters = rows.filter((r) => r.summary.pendingBalance > 0);
    const csv = buildCsvContent(
      ['Admission No', 'Student Name', 'Class', 'Father Name', 'Mobile', 'Monthly School Fee', 'Paid', 'Pending Balance'],
      defaulters.map(({ student, summary }) => [
        student.admissionNo,
        student.name,
        student.className,
        student.fatherName,
        student.phone,
        summary.monthlyFee,
        summary.totalPaid,
        summary.pendingBalance,
      ])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HNM-Pending-Fees-${getTodayIso()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const pendingRowsForSlips = rows.filter((r) => r.summary.pendingBalance > 0);
  const isBw = settings.printerMode === 'bw';

  const toggleExamFee = (key: 'quarterly' | 'halfYearly' | 'annual') => {
    onUpdateSettings({
      ...settings,
      activeExamFees: {
        ...settings.activeExamFees,
        [key]: !settings.activeExamFees[key],
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            School Fees &amp; Accounts
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Monthly School Fee ledger · 3 separate exam fees · 2-Copy UPI QR Receipts · 12-Month Fee Card &amp; Diary Slips
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={pendingRowsForSlips.length === 0}
            onClick={() => setShowDemandSlips(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 disabled:opacity-45 cursor-pointer whitespace-nowrap"
          >
            <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Batch Demand Slips</span>
          </button>
          <button
            type="button"
            onClick={handleExportPendingCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Pending List CSV</span>
          </button>
          <button
            type="button"
            disabled={activeStudents.length === 0}
            onClick={() => openCollectForStudent(activeStudents[0]?.id ?? '')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white disabled:opacity-45 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Collect Fee</span>
          </button>
        </div>
      </div>

      {/* Totals + Active Exam Fee Toggles */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Collected</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatINR(totals.collected)}
          </p>
        </div>
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Pending Dues ({settings.feeMonthsElapsed} months)</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#7F1D1D] dark:text-rose-400">
            {formatINR(totals.pending)}
          </p>
        </div>
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Active Examination Fees Included in Dues (Nursery–5: ₹300 · Class 6–8: ₹500 each)
          </p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'quarterly', label: 'Quarterly Exam Fee' },
                { key: 'halfYearly', label: 'Half Yearly Exam Fee' },
                { key: 'annual', label: 'Annual Exam Fee' },
              ] as const
            ).map((item) => {
              const active = settings.activeExamFees[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleExamFee(item.key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                    active
                      ? 'bg-[#7F1D1D] border-[#7F1D1D] text-white'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {active ? '✓ ' : ''}{item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ledger'}
            onClick={() => setActiveTab('ledger')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              activeTab === 'ledger' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Student Fee Ledger
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'receipts'}
            onClick={() => setActiveTab('receipts')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              activeTab === 'receipts' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            All Receipts ({receipts.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <select
            aria-label="Filter fees by class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="All">All Classes</option>
            {settings.classes.map((cls) => (
              <option key={cls} value={cls}>{cls}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'ledger' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 bg-slate-50/70 dark:bg-slate-800/40">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4 text-right">Monthly Fee</th>
                  <th className="py-3 px-4 text-right">Expected</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Pending</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center text-slate-500">
                      No active students found. Add students in the Students module first.
                    </td>
                  </tr>
                ) : (
                  rows.map(({ student, summary }) => {
                    const waUrl =
                      summary.pendingBalance > 0
                        ? buildWhatsAppUrl(
                            student.phone,
                            `Assalamu Alaikum,\n${settings.schoolName}\n\nGentle reminder: Pending School Fee for ${student.name} (${student.className}, Adm No. ${student.admissionNo}) is ${formatINR(summary.pendingBalance)}.\n\nKindly deposit at the school office or via school UPI QR. Thank you.\n— Principal ${settings.principalName}`
                          )
                        : null;
                    return (
                      <tr key={student.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900 dark:text-slate-100">{student.name}</p>
                          <p className="text-xs text-slate-500">{student.admissionNo} · {student.fatherName}</p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">{student.className}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {formatINR(summary.monthlyFee)}
                          {student.isThirdSiblingConcession && (
                            <span className="block text-[10px] text-emerald-700 dark:text-emerald-400">3rd Sibling</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {formatINR(summary.expectedToDate)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatINR(summary.totalPaid)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                            summary.pendingBalance > 0 ? 'text-[#7F1D1D] dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {summary.pendingBalance > 0 ? formatINR(summary.pendingBalance) : 'Cleared'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setFeeCardStudent(student)}
                              title="12-Month Fee Card"
                              aria-label={`12-month fee card for ${student.name}`}
                              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              <Calendar className="w-4 h-4" />
                            </button>
                            {waUrl && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Send 1-click WhatsApp Fee Reminder"
                                aria-label={`WhatsApp reminder for ${student.name}`}
                                className="p-1.5 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                              >
                                <MessageCircle className="w-4 h-4" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openCollectForStudent(student.id)}
                              className="text-xs font-semibold text-[#7F1D1D] dark:text-rose-400 hover:underline cursor-pointer"
                            >
                              Collect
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
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 bg-slate-50/70 dark:bg-slate-800/40">
                  <th className="py-3 px-4">Receipt No.</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Particulars</th>
                  <th className="py-3 px-4">Mode / Date</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {receipts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-slate-500">
                      No receipts recorded yet.
                    </td>
                  </tr>
                ) : (
                  receipts.map((rcp) => (
                    <tr key={rcp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-4 font-mono text-xs">{rcp.receiptNo}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold">{rcp.studentName}</p>
                        <p className="text-xs text-slate-500">{rcp.className} · {rcp.admissionNo}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                        {rcp.feeType || 'School Fee'} · {rcp.monthLabel}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 font-mono">
                        {rcp.paymentMode} · {rcp.date}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                        {formatINR(rcp.amount)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewReceipt(rcp)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#7F1D1D] dark:text-rose-400 hover:underline cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>2-Copy</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setVoidTarget(rcp)}
                            aria-label={`Void receipt ${rcp.receiptNo}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Void</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Collect Fee Modal */}
      {showCollectModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="collect-fee-title"
        >
          <div className="w-full max-w-lg max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h2 id="collect-fee-title" className="text-base font-bold">Collect School Fee</h2>
              <button type="button" onClick={() => setShowCollectModal(false)} aria-label="Close collect modal" className="p-1.5 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitFee} className="p-6 overflow-y-auto space-y-4 flex-1">
              <div>
                <label htmlFor="fee-student" className="block text-xs font-medium mb-1">Student</label>
                <select
                  id="fee-student"
                  value={selectedStudentId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedStudentId(nextId);
                    const stu = activeStudents.find((s) => s.id === nextId);
                    if (stu) {
                      const sum = computeStudentFeeSummary(stu, receipts, settings.feeStructure, settings.feeMonthsElapsed, settings.activeExamFees, settings.thirdSiblingMonthlyFee);
                      setAmountInput(String(sum.pendingBalance > 0 ? sum.pendingBalance : sum.monthlyFee));
                    }
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {activeStudents.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.className} · {s.admissionNo})</option>
                  ))}
                </select>
              </div>

              {selectedStudentSummary && (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-3 gap-2 text-xs">
                  <div><p className="text-slate-500">Monthly</p><p className="font-mono font-bold">{formatINR(selectedStudentSummary.monthlyFee)}</p></div>
                  <div><p className="text-slate-500">Paid</p><p className="font-mono font-bold text-emerald-700">{formatINR(selectedStudentSummary.totalPaid)}</p></div>
                  <div><p className="text-slate-500">Pending Dues</p><p className="font-mono font-bold text-[#7F1D1D] dark:text-rose-400">{formatINR(selectedStudentSummary.pendingBalance)}</p></div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fee-type" className="block text-xs font-medium mb-1">Fee Category</label>
                  <select
                    id="fee-type"
                    value={feeType}
                    onChange={(e) => {
                      const t = e.target.value as FeeChargeType;
                      setFeeType(t);
                      if (selectedStudent) {
                        const cfg = getClassFeeConfig(settings.feeStructure, selectedStudent.className);
                        if (t === 'Admission Fee') {
                          setAmountInput(String(cfg.admissionFee));
                          setMonthLabel(`New Admission Fee (${settings.academicSession})`);
                        } else if (t === 'Exam Fee') {
                          setAmountInput(String(cfg.examFeePerTerm));
                          setMonthLabel('Examination Fee');
                        }
                      }
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="School Fee">Monthly School Fee</option>
                    <option value="Exam Fee">Examination Fee</option>
                    <option value="Admission Fee">New Admission Fee</option>
                    <option value="Other">Other Charge</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="fee-mode" className="block text-xs font-medium mb-1">Payment Mode</label>
                  <select
                    id="fee-mode"
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI / QR</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>

              {feeType === 'School Fee' && (
                <div>
                  <p className="text-xs font-medium mb-1.5">Mark Covered Months (Updates 12-Month Fee Card)</p>
                  <div className="grid grid-cols-6 gap-1.5">
                    {SESSION_MONTHS.map((m) => {
                      const selected = selectedMonths.includes(m);
                      const alreadyPaid = selectedStudentSummary?.coveredMonths.has(m);
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => toggleMonthChip(m)}
                          className={`py-1.5 text-[11px] font-semibold rounded border cursor-pointer ${
                            selected
                              ? 'bg-[#7F1D1D] border-[#7F1D1D] text-white'
                              : alreadyPaid
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                              : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fee-amount" className="block text-xs font-medium mb-1">Amount (₹)</label>
                  <input
                    id="fee-amount"
                    type="number"
                    min="1"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label htmlFor="fee-date" className="block text-xs font-medium mb-1">Date</label>
                  <input
                    id="fee-date"
                    type="date"
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fee-label" className="block text-xs font-medium mb-1">Particulars / Month Label</label>
                <input
                  id="fee-label"
                  type="text"
                  value={monthLabel}
                  onChange={(e) => setMonthLabel(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label htmlFor="fee-remarks" className="block text-xs font-medium mb-1">Remarks (Optional)</label>
                <input
                  id="fee-remarks"
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              {formError && <p role="alert" className="text-xs text-red-600 font-medium">{formError}</p>}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setShowCollectModal(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#7F1D1D] text-white cursor-pointer">Save &amp; Generate 2-Copy Receipt</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2-Copy Duplicate Fee Receipt Preview (Office Copy + Parent Copy + UPI QR) */}
      {previewReceipt && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="2-Copy Duplicate Fee Receipt"
        >
          <div className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="no-print px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h2 className="text-sm font-semibold">Duplicate Fee Receipt (Parent + Office Copy)</h2>
              <button type="button" onClick={() => setPreviewReceipt(null)} aria-label="Close receipt preview" className="p-1.5 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              <div className="print-only-sheet space-y-4 bg-white text-slate-900">
                {(['PARENT COPY', 'OFFICE COPY'] as const).map((copyLabel, idx) => (
                  <div
                    key={copyLabel}
                    className={`border-2 rounded-lg p-4 ${isBw ? 'border-slate-900' : 'border-[#7F1D1D]'} ${
                      idx === 1 ? 'border-dashed' : ''
                    }`}
                  >
                    <PrintHeader settings={settings} documentTitle={`FEE RECEIPT — ${copyLabel}`} compact />
                    <div className="mt-3 flex justify-between gap-4 text-xs">
                      <div className="space-y-1 flex-1">
                        <div className="flex justify-between">
                          <span><strong>Receipt No.:</strong> <span className="font-mono">{previewReceipt.receiptNo}</span></span>
                          <span><strong>Date:</strong> <span className="font-mono">{previewReceipt.date}</span></span>
                        </div>
                        <p><strong>Student:</strong> {previewReceipt.studentName} ({previewReceipt.className}) · Adm: <span className="font-mono">{previewReceipt.admissionNo}</span></p>
                        <p><strong>Particulars:</strong> {previewReceipt.feeType || 'School Fee'} — {previewReceipt.monthLabel}</p>
                        <p><strong>Mode:</strong> {previewReceipt.paymentMode} {previewReceipt.remarks ? `· ${previewReceipt.remarks}` : ''}</p>
                        <div className="pt-1.5 mt-1.5 border-t border-slate-300 flex justify-between items-center">
                          <span className="font-bold text-sm font-mono">Amount Paid: {formatINR(previewReceipt.amount)}</span>
                          <span className="font-semibold">Receiver / Principal: {settings.principalName}</span>
                        </div>
                      </div>
                      {settings.upiQrDataUrl && (
                        <div className="shrink-0 text-center">
                          <img src={settings.upiQrDataUrl} alt="School UPI QR" className="w-16 h-16 border border-slate-300 rounded" />
                          <p className="text-[8px] font-mono text-slate-600 mt-0.5">Scan to Pay</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="no-print px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0">
              <button type="button" onClick={() => setPreviewReceipt(null)} className="px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Close</button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#7F1D1D] text-white cursor-pointer">
                <Printer className="w-3.5 h-3.5" />
                <span>Print Both Copies</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 12-Month Visual Fee Card Modal */}
      {feeCardStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="12-Month Fee Card"
        >
          {(() => {
            const sum = computeStudentFeeSummary(feeCardStudent, receipts, settings.feeStructure, settings.feeMonthsElapsed, settings.activeExamFees, settings.thirdSiblingMonthlyFee);
            return (
              <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="no-print px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-sm font-semibold">12-Month Visual Fee Card — {feeCardStudent.name}</h2>
                  <button type="button" onClick={() => setFeeCardStudent(null)} aria-label="Close fee card" className="p-1.5 cursor-pointer"><X className="w-4 h-4" /></button>
                </div>
                <div className="p-5">
                  <div className={`print-only-sheet border-2 rounded-lg p-4 bg-white text-slate-900 ${isBw ? 'border-slate-900' : 'border-[#7F1D1D]'}`}>
                    <PrintHeader settings={settings} documentTitle={`STUDENT FEE CARD (${settings.academicSession})`} compact />
                    <p className="mt-3 text-xs"><strong>{feeCardStudent.name}</strong> · {feeCardStudent.className} · Adm: <span className="font-mono">{feeCardStudent.admissionNo}</span> · Monthly: <strong className="font-mono">{formatINR(sum.monthlyFee)}</strong></p>
                    <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
                      {SESSION_MONTHS.map((m) => {
                        const paid = sum.coveredMonths.has(m);
                        return (
                          <div key={m} className={`p-2.5 rounded border text-center font-mono ${paid ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-slate-300 text-slate-600'}`}>
                            <p className="font-bold">{m}</p>
                            <p className="text-[10px] mt-0.5">{paid ? 'PAID' : 'DUE'}</p>
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-300 flex justify-between text-xs font-mono">
                      <span>Total Paid: <strong>{formatINR(sum.totalPaid)}</strong></span>
                      <span>Pending: <strong>{formatINR(sum.pendingBalance)}</strong></span>
                    </div>
                  </div>
                </div>
                <div className="no-print px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                  <button type="button" onClick={() => setFeeCardStudent(null)} className="px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Close</button>
                  <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#7F1D1D] text-white cursor-pointer">
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Fee Card</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Batch Class Fee Demand Slips (Diary Slips) */}
      {showDemandSlips && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Batch Fee Demand Slips"
        >
          <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="no-print px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h2 className="text-sm font-semibold">Batch Fee Demand Slips ({pendingRowsForSlips.length} pending students)</h2>
              <button type="button" onClick={() => setShowDemandSlips(false)} aria-label="Close demand slips" className="p-1.5 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              <div className="print-only-sheet grid grid-cols-2 gap-3 bg-white text-slate-900">
                {pendingRowsForSlips.map(({ student, summary }) => (
                  <div key={student.id} className="border border-dashed border-slate-800 rounded p-3 text-xs space-y-1">
                    <p className={`font-extrabold uppercase text-[10px] ${isBw ? 'text-slate-900' : 'text-[#7F1D1D]'}`}>
                      {settings.schoolShortName} — FEE REMINDER
                    </p>
                    <p><strong>Student:</strong> {student.name} ({student.className}) · Adm: <span className="font-mono">{student.admissionNo}</span></p>
                    <p><strong>Father:</strong> {student.fatherName} · Ph: <span className="font-mono">{student.phone}</span></p>
                    <p className="font-mono"><strong>Pending Balance: {formatINR(summary.pendingBalance)}</strong></p>
                    <p className="text-[10px] text-slate-600">Kindly deposit at office at the earliest. — Principal {settings.principalName}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="no-print px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0">
              <button type="button" onClick={() => setShowDemandSlips(false)} className="px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Close</button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#7F1D1D] text-white cursor-pointer">
                <Printer className="w-3.5 h-3.5" />
                <span>Print All Diary Slips</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Void Receipt Confirmation */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold">Void Fee Receipt?</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Delete receipt <strong>{voidTarget.receiptNo}</strong> ({formatINR(voidTarget.amount)}) for {voidTarget.studentName}?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setVoidTarget(null)} className="px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  onDeleteReceipt(voidTarget.id);
                  setVoidTarget(null);
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white cursor-pointer"
              >
                Confirm Void
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
