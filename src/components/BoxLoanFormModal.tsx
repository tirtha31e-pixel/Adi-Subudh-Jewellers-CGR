import React, { useState, useEffect } from 'react';
import { X, Upload, Camera, Scale, Shield, Sparkles, Image as ImageIcon, Calculator, Check, ArrowRight } from 'lucide-react';
import { BoxLoan, GoldKarat, Language } from '../types';
import { 
  traditionalToGrams, 
  gramsToTraditional, 
  calculateMarketValue, 
  GOLD_RATES_PER_BHORI,
  formatWeightString 
} from '../utils/goldMath';
import { 
  generateTxnId, 
  generateCustomerId, 
  formatBDT, 
  toBengaliNumber 
} from '../utils/numberConverter';
import { create12MonthLedger } from '../services/storage';
import {
  DEFAULT_CASH_IMAGE_URL,
  DEFAULT_GOLD_IMAGE_URL,
  MAX_PRINCIPAL_BDT,
  isSafeImageUrl,
  safeFiniteNumber,
  sanitizeDateString,
  sanitizeImageUrl,
  sanitizeText,
  validateImageUpload,
} from '../utils/security';

interface BoxLoanFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveLoan: (newLoan: BoxLoan, sendNotification: boolean) => void;
  lang: Language;
}

const DEFAULT_SAMPLE_GOLD = DEFAULT_GOLD_IMAGE_URL;
const DEFAULT_SAMPLE_CASH = DEFAULT_CASH_IMAGE_URL;

export const BoxLoanFormModal: React.FC<BoxLoanFormModalProps> = ({
  isOpen,
  onClose,
  onSaveLoan,
  lang,
}) => {
  // Customer Details
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [referenceName, setReferenceName] = useState('');
  const [referencePhone, setReferencePhone] = useState('');
  const [customerId, setCustomerId] = useState('');

  // Collateral Details
  const [karat, setKarat] = useState<GoldKarat>('22K');
  const [bhori, setBhori] = useState<number>(1);
  const [ana, setAna] = useState<number>(0);
  const [rati, setRati] = useState<number>(0);
  const [point, setPoint] = useState<number>(0);
  const [grams, setGrams] = useState<number>(11.664);

  const [itemDescription, setItemDescription] = useState('');
  const [piecesCount, setPiecesCount] = useState<number>(1);
  const [vaultBoxNumber, setVaultBoxNumber] = useState('বক্স #A-15');
  const [goldPhotoUrl, setGoldPhotoUrl] = useState<string>(DEFAULT_SAMPLE_GOLD);
  const [cashPhotoUrl, setCashPhotoUrl] = useState<string>(DEFAULT_SAMPLE_CASH);

  // Financials
  const [principalAmount, setPrincipalAmount] = useState<number>(75000);
  const [monthlyProfitRate, setMonthlyProfitRate] = useState<number>(2.0); // 2%
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [autoSendNotification, setAutoSendNotification] = useState<boolean>(true);

  // Generated IDs & validation error
  const [txnId, setTxnId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTxnId(generateTxnId());
      setCustomerId(generateCustomerId());
      setStartDate(new Date().toISOString().split('T')[0]);
      setFormError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Handle Traditional unit change -> updates grams
  const handleTraditionalChange = (field: 'bhori' | 'ana' | 'rati' | 'point', val: number) => {
    const safeVal = Math.max(0, val || 0);
    let newB = bhori, newA = ana, newR = rati, newP = point;
    if (field === 'bhori') newB = safeVal;
    if (field === 'ana') newA = Math.min(15, safeVal);
    if (field === 'rati') newR = Math.min(5, safeVal);
    if (field === 'point') newP = Math.min(9, safeVal);

    setBhori(newB);
    setAna(newA);
    setRati(newR);
    setPoint(newP);

    const calculatedGrams = traditionalToGrams(newB, newA, newR, newP);
    setGrams(calculatedGrams);
  };

  // Handle Metric Gram change -> updates traditional units
  const handleGramsChange = (newGrams: number) => {
    const safeGrams = Math.max(0, newGrams || 0);
    setGrams(safeGrams);
    const trad = gramsToTraditional(safeGrams);
    setBhori(trad.bhori);
    setAna(trad.ana);
    setRati(trad.rati);
    setPoint(trad.point);
  };

  // Image upload handler with strict MIME & size validation (blocks SVG/XSS payloads & storage bloat)
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'gold' | 'cash') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = validateImageUpload(file);
    if (!check.valid) {
      setFormError(lang === 'bn' ? check.reasonBn : check.reasonEn);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === 'string' && isSafeImageUrl(result)) {
        setFormError(null);
        if (target === 'gold') setGoldPhotoUrl(result);
        else setCashPhotoUrl(result);
      } else {
        setFormError(
          lang === 'bn'
            ? 'অননুমোদিত বা ত্রুটিপূর্ণ ছবি ফরম্যাট।'
            : 'Unsupported or unsafe image format.'
        );
      }
    };
    reader.onerror = () => {
      setFormError(lang === 'bn' ? 'ছবি পড়তে ব্যর্থ হয়েছে।' : 'Failed to read image file.');
    };
    reader.readAsDataURL(file);
  };

  const calculatedMarketValue = calculateMarketValue(karat, {
    bhori,
    ana,
    rati,
    point,
    grams,
  });

  const monthlyProfitAmount = Math.round((principalAmount * monthlyProfitRate) / 100);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(customerName, 140);
    const cleanPhone = sanitizeText(customerPhone, 30);
    const safePrincipal = safeFiniteNumber(principalAmount, 0, 0, MAX_PRINCIPAL_BDT);

    if (!cleanName || !cleanPhone || safePrincipal <= 0) {
      setFormError(
        lang === 'bn'
          ? 'অনুগ্রহ করে গ্রাহকের নাম, মোবাইল ও মূল টাকার পরিমাণ সঠিকভাবে লিখুন।'
          : 'Please fill customer name, phone and principal amount.'
      );
      return;
    }

    setFormError(null);
    const safeDate = sanitizeDateString(startDate, new Date().toISOString().split('T')[0]);
    const safeRate = safeFiniteNumber(monthlyProfitRate, 2.0, 0, 100);
    const safeMonthlyProfit = Math.round((safePrincipal * safeRate) / 100);

    const newLoan: BoxLoan = {
      id: txnId,
      customerId,
      customerName: cleanName,
      customerPhone: cleanPhone,
      customerAddress: sanitizeText(customerAddress, 220) || (lang === 'bn' ? 'হবিগঞ্জ' : 'Habiganj'),
      referenceName: sanitizeText(referenceName, 120),
      referencePhone: sanitizeText(referencePhone, 30),
      collateral: {
        karat,
        weight: { bhori, ana, rati, point, grams },
        itemDescription: sanitizeText(itemDescription, 300) || (lang === 'bn' ? 'স্বর্ণালংকার' : 'Gold Ornaments'),
        piecesCount: Math.round(safeFiniteNumber(piecesCount, 1, 1, 500)),
        estimatedMarketValue: calculatedMarketValue,
        goldPhotoUrl: sanitizeImageUrl(goldPhotoUrl, DEFAULT_SAMPLE_GOLD),
        cashPhotoUrl: sanitizeImageUrl(cashPhotoUrl, DEFAULT_SAMPLE_CASH),
        vaultBoxNumber: sanitizeText(vaultBoxNumber, 60) || 'বক্স #A-01',
      },
      principalAmount: safePrincipal,
      monthlyProfitRate: safeRate,
      monthlyProfitAmount: safeMonthlyProfit,
      startDate: safeDate,
      tenorMonths: 12,
      status: 'active',
      totalProfitPaid: 0,
      ledger: create12MonthLedger(safeDate, safeMonthlyProfit),
    };

    onSaveLoan(newLoan, autoSendNotification);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-[#11171E] border border-[#263544] w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Modal Top Banner */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#212E3B] bg-[#0D1319]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-950 flex items-center justify-center border border-emerald-500/40 text-emerald-300">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>{lang === 'bn' ? 'নতুন আমানত বক্স ও গচ্ছিত স্বর্ণ বিনিয়োগ এন্টরি' : 'New Box & Gold Collateral Loan Entry'}</span>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/80 border border-emerald-800/80 px-2 py-0.5 rounded">
                  {txnId}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {lang === 'bn' ? 'গ্রাহকের তথ্য, গচ্ছিত স্বর্ণালংকার, ভল্ট বক্স ও ১২ মাসের ঋণ শিডিউল' : 'Customer info, pledged gold, vault box & 12-month schedule'}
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

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6">
          {formError && (
            <div className="p-3 bg-rose-950/70 border border-rose-700/80 rounded-xl flex items-center justify-between text-xs text-rose-200">
              <span>{formError}</span>
              <button
                type="button"
                onClick={() => setFormError(null)}
                className="text-rose-300 hover:text-white px-1.5"
              >
                ✕
              </button>
            </div>
          )}

          {/* Section 1: Customer & Reference Information */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
              <span>{lang === 'bn' ? '১. গ্রাহক ও রেফারেন্স ব্যক্তির তথ্য' : '1. Customer & Reference Details'}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'গ্রাহকের নাম *' : 'Customer Name *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={lang === 'bn' ? 'যেমন: হাজী আব্দুল জলিল' : 'e.g. Md. Abdul Jalil'}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full bg-[#0A0F14] border border-[#223140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'মোবাইল নম্বর (SMS / WhatsApp) *' : 'Mobile Number *'}
                </label>
                <input
                  type="tel"
                  required
                  placeholder="01712345678"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full bg-[#0A0F14] border border-[#223140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'গ্রাহকের স্থায়ী/বর্তমান ঠিকানা' : 'Customer Address'}
                </label>
                <input
                  type="text"
                  placeholder={lang === 'bn' ? 'যেমন: বগলাবাজার, হবিগঞ্জ সদর' : 'Boglabazar, Habiganj'}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  className="w-full bg-[#0A0F14] border border-[#223140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  {lang === 'bn' ? 'রেফারেন্স ব্যক্তির নাম (ঐচ্ছিক)' : 'Reference Person Name'}
                </label>
                <input
                  type="text"
                  placeholder={lang === 'bn' ? 'যেমন: স্বপন কুমার দে' : 'Reference Name'}
                  value={referenceName}
                  onChange={(e) => setReferenceName(e.target.value)}
                  className="w-full bg-[#0A0F14] border border-[#223140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  {lang === 'bn' ? 'রেফারেন্স ব্যক্তির মোবাইল' : 'Reference Mobile'}
                </label>
                <input
                  type="tel"
                  placeholder="018XXXXXXXX"
                  value={referencePhone}
                  onChange={(e) => setReferencePhone(e.target.value)}
                  className="w-full bg-[#0A0F14] border border-[#223140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  {lang === 'bn' ? 'স্বয়ংক্রিয় Customer ID' : 'Generated Customer ID'}
                </label>
                <input
                  type="text"
                  readOnly
                  value={customerId}
                  className="w-full bg-[#151E27] border border-[#223140] text-slate-400 rounded-lg px-3 py-2 text-xs font-mono cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Collateral Gold Details & Traditional Weight Units */}
          <div className="space-y-3 pt-3 border-t border-[#1C2834]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                <span>{lang === 'bn' ? '২. গচ্ছিত স্বর্ণালংকারের পূর্ণাঙ্গ বিবরণ ও ওজন' : '2. Collateral Gold Details & Weight'}</span>
              </h3>
              <span className="text-[11px] text-slate-400">
                {lang === 'bn' ? '১ ভরি = ১৬ আনা = ৯৬ রতি = ৯৬০ পয়েন্ট = ১১.৬৬৪ গ্রাম' : '1 Bhori = 16 Ana = 96 Rati = 960 Point = 11.664 g'}
              </span>
            </div>

            {/* Karat, Vault Box & Pieces */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'স্বর্ণের ক্যারেট মান *' : 'Gold Karat *'}
                </label>
                <select
                  value={karat}
                  onChange={(e) => setKarat(e.target.value as GoldKarat)}
                  className="w-full bg-[#0A0F14] border border-[#223140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-100"
                >
                  <option value="22K">২২ ক্যারেট (22K) - ৳১,৩৮,৫০০/ভরি</option>
                  <option value="21K">২১ ক্যারেট (21K) - ৳১,৩২,২০০/ভরি</option>
                  <option value="18K">১৮ ক্যারেট (18K) - ৳১,১৩,৩০০/ভরি</option>
                  <option value="Traditional">সনাতন পদ্ধতি - ৳৯৩,৫০০/ভরি</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'লকার বক্স নং *' : 'Vault Box No *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={lang === 'bn' ? 'যেমন: বক্স #A-15' : 'Box #A-15'}
                  value={vaultBoxNumber}
                  onChange={(e) => setVaultBoxNumber(e.target.value)}
                  className="w-full bg-[#0A0F14] border border-[#223140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'মোট পিস সংখ্যা *' : 'Pieces Count *'}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={piecesCount}
                  onChange={(e) => setPiecesCount(parseInt(e.target.value, 10) || 1)}
                  className="w-full bg-[#0A0F14] border border-[#223140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-100 font-mono"
                />
              </div>
            </div>

            {/* Weight inputs: Traditional (Bhori, Ana, Rati, Point) AND Metric (Grams) */}
            <div className="p-4 bg-[#0A0F14] border border-[#1E2C3A] rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  {lang === 'bn' ? 'ওজন নির্ধারণ (ভরি-আনা-রতি-পয়েন্ট অথবা গ্রাম)' : 'Weight Measurement (Traditional & Grams)'}
                </span>
                <span className="text-xs text-emerald-400 font-mono font-medium">
                  {formatWeightString({ bhori, ana, rati, point, grams }, lang)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {lang === 'bn' ? 'ভরি (Bhori)' : 'Bhori'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={bhori}
                    onChange={(e) => handleTraditionalChange('bhori', parseFloat(e.target.value))}
                    className="w-full bg-[#131B23] border border-[#253444] focus:border-emerald-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {lang === 'bn' ? 'আনা (Ana 0-15)' : 'Ana (0-15)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    step={1}
                    value={ana}
                    onChange={(e) => handleTraditionalChange('ana', parseFloat(e.target.value))}
                    className="w-full bg-[#131B23] border border-[#253444] focus:border-emerald-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {lang === 'bn' ? 'রতি (Rati 0-5)' : 'Rati (0-5)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    step={1}
                    value={rati}
                    onChange={(e) => handleTraditionalChange('rati', parseFloat(e.target.value))}
                    className="w-full bg-[#131B23] border border-[#253444] focus:border-emerald-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {lang === 'bn' ? 'পয়েন্ট (Point 0-9)' : 'Point (0-9)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={9}
                    step={1}
                    value={point}
                    onChange={(e) => handleTraditionalChange('point', parseFloat(e.target.value))}
                    className="w-full bg-[#131B23] border border-[#253444] focus:border-emerald-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[11px] text-amber-400 font-semibold mb-1">
                    {lang === 'bn' ? 'মেট্রিক গ্রাম (Grams)' : 'Grams (Metric)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={grams}
                    onChange={(e) => handleGramsChange(parseFloat(e.target.value))}
                    className="w-full bg-[#131B23] border border-amber-600/40 focus:border-amber-400 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs text-amber-300 font-mono font-bold"
                  />
                </div>
              </div>

              {/* Item Description */}
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'গচ্ছিত অলংকারের পুঙ্খানুপুঙ্খ বিবরণ' : 'Detailed Item Description'}
                </label>
                <input
                  type="text"
                  placeholder={lang === 'bn' ? 'যেমন: ১টি সলিড নেকলেস, ২ জোড়া কানের দুল ও ১টি চুড়ি' : 'e.g. 1 Gold necklace, 2 pairs earrings and 1 bangle'}
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  className="w-full bg-[#131B23] border border-[#253444] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-100"
                />
              </div>

              {/* Market Value Tag */}
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-slate-400">
                  {lang === 'bn' ? 'স্বর্ণের বর্তমান আনুমানিক বাজারমূল্য:' : 'Estimated Market Value:'}
                </span>
                <span className="font-mono font-bold text-amber-400 text-sm">
                  {formatBDT(calculatedMarketValue, lang)}
                </span>
              </div>
            </div>

            {/* Photo Uploads for Gold Collateral AND Cash Voucher */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              {/* Photo 1: Gold Collateral */}
              <div className="p-3 bg-[#0D141B] border border-[#1E2B38] rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-emerald-400" />
                    <span>{lang === 'bn' ? 'গচ্ছিত স্বর্ণের ছবি' : 'Collateral Gold Photo'}</span>
                  </label>
                  <label className="text-[11px] text-emerald-400 hover:underline cursor-pointer">
                    {lang === 'bn' ? 'ছবি পরিবর্তন' : 'Change Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => handleImageUpload(e, 'gold')}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="relative w-full h-32 rounded-lg overflow-hidden border border-[#243342] bg-[#070B0E]">
                  {goldPhotoUrl ? (
                    <img
                      src={goldPhotoUrl}
                      alt="Gold Collateral"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-slate-500 text-xs">
                      <Camera className="w-6 h-6 mb-1 text-slate-600" />
                      <span>{lang === 'bn' ? 'ছবি যুক্ত নেই' : 'No photo attached'}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Photo 2: Cash Voucher / Customer Photo */}
              <div className="p-3 bg-[#0D141B] border border-[#1E2B38] rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-emerald-400" />
                    <span>{lang === 'bn' ? 'প্রদত্ত টাকা / ভাউচারের ছবি' : 'Disbursed Cash / Voucher'}</span>
                  </label>
                  <label className="text-[11px] text-emerald-400 hover:underline cursor-pointer">
                    {lang === 'bn' ? 'ছবি পরিবর্তন' : 'Change Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => handleImageUpload(e, 'cash')}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="relative w-full h-32 rounded-lg overflow-hidden border border-[#243342] bg-[#070B0E]">
                  {cashPhotoUrl ? (
                    <img
                      src={cashPhotoUrl}
                      alt="Disbursed Cash Voucher"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-slate-500 text-xs">
                      <Camera className="w-6 h-6 mb-1 text-slate-600" />
                      <span>{lang === 'bn' ? 'ছবি যুক্ত নেই' : 'No photo attached'}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Financials & 12-Month Profit Terms */}
          <div className="space-y-3 pt-3 border-t border-[#1C2834]">
            <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
              <span>{lang === 'bn' ? '৩. আর্থিক চুক্তি ও ১২ মাসের মুনাফা হিসাব' : '3. Financial Terms & 12-Month Profit'}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'বিনিয়োগকৃত মূল টাকার পরিমাণ (টাকা) *' : 'Invested Principal Amount (BDT) *'}
                </label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  required
                  value={principalAmount}
                  onChange={(e) => setPrincipalAmount(parseFloat(e.target.value) || 0)}
                  className="w-full bg-[#0A0F14] border border-[#223140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs sm:text-sm text-emerald-400 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'মাসিক মুনাফার হার (% প্রতি মাস)' : 'Monthly Profit Rate (% / Month)'}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={0.5}
                    max={10}
                    step={0.1}
                    value={monthlyProfitRate}
                    onChange={(e) => setMonthlyProfitRate(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#0A0F14] border border-[#223140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-100 font-mono"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono">%</span>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'নির্ধারিত মাসিক মুনাফা' : 'Monthly Scheduled Profit'}
                </label>
                <div className="w-full bg-[#151E27] border border-[#223140] rounded-lg px-3 py-2 text-xs sm:text-sm text-white font-mono font-bold">
                  {formatBDT(monthlyProfitAmount, lang)} / {lang === 'bn' ? 'মাস' : 'mo'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'বিনিয়োগ শুরু / জমার তারিখ' : 'Investment Date'}
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-[#0A0F14] border border-[#223140] focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs text-[#389BFF] font-semibold font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  {lang === 'bn' ? 'চুক্তির মেয়াদ' : 'Contract Tenor'}
                </label>
                <div className="w-full bg-[#151E27] border border-[#223140] rounded-lg px-3 py-2 text-xs text-slate-300 font-mono">
                  {lang === 'bn' ? '১২ মাস (স্বয়ংক্রিয় ১২ মাসের লেজার প্রযোজ্য)' : '12 Months (Auto 12-Month Ledger Applied)'}
                </div>
              </div>
            </div>

            {/* Notification Dispatch Checkbox */}
            <div className="p-3 bg-emerald-950/40 border border-emerald-800/60 rounded-xl flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={autoSendNotification}
                  onChange={(e) => setAutoSendNotification(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                />
                <span>
                  {lang === 'bn' 
                    ? 'সংরক্ষণ করার পর গ্রাহকের নম্বরে সরাসরি WhatsApp / SMS ডিজিটাল রসিদ পাঠান' 
                    : 'Dispatch digital receipt via WhatsApp / SMS immediately after saving'}
                </span>
              </label>
            </div>
          </div>

          {/* Modal Submit Footer */}
          <div className="flex items-center justify-between pt-4 border-t border-[#202C38]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold text-slate-400 hover:text-white rounded-lg hover:bg-[#1A2531] transition-colors"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>

            <button
              type="submit"
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold text-xs sm:text-sm px-6 py-2.5 rounded-lg shadow-lg shadow-emerald-950/60 transition-all cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{lang === 'bn' ? 'বক্স এন্ট্রি সেভ করুন' : 'Save Box Loan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
