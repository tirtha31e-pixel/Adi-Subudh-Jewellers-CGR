import React from 'react';
import { X, Printer } from 'lucide-react';
import { BoxLoan, Language } from '../types';
import { formatBDT, formatDate, toBengaliNumber } from '../utils/numberConverter';
import { formatWeightString } from '../utils/goldMath';
import { SHOP_NAME, SHOP_LOCATION, SHOP_PHONE } from '../utils/notificationTemplates';

interface PrintableMemoProps {
  isOpen: boolean;
  onClose: () => void;
  loan: BoxLoan | null;
  lang: Language;
}

export const PrintableMemo: React.FC<PrintableMemoProps> = ({
  isOpen,
  onClose,
  loan,
  lang,
}) => {
  if (!isOpen || !loan) return null;

  const handlePrint = () => {
    window.print();
  };

  const isClosed = loan.status === 'closed';
  const weightStr = formatWeightString(loan.collateral.weight, 'bn');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-[#121921] border border-[#263544] w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Top Actions (no-print) */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-[#1E2B38] bg-[#0E141B] no-print">
          <span className="text-xs font-semibold text-slate-300">
            {lang === 'bn' ? 'অফিসিয়াল মেমো ও রসিদ প্রিভিউ' : 'Official Memo / Voucher Preview'}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'প্রিন্ট করুন' : 'Print Now'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-[#1A2531]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Card Area */}
        <div className="p-6 overflow-y-auto bg-white text-slate-900 font-sans print-card">
          {/* Shop Header */}
          <div className="text-center border-b-2 border-slate-900 pb-3 mb-4 space-y-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 font-sans">
              {SHOP_NAME}
            </h1>
            <p className="text-xs font-medium text-slate-700">
              {SHOP_LOCATION} · ফোন: {SHOP_PHONE}
            </p>
            <div className="inline-block mt-1 px-3 py-0.5 border border-slate-900 text-[11px] font-bold uppercase tracking-wider rounded">
              {isClosed ? 'স্বর্ণ খালাস ও চূড়ান্ত ছাড়পত্র রসিদ' : 'গচ্ছিত স্বর্ণ বিনিয়োগ রসিদ ও মেমো'}
            </div>
          </div>

          {/* Top Metadata Row */}
          <div className="flex justify-between items-start text-xs border-b border-slate-300 pb-3 mb-3">
            <div>
              <p><span className="font-bold">গ্রাহকের নাম:</span> {loan.customerName}</p>
              <p><span className="font-bold">মোবাইল:</span> {loan.customerPhone}</p>
              <p><span className="font-bold">ঠিকানা:</span> {loan.customerAddress}</p>
              {loan.referenceName && (
                <p><span className="font-bold">রেফারেন্স:</span> {loan.referenceName} ({loan.referencePhone})</p>
              )}
            </div>

            <div className="text-right font-mono">
              <p><span className="font-bold font-sans">রসিদ নং:</span> {loan.id}</p>
              <p><span className="font-bold font-sans">লকার বক্স নং:</span> {loan.collateral.vaultBoxNumber}</p>
              <p><span className="font-bold font-sans">তারিখ:</span> {formatDate(loan.startDate, 'bn')}</p>
              {isClosed && loan.releaseDate && (
                <p className="text-emerald-800 font-bold font-sans">
                  খালাসের তারিখ: {formatDate(loan.releaseDate, 'bn')}
                </p>
              )}
            </div>
          </div>

          {/* Collateral Table */}
          <div className="mb-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-1 border-b border-slate-400 pb-0.5">
              গচ্ছিত স্বর্ণালংকারের বিবরণ
            </h4>
            <table className="w-full text-xs text-left border-collapse border border-slate-300">
              <thead className="bg-slate-100 border-b border-slate-300">
                <tr>
                  <th className="p-2 border border-slate-300">অলংকারের বর্ণনা</th>
                  <th className="p-2 border border-slate-300">ক্যারেট</th>
                  <th className="p-2 border border-slate-300">ওজন (ভরি-আনা-রতি)</th>
                  <th className="p-2 border border-slate-300">পিস</th>
                  <th className="p-2 border border-slate-300 text-right">বাজারমূল্য (আনুমানিক)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="p-2 border border-slate-300 font-medium">
                    {loan.collateral.itemDescription}
                  </td>
                  <td className="p-2 border border-slate-300 font-bold">
                    {loan.collateral.karat} ক্যারেট
                  </td>
                  <td className="p-2 border border-slate-300 font-mono">
                    {weightStr}
                  </td>
                  <td className="p-2 border border-slate-300 font-mono text-center">
                    {toBengaliNumber(loan.collateral.piecesCount)}
                  </td>
                  <td className="p-2 border border-slate-300 text-right font-mono font-bold">
                    {formatBDT(loan.collateral.estimatedMarketValue, 'bn')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Financial Breakdown Table */}
          <div className="mb-6">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-1 border-b border-slate-400 pb-0.5">
              আর্থিক লেনদেনের বিবরণ
            </h4>
            <div className="bg-slate-50 border border-slate-300 p-3 rounded space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span>বিনিয়োগকৃত মূল টাকার পরিমাণ (Principal):</span>
                <span className="font-mono font-bold text-sm">{formatBDT(loan.principalAmount, 'bn')}</span>
              </div>
              <div className="flex justify-between">
                <span>ধার্যকৃত মাসিক মুনাফার হার:</span>
                <span className="font-mono">{toBengaliNumber(loan.monthlyProfitRate)}% ({formatBDT(loan.monthlyProfitAmount, 'bn')}/মাস)</span>
              </div>
              <div className="flex justify-between">
                <span>পরিশোধিত মোট মুনাফা:</span>
                <span className="font-mono text-emerald-800 font-bold">{formatBDT(loan.totalProfitPaid, 'bn')}</span>
              </div>

              {isClosed && (
                <>
                  <div className="flex justify-between pt-1 border-t border-slate-300 font-bold">
                    <span>খালাসের সময় গৃহীত সর্বমোট টাকা:</span>
                    <span className="font-mono text-base">{formatBDT(loan.finalPaidAmount || loan.principalAmount, 'bn')}</span>
                  </div>
                  {loan.discountGiven && loan.discountGiven > 0 && (
                    <div className="flex justify-between text-slate-600 text-[11px]">
                      <span>বিশেষ ছাড় / মওকুফ:</span>
                      <span className="font-mono">-{formatBDT(loan.discountGiven, 'bn')}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Terms & Notice */}
          <div className="text-[10px] text-slate-600 border-t border-slate-200 pt-2 mb-8 leading-relaxed">
            <p>* এই রসিদটি আদি সুবোধ জুয়েলার্স-এর অগ্নিনির্বাপক লকার সংরক্ষণাগারের অফিসিয়াল হিসাবভুক্ত প্রমাণপত্র।</p>
            <p>* স্বর্ণ খালাস করার সময় এই মূল রসিদটি প্রদর্শন বাধ্যতামূলক।</p>
          </div>

          {/* Signatures */}
          <div className="flex justify-between items-end text-xs pt-8 border-t border-slate-400">
            <div className="text-center w-40">
              <div className="border-t border-slate-800 pt-1 font-semibold">গ্রাহকের স্বাক্ষর</div>
            </div>
            <div className="text-center w-48">
              <div className="border-t border-slate-800 pt-1 font-semibold">
                আদি সুবোধ জুয়েলার্স<br />
                <span className="text-[10px] font-normal text-slate-600">অনুমোদিত স্বাক্ষরকারী</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
