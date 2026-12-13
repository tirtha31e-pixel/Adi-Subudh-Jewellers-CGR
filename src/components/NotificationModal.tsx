import React, { useState, useEffect } from 'react';
import { X, Send, Copy, Check, MessageSquare, Phone, Clock, FileText, CheckCircle2, ExternalLink } from 'lucide-react';
import { BoxLoan, NotificationType, NotificationChannel, NotificationLog, Language } from '../types';
import { generateNotificationMessage, buildWhatsAppLink, buildSmsLink } from '../utils/notificationTemplates';
import { storageService } from '../services/storage';
import { openSafeExternalMessagingLink, sanitizeText } from '../utils/security';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  loan: BoxLoan | null;
  initialType?: NotificationType;
  options?: {
    monthIndex?: number;
    amountPaid?: number;
    receiptNo?: string;
    monthsDueCount?: number;
    totalDueAmount?: number;
  };
  lang: Language;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  isOpen,
  onClose,
  loan,
  initialType = 'due_reminder',
  options,
  lang,
}) => {
  const [channel, setChannel] = useState<NotificationChannel>('whatsapp');
  const [type, setType] = useState<NotificationType>(initialType);
  const [customText, setCustomText] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [sendSuccess, setSendSuccess] = useState<boolean>(false);

  useEffect(() => {
    if (loan) {
      setType(initialType);
      const generated = generateNotificationMessage(loan, initialType, options);
      setCustomText(generated);
      setCopied(false);
      setSendSuccess(false);
    }
  }, [loan, initialType, options]);

  if (!isOpen || !loan) return null;

  const handleTypeChange = (newType: NotificationType) => {
    setType(newType);
    const msg = generateNotificationMessage(loan, newType, options);
    setCustomText(msg);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(customText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSend = () => {
    const safeMessage = sanitizeText(customText, 2000);
    // 1. Record in local storage log
    const log: NotificationLog = {
      id: `NOTIF-${Date.now()}`,
      txnId: loan.id,
      customerName: loan.customerName,
      customerPhone: loan.customerPhone,
      channel,
      type,
      message: safeMessage,
      timestamp: new Date().toLocaleString('bn-BD', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
      status: 'sent',
    };
    storageService.logNotification(log);

    // 2. Open validated external protocol link safely with noopener,noreferrer
    if (channel === 'whatsapp') {
      const url = buildWhatsAppLink(loan.customerPhone, safeMessage);
      openSafeExternalMessagingLink(url, true);
    } else {
      const url = buildSmsLink(loan.customerPhone, safeMessage);
      openSafeExternalMessagingLink(url, false);
    }

    setSendSuccess(true);
    setTimeout(() => {
      setSendSuccess(false);
    }, 4000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-[#121921] border border-[#263544] w-full max-w-2xl rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#202C38] bg-[#0E141B]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-950 border border-emerald-800/80 flex items-center justify-center text-emerald-400">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {lang === 'bn' ? 'ডিজিটাল নোটিফিকেশন ও এসএমএস মডিউল' : 'Digital Notification & SMS Module'}
              </h3>
              <p className="text-xs text-slate-400">
                {lang === 'bn' ? 'গ্রাহক:' : 'Customer:'} {loan.customerName} ({loan.customerPhone}) · {loan.collateral.vaultBoxNumber}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-[#1A2430] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Channel Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              {lang === 'bn' ? 'প্রেরণ মাধ্যম নির্বাচন করুন' : 'Select Dispatch Channel'}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setChannel('whatsapp')}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold border transition-all ${
                  channel === 'whatsapp'
                    ? 'bg-emerald-950/70 border-emerald-500 text-emerald-300 shadow-sm shadow-emerald-950'
                    : 'bg-[#151E28] border-[#243342] text-slate-400 hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>WhatsApp (হোয়াটসঅ্যাপ)</span>
              </button>

              <button
                type="button"
                onClick={() => setChannel('sms')}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold border transition-all ${
                  channel === 'sms'
                    ? 'bg-sky-950/70 border-sky-500 text-sky-300 shadow-sm shadow-sky-950'
                    : 'bg-[#151E28] border-[#243342] text-slate-400 hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                <div className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                <span>Mobile SMS (সাধারণ এসএমএস)</span>
              </button>
            </div>
          </div>

          {/* Template Tabs */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              {lang === 'bn' ? 'মেসেজ টেমপ্লেট' : 'Message Template'}
            </label>
            <div className="flex flex-wrap gap-1.5 p-1 bg-[#0D131A] rounded-lg border border-[#1E2B38]">
              <button
                type="button"
                onClick={() => handleTypeChange('new_loan_receipt')}
                className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                  type === 'new_loan_receipt'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {lang === 'bn' ? '১. নতুন বক্স রসিদ' : '1. New Box Receipt'}
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('monthly_payment_receipt')}
                className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                  type === 'monthly_payment_receipt'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {lang === 'bn' ? '২. কিস্তি জমার রসিদ' : '2. Payment Receipt'}
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('due_reminder')}
                className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                  type === 'due_reminder'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {lang === 'bn' ? '৩. বকেয়া তাগাদা (Due)' : '3. Due Reminder'}
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('release_certificate')}
                className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                  type === 'release_certificate'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {lang === 'bn' ? '৪. স্বর্ণ খালাস ছাড়পত্র' : '4. Release Certificate'}
              </button>
            </div>
          </div>

          {/* Message Text Preview & Editor */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-slate-400">
                {lang === 'bn' ? 'বার্তা প্রিভিউ ও কাস্টমাইজেশন:' : 'Message Preview & Customization:'}
              </span>
              <span className="text-xs font-mono text-slate-500">
                {customText.length} {lang === 'bn' ? 'অক্ষর' : 'characters'}
              </span>
            </div>
            <div className="relative">
              <textarea
                rows={9}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                className="w-full bg-[#0A0F14] border border-[#202E3C] focus:border-emerald-500 focus:outline-none rounded-lg p-3.5 text-xs sm:text-sm font-sans text-slate-200 leading-relaxed transition-colors resize-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="absolute top-2.5 right-2.5 flex items-center gap-1 bg-[#16212B] hover:bg-[#202E3C] border border-[#2D3E50] text-slate-300 text-xs px-2.5 py-1 rounded transition-colors"
                title="Copy Text"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400 font-semibold">{lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Status feedback banner if just sent */}
          {sendSuccess && (
            <div className="flex items-center gap-2 p-3 bg-emerald-950/60 border border-emerald-800/80 rounded-lg text-xs text-emerald-300 animate-in fade-in duration-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn' 
                  ? `বার্তা সফলভাবে প্রেরিত ও সিস্টেমে লগ হিসেবে সংরক্ষিত হয়েছে (${channel.toUpperCase()})!` 
                  : `Notification dispatched and logged to system history (${channel.toUpperCase()})!`}
              </span>
            </div>
          )}

          {/* Customer target contact info summary */}
          <div className="p-3 bg-[#0D141C] border border-[#1C2733] rounded-lg flex items-center justify-between text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              <span>{lang === 'bn' ? 'প্রাপক মোবাইল নম্বর:' : 'Recipient Mobile:'}</span>
              <span className="font-mono font-bold text-white">{loan.customerPhone}</span>
            </div>
            <span className="text-slate-500 font-mono text-[11px]">{loan.id}</span>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#202C38] bg-[#0E141B]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white rounded-lg hover:bg-[#1A2430] transition-colors"
          >
            {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-300 bg-[#16212B] hover:bg-[#202E3C] border border-[#2D3E50] rounded-lg transition-colors"
            >
              <Copy className="w-4 h-4" />
              <span>{copied ? (lang === 'bn' ? 'কপি সম্পন্ন' : 'Copied') : (lang === 'bn' ? 'মেসেজ কপি' : 'Copy Message')}</span>
            </button>

            <button
              type="button"
              onClick={handleSend}
              className={`flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-lg text-white shadow-lg transition-all ${
                channel === 'whatsapp'
                  ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-950/60'
                  : 'bg-sky-600 hover:bg-sky-500 shadow-sky-950/60'
              }`}
            >
              <Send className="w-4 h-4" />
              <span>
                {channel === 'whatsapp'
                  ? (lang === 'bn' ? 'হোয়াটসঅ্যাপে পাঠান' : 'Send via WhatsApp')
                  : (lang === 'bn' ? 'এসএমএস পাঠান' : 'Send via SMS')}
              </span>
              <ExternalLink className="w-3.5 h-3.5 opacity-70" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
