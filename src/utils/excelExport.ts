import { BoxLoan, DaySheetEntry } from '../types';
import { formatWeightString } from './goldMath';
import { sanitizeCSVCell } from './security';

/**
 * Escapes CSV values and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR)
 */
function escapeCSV(val: string | number | undefined | null): string {
  return sanitizeCSVCell(val);
}

/**
 * Export Collateral Box Loans to an Excel-compatible CSV file
 * Prepend \uFEFF (UTF-8 BOM) for flawless Bengali rendering in Microsoft Excel
 */
export function exportLoansToExcel(loans: BoxLoan[]): void {
  const headers = [
    'ট্রানজেকশন আইডি (Txn ID)',
    'কাস্টমার আইডি (Customer ID)',
    'গ্রাহকের নাম (Customer Name)',
    'মোবাইল নম্বর (Phone)',
    'ঠিকানা (Address)',
    'রেফারেন্স ব্যক্তি (Reference)',
    'লকার বক্স নং (Vault Box)',
    'স্বর্ণের ক্যারেট (Karat)',
    'ওজন বিবরণ (Weight Traditional & Grams)',
    'গ্রাম (Grams)',
    'পিস সংখ্যা (Pieces)',
    'অলংকারের বিবরণ (Description)',
    'বিনিয়োগকৃত মূল টাকা (Principal BDT)',
    'মাসিক মুনাফার হার (Profit %)',
    'মাসিক মুনাফা টাকা (Monthly Profit BDT)',
    'বিনিয়োগের তারিখ (Start Date)',
    'পরিশোধিত মাস সংখ্যা (Months Paid)',
    'মোট আদায়কৃত মুনাফা (Total Profit Paid BDT)',
    'স্ট্যাটাস (Status)',
    'খালাসের তারিখ (Release Date)',
    'খালাস বাবদ গৃহীত টাকা (Final Paid BDT)',
  ];

  const rows = loans.map((l) => {
    const paidCount = l.ledger.filter(m => m.status === 'paid').length;
    const weightStr = formatWeightString(l.collateral.weight, 'bn');

    return [
      escapeCSV(l.id),
      escapeCSV(l.customerId),
      escapeCSV(l.customerName),
      escapeCSV(l.customerPhone),
      escapeCSV(l.customerAddress),
      escapeCSV(l.referenceName ? `${l.referenceName} (${l.referencePhone || ''})` : ''),
      escapeCSV(l.collateral.vaultBoxNumber),
      escapeCSV(l.collateral.karat),
      escapeCSV(weightStr),
      escapeCSV(l.collateral.weight.grams),
      escapeCSV(l.collateral.piecesCount),
      escapeCSV(l.collateral.itemDescription),
      escapeCSV(l.principalAmount),
      escapeCSV(`${l.monthlyProfitRate}%`),
      escapeCSV(l.monthlyProfitAmount),
      escapeCSV(l.startDate),
      escapeCSV(`${paidCount}/12`),
      escapeCSV(l.totalProfitPaid),
      escapeCSV(l.status === 'active' ? 'সক্রিয় (Active)' : 'খালাসকৃত (Closed)'),
      escapeCSV(l.releaseDate || '—'),
      escapeCSV(l.finalPaidAmount || '—'),
    ].join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Adi_Subudh_Jewellers_Box_Loans_XL_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Export Day-Sheet transactions to an Excel-compatible CSV file
 */
export function exportDaySheetToExcel(entries: DaySheetEntry[], dateStr: string): void {
  const headers = [
    'তারিখ (Date)',
    'সময় (Time)',
    'ধরনের ক্যাটাগরি (Category)',
    'বিবরণ (Description)',
    'রেফারেন্স আইডি (Ref Txn)',
    'গ্রাহকের নাম (Customer)',
    'পরিশোধ মাধ্যম (Method)',
    'আগমণ / আয় (Inflow BDT)',
    'নির্গমন / ব্যয় (Outflow BDT)',
  ];

  const rows = entries.map((e) => {
    const isRev = e.type.startsWith('revenue');
    return [
      escapeCSV(e.date),
      escapeCSV(e.createdAt),
      escapeCSV(e.category),
      escapeCSV(e.description),
      escapeCSV(e.referenceTxnId || '—'),
      escapeCSV(e.referenceCustomerName || '—'),
      escapeCSV(e.paymentMethod.toUpperCase()),
      escapeCSV(isRev ? e.amount : 0),
      escapeCSV(!isRev ? e.amount : 0),
    ].join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Adi_Subudh_Jewellers_DaySheet_XL_${dateStr}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
