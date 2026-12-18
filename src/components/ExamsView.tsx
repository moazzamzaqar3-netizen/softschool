import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  Printer,
  Save,
  Ticket,
  X,
} from 'lucide-react';
import {
  ExamRecord,
  ExamTerm,
  SchoolSettings,
  Student,
  SubjectMark,
} from '../types/school';
import {
  calculateCbseGrade,
  computeClassRanks,
  formatOrdinalRank,
  getSubjectsForClass,
  usesOralWrittenSplit,
} from '../utils/schoolLogic';
import { PrintHeader } from './PrintHeader';

interface ExamsViewProps {
  settings: SchoolSettings;
  students: Student[];
  exams: ExamRecord[];
  onSaveExamRecord: (record: ExamRecord) => void;
  onBulkSaveExamRecords: (records: ExamRecord[]) => void;
}

const EXAM_TERMS: ExamTerm[] = ['Quarterly', 'Half Yearly', 'Annual Examination'];

export const ExamsView: React.FC<ExamsViewProps> = ({
  settings,
  students,
  exams,
  onSaveExamRecord,
  onBulkSaveExamRecords,
}) => {
  const [selectedClass, setSelectedClass] = useState(() => {
    const withExams = settings.classes.find((cls) => exams.some((e) => e.className === cls));
    if (withExams) return withExams;
    const withStudents = settings.classes.find((cls) =>
      students.some((s) => s.status === 'Active' && s.className === cls)
    );
    return withStudents ?? settings.classes[0] ?? 'Class 8';
  });
  const [selectedTerm, setSelectedTerm] = useState<ExamTerm>('Half Yearly');
  const [activeTab, setActiveTab] = useState<'entry' | 'toppers' | 'rollslips'>('entry');
  const [defaultMaxMarks, setDefaultMaxMarks] = useState(100);
  const [reportStudentId, setReportStudentId] = useState<string | null>(null);
  const [saveBanner, setSaveBanner] = useState('');

  // Editable grid state keyed by studentId
  const [draftMarks, setDraftMarks] = useState<Record<string, SubjectMark[]>>({});
  const [draftMeta, setDraftMeta] = useState<
    Record<string, { totalAttendance: string; conduct: string; promotedTo: string; remarks: string }>
  >({});

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.status === 'Active' && s.className === selectedClass)
        .sort((a, b) => a.rollNo - b.rollNo),
    [students, selectedClass]
  );

  const isSplit = usesOralWrittenSplit(selectedClass);
  const subjects = useMemo(
    () => getSubjectsForClass(selectedClass, settings.subjectsConfig),
    [selectedClass, settings.subjectsConfig]
  );

  const nextClassSuggestion = useMemo(() => {
    const idx = settings.classes.indexOf(selectedClass);
    if (idx === -1) return 'Next Class';
    if (idx === settings.classes.length - 1) return 'Class 9 (External)';
    return settings.classes[idx + 1];
  }, [settings.classes, selectedClass]);

  useEffect(() => {
    const nextMarks: Record<string, SubjectMark[]> = {};
    const nextMeta: Record<
      string,
      { totalAttendance: string; conduct: string; promotedTo: string; remarks: string }
    > = {};

    for (const stu of classStudents) {
      const existing = exams.find(
        (e) => e.studentId === stu.id && e.term === selectedTerm && e.className === selectedClass
      );
      nextMarks[stu.id] = subjects.map((subject) => {
        const found = existing?.marks.find((m) => m.subject === subject);
        if (found) {
          return {
            ...found,
            oralMax: isSplit ? found.oralMax ?? 20 : undefined,
            writtenMax: isSplit ? found.writtenMax ?? 80 : undefined,
          };
        }
        return isSplit
          ? {
              subject,
              oralObtained: 0,
              oralMax: 20,
              writtenObtained: 0,
              writtenMax: 80,
              obtained: 0,
              maxMarks: 100,
              isAbsent: false,
            }
          : {
              subject,
              obtained: 0,
              maxMarks: defaultMaxMarks,
              isAbsent: false,
            };
      });
      nextMeta[stu.id] = {
        totalAttendance: existing?.totalAttendance ?? '',
        conduct: existing?.conduct ?? 'Good',
        promotedTo: existing?.promotedTo ?? nextClassSuggestion,
        remarks: existing?.remarks ?? '',
      };
    }

    setDraftMarks(nextMarks);
    setDraftMeta(nextMeta);
  }, [classStudents, exams, selectedClass, selectedTerm, subjects, isSplit, defaultMaxMarks, nextClassSuggestion]);

  const classExamRecords = useMemo(() => {
    return exams.filter((e) => e.className === selectedClass && e.term === selectedTerm);
  }, [exams, selectedClass, selectedTerm]);

  const rankMap = useMemo(() => {
    const activeSet = new Set(classStudents.map((s) => s.id));
    return computeClassRanks(
      classExamRecords,
      activeSet,
      settings.gradeScale,
      settings.passPercentage,
      settings.excludeAbsentFromRank
    );
  }, [classExamRecords, classStudents, settings.gradeScale, settings.passPercentage, settings.excludeAbsentFromRank]);

  const toppersList = useMemo(() => {
    return classStudents
      .map((student) => ({
        student,
        ranked: rankMap.get(student.id) ?? null,
      }))
      .filter((item) => item.ranked !== null)
      .sort((a, b) => {
        const ra = a.ranked?.rank ?? 9999;
        const rb = b.ranked?.rank ?? 9999;
        if (ra !== rb) return ra - rb;
        return (b.ranked?.summary.percentage ?? 0) - (a.ranked?.summary.percentage ?? 0);
      });
  }, [classStudents, rankMap]);

  const updateMark = (
    studentId: string,
    subjectName: string,
    patch: Partial<SubjectMark>
  ) => {
    setDraftMarks((prev) => {
      const rows = prev[studentId] ?? [];
      const updated = rows.map((row) => {
        if (row.subject !== subjectName) return row;
        const next: SubjectMark = { ...row, ...patch };
        if (next.isAbsent) {
          next.obtained = 0;
          if (isSplit) {
            next.oralObtained = 0;
            next.writtenObtained = 0;
          }
          return next;
        }
        if (isSplit) {
          const oralMax = Math.max(0, next.oralMax ?? 20);
          const writtenMax = Math.max(0, next.writtenMax ?? 80);
          const oral = Math.max(0, Math.min(oralMax, Number(next.oralObtained) || 0));
          const written = Math.max(0, Math.min(writtenMax, Number(next.writtenObtained) || 0));
          next.oralObtained = oral;
          next.writtenObtained = written;
          next.oralMax = oralMax;
          next.writtenMax = writtenMax;
          next.obtained = oral + written;
          next.maxMarks = oralMax + writtenMax;
        } else {
          const maxM = Math.max(1, Number(next.maxMarks) || 100);
          next.maxMarks = maxM;
          next.obtained = Math.max(0, Math.min(maxM, Number(next.obtained) || 0));
        }
        return next;
      });
      return { ...prev, [studentId]: updated };
    });
  };

  const updateMeta = (
    studentId: string,
    patch: Partial<{ totalAttendance: string; conduct: string; promotedTo: string; remarks: string }>
  ) => {
    setDraftMeta((prev) => ({
      ...prev,
      [studentId]: {
        totalAttendance: prev[studentId]?.totalAttendance ?? '',
        conduct: prev[studentId]?.conduct ?? 'Good',
        promotedTo: prev[studentId]?.promotedTo ?? nextClassSuggestion,
        remarks: prev[studentId]?.remarks ?? '',
        ...patch,
      },
    }));
  };

  const buildRecord = (studentId: string): ExamRecord => {
    const existing = exams.find(
      (e) => e.studentId === studentId && e.term === selectedTerm && e.className === selectedClass
    );
    const meta = draftMeta[studentId];
    return {
      id: existing?.id ?? `exm-${selectedTerm.toLowerCase().replace(/\s+/g, '-')}-${studentId}`,
      studentId,
      term: selectedTerm,
      className: selectedClass,
      marks: draftMarks[studentId] ?? [],
      totalAttendance: meta?.totalAttendance ?? '',
      conduct: meta?.conduct ?? 'Good',
      promotedTo: meta?.promotedTo ?? nextClassSuggestion,
      remarks: meta?.remarks ?? '',
    };
  };

  const handleSaveSingle = (studentId: string) => {
    onSaveExamRecord(buildRecord(studentId));
    setSaveBanner('Student marks & report card details saved.');
    window.setTimeout(() => setSaveBanner(''), 2500);
  };

  const handleSaveAll = () => {
    const records = classStudents.map((stu) => buildRecord(stu.id));
    onBulkSaveExamRecords(records);
    setSaveBanner(`Saved ${records.length} report card(s) for ${selectedClass} (${selectedTerm}).`);
    window.setTimeout(() => setSaveBanner(''), 3000);
  };

  const reportStudent = useMemo(
    () => students.find((s) => s.id === reportStudentId) ?? null,
    [students, reportStudentId]
  );
  const reportRecord = useMemo(
    () =>
      reportStudent
        ? exams.find(
            (e) =>
              e.studentId === reportStudent.id &&
              e.term === selectedTerm &&
              e.className === reportStudent.className
          ) ?? buildRecord(reportStudent.id)
        : null,
    [reportStudent, exams, selectedTerm, draftMarks, draftMeta]
  );
  const reportRanked = reportStudent ? rankMap.get(reportStudent.id) ?? null : null;
  const isBw = settings.printerMode === 'bw';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Exams, Ranks &amp; Report Cards
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {isSplit
              ? 'Nursery – Class 2 marking: Oral (20) + Written (80) = 100.'
              : 'Class 3 – Class 8 marking: Direct Out of 100.'}{' '}
            Auto tie-safe competition ranking &amp; configurable CBSE grades.
          </p>
        </div>
        {activeTab === 'entry' && classStudents.length > 0 && (
          <button
            type="button"
            onClick={handleSaveAll}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-sm font-semibold shadow-xs transition cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save All {selectedClass} Marks</span>
          </button>
        )}
      </div>

      {/* Controls Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('entry')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              activeTab === 'entry'
                ? 'bg-[#7F1D1D] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Bulk Marks Entry
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('toppers')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              activeTab === 'toppers'
                ? 'bg-[#7F1D1D] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            Class Rank &amp; Toppers ({toppersList.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rollslips')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              activeTab === 'rollslips'
                ? 'bg-[#7F1D1D] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            Roll No. Slips
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <label htmlFor="exam-class" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Class:
            </label>
            <select
              id="exam-class"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
            >
              {settings.classes.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <label htmlFor="exam-term" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Exam:
            </label>
            <select
              id="exam-term"
              value={selectedTerm}
              onChange={(e) => setSelectedTerm(e.target.value as ExamTerm)}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
            >
              {EXAM_TERMS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          {!isSplit && activeTab === 'entry' && (
            <div className="flex items-center gap-1.5">
              <label htmlFor="exam-max" className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Max:
              </label>
              <input
                id="exam-max"
                type="number"
                min="10"
                max="200"
                value={defaultMaxMarks}
                onChange={(e) => setDefaultMaxMarks(Math.max(10, Number(e.target.value) || 100))}
                className="w-16 px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
              />
            </div>
          )}
        </div>
      </div>

      {saveBanner && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveBanner}</span>
        </div>
      )}

      {/* TAB 1: Fast Bulk Marks Entry */}
      {activeTab === 'entry' && (
        <div className="space-y-4">
          {classStudents.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-10 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No active students enrolled in {selectedClass}.
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Enroll students first in the Students section to enter exam marks.
              </p>
            </div>
          ) : (
            classStudents.map((student) => {
              const rows = draftMarks[student.id] ?? [];
              const meta = draftMeta[student.id] ?? {
                totalAttendance: '',
                conduct: 'Good',
                promotedTo: nextClassSuggestion,
                remarks: '',
              };
              const ranked = rankMap.get(student.id);
              const liveTotal = rows.reduce((sum, m) => sum + (m.isAbsent ? 0 : m.obtained), 0);
              const liveMax = rows.reduce((sum, m) => sum + m.maxMarks, 0);
              const livePct = liveMax > 0 ? Number(((liveTotal / liveMax) * 100).toFixed(2)) : 0;
              const liveGrade = calculateCbseGrade(livePct, settings.gradeScale);

              return (
                <div
                  key={student.id}
                  className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden"
                >
                  <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white">{student.name}</span>
                      <span className="ml-2 text-xs font-mono text-slate-500">
                        Roll #{student.rollNo} · {student.admissionNo} · S/O {student.fatherName}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {liveTotal}/{liveMax} ({livePct}%) · Grade {liveGrade.grade}
                        {ranked ? ` · Rank ${formatOrdinalRank(ranked.rank)}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          handleSaveSingle(student.id);
                        }}
                        className="px-2.5 py-1 rounded bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleSaveSingle(student.id);
                          setReportStudentId(student.id);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Report Card
                      </button>
                    </div>
                  </div>

                  <div className="p-4 overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 text-left">
                          <th className="py-1.5 pr-3 font-semibold">Subject</th>
                          <th className="py-1.5 px-2 font-semibold text-center">Absent (AB)</th>
                          {isSplit ? (
                            <>
                              <th className="py-1.5 px-2 font-semibold">Oral (20)</th>
                              <th className="py-1.5 px-2 font-semibold">Written (80)</th>
                              <th className="py-1.5 px-2 font-semibold">Total (100)</th>
                            </>
                          ) : (
                            <>
                              <th className="py-1.5 px-2 font-semibold">Obtained</th>
                              <th className="py-1.5 px-2 font-semibold">Max Marks</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {rows.map((row) => (
                          <tr key={row.subject}>
                            <td className="py-1.5 pr-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {row.subject}
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(row.isAbsent)}
                                onChange={(e) =>
                                  updateMark(student.id, row.subject, { isAbsent: e.target.checked })
                                }
                                aria-label={`Mark ${student.name} absent in ${row.subject}`}
                                className="rounded border-slate-300 text-[#7F1D1D] focus:ring-[#7F1D1D]"
                              />
                            </td>
                            {isSplit ? (
                              <>
                                <td className="py-1.5 px-2">
                                  <input
                                    type="number"
                                    min="0"
                                    max={row.oralMax ?? 20}
                                    disabled={row.isAbsent}
                                    value={row.isAbsent ? '' : row.oralObtained ?? 0}
                                    onChange={(e) =>
                                      updateMark(student.id, row.subject, {
                                        oralObtained: Number(e.target.value),
                                      })
                                    }
                                    className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono disabled:opacity-40"
                                  />
                                </td>
                                <td className="py-1.5 px-2">
                                  <input
                                    type="number"
                                    min="0"
                                    max={row.writtenMax ?? 80}
                                    disabled={row.isAbsent}
                                    value={row.isAbsent ? '' : row.writtenObtained ?? 0}
                                    onChange={(e) =>
                                      updateMark(student.id, row.subject, {
                                        writtenObtained: Number(e.target.value),
                                      })
                                    }
                                    className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono disabled:opacity-40"
                                  />
                                </td>
                                <td className="py-1.5 px-2 font-mono font-bold text-slate-900 dark:text-white">
                                  {row.isAbsent ? 'AB' : `${row.obtained}/${row.maxMarks}`}
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="py-1.5 px-2">
                                  <input
                                    type="number"
                                    min="0"
                                    max={row.maxMarks}
                                    disabled={row.isAbsent}
                                    value={row.isAbsent ? '' : row.obtained}
                                    onChange={(e) =>
                                      updateMark(student.id, row.subject, {
                                        obtained: Number(e.target.value),
                                      })
                                    }
                                    className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono disabled:opacity-40"
                                  />
                                </td>
                                <td className="py-1.5 px-2">
                                  <input
                                    type="number"
                                    min="10"
                                    max="200"
                                    value={row.maxMarks}
                                    onChange={(e) =>
                                      updateMark(student.id, row.subject, {
                                        maxMarks: Number(e.target.value),
                                      })
                                    }
                                    className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                                  />
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Manual Register Summary Fields */}
                    <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                          Total Attendance (Manual)
                        </label>
                        <input
                          type="text"
                          value={meta.totalAttendance}
                          onChange={(e) => updateMeta(student.id, { totalAttendance: e.target.value })}
                          placeholder="e.g. 182 / 200"
                          className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                          Conduct / Discipline
                        </label>
                        <select
                          value={meta.conduct}
                          onChange={(e) => updateMeta(student.id, { conduct: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        >
                          <option value="Excellent">Excellent</option>
                          <option value="Very Good">Very Good</option>
                          <option value="Good">Good</option>
                          <option value="Satisfactory">Satisfactory</option>
                          <option value="Needs Attention">Needs Attention</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                          Promoted To Class
                        </label>
                        <input
                          type="text"
                          value={meta.promotedTo}
                          onChange={(e) => updateMeta(student.id, { promotedTo: e.target.value })}
                          placeholder={nextClassSuggestion}
                          className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                          Teacher&apos;s Remark
                        </label>
                        <input
                          type="text"
                          value={meta.remarks}
                          onChange={(e) => updateMeta(student.id, { remarks: e.target.value })}
                          placeholder="Consistent progress..."
                          className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: Class Toppers & Rank Board */}
      {activeTab === 'toppers' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {selectedClass} — {selectedTerm} Rank List
              </h3>
              <p className="text-xs text-slate-500">
                Uses standard competition ranking (1st, 2nd, 2nd, 4th) weighted by total percentage.
                {settings.excludeAbsentFromRank
                  ? ' Students with absent subjects are excluded from ranking.'
                  : ' Absent subjects score 0 in rank calculation.'}
              </p>
            </div>
          </div>
          {toppersList.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No saved marks yet for {selectedClass} ({selectedTerm}). Save marks in Bulk Marks Entry first.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Rank</th>
                    <th className="px-4 py-3 font-semibold">Roll / Name</th>
                    <th className="px-4 py-3 font-semibold text-right">Marks</th>
                    <th className="px-4 py-3 font-semibold text-right">%</th>
                    <th className="px-4 py-3 font-semibold">Grade</th>
                    <th className="px-4 py-3 font-semibold">Result</th>
                    <th className="px-4 py-3 font-semibold text-right">Report Card</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {toppersList.map(({ student, ranked }) => {
                    if (!ranked) return null;
                    return (
                      <tr key={student.id}>
                        <td className="px-4 py-3 font-mono font-bold text-[#7F1D1D] dark:text-rose-400">
                          {formatOrdinalRank(ranked.rank)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-white">{student.name}</div>
                          <div className="text-xs font-mono text-slate-500">
                            Roll #{student.rollNo} · {student.admissionNo}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {ranked.summary.totalObtained}/{ranked.summary.totalMax}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                          {ranked.summary.percentage}%
                        </td>
                        <td className="px-4 py-3 font-bold">{ranked.summary.grade}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-semibold ${
                              ranked.summary.passed
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-700 dark:text-rose-400'
                            }`}
                          >
                            {ranked.summary.hasAbsentSubject
                              ? `Absent (${ranked.summary.absentCount})`
                              : ranked.summary.passed
                              ? 'Passed'
                              : 'Needs Improvement'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setReportStudentId(student.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            View / Print
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Batch Printable Exam Roll No. Slips */}
      {activeTab === 'rollslips' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-lg border border-slate-200 dark:border-slate-800 no-print">
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Printable Exam Roll Number Slips for <strong>{selectedClass}</strong> ({selectedTerm}) —{' '}
              {classStudents.length} student(s)
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#7F1D1D] text-white text-sm font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print All Slips
            </button>
          </div>

          <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 print-sheet ${isBw ? 'print-sheet-bw' : ''}`}>
            {classStudents.map((stu) => (
              <div
                key={stu.id}
                className="bg-white text-slate-900 border-2 border-dashed border-slate-400 rounded-md p-4 break-inside-avoid"
              >
                <PrintHeader settings={settings} documentTitle={`${selectedTerm} Admit / Roll No. Slip`} compact />
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div><strong>Roll No.:</strong> <span className="font-mono text-sm font-bold">{stu.rollNo}</span></div>
                  <div><strong>Adm. No.:</strong> <span className="font-mono">{stu.admissionNo}</span></div>
                  <div className="col-span-2"><strong>Student Name:</strong> {stu.name}</div>
                  <div><strong>Father&apos;s Name:</strong> {stu.fatherName}</div>
                  <div><strong>Class:</strong> {stu.className}</div>
                  <div className="col-span-2"><strong>Session:</strong> {settings.academicSession}</div>
                </div>
                <div className="mt-6 flex justify-between text-[10px] font-semibold">
                  <span className="border-t border-slate-400 pt-1 px-2">Parent / Student</span>
                  <span className="border-t border-slate-400 pt-1 px-2">Principal ({settings.principalName})</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unified Official Report Card Modal */}
      {reportStudent && reportRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Official Student Report Card"
        >
          <div className="bg-white rounded-lg border border-slate-300 w-full max-w-3xl max-h-[94vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-100 border-b border-slate-200 sticky top-0 no-print">
              <span className="text-sm font-bold text-slate-800">
                Report Card Preview — {reportStudent.name} ({selectedTerm})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Report Card
                </button>
                <button
                  type="button"
                  onClick={() => setReportStudentId(null)}
                  aria-label="Close report card"
                  className="p-1 rounded hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4 text-slate-700" />
                </button>
              </div>
            </div>

            <div className={`p-6 bg-white text-slate-900 print-sheet ${isBw ? 'print-sheet-bw' : ''}`}>
              <div className={`border-2 p-4 ${isBw ? 'border-slate-900' : 'border-[#7F1D1D]'}`}>
                <PrintHeader
                  settings={settings}
                  documentTitle={`Progress Report Card — ${selectedTerm} (${settings.academicSession})`}
                />

                {/* Student Meta */}
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs border border-slate-300 p-3 bg-slate-50/70">
                  <div><strong>Student Name:</strong> {reportStudent.name}</div>
                  <div><strong>Class:</strong> {reportStudent.className}</div>
                  <div><strong>Roll No.:</strong> <span className="font-mono font-bold">{reportStudent.rollNo}</span></div>
                  <div><strong>Father&apos;s Name:</strong> {reportStudent.fatherName}</div>
                  <div><strong>Mother&apos;s Name:</strong> {reportStudent.motherName}</div>
                  <div><strong>Adm. No.:</strong> <span className="font-mono">{reportStudent.admissionNo}</span></div>
                  <div><strong>Date of Birth:</strong> <span className="font-mono">{reportStudent.dob}</span></div>
                  <div><strong>SR No.:</strong> <span className="font-mono">{reportStudent.srNo || '—'}</span></div>
                  <div><strong>Total Attendance:</strong> <span className="font-mono">{reportRecord.totalAttendance || '—'}</span></div>
                </div>

                {/* Marks Table */}
                <table className="w-full mt-4 text-xs border-collapse border border-slate-400">
                  <thead>
                    <tr className={isBw ? 'bg-slate-100' : 'bg-[#7F1D1D] text-white'}>
                      <th className="border border-slate-400 px-2.5 py-2 text-left">Subject</th>
                      {isSplit ? (
                        <>
                          <th className="border border-slate-400 px-2 py-2 text-center">Oral (20)</th>
                          <th className="border border-slate-400 px-2 py-2 text-center">Written (80)</th>
                        </>
                      ) : null}
                      <th className="border border-slate-400 px-2 py-2 text-center">Max Marks</th>
                      <th className="border border-slate-400 px-2 py-2 text-center">Obtained</th>
                      <th className="border border-slate-400 px-2 py-2 text-center">Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportRecord.marks.map((m) => {
                      const pct = m.maxMarks > 0 ? (m.obtained / m.maxMarks) * 100 : 0;
                      const grd = m.isAbsent ? 'AB' : calculateCbseGrade(pct, settings.gradeScale).grade;
                      return (
                        <tr key={m.subject}>
                          <td className="border border-slate-400 px-2.5 py-1.5 font-medium">{m.subject}</td>
                          {isSplit ? (
                            <>
                              <td className="border border-slate-400 px-2 py-1.5 text-center font-mono">
                                {m.isAbsent ? 'AB' : m.oralObtained ?? 0}
                              </td>
                              <td className="border border-slate-400 px-2 py-1.5 text-center font-mono">
                                {m.isAbsent ? 'AB' : m.writtenObtained ?? 0}
                              </td>
                            </>
                          ) : null}
                          <td className="border border-slate-400 px-2 py-1.5 text-center font-mono">{m.maxMarks}</td>
                          <td className="border border-slate-400 px-2 py-1.5 text-center font-mono font-semibold">
                            {m.isAbsent ? 'AB' : m.obtained}
                          </td>
                          <td className="border border-slate-400 px-2 py-1.5 text-center font-bold">{grd}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {/* Summary Grid */}
                {(() => {
                  const totalObt = reportRecord.marks.reduce(
                    (s, m) => s + (m.isAbsent ? 0 : m.obtained),
                    0
                  );
                  const totalMax = reportRecord.marks.reduce((s, m) => s + m.maxMarks, 0);
                  const pct = totalMax > 0 ? Number(((totalObt / totalMax) * 100).toFixed(2)) : 0;
                  const grd = calculateCbseGrade(pct, settings.gradeScale);
                  return (
                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-center">
                      <div className="border border-slate-400 p-2">
                        <div className="text-[10px] uppercase text-slate-600">Grand Total</div>
                        <div className="font-mono font-bold text-sm">{totalObt} / {totalMax}</div>
                      </div>
                      <div className="border border-slate-400 p-2">
                        <div className="text-[10px] uppercase text-slate-600">Percentage</div>
                        <div className="font-mono font-bold text-sm">{pct}%</div>
                      </div>
                      <div className="border border-slate-400 p-2">
                        <div className="text-[10px] uppercase text-slate-600">Overall Grade</div>
                        <div className="font-bold text-sm">{grd.grade}</div>
                      </div>
                      <div className="border border-slate-400 p-2">
                        <div className="text-[10px] uppercase text-slate-600">Class Rank</div>
                        <div className="font-mono font-bold text-sm">
                          {reportRanked ? formatOrdinalRank(reportRanked.rank) : 'Save First'}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="mt-3 grid grid-cols-2 gap-3 text-xs border border-slate-300 p-2.5">
                  <div><strong>Conduct / Discipline:</strong> {reportRecord.conduct || 'Good'}</div>
                  <div><strong>Promoted To:</strong> {reportRecord.promotedTo || nextClassSuggestion}</div>
                  <div className="col-span-2">
                    <strong>Remarks:</strong> {reportRecord.remarks || 'Good effort. Keep progressing steadily.'}
                  </div>
                </div>

                {/* Grade Scale Legend */}
                <div className="mt-3 text-[10px] text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                  <strong>Grade Scale:</strong>
                  {settings.gradeScale.map((g) => (
                    <span key={g.grade} className="font-mono">
                      {g.grade}: {g.minPercentage}%+
                    </span>
                  ))}
                </div>

                {/* Signatures — strictly NO Director */}
                <div className="mt-10 grid grid-cols-3 gap-6 text-center text-xs font-semibold">
                  <div className="border-t border-slate-400 pt-1">Class Teacher</div>
                  <div className="border-t border-slate-400 pt-1">
                    Manager<br />
                    <span className="text-[10px] font-normal">{settings.managerName}</span>
                  </div>
                  <div className="border-t border-slate-400 pt-1">
                    Principal<br />
                    <span className="text-[10px] font-normal">{settings.principalName}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
