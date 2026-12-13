import { BoxLoan, DaySheetEntry, DaySheetSummary, NotificationLog, MonthlyLedgerEntry } from '../types';
import { generate1400BoxLoans } from '../utils/excelImport';
import {
  AppHealthReport,
  MAX_IMPORT_ROWS,
  MAX_JSON_FILE_BYTES,
  sanitizeBoxLoan,
  sanitizeDaySheetEntry,
  sanitizeNotificationLog,
  sanitizeOpeningCashMap,
  stripDangerousKeys,
} from '../utils/security';

function safeStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch (err) {
    console.error(`Storage write failed for key "${key}":`, err);
    return false;
  }
}

function safeStorageRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors in restricted browser contexts
  }
}

const STORAGE_KEYS = {
  LOANS: 'asj_box_loans_v3',
  DAY_SHEET_ENTRIES: 'asj_daysheet_entries_v3',
  DAY_SHEET_SUMMARIES: 'asj_daysheet_summaries_v3',
  NOTIFICATIONS: 'asj_notifications_v3',
  OPENING_CASH: 'asj_opening_cash_v3',
};

const SAMPLE_GOLD_IMG = '/src/assets/images/asj_gold_collateral_tray_1797043605473.jpg';
const SAMPLE_CASH_IMG = '/src/assets/images/asj_cash_disbursement_receipt_1797043604394.jpg';

export function create12MonthLedger(startDateStr: string, monthlyProfit: number): MonthlyLedgerEntry[] {
  const ledger: MonthlyLedgerEntry[] = [];
  const start = new Date(startDateStr);
  const bnMonths = [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
  ];

  for (let i = 1; i <= 12; i++) {
    const due = new Date(start);
    due.setMonth(start.getMonth() + i);
    const yyyy = due.getFullYear();
    const mm = String(due.getMonth() + 1).padStart(2, '0');
    const dd = String(start.getDate()).padStart(2, '0');
    const dueDate = `${yyyy}-${mm}-${dd}`;
    const mLabel = `মাস ${i} (${bnMonths[due.getMonth()]} ${yyyy})`;

    ledger.push({
      monthIndex: i,
      monthLabel: mLabel,
      dueDate,
      scheduledProfit: monthlyProfit,
      paidAmount: 0,
      status: 'upcoming',
    });
  }

  return ledger;
}

const SEED_LOANS: BoxLoan[] = [
  {
    id: 'ASJ-TXN-2026-1042',
    customerId: 'ASJ-C-1001',
    customerName: 'হাজী আব্দুল জলিল',
    customerPhone: '01712345678',
    customerAddress: 'চুনারুঘাট রোড, হবিগঞ্জ সদর',
    referenceName: 'মোঃ শফিকুল ইসলাম (ব্যবসায়ী)',
    referencePhone: '01722998877',
    collateral: {
      karat: '22K',
      weight: { bhori: 1, ana: 8, rati: 2, point: 0, grams: 17.65 },
      itemDescription: '১টি ঐতিহ্যবাহী সলিড স্বর্ণের নেকলেস ও ১ জোড়া ঝুমকা',
      piecesCount: 3,
      estimatedMarketValue: 209500,
      goldPhotoUrl: SAMPLE_GOLD_IMG,
      cashPhotoUrl: SAMPLE_CASH_IMG,
      vaultBoxNumber: 'বক্স #A-04',
    },
    principalAmount: 120000,
    monthlyProfitRate: 2.0,
    monthlyProfitAmount: 2400,
    startDate: '2026-04-10',
    tenorMonths: 12,
    status: 'active',
    totalProfitPaid: 16800, // 7 months paid (7 * 2400)
    ledger: (() => {
      const l = create12MonthLedger('2026-04-10', 2400);
      for (let i = 0; i < 7; i++) {
        l[i].paidAmount = 2400;
        l[i].paidDate = `2026-0${i + 5}-10`;
        l[i].paymentMethod = 'cash';
        l[i].receiptNo = `RCT-${9100 + i}`;
        l[i].status = 'paid';
      }
      l[7].status = 'due'; // month 8 due
      return l;
    })(),
  },
  {
    id: 'ASJ-TXN-2026-1088',
    customerId: 'ASJ-C-1002',
    customerName: 'স্বপ্না রাণী রায়',
    customerPhone: '01819876543',
    customerAddress: 'বগলাবাজার, হবিগঞ্জ',
    referenceName: 'নির্মল কান্তি রায় (শিক্ষক)',
    referencePhone: '01815554433',
    collateral: {
      karat: '21K',
      weight: { bhori: 0, ana: 12, rati: 4, point: 5, grams: 9.16 },
      itemDescription: '২টি ২১ ক্যারেট ডিজাইনার বালা ও ১টি ডায়মন্ড-কাট আংটি',
      piecesCount: 3,
      estimatedMarketValue: 103200,
      goldPhotoUrl: SAMPLE_GOLD_IMG,
      cashPhotoUrl: SAMPLE_CASH_IMG,
      vaultBoxNumber: 'বক্স #B-12',
    },
    principalAmount: 65000,
    monthlyProfitRate: 2.0,
    monthlyProfitAmount: 1300,
    startDate: '2026-07-15',
    tenorMonths: 12,
    status: 'active',
    totalProfitPaid: 6500, // 5 months paid
    ledger: (() => {
      const l = create12MonthLedger('2026-07-15', 1300);
      for (let i = 0; i < 5; i++) {
        l[i].paidAmount = 1300;
        l[i].paidDate = `2026-${String(i + 8).padStart(2, '0')}-15`;
        l[i].paymentMethod = 'bkash';
        l[i].receiptNo = `RCT-${8200 + i}`;
        l[i].status = 'paid';
      }
      return l;
    })(),
  },
  {
    id: 'ASJ-TXN-2026-1120',
    customerId: 'ASJ-C-1003',
    customerName: 'মুহিবুর রহমান',
    customerPhone: '01911223344',
    customerAddress: 'শায়েস্তাগঞ্জ জংশন বাজার, হবিগঞ্জ',
    referenceName: 'তারেক মাহমুদ',
    referencePhone: '01919988776',
    collateral: {
      karat: '22K',
      weight: { bhori: 2, ana: 2, rati: 0, point: 0, grams: 24.78 },
      itemDescription: '২টি ভারী সোনার চেইন ও ১টি ঐতিহ্যবাহী চুড়ি',
      piecesCount: 3,
      estimatedMarketValue: 294300,
      goldPhotoUrl: SAMPLE_GOLD_IMG,
      cashPhotoUrl: SAMPLE_CASH_IMG,
      vaultBoxNumber: 'বক্স #C-01',
    },
    principalAmount: 180000,
    monthlyProfitRate: 2.0,
    monthlyProfitAmount: 3600,
    startDate: '2026-02-05',
    tenorMonths: 12,
    status: 'active',
    totalProfitPaid: 25200, // 7 months paid, 3 months due (months 8, 9, 10)
    ledger: (() => {
      const l = create12MonthLedger('2026-02-05', 3600);
      for (let i = 0; i < 7; i++) {
        l[i].paidAmount = 3600;
        l[i].paidDate = `2026-0${i + 3}-05`;
        l[i].paymentMethod = 'cash';
        l[i].receiptNo = `RCT-${7300 + i}`;
        l[i].status = 'paid';
      }
      l[7].status = 'due';
      l[8].status = 'due';
      l[9].status = 'due';
      return l;
    })(),
  },
  {
    id: 'ASJ-TXN-2026-1155',
    customerId: 'ASJ-C-1004',
    customerName: 'পঙ্কজ বণিক',
    customerPhone: '01733445566',
    customerAddress: 'চৌধুরী বাজার, নবীগঞ্জ',
    referenceName: 'বিপ্লব বণিক',
    referencePhone: '01733112233',
    collateral: {
      karat: '18K',
      weight: { bhori: 1, ana: 0, rati: 0, point: 0, grams: 11.66 },
      itemDescription: '১ সেট হালকা ওজনের গলার চেইন ও লকেট',
      piecesCount: 2,
      estimatedMarketValue: 113300,
      goldPhotoUrl: SAMPLE_GOLD_IMG,
      cashPhotoUrl: SAMPLE_CASH_IMG,
      vaultBoxNumber: 'বক্স #A-09',
    },
    principalAmount: 50000,
    monthlyProfitRate: 2.0,
    monthlyProfitAmount: 1000,
    startDate: '2026-10-01',
    tenorMonths: 12,
    status: 'active',
    totalProfitPaid: 2000, // 2 months paid
    ledger: (() => {
      const l = create12MonthLedger('2026-10-01', 1000);
      l[0].paidAmount = 1000;
      l[0].paidDate = '2026-11-01';
      l[0].paymentMethod = 'cash';
      l[0].receiptNo = 'RCT-6101';
      l[0].status = 'paid';
      
      l[1].paidAmount = 1000;
      l[1].paidDate = '2026-12-01';
      l[1].paymentMethod = 'cash';
      l[1].receiptNo = 'RCT-6102';
      l[1].status = 'paid';
      return l;
    })(),
  },
  {
    id: 'ASJ-TXN-2026-0925',
    customerId: 'ASJ-C-1005',
    customerName: 'বদরুল আলম চৌধুরী',
    customerPhone: '01711889900',
    customerAddress: 'বাহুবল বাজার, হবিগঞ্জ',
    referenceName: 'মজিবুর রহমান',
    referencePhone: '01711556677',
    collateral: {
      karat: '22K',
      weight: { bhori: 0, ana: 14, rati: 2, point: 0, grams: 10.35 },
      itemDescription: '১ জোড়া ঐতিহ্যবাহী কানপাশা ও সোনার আংটি',
      piecesCount: 2,
      estimatedMarketValue: 122800,
      goldPhotoUrl: SAMPLE_GOLD_IMG,
      cashPhotoUrl: SAMPLE_CASH_IMG,
      vaultBoxNumber: 'বক্স #খালাস-মুক্ত',
    },
    principalAmount: 70000,
    monthlyProfitRate: 2.0,
    monthlyProfitAmount: 1400,
    startDate: '2026-03-01',
    tenorMonths: 12,
    status: 'closed',
    totalProfitPaid: 11200,
    releaseDate: '2026-11-20',
    releasedBy: 'ম্যানেজার সুবোধ বাবু',
    discountGiven: 400,
    finalPaidAmount: 71000,
    closedNote: 'গ্রাহক মূল টাকা ৳৭০,০০০ এবং বকেয়া ১ মাসের মুনাফা ৳১,০০০ পরিশোধ করে স্বর্ণ খালাস গ্রহণ করেছেন।',
    ledger: (() => {
      const l = create12MonthLedger('2026-03-01', 1400);
      for (let i = 0; i < 8; i++) {
        l[i].paidAmount = 1400;
        l[i].paidDate = `2026-0${i + 4}-01`;
        l[i].status = 'paid';
      }
      return l;
    })(),
  },
];

const SEED_DAY_SHEET_ENTRIES: DaySheetEntry[] = [
  {
    id: 'DSE-2026-1211-01',
    date: '2026-12-11',
    type: 'revenue_profit',
    category: 'আমানত মুনাফা আদায়',
    amount: 3600,
    description: 'মুহিবুর রহমান (বক্স #C-01) এর মাস ৭ এর মুনাফা আদায়',
    paymentMethod: 'cash',
    referenceTxnId: 'ASJ-TXN-2026-1120',
    referenceCustomerName: 'মুহিবুর রহমান',
    createdAt: '10:30 AM',
  },
  {
    id: 'DSE-2026-1211-02',
    date: '2026-12-11',
    type: 'revenue_sales',
    category: 'স্বর্ণালংকার বিক্রয়',
    amount: 88500,
    description: '২১ ক্যারেট হাতের সোনার রুলি জোড়া বিক্রয় (ক্যাশ)',
    paymentMethod: 'cash',
    createdAt: '11:45 AM',
  },
  {
    id: 'DSE-2026-1211-03',
    date: '2026-12-11',
    type: 'revenue_making_charge',
    category: 'মজুরি / মেকিং চার্জ',
    amount: 6500,
    description: 'নতুন গলার সীতাহার তৈরির মজুরি গ্রহণ',
    paymentMethod: 'cash',
    createdAt: '01:15 PM',
  },
  {
    id: 'DSE-2026-1211-04',
    date: '2026-12-11',
    type: 'expense_shop',
    category: 'দোকান পরিচালনা খরচ',
    amount: 1450,
    description: 'দোকানের চা-নাস্তা, অতিথি আপ্যায়ন ও পরিচ্ছন্নতা',
    paymentMethod: 'cash',
    createdAt: '02:30 PM',
  },
  {
    id: 'DSE-2026-1211-05',
    date: '2026-12-11',
    type: 'expense_salary',
    category: 'কর্মচারী খোরাকি',
    amount: 2000,
    description: 'কারিগর স্বপন বাবুর অগ্রিম খোরাকি প্রদান',
    paymentMethod: 'cash',
    createdAt: '04:00 PM',
  },
  // Yesterday's entries for testing "Go to Past"
  {
    id: 'DSE-2026-1210-01',
    date: '2026-12-10',
    type: 'revenue_profit',
    category: 'আমানত মুনাফা আদায়',
    amount: 2400,
    description: 'হাজী আব্দুল জলিল (বক্স #A-04) মাসিক কিস্তি জমা',
    paymentMethod: 'cash',
    referenceTxnId: 'ASJ-TXN-2026-1042',
    referenceCustomerName: 'হাজী আব্দুল জলিল',
    createdAt: '11:00 AM',
  },
  {
    id: 'DSE-2026-1210-02',
    date: '2026-12-10',
    type: 'revenue_sales',
    category: 'স্বর্ণালংকার বিক্রয়',
    amount: 125000,
    description: '২২ ক্যারেট ব্রাইডাল টিকলি ও কানের দুল বিক্রয়',
    paymentMethod: 'bkash',
    createdAt: '03:20 PM',
  },
  {
    id: 'DSE-2026-1210-03',
    date: '2026-12-10',
    type: 'expense_loan_disbursement',
    category: 'নতুন বক্স ঋণ প্রদান',
    amount: 50000,
    description: 'পঙ্কজ বণিককে ১ ভরি স্বর্ণের বিপরীতে আমানত বক্স ঋণ প্রদান',
    paymentMethod: 'cash',
    referenceTxnId: 'ASJ-TXN-2026-1155',
    referenceCustomerName: 'পঙ্কজ বণিক',
    createdAt: '04:45 PM',
  },
];

const SEED_NOTIFICATIONS: NotificationLog[] = [
  {
    id: 'NOTIF-101',
    txnId: 'ASJ-TXN-2026-1042',
    customerName: 'হাজী আব্দুল জলিল',
    customerPhone: '01712345678',
    channel: 'whatsapp',
    type: 'monthly_payment_receipt',
    message: 'শ্রদ্ধেয় হাজী আব্দুল জলিল, আদি সুবোধ জুয়েলার্স (হবিগঞ্জ)-এ আপনার আমানত বক্স নং ASJ-TXN-2026-1042 এর মাস ৭ এর মুনাফা বাবদ ৳২,৪০০ পরিশোধ গৃহীত হয়েছে। বকেয়া: ৳২,৪০০। ধন্যবাদ।',
    timestamp: '2026-12-10 11:05 AM',
    status: 'sent',
  },
  {
    id: 'NOTIF-102',
    txnId: 'ASJ-TXN-2026-1120',
    customerName: 'মুহিবুর রহমান',
    customerPhone: '01911223344',
    channel: 'sms',
    type: 'due_reminder',
    message: 'শ্রদ্ধেয় মুহিবুর রহমান, আদি সুবোধ জুয়েলার্স-এ আপনার আমানত বক্স নং ASJ-TXN-2026-1120 এর বিগত ৩ মাসের বকেয়া মুনাফা ৳১০,৮০০ অপরিশোধিত রয়েছে। দ্রুত পরিশোধের অনুরোধ জানাচ্ছি।',
    timestamp: '2026-12-11 09:30 AM',
    status: 'sent',
  },
];

export const storageService = {
  verifyAndRepairHealth(): AppHealthReport {
    let storageAvailable = true;
    try {
      const probeKey = '__asj_health_probe__';
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
    } catch {
      storageAvailable = false;
    }

    const issues: string[] = [];
    let repairedLoans = 0;
    let repairedEntries = 0;
    let repairedNotifications = 0;
    let unsafeUrlsNeutralized = 0;

    // 1. Validate Loans
    let validLoans: BoxLoan[] = [];
    const rawLoans = safeStorageGet(STORAGE_KEYS.LOANS);
    if (!rawLoans) {
      validLoans = generate1400BoxLoans();
      safeStorageSet(STORAGE_KEYS.LOANS, JSON.stringify(validLoans));
    } else {
      try {
        const parsed = stripDangerousKeys(JSON.parse(rawLoans));
        if (Array.isArray(parsed) && parsed.length > 0) {
          for (const item of parsed) {
            const { loan, hadUnsafeUrl } = sanitizeBoxLoan(item);
            if (loan) {
              validLoans.push(loan);
              if (hadUnsafeUrl) {
                unsafeUrlsNeutralized++;
                repairedLoans++;
              }
            } else {
              repairedLoans++;
            }
          }
          if (repairedLoans > 0 || unsafeUrlsNeutralized > 0) {
            safeStorageSet(STORAGE_KEYS.LOANS, JSON.stringify(validLoans));
            issues.push(`Repaired ${repairedLoans} loan record(s)`);
          }
        } else {
          validLoans = generate1400BoxLoans();
          safeStorageSet(STORAGE_KEYS.LOANS, JSON.stringify(validLoans));
          repairedLoans++;
          issues.push('Re-seeded empty or invalid loan store');
        }
      } catch {
        validLoans = generate1400BoxLoans();
        safeStorageSet(STORAGE_KEYS.LOANS, JSON.stringify(validLoans));
        repairedLoans++;
        issues.push('Recovered corrupted loan JSON');
      }
    }

    // 2. Validate Day-Sheet Entries
    const rawEntries = safeStorageGet(STORAGE_KEYS.DAY_SHEET_ENTRIES);
    if (!rawEntries) {
      safeStorageSet(STORAGE_KEYS.DAY_SHEET_ENTRIES, JSON.stringify(SEED_DAY_SHEET_ENTRIES));
    } else {
      try {
        const parsed = stripDangerousKeys(JSON.parse(rawEntries));
        if (Array.isArray(parsed)) {
          const cleanEntries: DaySheetEntry[] = [];
          for (const item of parsed) {
            const clean = sanitizeDaySheetEntry(item);
            if (clean) cleanEntries.push(clean);
            else repairedEntries++;
          }
          if (repairedEntries > 0) {
            safeStorageSet(STORAGE_KEYS.DAY_SHEET_ENTRIES, JSON.stringify(cleanEntries));
            issues.push(`Removed ${repairedEntries} malformed day-sheet entry(ies)`);
          }
        } else {
          safeStorageSet(STORAGE_KEYS.DAY_SHEET_ENTRIES, JSON.stringify(SEED_DAY_SHEET_ENTRIES));
          repairedEntries++;
        }
      } catch {
        safeStorageSet(STORAGE_KEYS.DAY_SHEET_ENTRIES, JSON.stringify(SEED_DAY_SHEET_ENTRIES));
        repairedEntries++;
      }
    }

    // 3. Validate Notifications
    const rawNotifs = safeStorageGet(STORAGE_KEYS.NOTIFICATIONS);
    if (!rawNotifs) {
      safeStorageSet(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(SEED_NOTIFICATIONS));
    } else {
      try {
        const parsed = stripDangerousKeys(JSON.parse(rawNotifs));
        if (Array.isArray(parsed)) {
          const cleanNotifs: NotificationLog[] = [];
          for (const item of parsed) {
            const clean = sanitizeNotificationLog(item);
            if (clean) cleanNotifs.push(clean);
            else repairedNotifications++;
          }
          if (repairedNotifications > 0) {
            safeStorageSet(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(cleanNotifs));
            issues.push(`Removed ${repairedNotifications} invalid notification log(s)`);
          }
        } else {
          safeStorageSet(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(SEED_NOTIFICATIONS));
          repairedNotifications++;
        }
      } catch {
        safeStorageSet(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(SEED_NOTIFICATIONS));
        repairedNotifications++;
      }
    }

    // 4. Validate Opening Cash Map
    const rawOpening = safeStorageGet(STORAGE_KEYS.OPENING_CASH);
    if (rawOpening) {
      try {
        const cleanMap = sanitizeOpeningCashMap(JSON.parse(rawOpening));
        safeStorageSet(STORAGE_KEYS.OPENING_CASH, JSON.stringify(cleanMap));
      } catch {
        safeStorageRemove(STORAGE_KEYS.OPENING_CASH);
        issues.push('Reset corrupted opening cash map');
      }
    }

    return {
      ok: storageAvailable && issues.length === 0,
      storageAvailable,
      totalLoans: validLoans.length,
      repairedLoans,
      repairedEntries,
      repairedNotifications,
      unsafeUrlsNeutralized,
      issues,
    };
  },

  getLoans(): BoxLoan[] {
    const data = safeStorageGet(STORAGE_KEYS.LOANS);
    if (!data) {
      const initial1400 = generate1400BoxLoans();
      safeStorageSet(STORAGE_KEYS.LOANS, JSON.stringify(initial1400));
      return initial1400;
    }
    try {
      const parsed = stripDangerousKeys(JSON.parse(data));
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sanitized: BoxLoan[] = [];
        for (const item of parsed) {
          const { loan } = sanitizeBoxLoan(item);
          if (loan) sanitized.push(loan);
        }
        if (sanitized.length > 0) {
          return sanitized;
        }
      }
      const initial1400 = generate1400BoxLoans();
      safeStorageSet(STORAGE_KEYS.LOANS, JSON.stringify(initial1400));
      return initial1400;
    } catch {
      return generate1400BoxLoans();
    }
  },

  saveLoans(loans: BoxLoan[]): boolean {
    const sanitized = loans
      .slice(0, MAX_IMPORT_ROWS)
      .map((l) => sanitizeBoxLoan(l).loan)
      .filter((l): l is BoxLoan => l !== null);
    return safeStorageSet(STORAGE_KEYS.LOANS, JSON.stringify(sanitized));
  },

  load1400BoxLoans(): BoxLoan[] {
    const list = generate1400BoxLoans();
    this.saveLoans(list);
    return list;
  },

  addLoan(loan: BoxLoan): void {
    const { loan: safeLoan } = sanitizeBoxLoan(loan);
    if (!safeLoan) return;
    const loans = this.getLoans();
    loans.unshift(safeLoan);
    this.saveLoans(loans);
  },

  updateLoan(updatedLoan: BoxLoan): void {
    const { loan: safeLoan } = sanitizeBoxLoan(updatedLoan);
    if (!safeLoan) return;
    const loans = this.getLoans();
    const idx = loans.findIndex(l => l.id === safeLoan.id);
    if (idx !== -1) {
      loans[idx] = safeLoan;
      this.saveLoans(loans);
    }
  },

  getDaySheetEntries(date?: string): DaySheetEntry[] {
    const data = safeStorageGet(STORAGE_KEYS.DAY_SHEET_ENTRIES);
    let entries: DaySheetEntry[] = [];
    if (!data) {
      safeStorageSet(STORAGE_KEYS.DAY_SHEET_ENTRIES, JSON.stringify(SEED_DAY_SHEET_ENTRIES));
      entries = SEED_DAY_SHEET_ENTRIES;
    } else {
      try {
        const parsed = stripDangerousKeys(JSON.parse(data));
        entries = Array.isArray(parsed)
          ? parsed
              .map((item) => sanitizeDaySheetEntry(item))
              .filter((e): e is DaySheetEntry => e !== null)
          : SEED_DAY_SHEET_ENTRIES;
      } catch {
        entries = SEED_DAY_SHEET_ENTRIES;
      }
    }

    if (date) {
      return entries.filter(e => e.date === date);
    }
    return entries;
  },

  addDaySheetEntry(entry: DaySheetEntry): void {
    const clean = sanitizeDaySheetEntry(entry);
    if (!clean) return;
    const entries = this.getDaySheetEntries();
    entries.unshift(clean);
    safeStorageSet(STORAGE_KEYS.DAY_SHEET_ENTRIES, JSON.stringify(entries));
  },

  getOpeningCash(date: string): number {
    try {
      const raw = safeStorageGet(STORAGE_KEYS.OPENING_CASH);
      const map = raw ? sanitizeOpeningCashMap(JSON.parse(raw)) : {};
      if (map[date] !== undefined) {
        return map[date];
      }
    } catch {
      // Fallback to store baseline
    }
    // Default baseline opening cash for store drawer
    if (date === '2026-12-11') return 345000;
    if (date === '2026-12-10') return 272400;
    return 300000;
  },

  setOpeningCash(date: string, amount: number): void {
    let map: Record<string, number> = {};
    try {
      const raw = safeStorageGet(STORAGE_KEYS.OPENING_CASH);
      map = raw ? sanitizeOpeningCashMap(JSON.parse(raw)) : {};
    } catch {
      map = {};
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(amount) && amount >= 0) {
      map[date] = amount;
      safeStorageSet(STORAGE_KEYS.OPENING_CASH, JSON.stringify(map));
    }
  },

  getNotifications(): NotificationLog[] {
    const data = safeStorageGet(STORAGE_KEYS.NOTIFICATIONS);
    if (!data) {
      safeStorageSet(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(SEED_NOTIFICATIONS));
      return SEED_NOTIFICATIONS;
    }
    try {
      const parsed = stripDangerousKeys(JSON.parse(data));
      return Array.isArray(parsed)
        ? parsed
            .map((item) => sanitizeNotificationLog(item))
            .filter((n): n is NotificationLog => n !== null)
        : SEED_NOTIFICATIONS;
    } catch {
      return SEED_NOTIFICATIONS;
    }
  },

  logNotification(log: NotificationLog): void {
    const clean = sanitizeNotificationLog(log);
    if (!clean) return;
    const logs = this.getNotifications();
    logs.unshift(clean);
    safeStorageSet(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(logs.slice(0, 500)));
  },

  resetToDefault(): void {
    const list = generate1400BoxLoans();
    safeStorageSet(STORAGE_KEYS.LOANS, JSON.stringify(list));
    safeStorageSet(STORAGE_KEYS.DAY_SHEET_ENTRIES, JSON.stringify(SEED_DAY_SHEET_ENTRIES));
    safeStorageSet(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(SEED_NOTIFICATIONS));
    safeStorageRemove(STORAGE_KEYS.OPENING_CASH);
  },

  exportDatabaseJSON(): string {
    const dump = {
      exportedAt: new Date().toISOString(),
      shopName: 'আদি সুবোধ জুয়েলার্স (হবিগঞ্জ)',
      totalBoxLoans: this.getLoans().length,
      loans: this.getLoans(),
      daySheetEntries: this.getDaySheetEntries(),
      notifications: this.getNotifications(),
    };
    return JSON.stringify(dump, null, 2);
  },

  importDatabaseJSON(jsonStr: string): boolean {
    if (!jsonStr || jsonStr.length > MAX_JSON_FILE_BYTES) {
      return false;
    }
    try {
      const rawParsed = JSON.parse(jsonStr);
      if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
        return false;
      }
      const data = stripDangerousKeys(rawParsed as Record<string, unknown>);
      let importedAnySection = false;

      if (Array.isArray(data.loans)) {
        const cleanLoans = data.loans
          .slice(0, MAX_IMPORT_ROWS)
          .map((item) => sanitizeBoxLoan(item).loan)
          .filter((l): l is BoxLoan => l !== null);
        if (cleanLoans.length === 0 && data.loans.length > 0) {
          return false;
        }
        if (!safeStorageSet(STORAGE_KEYS.LOANS, JSON.stringify(cleanLoans))) {
          return false;
        }
        importedAnySection = true;
      }

      if (Array.isArray(data.daySheetEntries)) {
        const cleanEntries = data.daySheetEntries
          .slice(0, MAX_IMPORT_ROWS)
          .map((item) => sanitizeDaySheetEntry(item))
          .filter((e): e is DaySheetEntry => e !== null);
        if (!safeStorageSet(STORAGE_KEYS.DAY_SHEET_ENTRIES, JSON.stringify(cleanEntries))) {
          return false;
        }
        importedAnySection = true;
      }

      if (Array.isArray(data.notifications)) {
        const cleanNotifs = data.notifications
          .slice(0, 1000)
          .map((item) => sanitizeNotificationLog(item))
          .filter((n): n is NotificationLog => n !== null);
        if (!safeStorageSet(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(cleanNotifs))) {
          return false;
        }
        importedAnySection = true;
      }

      return importedAnySection;
    } catch (e) {
      console.error('Import failed', e);
      return false;
    }
  }
};
