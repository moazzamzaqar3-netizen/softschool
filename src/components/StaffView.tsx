import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  FileSpreadsheet,
  Phone,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { SchoolSettings, StaffCategory, StaffMember } from '../types/school';
import {
  formatINR,
  formatYearMonthLabel,
  getCurrentYearMonth,
  getTodayIso,
} from '../utils/schoolLogic';
import { PrintHeader } from './PrintHeader';

interface StaffViewProps {
  settings: SchoolSettings;
  staff: StaffMember[];
  onAddStaff: (member: StaffMember) => void;
  onUpdateStaff: (member: StaffMember) => void;
  onDeleteStaff: (staffId: string) => void;
}

export const StaffView: React.FC<StaffViewProps> = ({
  settings,
  staff,
  onAddStaff,
  onUpdateStaff,
  onDeleteStaff,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth());
  const [categoryFilter, setCategoryFilter] = useState<'All' | StaffCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [slipMember, setSlipMember] = useState<StaffMember | null>(null);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [category, setCategory] = useState<StaffCategory>('Teacher');
  const [designation, setDesignation] = useState('Assistant Teacher');
  const [subject, setSubject] = useState('');
  const [classTeacherOf, setClassTeacherOf] = useState('None');
  const [qualification, setQualification] = useState('');
  const [phone, setPhone] = useState('');
  const [joiningDate, setJoiningDate] = useState(getTodayIso());
  const [monthlySalary, setMonthlySalary] = useState('');
  const [status, setStatus] = useState<'Active' | 'On Leave'>('Active');
  const [formError, setFormError] = useState('');

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staff.filter((member) => {
      if (categoryFilter !== 'All' && member.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        member.name.toLowerCase().includes(q) ||
        member.employeeId.toLowerCase().includes(q) ||
        member.designation.toLowerCase().includes(q) ||
        member.subject.toLowerCase().includes(q) ||
        member.phone.includes(q)
      );
    });
  }, [staff, categoryFilter, searchQuery]);

  const payrollSummary = useMemo(() => {
    const teachers = staff.filter((m) => m.category === 'Teacher').length;
    const support = staff.filter((m) => m.category === 'Support Staff').length;
    const totalPayroll = staff.reduce((sum, m) => sum + m.monthlySalary, 0);
    const paidMembers = staff.filter((m) => m.salaryPaidMonths.includes(selectedMonth));
    const paidTotal = paidMembers.reduce((sum, m) => sum + m.monthlySalary, 0);
    return {
      teachers,
      support,
      totalPayroll,
      paidCount: paidMembers.length,
      paidTotal,
      pendingTotal: Math.max(0, totalPayroll - paidTotal),
    };
  }, [staff, selectedMonth]);

  const openCreateForm = () => {
    setEditingMember(null);
    setName('');
    setCategory('Teacher');
    setDesignation('Assistant Teacher');
    setSubject('');
    setClassTeacherOf('None');
    setQualification('');
    setPhone('');
    setJoiningDate(getTodayIso());
    setMonthlySalary('');
    setStatus('Active');
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (member: StaffMember) => {
    setEditingMember(member);
    setName(member.name);
    setCategory(member.category);
    setDesignation(member.designation);
    setSubject(member.subject);
    setClassTeacherOf(member.classTeacherOf);
    setQualification(member.qualification);
    setPhone(member.phone);
    setJoiningDate(member.joiningDate);
    setMonthlySalary(String(member.monthlySalary));
    setStatus(member.status);
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const salaryNum = Number(monthlySalary);
    if (!name.trim() || name.trim().length < 2) {
      setFormError('Enter staff member full name.');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setFormError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (!Number.isFinite(salaryNum) || salaryNum <= 0) {
      setFormError('Enter a valid monthly salary amount.');
      return;
    }

    if (editingMember) {
      onUpdateStaff({
        ...editingMember,
        name: name.trim(),
        category,
        designation: designation.trim() || (category === 'Teacher' ? 'Teacher' : 'Support Staff'),
        subject: subject.trim() || '—',
        classTeacherOf,
        qualification: qualification.trim() || '—',
        phone: cleanPhone,
        joiningDate: joiningDate || getTodayIso(),
        monthlySalary: Math.round(salaryNum),
        status,
      });
    } else {
      const prefix = category === 'Teacher' ? 'HNM-T' : 'HNM-S';
      const nextIdx =
        staff
          .filter((m) => m.category === category)
          .reduce((max, m) => {
            const match = m.employeeId.match(/(\d+)$/);
            return Math.max(max, match ? Number(match[1]) : 0);
          }, 0) + 1;

      onAddStaff({
        id: `stf-${Date.now()}`,
        employeeId: `${prefix}${String(nextIdx).padStart(2, '0')}`,
        name: name.trim(),
        category,
        designation: designation.trim() || (category === 'Teacher' ? 'Teacher' : 'Support Staff'),
        subject: subject.trim() || '—',
        classTeacherOf,
        qualification: qualification.trim() || '—',
        phone: cleanPhone,
        joiningDate: joiningDate || getTodayIso(),
        monthlySalary: Math.round(salaryNum),
        salaryPaidMonths: [],
        status,
      });
    }
    setFormOpen(false);
  };

  const toggleSalaryPaid = (member: StaffMember) => {
    const isPaid = member.salaryPaidMonths.includes(selectedMonth);
    const updatedMonths = isPaid
      ? member.salaryPaidMonths.filter((m) => m !== selectedMonth)
      : [...member.salaryPaidMonths, selectedMonth];
    onUpdateStaff({ ...member, salaryPaidMonths: updatedMonths });
  };

  const isBw = settings.printerMode === 'bw';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Staff &amp; Salary Register
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Teachers and support staff payroll with printable slips &amp; monthly register. No fixed staff licence cap.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRegisterOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Salary Register</span>
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-sm font-semibold shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Staff</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Total Staff
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {staff.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {payrollSummary.teachers} Teachers · {payrollSummary.support} Support
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Monthly Payroll
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {formatINR(payrollSummary.totalPayroll)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {formatYearMonthLabel(selectedMonth)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            Paid ({payrollSummary.paidCount}/{staff.length})
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
            {formatINR(payrollSummary.paidTotal)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Marked paid for selected month
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#7F1D1D] dark:text-rose-400">
            Pending Salary
          </p>
          <p className="mt-1 text-2xl font-bold text-[#7F1D1D] dark:text-rose-400 font-mono tabular-nums">
            {formatINR(payrollSummary.pendingTotal)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {staff.length - payrollSummary.paidCount} staff awaiting payout
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(['All', 'Teacher', 'Support Staff'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setCategoryFilter(tab)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                categoryFilter === tab
                  ? 'bg-[#7F1D1D] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tab === 'All' ? `All (${staff.length})` : tab}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label htmlFor="salary-month-picker" className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
              Salary Month:
            </label>
            <input
              id="salary-month-picker"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value || getCurrentYearMonth())}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white"
            />
          </div>
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, ID, subject..."
              aria-label="Search staff"
              className="w-full pl-8 pr-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
            />
          </div>
        </div>
      </div>

      {/* Staff Table */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filteredStaff.length === 0 ? (
          <div className="p-10 text-center">
            <UserCheck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No staff records match your filter.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Click “Add Staff” to register teachers or support staff.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">ID / Name</th>
                  <th className="px-4 py-3 font-semibold">Role &amp; Subject</th>
                  <th className="px-4 py-3 font-semibold">Contact</th>
                  <th className="px-4 py-3 font-semibold text-right">Monthly Salary</th>
                  <th className="px-4 py-3 font-semibold">Status ({formatYearMonthLabel(selectedMonth).split(' ')[0]})</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredStaff.map((member) => {
                  const isPaid = member.salaryPaidMonths.includes(selectedMonth);
                  return (
                    <tr key={member.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{member.name}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {member.employeeId} · {member.category}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-800 dark:text-slate-200 font-medium">{member.designation}</div>
                        <div className="text-xs text-slate-500">
                          {member.subject}
                          {member.classTeacherOf && member.classTeacherOf !== 'None'
                            ? ` · CT: ${member.classTeacherOf}`
                            : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-700 dark:text-slate-300">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          {member.phone}
                        </div>
                        <div className="text-[11px] text-slate-500">{member.qualification}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatINR(member.monthlySalary)}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSalaryPaid(member)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
                            isPaid
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                              : 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                          }`}
                        >
                          {isPaid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                          <span>{isPaid ? 'Paid' : 'Mark Paid'}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSlipMember(member)}
                            title="Print Salary Slip"
                            aria-label={`Print salary slip for ${member.name}`}
                            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(member)}
                            title="Edit Staff"
                            aria-label={`Edit ${member.name}`}
                            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(member)}
                            title="Delete Staff"
                            aria-label={`Delete ${member.name}`}
                            className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Staff Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingMember ? 'Edit Staff Member' : 'Add Staff Member'}
        >
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingMember ? `Edit ${editingMember.name}` : 'Add Staff Member'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close staff modal"
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              {formError && (
                <p className="text-xs font-medium text-rose-700 bg-rose-50 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded px-3 py-2">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter full name"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as StaffCategory)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="Teacher">Teacher</option>
                    <option value="Support Staff">Support Staff</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="Senior Teacher / Helper / Peon"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Subject / Duty
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Mathematics / Campus Care"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Class Teacher Of
                  </label>
                  <select
                    value={classTeacherOf}
                    onChange={(e) => setClassTeacherOf(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="None">None</option>
                    {settings.classes.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Qualification
                  </label>
                  <input
                    type="text"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="M.A., B.Ed. / D.El.Ed."
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    10-Digit Mobile *
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9837000000"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Monthly Salary (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={monthlySalary}
                    onChange={(e) => setMonthlySalary(e.target.value)}
                    placeholder="12000"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'Active' | 'On Leave')}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="Active">Active</option>
                    <option value="On Leave">On Leave</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-md border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-sm font-semibold cursor-pointer"
                >
                  {editingMember ? 'Save Changes' : 'Register Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Single Salary Slip Modal */}
      {slipMember && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Printable Salary Slip"
        >
          <div className="bg-white rounded-lg border border-slate-300 w-full max-w-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-100 border-b border-slate-200 no-print">
              <span className="text-sm font-semibold text-slate-800">
                Salary Slip Preview — {formatYearMonthLabel(selectedMonth)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Slip
                </button>
                <button
                  type="button"
                  onClick={() => setSlipMember(null)}
                  aria-label="Close salary slip"
                  className="p-1 rounded hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4 text-slate-700" />
                </button>
              </div>
            </div>
            <div className={`p-6 bg-white text-slate-900 print-sheet ${isBw ? 'print-sheet-bw' : ''}`}>
              <PrintHeader
                settings={settings}
                documentTitle={`Salary Voucher — ${formatYearMonthLabel(selectedMonth)}`}
              />
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs border border-slate-300 p-3 rounded">
                <div><strong>Employee ID:</strong> <span className="font-mono">{slipMember.employeeId}</span></div>
                <div><strong>Name:</strong> {slipMember.name}</div>
                <div><strong>Designation:</strong> {slipMember.designation}</div>
                <div><strong>Category:</strong> {slipMember.category}</div>
                <div><strong>Subject / Duty:</strong> {slipMember.subject}</div>
                <div><strong>Mobile:</strong> <span className="font-mono">{slipMember.phone}</span></div>
                <div><strong>Joining Date:</strong> {slipMember.joiningDate}</div>
                <div>
                  <strong>Payment Status:</strong>{' '}
                  {slipMember.salaryPaidMonths.includes(selectedMonth) ? 'PAID' : 'PENDING'}
                </div>
              </div>
              <table className="w-full mt-4 text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className={isBw ? 'bg-slate-100' : 'bg-[#7F1D1D]/10'}>
                    <th className="border border-slate-300 px-3 py-2 text-left">Description</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2">
                      Monthly Consolidated Salary ({formatYearMonthLabel(selectedMonth)})
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono font-semibold">
                      {formatINR(slipMember.monthlySalary)}
                    </td>
                  </tr>
                  <tr className="font-bold">
                    <td className="border border-slate-300 px-3 py-2 text-right">Net Payable</td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                      {formatINR(slipMember.monthlySalary)}
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="mt-10 grid grid-cols-3 gap-4 text-center text-[11px] font-semibold">
                <div className="border-t border-slate-400 pt-1">Staff Signature</div>
                <div className="border-t border-slate-400 pt-1">
                  Manager ({settings.managerName})
                </div>
                <div className="border-t border-slate-400 pt-1">
                  Principal ({settings.principalName})
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Monthly Salary Register Modal */}
      {registerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Printable Salary Register"
        >
          <div className="bg-white rounded-lg border border-slate-300 w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-100 border-b border-slate-200 no-print sticky top-0">
              <span className="text-sm font-semibold text-slate-800">
                Monthly Salary Register — {formatYearMonthLabel(selectedMonth)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Register
                </button>
                <button
                  type="button"
                  onClick={() => setRegisterOpen(false)}
                  aria-label="Close salary register"
                  className="p-1 rounded hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4 text-slate-700" />
                </button>
              </div>
            </div>
            <div className={`p-6 bg-white text-slate-900 print-sheet ${isBw ? 'print-sheet-bw' : ''}`}>
              <PrintHeader
                settings={settings}
                documentTitle={`Staff Salary Register — ${formatYearMonthLabel(selectedMonth)}`}
              />
              <table className="w-full mt-4 text-xs border-collapse border border-slate-400">
                <thead>
                  <tr className={isBw ? 'bg-slate-100' : 'bg-[#7F1D1D]/10'}>
                    <th className="border border-slate-400 px-2 py-2 text-left">S.No</th>
                    <th className="border border-slate-400 px-2 py-2 text-left">Emp ID</th>
                    <th className="border border-slate-400 px-2 py-2 text-left">Staff Name</th>
                    <th className="border border-slate-400 px-2 py-2 text-left">Designation</th>
                    <th className="border border-slate-400 px-2 py-2 text-right">Salary</th>
                    <th className="border border-slate-400 px-2 py-2 text-center">Status</th>
                    <th className="border border-slate-400 px-2 py-2 text-center w-28">Signature</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((m, idx) => {
                    const isPaid = m.salaryPaidMonths.includes(selectedMonth);
                    return (
                      <tr key={m.id}>
                        <td className="border border-slate-400 px-2 py-2 font-mono">{idx + 1}</td>
                        <td className="border border-slate-400 px-2 py-2 font-mono">{m.employeeId}</td>
                        <td className="border border-slate-400 px-2 py-2 font-medium">{m.name}</td>
                        <td className="border border-slate-400 px-2 py-2">{m.designation}</td>
                        <td className="border border-slate-400 px-2 py-2 text-right font-mono">
                          {formatINR(m.monthlySalary)}
                        </td>
                        <td className="border border-slate-400 px-2 py-2 text-center font-semibold">
                          {isPaid ? 'Paid' : 'Pending'}
                        </td>
                        <td className="border border-slate-400 px-2 py-2 h-9" />
                      </tr>
                    );
                  })}
                  <tr className="font-bold bg-slate-50">
                    <td colSpan={4} className="border border-slate-400 px-2 py-2 text-right">
                      Total Monthly Payroll
                    </td>
                    <td className="border border-slate-400 px-2 py-2 text-right font-mono">
                      {formatINR(payrollSummary.totalPayroll)}
                    </td>
                    <td colSpan={2} className="border border-slate-400 px-2 py-2 text-center font-mono">
                      Paid: {formatINR(payrollSummary.paidTotal)}
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="mt-12 grid grid-cols-2 gap-10 text-center text-xs font-semibold">
                <div className="border-t border-slate-400 pt-1">
                  Manager — {settings.managerName}
                </div>
                <div className="border-t border-slate-400 pt-1">
                  Principal — {settings.principalName}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Delete Staff Confirmation"
        >
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 max-w-sm w-full p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Remove Staff Member?</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              Delete <strong>{deleteTarget.name}</strong> ({deleteTarget.employeeId}) from the staff register?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteStaff(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-3.5 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
