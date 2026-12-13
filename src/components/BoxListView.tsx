import React, { useState, useMemo, useEffect } from 'react';
import { 
  Lock, 
  Unlock, 
  Calendar, 
  Phone, 
  Scale, 
  Printer, 
  Send,  
  Copy, 
  Check, 
  AlertCircle, 
  Eye, 
  Coins, 
  ArrowRight, 
  Filter, 
  CheckCircle2, 
  Clock, 
  Maximize2, 
  FileSpreadsheet, 
  Download, 
  Upload, 
  LayoutGrid, 
  Table as TableIcon,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Database,
  Sparkles
} from 'lucide-react';
import { BoxLoan, GoldKarat, LoanStatus, Language } from '../types';
import { formatBDT, toBengaliNumber } from '../utils/numberConverter';
import { formatWeightString } from '../utils/goldMath';
import { XLImagePayload } from './XLImageViewerModal';
import { exportLoansToExcel } from '../utils/excelExport';
import { parseCSVToBoxLoans } from '../utils/excelImport';
import { storageService } from '../services/storage';
import { DEFAULT_GOLD_IMAGE_URL, MAX_CSV_FILE_BYTES, sanitizeImageUrl } from '../utils/security';
import { FormattedDate } from './FormattedDate';

interface BoxListViewProps {
  loans: BoxLoan[];
  searchQuery: string;
  onOpenLedger: (loan: BoxLoan) => void;
  onOpenRelease: (loan: BoxLoan) => void;
  onOpenNotification: (loan: BoxLoan, type: any) => void;
  onOpenPrintMemo: (loan: BoxLoan) => void;
  onOpenXLImage: (payload: XLImagePayload) => void;
  onReloadLoans: (loans: BoxLoan[]) => void;
  lang: Language;
}

export const BoxListView: React.FC<BoxListViewProps> = ({
  loans,
  searchQuery,
  onOpenLedger,
  onOpenRelease,
  onOpenNotification,
  onOpenPrintMemo,
  onOpenXLImage,
  onReloadLoans,
  lang,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'due' | 'closed'>('all');
  const [karatFilter, setKaratFilter] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'xl_table'>('cards');

  // Pagination for high-volume transactions (1,400+ loans)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [importNotification, setImportNotification] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Filter loans
  const filteredLoans = useMemo(() => {
    return loans.filter((loan) => {
      // 1. Status Filter
      if (statusFilter === 'active' && loan.status !== 'active') return false;
      if (statusFilter === 'closed' && loan.status !== 'closed') return false;
      if (statusFilter === 'due') {
        const hasDue = loan.status === 'active' && loan.ledger.some(m => m.status === 'due');
        if (!hasDue) return false;
      }

      // 2. Karat Filter
      if (karatFilter !== 'all' && loan.collateral.karat !== karatFilter) return false;

      // 3. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = loan.customerName.toLowerCase().includes(q);
        const matchPhone = loan.customerPhone.includes(q);
        const matchTxn = loan.id.toLowerCase().includes(q);
        const matchBox = loan.collateral.vaultBoxNumber.toLowerCase().includes(q);
        const matchCustId = loan.customerId.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchTxn && !matchBox && !matchCustId) return false;
      }

      return true;
    });
  }, [loans, statusFilter, karatFilter, searchQuery]);

  // Reset to page 1 on filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, karatFilter, searchQuery, pageSize]);

  // Total pages
  const totalPages = Math.max(1, Math.ceil(filteredLoans.length / pageSize));
  const paginatedLoans = useMemo(() => {
    const startIdx = (currentPage - 1) * pageSize;
    return filteredLoans.slice(startIdx, startIdx + pageSize);
  }, [filteredLoans, currentPage, pageSize]);

  const handleCopyId = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleTriggerXLImage = (loan: BoxLoan, e: React.MouseEvent) => {
    e.stopPropagation();
    const weightStr = formatWeightString(loan.collateral.weight, lang);
    onOpenXLImage({
      imageUrl: loan.collateral.goldPhotoUrl || '',
      title: `${lang === 'bn' ? 'গচ্ছিত স্বর্ণালংকার' : 'Collateral Gold Asset'} (${loan.collateral.karat})`,
      subtitle: loan.collateral.itemDescription,
      customerName: loan.customerName,
      vaultBox: loan.collateral.vaultBoxNumber,
      weightInfo: weightStr,
      altImageUrl: loan.collateral.cashPhotoUrl,
      altTitle: lang === 'bn' ? 'টাকা / ভাউচারের ছবি' : 'Disbursement Voucher Photo',
    });
  };

  const handleExportExcel = () => {
    exportLoansToExcel(filteredLoans);
  };

  // Excel CSV Import Handler with file size bounds & inline error reporting
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // reset
    if (!file) return;

    setImportError(null);
    if (file.size <= 0 || file.size > MAX_CSV_FILE_BYTES) {
      setImportError(
        lang === 'bn'
          ? 'এক্সেল/CSV ফাইল সাইজ সর্বোচ্চ ১০ মেগাবাইট (10 MB) এর মধ্যে হতে হবে।'
          : 'CSV file size must be 10 MB or less.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;
      try {
        const parsed = parseCSVToBoxLoans(text);
        if (parsed.length > 0) {
          const saved = storageService.saveLoans(parsed);
          if (!saved) {
            setImportError(
              lang === 'bn'
                ? 'ব্রাউজারের স্টোরেজ সীমা অতিক্রম করেছে। পুরোনো ব্যাকআপ কমিয়ে আবার চেষ্টা করুন।'
                : 'Browser storage quota exceeded while saving imported loans.'
            );
            return;
          }
          onReloadLoans(parsed);
          setImportNotification(lang === 'bn' 
            ? `এক্সেল ফাইল থেকে মোট ${toBengaliNumber(parsed.length)}টি বক্স লেনদেন সফলভাবে সিস্টেমে ইমপোর্ট হয়েছে!` 
            : `Successfully imported ${parsed.length} box loan transactions from Excel!`);
          setTimeout(() => setImportNotification(null), 6000);
        } else {
          setImportError(lang === 'bn' ? 'ফাইল থেকে কোনো বৈধ রেকর্ড পাওয়া যায়নি।' : 'No valid records found in file.');
        }
      } catch (err) {
        console.error('CSV import failed', err);
        setImportError(lang === 'bn' ? 'এক্সেল ফাইল পড়তে সমস্যা হয়েছে।' : 'Error parsing Excel/CSV file.');
      }
    };
    reader.onerror = () => {
      setImportError(lang === 'bn' ? 'ফাইল পড়া যায়নি।' : 'Failed to read file.');
    };
    reader.readAsText(file);
  };

  // One-click load 1,400+ Box loans
  const handleLoad1400Demo = () => {
    setImportError(null);
    const list = storageService.load1400BoxLoans();
    onReloadLoans(list);
    setImportNotification(lang === 'bn' 
      ? `সফলভাবে মোট ${toBengaliNumber(list.length)}টি সক্রিয় আমানত বক্সের রেকর্ড সিস্টেমে লোড করা হয়েছে!` 
      : `Loaded all ${list.length} box transactions successfully!`);
    setTimeout(() => setImportNotification(null), 6000);
  };

  return (
    <div className="space-y-4">
      {/* Import Notification Banner */}
      {importNotification && (
        <div className="p-3 bg-emerald-950/80 border border-emerald-600 rounded-xl flex items-center justify-between text-xs text-emerald-200 animate-in fade-in duration-200 shadow-lg">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-semibold">{importNotification}</span>
          </div>
          <button
            onClick={() => setImportNotification(null)}
            className="text-emerald-400 hover:text-white text-xs px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Import Error Banner */}
      {importError && (
        <div className="p-3 bg-rose-950/80 border border-rose-700 rounded-xl flex items-center justify-between text-xs text-rose-200 animate-in fade-in duration-200 shadow-lg">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="font-semibold">{importError}</span>
          </div>
          <button
            onClick={() => setImportError(null)}
            className="text-rose-300 hover:text-white text-xs px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filters, View Switcher & Excel Action Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 p-3 bg-[#11171E] border border-[#202E3C] rounded-xl text-xs">
        {/* Status Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-slate-200 text-slate-900 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#1A2531]'
            }`}
          >
            {lang === 'bn' ? 'সকল আমানত বক্স' : 'All Box Loans'} ({toBengaliNumber(loans.length)})
          </button>
          <button
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
              statusFilter === 'active'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#1A2531]'
            }`}
          >
            {lang === 'bn' ? 'সক্রিয় বক্স' : 'Active'} ({toBengaliNumber(loans.filter(l => l.status === 'active').length)})
          </button>
          <button
            onClick={() => setStatusFilter('due')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
              statusFilter === 'due'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#1A2531]'
            }`}
          >
            {lang === 'bn' ? 'বকেয়া আছে' : 'Has Dues'} ({toBengaliNumber(loans.filter(l => l.status === 'active' && l.ledger.some(m => m.status === 'due')).length)})
          </button>
          <button
            onClick={() => setStatusFilter('closed')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
              statusFilter === 'closed'
                ? 'bg-slate-700 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#1A2531]'
            }`}
          >
            {lang === 'bn' ? 'খালাসকৃত বক্স' : 'Closed'} ({toBengaliNumber(loans.filter(l => l.status === 'closed').length)})
          </button>
        </div>

        {/* Karat Filter, View Mode Toggle & Excel Import/Export Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Karat Filter Dropdown */}
          <select
            value={karatFilter}
            onChange={(e) => setKaratFilter(e.target.value)}
            className="bg-[#16212D] border border-[#273747] text-slate-200 rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="all">{lang === 'bn' ? 'সকল ক্যারেট' : 'All Karats'}</option>
            <option value="22K">২২ ক্যারেট (22K)</option>
            <option value="21K">২১ ক্যারেট (21K)</option>
            <option value="18K">১৮ ক্যারেট (18K)</option>
            <option value="Traditional">সনাতন</option>
          </select>

          {/* View Mode Toggle (Card vs XL Table) */}
          <div className="flex items-center bg-[#16212D] border border-[#273747] p-0.5 rounded-lg">
            <button
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded transition-colors cursor-pointer ${
                viewMode === 'cards' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
              title={lang === 'bn' ? 'কার্ড ভিউ' : 'Card View'}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('xl_table')}
              className={`p-1.5 rounded transition-colors cursor-pointer ${
                viewMode === 'xl_table' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
              title={lang === 'bn' ? 'এক্সেল (XL) স্প্রেডশীট টেবিল ভিউ' : 'Excel Table View'}
            >
              <TableIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Upload Excel Sheet Button */}
          <label
            className="flex items-center gap-1.5 px-3 py-1 bg-[#1A2532] hover:bg-[#253648] border border-[#2E4256] text-sky-300 font-bold rounded-lg transition-colors cursor-pointer"
            title={lang === 'bn' ? 'আপনার ১৪০০+ ট্রানজেকশনের এক্সেল ফাইল (.csv) আপলোড করুন' : 'Upload your 1400+ transaction Excel file (.csv)'}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'এক্সেল আপলোড' : 'Upload XL'}</span>
            <input
              type="file"
              accept=".csv,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          {/* Quick 1400+ Box Load Demo Button (if current count is small) */}
          {loans.length < 500 && (
            <button
              onClick={handleLoad1400Demo}
              className="flex items-center gap-1 px-2.5 py-1 bg-amber-950/70 hover:bg-amber-900 border border-amber-700/80 text-amber-300 font-bold rounded-lg transition-colors cursor-pointer text-xs"
              title={lang === 'bn' ? '১,৪২০টি টেস্ট বক্স ট্রানজেকশন লোড করুন' : 'Load 1,420 Box transactions'}
            >
              <Database className="w-3.5 h-3.5 text-amber-400" />
              <span>{lang === 'bn' ? '১,৪০০+ বক্স লোড' : 'Load 1,400'}</span>
            </button>
          )}

          {/* Export to Excel (XL) Button */}
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-1 bg-teal-950/30 hover:bg-amber-400/15 border border-amber-400/70 hover:border-amber-300 text-teal-300 font-bold rounded-lg transition-colors cursor-pointer"
            title={lang === 'bn' ? 'সম্পূর্ণ ডেটা এক্সেল (XL / CSV) ফাইল হিসেবে ডাউনলোড করুন' : 'Export to Excel (XL)'}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'এক্সেল (XL) এক্সপোর্ট' : 'Export XL'}</span>
          </button>
        </div>
      </div>

      {/* Top Pagination Counter & Page Size Selector */}
      <div className="flex items-center justify-between px-2 text-xs text-slate-400">
        <div>
          <span>
            {lang === 'bn' 
              ? `দেখাচ্ছে ${toBengaliNumber(Math.min(filteredLoans.length, (currentPage - 1) * pageSize + 1))} - ${toBengaliNumber(Math.min(filteredLoans.length, currentPage * pageSize))} (মোট ${toBengaliNumber(filteredLoans.length)}টি আমানত বক্স)`
              : `Showing ${Math.min(filteredLoans.length, (currentPage - 1) * pageSize + 1)} to ${Math.min(filteredLoans.length, currentPage * pageSize)} of ${filteredLoans.length} Box Loans`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span>{lang === 'bn' ? 'প্রতি পেজে:' : 'Per page:'}</span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(parseInt(e.target.value, 10))}
            className="bg-[#141C25] border border-[#243446] text-slate-200 rounded px-2 py-0.5 text-xs focus:outline-none"
          >
            <option value={25}>২৫</option>
            <option value={50}>৫০</option>
            <option value={100}>১০০</option>
            <option value={200}>২০০</option>
          </select>
        </div>
      </div>

      {/* View Mode 1: Cards Grid */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {paginatedLoans.length === 0 ? (
            <div className="col-span-full py-16 text-center bg-[#11171E] border border-[#202E3C] rounded-2xl p-8 space-y-2">
              <Scale className="w-10 h-10 text-slate-600 mx-auto mb-2" />
              <p className="text-slate-400 text-sm font-semibold">
                {lang === 'bn' ? 'কোনো আমানত বক্স বা গচ্ছিত স্বর্ণের রেকর্ড পাওয়া যায়নি' : 'No matching collateral box loans found'}
              </p>
              <p className="text-slate-500 text-xs">
                {lang === 'bn' ? 'ফিল্টার পরিবর্তন করুন অথবা নতুন আমানত বক্স এন্ট্রি করুন।' : 'Try adjusting your search criteria or add new box loan.'}
              </p>
            </div>
          ) : (
            paginatedLoans.map((loan) => {
              const isClosed = loan.status === 'closed';
              const paidMonthsCount = loan.ledger.filter(m => m.status === 'paid').length;
              const dueMonthsCount = loan.ledger.filter(m => m.status === 'due').length;
              const weightStr = formatWeightString(loan.collateral.weight, lang);

              return (
                <div
                  key={loan.id}
                  className="bg-[#06090D] border border-[#19232E] hover:border-[#273647] rounded-2xl p-5 transition-all shadow-lg space-y-4 flex flex-col justify-between"
                >
                  {/* Card Header: Customer & Box ID */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      {/* Collateral Thumbnail with Clickable XL Image Trigger */}
                      <button
                        type="button"
                        onClick={(e) => handleTriggerXLImage(loan, e)}
                        className="w-14 h-14 rounded-xl overflow-hidden border border-[#253545] bg-[#0A0F14] shrink-0 relative group cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        title={lang === 'bn' ? 'ছবি বড় আকারে দেখুন (XL Image Preview)' : 'Click to view XL Image'}
                      >
                        {loan.collateral.goldPhotoUrl ? (
                          <img
                            src={sanitizeImageUrl(loan.collateral.goldPhotoUrl, DEFAULT_GOLD_IMAGE_URL)}
                            alt="Gold"
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-200"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-600">
                            <Scale className="w-6 h-6" />
                          </div>
                        )}
                        {/* XL Overlay Badge on Hover */}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity text-[10px] font-bold text-white">
                          <Maximize2 className="w-4 h-4 text-emerald-400 mb-0.5" />
                          <span>XL</span>
                        </div>
                      </button>

                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-white leading-tight">
                            {loan.customerName}
                          </h3>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                              isClosed
                                ? 'bg-slate-800 text-slate-300 border border-slate-700'
                                : dueMonthsCount > 0
                                ? 'bg-amber-950 text-amber-400 border border-amber-800'
                                : 'bg-teal-950/30 text-teal-300 border border-amber-400/70'
                            }`}
                          >
                            {isClosed ? (lang === 'bn' ? 'খালাসকৃত' : 'Closed') : dueMonthsCount > 0 ? (lang === 'bn' ? `${toBengaliNumber(dueMonthsCount)} মাস বকেয়া` : `${dueMonthsCount}m Due`) : (lang === 'bn' ? 'সক্রিয়' : 'Active')}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                          <Phone className="w-3 h-3 text-slate-500" />
                          <span className="font-mono text-slate-300">{loan.customerPhone}</span>
                          <span>·</span>
                          <span className="truncate max-w-[150px]">{loan.customerAddress}</span>
                        </div>

                        {/* Console style ID box with copy button */}
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="flex items-center gap-1 text-[11px] font-mono text-teal-300 bg-teal-950/25 px-2 py-0.5 rounded border border-amber-400/60 hover:border-amber-300 transition-colors">
                            <span>{loan.id}</span>
                            <button
                              onClick={(e) => handleCopyId(loan.id, e)}
                              className="p-0.5 text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
                              title="Copy ID"
                            >
                              {copiedId === loan.id ? (
                                <Check className="w-3 h-3 text-teal-300" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>

                          <span className="text-[11px] font-mono font-bold text-amber-300 bg-teal-950/25 border border-teal-400/60 px-2 py-0.5 rounded">
                            {loan.collateral.vaultBoxNumber}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Principal Display */}
                    <div className="text-right">
                      <span className="text-[11px] text-slate-400 block">
                        {lang === 'bn' ? 'বিনিয়োগকৃত মূল টাকা' : 'Principal'}
                      </span>
                      <span className="text-lg font-mono font-bold text-white">
                        {formatBDT(loan.principalAmount, lang)}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-400 block">
                        +{formatBDT(loan.monthlyProfitAmount, lang)}/{lang === 'bn' ? 'মাস' : 'mo'}
                      </span>
                    </div>
                  </div>

                  {/* Collateral Spec Details Box */}
                  <div className="p-3 bg-[#0C1218] border border-[#1A2633] rounded-xl text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">{lang === 'bn' ? 'গচ্ছিত স্বর্ণের মান ও ওজন:' : 'Gold & Weight:'}</span>
                      <span className="font-semibold text-slate-200">
                        <span className="text-amber-400 font-bold">{loan.collateral.karat}</span> ({weightStr})
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-3 text-slate-400">
                      <span className="shrink-0">{lang === 'bn' ? 'অলংকারের বিবরণ:' : 'Description:'}</span>
                      <span className="text-metallic-pink font-medium text-right leading-snug">
                        {loan.collateral.itemDescription} ({toBengaliNumber(loan.collateral.piecesCount)} পিস)
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-400 pt-1 border-t border-[#16222E]">
                      <span>{lang === 'bn' ? 'বিনিয়োগ তারিখ:' : 'Start Date:'}</span>
                      <FormattedDate
                        dateString={loan.startDate}
                        lang={lang}
                        className="font-mono"
                      />
                    </div>
                  </div>

                  {/* 12-Month Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">
                        {lang === 'bn' ? '১২ মাসের মুনাফা আদায় অগ্রগতি:' : '12-Month Schedule Progress:'}
                      </span>
                      <span className="font-mono text-slate-300">
                        {toBengaliNumber(paidMonthsCount)} / ১২ {lang === 'bn' ? 'মাস' : 'mos'}
                        <span className="text-emerald-400 ml-1.5 font-bold">
                          ({formatBDT(loan.totalProfitPaid, lang)})
                        </span>
                      </span>
                    </div>

                    {/* 12 Segment Visual Schedule Strip */}
                    <div className="grid grid-cols-12 gap-1 h-1">
                      {loan.ledger.map((m) => (
                        <div
                          key={m.monthIndex}
                          className={`rounded-xs transition-all ${
                            m.status === 'paid'
                              ? 'bg-emerald-500'
                              : m.status === 'due'
                              ? 'bg-amber-500 animate-pulse'
                              : 'bg-[#1E2B38]'
                          }`}
                          title={`${m.monthLabel}: ${m.status.toUpperCase()}`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Action Buttons Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1C2836]">
                    <div className="flex items-center gap-1.5">
                      {/* View/Edit 12-Month Ledger */}
                      <button
                        onClick={() => onOpenLedger(loan)}
                        className="flex items-center gap-1 px-3 py-1.5 bg-[#17212C] hover:bg-[#202E3C] border border-[#27384A] text-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[#389BFF]" />
                        <span className={lang === 'bn' ? 'text-[#389BFF]' : ''}>
                          {lang === 'bn' ? 'লেজার শিডিউল' : '12M Ledger'}
                        </span>
                      </button>

                      {/* XL Image Button */}
                      <button
                        type="button"
                        onClick={(e) => handleTriggerXLImage(loan, e)}
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-teal-950/25 hover:bg-amber-400/10 border border-amber-400/60 hover:border-amber-300 text-teal-300 hover:text-teal-200 rounded-lg transition-colors cursor-pointer text-xs"
                        title={lang === 'bn' ? 'বড় আকারের ছবি দেখুন (XL Image)' : 'View XL Image'}
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">XL {lang === 'bn' ? 'ছবি' : 'View'}</span>
                      </button>

                      {/* Notification Dispatch */}
                      <button
                        onClick={() => onOpenNotification(loan, 'due_reminder')}
                        className="p-1.5 bg-[#111922] hover:bg-[#172230] border border-[#27384A] hover:border-[#389BFF]/60 text-[#389BFF] hover:text-[#60B0FF] rounded-lg transition-colors cursor-pointer"
                        title={lang === 'bn' ? 'WhatsApp / SMS রসিদ বা তাগাদা পাঠান' : 'Send receipt / reminder via WhatsApp or SMS'}
                      >
                        <Send className="w-3.5 h-3.5 text-[#389BFF]" />
                      </button>

                      {/* Print Memo */}
                      <button
                        onClick={() => onOpenPrintMemo(loan)}
                        className="p-1.5 bg-[#111922] hover:bg-[#1E1B2E] border border-[#27384A] hover:border-[#C4B5FD]/60 text-[#C4B5FD] hover:text-[#DDD6FE] rounded-lg transition-colors cursor-pointer"
                        title={lang === 'bn' ? 'মেমো / রসিদ প্রিন্ট' : 'Print Memo'}
                      >
                        <Printer className="w-3.5 h-3.5 text-[#C4B5FD]" />
                      </button>
                    </div>

                    {/* Release Settlement Action */}
                    {!isClosed ? (
                      <button
                        onClick={() => onOpenRelease(loan)}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-teal-950/30 backdrop-blur-xs border border-[#C0C8D4]/80 hover:bg-[#C0C8D4]/10 hover:border-[#E2E8F0] active:bg-[#C0C8D4]/20 text-[#389BFF] hover:text-[#60B0FF] text-xs font-bold rounded-lg shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CBD5E1] transition-all cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Unlock className="w-3.5 h-3.5 text-[#389BFF]" />
                        <span>Release Box</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500 font-mono flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{lang === 'bn' ? 'খালাস সম্পন্ন' : 'Released'}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* View Mode 2: XL Spreadsheet Table View */}
      {viewMode === 'xl_table' && (
        <div className="border border-[#202E3C] rounded-2xl overflow-hidden bg-[#10161D]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0A0F14] border-b border-[#1E2B38] text-slate-400 uppercase tracking-wider text-[11px] font-semibold whitespace-nowrap">
                  <th className="py-3 px-3">XL {lang === 'bn' ? 'ছবি' : 'Photo'}</th>
                  <th className="py-3 px-3">{lang === 'bn' ? 'বক্স আইডি ও নম্বর' : 'Txn & Box'}</th>
                  <th className="py-3 px-3">{lang === 'bn' ? 'গ্রাহকের নাম ও মোবাইল' : 'Customer & Phone'}</th>
                  <th className="py-3 px-3">{lang === 'bn' ? 'ক্যারেট ও ওজন' : 'Karat & Weight'}</th>
                  <th className="py-3 px-3 text-right">{lang === 'bn' ? 'মূল টাকা (Principal)' : 'Principal'}</th>
                  <th className="py-3 px-3 text-right">{lang === 'bn' ? 'মাসিক মুনাফা' : 'Monthly Profit'}</th>
                  <th className="py-3 px-3 text-center">{lang === 'bn' ? 'আদায় (Paid)' : 'Progress'}</th>
                  <th className="py-3 px-3">{lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th className="py-3 px-3 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#16212D]">
                {paginatedLoans.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-500">
                      {lang === 'bn' ? 'কোনো রেকর্ড পাওয়া যায়নি।' : 'No records found.'}
                    </td>
                  </tr>
                ) : (
                  paginatedLoans.map((loan) => {
                    const isClosed = loan.status === 'closed';
                    const paidMonthsCount = loan.ledger.filter(m => m.status === 'paid').length;
                    const dueMonthsCount = loan.ledger.filter(m => m.status === 'due').length;
                    const weightStr = formatWeightString(loan.collateral.weight, lang);

                    return (
                      <tr key={loan.id} className="hover:bg-[#141C25] transition-colors whitespace-nowrap">
                        {/* XL Photo Clickable */}
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={(e) => handleTriggerXLImage(loan, e)}
                            className="w-10 h-10 rounded-lg overflow-hidden border border-[#263749] bg-[#0A0F14] relative group cursor-pointer block"
                            title={lang === 'bn' ? 'ছবি বড় আকারে দেখুন (XL)' : 'View XL Photo'}
                          >
                            <img
                              src={sanitizeImageUrl(loan.collateral.goldPhotoUrl, DEFAULT_GOLD_IMAGE_URL)}
                              alt="Asset"
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                            />
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[10px] text-white font-bold">
                              XL
                            </div>
                          </button>
                        </td>

                        <td className="py-2.5 px-3">
                          <span className="font-mono font-bold text-emerald-400 block">{loan.id}</span>
                          <span className="font-mono text-amber-400 text-[11px] block">{loan.collateral.vaultBoxNumber}</span>
                        </td>

                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-white block">{loan.customerName}</span>
                          <span className="font-mono text-slate-400 text-[11px] block">{loan.customerPhone}</span>
                        </td>

                        <td className="py-2.5 px-3">
                          <span className="font-bold text-amber-300 block">{loan.collateral.karat}</span>
                          <span className="text-slate-300 font-mono text-[11px] block">{weightStr}</span>
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono font-bold text-white">
                          {formatBDT(loan.principalAmount, lang)}
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono text-emerald-400">
                          {formatBDT(loan.monthlyProfitAmount, lang)}
                        </td>

                        <td className="py-2.5 px-3 text-center font-mono">
                          <span className="text-emerald-400 font-bold">{toBengaliNumber(paidMonthsCount)}/১২</span>
                        </td>

                        <td className="py-2.5 px-3">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                              isClosed
                                ? 'bg-slate-800 text-slate-300'
                                : dueMonthsCount > 0
                                ? 'bg-amber-950 text-amber-400 border border-amber-800'
                                : 'bg-teal-950/30 text-teal-300 border border-amber-400/70'
                            }`}
                          >
                            {isClosed ? (lang === 'bn' ? 'খালাসকৃত' : 'Closed') : dueMonthsCount > 0 ? (lang === 'bn' ? 'বকেয়া' : 'Due') : (lang === 'bn' ? 'সক্রিয়' : 'Active')}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => onOpenLedger(loan)}
                              className="px-2 py-1 bg-[#17212C] hover:bg-[#202E3C] border border-[#27384A] text-slate-200 rounded text-xs cursor-pointer"
                              title="Ledger"
                            >
                              <Calendar className="w-3.5 h-3.5 text-[#389BFF]" />
                            </button>
                            {!isClosed && (
                              <button
                                onClick={() => onOpenRelease(loan)}
                                className="px-2.5 py-1 bg-teal-950/30 border border-[#C0C8D4]/80 hover:bg-[#C0C8D4]/10 hover:border-[#E2E8F0] text-[#389BFF] hover:text-[#60B0FF] rounded font-bold text-xs transition-all cursor-pointer whitespace-nowrap"
                              >
                                Release Box
                              </button>
                            )}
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
      )}

      {/* Bottom Pagination Control Bar */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 bg-[#11171E] border border-[#202E3C] rounded-xl text-xs">
          <div className="text-slate-400">
            {lang === 'bn' 
              ? `পেজ ${toBengaliNumber(currentPage)} / ${toBengaliNumber(totalPages)}`
              : `Page ${currentPage} of ${totalPages}`}
          </div>

          <div className="flex items-center gap-1.5">
            {/* First Page */}
            <button
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
              className="p-1.5 rounded bg-[#16212D] border border-[#273747] text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:text-white"
              title="First Page"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>

            {/* Prev Page */}
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded bg-[#16212D] border border-[#273747] text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:text-white"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Current Page Indicator */}
            <span className="px-3 py-1 bg-emerald-600 text-white font-bold rounded font-mono">
              {lang === 'bn' ? toBengaliNumber(currentPage) : currentPage}
            </span>

            {/* Next Page */}
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded bg-[#16212D] border border-[#273747] text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:text-white"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Last Page */}
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded bg-[#16212D] border border-[#273747] text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:text-white"
              title="Last Page"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
