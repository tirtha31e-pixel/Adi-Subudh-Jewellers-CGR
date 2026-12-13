import { toBengaliNumber } from './goldMath';

export { toBengaliNumber };

export function formatBDT(amount: number, lang: 'bn' | 'en' = 'bn'): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));

  if (lang === 'bn') {
    return `৳${toBengaliNumber(formatted)}`;
  }
  return `৳${formatted}`;
}

export function formatDate(dateString: string, lang: 'bn' | 'en' = 'bn'): string {
  if (!dateString) return '—';
  
  const [year, month, day] = dateString.split('-');
  if (!year || !month || !day) return dateString;

  if (lang === 'bn') {
    const bnMonths = [
      'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
      'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
    ];
    const mIdx = parseInt(month, 10) - 1;
    return `${toBengaliNumber(parseInt(day, 10))} ${bnMonths[mIdx] || month}, ${toBengaliNumber(year)}`;
  }

  const enMonths = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  const mIdx = parseInt(month, 10) - 1;
  return `${parseInt(day, 10)} ${enMonths[mIdx] || month}, ${year}`;
}

export function generateTxnId(): string {
  const year = new Date().getFullYear();
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `ASJ-TXN-${year}-${randomNum}`;
}

export function generateCustomerId(): string {
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `ASJ-C-${randomNum}`;
}

export function generateReceiptNo(): string {
  const randomNum = Math.floor(10000 + Math.random() * 90000);
  return `RCT-${randomNum}`;
}
