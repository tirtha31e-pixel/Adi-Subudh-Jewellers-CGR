import React, { useState } from 'react';
import { X, Check, Printer, Send, ShieldCheck, Scale, AlertTriangle, ArrowRight, FileCheck, Lock, Unlock, Maximize2 } from 'lucide-react';
import { BoxLoan, Language } from '../types';
import { formatBDT, toBengaliNumber } from '../utils/numberConverter';
import { formatWeightString } from '../utils/goldMath';
import { storageService } from '../services/storage';
import { XLImagePayload } from './XLImageViewerModal';
import { FormattedDate } from './FormattedDate';
import {
  DEFAULT_CASH_IMAGE_URL,
  DEFAULT_GOLD_IMAGE_URL,
  MAX_PRINCIPAL_BDT,
  safeFiniteNumber,
  sanitizeDateString,
  sanitizeImageUrl,
  sanitizeText,
} from '../utils/security';

interface ReleaseSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  loan: BoxLoan | null;
  onConfirmRelease: (updatedLoan: BoxLoan, printMemo: boolean, sendNotification: boolean) => void;
  onOpenNotification: (loan: BoxLoan, type: 'release_certificate') => void;
  onOpenXLImage?: (payload: XLImagePayload) => void;
  lang: Language;
}

export const ReleaseSummaryModal: React.FC<ReleaseSummaryModalProps> = ({
  isOpen,
  onClose,
  loan,
  onConfirmRelease,
  onOpenNotification,
  onOpenXLImage,
  lang,
}) => {
  const [releaseDate, setReleaseDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [releasedBy, setReleasedBy] = useState<string>('ম্যানেজার সুবোধ বাবু');
  const [closedNote, setClosedNote] = useState<string>('');
  const [wantsPrint, setWantsPrint] = useState<boolean>(true);
  const [wantsNotify, setWantsNotify] = useState<boolean>(true);

  if (!isOpen || !loan) return null;

  // Calculate elapsed months from start date to release date
  const start = new Date(loan.startDate);
  const end = new Date(releaseDate);
  const diffTime = Math.max(0, end.getTime() - start.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  // Approximate elapsed months (at least 1 month if same month)
  const elapsedMonths = Math.min(12, Math.max(1, Math.ceil(diffDays / 30)));

  // Calculate profit breakdown
  const scheduledProfitTotal = elapsedMonths * loan.monthlyProfitAmount;
  const alreadyPaidProfit = loan.ledger.reduce((acc, m) => acc + (m.paidAmount || 0), 0);
  
  // Unpaid remaining profit for the elapsed duration
  const unpaidProfit = Math.max(0, scheduledProfitTotal - alreadyPaidProfit);

  const safeDiscount = safeFiniteNumber(discountAmount, 0, 0, loan.principalAmount + unpaidProfit);

  // Total payable = Principal + Unpaid Profit - Discount
  const totalPayable = Math.max(0, loan.principalAmount + unpaidProfit - safeDiscount);

  const handleConfirm = () => {
    const safeReleaseDate = sanitizeDateString(releaseDate, new Date().toISOString().split('T')[0]);
    const safeReleasedBy = sanitizeText(releasedBy, 120) || 'ম্যানেজার সুবোধ বাবু';
    const safeClosedNote = sanitizeText(closedNote, 500);

    const updatedLoan: BoxLoan = {
      ...loan,
      status: 'closed',
      releaseDate: safeReleaseDate,
      releasedBy: safeReleasedBy,
      discountGiven: safeDiscount,
      finalPaidAmount: totalPayable,
      closedNote: safeClosedNote || (lang === 'bn' 
        ? `মূল টাকা ${formatBDT(loan.principalAmount, 'bn')} এবং বকেয়া মুনাফা ${formatBDT(unpaidProfit, 'bn')} পরিশোধ করে আমানত বক্সের স্বর্ণ সফলভাবে খালাস গ্রহণ করা হয়েছে।` 
        : `Customer cleared principal ${formatBDT(loan.principalAmount, 'en')} and remaining profit ${formatBDT(unpaidProfit, 'en')} to release collateral.`),
    };

    // Also record in today's day-sheet as cash inflow
    storageService.addDaySheetEntry({
      id: `DSE-${Date.now()}-REL-P`,
      date: releaseDate,
      type: 'revenue_principal_return',
      category: 'আমানত খালাস (মূল টাকা আদায়)',
      amount: loan.principalAmount,
      description: `বক্স #${loan.id} (${loan.collateral.vaultBoxNumber}) - ${loan.customerName} এর স্বর্ণ খালাস বাবদ মূল টাকা আদায়`,
      paymentMethod: 'cash',
      referenceTxnId: loan.id,
      referenceCustomerName: loan.customerName,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });

    if (unpaidProfit > 0) {
      storageService.addDaySheetEntry({
        id: `DSE-${Date.now()}-REL-INT`,
        date: releaseDate,
        type: 'revenue_profit',
        category: 'আমানত খালাস (বকেয়া মুনাফা আদায়)',
        amount: Math.max(0, unpaidProfit - discountAmount),
        description: `বক্স #${loan.id} - ${loan.customerName} এর খালাসের সময় বকেয়া মুনাফা আদায়`,
        paymentMethod: 'cash',
        referenceTxnId: loan.id,
        referenceCustomerName: loan.customerName,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    }

    onConfirmRelease(updatedLoan, wantsPrint, wantsNotify);
  };

  const weightStr = formatWeightString(loan.collateral.weight, lang);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-[#10161D] border border-[#243444] w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E2B38] bg-[#0C1218]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-800/80 flex items-center justify-center text-emerald-400">
              <Unlock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>{lang === 'bn' ? 'স্বর্ণ ছাড়ানোর চূড়ান্ত হিসাব ও ক্লিয়ার রিলিজ সামারি' : 'Collateral Release & Settlement Summary'}</span>
                <span className="text-xs font-mono text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                  {loan.id}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {lang === 'bn' ? 'পাওনা হিসাব, গচ্ছিত স্বর্ণের ছবি ও ভল্ট খালাস ছাড়পত্র' : 'Final dues breakdown, gold inspection & vault clearance'}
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

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Main 2-Column Split: Left = Visual Collateral Inspection; Right = Exact Financial Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Box: Pledged Gold Visual & Vault Proof */}
            <div className="bg-[#0A0F14] border border-[#1E2C3A] rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-[#18232E] pb-2">
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Scale className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'গচ্ছিত সম্পদের বিবরণ ও ছবি' : 'Pledged Collateral Asset'}</span>
                </span>
                <span className="text-xs font-mono font-bold text-amber-400 bg-amber-950/60 border border-amber-800/60 px-2 py-0.5 rounded">
                  {loan.collateral.vaultBoxNumber}
                </span>
              </div>

              {/* Photos Side by Side with XL Trigger */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-400 block font-medium">
                      {lang === 'bn' ? 'গচ্ছিত স্বর্ণের ছবি' : 'Gold Photo'}
                    </span>
                    <span className="text-[10px] text-emerald-400 font-bold">XL</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenXLImage && onOpenXLImage({
                      imageUrl: loan.collateral.goldPhotoUrl || '',
                      title: `${lang === 'bn' ? 'গচ্ছিত স্বর্ণালংকার' : 'Collateral Gold Asset'} (${loan.collateral.karat})`,
                      subtitle: loan.collateral.itemDescription,
                      customerName: loan.customerName,
                      vaultBox: loan.collateral.vaultBoxNumber,
                      weightInfo: weightStr,
                      altImageUrl: loan.collateral.cashPhotoUrl,
                      altTitle: lang === 'bn' ? 'টাকা / ভাউচারের ছবি' : 'Voucher Photo',
                    })}
                    className="w-full h-28 rounded-lg overflow-hidden border border-[#223140] bg-[#070B0E] relative group cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    title={lang === 'bn' ? 'বড় আকারে দেখুন (XL Image)' : 'View XL Image'}
                  >
                    {loan.collateral.goldPhotoUrl ? (
                      <>
                        <img
                          src={sanitizeImageUrl(loan.collateral.goldPhotoUrl, DEFAULT_GOLD_IMAGE_URL)}
                          alt="Gold Asset"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-xs font-bold text-white gap-1">
                          <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>XL {lang === 'bn' ? 'ভিউ' : 'View'}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-full text-xs text-slate-500">
                        {lang === 'bn' ? 'ছবি নেই' : 'No photo'}
                      </div>
                    )}
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-400 block font-medium">
                      {lang === 'bn' ? 'প্রদত্ত ভাউচারের ছবি' : 'Voucher Photo'}
                    </span>
                    <span className="text-[10px] text-emerald-400 font-bold">XL</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenXLImage && onOpenXLImage({
                      imageUrl: loan.collateral.cashPhotoUrl || '',
                      title: lang === 'bn' ? 'প্রদত্ত টাকা / ভাউচারের ছবি' : 'Disbursement Voucher Photo',
                      subtitle: `${loan.customerName} · ${loan.id}`,
                      customerName: loan.customerName,
                      vaultBox: loan.collateral.vaultBoxNumber,
                      altImageUrl: loan.collateral.goldPhotoUrl,
                      altTitle: `${lang === 'bn' ? 'গচ্ছিত স্বর্ণালংকার' : 'Collateral Gold Asset'} (${loan.collateral.karat})`,
                    })}
                    className="w-full h-28 rounded-lg overflow-hidden border border-[#223140] bg-[#070B0E] relative group cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    title={lang === 'bn' ? 'বড় আকারে দেখুন (XL Image)' : 'View XL Image'}
                  >
                    {loan.collateral.cashPhotoUrl ? (
                      <>
                        <img
                          src={sanitizeImageUrl(loan.collateral.cashPhotoUrl, DEFAULT_CASH_IMAGE_URL)}
                          alt="Cash Voucher"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-xs font-bold text-white gap-1">
                          <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>XL {lang === 'bn' ? 'ভিউ' : 'View'}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-full text-xs text-slate-500">
                        {lang === 'bn' ? 'ছবি নেই' : 'No photo'}
                      </div>
                    )}
                  </button>
                </div>
              </div>

              {/* Collateral Specs */}
              <div className="space-y-2 text-xs bg-[#0E151D] p-3 rounded-lg border border-[#1B2735]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{lang === 'bn' ? 'গ্রাহকের নাম:' : 'Customer:'}</span>
                  <span className="font-semibold text-white">{loan.customerName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{lang === 'bn' ? 'মোবাইল নম্বর:' : 'Mobile:'}</span>
                  <span className="font-mono text-slate-200">{loan.customerPhone}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{lang === 'bn' ? 'স্বর্ণের ক্যারেট:' : 'Gold Karat:'}</span>
                  <span className="font-bold text-amber-300">{loan.collateral.karat} ক্যারেট</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{lang === 'bn' ? 'মোট ওজন:' : 'Total Weight:'}</span>
                  <span className="font-mono font-bold text-emerald-400">{weightStr}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-slate-400 shrink-0">{lang === 'bn' ? 'পিস সংখ্যা ও বিবরণ:' : 'Pieces & Item:'}</span>
                  <span className="text-metallic-pink font-medium text-right leading-snug max-w-[240px]">
                    {loan.collateral.itemDescription} ({loan.collateral.piecesCount} পিস)
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[#1C2836]">
                  <span className="text-slate-400">{lang === 'bn' ? 'জমার তারিখ:' : 'Deposit Date:'}</span>
                  <FormattedDate dateString={loan.startDate} lang={lang} className="font-mono" />
                </div>
              </div>
            </div>

            {/* Right Box: Automatic Settlement Calculator */}
            <div className="bg-[#0A0F14] border border-[#1E2C3A] rounded-xl p-4 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between border-b border-[#18232E] pb-2">
                  <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                    {lang === 'bn' ? 'আর্থিক হিসাব ও ছাড়ের বিবরণ' : 'Settlement Calculation'}
                  </span>
                  <span className="text-xs text-slate-400">
                    {lang === 'bn' ? `${toBengaliNumber(elapsedMonths)} মাস অতিক্রান্ত` : `${elapsedMonths} Months Passed`}
                  </span>
                </div>

                <div className="space-y-3 pt-3 text-xs sm:text-sm">
                  {/* Principal */}
                  <div className="flex items-center justify-between p-2.5 bg-[#0E151E] rounded-lg border border-[#1D2937]">
                    <span className="text-slate-300">
                      {lang === 'bn' ? '১. বিনিয়োগকৃত মূল টাকা (Principal)' : '1. Principal Invested:'}
                    </span>
                    <span className="font-mono font-bold text-white text-base">
                      {formatBDT(loan.principalAmount, lang)}
                    </span>
                  </div>

                  {/* Monthly Profit Rate Info */}
                  <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                    <span>{lang === 'bn' ? 'নির্ধারিত মাসিক মুনাফা:' : 'Monthly Profit Rate:'}</span>
                    <span className="font-mono text-slate-300">
                      {formatBDT(loan.monthlyProfitAmount, lang)} / {lang === 'bn' ? 'মাস' : 'mo'}
                    </span>
                  </div>

                  {/* Profit Calculation Summary */}
                  <div className="p-3 bg-[#0E151E] rounded-lg border border-[#1D2937] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-slate-400">
                      <span>
                        {lang === 'bn' ? `অতিক্রান্ত ${toBengaliNumber(elapsedMonths)} মাসের মোট মুনাফা:` : `Total Profit (${elapsedMonths} mos):`}
                      </span>
                      <span className="font-mono text-slate-200">{formatBDT(scheduledProfitTotal, lang)}</span>
                    </div>

                    <div className="flex items-center justify-between text-emerald-400">
                      <span>{lang === 'bn' ? 'পূর্বপরিশোধিত মোট মুনাফা (Paid):' : 'Already Paid Profit:'}</span>
                      <span className="font-mono font-bold">- {formatBDT(alreadyPaidProfit, lang)}</span>
                    </div>

                    <div className="flex items-center justify-between text-amber-400 pt-1 border-t border-[#1D2A38] font-semibold">
                      <span>{lang === 'bn' ? 'বাকি মাসের বকেয়া মুনাফা (Unpaid Profit):' : 'Remaining Unpaid Profit:'}</span>
                      <span className="font-mono font-bold text-sm">{formatBDT(unpaidProfit, lang)}</span>
                    </div>
                  </div>

                  {/* Discount / Rebate */}
                  <div className="flex items-center justify-between px-1">
                    <label className="text-xs text-slate-300">
                      {lang === 'bn' ? 'বিশেষ ছাড় / মওকুফ (Rebate):' : 'Rebate / Discount:'}
                    </label>
                    <div className="w-32">
                      <input
                        type="number"
                        min={0}
                        step={100}
                        value={discountAmount}
                        onChange={(e) => setDiscountAmount(parseFloat(e.target.value) || 0)}
                        className="w-full bg-[#121A23] border border-[#233140] focus:border-emerald-500 focus:outline-none rounded px-2.5 py-1 text-xs text-right text-emerald-400 font-mono font-bold"
                        placeholder="০"
                      />
                    </div>
                  </div>

                  {/* GRAND TOTAL PAYABLE */}
                  <div className="p-4 bg-gradient-to-r from-emerald-950/80 to-[#0F1B16] border-2 border-emerald-600/70 rounded-xl flex items-center justify-between shadow-lg">
                    <div>
                      <span className="text-xs text-emerald-300 block font-bold uppercase tracking-wider">
                        {lang === 'bn' ? 'সর্বমোট প্রদেয় টাকা (Grand Total)' : 'Grand Total Payable'}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {lang === 'bn' ? '(মূল টাকা + বাকি মুনাফা - ছাড়)' : '(Principal + Due Profit - Discount)'}
                      </span>
                    </div>
                    <span className="text-xl sm:text-2xl font-mono font-extrabold text-white">
                      {formatBDT(totalPayable, lang)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Settlement Date & Handled by */}
              <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {lang === 'bn' ? 'খালাসের তারিখ:' : 'Release Date:'}
                  </label>
                  <input
                    type="date"
                    value={releaseDate}
                    onChange={(e) => setReleaseDate(e.target.value)}
                    className="w-full bg-[#121A23] border border-[#233140] rounded px-2.5 py-1 text-xs text-[#389BFF] font-semibold font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {lang === 'bn' ? 'দায়িত্বপ্রাপ্ত ব্যক্তি:' : 'Authorized Staff:'}
                  </label>
                  <input
                    type="text"
                    value={releasedBy}
                    onChange={(e) => setReleasedBy(e.target.value)}
                    className="w-full bg-[#121A23] border border-[#233140] rounded px-2.5 py-1 text-xs text-slate-200"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Options: Auto-Print Release Memo & Dispatch WhatsApp/SMS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-[#0D141C] border border-[#1D2A37] rounded-xl text-xs">
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={wantsPrint}
                onChange={(e) => setWantsPrint(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
              <span>
                {lang === 'bn' ? 'খালাস নিশ্চিত করার পর প্রিন্ট ছাড়পত্র/ভাউচার খুলুন' : 'Open Printable Clearance Voucher upon confirmation'}
              </span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={wantsNotify}
                onChange={(e) => setWantsNotify(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
              <span>
                {lang === 'bn' ? 'গ্রাহকের মোবাইলে স্বর্ণ খালাস নিশ্চিতকরণ বার্তা পাঠান' : 'Send Release Certificate via WhatsApp / SMS'}
              </span>
            </label>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#1E2B38] bg-[#0C1218]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-slate-400 hover:text-white rounded-lg hover:bg-[#1A2531] transition-colors"
          >
            {lang === 'bn' ? 'বাতিল' : 'Cancel'}
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold text-xs sm:text-sm px-6 py-2.5 rounded-lg shadow-lg shadow-emerald-950/80 transition-all cursor-pointer"
          >
            <ShieldCheck className="w-5 h-5 text-emerald-200" />
            <span>
              {lang === 'bn' 
                ? `পাওনা পরিশোধ গ্রহণ ও আমানত বক্স খালাস নিশ্চিত করুন (${formatBDT(totalPayable, lang)})` 
                : `Confirm Settlement & Release Box (${formatBDT(totalPayable, lang)})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
