import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  ClipboardPaste,
  Download,
  CheckCircle2,
  AlertCircle,
  Layers,
  RefreshCw,
  Check,
  Table as TableIcon,
} from 'lucide-react';
import { BoxLoan, Language } from '../types';
import {
  BulkParseResult,
  downloadExcelImportTemplate,
  mergeImportedLoans,
  parseDelimitedTextToBulkResult,
  parseExcelFilesToBoxLoans,
} from '../utils/excelImport';
import { formatBDT, toBengaliNumber } from '../utils/numberConverter';
import { storageService } from '../services/storage';
import { FormattedDate } from './FormattedDate';

interface BulkExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingLoans: BoxLoan[];
  onImportComplete: (updatedLoans: BoxLoan[], summaryMessage: string) => void;
  lang: Language;
}

export const BulkExcelImportModal: React.FC<BulkExcelImportModalProps> = ({
  isOpen,
  onClose,
  existingLoans,
  onImportComplete,
  lang,
}) => {
  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [importStrategy, setImportStrategy] = useState<'merge' | 'replace'>('merge');
  const [pasteText, setPasteText] = useState<string>('');
  const [selectedFileNames, setSelectedFileNames] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [parseResult, setParseResult] = useState<BulkParseResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const resetPreview = () => {
    setParseResult(null);
    setErrorMsg(null);
    setSelectedFileNames([]);
  };

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setErrorMsg(null);
    setIsParsing(true);
    setSelectedFileNames(files.map((f) => f.name));

    try {
      const result = await parseExcelFilesToBoxLoans(files);
      if (result.loans.length === 0) {
        setParseResult(null);
        setErrorMsg(
          result.warnings.length > 0
            ? result.warnings.join(' ')
            : lang === 'bn'
            ? 'ফাইলগুলো থেকে কোনো বৈধ বক্স লেনদেন পাওয়া যায়নি। টেমপ্লেট ফরম্যাট দেখুন।'
            : 'No valid loan rows found in the selected file(s). Check the template format.'
        );
      } else {
        setParseResult(result);
      }
    } catch (err) {
      console.error('Bulk Excel file import error:', err);
      setErrorMsg(
        lang === 'bn'
          ? 'এক্সেল ফাইল পড়তে সমস্যা হয়েছে। অনুগ্রহ করে .xlsx অথবা .csv ফাইল ব্যবহার করুন।'
          : 'Failed to read Excel file. Please use valid .xlsx or .csv files.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleParsePastedText = () => {
    setErrorMsg(null);
    if (!pasteText.trim()) {
      setErrorMsg(
        lang === 'bn'
          ? 'প্রথমে Excel বা Google Sheets থেকে রো কপি করে এখানে পেস্ট করুন।'
          : 'Paste rows copied from Excel or Google Sheets first.'
      );
      return;
    }

    const result = parseDelimitedTextToBulkResult(pasteText);
    if (result.loans.length === 0) {
      setParseResult(null);
      setErrorMsg(
        lang === 'bn'
          ? 'পেস্ট করা ডেটা থেকে কোনো বৈধ রেকর্ড পাওয়া যায়নি।'
          : 'No valid records could be parsed from the pasted text.'
      );
      return;
    }
    setParseResult(result);
  };

  const handleConfirmImport = () => {
    if (!parseResult || parseResult.loans.length === 0) return;

    const merged = mergeImportedLoans(existingLoans, parseResult.loans, importStrategy);
    const saved = storageService.saveLoans(merged);

    if (!saved) {
      setErrorMsg(
        lang === 'bn'
          ? 'ব্রাউজারের স্টোরেজ সীমা অতিক্রম করেছে। একসাথে কম রেকর্ড ইমপোর্ট করুন অথবা পুরোনো ডেটা বদলে Replace মোড ব্যবহার করুন।'
          : 'Browser storage quota exceeded. Try Replace mode or import a smaller batch.'
      );
      return;
    }

    const count = parseResult.loans.length;
    const totalCount = merged.length;
    const msg =
      lang === 'bn'
        ? importStrategy === 'merge'
          ? `বাল্ক ইমপোর্ট সফল: ${toBengaliNumber(count)}টি রেকর্ড যোগ/আপডেট হয়েছে (মোট ${toBengaliNumber(totalCount)}টি বক্স)।`
          : `বাল্ক ইমপোর্ট সফল: মোট ${toBengaliNumber(count)}টি বক্স রেকর্ড সিস্টেমে সংরক্ষিত হয়েছে।`
        : importStrategy === 'merge'
        ? `Bulk import complete: ${count} record(s) merged (${totalCount} total boxes).`
        : `Bulk import complete: replaced with ${count} box loan record(s).`;

    resetPreview();
    setPasteText('');
    onImportComplete(merged, msg);
  };

  const totalPreviewPrincipal = useMemoTotal(parseResult?.loans || []);
  const activePreviewCount = parseResult
    ? parseResult.loans.filter((l) => l.status === 'active').length
    : 0;
  const closedPreviewCount = parseResult
    ? parseResult.loans.filter((l) => l.status === 'closed').length
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-[#0B1016] border border-[#223244] w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#1D2A38] bg-[#080C10]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-950/40 border border-teal-400/60 flex items-center justify-center text-teal-300 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                {lang === 'bn'
                  ? 'বাল্ক এক্সেল (Excel) ডেটা ইমপোর্ট সেন্টার'
                  : 'Bulk Excel Data Import Center'}
              </h2>
              <p className="text-xs text-[#389BFF]">
                {lang === 'bn'
                  ? 'একসাথে একাধিক .xlsx / .csv ফাইল আপলোড বা Excel থেকে সরাসরি কপি-পেস্ট করে হাজারো ডেটা ইমপোর্ট করুন'
                  : 'Import hundreds or thousands of rows at once from .xlsx / .csv files or paste directly from Excel'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloadExcelImportTemplate}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-950/30 hover:bg-amber-400/10 border border-amber-400/65 hover:border-amber-300 text-teal-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'স্যাম্পল টেমপ্লেট' : 'Sample Template'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-[#1A2531] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Source Selector Tabs + Merge/Replace Strategy */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-1.5 p-1 bg-[#111821] border border-[#223244] rounded-xl w-fit">
              <button
                type="button"
                onClick={() => {
                  setInputMode('file');
                  setErrorMsg(null);
                }}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  inputMode === 'file' ? 'text-teal-300 bg-[#17222E]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'ফাইল আপলোড (.xlsx / .csv)' : 'Upload Files (.xlsx / .csv)'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setInputMode('paste');
                  setErrorMsg(null);
                }}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  inputMode === 'paste' ? 'text-amber-300 bg-[#17222E]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'Excel থেকে পেস্ট করুন' : 'Paste from Excel'}</span>
              </button>
            </div>

            {/* Strategy Selector */}
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">{lang === 'bn' ? 'ইমপোর্ট ধরন:' : 'Import Mode:'}</span>
              <div className="flex items-center gap-1 p-1 bg-[#111821] border border-[#223244] rounded-lg">
                <button
                  type="button"
                  onClick={() => setImportStrategy('merge')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                    importStrategy === 'merge'
                      ? 'bg-teal-950/60 text-teal-300 border border-teal-400/60'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'যোগ ও আপডেট (Merge)' : 'Merge & Add'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setImportStrategy('replace')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                    importStrategy === 'replace'
                      ? 'bg-amber-950/50 text-amber-300 border border-amber-400/60'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'সব বদলান (Replace)' : 'Replace All'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Input Mode 1: Multi-file Drag & Drop */}
          {inputMode === 'file' && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  handleFilesSelected(e.dataTransfer.files);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
                isDragging
                  ? 'border-teal-400 bg-teal-950/30'
                  : 'border-[#27384A] hover:border-teal-400/70 bg-[#0E141C]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".xlsx,.csv,.tsv,.txt"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    handleFilesSelected(e.target.files);
                  }
                  e.target.value = '';
                }}
                className="hidden"
              />

              <Upload className="w-9 h-9 text-amber-300 mx-auto mb-3" />
              <p className="text-sm font-bold text-white">
                {isParsing
                  ? lang === 'bn'
                    ? 'এক্সেল ফাইল প্রসেস করা হচ্ছে...'
                    : 'Parsing Excel file(s)...'
                  : lang === 'bn'
                  ? 'এক্সেল (.xlsx) অথবা CSV ফাইল এখানে ড্র্যাগ করুন বা ক্লিক করে বেছে নিন'
                  : 'Drop Excel (.xlsx) or CSV/TSV files here, or click to select multiple files'}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {lang === 'bn'
                  ? 'একাধিক শিট ও একসাথে একাধিক ফাইল সমর্থিত (সর্বোচ্চ ৫,০০০ রো)'
                  : 'Supports multi-sheet .xlsx workbooks and multiple files at once (up to 5,000 rows)'}
              </p>

              {selectedFileNames.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-teal-300">
                  {selectedFileNames.map((name, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 bg-teal-950/35 border border-amber-400/60 rounded-lg font-mono"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Input Mode 2: Paste Directly from Excel */}
          {inputMode === 'paste' && (
            <div className="space-y-3 bg-[#0E141C] border border-[#223244] rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">
                  {lang === 'bn'
                    ? 'Excel বা Google Sheets থেকে সম্পূর্ণ টেবিল কপি করে নিচে পেস্ট করুন (Ctrl+V):'
                    : 'Copy rows in Excel or Google Sheets and paste below (Ctrl+V):'}
                </span>
                <button
                  type="button"
                  onClick={handleParsePastedText}
                  className="px-3.5 py-1.5 bg-teal-950/35 border border-teal-400/75 hover:bg-teal-500/20 hover:border-teal-300 text-amber-300 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'ডেটা প্রিভিউ দেখুন' : 'Parse Pasted Rows'}
                </button>
              </div>
              <textarea
                rows={7}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'উদাহরণ: Customer Name, Phone, Vault Box, Karat, Grams, Pieces, Description, Principal BDT, Start Date...'
                    : 'Paste tab-separated Excel rows or CSV text here (with or without headers)...'
                }
                className="w-full bg-[#070B0F] border border-[#233243] focus:border-teal-400 focus:outline-none rounded-xl p-3 text-xs font-mono text-slate-200 placeholder:text-slate-500"
              />
            </div>
          )}

          {/* Error / Warnings */}
          {errorMsg && (
            <div className="p-3 bg-rose-950/70 border border-rose-700 rounded-xl flex items-center gap-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {parseResult && parseResult.warnings.length > 0 && (
            <div className="p-3 bg-amber-950/50 border border-amber-700/70 rounded-xl space-y-1 text-xs text-amber-200">
              {parseResult.warnings.map((w, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Parsed Batch Summary & Preview Table */}
          {parseResult && parseResult.loans.length > 0 && (
            <div className="space-y-3">
              {/* Batch KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-[#0E141C] border border-[#1E2C3B] rounded-xl">
                  <span className="text-[11px] text-slate-400 block">
                    {lang === 'bn' ? 'প্রস্তুত রেকর্ড সংখ্যা:' : 'Ready to Import:'}
                  </span>
                  <span className="text-base font-mono font-bold text-teal-300 tabular-nums">
                    {lang === 'bn'
                      ? `${toBengaliNumber(parseResult.loans.length)} টি`
                      : `${parseResult.loans.length} rows`}
                  </span>
                </div>

                <div className="p-3 bg-[#0E141C] border border-[#1E2C3B] rounded-xl">
                  <span className="text-[11px] text-slate-400 block">
                    {lang === 'bn' ? 'সক্রিয় / খালাসকৃত:' : 'Active / Closed:'}
                  </span>
                  <span className="text-base font-mono font-bold text-white tabular-nums">
                    {lang === 'bn'
                      ? `${toBengaliNumber(activePreviewCount)} / ${toBengaliNumber(closedPreviewCount)}`
                      : `${activePreviewCount} / ${closedPreviewCount}`}
                  </span>
                </div>

                <div className="p-3 bg-[#0E141C] border border-[#1E2C3B] rounded-xl">
                  <span className="text-[11px] text-slate-400 block">
                    {lang === 'bn' ? 'মোট বিনিয়োগ (Principal):' : 'Total Principal:'}
                  </span>
                  <span className="text-base font-mono font-bold text-amber-300 tabular-nums">
                    {formatBDT(totalPreviewPrincipal, lang)}
                  </span>
                </div>

                <div className="p-3 bg-[#0E141C] border border-[#1E2C3B] rounded-xl">
                  <span className="text-[11px] text-slate-400 block">
                    {lang === 'bn' ? 'উৎস / বাদ পড়া রো:' : 'Sources / Skipped:'}
                  </span>
                  <span className="text-xs font-mono text-slate-300 block mt-1">
                    {parseResult.sheetNames.length} {lang === 'bn' ? 'শিট' : 'sheet(s)'} ·{' '}
                    {parseResult.skippedRows} {lang === 'bn' ? 'বাদ' : 'skipped'}
                  </span>
                </div>
              </div>

              {/* Preview Table */}
              <div className="border border-[#1E2C3A] rounded-xl overflow-hidden bg-[#070B0F]">
                <div className="px-4 py-2.5 bg-[#0D131A] border-b border-[#1E2C3A] flex items-center justify-between text-xs">
                  <span className="font-semibold text-white flex items-center gap-2">
                    <TableIcon className="w-3.5 h-3.5 text-teal-300" />
                    <span>
                      {lang === 'bn'
                        ? `ডেটা প্রিভিউ (প্রথম ${toBengaliNumber(Math.min(50, parseResult.loans.length))}টি সারি)`
                        : `Preview (First ${Math.min(50, parseResult.loans.length)} of ${parseResult.loans.length} records)`}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={resetPreview}
                    className="text-slate-400 hover:text-white text-xs cursor-pointer"
                  >
                    {lang === 'bn' ? 'মুছে ফেলুন' : 'Clear'}
                  </button>
                </div>

                <div className="overflow-x-auto max-h-60">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-[#0B1016] border-b border-[#1D2B38] text-slate-400 text-[11px] whitespace-nowrap">
                      <tr>
                        <th className="py-2 px-3">Txn ID</th>
                        <th className="py-2 px-3">{lang === 'bn' ? 'গ্রাহক' : 'Customer'}</th>
                        <th className="py-2 px-3">{lang === 'bn' ? 'বক্স নং' : 'Box'}</th>
                        <th className="py-2 px-3">{lang === 'bn' ? 'ক্যারেট ও গ্রাম' : 'Gold'}</th>
                        <th className="py-2 px-3 text-right">{lang === 'bn' ? 'মূল টাকা' : 'Principal'}</th>
                        <th className="py-2 px-3">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                        <th className="py-2 px-3">{lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#141E29]">
                      {parseResult.loans.slice(0, 50).map((loan, idx) => (
                        <tr key={`${loan.id}-${idx}`} className="hover:bg-[#0E151E] whitespace-nowrap">
                          <td className="py-2 px-3 font-mono text-teal-300">{loan.id}</td>
                          <td className="py-2 px-3 text-white font-medium">
                            {loan.customerName}
                            <span className="text-slate-400 font-mono text-[11px] ml-1.5">
                              ({loan.customerPhone})
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-amber-300">
                            {loan.collateral.vaultBoxNumber}
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-300">
                            {loan.collateral.karat} · {loan.collateral.weight.grams}g
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-white tabular-nums">
                            {formatBDT(loan.principalAmount, lang)}
                          </td>
                          <td className="py-2 px-3 font-mono">
                            <FormattedDate dateString={loan.startDate} lang={lang} />
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                loan.status === 'closed'
                                  ? 'bg-slate-800 text-slate-300'
                                  : 'bg-teal-950/30 text-teal-300 border border-amber-400/60'
                              }`}
                            >
                              {loan.status === 'closed'
                                ? lang === 'bn'
                                  ? 'খালাসকৃত'
                                  : 'Closed'
                                : lang === 'bn'
                                ? 'সক্রিয়'
                                : 'Active'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-[#1D2A38] bg-[#080C10]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white rounded-lg hover:bg-[#1A2531] transition-colors cursor-pointer"
          >
            {lang === 'bn' ? 'বাতিল' : 'Cancel'}
          </button>

          <button
            type="button"
            disabled={!parseResult || parseResult.loans.length === 0 || isParsing}
            onClick={handleConfirmImport}
            className="flex items-center gap-2 px-5 py-2 bg-teal-950/35 border border-teal-400/75 hover:bg-teal-500/20 hover:border-teal-300 disabled:opacity-40 disabled:cursor-not-allowed text-amber-300 hover:text-amber-200 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer"
          >
            <Check className="w-4 h-4 text-amber-300" />
            <span>
              {parseResult && parseResult.loans.length > 0
                ? lang === 'bn'
                  ? `${toBengaliNumber(parseResult.loans.length)}টি বক্স রেকর্ড সিস্টেমে ইমপোর্ট করুন`
                  : `Import ${parseResult.loans.length} Box Records Now`
                : lang === 'bn'
                ? 'প্রথমে এক্সেল ডেটা লোড করুন'
                : 'Load Excel Data First'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

function useMemoTotal(loans: BoxLoan[]): number {
  let sum = 0;
  for (const l of loans) {
    sum += l.principalAmount || 0;
  }
  return sum;
}
