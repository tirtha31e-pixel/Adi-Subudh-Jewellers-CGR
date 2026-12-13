import { BoxLoan, NotificationType, NotificationChannel } from '../types';
import { formatBDT, formatDate, toBengaliNumber } from './numberConverter';
import { formatWeightString } from './goldMath';

export const SHOP_NAME = 'আদি সুবোধ জুয়েলার্স';
export const SHOP_LOCATION = 'বগলাবাজার, হবিগঞ্জ সদর';
export const SHOP_PHONE = '০১৭২৯-xxxxxx / ০৮৩১-xxxxx';

export function generateNotificationMessage(
  loan: BoxLoan,
  type: NotificationType,
  options?: {
    monthIndex?: number;
    amountPaid?: number;
    receiptNo?: string;
    monthsDueCount?: number;
    totalDueAmount?: number;
  }
): string {
  const { customerName, id, collateral, principalAmount, monthlyProfitAmount } = loan;
  const weightStr = formatWeightString(collateral.weight, 'bn');

  switch (type) {
    case 'new_loan_receipt':
      return `✨ ${SHOP_NAME} (হবিগঞ্জ) ✨\n` +
        `গচ্ছিত স্বর্ণ বিনিয়োগ রসিদ\n` +
        `--------------------------------\n` +
        `শ্রদ্ধেয়: ${customerName}\n` +
        `রসিদ / ট্রানজেকশন আইডি: ${id}\n` +
        `লকার বক্স নং: ${collateral.vaultBoxNumber}\n` +
        `গচ্ছিত স্বর্ণ: ${collateral.karat} ক্যারেট, ${weightStr}\n` +
        `বিবরণ: ${collateral.itemDescription} (${toBengaliNumber(collateral.piecesCount)} পিস)\n` +
        `বিনিয়োগকৃত মূল টাকা: ${formatBDT(principalAmount, 'bn')}\n` +
        `নির্ধারিত মাসিক মুনাফা: ${formatBDT(monthlyProfitAmount, 'bn')} (২% হারে)\n` +
        `তারিখ: ${formatDate(loan.startDate, 'bn')}\n` +
        `--------------------------------\n` +
        `আপনার স্বর্ণ আমাদের অগ্নিনির্বাপক ভল্ট বক্সে নিরাপদে সংরক্ষিত আছে।\n` +
        `ঠিকানা: ${SHOP_LOCATION}\n` +
        `যোগাযোগ: ${SHOP_PHONE}`;

    case 'monthly_payment_receipt': {
      const monthIdx = options?.monthIndex ?? 1;
      const amount = options?.amountPaid ?? monthlyProfitAmount;
      const receiptNo = options?.receiptNo ?? 'RCT-AUTO';
      return `✨ ${SHOP_NAME} (হবিগঞ্জ) ✨\n` +
        `মাসিক মুনাফা প্রাপ্তি স্বীকার রসিদ\n` +
        `--------------------------------\n` +
        `শ্রদ্ধেয়: ${customerName}\n` +
        `আমানত বক্স আইডি: ${id} (${collateral.vaultBoxNumber})\n` +
        `পরিশোধিত মাস: মাস ${toBengaliNumber(monthIdx)}\n` +
        `প্রাপ্ত টাকা: ${formatBDT(amount, 'bn')}\n` +
        `রসিদ নং: ${receiptNo}\n` +
        `তারিখ: ${formatDate(new Date().toISOString().split('T')[0], 'bn')}\n` +
        `--------------------------------\n` +
        `আপনার মাসিক মুনাফা সফলভাবে জমা হয়েছে। ধন্যবাদান্তে: আদি সুবোধ জুয়েলার্স।`;
    }

    case 'due_reminder': {
      const monthsDue = options?.monthsDueCount ?? 1;
      const totalDue = options?.totalDueAmount ?? (monthsDue * monthlyProfitAmount);
      return `⚠️ বকেয়া মুনাফা তাগাদা পত্র\n` +
        `${SHOP_NAME} (হবিগঞ্জ)\n` +
        `--------------------------------\n` +
        `শ্রদ্ধেয়: ${customerName}\n` +
        `আমানত বক্স আইডি: ${id} (${collateral.vaultBoxNumber})\n` +
        `বকেয়া মাস সংখ্যা: ${toBengaliNumber(monthsDue)} মাস\n` +
        `বকেয়া মুনাফার পরিমাণ: ${formatBDT(totalDue, 'bn')}\n` +
        `মূল বিনিয়োগ: ${formatBDT(principalAmount, 'bn')}\n` +
        `--------------------------------\n` +
        `অনুগ্রহ করে যথাশীঘ্র দোকানে এসে অথবা বিকাশ/ব্যাংকের মাধ্যমে বকেয়া মুনাফা পরিশোধ করে আপনার গচ্ছিত স্বর্ণের হিসাব সচল রাখার অনুরোধ করা হচ্ছে।\n` +
        `ঠিকানা: ${SHOP_LOCATION} | ফোন: ${SHOP_PHONE}`;
    }

    case 'release_certificate':
      return `🎉 স্বর্ণ খালাস ও চূড়ান্ত ছাড়পত্র 🎉\n` +
        `${SHOP_NAME} (হবিগঞ্জ)\n` +
        `--------------------------------\n` +
        `শ্রদ্ধেয়: ${customerName}\n` +
        `লকার বক্স ট্রানজেকশন আইডি: ${id}\n` +
        `খালাসকৃত স্বর্ণ: ${collateral.karat}, ${weightStr}\n` +
        `লকার বক্স ${collateral.vaultBoxNumber} থেকে সমস্ত গচ্ছিত অলংকার অক্ষত অবস্থায় গ্রাহককে বুঝিয়ে দেওয়া হয়েছে এবং যাবতীয় পাওনা পূর্ণ পরিশোধিত হয়েছে।\n` +
        `তারিখ: ${formatDate(loan.releaseDate || new Date().toISOString().split('T')[0], 'bn')}\n` +
        `--------------------------------\n` +
        `আদি সুবোধ জুয়েলার্স-এ আস্থা রাখার জন্য আপনাকে আন্তরিক ধন্যবাদ।`;

    default:
      return `শ্রদ্ধেয় ${customerName}, আদি সুবোধ জুয়েলার্স (হবিগঞ্জ) থেকে আপনার আমানত বক্স নং ${id} সংক্রান্ত জরুরি বার্তা। প্রয়োজনে যোগাযোগ করুন: ${SHOP_PHONE}`;
  }
}

/**
 * Standardize Bangladeshi phone number to international format (e.g. 8801712345678)
 */
export function formatBDPhoneForUrl(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `88${digits}`;
  return `880${digits}`;
}

export function buildWhatsAppLink(phone: string, text: string): string {
  const cleanPhone = formatBDPhoneForUrl(phone);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
}

export function buildSmsLink(phone: string, text: string): string {
  const cleanPhone = formatBDPhoneForUrl(phone);
  return `sms:+${cleanPhone}?body=${encodeURIComponent(text)}`;
}
