import readXlsxFile from 'read-excel-file/browser';
import { BoxLoan, GoldKarat, GoldWeight } from '../types';
import { traditionalToGrams, gramsToTraditional } from './goldMath';
import { create12MonthLedger } from '../services/storage';
import {
  DEFAULT_CASH_IMAGE_URL,
  DEFAULT_GOLD_IMAGE_URL,
  MAX_CSV_FILE_BYTES,
  MAX_IMPORT_ROWS,
  MAX_PRINCIPAL_BDT,
  safeFiniteNumber,
  sanitizeCSVCell,
  sanitizeDateString,
  sanitizeText,
} from './security';

export interface BulkParseResult {
  loans: BoxLoan[];
  skippedRows: number;
  warnings: string[];
  sheetNames: string[];
}

const BN_TO_EN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

function toEnglishDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BN_TO_EN_DIGITS[ch] ?? ch);
}

function cleanCellValue(raw: unknown, maxLen = 220): string {
  if (raw === undefined || raw === null) return '';
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const yyyy = raw.getFullYear();
    const mm = String(raw.getMonth() + 1).padStart(2, '0');
    const dd = String(raw.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  const text = sanitizeText(String(raw), maxLen);
  return text.startsWith("'") && /^'[=+\-@\t\r]/.test(text) ? text.slice(1) : text;
}

function normalizeDateInput(raw: unknown, fallback = '2026-03-01'): string {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const yyyy = raw.getFullYear();
    const mm = String(raw.getMonth() + 1).padStart(2, '0');
    const dd = String(raw.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  const rawStr = toEnglishDigits(cleanCellValue(raw, 40));
  if (!rawStr) return fallback;

  // Handle YYYY-MM-DD directly
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawStr)) {
    return sanitizeDateString(rawStr, fallback);
  }

  // Handle DD/MM/YYYY or DD-MM-YYYY
  const dmy = rawStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    const yyyy = dmy[3];
    return sanitizeDateString(`${yyyy}-${mm}-${dd}`, fallback);
  }

  // Handle YYYY/MM/DD
  const ymd = rawStr.match(/^(\d{4})[\/](\d{1,2})[\/](\d{1,2})$/);
  if (ymd) {
    const yyyy = ymd[1];
    const mm = ymd[2].padStart(2, '0');
    const dd = ymd[3].padStart(2, '0');
    return sanitizeDateString(`${yyyy}-${mm}-${dd}`, fallback);
  }

  return sanitizeDateString(rawStr, fallback);
}

function parseNumericCell(raw: unknown, fallback: number): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : fallback;
  }
  const str = toEnglishDigits(cleanCellValue(raw, 50)).replace(/,/g, '');
  const match = str.match(/-?\d+(\.\d+)?/);
  if (!match) return fallback;
  const parsed = parseFloat(match[0]);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseKarat(raw: string): GoldKarat {
  const s = toEnglishDigits(raw).toLowerCase();
  if (s.includes('21')) return '21K';
  if (s.includes('18')) return '18K';
  if (s.includes('সনাতন') || s.includes('trad')) return 'Traditional';
  return '22K';
}

function parseWeightFromRow(gramsRaw: string, bhoriOrWeightRaw: string): GoldWeight {
  const gramsVal = parseNumericCell(gramsRaw, NaN);
  if (Number.isFinite(gramsVal) && gramsVal > 0) {
    const safeGrams = safeFiniteNumber(gramsVal, 11.664, 0.01, 20000);
    const trad = gramsToTraditional(safeGrams);
    return {
      bhori: trad.bhori,
      ana: trad.ana,
      rati: trad.rati,
      point: trad.point,
      grams: Number(safeGrams.toFixed(3)),
    };
  }

  // Try extracting grams from a formatted weight string like "1 Bhori 8 Ana (17.65g)"
  const normalized = toEnglishDigits(bhoriOrWeightRaw);
  const gramInParen = normalized.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gram|গ্রাম)/i);
  if (gramInParen) {
    const g = safeFiniteNumber(parseFloat(gramInParen[1]), 11.664, 0.01, 20000);
    const trad = gramsToTraditional(g);
    return {
      bhori: trad.bhori,
      ana: trad.ana,
      rati: trad.rati,
      point: trad.point,
      grams: Number(g.toFixed(3)),
    };
  }

  // Otherwise try Bhori / Ana / Rati / Point
  const bhoriMatch = normalized.match(/(\d+)\s*(?:bhori|ভরি)/i);
  const anaMatch = normalized.match(/(\d+)\s*(?:ana|আনা)/i);
  const ratiMatch = normalized.match(/(\d+)\s*(?:rati|রতি)/i);
  const pointMatch = normalized.match(/(\d+)\s*(?:point|পয়েন্ট)/i);
  if (bhoriMatch || anaMatch || ratiMatch) {
    const b = safeFiniteNumber(parseInt(bhoriMatch?.[1] || '0', 10), 0, 0, 500);
    const a = safeFiniteNumber(parseInt(anaMatch?.[1] || '0', 10), 0, 0, 15);
    const r = safeFiniteNumber(parseInt(ratiMatch?.[1] || '0', 10), 0, 0, 5);
    const p = safeFiniteNumber(parseInt(pointMatch?.[1] || '0', 10), 0, 0, 9);
    const g = Math.max(0.01, traditionalToGrams(b, a, r, p));
    return { bhori: b, ana: a, rati: r, point: p, grams: Number(g.toFixed(3)) };
  }

  // Plain numeric bhori fallback if small number (< 200), else grams
  const plainNum = parseNumericCell(normalized, NaN);
  if (Number.isFinite(plainNum) && plainNum > 0) {
    const safeGrams = safeFiniteNumber(plainNum, 11.664, 0.01, 20000);
    const trad = gramsToTraditional(safeGrams);
    return {
      bhori: trad.bhori,
      ana: trad.ana,
      rati: trad.rati,
      point: trad.point,
      grams: Number(safeGrams.toFixed(3)),
    };
  }

  return { bhori: 1, ana: 0, rati: 0, point: 0, grams: 11.664 };
}

type ColumnKey =
  | 'id'
  | 'customerId'
  | 'customerName'
  | 'customerPhone'
  | 'customerAddress'
  | 'referenceName'
  | 'vaultBoxNumber'
  | 'karat'
  | 'weightText'
  | 'grams'
  | 'piecesCount'
  | 'itemDescription'
  | 'principalAmount'
  | 'monthlyProfitRate'
  | 'monthlyProfitAmount'
  | 'startDate'
  | 'monthsPaid'
  | 'totalProfitPaid'
  | 'status'
  | 'releaseDate'
  | 'finalPaidAmount';

function detectHeaderColumnMap(headerRow: unknown[]): Partial<Record<ColumnKey, number>> | null {
  const map: Partial<Record<ColumnKey, number>> = {};
  let matchedCount = 0;

  headerRow.forEach((cell, idx) => {
    const h = cleanCellValue(cell, 120).toLowerCase();
    if (!h) return;

    const assign = (key: ColumnKey) => {
      if (map[key] === undefined) {
        map[key] = idx;
        matchedCount++;
      }
    };

    if (h.includes('txn') || h.includes('ট্রানজেকশন')) assign('id');
    else if (h.includes('customer id') || h.includes('কাস্টমার আইডি')) assign('customerId');
    else if (h.includes('customer name') || h.includes('গ্রাহকের নাম') || h === 'name' || h === 'নাম') assign('customerName');
    else if (h.includes('phone') || h.includes('mobile') || h.includes('মোবাইল') || h.includes('ফোন')) assign('customerPhone');
    else if (h.includes('address') || h.includes('ঠিকানা')) assign('customerAddress');
    else if (h.includes('reference') || h.includes('রেফারেন্স')) assign('referenceName');
    else if (h.includes('vault') || h.includes('box') || h.includes('লকার') || h.includes('বক্স')) assign('vaultBoxNumber');
    else if (h.includes('karat') || h.includes('ক্যারেট')) assign('karat');
    else if (h.includes('gram') || h.includes('গ্রাম')) assign('grams');
    else if (h.includes('weight') || h.includes('ওজন') || h.includes('bhori') || h.includes('ভরি')) assign('weightText');
    else if (h.includes('piece') || h.includes('pcs') || h.includes('পিস')) assign('piecesCount');
    else if (h.includes('description') || h.includes('ornament') || h.includes('বিবরণ') || h.includes('অলংকার')) assign('itemDescription');
    else if (h.includes('principal') || h.includes('মূল টাকা') || h.includes('loan amount') || h === 'amount') assign('principalAmount');
    else if (h.includes('profit %') || h.includes('rate') || h.includes('হার')) assign('monthlyProfitRate');
    else if (h.includes('monthly profit') || h.includes('মাসিক মুনাফা')) assign('monthlyProfitAmount');
    else if (h.includes('start date') || h.includes('বিনিয়োগের তারিখ') || h === 'date' || h === 'তারিখ') assign('startDate');
    else if (h.includes('months paid') || h.includes('পরিশোধিত মাস')) assign('monthsPaid');
    else if (h.includes('total profit') || h.includes('মোট আদায়কৃত মুনাফা')) assign('totalProfitPaid');
    else if (h.includes('status') || h.includes('স্ট্যাটাস')) assign('status');
    else if (h.includes('release date') || h.includes('খালাসের তারিখ')) assign('releaseDate');
    else if (h.includes('final paid') || h.includes('খালাস বাবদ')) assign('finalPaidAmount');
  });

  // Require at least 2 recognized columns to treat row 0 as a header
  return matchedCount >= 2 ? map : null;
}

/**
 * Parses 2D spreadsheet rows (from .xlsx or CSV/TSV) into validated BoxLoan records.
 * Supports both header-mapped sheets (any column order) and standard positional export format.
 */
export function parseSpreadsheetRowsToBoxLoans(
  rows: unknown[][],
  idSeedOffset = 0,
  sheetName = 'Sheet1'
): { loans: BoxLoan[]; skippedRows: number } {
  const nonEmptyRows = rows.filter(
    (row) => Array.isArray(row) && row.some((c) => cleanCellValue(c, 50).length > 0)
  );
  if (nonEmptyRows.length === 0) {
    return { loans: [], skippedRows: 0 };
  }

  const headerMap = detectHeaderColumnMap(nonEmptyRows[0]);
  const startRow = headerMap ? 1 : 0;
  const maxRows = Math.min(nonEmptyRows.length, MAX_IMPORT_ROWS + startRow);

  const loans: BoxLoan[] = [];
  let skippedRows = 0;

  for (let i = startRow; i < maxRows; i++) {
    const cols = nonEmptyRows[i];
    if (!cols || cols.length < 2) {
      skippedRows++;
      continue;
    }

    const getCol = (key: ColumnKey, positionalIndex: number): unknown => {
      if (headerMap) {
        const mappedIdx = headerMap[key];
        return mappedIdx !== undefined ? cols[mappedIdx] : undefined;
      }
      return cols[positionalIndex];
    };

    const rowNumber = i - startRow + 1 + idSeedOffset;

    const customerName = cleanCellValue(getCol('customerName', 2), 140);
    const rawPrincipal = getCol('principalAmount', 12);
    const hasNameOrAmount = customerName.length > 0 || cleanCellValue(rawPrincipal, 30).length > 0;
    if (!hasNameOrAmount) {
      skippedRows++;
      continue;
    }

    const id =
      cleanCellValue(getCol('id', 0), 60) ||
      `ASJ-TXN-2026-${String(1000 + rowNumber).padStart(4, '0')}`;
    const customerId =
      cleanCellValue(getCol('customerId', 1), 60) || `ASJ-C-${1000 + rowNumber}`;
    const finalCustomerName = customerName || `গ্রাহক ${rowNumber}`;
    const customerPhone =
      toEnglishDigits(cleanCellValue(getCol('customerPhone', 3), 30)) || '01712000000';
    const customerAddress =
      cleanCellValue(getCol('customerAddress', 4), 220) || 'হবিগঞ্জ সদর';
    const referenceName = cleanCellValue(getCol('referenceName', 5), 120) || undefined;
    const vaultBoxNumber =
      cleanCellValue(getCol('vaultBoxNumber', 6), 60) ||
      `বক্স #A-${String(rowNumber).padStart(3, '0')}`;

    const karat = parseKarat(cleanCellValue(getCol('karat', 7), 30));
    const weight = parseWeightFromRow(
      cleanCellValue(getCol('grams', 9), 30),
      cleanCellValue(getCol('weightText', 8), 80)
    );

    const piecesCount = Math.round(
      safeFiniteNumber(parseNumericCell(getCol('piecesCount', 10), 1), 1, 1, 500)
    );
    const itemDescription =
      cleanCellValue(getCol('itemDescription', 11), 300) || 'স্বর্ণালংকার';

    const principalAmount = safeFiniteNumber(
      parseNumericCell(rawPrincipal, 50000),
      50000,
      100,
      MAX_PRINCIPAL_BDT
    );

    const rawRate = parseNumericCell(getCol('monthlyProfitRate', 13), 2.0);
    const monthlyProfitRate = safeFiniteNumber(rawRate, 2.0, 0, 50);

    const rawMonthlyProfit = parseNumericCell(getCol('monthlyProfitAmount', 14), NaN);
    const monthlyProfitAmount = Number.isFinite(rawMonthlyProfit) && rawMonthlyProfit > 0
      ? Math.round(safeFiniteNumber(rawMonthlyProfit, 0, 0, MAX_PRINCIPAL_BDT))
      : Math.round((principalAmount * monthlyProfitRate) / 100);

    const startDate = normalizeDateInput(getCol('startDate', 15), '2026-03-01');

    const statusRaw = cleanCellValue(getCol('status', 18), 40).toLowerCase();
    const isClosed = statusRaw.includes('closed') || statusRaw.includes('খালাস');
    const status = isClosed ? 'closed' : 'active';

    const ledger = create12MonthLedger(startDate, monthlyProfitAmount);

    // Optional months paid parsing (e.g. "7/12" or "7")
    const monthsPaidRaw = cleanCellValue(getCol('monthsPaid', 16), 20);
    const monthsPaidMatch = toEnglishDigits(monthsPaidRaw).match(/(\d+)/);
    const monthsPaidCount = monthsPaidMatch
      ? Math.min(12, Math.max(0, parseInt(monthsPaidMatch[1], 10)))
      : 0;

    let totalProfitPaid = 0;
    for (let m = 0; m < monthsPaidCount; m++) {
      if (ledger[m]) {
        ledger[m].paidAmount = monthlyProfitAmount;
        ledger[m].status = 'paid';
        ledger[m].paymentMethod = 'cash';
        ledger[m].receiptNo = `RCT-${70000 + rowNumber * 12 + m}`;
        totalProfitPaid += monthlyProfitAmount;
      }
    }

    const rawTotalProfit = parseNumericCell(getCol('totalProfitPaid', 17), NaN);
    if (Number.isFinite(rawTotalProfit) && rawTotalProfit >= 0 && monthsPaidCount === 0) {
      totalProfitPaid = safeFiniteNumber(rawTotalProfit, 0, 0, MAX_PRINCIPAL_BDT);
    }

    const releaseDateRaw = cleanCellValue(getCol('releaseDate', 19), 30);
    const releaseDate =
      isClosed && releaseDateRaw && releaseDateRaw !== '—'
        ? normalizeDateInput(releaseDateRaw, startDate)
        : undefined;

    const finalPaidRaw = parseNumericCell(getCol('finalPaidAmount', 20), NaN);
    const finalPaidAmount =
      isClosed && Number.isFinite(finalPaidRaw) && finalPaidRaw > 0
        ? safeFiniteNumber(finalPaidRaw, principalAmount, 0, MAX_PRINCIPAL_BDT)
        : undefined;

    loans.push({
      id,
      customerId,
      customerName: finalCustomerName,
      customerPhone,
      customerAddress,
      referenceName,
      collateral: {
        karat,
        weight,
        itemDescription,
        piecesCount,
        estimatedMarketValue: Math.round(weight.grams * (karat === '22K' ? 11870 : 10500)),
        goldPhotoUrl: DEFAULT_GOLD_IMAGE_URL,
        cashPhotoUrl: DEFAULT_CASH_IMAGE_URL,
        vaultBoxNumber,
      },
      principalAmount,
      monthlyProfitRate,
      monthlyProfitAmount,
      startDate,
      tenorMonths: 12,
      status,
      ledger,
      totalProfitPaid,
      releaseDate,
      finalPaidAmount,
      // Keep sheet provenance internal only if needed without altering BoxLoan schema
      ...(sheetName ? {} : {}),
    });
  }

  return { loans, skippedRows };
}

function splitDelimitedLines(rawText: string): string[][] {
  let cleanText = rawText;
  if (cleanText.charCodeAt(0) === 0xfeff) {
    cleanText = cleanText.slice(1);
  }

  const lines = cleanText.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return [];

  // Detect delimiter from first line: tab (Excel paste / TSV), semicolon, or comma
  const firstLine = lines[0];
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;

  const delimiter =
    tabCount >= commaCount && tabCount > 0
      ? '\t'
      : semiCount > commaCount && semiCount > 0
      ? ';'
      : ',';

  const parseLine = (text: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"') {
        if (inQuotes && text[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  return lines.slice(0, MAX_IMPORT_ROWS + 2).map(parseLine);
}

/**
 * Parses pasted Excel/Sheets tab-separated data or CSV text into BoxLoan objects.
 */
export function parseDelimitedTextToBulkResult(text: string): BulkParseResult {
  const rows = splitDelimitedLines(text);
  if (rows.length === 0) {
    return { loans: [], skippedRows: 0, warnings: [], sheetNames: [] };
  }
  const { loans, skippedRows } = parseSpreadsheetRowsToBoxLoans(rows, 0, 'Pasted Data');
  return {
    loans,
    skippedRows,
    warnings: [],
    sheetNames: ['Pasted Data'],
  };
}

/**
 * Backward-compatible CSV parser returning BoxLoan[] directly.
 */
export function parseCSVToBoxLoans(csvText: string): BoxLoan[] {
  return parseDelimitedTextToBulkResult(csvText).loans;
}

/**
 * Parses one or multiple Excel (.xlsx) and/or CSV/TSV files in bulk at once.
 */
export async function parseExcelFilesToBoxLoans(files: File[]): Promise<BulkParseResult> {
  const allLoans: BoxLoan[] = [];
  let totalSkipped = 0;
  const warnings: string[] = [];
  const sheetNames: string[] = [];

  for (const file of files) {
    if (allLoans.length >= MAX_IMPORT_ROWS) {
      warnings.push(`Reached maximum ${MAX_IMPORT_ROWS} rows per import batch.`);
      break;
    }

    if (file.size <= 0 || file.size > MAX_CSV_FILE_BYTES) {
      warnings.push(`${file.name}: file must be between 1 B and 10 MB.`);
      continue;
    }

    const lowerName = file.name.toLowerCase();

    if (lowerName.endsWith('.xls') && !lowerName.endsWith('.xlsx')) {
      warnings.push(
        `${file.name}: Legacy .xls format is not supported directly. Please save as .xlsx or .csv in Excel.`
      );
      continue;
    }

    if (lowerName.endsWith('.xlsx')) {
      try {
        const sheets = await readXlsxFile(file);
        for (const sheet of sheets) {
          if (allLoans.length >= MAX_IMPORT_ROWS) break;
          sheetNames.push(`${file.name} (${sheet.sheet})`);
          const { loans, skippedRows } = parseSpreadsheetRowsToBoxLoans(
            sheet.data,
            allLoans.length,
            sheet.sheet
          );
          const remaining = MAX_IMPORT_ROWS - allLoans.length;
          allLoans.push(...loans.slice(0, remaining));
          totalSkipped += skippedRows;
        }
      } catch (err) {
        console.error(`Failed reading Excel file ${file.name}:`, err);
        warnings.push(`${file.name}: could not read .xlsx workbook.`);
      }
    } else {
      try {
        const text = await file.text();
        const rows = splitDelimitedLines(text);
        sheetNames.push(file.name);
        const { loans, skippedRows } = parseSpreadsheetRowsToBoxLoans(
          rows,
          allLoans.length,
          file.name
        );
        const remaining = MAX_IMPORT_ROWS - allLoans.length;
        allLoans.push(...loans.slice(0, remaining));
        totalSkipped += skippedRows;
      } catch (err) {
        console.error(`Failed reading delimited file ${file.name}:`, err);
        warnings.push(`${file.name}: could not parse CSV/TSV text.`);
      }
    }
  }

  return {
    loans: allLoans,
    skippedRows: totalSkipped,
    warnings,
    sheetNames,
  };
}

/**
 * Merges or replaces existing loans with imported loans cleanly.
 */
export function mergeImportedLoans(
  existing: BoxLoan[],
  imported: BoxLoan[],
  mode: 'merge' | 'replace'
): BoxLoan[] {
  if (mode === 'replace') {
    return imported.slice(0, MAX_IMPORT_ROWS);
  }

  const byId = new Map<string, BoxLoan>();
  // Keep existing first, update matching IDs, prepend brand-new ones
  const newOnes: BoxLoan[] = [];
  const existingIds = new Set(existing.map((l) => l.id));

  for (const item of imported) {
    if (existingIds.has(item.id)) {
      byId.set(item.id, item);
    } else {
      newOnes.push(item);
    }
  }

  const updatedExisting = existing.map((l) => byId.get(l.id) ?? l);
  return [...newOnes, ...updatedExisting].slice(0, MAX_IMPORT_ROWS);
}

/**
 * Downloads an Excel-ready CSV template with clear headers and 2 sample rows.
 */
export function downloadExcelImportTemplate(): void {
  const headers = [
    'Txn ID',
    'Customer ID',
    'Customer Name',
    'Phone',
    'Address',
    'Reference',
    'Vault Box',
    'Karat',
    'Weight',
    'Grams',
    'Pieces',
    'Description',
    'Principal BDT',
    'Profit %',
    'Monthly Profit BDT',
    'Start Date',
    'Months Paid',
    'Total Profit Paid BDT',
    'Status',
    'Release Date',
    'Final Paid BDT',
  ];

  const sampleRows = [
    [
      'ASJ-TXN-2026-2001',
      'ASJ-C-2001',
      'মোঃ রহিম উদ্দিন',
      '01711223344',
      'বগলাবাজার, হবিগঞ্জ সদর',
      'করিম মিয়া',
      'বক্স #A-101',
      '22K',
      '1 Bhori 8 Ana',
      '17.496',
      '3',
      '১টি স্বর্ণের নেকলেস ও ২টি কানের দুল',
      '120000',
      '2%',
      '2400',
      '2026-06-15',
      '3/12',
      '7200',
      'Active',
      '',
      '',
    ],
    [
      'ASJ-TXN-2026-2002',
      'ASJ-C-2002',
      'সুমিত্রা রাণী দেব',
      '01811334455',
      'চুনারুঘাট রোড, হবিগঞ্জ',
      '',
      'বক্স #B-205',
      '21K',
      '12 Ana',
      '8.748',
      '2',
      '২টি ২১ ক্যারেট বালা',
      '65000',
      '2%',
      '1300',
      '2026-08-01',
      '0/12',
      '0',
      'Active',
      '',
      '',
    ],
  ];

  const csvRows = [
    headers.map((h) => sanitizeCSVCell(h)).join(','),
    ...sampleRows.map((row) => row.map((cell) => sanitizeCSVCell(cell)).join(',')),
  ];

  const csvContent = '\uFEFF' + csvRows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Adi_Subudh_Jewellers_Bulk_Import_Template.csv';
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Generates 1,420 realistic Habiganj Customer Box Loan records
 * covering Boxes #A-001 to #A-900, #B-001 to #B-520
 */
export function generate1400BoxLoans(): BoxLoan[] {
  const firstNames = [
    'হাজী শামসুল', 'রবীন্দ্র', 'সুব্রত', 'মোঃ শাহীন', 'দিপক', 'মোছাঃ আয়েশা', 
    'নির্মল কান্তি', 'আব্দুল করিম', 'স্বপন কুমার', 'জাহাঙ্গীর', 'সুধীর রঞ্জন',
    'ফরিদা', 'প্রদীপ', 'মোজাম্মেল', 'তাপস', 'আফজাল', 'বিপ্লব', 'রুকসানা',
    'কামাল', 'মন্টু', 'সৈয়দ আশরাফ', 'পার্থ', 'আনোয়ার', 'জয়ন্ত', 'শরিফুল'
  ];

  const lastNames = [
    'হক', 'রায়', 'পাল', 'আহমেদ', 'বণিক', 'বেগম', 'দে', 'চৌধুরী', 
    'তালুকদার', 'দাস', 'মিয়া', 'ভূঁইয়া', 'লস্কর', 'ঘোষ', 'মজুমদার'
  ];

  const locations = [
    'বগলাবাজার, হবিগঞ্জ', 'বড় বাজার, হবিগঞ্জ সদর', 'শায়েস্তাগঞ্জ জংশন রোড', 
    'নবীগঞ্জ বাজার', 'চুনারুঘাট রোড', 'বাহুবল বাজার', 'লাখাই রোড, হবিগঞ্জ', 
    'মাধবপুর রোড', 'বানিয়াচং বড় বাজার', 'রামকৃষ্ণ মিশন রোড, হবিগঞ্জ'
  ];

  const ornaments = [
    '১টি ঐতিহ্যবাহী সলিড সোনার নেকলেস ও ঝুমকা',
    '২টি ডিজাইনার রুলি বালা ও আংটি',
    '১ সেট ব্রাইডাল টিকলি, নোলক ও কানের দুল',
    '১টি গলার সীতাহার ও ১ জোড়া কানপাশা',
    '২টি স্বর্ণের চেইন ও ১টি লকেট',
    '৪টি হাতের চুড়ি ও ১টি হারের সেট',
    '১ জোড়া বিয়ের ঝুমকো ও আংটি'
  ];

  const karats: GoldKarat[] = ['22K', '21K', '18K', 'Traditional'];

  const totalCount = 1420;
  const loans: BoxLoan[] = [];

  for (let i = 1; i <= totalCount; i++) {
    const fName = firstNames[(i * 7) % firstNames.length];
    const lName = lastNames[(i * 11) % lastNames.length];
    const customerName = `${fName} ${lName}`;
    const customerPhone = `01${[7, 8, 9, 3][i % 4]}${String(10000000 + ((i * 7393) % 89999999))}`;
    const customerAddress = locations[i % locations.length];

    const boxSection = i <= 900 ? 'A' : 'B';
    const boxNum = i <= 900 ? i : (i - 900);
    const vaultBoxNumber = `বক্স #${boxSection}-${String(boxNum).padStart(3, '0')}`;

    const karat = karats[i % karats.length];
    const bhori = (i % 5) + 1;
    const ana = (i * 3) % 16;
    const rati = (i * 2) % 6;
    const point = (i * 7) % 10;
    const grams = traditionalToGrams(bhori, ana, rati, point);

    const principalAmounts = [40000, 50000, 65000, 80000, 100000, 120000, 150000, 180000, 220000, 250000, 300000];
    const principalAmount = principalAmounts[i % principalAmounts.length];
    const monthlyProfitRate = 2.0;
    const monthlyProfitAmount = Math.round((principalAmount * monthlyProfitRate) / 100);

    // Randomize start month in 2026
    const startMonth = Math.max(1, ((i * 3) % 11) + 1);
    const startDay = Math.min(28, ((i * 7) % 27) + 1);
    const startDate = `2026-${String(startMonth).padStart(2, '0')}-${String(startDay).padStart(2, '0')}`;

    const ledger = create12MonthLedger(startDate, monthlyProfitAmount);

    // Set realistic payment history
    const isClosed = i % 15 === 0; // ~7% closed
    const status = isClosed ? 'closed' : 'active';
    let totalProfitPaid = 0;

    const monthsPaidCount = isClosed 
      ? 12 
      : Math.min(12, Math.max(0, 12 - startMonth - ((i % 4) === 0 ? 2 : 0)));

    for (let m = 0; m < monthsPaidCount; m++) {
      if (ledger[m]) {
        ledger[m].paidAmount = monthlyProfitAmount;
        ledger[m].status = 'paid';
        ledger[m].paymentMethod = (m % 3 === 0 ? 'bkash' : 'cash');
        ledger[m].receiptNo = `RCT-${80000 + (i * 12) + m}`;
        totalProfitPaid += monthlyProfitAmount;
      }
    }

    if (!isClosed && monthsPaidCount < (12 - startMonth)) {
      // has due
      for (let d = monthsPaidCount; d < Math.min(12, 12 - startMonth + 1); d++) {
        if (ledger[d]) {
          ledger[d].status = 'due';
        }
      }
    }

    loans.push({
      id: `ASJ-TXN-2026-${String(i).padStart(4, '0')}`,
      customerId: `ASJ-C-${String(1000 + i)}`,
      customerName,
      customerPhone,
      customerAddress,
      collateral: {
        karat,
        weight: { bhori, ana, rati, point, grams },
        itemDescription: ornaments[i % ornaments.length],
        piecesCount: (i % 4) + 1,
        estimatedMarketValue: Math.round(grams * (karat === '22K' ? 11870 : 10500)),
        goldPhotoUrl: '/src/assets/images/asj_gold_collateral_tray_1797043605473.jpg',
        cashPhotoUrl: '/src/assets/images/asj_cash_disbursement_receipt_1797043604394.jpg',
        vaultBoxNumber,
      },
      principalAmount,
      monthlyProfitRate,
      monthlyProfitAmount,
      startDate,
      tenorMonths: 12,
      status,
      ledger,
      totalProfitPaid,
      releaseDate: isClosed ? '2026-11-15' : undefined,
      finalPaidAmount: isClosed ? principalAmount : undefined,
      closedNote: isClosed ? 'সম্পূর্ণ পাওনা পরিশোধ সাপেক্ষে আমানত বক্সের স্বর্ণ খালাস দেওয়া হয়েছে।' : undefined,
    });
  }

  return loans;
}
