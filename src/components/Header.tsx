import React, { useRef, useState } from 'react';
import { Search, Plus, Bell, RefreshCw, Sparkles, Scale, Wallet, FileSpreadsheet, Lock } from 'lucide-react';
import { Language, BoxLoan } from '../types';
import { formatBDT, toBengaliNumber } from '../utils/numberConverter';
import { GOLD_RATES_PER_BHORI } from '../utils/goldMath';

interface HeaderProps {
  lang: Language;
  onToggleLang: () => void;
  onOpenNewLoanModal: () => void;
  onOpenNotifications: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  activeLoansCount: number;
  todayCash: number;
  unreadNotifsCount: number;
  onResetData: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  onToggleLang,
  onOpenNewLoanModal,
  onOpenNotifications,
  searchQuery,
  onSearchChange,
  activeLoansCount,
  todayCash,
  unreadNotifsCount,
  onResetData,
}) => {
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const showInputField = isSearchExpanded || searchQuery.length > 0;
  return (
    <header className="sticky top-0 z-30 bg-[#0E1318]/95 backdrop-blur-md border-b border-[#1E2730] px-4 lg:px-8 py-3 transition-colors">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        {/* Left: Brand Identity */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-600 to-emerald-950 flex items-center justify-center border border-emerald-500/30 shadow-sm shrink-0">
              <Scale className="w-5 h-5 text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg lg:text-xl font-bold tracking-tight text-white flex items-center gap-2">
                  <span>{lang === 'bn' ? 'আদি সুবোধ জুয়েলার্স' : 'Adi Subudh Jewellers'}</span>
                  <span className="text-xs font-medium text-teal-300 bg-teal-950/30 backdrop-blur-xs border border-amber-400/75 hover:border-amber-300 hover:bg-amber-400/10 px-2 py-0.5 rounded text-nowrap transition-colors shadow-[0_0_8px_rgba(251,191,36,0.12)]">
                    {lang === 'bn' ? 'হবিগঞ্জ' : 'Habiganj'}
                  </span>
                </h1>
              </div>
              <p className="text-xs text-[#389BFF] font-medium hidden sm:block">
                {lang === 'bn' 
                  ? 'বিনিয়োগ, ওজন ও মুনাফা. ১২ মাসের লেজার. ক্যাশবুক.' 
                  : 'Investment, Weight & Revenue. 12-Month Ledger. Cashbook.'}
              </p>
            </div>
          </div>

          {/* Mobile Right Quick Action */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              onClick={onToggleLang}
              className="text-xs font-medium px-2 py-1 rounded bg-[#18212A] border border-[#263442] text-slate-300 hover:text-white"
            >
              {lang === 'bn' ? 'English' : 'বাংলা'}
            </button>
            <button
              onClick={onOpenNewLoanModal}
              className="p-2 bg-teal-950/30 backdrop-blur-xs border border-teal-400/75 hover:bg-teal-500/20 hover:border-teal-300 text-amber-300 hover:text-amber-200 rounded-lg transition-all cursor-pointer"
              title={lang === 'bn' ? 'নতুন আমানত বক্স' : 'New Box Loan'}
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center: Icon-Only Search Box (Gold icon + Teal outline, expands cleanly on click/⌘K) */}
        <div className="flex items-center justify-end md:justify-center">
          <div
            onClick={() => {
              setIsSearchExpanded(true);
              requestAnimationFrame(() => searchInputRef.current?.focus());
            }}
            className={`relative flex items-center bg-teal-950/25 border border-teal-400/75 hover:border-teal-300 focus-within:border-teal-300 rounded-lg transition-all duration-150 cursor-pointer ${
              showInputField ? 'w-56 sm:w-64 px-2.5 py-2 gap-2' : 'w-9 h-9 justify-center'
            }`}
            title={lang === 'bn' ? 'খুঁজুন (⌘K)' : 'Search (⌘K)'}
          >
            <Search className="w-4 h-4 text-amber-300 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              aria-label={lang === 'bn' ? 'খুঁজুন' : 'Search'}
              value={searchQuery}
              onFocus={() => setIsSearchExpanded(true)}
              onBlur={() => {
                if (!searchQuery) setIsSearchExpanded(false);
              }}
              onChange={(e) => onSearchChange(e.target.value)}
              className={`bg-transparent border-none focus:outline-none text-sm text-slate-100 transition-all ${
                showInputField ? 'w-full opacity-100' : 'w-0 opacity-0 pointer-events-none absolute'
              }`}
            />
          </div>
        </div>

        {/* Right Zone: Status Info, Language Switcher & Primary Action */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {/* Market Gold Rate Tag */}
          <div className="hidden xl:flex items-center gap-2 bg-[#141B22] border border-[#222E3A] px-3 py-1.5 rounded-lg text-xs">
            <span className="text-amber-400 font-medium">২২K স্বর্ণ:</span>
            <span className="text-slate-200 font-mono font-semibold">
              {formatBDT(GOLD_RATES_PER_BHORI['22K'], lang)}/ভরি
            </span>
          </div>

          {/* Active Vault Boxes Counter */}
          <div className="flex items-center gap-1.5 bg-teal-950/25 border border-amber-400/55 hover:border-amber-300/80 px-2.5 py-1.5 rounded-lg text-xs text-slate-300 transition-colors">
            <Lock className="w-3.5 h-3.5 text-teal-300" />
            <span>{lang === 'bn' ? 'সক্রিয় আমানত বক্স:' : 'Active Boxes:'}</span>
            <span className="font-mono font-bold text-teal-300">
              {lang === 'bn' ? toBengaliNumber(activeLoansCount) : activeLoansCount}
            </span>
          </div>

          {/* Notifications Center */}
          <button
            onClick={onOpenNotifications}
            className="relative p-2 bg-teal-950/25 hover:bg-amber-400/10 border border-amber-400/50 hover:border-amber-300 text-teal-300 hover:text-teal-200 rounded-lg transition-colors cursor-pointer"
            title={lang === 'bn' ? 'নোটিফিকেশন ও মেসেজ লগ' : 'Notifications & Message Log'}
          >
            <Bell className="w-4 h-4 text-teal-300" />
            {unreadNotifsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 text-black font-mono font-bold text-[10px] rounded-full flex items-center justify-center">
                {unreadNotifsCount}
              </span>
            )}
          </button>

          {/* Language Toggle */}
          <button
            onClick={onToggleLang}
            className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-[#141B22] border border-[#24313E] text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
          >
            {lang === 'bn' ? 'English' : 'বাংলা'}
          </button>

          {/* Primary CTA: New Gold Collateral Box Loan */}
          <button
            onClick={onOpenNewLoanModal}
            className="flex items-center gap-1.5 bg-teal-950/30 backdrop-blur-xs border border-teal-400/75 hover:bg-teal-500/20 hover:border-teal-300 active:bg-teal-500/30 text-amber-300 hover:text-amber-200 text-xs font-semibold px-3.5 py-2 rounded-lg shadow-sm shadow-teal-950/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 text-amber-300" />
            <span>{lang === 'bn' ? 'নতুন আমানত বক্স জমা' : 'New Box Entry'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
