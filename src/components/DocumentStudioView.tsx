import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  FilePlus2,
  FileText,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Printer,
  Save,
  Table2,
  Trash2,
  Underline,
} from 'lucide-react';
import { DocPageSize, SchoolSettings, StudioDocument } from '../types/school';
import { sanitizeDocumentHtml } from '../utils/cryptoBackup';
import { getTodayIso } from '../utils/schoolLogic';
import { PrintHeader } from './PrintHeader';

interface DocumentStudioViewProps {
  settings: SchoolSettings;
  studioDocs: StudioDocument[];
  onSaveStudioDoc: (doc: StudioDocument) => void;
  onDeleteStudioDoc: (docId: string) => void;
}

const QUICK_TEMPLATES: Array<{
  title: string;
  category: StudioDocument['category'];
  pageSize: DocPageSize;
  html: (settings: SchoolSettings) => string;
}> = [
  {
    title: 'Blank Letterhead',
    category: 'Letterhead',
    pageSize: 'A4',
    html: () =>
      `<p style="text-align: right;"><strong>Date:</strong> ${getTodayIso()}</p><p><strong>Subject:</strong> </p><p>Start typing your official school document here...</p>`,
  },
  {
    title: 'Holiday Notice',
    category: 'Notice',
    pageSize: 'A5',
    html: (s) =>
      `<h2 style="text-align: center;">OFFICIAL HOLIDAY NOTICE</h2><p><strong>Date:</strong> ${getTodayIso()}</p><p>All students, parents, and staff members of <strong>${s.schoolName}</strong> are hereby informed that the school will remain closed on <strong>[Enter Date]</strong> on account of <strong>[Enter Occasion]</strong>.</p><p>Regular classes will resume on <strong>[Reopening Date]</strong> at normal school timings.</p>`,
  },
  {
    title: 'Fee Reminder Letter',
    category: 'Circular',
    pageSize: 'A5',
    html: () =>
      `<h2 style="text-align: center;">FRIENDLY FEE REMINDER</h2><p><strong>Date:</strong> ${getTodayIso()}</p><p>Respected Parent,</p><p>This is a gentle reminder that Monthly School Fee for your ward <strong>[Student Name]</strong>, Class <strong>[Class]</strong>, is due at the school office.</p><p>Kindly clear the balance at the earliest and ignore this message if already paid.</p>`,
  },
  {
    title: 'Simple Table Circular',
    category: 'Circular',
    pageSize: 'A4',
    html: () =>
      `<h2 style="text-align: center;">EXAMINATION SCHEDULE</h2><table><thead><tr><th>Date</th><th>Day</th><th>Class</th><th>Subject</th></tr></thead><tbody><tr><td>—</td><td>—</td><td>All</td><td>Hindi</td></tr><tr><td>—</td><td>—</td><td>All</td><td>English</td></tr><tr><td>—</td><td>—</td><td>All</td><td>Maths</td></tr></tbody></table>`,
  },
];

export const DocumentStudioView: React.FC<DocumentStudioViewProps> = ({
  settings,
  studioDocs,
  onSaveStudioDoc,
  onDeleteStudioDoc,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedDocId, setSelectedDocId] = useState<string>(studioDocs[0]?.id ?? 'new');
  const [title, setTitle] = useState(studioDocs[0]?.title ?? 'Official School Letterhead');
  const [category, setCategory] = useState<StudioDocument['category']>(
    studioDocs[0]?.category ?? 'Letterhead'
  );
  const [pageSize, setPageSize] = useState<DocPageSize>(studioDocs[0]?.pageSize ?? 'A4');
  const [includeHeader, setIncludeHeader] = useState(true);
  const [includeSignatures, setIncludeSignatures] = useState(true);
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    const active = studioDocs.find((d) => d.id === selectedDocId);
    if (active && editorRef.current) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(active.htmlContent);
      setTitle(active.title);
      setCategory(active.category);
      setPageSize(active.pageSize);
    }
  }, [selectedDocId]);

  // Initial content hydration
  useEffect(() => {
    if (editorRef.current && !editorRef.current.innerHTML) {
      const initial = studioDocs[0]?.htmlContent ?? QUICK_TEMPLATES[0].html(settings);
      editorRef.current.innerHTML = sanitizeDocumentHtml(initial);
    }
  }, []);

  const execFormat = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
  };

  const insertTable = () => {
    const html = `<table><thead><tr><th>Column 1</th><th>Column 2</th><th>Column 3</th></tr></thead><tbody><tr><td>Data 1</td><td>Data 2</td><td>Data 3</td></tr><tr><td>Data 4</td><td>Data 5</td><td>Data 6</td></tr></tbody></table><p><br/></p>`;
    editorRef.current?.focus();
    document.execCommand('insertHTML', false, html);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      if (src.startsWith('data:image/')) {
        editorRef.current?.focus();
        document.execCommand(
          'insertHTML',
          false,
          `<img src="${src}" alt="Embedded document image" style="max-width: 180px; height: auto; margin: 8px 0;" />`
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleLoadTemplate = (tpl: (typeof QUICK_TEMPLATES)[number]) => {
    setSelectedDocId('new');
    setTitle(tpl.title);
    setCategory(tpl.category);
    setPageSize(tpl.pageSize);
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(tpl.html(settings));
    }
  };

  const handleSave = () => {
    const rawHtml = editorRef.current?.innerHTML ?? '';
    const safeHtml = sanitizeDocumentHtml(rawHtml);
    const id = selectedDocId === 'new' ? `doc-${Date.now()}` : selectedDocId;
    const saved: StudioDocument = {
      id,
      title: title.trim() || 'Untitled School Document',
      category,
      pageSize,
      htmlContent: safeHtml,
      updatedAt: getTodayIso(),
    };
    onSaveStudioDoc(saved);
    setSelectedDocId(id);
    if (editorRef.current) {
      editorRef.current.innerHTML = safeHtml;
    }
    setSaveMessage('Document saved safely to your office library.');
    window.setTimeout(() => setSaveMessage(''), 2500);
  };

  const handleNewBlank = () => {
    setSelectedDocId('new');
    setTitle('New School Document');
    setCategory('Custom');
    setPageSize('A4');
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeDocumentHtml(
        `<p style="text-align: right;"><strong>Date:</strong> ${getTodayIso()}</p><p>Start typing here...</p>`
      );
    }
  };

  const pageWidthClass =
    pageSize === 'A4'
      ? 'max-w-[794px]'
      : pageSize === 'A5'
      ? 'max-w-[560px]'
      : 'max-w-[680px]';
  const isBw = settings.printerMode === 'bw';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Document Studio
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Write, format, save, and print official letterheads, notices, circulars &amp; tables directly in the app.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleNewBlank}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            New Blank
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Save Document
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print ({pageSize})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[270px_1fr] gap-5">
        {/* Saved Library Sidebar */}
        <aside className="space-y-4 no-print">
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">
              Saved Library ({studioDocs.length})
            </h3>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {studioDocs.length === 0 ? (
                <p className="text-xs text-slate-500">No saved documents yet.</p>
              ) : (
                studioDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border text-xs transition ${
                      selectedDocId === doc.id
                        ? 'border-[#7F1D1D] bg-[#7F1D1D]/5 text-[#7F1D1D] dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDocId(doc.id)}
                      className="flex-1 text-left truncate cursor-pointer"
                    >
                      <div className="font-semibold truncate">{doc.title}</div>
                      <div className="text-[10px] text-slate-500">
                        {doc.category} · {doc.pageSize} · {doc.updatedAt}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteStudioDoc(doc.id);
                        if (selectedDocId === doc.id) handleNewBlank();
                      }}
                      aria-label={`Delete ${doc.title}`}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">
              Ready HNM Templates
            </h3>
            <div className="space-y-1.5">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.title}
                  type="button"
                  onClick={() => handleLoadTemplate(tpl)}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md border border-slate-200 dark:border-slate-800 hover:border-[#7F1D1D]/50 hover:bg-slate-50 dark:hover:bg-slate-800 text-left text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#7F1D1D] shrink-0" />
                  <span className="truncate font-medium">{tpl.title}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Editor Workspace */}
        <div className="space-y-3">
          {/* Document Meta + Toolbar */}
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-3 no-print">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Document title..."
                aria-label="Document title"
                className="md:col-span-2 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as StudioDocument['category'])}
                aria-label="Document category"
                className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
              >
                <option value="Letterhead">Letterhead</option>
                <option value="Notice">Notice</option>
                <option value="Certificate">Certificate</option>
                <option value="Application">Application</option>
                <option value="Circular">Circular</option>
                <option value="Custom">Custom</option>
              </select>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value as DocPageSize)}
                aria-label="Page size"
                className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="A4">A4 Full Page</option>
                <option value="A5">A5 Notice</option>
                <option value="Half-A4">Half-A4 Slip</option>
              </select>
            </div>

            {/* Formatting Toolbar */}
            <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-slate-200 dark:border-slate-800">
              {[
                { label: 'Bold', icon: Bold, action: () => execFormat('bold') },
                { label: 'Italic', icon: Italic, action: () => execFormat('italic') },
                { label: 'Underline', icon: Underline, action: () => execFormat('underline') },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={btn.action}
                  title={btn.label}
                  aria-label={btn.label}
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <btn.icon className="w-4 h-4" />
                </button>
              ))}
              <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
              <button
                type="button"
                onClick={() => execFormat('formatBlock', 'h1')}
                className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                H1
              </button>
              <button
                type="button"
                onClick={() => execFormat('formatBlock', 'h2')}
                className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                H2
              </button>
              <button
                type="button"
                onClick={() => execFormat('formatBlock', 'p')}
                className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
              >
                Normal
              </button>
              <select
                defaultValue="3"
                onChange={(e) => execFormat('fontSize', e.target.value)}
                aria-label="Font size"
                className="ml-1 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="2">Small</option>
                <option value="3">Regular</option>
                <option value="4">Large</option>
                <option value="5">XL</option>
              </select>
              <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
              <button type="button" onClick={() => execFormat('justifyLeft')} aria-label="Align left" className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <AlignLeft className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('justifyCenter')} aria-label="Align center" className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <AlignCenter className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('justifyRight')} aria-label="Align right" className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <AlignRight className="w-4 h-4" />
              </button>
              <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
              <button type="button" onClick={() => execFormat('insertUnorderedList')} aria-label="Bullet list" className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <List className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('insertOrderedList')} aria-label="Numbered list" className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <ListOrdered className="w-4 h-4" />
              </button>
              <button type="button" onClick={insertTable} title="Insert Table" aria-label="Insert table" className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <Table2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Insert Image or QR Code"
                aria-label="Insert image"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer ml-1">
                <input
                  type="checkbox"
                  checked={includeHeader}
                  onChange={(e) => setIncludeHeader(e.target.checked)}
                />
                Letterhead
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer ml-2">
                <input
                  type="checkbox"
                  checked={includeSignatures}
                  onChange={(e) => setIncludeSignatures(e.target.checked)}
                />
                Signatures
              </label>
            </div>
            {saveMessage && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{saveMessage}</p>
            )}
          </div>

          {/* Printable Paper Canvas */}
          <div className="bg-slate-200/70 dark:bg-slate-950 p-4 sm:p-6 rounded-lg overflow-x-auto">
            <div
              className={`mx-auto bg-white text-slate-900 shadow-md border border-slate-300 p-6 sm:p-10 min-h-[600px] flex flex-col justify-between print-sheet ${pageWidthClass} ${
                isBw ? 'print-sheet-bw' : ''
              }`}
            >
              <div>
                {includeHeader && <PrintHeader settings={settings} documentTitle={category === 'Letterhead' ? '' : category} />}
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  aria-label="Document editor content"
                  className="studio-prose mt-6 min-h-[380px] outline-none text-sm leading-relaxed"
                />
              </div>

              {includeSignatures && (
                <div className="mt-12 grid grid-cols-2 gap-12 text-center text-xs font-semibold text-slate-800">
                  <div className="border-t border-slate-400 pt-1">
                    Manager<br />
                    <span className="text-[10px] font-normal">{settings.managerName}</span>
                  </div>
                  <div className="border-t border-slate-400 pt-1">
                    Principal<br />
                    <span className="text-[10px] font-normal">{settings.principalName}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
