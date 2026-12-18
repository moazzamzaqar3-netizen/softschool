import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  Info,
  MessageCircle,
  Plus,
  Receipt,
  Send,
  Trash2,
} from 'lucide-react';
import {
  FeeReceipt,
  SchoolNotice,
  SchoolSettings,
  Student,
} from '../types/school';
import {
  buildWhatsAppUrl,
  computeStudentFeeSummary,
  formatINR,
  getTodayIso,
} from '../utils/schoolLogic';

interface WhatsAppHubViewProps {
  settings: SchoolSettings;
  students: Student[];
  receipts: FeeReceipt[];
  notices: SchoolNotice[];
  onAddNotice: (notice: SchoolNotice) => void;
  onDeleteNotice: (noticeId: string) => void;
}

export const WhatsAppHubView: React.FC<WhatsAppHubViewProps> = ({
  settings,
  students,
  receipts,
  notices,
  onAddNotice,
  onDeleteNotice,
}) => {
  const [activeTab, setActiveTab] = useState<'fees' | 'receipts' | 'notices' | 'custom'>('fees');
  const [customPhone, setCustomPhone] = useState('');
  const [customMessage, setCustomMessage] = useState(
    `Assalamu Alaikum / Greetings from ${settings.schoolShortName},\n\nThis is a message from the Principal's office (${settings.principalName}, ${settings.principalPhone}).`
  );

  // Notice composer
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<SchoolNotice['category']>('General');
  const [noticeAudience, setNoticeAudience] = useState('All Students & Parents');
  const [noticeContent, setNoticeContent] = useState('');

  const feeDefaulters = useMemo(() => {
    return students
      .filter((s) => s.status === 'Active')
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
      }))
      .filter((item) => item.summary.pendingBalance > 0)
      .sort((a, b) => b.summary.pendingBalance - a.summary.pendingBalance);
  }, [students, receipts, settings]);

  const recentReceipts = useMemo(() => [...receipts].slice(0, 20), [receipts]);

  const openWaLink = (phone: string, message: string) => {
    const url = buildWhatsAppUrl(phone, message);
    if (!url) return;
    // Open safe wa.me link via anchor click
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleAddNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeContent.trim()) return;
    onAddNotice({
      id: `ntc-${Date.now()}`,
      title: noticeTitle.trim(),
      category: noticeCategory,
      audience: noticeAudience.trim() || 'All Students & Parents',
      date: getTodayIso(),
      content: noticeContent.trim(),
      issuedBy: `${settings.principalName} (Principal)`,
    });
    setNoticeTitle('');
    setNoticeContent('');
  };

  const customUrl = buildWhatsAppUrl(customPhone, customMessage);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
          WhatsApp Share Desk
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Free 1-click WhatsApp share links (<span className="font-mono">wa.me</span>) pre-filled with fee dues, paid receipts, and parent notices.
        </p>
      </div>

      {/* Honest Platform Disclosure */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
        <div>
          <strong>Honest Note on WhatsApp Sharing:</strong> This built-in tool uses free{' '}
          <span className="font-mono">wa.me</span> direct share links that open your own WhatsApp
          app or WhatsApp Web with a ready message — you press Send for each parent. Automated
          bulk/scheduled reminders require official WhatsApp Business Platform API setup and
          applicable Meta messaging charges separately.
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'fees' as const, label: `Fee Reminders (${feeDefaulters.length})` },
          { id: 'receipts' as const, label: `Paid Receipts (${recentReceipts.length})` },
          { id: 'notices' as const, label: `Notice Board (${notices.length})` },
          { id: 'custom' as const, label: 'Custom Message' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#7F1D1D] text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Fee Reminders */}
      {activeTab === 'fees' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
          {feeDefaulters.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              All active students have zero pending balance for the current period.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {feeDefaulters.map(({ student, summary }) => {
                const msg = `Respected ${student.fatherName},\n\nThis is a gentle reminder from ${settings.schoolName}.\nStudent: ${student.name} (${student.className})\nAdm. No.: ${student.admissionNo}\nPending Balance (Monthly School Fee / Exam Fee): ${formatINR(summary.pendingBalance)}\n\nPlease deposit at the school office. Ignore if already paid.\n— Principal, ${settings.principalName} (${settings.principalPhone})`;
                const validPhone = Boolean(buildWhatsAppUrl(student.phone, msg));
                return (
                  <div
                    key={student.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {student.name}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          ({student.className} · S/O {student.fatherName})
                        </span>
                      </div>
                      <div className="text-xs font-mono text-slate-500 mt-0.5">
                        Phone: {student.phone} · Pending:{' '}
                        <span className="font-bold text-[#7F1D1D] dark:text-rose-400">
                          {formatINR(summary.pendingBalance)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!validPhone}
                      onClick={() => openWaLink(student.phone, msg)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Share on WhatsApp</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Paid Receipts */}
      {activeTab === 'receipts' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
          {recentReceipts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No fee receipts recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {recentReceipts.map((r) => {
                const stu = students.find((s) => s.id === r.studentId);
                const phone = stu?.phone ?? '';
                const msg = `Fee Receipt Confirmation — ${settings.schoolName}\n\nReceipt No.: ${r.receiptNo}\nStudent: ${r.studentName} (${r.className})\nPaid Towards: ${r.monthLabel}\nAmount Received: ${formatINR(r.amount)} (${r.paymentMode})\nDate: ${r.date}\n\nThank you!\n— ${settings.principalName}, Principal`;
                const validPhone = Boolean(buildWhatsAppUrl(phone, msg));
                return (
                  <div
                    key={r.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <Receipt className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {r.studentName} — {formatINR(r.amount)}
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          {r.receiptNo} · {r.monthLabel} · {r.date}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!validPhone}
                      onClick={() => openWaLink(phone, msg)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Send Receipt Text</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Notices & Circulars */}
      {activeTab === 'notices' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleAddNotice}
            className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Create Notice / PTM Message
            </h3>
            <input
              type="text"
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              placeholder="Notice title..."
              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={noticeCategory}
                onChange={(e) => setNoticeCategory(e.target.value as SchoolNotice['category'])}
                className="px-2.5 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="General">General</option>
                <option value="Exam">Exam</option>
                <option value="Holiday">Holiday</option>
                <option value="Fee Reminder">Fee Reminder</option>
                <option value="PTM">PTM</option>
              </select>
              <input
                type="text"
                value={noticeAudience}
                onChange={(e) => setNoticeAudience(e.target.value)}
                placeholder="Audience"
                className="px-2.5 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <textarea
              rows={4}
              value={noticeContent}
              onChange={(e) => setNoticeContent(e.target.value)}
              placeholder="Write message to save & share with parents..."
              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Save Notice
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {notices.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                No notices created yet.
              </div>
            ) : (
              notices.map((n) => {
                const shareText = `*${n.title}*\n(${settings.schoolName})\n\n${n.content}\n\n— ${n.issuedBy} | ${n.date}`;
                const genericShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
                return (
                  <div
                    key={n.id}
                    className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wide text-[#7F1D1D] dark:text-rose-400">
                          {n.category} · {n.audience}
                        </span>
                        <h4 className="font-bold text-slate-900 dark:text-white">{n.title}</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteNotice(n.id)}
                        aria-label={`Delete notice ${n.title}`}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">
                      {n.content}
                    </p>
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-xs font-mono text-slate-500">
                        {n.date} · {n.issuedBy}
                      </span>
                      <a
                        href={genericShareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Forward to Group / Parent
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Custom WhatsApp Message */}
      {activeTab === 'custom' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5 max-w-2xl space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Parent / Recipient 10-Digit Mobile Number
            </label>
            <input
              type="tel"
              value={customPhone}
              onChange={(e) => setCustomPhone(e.target.value)}
              placeholder="9837647730"
              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Message Preview
            </label>
            <textarea
              rows={5}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <button
            type="button"
            disabled={!customUrl}
            onClick={() => openWaLink(customPhone, customMessage)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Open in WhatsApp
          </button>
        </div>
      )}
    </div>
  );
};
