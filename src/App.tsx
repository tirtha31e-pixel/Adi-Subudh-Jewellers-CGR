import React, { useState, useEffect } from 'react';
import { 
  Scale, 
  Wallet, 
  Calendar, 
  BarChart3, 
  Coins, 
  Plus, 
  History, 
  Bell, 
  Lock, 
  Unlock, 
  CheckCircle2, 
  AlertCircle,
  FileSpreadsheet
} from 'lucide-react';
import { BoxLoan, DaySheetEntry, Language, NotificationType } from './types';
import { storageService } from './services/storage';
import { Header } from './components/Header';
import { BoxListView } from './components/BoxListView';
import { DaySheetView } from './components/DaySheetView';
import { ReportsView } from './components/ReportsView';
import { BoxLoanFormModal } from './components/BoxLoanFormModal';
import { LedgerDetailModal } from './components/LedgerDetailModal';
import { ReleaseSummaryModal } from './components/ReleaseSummaryModal';
import { NotificationModal } from './components/NotificationModal';
import { NotificationDrawer } from './components/NotificationDrawer';
import { PrintableMemo } from './components/PrintableMemo';
import { XLImageViewerModal, XLImagePayload } from './components/XLImageViewerModal';
import { formatBDT, toBengaliNumber } from './utils/numberConverter';
import { GOLD_RATES_PER_BHORI } from './utils/goldMath';

export default function App() {
  const [lang, setLang] = useState<Language>('bn');
  const [activeTab, setActiveTab] = useState<'loans' | 'daysheet' | 'reports'>('loans');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Domain Data State
  const [loans, setLoans] = useState<BoxLoan[]>([]);
  const [daySheetEntries, setDaySheetEntries] = useState<DaySheetEntry[]>([]);

  // Modals State
  const [isNewLoanOpen, setIsNewLoanOpen] = useState<boolean>(false);
  const [selectedLoanForLedger, setSelectedLoanForLedger] = useState<BoxLoan | null>(null);
  const [selectedLoanForRelease, setSelectedLoanForRelease] = useState<BoxLoan | null>(null);
  const [selectedLoanForMemo, setSelectedLoanForMemo] = useState<BoxLoan | null>(null);
  const [xlImagePayload, setXlImagePayload] = useState<XLImagePayload | null>(null);

  // Notification Modal State
  const [notifModalOpen, setNotifModalOpen] = useState<boolean>(false);
  const [notifLoan, setNotifLoan] = useState<BoxLoan | null>(null);
  const [notifType, setNotifType] = useState<NotificationType>('due_reminder');
  const [notifOptions, setNotifOptions] = useState<any>(undefined);
  const [isNotifDrawerOpen, setIsNotifDrawerOpen] = useState<boolean>(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false);

  const reloadStoredData = () => {
    setLoans(storageService.getLoans());
    setDaySheetEntries(storageService.getDaySheetEntries());
  };

  // Run integrity & security health check on initial load, then hydrate state
  useEffect(() => {
    storageService.verifyAndRepairHealth();
    reloadStoredData();
  }, []);

  // Keyboard shortcut listener (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        const searchInput = document.querySelector('input[type="text"]') as HTMLInputElement | null;
        searchInput?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Handler: Add new loan
  const handleSaveLoan = (newLoan: BoxLoan, sendNotification: boolean) => {
    storageService.addLoan(newLoan);
    setLoans(storageService.getLoans());

    // Record disbursement in today's day-sheet
    storageService.addDaySheetEntry({
      id: `DSE-${Date.now()}-DISB`,
      date: newLoan.startDate,
      type: 'expense_loan_disbursement',
      category: 'নতুন বক্স ঋণ প্রদান',
      amount: newLoan.principalAmount,
      description: `বক্স #${newLoan.id} (${newLoan.collateral.vaultBoxNumber}) - ${newLoan.customerName} কে ঋণ প্রদান`,
      paymentMethod: 'cash',
      referenceTxnId: newLoan.id,
      referenceCustomerName: newLoan.customerName,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    setDaySheetEntries(storageService.getDaySheetEntries());

    setIsNewLoanOpen(false);

    if (sendNotification) {
      setNotifLoan(newLoan);
      setNotifType('new_loan_receipt');
      setNotifOptions(undefined);
      setNotifModalOpen(true);
    }
  };

  // Handler: Update loan (e.g. from ledger payment)
  const handleUpdateLoan = (updatedLoan: BoxLoan) => {
    storageService.updateLoan(updatedLoan);
    setLoans(storageService.getLoans());
    setDaySheetEntries(storageService.getDaySheetEntries());
    setSelectedLoanForLedger(updatedLoan);
  };

  // Handler: Confirm release & settlement
  const handleConfirmRelease = (updatedLoan: BoxLoan, printMemo: boolean, sendNotification: boolean) => {
    storageService.updateLoan(updatedLoan);
    setLoans(storageService.getLoans());
    setDaySheetEntries(storageService.getDaySheetEntries());
    setSelectedLoanForRelease(null);

    if (printMemo) {
      setSelectedLoanForMemo(updatedLoan);
    }

    if (sendNotification) {
      setNotifLoan(updatedLoan);
      setNotifType('release_certificate');
      setNotifOptions(undefined);
      setNotifModalOpen(true);
    }
  };

  // Handler: Add custom day-sheet entry
  const handleAddDaySheetEntry = (entry: DaySheetEntry) => {
    storageService.addDaySheetEntry(entry);
    setDaySheetEntries(storageService.getDaySheetEntries());
  };

  // Handler: Open confirmation dialog for resetting sample data
  const handleResetData = () => {
    setIsResetConfirmOpen(true);
  };

  const confirmResetData = () => {
    storageService.resetToDefault();
    reloadStoredData();
    setIsResetConfirmOpen(false);
  };

  // Trigger notification modal helper
  const handleOpenNotification = (loan: BoxLoan, type: NotificationType, options?: any) => {
    setNotifLoan(loan);
    setNotifType(type);
    setNotifOptions(options);
    setNotifModalOpen(true);
  };

  // Quick Stats
  const activeLoansCount = loans.filter(l => l.status === 'active').length;
  const todayDate = new Date().toISOString().split('T')[0];
  const todayCash = storageService.getOpeningCash(todayDate);
  const unreadNotifsCount = storageService.getNotifications().length;

  return (
    <div className="min-h-screen bg-[#0A0E12] text-slate-100 flex flex-col font-sans selection:bg-emerald-500/20 selection:text-emerald-300">
      {/* Top Header */}
      <Header
        lang={lang}
        onToggleLang={() => setLang(lang === 'bn' ? 'en' : 'bn')}
        onOpenNewLoanModal={() => setIsNewLoanOpen(true)}
        onOpenNotifications={() => setIsNotifDrawerOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activeLoansCount={activeLoansCount}
        todayCash={todayCash}
        unreadNotifsCount={unreadNotifsCount}
        onResetData={handleResetData}
      />

      {/* Main Container Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-8 py-5 space-y-6">
        {/* Navigation Tabs Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#1E2B38] pb-3">
          <div className="flex items-center gap-1.5 p-1 bg-[#121922] border border-[#233344] rounded-xl overflow-x-auto">
            <button
              onClick={() => setActiveTab('loans')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'loans'
                  ? 'text-teal-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Scale className="w-4 h-4" />
              <span>{lang === 'bn' ? '১. স্বর্ণ আমানত ও বক্স হিসাব' : '1. Box & Gold Loans'}</span>
              <span className={`text-[11px] px-1.5 py-0.2 rounded font-mono bg-[#1C2734] ${
                activeTab === 'loans' ? 'text-teal-300' : 'text-slate-400'
              }`}>
                {toBengaliNumber(loans.length)}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('daysheet')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'daysheet'
                  ? 'text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{lang === 'bn' ? '২. ডেইলি ডে-শিট ও ক্যাশ খতিয়ান' : '2. Daily Cashbook'}</span>
            </button>

            <button
              onClick={() => setActiveTab('reports')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'reports'
                  ? 'text-[#389BFF]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>{lang === 'bn' ? '৩. রিপোর্ট ও অ্যানালিটিক্স' : '3. Financial Reports'}</span>
            </button>
          </div>

          {/* Quick Notice Badge */}
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 bg-[#121922] border border-[#202E3C] px-3 py-1.5 rounded-lg">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>
              {lang === 'bn' ? 'হবিগঞ্জ সদর শোরুম · ভল্ট সিকিউরড' : 'Habiganj Showroom · Vault Secured'}
            </span>
          </div>
        </div>

        {/* Tab 1: Box Loans Management */}
        {activeTab === 'loans' && (
          <BoxListView
            loans={loans}
            searchQuery={searchQuery}
            onOpenLedger={(loan) => setSelectedLoanForLedger(loan)}
            onOpenRelease={(loan) => setSelectedLoanForRelease(loan)}
            onOpenNotification={(loan, type) => handleOpenNotification(loan, type)}
            onOpenPrintMemo={(loan) => setSelectedLoanForMemo(loan)}
            onOpenXLImage={(payload) => setXlImagePayload(payload)}
            onReloadLoans={(reloaded) => setLoans(reloaded)}
            lang={lang}
          />
        )}

        {/* Tab 2: Daily Cashbook & Day-Sheet */}
        {activeTab === 'daysheet' && (
          <DaySheetView
            entries={daySheetEntries}
            onAddEntry={handleAddDaySheetEntry}
            lang={lang}
          />
        )}

        {/* Tab 3: Reports & Analytics */}
        {activeTab === 'reports' && (
          <ReportsView
            loans={loans}
            daySheetEntries={daySheetEntries}
            lang={lang}
            onDataReset={handleResetData}
            onDatabaseRestored={reloadStoredData}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1C2733] bg-[#0C1116] py-4 text-xs text-slate-500 text-center no-print">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            {lang === 'bn' 
              ? '© 2026 আদি সুবোধ জুয়েলার্স, হবিগঞ্জ সদর · সর্বস্বত্ব সংরক্ষিত' 
              : '© 2026 Adi Subudh Jewellers, Habiganj · All Rights Reserved'}
          </span>
          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <span>{lang === 'bn' ? 'বগলাবাজার, হবিগঞ্জ সদর' : 'Boglabazar, Habiganj'}</span>
            <span>·</span>
            <span>{lang === 'bn' ? 'অগ্নি ও সিন্দুক ভল্ট সিস্টেম' : 'Vault Security System'}</span>
          </div>
        </div>
      </footer>

      {/* Modal 1: New Loan Form */}
      <BoxLoanFormModal
        isOpen={isNewLoanOpen}
        onClose={() => setIsNewLoanOpen(false)}
        onSaveLoan={handleSaveLoan}
        lang={lang}
      />

      {/* Modal 2: 12-Month Schedule & Ledger Detail */}
      <LedgerDetailModal
        isOpen={selectedLoanForLedger !== null}
        onClose={() => setSelectedLoanForLedger(null)}
        loan={selectedLoanForLedger}
        onUpdateLoan={handleUpdateLoan}
        onOpenReleaseSummary={(loan) => setSelectedLoanForRelease(loan)}
        onOpenNotification={(loan, type, options) => handleOpenNotification(loan, type, options)}
        onOpenPrintMemo={(loan) => setSelectedLoanForMemo(loan)}
        lang={lang}
      />

      {/* Modal 3: Clear Release Summary & Settlement */}
      <ReleaseSummaryModal
        isOpen={selectedLoanForRelease !== null}
        onClose={() => setSelectedLoanForRelease(null)}
        loan={selectedLoanForRelease}
        onConfirmRelease={handleConfirmRelease}
        onOpenNotification={(loan, type) => handleOpenNotification(loan, type)}
        onOpenXLImage={(payload) => setXlImagePayload(payload)}
        lang={lang}
      />

      {/* Modal 4: Notification Modal (WhatsApp / SMS) */}
      <NotificationModal
        isOpen={notifModalOpen}
        onClose={() => setNotifModalOpen(false)}
        loan={notifLoan}
        initialType={notifType}
        options={notifOptions}
        lang={lang}
      />

      {/* Drawer: Notification History Log */}
      <NotificationDrawer
        isOpen={isNotifDrawerOpen}
        onClose={() => setIsNotifDrawerOpen(false)}
        lang={lang}
      />

      {/* Modal 5: Printable Memo / Voucher */}
      <PrintableMemo
        isOpen={selectedLoanForMemo !== null}
        onClose={() => setSelectedLoanForMemo(null)}
        loan={selectedLoanForMemo}
        lang={lang}
      />

      {/* Modal 6: XL Image Viewer Lightbox */}
      <XLImageViewerModal
        isOpen={xlImagePayload !== null}
        onClose={() => setXlImagePayload(null)}
        payload={xlImagePayload}
        lang={lang}
      />

      {/* In-App Reset Confirmation Dialog */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#11171E] border border-[#263544] w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-950/80 border border-rose-800/80 flex items-center justify-center text-rose-400 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">
                  {lang === 'bn' ? 'স্যাম্পল ডেটা রিসেট নিশ্চিতকরণ' : 'Confirm Data Reset'}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'আপনি কি নিশ্চিত যে সমস্ত বর্তমান ডেটা মুছে ফেলে ডিফল্ট স্যাম্পল অবস্থায় রিসেট করবেন?'
                    : 'Are you sure you want to reset all current records back to the default demo state?'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1E2B38]">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white rounded-lg hover:bg-[#1A2531]"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={confirmResetData}
                className="px-4 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white rounded-lg cursor-pointer"
              >
                {lang === 'bn' ? 'রিসেট করুন' : 'Reset Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
