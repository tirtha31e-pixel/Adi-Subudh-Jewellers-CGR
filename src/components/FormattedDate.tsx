import React from 'react';
import { Language } from '../types';
import { toBengaliNumber } from '../utils/numberConverter';

interface FormattedDateProps {
  dateString?: string;
  lang: Language;
  className?: string;
}

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const EN_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const FormattedDate: React.FC<FormattedDateProps> = ({
  dateString,
  lang,
  className = '',
}) => {
  if (!dateString) {
    return <span className={className}>—</span>;
  }

  const parts = dateString.split('-');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return (
      <span className={`${className} text-[#389BFF] font-semibold tabular-nums`.trim()}>
        {dateString}
      </span>
    );
  }

  const [year, month, day] = parts;
  const mIdx = parseInt(month, 10) - 1;
  const dayNum = parseInt(day, 10);

  if (Number.isNaN(dayNum) || mIdx < 0 || mIdx > 11) {
    return (
      <span className={`${className} text-[#389BFF] font-semibold tabular-nums`.trim()}>
        {dateString}
      </span>
    );
  }

  if (lang === 'bn') {
    return (
      <span className={`${className} text-[#389BFF] font-semibold tabular-nums`.trim()}>
        {toBengaliNumber(dayNum)} {BN_MONTHS[mIdx]}, {toBengaliNumber(year)}
      </span>
    );
  }

  return (
    <span className={`${className} text-[#389BFF] font-semibold tabular-nums`.trim()}>
      {dayNum} {EN_MONTHS[mIdx]}, {year}
    </span>
  );
};
