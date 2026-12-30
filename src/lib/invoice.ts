import type { BasketItem, CustomerDetails, InvoiceData, InvoiceLine, InvoiceTotals } from '../types';
import { fabricById } from '../data/fabrics';
import { COMPANY, STATE_CODES } from '../data/site';

export const GST_RATE = 0.05;
export const CASH_DISCOUNT_RATE = 0.02;
export const MAX_METERS_PER_LINE = 500;

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrCompact = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export const formatINR = (value: number): string => inr.format(value);
export const formatINRCompact = (value: number): string => inrCompact.format(value);

export const clampMeters = (meters: number): number => {
  if (!Number.isFinite(meters)) return 1;
  return Math.min(MAX_METERS_PER_LINE, Math.max(1, Math.floor(meters)));
};

// The printed bill book uses DD/MM/YYYY.
export const formatInvoiceDate = (date: Date): string => {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
};

export const financialYear = (date: Date): string => {
  const year = date.getFullYear();
  const start = date.getMonth() >= 3 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
};

export const createInvoiceNo = (date: Date): string => {
  const dayOfYear = Math.floor((date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86_400_000);
  const sequence = String(100 + dayOfYear).padStart(4, '0');
  return `OT/${financialYear(date)}/${sequence}`;
};

export const stateCodeFor = (state: string, gstin: string): string => {
  const prefix = gstin.trim().slice(0, 2);
  if (/^\d{2}$/.test(prefix)) return prefix;
  return STATE_CODES[state] ?? '';
};

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const twoDigits = (value: number): string => {
  if (value < 20) return ONES[value];
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return `${TENS[tens]}${ones ? ` ${ONES[ones]}` : ''}`;
};

const threeDigits = (value: number): string => {
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  const parts: string[] = [];
  if (hundreds) parts.push(`${ONES[hundreds]} Hundred`);
  if (rest) parts.push(twoDigits(rest));
  return parts.join(' ');
};

const integerToIndianWords = (input: number): string => {
  let value = Math.floor(Math.abs(input));
  if (value === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(value / 10_000_000);
  value %= 10_000_000;
  const lakh = Math.floor(value / 100_000);
  value %= 100_000;
  const thousand = Math.floor(value / 1000);
  value %= 1000;
  if (crore) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (value) parts.push(threeDigits(value));
  return parts.join(' ');
};

export const amountInWords = (amount: number): string => {
  const safe = Math.max(0, amount);
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);
  const base = `${integerToIndianWords(rupees)} ${rupees === 1 ? 'Rupee' : 'Rupees'}`;
  if (paise === 0) return `${base} Only`;
  return `${base} and ${twoDigits(paise)} ${paise === 1 ? 'Paise' : 'Paise'} Only`;
};

export const buildInvoiceLines = (items: BasketItem[]): InvoiceLine[] =>
  items.flatMap(item => {
    const fabric = fabricById(item.fabricId);
    if (!fabric) return [];
    const meters = clampMeters(item.meters);
    return [
      {
        fabricId: fabric.id,
        name: fabric.name,
        origin: fabric.origin,
        hsn: fabric.hsn,
        meters,
        rate: fabric.pricePerMeter,
        amount: round2(meters * fabric.pricePerMeter),
      },
    ];
  });

// Mirrors the bill book: 2% cash discount on the gross value, GST on the
// discounted value, then the net is rounded to the nearest rupee.
export const computeTotals = (grossAmount: number, customerState: string): InvoiceTotals => {
  const interState = customerState !== COMPANY.supplierState;
  const gross = round2(grossAmount);
  const cashDiscount = round2(gross * CASH_DISCOUNT_RATE);
  const subTotal = round2(gross - cashDiscount);
  const taxTotal = round2(subTotal * GST_RATE);
  const cgst = interState ? 0 : round2(taxTotal / 2);
  const sgst = interState ? 0 : round2(taxTotal / 2);
  const igst = interState ? taxTotal : 0;
  const beforeRound = round2(subTotal + taxTotal);
  const netTotal = Math.round(beforeRound);
  const roundOff = round2(netTotal - beforeRound);
  return { gross, cashDiscount, subTotal, cgst, sgst, igst, taxTotal, roundOff, netTotal, interState };
};

export const buildInvoice = (items: BasketItem[], customer: CustomerDetails, date: Date = new Date()): InvoiceData => {
  const lines = buildInvoiceLines(items);
  const gross = round2(lines.reduce((sum, line) => sum + line.amount, 0));
  const totals = computeTotals(gross, customer.state);
  return {
    invoiceNo: createInvoiceNo(date),
    issuedAt: formatInvoiceDate(date),
    customer,
    lines,
    totals,
    amountInWords: amountInWords(totals.netTotal),
    gstRate: GST_RATE,
  };
};
