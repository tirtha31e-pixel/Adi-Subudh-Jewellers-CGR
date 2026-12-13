export type GoldKarat = '22K' | '21K' | '18K' | 'Traditional';

export type LoanStatus = 'active' | 'closed' | 'overdue';

export type PaymentMethod = 'cash' | 'bkash' | 'bank' | 'nagad';

export type NotificationChannel = 'whatsapp' | 'sms';

export type NotificationType = 
  | 'new_loan_receipt'
  | 'monthly_payment_receipt'
  | 'due_reminder'
  | 'release_certificate'
  | 'custom';

export interface GoldWeight {
  bhori: number; // ভরি (1 Bhori = 16 Ana = 11.664 g)
  ana: number;   // আনা (1 Ana = 6 Rati)
  rati: number;  // রতি (1 Rati = 10 Point)
  point: number; // পয়েন্ট
  grams: number; // গ্রাম (metric)
}

export interface GoldCollateral {
  karat: GoldKarat;
  weight: GoldWeight;
  itemDescription: string; // e.g. "২টি গলার চেইন, ১ জোড়া ঝুমকা ও ১টি আংটি"
  piecesCount: number;
  estimatedMarketValue: number; // বর্তমান বাজার মূল্য (টাকা)
  goldPhotoUrl?: string; // গচ্ছিত স্বর্ণের ছবি
  cashPhotoUrl?: string; // প্রদত্ত টাকা / ভাউচারের ছবি
  vaultBoxNumber: string; // লকার বক্স নং (e.g. "বক্স #A-14")
}

export interface MonthlyLedgerEntry {
  monthIndex: number; // 1 to 12
  monthLabel: string; // e.g. "মাস ১ (জানুয়ারি २०२६)"
  dueDate: string; // YYYY-MM-DD
  scheduledProfit: number; // নির্ধারিত মাসিক মুনাফা
  paidAmount: number; // জমা দেওয়া টাকা
  paidDate?: string; // প্রদানের তারিখ
  paymentMethod?: PaymentMethod;
  receiptNo?: string;
  status: 'paid' | 'partial' | 'due' | 'upcoming';
  note?: string;
}

export interface Customer {
  id: string; // ASJ-C-1001
  name: string;
  phone: string;
  address: string;
  referenceName?: string;
  referencePhone?: string;
  nid?: string;
}

export interface BoxLoan {
  id: string; // ASJ-TXN-2026-0101
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  referenceName?: string;
  referencePhone?: string;
  collateral: GoldCollateral;
  principalAmount: number; // বিনিয়োগকৃত মূল টাকা
  monthlyProfitRate: number; // মাসিক হার (% e.g. 2.0%)
  monthlyProfitAmount: number; // নির্ধারিত মাসিক টাকা
  startDate: string; // YYYY-MM-DD
  tenorMonths: number; // 12
  status: LoanStatus;
  ledger: MonthlyLedgerEntry[];
  // Summary & Release fields
  releaseDate?: string;
  releasedBy?: string;
  totalProfitPaid: number;
  discountGiven?: number;
  finalPaidAmount?: number;
  closedNote?: string;
}

export interface DaySheetEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: 
    | 'revenue_profit'           // স্বর্ণ আমানতের মুনাফা আদায়
    | 'revenue_principal_return'  // খালাস বাবদ মূল টাকা আদায়
    | 'revenue_sales'             // অলংকার বিক্রয়
    | 'revenue_making_charge'     // মজুরি / মেকিং চার্জ
    | 'expense_loan_disbursement' // নতুন বক্স ঋণ বিনিয়োগ প্রদান
    | 'expense_shop'              // দোকান পরিচালনা খরচ
    | 'expense_salary'            // কর্মচারী বেতন / খোরাকি
    | 'expense_gold_purchase';    // স্বর্ণ / কাঁচামাল ক্রয়
  amount: number;
  category: string;
  description: string;
  paymentMethod: PaymentMethod;
  referenceTxnId?: string;
  referenceCustomerName?: string;
  createdAt: string;
}

export interface DaySheetSummary {
  date: string; // YYYY-MM-DD
  openingCash: number;
  totalRevenue: number;
  totalExpenditure: number;
  netCashFlow: number;
  closingCash: number;
  isFinalized: boolean;
  notes?: string;
}

export interface NotificationLog {
  id: string;
  txnId: string;
  customerName: string;
  customerPhone: string;
  channel: NotificationChannel;
  type: NotificationType;
  message: string;
  timestamp: string;
  status: 'sent' | 'pending';
}

export type Language = 'bn' | 'en';
