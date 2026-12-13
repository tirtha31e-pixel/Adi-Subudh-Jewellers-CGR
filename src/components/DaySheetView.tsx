import React, { useState, useMemo } from 'react';
import { 
  Calendar, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Wallet, 
  Plus, 
  Printer, 
  History, 
  DollarSign, 
  Scale, 
  Coins, 
  CheckCircle2, 
  Lock, 
  RefreshCw,
  TrendingUp,
  FileSpreadsheet
} from 'lucide-react';
import { DaySheetEntry, PaymentMethod, Language } from '../types';
import { formatBDT, toBengaliNumber } from '../utils/numberConverter';
import { storageService } from '../services/storage';
import { exportDaySheetToExcel } from '../utils/excelExport';
import { MAX_PRINCIPAL_BDT, safeFiniteNumber, sanitizeDateString, sanitizeText } from '../utils/security';
import { FormattedDate } from './FormattedDate';

interface DaySheetViewProps {
  entries: DaySheetEntry[];
  onAddEntry: (entry: DaySheetEntry) => void;
  lang: Language;
}

export const DaySheetView: React.FC<DaySheetViewProps> = ({
  entries,
  onAddEntry,
  lang,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [useRollingOpening, setUseRollingOpening] = useState<boolean>(true);
  const [isAddingEntry, setIsAddingEntry] = useState<boolean>(false);
  const [isFinalized, setIsFinalized] = useState<boolean>(false);

  // New Entry Form State
  const [entryType, setEntryType] = useState<DaySheetEntry['type']>('revenue_sales');
  const [category, setCategory] = useState<string>('স্বর্ণালংকার বিক্রয়');
  const [amount, setAmount] = useState<number>(0);
  const [description, setDescription] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');

  // Filter entries for selected date
  const dayEntries = useMemo(() => {
    return entries.filter(e => e.date === selectedDate);
  }, [entries, selectedDate]);

  // Opening Cash
  const openingCash = useMemo(() => {
    return storageService.getOpeningCash(selectedDate);
  }, [selectedDate]);

  // Totals
  const totalRevenue = useMemo(() => {
    return dayEntries
      .filter(e => e.type.startsWith('revenue'))
      .reduce((sum, e) => sum + e.amount, 0);
  }, [dayEntries]);

  const totalExpenditure = useMemo(() => {
    return dayEntries
      .filter(e => e.type.startsWith('expense'))
      .reduce((sum, e) => sum + e.amount, 0);
  }, [dayEntries]);

  const netCashInHand = openingCash + totalRevenue - totalExpenditure;

  // Breakdown of streams
  const revenueBreakdown = useMemo(() => {
    const profit = dayEntries.filter(e => e.type === 'revenue_profit').reduce((s, e) => s + e.amount, 0);
    const principalReturn = dayEntries.filter(e => e.type === 'revenue_principal_return').reduce((s, e) => s + e.amount, 0);
    const sales = dayEntries.filter(e => e.type === 'revenue_sales').reduce((s, e) => s + e.amount, 0);
    const making = dayEntries.filter(e => e.type === 'revenue_making_charge').reduce((s, e) => s + e.amount, 0);
    return { profit, principalReturn, sales, making };
  }, [dayEntries]);

  const expenseBreakdown = useMemo(() => {
    const loanDisbursed = dayEntries.filter(e => e.type === 'expense_loan_disbursement').reduce((s, e) => s + e.amount, 0);
    const shopExp = dayEntries.filter(e => e.type === 'expense_shop').reduce((s, e) => s + e.amount, 0);
    const salary = dayEntries.filter(e => e.type === 'expense_salary').reduce((s, e) => s + e.amount, 0);
    const goldPurchase = dayEntries.filter(e => e.type === 'expense_gold_purchase').reduce((s, e) => s + e.amount, 0);
    return { loanDisbursed, shopExp, salary, goldPurchase };
  }, [dayEntries]);

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const safeAmount = safeFiniteNumber(amount, 0, 0, MAX_PRINCIPAL_BDT);
    const cleanDesc = sanitizeText(description, 400);
    if (safeAmount <= 0 || !cleanDesc) return;

    const newEntry: DaySheetEntry = {
      id: `DSE-${Date.now()}`,
      date: sanitizeDateString(selectedDate, new Date().toISOString().split('T')[0]),
      type: entryType,
      category: sanitizeText(category, 120),
      amount: safeAmount,
      description: cleanDesc,
      paymentMethod,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    onAddEntry(newEntry);
    setAmount(0);
    setDescription('');
    setIsAddingEntry(false);
  };

  const handleQuickDate = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handlePrintDaySheet = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Top Controller Bar: "Go to Past" & Date Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 bg-[#11171E] border border-[#223140] rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-800/80 flex items-center justify-center text-emerald-400 shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">
                {lang === 'bn' ? 'ডেইলি লগ ও ডে-শিট খতিয়ান' : 'Daily Cashbook & Day-Sheet'}
              </h2>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                isFinalized 
                  ? 'bg-slate-800 text-slate-300 border border-slate-700' 
                  : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
              }`}>
                {isFinalized ? (lang === 'bn' ? 'ক্লোজড ডে-শিট' : 'Finalized') : (lang === 'bn' ? 'সক্রিয় ওপেন ডে-শিট' : 'Open')}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {lang === 'bn' 
                ? 'দৈনিক আয়, ব্যয়, আমানত বক্স ঋণ প্রদান ও ক্যাশ মুভমেন্ট হিসাব' 
                : 'Revenue, expenses, box loan disbursements & net cash movement'}
            </p>
          </div>
        </div>

        {/* Date Selector & "Go to Past" Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-[#16212D] border border-[#273747] p-1 rounded-lg">
            <button
              onClick={() => handleQuickDate(0)}
              className={`text-xs px-2.5 py-1 rounded font-medium transition-colors ${
                selectedDate === new Date().toISOString().split('T')[0]
                  ? 'bg-emerald-600 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {lang === 'bn' ? 'আজ' : 'Today'}
            </button>
            <button
              onClick={() => handleQuickDate(1)}
              className="text-xs px-2.5 py-1 rounded text-slate-400 hover:text-slate-200 font-medium transition-colors"
            >
              {lang === 'bn' ? 'গতকাল' : 'Yesterday'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-[#16212D] border border-[#273747] px-2.5 py-1.5 rounded-lg text-xs">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent border-none text-[#389BFF] font-semibold focus:outline-none font-mono text-xs cursor-pointer"
            />
          </div>

          <button
            onClick={handlePrintDaySheet}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#16212D] hover:bg-[#202E3D] border border-[#273747] text-slate-300 hover:text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#C4B5FD]" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
          </button>

          <button
            onClick={() => exportDaySheetToExcel(dayEntries, selectedDate)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700/80 text-emerald-300 text-xs font-bold rounded-lg transition-colors cursor-pointer"
            title={lang === 'bn' ? 'ডে-শিট এক্সেল (XL / CSV) ফরম্যাটে ডাউনলোড করুন' : 'Export Day-Sheet to Excel (XL)'}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'এক্সেল (XL)' : 'Excel (XL)'}</span>
          </button>

          <button
            onClick={() => setIsAddingEntry(!isAddingEntry)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg shadow-sm shadow-emerald-950 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'bn' ? '+ আয়/ব্যয় এন্ট্রি' : '+ Entry'}</span>
          </button>
        </div>
      </div>

      {/* Financial Summary KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Opening Cash */}
        <div className="p-4 bg-[#11171E] border border-[#223140] rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{lang === 'bn' ? 'প্রারম্ভিক ক্যাশ (Opening)' : 'Opening Cash'}</span>
            <Wallet className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl sm:text-2xl font-mono font-bold text-white">
            {formatBDT(openingCash, lang)}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 pt-1 border-t border-[#1C2733]">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            <span>{lang === 'bn' ? 'রোলিং ওপেনিং ব্যালেন্স সচল' : 'Rolling balance enabled'}</span>
          </div>
        </div>

        {/* Card 2: Daily Revenue */}
        <div className="p-4 bg-[#11171E] border border-emerald-900/60 rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs text-emerald-400 font-semibold">
            <span>{lang === 'bn' ? 'মোট দৈনিক আয় (Revenue)' : 'Total Daily Revenue'}</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-mono font-bold text-emerald-300">
            +{formatBDT(totalRevenue, lang)}
          </div>
          <div className="text-[11px] text-slate-400 pt-1 border-t border-[#1C2733] flex justify-between">
            <span>{lang === 'bn' ? 'মুনাফা:' : 'Profit:'} {formatBDT(revenueBreakdown.profit, lang)}</span>
            <span>{lang === 'bn' ? 'বিক্রয়:' : 'Sales:'} {formatBDT(revenueBreakdown.sales, lang)}</span>
          </div>
        </div>

        {/* Card 3: Daily Expenditure */}
        <div className="p-4 bg-[#11171E] border border-rose-950/60 rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs text-rose-400 font-semibold">
            <span>{lang === 'bn' ? 'মোট দৈনিক ব্যয় (Expenditure)' : 'Total Daily Expense'}</span>
            <ArrowUpRight className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-xl sm:text-2xl font-mono font-bold text-rose-300">
            -{formatBDT(totalExpenditure, lang)}
          </div>
          <div className="text-[11px] text-slate-400 pt-1 border-t border-[#1C2733] flex justify-between">
            <span>{lang === 'bn' ? 'বক্স ঋণ প্রদান:' : 'Loan:'} {formatBDT(expenseBreakdown.loanDisbursed, lang)}</span>
            <span>{lang === 'bn' ? 'দোকান খরচ:' : 'Shop:'} {formatBDT(expenseBreakdown.shopExp, lang)}</span>
          </div>
        </div>

        {/* Card 4: Net Cash in Hand */}
        <div className="p-4 bg-gradient-to-br from-[#121B24] to-[#0D151D] border-2 border-emerald-600/70 rounded-2xl space-y-2 shadow-lg">
          <div className="flex items-center justify-between text-xs text-emerald-300 font-bold uppercase tracking-wider">
            <span>{lang === 'bn' ? 'ক্যাশ বাক্সে চূড়ান্ত স্থিতি' : 'Closing Cash in Drawer'}</span>
            <Coins className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-mono font-extrabold text-white">
            {formatBDT(netCashInHand, lang)}
          </div>
          <div className="text-[11px] text-emerald-400/90 pt-1 border-t border-[#203140]">
            <span>{lang === 'bn' ? '(প্রারম্ভিক + আয় - ব্যয়)' : '(Opening + Rev - Exp)'}</span>
          </div>
        </div>
      </div>

      {/* New Entry Inline Drawer/Form */}
      {isAddingEntry && (
        <form onSubmit={handleSaveEntry} className="p-5 bg-[#0C1218] border-2 border-emerald-500/70 rounded-2xl space-y-4 animate-in fade-in duration-150 shadow-xl">
          <div className="flex items-center justify-between border-b border-[#1E2B38] pb-2">
            <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
              <Plus className="w-4 h-4" />
              <span>{lang === 'bn' ? 'নতুন ডে-শিট ক্যাশ ট্রানজেকশন এন্ট্রি' : 'Add Cashbook Transaction'}</span>
            </h3>
            <button
              type="button"
              onClick={() => setIsAddingEntry(false)}
              className="text-slate-400 hover:text-white text-xs"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">
                {lang === 'bn' ? 'ট্রানজেকশন ধরন' : 'Transaction Type'}
              </label>
              <select
                value={entryType}
                onChange={(e) => {
                  const t = e.target.value as DaySheetEntry['type'];
                  setEntryType(t);
                  if (t === 'revenue_sales') setCategory('স্বর্ণালংকার বিক্রয়');
                  else if (t === 'revenue_making_charge') setCategory('মজুরি / মেকিং চার্জ');
                  else if (t === 'revenue_profit') setCategory('স্বর্ণ আমানতের মুনাফা আদায়');
                  else if (t === 'expense_shop') setCategory('দোকান পরিচালনা খরচ');
                  else if (t === 'expense_salary') setCategory('কর্মচারী বেতন / খোরাকি');
                  else if (t === 'expense_gold_purchase') setCategory('স্বর্ণ / কাঁচামাল ক্রয়');
                  else if (t === 'expense_loan_disbursement') setCategory('নতুন বক্স ঋণ প্রদান');
                }}
                className="w-full bg-[#121A23] border border-[#233140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-white"
              >
                <optgroup label={lang === 'bn' ? 'আয় (Revenue)' : 'Revenue'}>
                  <option value="revenue_sales">{lang === 'bn' ? 'স্বর্ণালংকার বিক্রয়' : 'Jewellery Sales'}</option>
                  <option value="revenue_making_charge">{lang === 'bn' ? 'মজুরি / মেকিং চার্জ' : 'Making Charges'}</option>
                  <option value="revenue_profit">{lang === 'bn' ? 'আমানত মুনাফা আদায়' : 'Loan Profit'}</option>
                </optgroup>
                <optgroup label={lang === 'bn' ? 'ব্যয় (Expenditure)' : 'Expenditure'}>
                  <option value="expense_shop">{lang === 'bn' ? 'দোকান পরিচালনা খরচ' : 'Shop Expense'}</option>
                  <option value="expense_salary">{lang === 'bn' ? 'কর্মচারী বেতন / খোরাকি' : 'Staff Salary'}</option>
                  <option value="expense_gold_purchase">{lang === 'bn' ? 'স্বর্ণ / কাঁচামাল ক্রয়' : 'Gold Bullion Purchase'}</option>
                  <option value="expense_loan_disbursement">{lang === 'bn' ? 'নতুন আমানত বক্স ঋণ প্রদান' : 'Loan Disbursement'}</option>
                </optgroup>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">
                {lang === 'bn' ? 'টাকার পরিমাণ (BDT) *' : 'Amount (BDT) *'}
              </label>
              <input
                type="number"
                min={1}
                step={50}
                required
                value={amount || ''}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                placeholder="৳০"
                className="w-full bg-[#121A23] border border-[#233140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-white font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">
                {lang === 'bn' ? 'পরিশোধ মাধ্যম' : 'Method'}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full bg-[#121A23] border border-[#233140] rounded-lg px-3 py-1.5 text-xs text-white"
              >
                <option value="cash">{lang === 'bn' ? 'নগদ ক্যাশ (Cash)' : 'Cash'}</option>
                <option value="bkash">বিকাশ (bKash)</option>
                <option value="bank">{lang === 'bn' ? 'ব্যাংক' : 'Bank'}</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">
                {lang === 'bn' ? 'বিবরণ / নোট *' : 'Description *'}
              </label>
              <input
                type="text"
                required
                placeholder={lang === 'bn' ? 'যেমন: চা-নাস্তা ও বিদ্যুৎ বিল' : 'e.g. Shop maintenance'}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-[#121A23] border border-[#233140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-slate-200"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1C2836]">
            <button
              type="button"
              onClick={() => setIsAddingEntry(false)}
              className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg shadow cursor-pointer"
            >
              {lang === 'bn' ? 'এন্ট্রি সেভ করুন' : 'Save Entry'}
            </button>
          </div>
        </form>
      )}

      {/* Day-Sheet Transaction Ledger Table */}
      <div className="border border-[#202E3C] rounded-2xl overflow-hidden bg-[#10161D]">
        <div className="px-5 py-3.5 border-b border-[#1E2B38] bg-[#0D131A] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              {lang === 'bn' ? 'তারিখের খতিয়ান লেনদেন (' : 'Daily Ledger ('}
              <FormattedDate dateString={selectedDate} lang={lang} />
              {')'}
            </span>
            <span className="text-xs font-mono text-slate-400">
              ({toBengaliNumber(dayEntries.length)} {lang === 'bn' ? 'টি লেনদেন' : 'entries'})
            </span>
          </div>

          <button
            onClick={() => setIsFinalized(!isFinalized)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-lg border transition-colors ${
              isFinalized 
                ? 'bg-slate-800 text-slate-300 border-slate-700' 
                : 'bg-[#15202B] text-slate-300 border-[#253748] hover:border-emerald-500'
            }`}
          >
            <Lock className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {isFinalized 
                ? (lang === 'bn' ? 'ডে-শিট আনলক করুন' : 'Unlock Day-Sheet') 
                : (lang === 'bn' ? 'দিনের হিসাব ক্লোজ ও সেভ করুন' : 'Finalize & Close Day')}
            </span>
          </button>
        </div>

        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#0A0F14] border-b border-[#1E2B38] text-slate-400 uppercase tracking-wider text-[11px] font-semibold">
              <th className="py-3 px-4">{lang === 'bn' ? 'সময়' : 'Time'}</th>
              <th className="py-3 px-4">{lang === 'bn' ? 'ক্যাটাগরি ও বিবরণ' : 'Category & Description'}</th>
              <th className="py-3 px-4">{lang === 'bn' ? 'রেফারেন্স আইডি / গ্রাহক' : 'Ref / Customer'}</th>
              <th className="py-3 px-4">{lang === 'bn' ? 'মাধ্যম' : 'Method'}</th>
              <th className="py-3 px-4 text-right">{lang === 'bn' ? 'আগমণ / আয় (Inflow)' : 'Inflow (+)'}</th>
              <th className="py-3 px-4 text-right">{lang === 'bn' ? 'নির্গমন / ব্যয় (Outflow)' : 'Outflow (-)'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#16212D]">
            {dayEntries.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-500 text-xs">
                  {lang === 'bn' ? 'এই তারিখে কোনো আয় বা ব্যয়ের লেনদেন নেই।' : 'No transactions recorded for this date.'}
                </td>
              </tr>
            ) : (
              dayEntries.map((e) => {
                const isRev = e.type.startsWith('revenue');
                return (
                  <tr key={e.id} className="hover:bg-[#141C25] transition-colors">
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {e.createdAt}
                    </td>

                    <td className="py-3 px-4">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-white block">{e.category}</span>
                        <span className="text-[11px] text-slate-400 block truncate max-w-sm">{e.description}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono text-slate-300">
                      {e.referenceTxnId ? (
                        <div className="space-y-0.5">
                          <span className="text-emerald-400 font-semibold block">{e.referenceTxnId}</span>
                          <span className="text-[10px] text-slate-400 block">{e.referenceCustomerName}</span>
                        </div>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-slate-300 uppercase">
                      {e.paymentMethod}
                    </td>

                    <td className="py-3 px-4 text-right font-mono font-bold">
                      {isRev ? (
                        <span className="text-emerald-400">+{formatBDT(e.amount, lang)}</span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right font-mono font-bold">
                      {!isRev ? (
                        <span className="text-rose-400">-{formatBDT(e.amount, lang)}</span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {/* Day Total Row */}
          {dayEntries.length > 0 && (
            <tfoot className="bg-[#0A0F14] border-t-2 border-[#1E2C3A] font-mono text-xs font-bold">
              <tr>
                <td colSpan={4} className="py-3 px-4 text-right text-slate-300">
                  {lang === 'bn' ? 'দিনের সর্বমোট লেনদেন:' : 'Daily Totals:'}
                </td>
                <td className="py-3 px-4 text-right text-emerald-400 text-sm">
                  +{formatBDT(totalRevenue, lang)}
                </td>
                <td className="py-3 px-4 text-right text-rose-400 text-sm">
                  -{formatBDT(totalExpenditure, lang)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};
