import React, { useState } from 'react';
import {
  CheckCircle2,
  ImagePlus,
  Mail,
  Moon,
  Phone,
  Plus,
  Printer,
  QrCode,
  Save,
  Shield,
  Sun,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { ClassFeeConfig, GradeRule, SchoolSettings } from '../types/school';

interface SettingsViewProps {
  settings: SchoolSettings;
  onUpdateSettings: (next: SchoolSettings) => void;
}

type SettingsTab = 'profile' | 'fees' | 'grades' | 'printer' | 'about';

export const SettingsView: React.FC<SettingsViewProps> = ({ settings, onUpdateSettings }) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [draft, setDraft] = useState<SchoolSettings>(settings);
  const [newClassName, setNewClassName] = useState('');
  const [prePrimaryText, setPrePrimaryText] = useState(
    settings.subjectsConfig.prePrimary.join(', ')
  );
  const [primaryUpperText, setPrimaryUpperText] = useState(
    settings.subjectsConfig.primaryAndUpper.join(', ')
  );
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const showSaved = (msg = 'Settings saved successfully.') => {
    setErrorMsg('');
    setSavedMsg(msg);
    window.setTimeout(() => setSavedMsg(''), 2800);
  };

  const commitSettings = (next: SchoolSettings, message?: string) => {
    setDraft(next);
    onUpdateSettings(next);
    showSaved(message);
  };

  const handleImagePick = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'customLogoDataUrl' | 'upiQrDataUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl.startsWith('data:image/')) {
        setDraft((prev) => ({ ...prev, [field]: dataUrl }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleFeeChange = (cls: string, field: keyof ClassFeeConfig, value: number) => {
    const safeVal = Math.max(0, Number(value) || 0);
    setDraft((prev) => ({
      ...prev,
      feeStructure: {
        ...prev.feeStructure,
        [cls]: {
          monthlySchoolFee: prev.feeStructure[cls]?.monthlySchoolFee ?? 600,
          admissionFee: prev.feeStructure[cls]?.admissionFee ?? 1000,
          examFeePerTerm: prev.feeStructure[cls]?.examFeePerTerm ?? 300,
          [field]: safeVal,
        },
      },
    }));
  };

  const handleAddClass = () => {
    const clean = newClassName.trim();
    if (!clean || draft.classes.includes(clean)) return;
    setDraft((prev) => ({
      ...prev,
      classes: [...prev.classes, clean],
      feeStructure: {
        ...prev.feeStructure,
        [clean]: { monthlySchoolFee: 700, admissionFee: 1000, examFeePerTerm: 500 },
      },
    }));
    setNewClassName('');
  };

  const handleRemoveClass = (cls: string) => {
    if (draft.classes.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      classes: prev.classes.filter((c) => c !== cls),
    }));
  };

  const handleSaveFeesAndSubjects = () => {
    const prePrimary = prePrimaryText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const primaryAndUpper = primaryUpperText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    commitSettings(
      {
        ...draft,
        subjectsConfig: {
          prePrimary: prePrimary.length > 0 ? prePrimary : settings.subjectsConfig.prePrimary,
          primaryAndUpper:
            primaryAndUpper.length > 0 ? primaryAndUpper : settings.subjectsConfig.primaryAndUpper,
        },
      },
      'Classes, fee rules & subject lists updated.'
    );
  };

  const handleGradeChange = (idx: number, patch: Partial<GradeRule>) => {
    setDraft((prev) => ({
      ...prev,
      gradeScale: prev.gradeScale.map((g, i) => (i === idx ? { ...g, ...patch } : g)),
    }));
  };

  const handleSaveSecurity = () => {
    if (newPassword || newPasswordConfirm) {
      if (newPassword.length < 4) {
        setErrorMsg('New password must be at least 4 characters.');
        return;
      }
      if (newPassword !== newPasswordConfirm) {
        setErrorMsg('New passwords do not match.');
        return;
      }
      const next = { ...draft, adminPassword: newPassword };
      setNewPassword('');
      setNewPasswordConfirm('');
      commitSettings(next, 'Printer mode, theme & login credentials updated.');
      return;
    }
    commitSettings(draft, 'Printer mode, theme & office preferences saved.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
          School Settings &amp; Configuration
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Edit school profile, official codes, class fees, subjects, CBSE grades, printer mode, security &amp; support info.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: 'profile' as const, label: 'School Profile & Codes' },
          { id: 'fees' as const, label: 'Classes, Fees & Subjects' },
          { id: 'grades' as const, label: 'Grade Scale & Rules' },
          { id: 'printer' as const, label: 'Printer, Security & Theme' },
          { id: 'about' as const, label: 'About Maker & Support' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setErrorMsg('');
            }}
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

      {savedMsg && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: School Profile & Codes */}
      {activeTab === 'profile' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Official School Name (Printed in ALL CAPS)
              </label>
              <input
                type="text"
                value={draft.schoolName}
                onChange={(e) => setDraft({ ...draft, schoolName: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Short Display Name
              </label>
              <input
                type="text"
                value={draft.schoolShortName}
                onChange={(e) => setDraft({ ...draft, schoolShortName: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Academic Session
              </label>
              <input
                type="text"
                value={draft.academicSession}
                onChange={(e) => setDraft({ ...draft, academicSession: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Official Address
              </label>
              <input
                type="text"
                value={draft.address}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Affiliation No.
              </label>
              <input
                type="text"
                value={draft.affiliationNo}
                onChange={(e) => setDraft({ ...draft, affiliationNo: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                UDISE Code (Preserves leading 0)
              </label>
              <input
                type="text"
                value={draft.udiseCode}
                onChange={(e) => setDraft({ ...draft, udiseCode: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Principal Name
              </label>
              <input
                type="text"
                value={draft.principalName}
                onChange={(e) => setDraft({ ...draft, principalName: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Principal Phone
              </label>
              <input
                type="tel"
                value={draft.principalPhone}
                onChange={(e) => setDraft({ ...draft, principalPhone: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Manager Name
              </label>
              <input
                type="text"
                value={draft.managerName}
                onChange={(e) => setDraft({ ...draft, managerName: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Manager Phone
              </label>
              <input
                type="tel"
                value={draft.managerPhone}
                onChange={(e) => setDraft({ ...draft, managerPhone: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
          </div>

          {/* Logo & UPI QR Upload */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="p-4 rounded-md border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                <ImagePlus className="w-4 h-4 text-[#7F1D1D]" />
                School Logo
              </div>
              <p className="text-[11px] text-slate-500">
                Upload a custom school logo (optional; replaces the default emblem across printouts).
              </p>
              <div className="flex items-center gap-2">
                <label className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer">
                  Upload Logo
                  <input type="file" accept="image/*" onChange={(e) => handleImagePick(e, 'customLogoDataUrl')} className="hidden" />
                </label>
                {draft.customLogoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, customLogoDataUrl: null })}
                    className="text-xs text-rose-600 cursor-pointer"
                  >
                    Reset Default
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 rounded-md border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                <QrCode className="w-4 h-4 text-[#7F1D1D]" />
                School UPI Payment QR Code
              </div>
              <input
                type="text"
                value={draft.upiId ?? ''}
                onChange={(e) => setDraft({ ...draft, upiId: e.target.value })}
                placeholder="UPI ID (optional, e.g. hnm@upi)"
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
              />
              <div className="flex items-center gap-2">
                <label className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer">
                  Upload UPI QR Image
                  <input type="file" accept="image/*" onChange={(e) => handleImagePick(e, 'upiQrDataUrl')} className="hidden" />
                </label>
                {draft.upiQrDataUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, upiQrDataUrl: null })}
                    className="text-xs text-rose-600 cursor-pointer"
                  >
                    Remove QR
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => commitSettings(draft, 'School profile & official codes saved.')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-sm font-semibold cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Profile
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Classes, Fees & Subjects */}
      {activeTab === 'fees' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Billing Months Elapsed (1–12 from April)
              </label>
              <input
                type="number"
                min="1"
                max="12"
                value={draft.feeMonthsElapsed}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    feeMonthsElapsed: Math.max(1, Math.min(12, Number(e.target.value) || 1)),
                  })
                }
                className="w-32 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                3rd Sibling Monthly School Fee (₹)
              </label>
              <input
                type="number"
                min="0"
                value={draft.thirdSiblingMonthlyFee}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    thirdSiblingMonthlyFee: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-32 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
              />
            </div>
          </div>

          {/* Add Custom Class */}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <input
              type="text"
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="Add custom class (e.g. Class 9)"
              className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
            <button
              type="button"
              onClick={handleAddClass}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Class
            </button>
          </div>

          {/* Class Fee Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border border-slate-200 dark:border-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2 font-semibold">Class</th>
                  <th className="px-3 py-2 font-semibold">Monthly School Fee (₹)</th>
                  <th className="px-3 py-2 font-semibold">Admission Fee (₹)</th>
                  <th className="px-3 py-2 font-semibold">Exam Fee / Term (₹)</th>
                  <th className="px-3 py-2 font-semibold text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {draft.classes.map((cls) => {
                  const cfg = draft.feeStructure[cls] ?? {
                    monthlySchoolFee: 600,
                    admissionFee: 1000,
                    examFeePerTerm: 300,
                  };
                  return (
                    <tr key={cls}>
                      <td className="px-3 py-2 font-semibold">{cls}</td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min="0"
                          value={cfg.monthlySchoolFee}
                          onChange={(e) => handleFeeChange(cls, 'monthlySchoolFee', Number(e.target.value))}
                          className="w-24 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min="0"
                          value={cfg.admissionFee}
                          onChange={(e) => handleFeeChange(cls, 'admissionFee', Number(e.target.value))}
                          className="w-24 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min="0"
                          value={cfg.examFeePerTerm}
                          onChange={(e) => handleFeeChange(cls, 'examFeePerTerm', Number(e.target.value))}
                          className="w-24 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveClass(cls)}
                          aria-label={`Remove ${cls}`}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Subjects Lists */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Pre-Primary Subjects (Nursery, LKG, UKG — comma separated)
              </label>
              <textarea
                rows={2}
                value={prePrimaryText}
                onChange={(e) => setPrePrimaryText(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Primary &amp; Upper Subjects (Class 1 – Class 8 — comma separated)
              </label>
              <textarea
                rows={3}
                value={primaryUpperText}
                onChange={(e) => setPrimaryUpperText(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveFeesAndSubjects}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-sm font-semibold cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Fees &amp; Subjects
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: Grade Scale & Rules */}
      {activeTab === 'grades' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Minimum Pass Percentage (%)
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={draft.passPercentage}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    passPercentage: Math.max(1, Math.min(100, Number(e.target.value) || 33)),
                  })
                }
                className="w-24 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer mt-5">
              <input
                type="checkbox"
                checked={draft.excludeAbsentFromRank}
                onChange={(e) => setDraft({ ...draft, excludeAbsentFromRank: e.target.checked })}
              />
              Exclude students with Absent (AB) subjects from class rank positions
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border border-slate-200 dark:border-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2 font-semibold">Grade</th>
                  <th className="px-3 py-2 font-semibold">Minimum %</th>
                  <th className="px-3 py-2 font-semibold">Descriptor / Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {draft.gradeScale.map((rule, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={rule.grade}
                        onChange={(e) => handleGradeChange(idx, { grade: e.target.value })}
                        className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={rule.minPercentage}
                        onChange={(e) =>
                          handleGradeChange(idx, { minPercentage: Number(e.target.value) || 0 })
                        }
                        className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={rule.remark}
                        onChange={(e) => handleGradeChange(idx, { remark: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => commitSettings(draft, 'Grade scale & assessment rules saved.')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-sm font-semibold cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Grade Rules
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: Printer, Security & Theme */}
      {activeTab === 'printer' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5 space-y-6 max-w-3xl">
          {/* Dual Printer Mode */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Printer className="w-4 h-4 text-[#7F1D1D]" />
              Dual Printer Output Mode
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDraft({ ...draft, printerMode: 'bw' })}
                className={`p-4 rounded-md border text-left transition cursor-pointer ${
                  draft.printerMode === 'bw'
                    ? 'border-slate-900 bg-slate-100 dark:border-white dark:bg-slate-800'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="text-sm font-bold text-slate-900 dark:text-white">B&amp;W Ink-Saver Mode</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  High-contrast black borders &amp; white backgrounds for black-and-white laser/inkjet printers.
                </div>
              </button>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, printerMode: 'color' })}
                className={`p-4 rounded-md border text-left transition cursor-pointer ${
                  draft.printerMode === 'color'
                    ? 'border-[#7F1D1D] bg-[#7F1D1D]/5'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="text-sm font-bold text-[#7F1D1D] dark:text-rose-400">Full-Color Official Mode</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Royal Deep Crimson headers &amp; official print accents for color inkjet/laser printers.
                </div>
              </button>
            </div>
          </div>

          {/* Theme & Splash */}
          <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setDraft({ ...draft, theme: draft.theme === 'dark' ? 'light' : 'dark' })}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              {draft.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{draft.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
            </button>
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={draft.showSplashOnLaunch}
                onChange={(e) => setDraft({ ...draft, showSplashOnLaunch: e.target.checked })}
              />
              Show HNM Welcome Splash on Launch
            </label>
          </div>

          {/* Login Security */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Shield className="w-4 h-4 text-[#7F1D1D]" />
              Principal Office Login Credentials
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Login ID / Email
                </label>
                <input
                  type="text"
                  value={draft.adminEmail}
                  onChange={(e) => setDraft({ ...draft, adminEmail: e.target.value })}
                  className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  New Password (leave blank to keep current)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={newPasswordConfirm}
                  onChange={(e) => setNewPasswordConfirm(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveSecurity}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-sm font-semibold cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Preferences
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: About Maker & Technical Support */}
      {activeTab === 'about' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-6 max-w-2xl space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-[#7F1D1D] text-white flex items-center justify-center shrink-0">
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Moazzam Ali</h3>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#7F1D1D] dark:text-rose-400">
                Software Creator &amp; Technical Support
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                Custom-built private School Management ERP designed specifically for{' '}
                <strong>{settings.schoolName}</strong>, {settings.address}.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <a
              href="tel:+919927503408"
              className="flex items-center gap-3 p-3.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Phone className="w-4 h-4 text-[#7F1D1D]" />
              <div>
                <div className="text-[11px] text-slate-500">Call / WhatsApp Support</div>
                <div className="text-sm font-mono font-semibold text-slate-900 dark:text-white">
                  9927503408
                </div>
              </div>
            </a>
            <a
              href="mailto:moazzamzaqar3@gmail.com"
              className="flex items-center gap-3 p-3.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Mail className="w-4 h-4 text-[#7F1D1D]" />
              <div>
                <div className="text-[11px] text-slate-500">Direct Email</div>
                <div className="text-sm font-mono font-semibold text-slate-900 dark:text-white break-all">
                  moazzamzaqar3@gmail.com
                </div>
              </div>
            </a>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
            <p>
              <strong>100% Private Local-First Architecture:</strong> Records stay directly inside
              your browser&apos;s high-capacity IndexedDB engine with zero monthly server fees or
              cloud lock-in.
            </p>
            <p>
              <strong>Capacity Note:</strong> No fixed student/staff licence cap, subject to browser
              IndexedDB storage &amp; device capacity.
            </p>
            <p>
              <strong>Recommended Practice:</strong> Take a weekly encrypted or plain backup from
              Backup Vault every Saturday.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
