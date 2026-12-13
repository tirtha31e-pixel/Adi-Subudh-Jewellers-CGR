import {
  BoxLoan,
  DaySheetEntry,
  GoldKarat,
  LoanStatus,
  MonthlyLedgerEntry,
  NotificationChannel,
  NotificationLog,
  NotificationType,
  PaymentMethod,
} from '../types';

export const DEFAULT_GOLD_IMAGE_URL = '/src/assets/images/asj_gold_collateral_tray_1797043605473.jpg';
export const DEFAULT_CASH_IMAGE_URL = '/src/assets/images/asj_cash_disbursement_receipt_1797043604394.jpg';

export const MAX_IMAGE_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_CSV_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_JSON_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_IMPORT_ROWS = 5000;
export const MAX_PRINCIPAL_BDT = 1_000_000_000;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const VALID_KARATS = new Set<GoldKarat>(['22K', '21K', '18K', 'Traditional']);
const VALID_LOAN_STATUSES = new Set<LoanStatus>(['active', 'closed']);
const VALID_PAYMENT_METHODS = new Set<PaymentMethod>(['cash', 'bkash', 'bank', 'nagad']);
const VALID_DAYSHEET_TYPES = new Set<DaySheetEntry['type']>([
  'revenue_profit',
  'revenue_principal_return',
  'revenue_sales',
  'revenue_making_charge',
  'expense_loan_disbursement',
  'expense_gold_purchase',
  'expense_shop',
  'expense_salary',
]);
const VALID_NOTIF_CHANNELS = new Set<NotificationChannel>(['whatsapp', 'sms']);
const VALID_NOTIF_TYPES = new Set<NotificationType>([
  'new_loan_receipt',
  'monthly_payment_receipt',
  'due_reminder',
  'release_certificate',
]);

const DANGEROUS_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Removes control characters and bidirectional overrides, trims, and bounds length.
 */
export function sanitizeText(value: unknown, maxLength = 300): string {
  if (value === undefined || value === null) return '';
  const cleaned = String(value)
    // Strip ASCII C0/DEL control characters except normal newline/tab if needed; replace with space
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    // Strip Unicode bidirectional override characters
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, '')
    .trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and safely quotes CSV fields.
 */
export function sanitizeCSVCell(val: string | number | undefined | null): string {
  if (val === undefined || val === null) return '""';
  if (typeof val === 'number') {
    const safeNum = Number.isFinite(val) ? val : 0;
    return `"${safeNum}"`;
  }

  let str = String(val).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

  // If the cell starts with (or has leading spaces before) formula characters, prefix single quote
  if (/^[\t\r ]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Validates that an image URL is a trusted local asset, HTTPS URL, or safe raster base64 data URI.
 * Explicitly blocks javascript:, vbscript:, data:text/html, and image/svg+xml.
 */
export function isSafeImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 3_500_000) return false;

  // Reject dangerous schemes anywhere at start (ignoring leading whitespace/control chars)
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:text/') ||
    lower.startsWith('data:application/') ||
    lower.startsWith('data:image/svg')
  ) {
    return false;
  }

  // Allow bundled / copied local assets under /src/assets/ or /assets/ without path traversal
  if (
    (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) &&
    !trimmed.includes('..') &&
    !/[<>"'`\\]/.test(trimmed)
  ) {
    return true;
  }

  // Allow safe raster data URIs only
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/i.test(trimmed)) {
    return true;
  }

  // Allow explicit https URLs
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeImageUrl(url: unknown, fallback = ''): string {
  return isSafeImageUrl(url) ? url.trim() : fallback;
}

export function validateImageUpload(
  file: File
): { valid: true } | { valid: false; reasonBn: string; reasonEn: string } {
  const mime = (file.type || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    return {
      valid: false,
      reasonBn: 'শুধুমাত্র JPG, PNG, WEBP অথবা GIF ছবি আপলোড করা যাবে (SVG অনুমোদিত নয়)।',
      reasonEn: 'Only JPG, PNG, WEBP, or GIF images are allowed.',
    };
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_FILE_BYTES) {
    return {
      valid: false,
      reasonBn: 'ছবির ফাইল সাইজ সর্বোচ্চ ২ মেগাবাইটের (2 MB) মধ্যে হতে হবে।',
      reasonEn: 'Image file size must be 2 MB or less.',
    };
  }
  return { valid: true };
}

/**
 * Recursively clones plain JSON data while stripping prototype-pollution keys
 * and enforcing a safe maximum nesting depth.
 */
export function stripDangerousKeys<T>(input: T, depth = 0): T {
  if (depth > 20 || input === null || typeof input !== 'object') {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => stripDangerousKeys(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(input as Record<string, unknown>)) {
    if (DANGEROUS_OBJECT_KEYS.has(key)) continue;
    clean[key] = stripDangerousKeys((input as Record<string, unknown>)[key], depth + 1);
  }
  return Object.assign({}, clean) as T;
}

export function safeFiniteNumber(val: unknown, fallback = 0, min = 0, max = MAX_PRINCIPAL_BDT): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function sanitizeDateString(val: unknown, fallback = '2026-03-01'): string {
  const s = sanitizeText(val, 20);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return s;
  }
  return fallback;
}

export function sanitizeLedgerEntry(
  raw: unknown,
  idx: number,
  defaultProfit: number
): MonthlyLedgerEntry {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const statusRaw = r.status;
  const status: MonthlyLedgerEntry['status'] =
    statusRaw === 'paid' || statusRaw === 'due' || statusRaw === 'upcoming'
      ? statusRaw
      : 'upcoming';

  const paymentMethod = VALID_PAYMENT_METHODS.has(r.paymentMethod as PaymentMethod)
    ? (r.paymentMethod as PaymentMethod)
    : undefined;

  return {
    monthIndex: Math.round(safeFiniteNumber(r.monthIndex, idx + 1, 1, 60)),
    monthLabel: sanitizeText(r.monthLabel, 80) || `মাস ${idx + 1}`,
    dueDate: sanitizeDateString(r.dueDate, '2026-04-01'),
    scheduledProfit: safeFiniteNumber(r.scheduledProfit, defaultProfit, 0, MAX_PRINCIPAL_BDT),
    paidAmount: safeFiniteNumber(r.paidAmount, 0, 0, MAX_PRINCIPAL_BDT),
    paidDate: r.paidDate ? sanitizeDateString(r.paidDate, '') || undefined : undefined,
    paymentMethod,
    receiptNo: r.receiptNo ? sanitizeText(r.receiptNo, 40) : undefined,
    status,
  };
}

export function sanitizeBoxLoan(
  raw: unknown
): { loan: BoxLoan | null; hadUnsafeUrl: boolean } {
  if (!raw || typeof raw !== 'object') return { loan: null, hadUnsafeUrl: false };
  const r = raw as Record<string, unknown>;

  const id = sanitizeText(r.id, 60);
  const customerName = sanitizeText(r.customerName, 140);
  if (!id || !customerName) return { loan: null, hadUnsafeUrl: false };

  const colRaw = (r.collateral && typeof r.collateral === 'object' ? r.collateral : {}) as Record<
    string,
    unknown
  >;
  const weightRaw = (colRaw.weight && typeof colRaw.weight === 'object'
    ? colRaw.weight
    : {}) as Record<string, unknown>;

  const karat: GoldKarat = VALID_KARATS.has(colRaw.karat as GoldKarat)
    ? (colRaw.karat as GoldKarat)
    : '22K';

  const status: LoanStatus = VALID_LOAN_STATUSES.has(r.status as LoanStatus)
    ? (r.status as LoanStatus)
    : 'active';

  const rawGoldPhoto = colRaw.goldPhotoUrl;
  const rawCashPhoto = colRaw.cashPhotoUrl;
  const goldUnsafe = Boolean(rawGoldPhoto) && !isSafeImageUrl(rawGoldPhoto);
  const cashUnsafe = Boolean(rawCashPhoto) && !isSafeImageUrl(rawCashPhoto);

  const principalAmount = safeFiniteNumber(r.principalAmount, 0, 0, MAX_PRINCIPAL_BDT);
  const monthlyProfitRate = safeFiniteNumber(r.monthlyProfitRate, 2.0, 0, 100);
  const monthlyProfitAmount = safeFiniteNumber(
    r.monthlyProfitAmount,
    Math.round((principalAmount * monthlyProfitRate) / 100),
    0,
    MAX_PRINCIPAL_BDT
  );

  const rawLedger = Array.isArray(r.ledger) ? r.ledger : [];
  const ledger = rawLedger
    .slice(0, 60)
    .map((entry, idx) => sanitizeLedgerEntry(entry, idx, monthlyProfitAmount));

  const loan: BoxLoan = {
    id,
    customerId: sanitizeText(r.customerId, 60) || `ASJ-C-${id.slice(-4)}`,
    customerName,
    customerPhone: sanitizeText(r.customerPhone, 30) || '01700000000',
    customerAddress: sanitizeText(r.customerAddress, 220) || 'হবিগঞ্জ সদর',
    referenceName: r.referenceName ? sanitizeText(r.referenceName, 120) : undefined,
    referencePhone: r.referencePhone ? sanitizeText(r.referencePhone, 30) : undefined,
    collateral: {
      karat,
      weight: {
        bhori: Math.round(safeFiniteNumber(weightRaw.bhori, 0, 0, 1000)),
        ana: Math.round(safeFiniteNumber(weightRaw.ana, 0, 0, 15)),
        rati: Math.round(safeFiniteNumber(weightRaw.rati, 0, 0, 5)),
        point: Math.round(safeFiniteNumber(weightRaw.point, 0, 0, 9)),
        grams: Number(safeFiniteNumber(weightRaw.grams, 0, 0, 20000).toFixed(3)),
      },
      itemDescription: sanitizeText(colRaw.itemDescription, 300) || 'স্বর্ণালংকার',
      piecesCount: Math.round(safeFiniteNumber(colRaw.piecesCount, 1, 1, 500)),
      estimatedMarketValue: safeFiniteNumber(colRaw.estimatedMarketValue, 0, 0, MAX_PRINCIPAL_BDT),
      goldPhotoUrl: sanitizeImageUrl(rawGoldPhoto, DEFAULT_GOLD_IMAGE_URL),
      cashPhotoUrl: sanitizeImageUrl(rawCashPhoto, DEFAULT_CASH_IMAGE_URL),
      vaultBoxNumber: sanitizeText(colRaw.vaultBoxNumber, 60) || 'বক্স #A-01',
    },
    principalAmount,
    monthlyProfitRate,
    monthlyProfitAmount,
    startDate: sanitizeDateString(r.startDate, '2026-03-01'),
    tenorMonths: Math.round(safeFiniteNumber(r.tenorMonths, 12, 1, 60)),
    status,
    ledger,
    totalProfitPaid: safeFiniteNumber(r.totalProfitPaid, 0, 0, MAX_PRINCIPAL_BDT),
    releaseDate: r.releaseDate ? sanitizeDateString(r.releaseDate, '') || undefined : undefined,
    releasedBy: r.releasedBy ? sanitizeText(r.releasedBy, 120) : undefined,
    discountGiven:
      r.discountGiven !== undefined
        ? safeFiniteNumber(r.discountGiven, 0, 0, MAX_PRINCIPAL_BDT)
        : undefined,
    finalPaidAmount:
      r.finalPaidAmount !== undefined
        ? safeFiniteNumber(r.finalPaidAmount, 0, 0, MAX_PRINCIPAL_BDT)
        : undefined,
    closedNote: r.closedNote ? sanitizeText(r.closedNote, 500) : undefined,
  };

  return { loan, hadUnsafeUrl: goldUnsafe || cashUnsafe };
}

export function sanitizeDaySheetEntry(raw: unknown): DaySheetEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = sanitizeText(r.id, 80);
  const category = sanitizeText(r.category, 120);
  if (!id || !category) return null;

  const type = VALID_DAYSHEET_TYPES.has(r.type as DaySheetEntry['type'])
    ? (r.type as DaySheetEntry['type'])
    : 'revenue_sales';

  const paymentMethod = VALID_PAYMENT_METHODS.has(r.paymentMethod as PaymentMethod)
    ? (r.paymentMethod as PaymentMethod)
    : 'cash';

  return {
    id,
    date: sanitizeDateString(r.date, new Date().toISOString().split('T')[0]),
    type,
    category,
    amount: safeFiniteNumber(r.amount, 0, 0, MAX_PRINCIPAL_BDT),
    description: sanitizeText(r.description, 400),
    paymentMethod,
    referenceTxnId: r.referenceTxnId ? sanitizeText(r.referenceTxnId, 60) : undefined,
    referenceCustomerName: r.referenceCustomerName
      ? sanitizeText(r.referenceCustomerName, 140)
      : undefined,
    createdAt: sanitizeText(r.createdAt, 40) || '10:00 AM',
  };
}

export function sanitizeNotificationLog(raw: unknown): NotificationLog | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = sanitizeText(r.id, 80);
  const customerName = sanitizeText(r.customerName, 140);
  if (!id || !customerName) return null;

  const channel: NotificationChannel = VALID_NOTIF_CHANNELS.has(r.channel as NotificationChannel)
    ? (r.channel as NotificationChannel)
    : 'whatsapp';

  const type: NotificationType = VALID_NOTIF_TYPES.has(r.type as NotificationType)
    ? (r.type as NotificationType)
    : 'due_reminder';

  const status: NotificationLog['status'] =
    r.status === 'pending' || r.status === 'sent' ? r.status : 'sent';

  return {
    id,
    txnId: sanitizeText(r.txnId, 60) || 'ASJ-TXN',
    customerName,
    customerPhone: sanitizeText(r.customerPhone, 30) || '01700000000',
    channel,
    type,
    message: sanitizeText(r.message, 2000),
    timestamp: sanitizeText(r.timestamp, 80),
    status,
  };
}

export function sanitizeOpeningCashMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = stripDangerousKeys(raw as Record<string, unknown>);
  const result: Record<string, number> = {};
  for (const key of Object.keys(clean)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
      result[key] = safeFiniteNumber(clean[key], 300000, 0, MAX_PRINCIPAL_BDT);
    }
  }
  return result;
}

/**
 * Safely navigates to validated WhatsApp or SMS external links without using window.open.
 */
export function openSafeExternalMessagingLink(url: string, newTab: boolean): boolean {
  const isSafeWhatsApp = /^https:\/\/wa\.me\/\d{8,16}(\?text=.*)?$/.test(url);
  const isSafeSms = /^sms:\+\d{8,16}(\?body=.*)?$/.test(url);
  if (!isSafeWhatsApp && !isSafeSms) {
    return false;
  }

  const a = document.createElement('a');
  a.href = url;
  if (newTab && isSafeWhatsApp) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return true;
}

export interface AppHealthReport {
  ok: boolean;
  storageAvailable: boolean;
  totalLoans: number;
  repairedLoans: number;
  repairedEntries: number;
  repairedNotifications: number;
  unsafeUrlsNeutralized: number;
  issues: string[];
}
