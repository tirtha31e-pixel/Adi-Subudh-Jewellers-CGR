import React, { useState } from 'react';
import { 
  X, 
  Check, 
  Calendar, 
  DollarSign, 
  Send, 
  Printer, 
  Unlock, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  Shield, 
  Scale, 
  MessageSquare,
  CreditCard
} from 'lucide-react';
import { BoxLoan, MonthlyLedgerEntry, PaymentMethod, Language } from '../types';
import { formatBDT, toBengaliNumber, generateReceiptNo } from '../utils/numberConverter';
import { formatWeightString } from '../utils/goldMath';
import { storageService } from '../services/storage';
import { FormattedDate } from './FormattedDate';

interface LedgerDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  loan: BoxLoan | null;
  onUpdateLoan: (updatedLoan: BoxLoan) => void;
  onOpenReleaseSummary: (loan: BoxLoan) => void;
  onOpenNotification: (loan: BoxLoan, type: 'monthly_payment_receipt' | 'due_reminder', options?: any) => void;
  onOpenPrintMemo: (loan: BoxLoan) => void;
  lang: Language;
}

export const LedgerDetailModal: React.FC<LedgerDetailModalProps> = ({
  isOpen,
  onClose,
  loan,
  onUpdateLoan,
  onOpenReleaseSummary,
  onOpenNotification,
  onOpenPrintMemo,
  lang,
}) => {
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payDate, setPayDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [receiptNo, setReceiptNo] = useState<string>('');
  const [wantsSendReceipt, setWantsSendReceipt] = useState<boolean>(true);

  if (!isOpen || !loan) return null;

  const totalPaid = loan.ledger.reduce((acc, m) => acc + (m.paidAmount || 0), 0);
  const totalMonthsPaid = loan.ledger.filter(m => m.status === 'paid').length;
  const dueMonthsCount = loan.ledger.filter(m => m.status === 'due').length;

  const handleStartPayment = (month: MonthlyLedgerEntry) => {
    setSelectedMonthIndex(month.monthIndex);
    setPayAmount(month.scheduledProfit);
    setPayDate(new Date().toISOString().split('T')[0]);
    setReceiptNo(generateReceiptNo());
  };

  const handleConfirmPayment = () => {
    if (selectedMonthIndex === null) return;

    const updatedLedger = loan.ledger.map(m => {
      if (m.monthIndex === selectedMonthIndex) {
        return {
          ...m,
          paidAmount: payAmount,
          paidDate: payDate,
          paymentMethod: payMethod,
          receiptNo,
          status: 'paid' as const,
        };
      }
      return m;
    });

    const newTotalPaid = updatedLedger.reduce((acc, m) => acc + (m.paidAmount || 0), 0);

    const updatedLoan: BoxLoan = {
      ...loan,
      totalProfitPaid: newTotalPaid,
      ledger: updatedLedger,
    };

    // Record cash inflow in Day-Sheet
    storageService.addDaySheetEntry({
      id: `DSE-${Date.now()}-PROFIT`,
      date: payDate,
      type: 'revenue_profit',
      category: 'স্বর্ণ আমানতের মুনাফা আদায়',
      amount: payAmount,
      description: `বক্স #${loan.id} (${loan.collateral.vaultBoxNumber}) - মাস ${selectedMonthIndex} এর মুনাফা জমা (${loan.customerName})`,
      paymentMethod: payMethod,
      referenceTxnId: loan.id,
      referenceCustomerName: loan.customerName,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });

    onUpdateLoan(updatedLoan);

    // If requested, open receipt notification
    if (wantsSendReceipt) {
      onOpenNotification(updatedLoan, 'monthly_payment_receipt', {
        monthIndex: selectedMonthIndex,
        amountPaid: payAmount,
        receiptNo,
      });
    }

    setSelectedMonthIndex(null);
  };

  const weightStr = formatWeightString(loan.collateral.weight, lang);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-[#10161D] border border-[#243444] w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E2B38] bg-[#0C1218]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-800/80 flex items-center justify-center text-emerald-400">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className={`text-base sm:text-lg font-bold ${lang === 'bn' ? 'text-[#389BFF]' : 'text-white'}`}>
                  {lang === 'bn' ? '১২ মাসের মুনাফা লেজার ও পরিশোধ শিডিউল' : '12-Month Profit Ledger & Schedule'}
                </h2>
                <span className="text-xs font-mono text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                  {loan.id}
                </span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                  loan.status === 'active' 
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                }`}>
                  {loan.status === 'active' ? (lang === 'bn' ? 'সক্রিয়' : 'Active') : (lang === 'bn' ? 'খালাসকৃত / ক্লোজড' : 'Closed')}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {loan.customerName} · {loan.customerPhone} · {loan.collateral.vaultBoxNumber}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-[#1A2531] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-[#0B1015] border border-[#1E2B38] rounded-xl">
              <span className="text-[11px] text-slate-400 block font-medium">
                {lang === 'bn' ? 'বিনিয়োগকৃত মূল টাকা:' : 'Principal Invested:'}
              </span>
              <span className="text-base sm:text-lg font-mono font-bold text-white">
                {formatBDT(loan.principalAmount, lang)}
              </span>
            </div>

            <div className="p-3 bg-[#0B1015] border border-[#1E2B38] rounded-xl">
              <span className="text-[11px] text-slate-400 block font-medium">
                {lang === 'bn' ? 'নির্ধারিত মাসিক মুনাফা:' : 'Monthly Profit:'}
              </span>
              <span className="text-base sm:text-lg font-mono font-bold text-emerald-400">
                {formatBDT(loan.monthlyProfitAmount, lang)}
              </span>
            </div>

            <div className="p-3 bg-[#0B1015] border border-[#1E2B38] rounded-xl">
              <span className="text-[11px] text-slate-400 block font-medium">
                {lang === 'bn' ? 'মোট মুনাফা আদায়:' : 'Profit Collected:'}
              </span>
              <span className="text-base sm:text-lg font-mono font-bold text-white">
                {formatBDT(totalPaid, lang)} ({toBengaliNumber(totalMonthsPaid)}/১২)
              </span>
            </div>

            <div className="p-3 bg-[#0B1015] border border-[#1E2B38] rounded-xl">
              <span className="text-[11px] text-slate-400 block font-medium">
                {lang === 'bn' ? 'গচ্ছিত স্বর্ণ ও ভল্ট বক্স:' : 'Collateral & Vault:'}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-amber-300 truncate block">
                {loan.collateral.karat} ({weightStr}) · {loan.collateral.vaultBoxNumber}
              </span>
            </div>
          </div>

          {/* Action Toolbar for Loan */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[#0E151E] border border-[#1F2C3A] rounded-xl">
            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenPrintMemo(loan)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#16212D] hover:bg-[#202E3D] border border-[#2B3C4D] text-slate-200 text-xs font-semibold rounded-lg transition-colors"
              >
                <Printer className="w-3.5 h-3.5 text-[#C4B5FD]" />
                <span>{lang === 'bn' ? 'রসিদ / মেমো প্রিন্ট' : 'Print Memo'}</span>
              </button>

              <button
                onClick={() => onOpenNotification(loan, 'due_reminder')}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#16212D] hover:bg-[#202E3D] border border-[#2B3C4D] text-amber-300 text-xs font-semibold rounded-lg transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'বকেয়া তাগাদা (SMS/WA)' : 'Send Reminder'}</span>
              </button>
            </div>

            {loan.status === 'active' && (
              <button
                onClick={() => {
                  onClose();
                  onOpenReleaseSummary(loan);
                }}
                className="flex items-center gap-2 px-4 py-2 bg-teal-950/30 backdrop-blur-xs border border-[#C0C8D4]/80 hover:bg-[#C0C8D4]/10 hover:border-[#E2E8F0] active:bg-[#C0C8D4]/20 text-[#389BFF] hover:text-[#60B0FF] text-xs sm:text-sm font-bold rounded-lg shadow-md transition-all cursor-pointer"
              >
                <Unlock className="w-4 h-4 text-[#389BFF]" />
                <span>{lang === 'bn' ? 'স্বর্ণ ছাড়ানোর হিসাব বের করুন (Release Box)' : 'Calculate Gold Release & Settle (Release Box)'}</span>
              </button>
            )}
          </div>

          {/* Payment Input Card (Inline if active) */}
          {selectedMonthIndex !== null && (
            <div className="p-4 bg-[#0A131A] border-2 border-emerald-500/80 rounded-xl space-y-3 animate-in fade-in duration-200 shadow-xl">
              <div className="flex items-center justify-between border-b border-emerald-900/50 pb-2">
                <span className="text-xs font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4" />
                  <span>
                    {lang === 'bn' 
                      ? `মাস ${toBengaliNumber(selectedMonthIndex)} এর মুনাফা পরিশোধ রেকর্ড করুন` 
                      : `Record Payment for Month ${selectedMonthIndex}`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedMonthIndex(null)}
                  className="text-slate-400 hover:text-white text-xs"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">
                    {lang === 'bn' ? 'জমার পরিমাণ (টাকা)' : 'Paid Amount (BDT)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={payAmount}
                    onChange={(e) => setPayAmount(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#121A23] border border-[#233140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">
                    {lang === 'bn' ? 'পরিশোধের মাধ্যম' : 'Payment Method'}
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full bg-[#121A23] border border-[#233140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-white"
                  >
                    <option value="cash">{lang === 'bn' ? 'নগদ ক্যাশ (Cash)' : 'Cash'}</option>
                    <option value="bkash">বিকাশ (bKash)</option>
                    <option value="bank">{lang === 'bn' ? 'ব্যাংক ট্রান্সফার' : 'Bank'}</option>
                    <option value="nagad">নগদ (Nagad)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">
                    {lang === 'bn' ? 'জমার তারিখ' : 'Payment Date'}
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full bg-[#121A23] border border-[#233140] rounded-lg px-3 py-1.5 text-xs text-[#389BFF] font-semibold font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">
                    {lang === 'bn' ? 'স্বয়ংক্রিয় রসিদ নং' : 'Receipt No'}
                  </label>
                  <input
                    type="text"
                    value={receiptNo}
                    onChange={(e) => setReceiptNo(e.target.value)}
                    className="w-full bg-[#121A23] border border-[#233140] rounded-lg px-3 py-1.5 text-xs text-emerald-400 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={wantsSendReceipt}
                    onChange={(e) => setWantsSendReceipt(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 rounded"
                  />
                  <span>
                    {lang === 'bn' 
                      ? 'টাকা জমা নিশ্চিতের সাথে সাথে গ্রাহকের WhatsApp / SMS এ ডিজিটাল রসিদ পাঠান' 
                      : 'Send WhatsApp / SMS receipt acknowledgment upon save'}
                  </span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedMonthIndex(null)}
                    className="px-3 py-1.5 text-xs text-slate-400 hover:text-white rounded hover:bg-[#1A2531]"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmPayment}
                    className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg shadow transition-all cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'জমা সংরক্ষণ করুন' : 'Confirm Payment'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 12-Month Table */}
          <div className="border border-[#1E2C3A] rounded-xl overflow-hidden bg-[#0A0F14]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0E151E] border-b border-[#1E2C3A] text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">{lang === 'bn' ? 'মাস নং' : 'Month'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'নির্ধারিত তারিখ' : 'Due Date'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'ধার্যকৃত মুনাফা' : 'Profit'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'জমা টাকা' : 'Paid'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'পরিশোধের তারিখ ও মাধ্যম' : 'Payment Details'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#16212D]">
                {loan.ledger.map((month) => {
                  const isPaid = month.status === 'paid';
                  const isDue = month.status === 'due';

                  return (
                    <tr
                      key={month.monthIndex}
                      className={`hover:bg-[#0F161E] transition-colors ${
                        isPaid ? 'bg-emerald-950/10' : isDue ? 'bg-amber-950/10' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-semibold text-white">
                        <span>{month.monthLabel}</span>
                      </td>

                      <td className="py-3 px-4 font-mono text-slate-300">
                        <FormattedDate dateString={month.dueDate} lang={lang} />
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-slate-200">
                        {formatBDT(month.scheduledProfit, lang)}
                      </td>

                      <td className="py-3 px-4 font-mono font-bold">
                        {isPaid ? (
                          <span className="text-emerald-400">{formatBDT(month.paidAmount, lang)}</span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-400">
                        {isPaid ? (
                          <div className="space-y-0.5">
                            <FormattedDate dateString={month.paidDate || ''} lang={lang} className="font-mono block" />
                            <span className="text-[10px] text-slate-400 block font-mono">
                              {month.receiptNo} ({month.paymentMethod?.toUpperCase()})
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-500 text-[11px]">{lang === 'bn' ? 'অদ্যাবধি অপরিশোধিত' : 'Not paid'}</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-800/80 px-2 py-0.5 rounded">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{lang === 'bn' ? 'পরিশোধিত' : 'Paid'}</span>
                          </span>
                        ) : isDue ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 bg-amber-950/80 border border-amber-800/80 px-2 py-0.5 rounded">
                            <AlertCircle className="w-3 h-3" />
                            <span>{lang === 'bn' ? 'বকেয়া' : 'Due'}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 bg-[#16212B] border border-[#253545] px-2 py-0.5 rounded">
                            <Clock className="w-3 h-3" />
                            <span>{lang === 'bn' ? 'আসন্ন' : 'Upcoming'}</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        {loan.status === 'active' && !isPaid ? (
                          <button
                            onClick={() => handleStartPayment(month)}
                            className="px-3 py-1 bg-emerald-600/90 hover:bg-emerald-500 text-white font-semibold rounded text-xs transition-colors shadow-sm cursor-pointer"
                          >
                            {lang === 'bn' ? 'টাকা জমা নিন' : 'Pay Now'}
                          </button>
                        ) : isPaid ? (
                          <button
                            onClick={() => onOpenNotification(loan, 'monthly_payment_receipt', {
                              monthIndex: month.monthIndex,
                              amountPaid: month.paidAmount,
                              receiptNo: month.receiptNo,
                            })}
                            className="text-xs text-slate-400 hover:text-[#389BFF] flex items-center gap-1 justify-end ml-auto cursor-pointer"
                            title={lang === 'bn' ? 'রসিদ পাঠান' : 'Send receipt'}
                          >
                            <Send className="w-3 h-3 text-[#389BFF]" />
                            <span>{lang === 'bn' ? 'রসিদ পাঠান' : 'Receipt'}</span>
                          </button>
                        ) : (
                          <span className="text-slate-600 text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#1E2B38] bg-[#0C1218]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white rounded-lg hover:bg-[#1A2531] transition-colors"
          >
            {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">
              {lang === 'bn' ? 'লকার সংরক্ষণাগার:' : 'Locker Storage:'}
            </span>
            <span className="text-xs font-mono font-bold text-emerald-400 bg-[#16212D] px-2.5 py-1 rounded border border-[#263749]">
              {loan.collateral.vaultBoxNumber}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
