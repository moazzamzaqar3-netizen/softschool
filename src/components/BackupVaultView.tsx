import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  Lock,
  Printer,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { SchoolDatabase } from '../types/school';
import {
  decryptDatabaseBackup,
  encryptDatabaseBackup,
  EncryptedBackupEnvelope,
  isEncryptedEnvelope,
} from '../utils/cryptoBackup';
import {
  createEmptyProductionDatabase,
  getTodayIso,
  normalizeImportedDatabase,
  promoteAcademicSession,
} from '../utils/schoolLogic';
import { formatBytes, getStorageEstimateInfo, StorageEstimateInfo } from '../utils/storage';
import { PrintHeader } from './PrintHeader';

interface BackupVaultViewProps {
  database: SchoolDatabase;
  onReplaceDatabase: (nextDb: SchoolDatabase) => void;
  onMarkBackupSaved: () => void;
}

export const BackupVaultView: React.FC<BackupVaultViewProps> = ({
  database,
  onReplaceDatabase,
  onMarkBackupSaved,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [storageInfo, setStorageInfo] = useState<StorageEstimateInfo | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Encrypted export modal
  const [encryptOpen, setEncryptOpen] = useState(false);
  const [exportPass, setExportPass] = useState('');
  const [exportPassConfirm, setExportPassConfirm] = useState('');
  const [encryptBusy, setEncryptBusy] = useState(false);

  // Encrypted import modal
  const [pendingEnvelope, setPendingEnvelope] = useState<EncryptedBackupEnvelope | null>(null);
  const [importPass, setImportPass] = useState('');
  const [decryptBusy, setDecryptBusy] = useState(false);

  // Confirmation dialogs
  const [confirmPromote, setConfirmPromote] = useState(false);
  const [confirmStartFresh, setConfirmStartFresh] = useState(false);
  const [summaryPrintOpen, setSummaryPrintOpen] = useState(false);

  const { settings } = database;

  useEffect(() => {
    void getStorageEstimateInfo().then(setStorageInfo);
  }, [database.students.length, database.receipts.length, database.studioDocs.length]);

  const triggerDownload = (filename: string, content: string, mime = 'application/json') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPlain = () => {
    const stamp = getTodayIso();
    const payload: SchoolDatabase = {
      ...database,
      settings: {
        ...database.settings,
        lastBackupAt: new Date().toISOString(),
      },
    };
    triggerDownload(`HNM-School-Backup-${stamp}.json`, JSON.stringify(payload, null, 2));
    onMarkBackupSaved();
    setStatusMsg({
      type: 'ok',
      text: `Plain backup downloaded (HNM-School-Backup-${stamp}.json). Store safely on Google Drive or Pendrive.`,
    });
  };

  const handleDownloadEncrypted = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exportPass.length < 4) {
      setStatusMsg({ type: 'err', text: 'Use a backup password of at least 4 characters.' });
      return;
    }
    if (exportPass !== exportPassConfirm) {
      setStatusMsg({ type: 'err', text: 'Passwords do not match.' });
      return;
    }
    setEncryptBusy(true);
    try {
      const stamp = getTodayIso();
      const payload: SchoolDatabase = {
        ...database,
        settings: {
          ...database.settings,
          lastBackupAt: new Date().toISOString(),
        },
      };
      const envelope = await encryptDatabaseBackup(payload, exportPass);
      triggerDownload(`HNM-Secure-Backup-${stamp}.hnmenc`, JSON.stringify(envelope));
      onMarkBackupSaved();
      setEncryptOpen(false);
      setExportPass('');
      setExportPassConfirm('');
      setStatusMsg({
        type: 'ok',
        text: `AES-256 encrypted backup saved (HNM-Secure-Backup-${stamp}.hnmenc). Keep your passphrase safe — it cannot be recovered if forgotten.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Encryption failed.',
      });
    } finally {
      setEncryptBusy(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (isEncryptedEnvelope(parsed)) {
        setPendingEnvelope(parsed);
        setImportPass('');
        return;
      }
      const normalized = normalizeImportedDatabase(parsed as Partial<SchoolDatabase>, settings);
      onReplaceDatabase(normalized);
      setStatusMsg({
        type: 'ok',
        text: `Restored ${normalized.students.length} students, ${normalized.receipts.length} receipts, and ${normalized.staff.length} staff records.`,
      });
    } catch {
      setStatusMsg({
        type: 'err',
        text: 'Could not read backup file. Please select a valid .json or .hnmenc HNM backup.',
      });
    }
  };

  const handleDecryptRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEnvelope) return;
    setDecryptBusy(true);
    try {
      const decrypted = await decryptDatabaseBackup(pendingEnvelope, importPass);
      const normalized = normalizeImportedDatabase(decrypted, settings);
      onReplaceDatabase(normalized);
      setPendingEnvelope(null);
      setImportPass('');
      setStatusMsg({
        type: 'ok',
        text: `Encrypted backup decrypted and restored (${normalized.students.length} students).`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Incorrect passphrase.',
      });
    } finally {
      setDecryptBusy(false);
    }
  };

  const handlePromoteSession = () => {
    const res = promoteAcademicSession(database.students, settings.classes);
    onReplaceDatabase({
      ...database,
      students: res.students,
      settings: {
        ...database.settings,
        feeMonthsElapsed: 1,
      },
    });
    setConfirmPromote(false);
    setStatusMsg({
      type: 'ok',
      text: `Session promoted: ${res.promotedCount} moved up one class, ${res.graduatedCount} marked Passed Out.`,
    });
  };

  const handleStartFresh = () => {
    const fresh = createEmptyProductionDatabase(settings);
    onReplaceDatabase(fresh);
    setConfirmStartFresh(false);
    setStatusMsg({
      type: 'ok',
      text: 'All records cleared. School profile, fee rules, codes, and login kept intact.',
    });
  };

  const docUploadCount = database.students.reduce(
    (sum, s) => sum + (Array.isArray(s.documents) ? s.documents.length : 0),
    0
  );
  const usedPct =
    storageInfo?.usedBytes !== null &&
    storageInfo?.quotaBytes !== null &&
    storageInfo &&
    storageInfo.quotaBytes > 0
      ? Math.min(100, Math.max(1, Math.round((storageInfo.usedBytes / storageInfo.quotaBytes) * 100)))
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Backup Vault &amp; Session Rollover
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Protect all records with plain or AES-256 encrypted backups, switch devices easily, or roll over the academic session.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSummaryPrintOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Print Summary Copy</span>
        </button>
      </div>

      {statusMsg && (
        <div
          className={`flex items-start gap-2.5 p-3.5 rounded-lg border text-sm font-medium ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
          }`}
        >
          {statusMsg.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="flex-1">{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} aria-label="Dismiss message" className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Storage Usage & Capacity Card */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-[#7F1D1D] dark:text-rose-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Browser IndexedDB Storage Engine
              </h3>
              <p className="text-xs text-slate-500">
                No fixed student/staff licence cap, subject to browser IndexedDB storage &amp; device capacity.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
            Last Backup:{' '}
            <strong>
              {settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleDateString('en-IN') : 'Not saved yet'}
            </strong>
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono text-slate-600 dark:text-slate-400">
            <span>Used: {formatBytes(storageInfo?.usedBytes ?? null)}</span>
            <span>Quota: {formatBytes(storageInfo?.quotaBytes ?? null)}</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#7F1D1D] transition-all"
              style={{ width: `${usedPct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
          {[
            { label: 'Students', val: database.students.length },
            { label: 'Receipts', val: database.receipts.length },
            { label: 'Staff', val: database.staff.length },
            { label: 'Exam Cards', val: database.exams.length },
            { label: 'Doc Scans', val: docUploadCount },
          ].map((item) => (
            <div key={item.label}>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {item.val}
              </div>
              <div className="text-[11px] text-slate-500">{item.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Backup & Restore Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div>
            <Lock className="w-5 h-5 text-[#7F1D1D] dark:text-rose-400 mb-2" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Encrypted Backup (.hnmenc)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Recommended if storing optional ID scans. Locks the entire database with AES-GCM-256 + your private passphrase.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEncryptOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-xs font-semibold cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            Download Encrypted Backup
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div>
            <Database className="w-5 h-5 text-slate-700 dark:text-slate-300 mb-2" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Plain JSON Backup (.json)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Fast standard copy for weekly Saturday archiving on a pendrive or private office folder.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadPlain}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Plain Backup
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div>
            <Upload className="w-5 h-5 text-emerald-700 dark:text-emerald-400 mb-2" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Restore / Move Device
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Import any <span className="font-mono">.hnmenc</span>, <span className="font-mono">.json</span>, or legacy HNM backup file to restore records on this computer or a new device.
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.hnmenc,application/json"
            onChange={handleFileSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Choose Backup File
          </button>
        </div>
      </div>

      {/* Session & Reset Controls */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Academic Session &amp; Ledger Reset Tools
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setConfirmPromote(true)}
            className="p-4 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-left cursor-pointer"
          >
            <ArrowUpCircle className="w-4 h-4 text-[#7F1D1D] mb-1.5" />
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              April Class Promotion
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Promote all active students up one class and reset months elapsed to 1.
            </div>
          </button>

          <button
            type="button"
            onClick={() => setConfirmStartFresh(true)}
            className="p-4 rounded-md border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-left cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-rose-600 mb-1.5" />
            <div className="text-xs font-bold text-rose-700 dark:text-rose-400">
              Start Fresh (Empty Ledger)
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Clear students, receipts, staff &amp; exams while keeping HNM school settings.
            </div>
          </button>
        </div>
      </div>

      {/* Encrypt Modal */}
      {encryptOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Create Encrypted Backup">
          <form onSubmit={handleDownloadEncrypted} className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 max-w-sm w-full p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Set Backup Passphrase</h3>
            <p className="text-xs text-slate-500">
              Encrypts the full database locally with AES-GCM-256. Save this passphrase safely; it is never stored.
            </p>
            <input
              type="password"
              value={exportPass}
              onChange={(e) => setExportPass(e.target.value)}
              placeholder="Enter passphrase (min 4 chars)"
              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              type="password"
              value={exportPassConfirm}
              onChange={(e) => setExportPassConfirm(e.target.value)}
              placeholder="Confirm passphrase"
              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEncryptOpen(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={encryptBusy} className="px-4 py-1.5 rounded bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer">
                {encryptBusy ? 'Encrypting...' : 'Encrypt & Download'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Decrypt Restore Modal */}
      {pendingEnvelope && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Unlock Encrypted Backup">
          <form onSubmit={handleDecryptRestore} className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 max-w-sm w-full p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Unlock Encrypted Backup</h3>
            <p className="text-xs text-slate-500">
              Enter the passphrase used when creating this <span className="font-mono">.hnmenc</span> file.
            </p>
            <input
              type="password"
              value={importPass}
              onChange={(e) => setImportPass(e.target.value)}
              placeholder="Enter backup passphrase"
              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPendingEnvelope(null)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={decryptBusy} className="px-4 py-1.5 rounded bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
                {decryptBusy ? 'Decrypting...' : 'Unlock & Restore'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Promote */}
      {confirmPromote && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 max-w-sm w-full p-5 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Promote All Classes?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Save a backup first! This moves every active student up one class and marks final-class students as Passed Out.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setConfirmPromote(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">Cancel</button>
              <button type="button" onClick={handlePromoteSession} className="px-4 py-1.5 rounded bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer">Promote Session</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Start Fresh */}
      {confirmStartFresh && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 max-w-sm w-full p-5 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-rose-700">Clear All School Records?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Deletes students, fee receipts, staff, exams, and notices from this browser. School profile, fee rules, and login remain intact. Download a backup first if needed.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setConfirmStartFresh(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">Cancel</button>
              <button type="button" onClick={handleStartFresh} className="px-4 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer">Clear &amp; Start Fresh</button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Official Setup Summary */}
      {summaryPrintOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Official Setup Summary">
          <div className="bg-white rounded-lg border border-slate-300 w-full max-w-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-100 border-b border-slate-200 no-print">
              <span className="text-sm font-semibold text-slate-800">Official System Setup Summary</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer">
                  <Printer className="w-3.5 h-3.5" />
                  Print Summary
                </button>
                <button type="button" onClick={() => setSummaryPrintOpen(false)} aria-label="Close summary" className="p-1 rounded hover:bg-slate-200 cursor-pointer">
                  <X className="w-4 h-4 text-slate-700" />
                </button>
              </div>
            </div>
            <div className={`p-6 bg-white text-slate-900 print-sheet ${settings.printerMode === 'bw' ? 'print-sheet-bw' : ''}`}>
              <PrintHeader settings={settings} documentTitle="Official Software Setup & Backup Summary" />
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs border border-slate-300 p-4">
                <div><strong>Session:</strong> {settings.academicSession} ({settings.sessionStartMonth} – {settings.sessionEndMonth})</div>
                <div><strong>Printer Mode:</strong> {settings.printerMode === 'bw' ? 'B&W Ink-Saver' : 'Full-Color Official'}</div>
                <div><strong>Principal:</strong> {settings.principalName} ({settings.principalPhone})</div>
                <div><strong>Manager:</strong> {settings.managerName} ({settings.managerPhone})</div>
                <div><strong>Classes Configured:</strong> {settings.classes.length}</div>
                <div><strong>3rd Sibling Rate:</strong> ₹{settings.thirdSiblingMonthlyFee}/month</div>
                <div><strong>Students Stored:</strong> {database.students.length}</div>
                <div><strong>Receipts Stored:</strong> {database.receipts.length}</div>
                <div><strong>Staff Stored:</strong> {database.staff.length}</div>
                <div><strong>Exam Records:</strong> {database.exams.length}</div>
                <div className="col-span-2">
                  <strong>Last Backup Date:</strong>{' '}
                  {settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleString('en-IN') : 'Pending first backup'}
                </div>
                <div className="col-span-2 text-slate-600">
                  <strong>Note:</strong> Login passwords are intentionally excluded from printed copies for security.
                </div>
              </div>
              <div className="mt-8 text-xs text-slate-600 flex justify-between border-t border-slate-300 pt-3">
                <span>Support: Moazzam Ali (9927503408)</span>
                <span>Printed: {getTodayIso()}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
