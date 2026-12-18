import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  FileText,
  IndianRupee,
  MessageCircle,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { FeeReceipt, NavSection, SchoolSettings, StaffMember, Student } from '../types/school';
import { computeDashboardMetrics, formatINR } from '../utils/schoolLogic';

interface DashboardViewProps {
  settings: SchoolSettings;
  students: Student[];
  staff: StaffMember[];
  receipts: FeeReceipt[];
  onNavigate: (section: NavSection) => void;
  onQuickAction: (action: 'new-admission' | 'collect-fee' | 'new-doc' | 'whatsapp') => void;
  onSelectClassFilter: (cls: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  settings,
  students,
  staff,
  receipts,
  onNavigate,
  onQuickAction,
  onSelectClassFilter,
}) => {
  const metrics = useMemo(
    () => computeDashboardMetrics(students, staff, receipts, settings),
    [students, staff, receipts, settings]
  );

  const recentReceipts = receipts.slice(0, 6);
  const maxClassAmount = useMemo(
    () =>
      Math.max(
        1000,
        ...metrics.classCounts.map((c) => c.collectedAmount + c.pendingAmount)
      ),
    [metrics.classCounts]
  );

  const backupMissing = !settings.lastBackupAt;
  const activeExamsLabel = [
    settings.activeExamFees.quarterly ? 'Quarterly' : null,
    settings.activeExamFees.halfYearly ? 'Half Yearly' : null,
    settings.activeExamFees.annual ? 'Annual' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="space-y-6">
      {/* Executive Welcome Hero */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#7F1D1D] dark:text-rose-400">
            Session {settings.academicSession} · Affi. No.: {settings.affiliationNo} · UDISE: {settings.udiseCode}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            Assalamu Alaikum, {settings.principalName}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 uppercase">
            {settings.schoolName} · {settings.address}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onQuickAction('new-admission')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            <span>New Admission</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('collect-fee')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <IndianRupee className="w-4 h-4" aria-hidden="true" />
            <span>Collect Fee</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('new-doc')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>Doc Studio</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('whatsapp')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>WhatsApp Hub</span>
          </button>
        </div>
      </section>

      {/* Empty Real-Ledger Onboarding Banner */}
      {students.length === 0 && (
        <section className="bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Ready for Real School Records
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Official HNM identity, codes, school fee structure, and subjects are configured. Add students individually or via CSV import, register your teachers &amp; helper, and save your first backup copy in Backup Vault.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="px-4 py-2 rounded-lg bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Add / Import Students
            </button>
            <button
              type="button"
              onClick={() => onNavigate('backup')}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Open Backup Vault
            </button>
          </div>
        </section>
      )}

      {/* Backup Reminder Strip */}
      {students.length > 0 && backupMissing && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-amber-900 dark:text-amber-300 font-medium">
            No backup copy has been saved yet. Save a dated backup copy (or encrypted backup) to Google Drive or a USB pendrive to protect all school data.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('backup')}
            className="text-xs font-semibold text-amber-900 dark:text-amber-200 underline cursor-pointer whitespace-nowrap"
          >
            Save Backup Now
          </button>
        </div>
      )}

      {/* Top 4 KPI Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Students</p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.activeStudents}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {settings.classes.length} classes · No fixed licence cap
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">School Fees Collected</p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#7F1D1D] dark:text-rose-400">
            {formatINR(metrics.totalCollected)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {metrics.collectionRate}% collected · Due {formatINR(metrics.totalPending)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Billing Cycle</p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {settings.feeMonthsElapsed} / 12
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            Exams: {activeExamsLabel || 'None active'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Teachers &amp; Staff</p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.teacherCount + metrics.supportStaffCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {metrics.teacherCount} teachers · {metrics.supportStaffCount} support · Payroll {formatINR(metrics.monthlyPayroll)}
          </p>
        </div>
      </section>

      {/* Main Content Split: Class Dues Table + Visual Bar Chart & Recent Receipts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Class-Wise Strength &amp; Fee Collection
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Monthly School Fee overview across {settings.classes.length} classes
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#7F1D1D] dark:text-rose-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>All Students</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                  <th className="py-2.5 px-5">Class</th>
                  <th className="py-2.5 px-3 text-right">Students</th>
                  <th className="py-2.5 px-3 w-36 hidden sm:table-cell">Collection Bar</th>
                  <th className="py-2.5 px-3 text-right">Collected</th>
                  <th className="py-2.5 px-3 text-right">Pending</th>
                  <th className="py-2.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {metrics.classCounts.map((row) => {
                  const total = row.collectedAmount + row.pendingAmount;
                  const collectedPct = Math.round((row.collectedAmount / maxClassAmount) * 100);
                  const pendingPct = Math.round((row.pendingAmount / maxClassAmount) * 100);
                  return (
                    <tr
                      key={row.className}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-2.5 px-5 font-medium text-slate-900 dark:text-slate-100">
                        {row.className}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.count}
                      </td>
                      <td className="py-2.5 px-3 hidden sm:table-cell">
                        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                          {total > 0 && (
                            <>
                              <div
                                className="h-full bg-[#7F1D1D] dark:bg-rose-500"
                                style={{ width: `${collectedPct}%` }}
                              />
                              <div
                                className="h-full bg-amber-300 dark:bg-amber-600/70"
                                style={{ width: `${pendingPct}%` }}
                              />
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatINR(row.collectedAmount)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums font-medium ${
                          row.pendingAmount > 0
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {row.pendingAmount > 0 ? formatINR(row.pendingAmount) : 'Cleared'}
                      </td>
                      <td className="py-2.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectClassFilter(row.className)}
                          className="text-xs font-medium text-[#7F1D1D] dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <div className="xl:col-span-5 space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Recent Fee Receipts
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Latest office transactions
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('fees')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#7F1D1D] dark:text-rose-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                <span>Fee Register</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentReceipts.length === 0 ? (
                <p className="p-5 text-sm text-slate-500 dark:text-slate-400">
                  No fee receipts recorded yet.
                </p>
              ) : (
                recentReceipts.map((rcp) => (
                  <div key={rcp.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {rcp.studentName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {rcp.className} · {rcp.receiptNo} · {rcp.paymentMode}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatINR(rcp.amount)}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {rcp.date}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Quick Office Tools
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('exams')}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer text-left"
              >
                <BookOpenCheck className="w-4 h-4 text-[#7F1D1D] dark:text-rose-400 shrink-0" />
                <span>Exams &amp; Ranks</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('maintenance')}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer text-left"
              >
                <ShieldCheck className="w-4 h-4 text-[#7F1D1D] dark:text-rose-400 shrink-0" />
                <span>Self-Check</span>
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Printer mode: <strong className="text-slate-800 dark:text-slate-200">{settings.printerMode === 'bw' ? 'B&W Ink-Saver' : 'Full-Color Royal Red'}</strong> · Manager: {settings.managerName}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
