import { GoldKarat, GoldWeight } from '../types';

export const GRAMS_PER_BHORI = 11.664;
export const POINTS_PER_BHORI = 960; // 16 * 6 * 10
export const POINTS_PER_ANA = 60;   // 6 * 10
export const POINTS_PER_RATI = 10;

// Gold rates in BDT per Bhori (Habiganj Gold Market Reference)
export const GOLD_RATES_PER_BHORI: Record<GoldKarat, number> = {
  '22K': 138500,
  '21K': 132200,
  '18K': 113300,
  'Traditional': 93500,
};

/**
 * Converts traditional units (Bhori, Ana, Rati, Point) to total grams
 */
export function traditionalToGrams(bhori: number, ana: number, rati: number, point: number): number {
  const totalPoints = (bhori * POINTS_PER_BHORI) + (ana * POINTS_PER_ANA) + (rati * POINTS_PER_RATI) + point;
  const grams = (totalPoints / POINTS_PER_BHORI) * GRAMS_PER_BHORI;
  return Number(grams.toFixed(3));
}

/**
 * Converts metric grams to traditional units (Bhori, Ana, Rati, Point)
 */
export function gramsToTraditional(grams: number): { bhori: number; ana: number; rati: number; point: number } {
  if (!grams || grams <= 0) {
    return { bhori: 0, ana: 0, rati: 0, point: 0 };
  }
  const totalPoints = Math.round((grams / GRAMS_PER_BHORI) * POINTS_PER_BHORI);
  
  const bhori = Math.floor(totalPoints / POINTS_PER_BHORI);
  const rem1 = totalPoints % POINTS_PER_BHORI;
  
  const ana = Math.floor(rem1 / POINTS_PER_ANA);
  const rem2 = rem1 % POINTS_PER_ANA;
  
  const rati = Math.floor(rem2 / POINTS_PER_RATI);
  const point = rem2 % POINTS_PER_RATI;
  
  return { bhori, ana, rati, point };
}

/**
 * Calculate total points from GoldWeight
 */
export function getWeightInPoints(weight: GoldWeight): number {
  return (weight.bhori * POINTS_PER_BHORI) + 
         (weight.ana * POINTS_PER_ANA) + 
         (weight.rati * POINTS_PER_RATI) + 
         weight.point;
}

/**
 * Calculate estimated market value of gold collateral
 */
export function calculateMarketValue(karat: GoldKarat, weight: GoldWeight): number {
  const ratePerBhori = GOLD_RATES_PER_BHORI[karat] || 138500;
  const ratePerPoint = ratePerBhori / POINTS_PER_BHORI;
  const totalPoints = getWeightInPoints(weight);
  return Math.round(totalPoints * ratePerPoint);
}

/**
 * Format traditional weight string in Bengali or English
 */
export function formatWeightString(weight: GoldWeight, lang: 'bn' | 'en' = 'bn'): string {
  const { bhori, ana, rati, point, grams } = weight;
  
  if (lang === 'bn') {
    const parts: string[] = [];
    if (bhori > 0) parts.push(`${toBengaliNumber(bhori)} ভরি`);
    if (ana > 0) parts.push(`${toBengaliNumber(ana)} আনা`);
    if (rati > 0) parts.push(`${toBengaliNumber(rati)} রতি`);
    if (point > 0 || parts.length === 0) parts.push(`${toBengaliNumber(point)} পয়েন্ট`);
    
    return `${parts.join(' ')} (${toBengaliNumber(grams.toFixed(2))} গ্রাম)`;
  }

  const parts: string[] = [];
  if (bhori > 0) parts.push(`${bhori} Bhori`);
  if (ana > 0) parts.push(`${ana} Ana`);
  if (rati > 0) parts.push(`${rati} Rati`);
  if (point > 0 || parts.length === 0) parts.push(`${point} Point`);

  return `${parts.join(' ')} (${grams.toFixed(2)}g)`;
}

export function toBengaliNumber(num: number | string): string {
  return String(num);
}
