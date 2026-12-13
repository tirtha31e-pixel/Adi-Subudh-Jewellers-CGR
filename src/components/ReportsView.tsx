import React, { useState, useMemo } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  Scale, 
  Coins, 
  ShieldCheck, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Download, 
  Upload, 
  RotateCcw,
  Calendar,
  Layers
} from 'lucide-react';
import { BoxLoan, DaySheetEntry, Language } from '../types';
import { formatBDT, toBengaliNumber } from '../utils/numberConverter';
import { formatWeightString } from '../utils/goldMath';
import { storageService } from '../services/storage';
import { MAX_JSON_FILE_BYTES } from '../utils/security';

interface ReportsViewProps {
  loans: BoxLoan[];
  daySheetEntries: DaySheetEntry[];
  lang: Language;
  onDataReset: () => void;
  onDatabaseRestored?: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  loans,
  daySheetEntries,
  lang,
  onDataReset,
  onDatabaseRestored,
}) => {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [backupStatus, setBackupStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Active Loans Analytics
  const activeLoans = useMemo(() => loans.filter(l => l.status === 'active'), [loans]);
  const closedLoans = useMemo(() => loans.filter(l => l.status === 'closed'), [loans]);

  const totalActivePrincipal = useMemo(() => {
    return activeLoans.reduce((sum, l) => sum + l.principalAmount, 0);
  }, [activeLoans]);

  const totalProfitCollectedAllTime = useMemo(() => {
    return loans.reduce((sum, l) => sum + (l.totalProfitPaid || 0), 0);
  }, [loans]);

  const totalActiveWeightGrams = useMemo(() => {
    return activeLoans.reduce((sum, l) => sum + (l.collateral.weight.grams || 0), 0);
  }, [activeLoans]);

  const activeWeightBhori = (totalActiveWeightGrams / 11.664).toFixed(1);

  // Revenue streams from DaySheet
  const streamTotals = useMemo(() => {
    const profit = daySheetEntries.filter(e => e.type === 'revenue_profit').reduce((s, e) => s + e.amount, 0);
    const sales = daySheetEntries.filter(e => e.type === 'revenue_sales').reduce((s, e) => s + e.amount, 0);
    const making = daySheetEntries.filter(e => e.type === 'revenue_making_charge').reduce((s, e) => s + e.amount, 0);
    const principalReturn = daySheetEntries.filter(e => e.type === 'revenue_principal_return').reduce((s, e) => s + e.amount, 0);

    const loanDisbursed = daySheetEntries.filter(e => e.type === 'expense_loan_disbursement').reduce((s, e) => s + e.amount, 0);
    const shopExp = daySheetEntries.filter(e => e.type === 'expense_shop').reduce((s, e) => s + e.amount, 0);
    const salary = daySheetEntries.filter(e => e.type === 'expense_salary').reduce((s, e) => s + e.amount, 0);

    return {
      profit,
      sales,
      making,
      principalReturn,
      loanDisbursed,
      shopExp,
      salary,
      totalRev: profit + sales + making + principalReturn,
      totalExp: loanDisbursed + shopExp + salary,
    };
  }, [daySheetEntries]);

  // Karat breakdown of active collateral
  const karatDistribution = useMemo(() => {
    const counts: Record<string, number> = { '22K': 0, '21K': 0, '18K': 0, 'Traditional': 0 };
    activeLoans.forEach(l => {
      counts[l.collateral.karat] = (counts[l.collateral.karat] || 0) + 1;
    });
    return counts;
  }, [activeLoans]);

  const handleExportJSON = () => {
    const jsonStr = storageService.exportDatabaseJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `adi_subudh_jewellers_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupStatus(null);
    if (file.size <= 0 || file.size > MAX_JSON_FILE_BYTES) {
      setBackupStatus({
        type: 'error',
        message: lang === 'bn'
          ? 'ব্যাকআপ ফাইল সাইজ সর্বোচ্চ ১৫ মেগাবাইট (15 MB) হতে হবে।'
          : 'Backup file size must be 15 MB or less.',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content !== 'string') return;
      const success = storageService.importDatabaseJSON(content);
      if (success) {
        onDatabaseRestored?.();
        setBackupStatus({
          type: 'success',
          message: lang === 'bn'
            ? 'ডাটাবেস যাচাই করে সফলভাবে রিস্টোর সম্পন্ন হয়েছে!'
            : 'Database verified and restored successfully!',
        });
      } else {
        setBackupStatus({
          type: 'error',
          message: lang === 'bn'
            ? 'রিস্টোর ব্যর্থ হয়েছে। ফাইল ফরম্যাট ও ডেটা গঠন যাচাই করুন।'
            : 'Failed to restore JSON. Please check file format.',
        });
      }
    };
    reader.onerror = () => {
      setBackupStatus({
        type: 'error',
        message: lang === 'bn' ? 'ব্যাকআপ ফাইল পড়তে সমস্যা হয়েছে।' : 'Failed to read backup file.',
      });
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 bg-[#11171E] border border-[#223140] rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-800/80 flex items-center justify-center text-emerald-400">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              {lang === 'bn' ? 'ব্যবসায়িক পারফরম্যান্স ও ফাইন্যান্সিয়াল অ্যানালিটিক্স' : 'Business Financial & Vault Analytics'}
            </h2>
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'লকার বক্স বিনিয়োগ, মুনাফা আদায় ও ক্যাশ মুভমেন্ট সারসংক্ষেপ' : 'Collateral investments, revenue breakdown & vault metrics'}
            </p>
          </div>
        </div>

        {/* Period Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-[#16212D] border border-[#273747] rounded-lg">
          <button
            onClick={() => setPeriod('daily')}
            className={`text-xs px-3 py-1 rounded font-medium transition-colors ${
              period === 'daily' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {lang === 'bn' ? 'দৈনিক' : 'Daily'}
          </button>
          <button
            onClick={() => setPeriod('weekly')}
            className={`text-xs px-3 py-1 rounded font-medium transition-colors ${
              period === 'weekly' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {lang === 'bn' ? 'সাপ্তাহিক' : 'Weekly'}
          </button>
          <button
            onClick={() => setPeriod('monthly')}
            className={`text-xs px-3 py-1 rounded font-medium transition-colors ${
              period === 'monthly' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {lang === 'bn' ? 'মাসিক' : 'Monthly'}
          </button>
          <button
            onClick={() => setPeriod('yearly')}
            className={`text-xs px-3 py-1 rounded font-medium transition-colors ${
              period === 'yearly' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {lang === 'bn' ? 'বার্ষিক' : 'Yearly'}
          </button>
        </div>
      </div>

      {/* Top 4 KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Active Loan Principal */}
        <div className="p-4 bg-[#11171E] border border-[#223140] rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{lang === 'bn' ? 'চলতি মোট বক্স ঋণ বিনিয়োগ' : 'Active Deployed Capital'}</span>
            <Coins className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-mono font-bold text-white">
            {formatBDT(totalActivePrincipal, lang)}
          </div>
          <div className="text-[11px] text-slate-400 pt-1 border-t border-[#1C2733] flex justify-between">
            <span>{lang === 'bn' ? 'সক্রিয় বক্স:' : 'Active loans:'} {toBengaliNumber(activeLoans.length)} টি</span>
            <span>{lang === 'bn' ? 'খালাস:' : 'Closed:'} {toBengaliNumber(closedLoans.length)} টি</span>
          </div>
        </div>

        {/* Metric 2: Active Gold Collateral in Vault */}
        <div className="p-4 bg-[#11171E] border border-[#223140] rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{lang === 'bn' ? 'ভল্টে গচ্ছিত স্বর্ণের মোট ওজন' : 'Vault Collateral Gold'}</span>
            <Scale className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl sm:text-2xl font-mono font-bold text-amber-300">
            {toBengaliNumber(activeWeightBhori)} {lang === 'bn' ? 'ভরি' : 'Bhori'}
          </div>
          <div className="text-[11px] text-slate-400 pt-1 border-t border-[#1C2733]">
            <span>{lang === 'bn' ? 'মেট্রিক ওজন:' : 'Metric weight:'} {toBengaliNumber(totalActiveWeightGrams.toFixed(1))} গ্রাম</span>
          </div>
        </div>

        {/* Metric 3: Profit Collected */}
        <div className="p-4 bg-[#11171E] border border-[#223140] rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{lang === 'bn' ? 'সর্বমোট অর্জিত মুনাফা' : 'Total Profit Collected'}</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-mono font-bold text-emerald-400">
            {formatBDT(totalProfitCollectedAllTime, lang)}
          </div>
          <div className="text-[11px] text-slate-400 pt-1 border-t border-[#1C2733]">
            <span>{lang === 'bn' ? 'গড় মাসিক মুনাফা হার: ২.০%' : 'Avg profit rate: 2.0%'}</span>
          </div>
        </div>

        {/* Metric 4: Net Flow Ratio */}
        <div className="p-4 bg-[#11171E] border border-[#223140] rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{lang === 'bn' ? 'মোট ক্যাশ আগমণ ও আয়' : 'Total Inflow Revenue'}</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-mono font-bold text-white">
            {formatBDT(streamTotals.totalRev, lang)}
          </div>
          <div className="text-[11px] text-slate-400 pt-1 border-t border-[#1C2733]">
            <span>{lang === 'bn' ? 'মোট ব্যয়:' : 'Total Outflow:'} {formatBDT(streamTotals.totalExp, lang)}</span>
          </div>
        </div>
      </div>

      {/* 2-Column Detailed Analytics Charts & Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Revenue Streams Breakdown */}
        <div className="p-5 bg-[#11171E] border border-[#223140] rounded-2xl space-y-4">
          <div className="flex items-center justify-between border-b border-[#1E2B38] pb-2">
            <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              <span>{lang === 'bn' ? 'আয়ের খাতভিত্তিক বিভাজন (Revenue Streams)' : 'Revenue Streams Breakdown'}</span>
            </h3>
            <span className="text-xs font-mono text-slate-300 font-bold">
              {formatBDT(streamTotals.totalRev, lang)}
            </span>
          </div>

          <div className="space-y-3">
            {/* Stream 1: Gold Collateral Profit */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{lang === 'bn' ? 'স্বর্ণ আমানতের মুনাফা আদায়' : 'Collateral Profit'}</span>
                <span className="font-mono font-bold text-white">{formatBDT(streamTotals.profit, lang)}</span>
              </div>
              <div className="w-full bg-[#1A2531] h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-emerald-500 h-full rounded-full transition-all"
                  style={{ width: `${Math.min(100, (streamTotals.profit / (streamTotals.totalRev || 1)) * 100)}%` }}
                />
              </div>
            </div>

            {/* Stream 2: Jewellery Sales */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{lang === 'bn' ? 'স্বর্ণালংকার বিক্রয়' : 'Jewellery Sales'}</span>
                <span className="font-mono font-bold text-white">{formatBDT(streamTotals.sales, lang)}</span>
              </div>
              <div className="w-full bg-[#1A2531] h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-amber-500 h-full rounded-full transition-all"
                  style={{ width: `${Math.min(100, (streamTotals.sales / (streamTotals.totalRev || 1)) * 100)}%` }}
                />
              </div>
            </div>

            {/* Stream 3: Making Charges */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{lang === 'bn' ? 'মজুরি / মেকিং চার্জ' : 'Making Charges'}</span>
                <span className="font-mono font-bold text-white">{formatBDT(streamTotals.making, lang)}</span>
              </div>
              <div className="w-full bg-[#1A2531] h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-sky-500 h-full rounded-full transition-all"
                  style={{ width: `${Math.min(100, (streamTotals.making / (streamTotals.totalRev || 1)) * 100)}%` }}
                />
              </div>
            </div>

            {/* Stream 4: Principal Return on Releases */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{lang === 'bn' ? 'খালাসকৃত মূল টাকা আদায়' : 'Principal Recovered on Release'}</span>
                <span className="font-mono font-bold text-white">{formatBDT(streamTotals.principalReturn, lang)}</span>
              </div>
              <div className="w-full bg-[#1A2531] h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-purple-500 h-full rounded-full transition-all"
                  style={{ width: `${Math.min(100, (streamTotals.principalReturn / (streamTotals.totalRev || 1)) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Gold Karat Inventory & Vault Distribution */}
        <div className="p-5 bg-[#11171E] border border-[#223140] rounded-2xl space-y-4">
          <div className="flex items-center justify-between border-b border-[#1E2B38] pb-2">
            <h3 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <Scale className="w-4 h-4" />
              <span>{lang === 'bn' ? 'গচ্ছিত স্বর্ণের ক্যারেট বিভাজন' : 'Karat Distribution in Vault'}</span>
            </h3>
            <span className="text-xs font-mono text-slate-400">
              {toBengaliNumber(activeLoans.length)} {lang === 'bn' ? 'টি সক্রিয় আমানত বক্স' : 'Active'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-[#0D141C] border border-[#1E2B38] rounded-xl space-y-1">
              <span className="text-xs text-amber-300 font-bold">২২ ক্যারেট (22K)</span>
              <div className="text-xl font-mono font-bold text-white">
                {toBengaliNumber(karatDistribution['22K'] || 0)} <span className="text-xs font-normal text-slate-400">{lang === 'bn' ? 'টি বক্স' : 'boxes'}</span>
              </div>
              <span className="text-[11px] text-slate-400 block font-mono">৳১,৩৮,৫০০/ভরি</span>
            </div>

            <div className="p-3 bg-[#0D141C] border border-[#1E2B38] rounded-xl space-y-1">
              <span className="text-xs text-amber-300 font-bold">২১ ক্যারেট (21K)</span>
              <div className="text-xl font-mono font-bold text-white">
                {toBengaliNumber(karatDistribution['21K'] || 0)} <span className="text-xs font-normal text-slate-400">{lang === 'bn' ? 'টি বক্স' : 'boxes'}</span>
              </div>
              <span className="text-[11px] text-slate-400 block font-mono">৳১,৩২,২০০/ভরি</span>
            </div>

            <div className="p-3 bg-[#0D141C] border border-[#1E2B38] rounded-xl space-y-1">
              <span className="text-xs text-amber-300 font-bold">১৮ ক্যারেট (18K)</span>
              <div className="text-xl font-mono font-bold text-white">
                {toBengaliNumber(karatDistribution['18K'] || 0)} <span className="text-xs font-normal text-slate-400">{lang === 'bn' ? 'টি বক্স' : 'boxes'}</span>
              </div>
              <span className="text-[11px] text-slate-400 block font-mono">৳১,১৩,৩০০/ভরি</span>
            </div>

            <div className="p-3 bg-[#0D141C] border border-[#1E2B38] rounded-xl space-y-1">
              <span className="text-xs text-amber-300 font-bold">{lang === 'bn' ? 'সনাতন সোনা' : 'Traditional'}</span>
              <div className="text-xl font-mono font-bold text-white">
                {toBengaliNumber(karatDistribution['Traditional'] || 0)} <span className="text-xs font-normal text-slate-400">{lang === 'bn' ? 'টি বক্স' : 'boxes'}</span>
              </div>
              <span className="text-[11px] text-slate-400 block font-mono">৳৯৩,৫০০/ভরি</span>
            </div>
          </div>
        </div>
      </div>

      {/* Database Backup & Export Section */}
      <div className="p-5 bg-[#0D131A] border border-[#1E2B38] rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Download className="w-4 h-4 text-emerald-400" />
            <span>{lang === 'bn' ? 'ডাটাবেস ব্যাকআপ ও ক্লাউড মাইগ্রেশন টুল' : 'Database Backup & Migration'}</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {lang === 'bn' 
              ? 'যেকোনো সময় সমস্ত আমানত বক্স, ১২ মাসের লেজার ও ডে-শিটের JSON ব্যাকআপ ডাউনলোড বা রিস্টোর করুন।' 
              : 'Export full offline JSON database or restore to another computer / cloud server.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleExportJSON}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#16212D] hover:bg-[#202E3D] border border-[#273747] text-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>{lang === 'bn' ? 'ব্যাকআপ ডাউনলোড (JSON)' : 'Download Backup'}</span>
          </button>

          <label className="flex items-center gap-1.5 px-3.5 py-2 bg-[#16212D] hover:bg-[#202E3D] border border-[#273747] text-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer">
            <Upload className="w-4 h-4 text-sky-400" />
            <span>{lang === 'bn' ? 'ফাইল রিস্টোর' : 'Restore'}</span>
            <input
              type="file"
              accept=".json"
              onChange={handleImportJSON}
              className="hidden"
            />
          </label>

          <button
            onClick={onDataReset}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#1A1F26] hover:bg-[#261E22] border border-[#33222A] text-rose-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            title={lang === 'bn' ? 'ডেমো ডেটা রিসেট করুন' : 'Reset sample data'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'রিসেট স্যাম্পল' : 'Reset Sample'}</span>
          </button>
        </div>
      </div>

      {backupStatus && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
            backupStatus.type === 'success'
              ? 'bg-emerald-950/70 border-emerald-700 text-emerald-200'
              : 'bg-rose-950/70 border-rose-700 text-rose-200'
          }`}
        >
          <span>{backupStatus.message}</span>
          <button
            type="button"
            onClick={() => setBackupStatus(null)}
            className="px-1.5 opacity-80 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};
