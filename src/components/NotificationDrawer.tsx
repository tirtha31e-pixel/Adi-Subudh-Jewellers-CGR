import React, { useState } from 'react';
import { X, Bell, MessageSquare, Copy, Check, ExternalLink, Filter, Trash2, Phone } from 'lucide-react';
import { NotificationLog, Language } from '../types';
import { storageService } from '../services/storage';
import { buildWhatsAppLink, buildSmsLink } from '../utils/notificationTemplates';
import { openSafeExternalMessagingLink } from '../utils/security';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  lang,
}) => {
  const [logs, setLogs] = useState<NotificationLog[]>(() => storageService.getNotifications());
  const [channelFilter, setChannelFilter] = useState<'all' | 'whatsapp' | 'sms'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const refreshLogs = () => {
    setLogs(storageService.getNotifications());
  };

  const filteredLogs = logs.filter(log => {
    if (channelFilter === 'all') return true;
    return log.channel === channelFilter;
  });

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleResend = (log: NotificationLog) => {
    if (log.channel === 'whatsapp') {
      openSafeExternalMessagingLink(buildWhatsAppLink(log.customerPhone, log.message), true);
    } else {
      openSafeExternalMessagingLink(buildSmsLink(log.customerPhone, log.message), false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-[#10161D] border-l border-[#243342] w-full max-w-lg h-full shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E2B38] bg-[#0C1218]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-950 border border-emerald-800/80 flex items-center justify-center text-emerald-400">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                {lang === 'bn' ? 'নোটিফিকেশন ও মেসেজ লগ' : 'Notifications & Message Log'}
              </h3>
              <p className="text-xs text-slate-400">
                {lang === 'bn' ? 'প্রেরিত রসিদ ও রিমাইন্ডারের হিস্ট্রি' : 'History of sent receipts & reminders'}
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

        {/* Filter Bar */}
        <div className="px-5 py-3 border-b border-[#1B2734] bg-[#0E151D] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setChannelFilter('all')}
              className={`text-xs px-2.5 py-1 rounded-md font-medium transition-colors ${
                channelFilter === 'all'
                  ? 'bg-slate-200 text-slate-900 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {lang === 'bn' ? 'সকল' : 'All'} ({logs.length})
            </button>
            <button
              onClick={() => setChannelFilter('whatsapp')}
              className={`text-xs px-2.5 py-1 rounded-md font-medium transition-colors ${
                channelFilter === 'whatsapp'
                  ? 'bg-emerald-600 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              WhatsApp
            </button>
            <button
              onClick={() => setChannelFilter('sms')}
              className={`text-xs px-2.5 py-1 rounded-md font-medium transition-colors ${
                channelFilter === 'sms'
                  ? 'bg-sky-600 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              SMS
            </button>
          </div>

          <button
            onClick={refreshLogs}
            className="text-xs text-slate-400 hover:text-emerald-400 flex items-center gap-1"
          >
            {lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
          </button>
        </div>

        {/* Message Log List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredLogs.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs">
              {lang === 'bn' ? 'কোনো মেসেজ লগ পাওয়া যায়নি' : 'No notification logs found'}
            </div>
          ) : (
            filteredLogs.map(log => (
              <div
                key={log.id}
                className="p-3.5 bg-[#141C25] border border-[#223140] rounded-xl hover:border-[#2C3E52] transition-colors space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        log.channel === 'whatsapp'
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/60'
                          : 'bg-sky-950 text-sky-400 border border-sky-800/60'
                      }`}
                    >
                      {log.channel}
                    </span>
                    <span className="font-semibold text-white">{log.customerName}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">{log.timestamp}</span>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Phone className="w-3 h-3 text-slate-500" />
                  <span className="font-mono text-slate-300">{log.customerPhone}</span>
                  <span>·</span>
                  <span className="font-mono text-slate-400">{log.txnId}</span>
                </div>

                <p className="text-xs text-slate-300 line-clamp-3 bg-[#0C1218] p-2 rounded-lg font-sans border border-[#1A2530] leading-relaxed whitespace-pre-line">
                  {log.message}
                </p>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    onClick={() => handleCopy(log.id, log.message)}
                    className="flex items-center gap-1 text-slate-400 hover:text-white transition-colors"
                  >
                    {copiedId === log.id ? (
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

                  <button
                    onClick={() => handleResend(log)}
                    className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium transition-colors"
                  >
                    <span>{lang === 'bn' ? 'পুনরায় পাঠান' : 'Re-send'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
