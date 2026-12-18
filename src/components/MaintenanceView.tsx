import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Stethoscope,
  Wrench,
} from 'lucide-react';
import { SchoolDatabase, SystemHealthReport } from '../types/school';
import { autoRepairDatabase, runSystemHealthCheck } from '../utils/schoolLogic';
import { formatBytes, getStorageEstimateInfo } from '../utils/storage';

interface MaintenanceViewProps {
  database: SchoolDatabase;
  onReplaceDatabase: (nextDb: SchoolDatabase) => void;
  onUpdateLastHealthCheck: (isoTimestamp: string) => void;
}

export const MaintenanceView: React.FC<MaintenanceViewProps> = ({
  database,
  onReplaceDatabase,
  onUpdateLastHealthCheck,
}) => {
  const [report, setReport] = useState<SystemHealthReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [repairLog, setRepairLog] = useState<string[]>([]);

  const handleRunCheck = async () => {
    setChecking(true);
    setRepairLog([]);
    const storageInfo = await getStorageEstimateInfo();
    const res = runSystemHealthCheck(database, {
      indexedDbAvailable: storageInfo.indexedDbAvailable,
      usedBytes: storageInfo.usedBytes,
      quotaBytes: storageInfo.quotaBytes,
    });
    setReport(res);
    onUpdateLastHealthCheck(res.checkedAt);
    setChecking(false);
  };

  const handleAutoRepair = async () => {
    const { repairedDb, fixedCount, actions } = autoRepairDatabase(database);
    onReplaceDatabase(repairedDb);
    setRepairLog(
      fixedCount > 0
        ? actions
        : ['No auto-fixable issues were found. Your database integrity is already clean.']
    );
    const storageInfo = await getStorageEstimateInfo();
    const refreshed = runSystemHealthCheck(repairedDb, {
      indexedDbAvailable: storageInfo.indexedDbAvailable,
      usedBytes: storageInfo.usedBytes,
      quotaBytes: storageInfo.quotaBytes,
    });
    setReport(refreshed);
  };

  const fixableCount = report ? report.issues.filter((i) => i.autoFixable).length : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            System Health &amp; Self-Check
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Instant offline diagnostic covering storage, duplicate numbers, orphan exams, ID consent audit, backup freshness, and CBSE grade rules.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRunCheck}
            disabled={checking}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-sm font-semibold shadow-xs cursor-pointer"
          >
            <Stethoscope className="w-4 h-4" />
            <span>{checking ? 'Checking...' : 'Run Full System Check'}</span>
          </button>
          {fixableCount > 0 && (
            <button
              type="button"
              onClick={handleAutoRepair}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              <span>Auto-Repair Safe Issues ({fixableCount})</span>
            </button>
          )}
        </div>
      </div>

      {repairLog.length > 0 && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg p-4 space-y-1">
          <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase">
            Auto-Repair Summary
          </div>
          {repairLog.map((line, i) => (
            <p key={i} className="text-xs text-emerald-900 dark:text-emerald-200">
              • {line}
            </p>
          ))}
        </div>
      )}

      {!report ? (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <Stethoscope className="w-10 h-10 text-[#7F1D1D] dark:text-rose-400 mx-auto" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Ready to inspect your school database
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click <strong>Run Full System Check</strong> above to scan IndexedDB capacity, receipt &amp; admission uniqueness, consent flags, backup age, and grade boundaries.
          </p>
          {database.settings.lastHealthCheckAt && (
            <p className="text-[11px] font-mono text-slate-400">
              Last checked: {new Date(database.settings.lastHealthCheckAt).toLocaleString('en-IN')}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Status Overview */}
          <div
            className={`rounded-lg border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              report.status === 'healthy'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
                : report.status === 'critical'
                ? 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-200'
                : 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-200'
            }`}
          >
            <div>
              <div className="text-xs font-bold uppercase tracking-wide">
                Overall Health:{' '}
                {report.status === 'healthy'
                  ? 'All Checks Passed'
                  : report.status === 'critical'
                  ? 'Critical Issue Detected'
                  : 'Attention Recommended'}
              </div>
              <div className="text-xs mt-1 font-mono opacity-80">
                Checked {new Date(report.checkedAt).toLocaleString('en-IN')} · Storage Used:{' '}
                {formatBytes(report.storageUsedBytes)}
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-mono">
              <span>{report.counts.students} Students</span>
              <span>{report.counts.receipts} Receipts</span>
              <span>{report.counts.staff} Staff</span>
              <span>{report.counts.exams} Exams</span>
              <span>{report.counts.documentsUploaded} Doc Scans</span>
            </div>
          </div>

          {/* Checks List */}
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
            {report.issues.map((issue) => (
              <div key={issue.id} className="p-4 flex items-start gap-3">
                {issue.severity === 'ok' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : issue.severity === 'error' ? (
                  <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {issue.title}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 rounded">
                      {issue.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {issue.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
