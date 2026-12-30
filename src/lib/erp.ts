import type { CustomerDetails, InvoiceData, InvoiceTotals, QuantityUnit } from '../types';
import { COMPANY } from '../data/site';
import { GST_RATE, amountInWords, computeTotals, round2 } from './invoice';

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export type PartyType = 'Customer' | 'Supplier' | 'Both';

export interface Party {
  id: string;
  name: string;
  contact: string;
  type: PartyType;
  phone: string;
  email: string;
  gstin: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  /** Ledger area / route shown in the party picker (falls back to city). */
  ledgerArea?: string;
  /** Positive = customer owes the shop. Negative = the shop owes the party. */
  openingBalance: number;
  createdAt: string;
}

export type ItemCategory = 'Fabric' | 'Yarn' | 'Garment' | 'Other';

export interface Item {
  id: string;
  name: string;
  category: ItemCategory;
  hsn: string;
  unit: QuantityUnit;
  rate: number;
  openingStock: number;
  minStock: number;
  notes: string;
  createdAt: string;
}

export interface TransportDetails {
  bales: string;
  transport: string;
  place: string;
  lrNo: string;
  lrDate: string;
  lrThrough: string;
  weight: string;
  freight: string;
  mode: string;
}

export interface SaleLine {
  itemId: string;
  name: string;
  hsn: string;
  unit: QuantityUnit;
  qty: number;
  rate: number;
  amount: number;
}

export interface SalesInfo {
  /** Sales / Sales Return / other account the bill is posted to. */
  salesAccount: string;
  /** Current or Credit posting for the sales account. */
  accountMode: 'Current' | 'Credit';
  payTerms: string;
  orderDate: string;
  distance: string;
  godown: string;
  rateGroup: string;
  dispatch: string;
  goodsThrough: string;
  bankName: string;
  goodsSentTo: string;
  payType: string;
  agentName: string;
  commission: string;
}

export interface SaleInvoice {
  id: string;
  invoiceNo: string;
  date: string;
  partyId: string;
  lines: SaleLine[];
  transport: TransportDetails;
  notes: string;
  totals: InvoiceTotals;
  /** Legacy biller sales-information fields; absent on older stored bills. */
  salesInfo?: SalesInfo;
  createdAt: string;
}

export interface PurchaseLine {
  itemId: string;
  name: string;
  hsn: string;
  unit: QuantityUnit;
  qty: number;
  rate: number;
  amount: number;
}

export interface PurchaseTotals {
  gross: number;
  tax: number;
  cgst: number;
  sgst: number;
  igst: number;
  roundOff: number;
  netTotal: number;
  interState: boolean;
}

export interface PurchaseEntry {
  id: string;
  purchaseNo: string;
  supplierBillNo: string;
  date: string;
  partyId: string;
  lines: PurchaseLine[];
  notes: string;
  totals: PurchaseTotals;
  createdAt: string;
}

export type PaymentMode = 'Cash' | 'Bank' | 'UPI' | 'Cheque' | 'NEFT';

export interface MoneyEntry {
  id: string;
  kind: 'Payment' | 'Receipt';
  no: string;
  date: string;
  partyId: string;
  amount: number;
  mode: PaymentMode;
  reference: string;
  notes: string;
  createdAt: string;
}

export interface ChallanLine {
  itemId: string;
  name: string;
  hsn: string;
  unit: QuantityUnit;
  qty: number;
}

export interface DeliveryChallan {
  id: string;
  dcNo: string;
  date: string;
  partyId: string;
  lines: ChallanLine[];
  bales: string;
  vehicle: string;
  lrNo: string;
  lrDate: string;
  through: string;
  place: string;
  notes: string;
  createdAt: string;
}

export interface MonthPeriod {
  id: string;
  /** 1–12 */
  month: number;
  year: number;
  fromDate: string;
  toDate: string;
  notes: string;
  createdAt: string;
}

export interface ErpDb {
  version: 1;
  parties: Party[];
  items: Item[];
  sales: SaleInvoice[];
  purchases: PurchaseEntry[];
  entries: MoneyEntry[];
  challans: DeliveryChallan[];
  /** Saved month/year periods entered by the owner; optional on older books. */
  months?: MonthPeriod[];
}

export interface LedgerRow {
  id: string;
  date: string;
  type: 'Sales' | 'Purchase' | 'Receipt' | 'Payment';
  ref: string;
  particulars: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface MonthlyLedgerRow {
  /** YYYY-MM bucket key. */
  key: string;
  /** Short month label, e.g. "Dec 2026". */
  label: string;
  opening: number;
  debit: number;
  credit: number;
  closing: number;
}

/* ------------------------------------------------------------------ */
/* Constants & formatting                                             */
/* ------------------------------------------------------------------ */

export const STORAGE_KEY = 'obuli-tex-workspace-v1';

export const PARTY_TYPES: PartyType[] = ['Customer', 'Supplier', 'Both'];
export const ITEM_CATEGORIES: ItemCategory[] = ['Fabric', 'Yarn', 'Garment', 'Other'];
export const ITEM_UNITS: QuantityUnit[] = ['Pes', 'Meters', 'Kg'];
export const PAYMENT_MODES: PaymentMode[] = ['Cash', 'Bank', 'UPI', 'Cheque', 'NEFT'];

export const SALES_ACCOUNTS: string[] = [
  'Sales',
  'Sales - Wholesale',
  'Sales - Retail',
  'Sales Return',
  'Job Work Charges',
  'Other Income',
];

export const PAY_TERMS_OPTIONS: string[] = [
  'Cash',
  'Credit 15 Days',
  'Credit 30 Days',
  'Credit 45 Days',
  'Credit 60 Days',
  'Advance',
];

export const RATE_GROUPS: string[] = ['Wholesale', 'Retail', 'Agent', 'Export', 'Special'];

export const PAY_TYPE_OPTIONS: string[] = ['To Pay', 'Paid', 'Cash', 'Credit'];

export const emptySalesInfo = (): SalesInfo => ({
  salesAccount: 'Sales',
  accountMode: 'Credit',
  payTerms: 'Credit 30 Days',
  orderDate: '',
  distance: '',
  godown: 'Main Godown',
  rateGroup: 'Wholesale',
  dispatch: '',
  goodsThrough: '',
  bankName: '',
  goodsSentTo: '',
  payType: 'To Pay',
  agentName: '',
  commission: '',
});

export const EMPTY_TRANSPORT: TransportDetails = {
  bales: '1',
  transport: '',
  place: 'Salem',
  lrNo: '',
  lrDate: '',
  lrThrough: '',
  weight: '',
  freight: '',
  mode: 'To Pay',
};

export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalisePhone = (raw: string): string => {
  const digits = raw.replace(/\D/g, '');
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
};

const inr = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const qtyFormat = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
});

export const formatMoney = (value: number): string => inr.format(value);
export const formatQty = (value: number): string => qtyFormat.format(value);

export const unitShort = (unit: QuantityUnit): string => {
  if (unit === 'Meters') return 'm';
  if (unit === 'Pes') return 'pcs';
  return 'kg';
};

export const todayISO = (): string => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
};

export const isoToDisplay = (iso: string): string => {
  const [year, month, day] = iso.split('-');
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
};

let idCounter = 0;
export const uid = (prefix: string): string => {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
};

/* ------------------------------------------------------------------ */
/* Calculations                                                       */
/* ------------------------------------------------------------------ */

export const computePurchaseTotals = (grossAmount: number, supplierState: string): PurchaseTotals => {
  const interState = supplierState !== COMPANY.supplierState;
  const gross = round2(grossAmount);
  const tax = round2(gross * GST_RATE);
  const cgst = interState ? 0 : round2(tax / 2);
  const sgst = interState ? 0 : round2(tax / 2);
  const igst = interState ? tax : 0;
  const beforeRound = round2(gross + tax);
  const netTotal = Math.round(beforeRound);
  const roundOff = round2(netTotal - beforeRound);
  return { gross, tax, cgst, sgst, igst, roundOff, netTotal, interState };
};

export const nextSaleNo = (sales: SaleInvoice[]): string => {
  const highest = sales.reduce((max, sale) => {
    const value = Number.parseInt(sale.invoiceNo, 10);
    return Number.isFinite(value) ? Math.max(max, value) : max;
  }, 0);
  return String(highest + 1);
};

const maxNumericSuffix = (values: string[], prefix: string): number =>
  values.reduce((max, value) => {
    if (!value.startsWith(prefix)) return max;
    const parsed = Number.parseInt(value.slice(prefix.length), 10);
    return Number.isFinite(parsed) ? Math.max(max, parsed) : max;
  }, 0);

export const nextPurchaseNo = (purchases: PurchaseEntry[]): string =>
  `PUR-${String(maxNumericSuffix(purchases.map(entry => entry.purchaseNo), 'PUR-') + 1).padStart(3, '0')}`;

export const nextEntryNo = (entries: MoneyEntry[], kind: MoneyEntry['kind']): string => {
  const prefix = kind === 'Payment' ? 'PAY-' : 'RCP-';
  const values = entries.filter(entry => entry.kind === kind).map(entry => entry.no);
  return `${prefix}${String(maxNumericSuffix(values, prefix) + 1).padStart(3, '0')}`;
};

export const nextChallanNo = (challans: DeliveryChallan[]): string =>
  `DC-${String(maxNumericSuffix(challans.map(challan => challan.dcNo), 'DC-') + 1).padStart(3, '0')}`;

export const buildStockMap = (db: ErpDb): Record<string, number> => {
  const map: Record<string, number> = {};
  for (const item of db.items) map[item.id] = item.openingStock;
  for (const purchase of db.purchases) {
    for (const line of purchase.lines) {
      if (line.itemId in map) map[line.itemId] = round2((map[line.itemId] ?? 0) + line.qty);
    }
  }
  for (const sale of db.sales) {
    for (const line of sale.lines) {
      if (line.itemId in map) map[line.itemId] = round2((map[line.itemId] ?? 0) - line.qty);
    }
  }
  return map;
};

export const itemStock = (db: ErpDb, itemId: string): number => buildStockMap(db)[itemId] ?? 0;

export const buildBalanceMap = (db: ErpDb): Record<string, number> => {
  const map: Record<string, number> = {};
  for (const party of db.parties) map[party.id] = party.openingBalance;
  for (const sale of db.sales) {
    if (sale.partyId in map) map[sale.partyId] = round2((map[sale.partyId] ?? 0) + sale.totals.netTotal);
  }
  for (const purchase of db.purchases) {
    if (purchase.partyId in map) {
      map[purchase.partyId] = round2((map[purchase.partyId] ?? 0) - purchase.totals.netTotal);
    }
  }
  for (const entry of db.entries) {
    if (!(entry.partyId in map)) continue;
    const delta = entry.kind === 'Payment' ? entry.amount : -entry.amount;
    map[entry.partyId] = round2((map[entry.partyId] ?? 0) + delta);
  }
  return map;
};

export const partyBalance = (db: ErpDb, partyId: string): number => buildBalanceMap(db)[partyId] ?? 0;

export const buildLedger = (db: ErpDb, partyId: string): LedgerRow[] => {
  const party = db.parties.find(entry => entry.id === partyId);
  if (!party) return [];

  type DraftRow = Omit<LedgerRow, 'balance'>;
  const rows: DraftRow[] = [];

  for (const sale of db.sales) {
    if (sale.partyId !== partyId) continue;
    rows.push({
      id: sale.id,
      date: sale.date,
      type: 'Sales',
      ref: sale.invoiceNo,
      particulars: `Sales Invoice #${sale.invoiceNo}`,
      debit: sale.totals.netTotal,
      credit: 0,
    });
  }
  for (const purchase of db.purchases) {
    if (purchase.partyId !== partyId) continue;
    rows.push({
      id: purchase.id,
      date: purchase.date,
      type: 'Purchase',
      ref: purchase.purchaseNo,
      particulars: `Purchase ${purchase.purchaseNo}${purchase.supplierBillNo ? ` · Bill ${purchase.supplierBillNo}` : ''}`,
      debit: 0,
      credit: purchase.totals.netTotal,
    });
  }
  for (const entry of db.entries) {
    if (entry.partyId !== partyId) continue;
    const isPayment = entry.kind === 'Payment';
    rows.push({
      id: entry.id,
      date: entry.date,
      type: entry.kind,
      ref: entry.no,
      particulars: `${entry.kind} ${entry.no} · ${entry.mode}${entry.reference ? ` · ${entry.reference}` : ''}`,
      debit: isPayment ? entry.amount : 0,
      credit: isPayment ? 0 : entry.amount,
    });
  }

  rows.sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date)));

  let balance = party.openingBalance;
  return rows.map(row => {
    balance = round2(balance + row.debit - row.credit);
    return { ...row, balance };
  });
};

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const monthKey = (year: number, month: number): string =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;

export const monthLabel = (year: number, month: number): string => {
  const name = MONTH_NAMES[month - 1];
  return name ? `${name} ${year}` : `${month}/${year}`;
};

export const monthBounds = (year: number, month: number): { fromDate: string; toDate: string } => {
  const lastDay = new Date(year, month, 0).getDate();
  return {
    fromDate: `${monthKey(year, month)}-01`,
    toDate: `${monthKey(year, month)}-${String(lastDay).padStart(2, '0')}`,
  };
};

export interface MonthSummary {
  key: string;
  month: number;
  year: number;
  label: string;
  fromDate: string;
  toDate: string;
  notes: string;
  saved: boolean;
  bills: number;
  salesTotal: number;
  purchases: number;
  purchasesTotal: number;
  payments: number;
  paymentsTotal: number;
  receipts: number;
  receiptsTotal: number;
}

/** Saved month periods merged with every month that has transactions in the books. */
export const buildMonthSummaries = (db: ErpDb): MonthSummary[] => {
  const map = new Map<string, MonthSummary>();

  const ensure = (key: string, seed?: Partial<MonthSummary>): MonthSummary => {
    let entry = map.get(key);
    if (!entry) {
      const [yearText, monthText] = key.split('-');
      const year = Number.parseInt(yearText ?? '', 10);
      const month = Number.parseInt(monthText ?? '', 10);
      const bounds = Number.isFinite(year) && Number.isFinite(month)
        ? monthBounds(year, month)
        : { fromDate: '', toDate: '' };
      entry = {
        key,
        month,
        year,
        label: monthLabel(year, month),
        fromDate: bounds.fromDate,
        toDate: bounds.toDate,
        notes: '',
        saved: false,
        bills: 0,
        salesTotal: 0,
        purchases: 0,
        purchasesTotal: 0,
        payments: 0,
        paymentsTotal: 0,
        receipts: 0,
        receiptsTotal: 0,
      };
      map.set(key, entry);
    }
    if (seed) Object.assign(entry, seed);
    return entry;
  };

  for (const period of db.months ?? []) {
    if (!Number.isFinite(period.year) || !Number.isFinite(period.month)) continue;
    ensure(monthKey(period.year, period.month), {
      saved: true,
      fromDate: period.fromDate || monthBounds(period.year, period.month).fromDate,
      toDate: period.toDate || monthBounds(period.year, period.month).toDate,
      notes: period.notes,
    });
  }

  for (const sale of db.sales) {
    const bucket = ensure(sale.date.slice(0, 7));
    bucket.bills += 1;
    bucket.salesTotal = round2(bucket.salesTotal + sale.totals.netTotal);
  }
  for (const purchase of db.purchases) {
    const bucket = ensure(purchase.date.slice(0, 7));
    bucket.purchases += 1;
    bucket.purchasesTotal = round2(bucket.purchasesTotal + purchase.totals.netTotal);
  }
  for (const entry of db.entries) {
    const bucket = ensure(entry.date.slice(0, 7));
    if (entry.kind === 'Payment') {
      bucket.payments += 1;
      bucket.paymentsTotal = round2(bucket.paymentsTotal + entry.amount);
    } else {
      bucket.receipts += 1;
      bucket.receiptsTotal = round2(bucket.receiptsTotal + entry.amount);
    }
  }

  return [...map.values()].sort((a, b) => b.key.localeCompare(a.key));
};

/** Distinct years that have saved periods or transactions, newest first. */
export const buildYearOptions = (db: ErpDb): number[] => {
  const years = new Set<number>();
  for (const row of buildMonthSummaries(db)) if (Number.isFinite(row.year)) years.add(row.year);
  return [...years].sort((a, b) => b - a);
};

export const monthLabelFromKey = (key: string): string => {
  const [year, month] = key.split('-');
  const index = Number.parseInt(month ?? '', 10) - 1;
  if (!year || index < 0 || index > 11) return key;
  return `${MONTH_SHORT[index]} ${year}`;
};

/** One row per month with activity, carrying the opening and closing balance forward. */
export const buildMonthlyLedger = (db: ErpDb, partyId: string): MonthlyLedgerRow[] => {
  const party = db.parties.find(entry => entry.id === partyId);
  if (!party) return [];
  const rows = buildLedger(db, partyId);
  const buckets = new Map<string, { debit: number; credit: number }>();
  for (const row of rows) {
    const key = row.date.slice(0, 7);
    const bucket = buckets.get(key) ?? { debit: 0, credit: 0 };
    bucket.debit = round2(bucket.debit + row.debit);
    bucket.credit = round2(bucket.credit + row.credit);
    buckets.set(key, bucket);
  }
  let running = party.openingBalance;
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, bucket]) => {
      const opening = running;
      running = round2(running + bucket.debit - bucket.credit);
      return {
        key,
        label: monthLabelFromKey(key),
        opening,
        debit: bucket.debit,
        credit: bucket.credit,
        closing: running,
      };
    });
};

/** Positive balances are receivable (DR); negative are payable / advance (CR). */
export const ledgerBalanceLabel = (balance: number): string =>
  `${formatMoney(Math.abs(balance))} ${balance >= 0 ? 'DR' : 'CR'}`;

export const summariseQuantities = (lines: Array<{ unit: QuantityUnit; qty: number }>): string => {
  const totals: Record<QuantityUnit, number> = { Pes: 0, Meters: 0, Kg: 0 };
  for (const line of lines) totals[line.unit] = round2(totals[line.unit] + line.qty);
  const parts: string[] = [];
  if (totals.Pes > 0) parts.push(`${formatQty(totals.Pes)} Pes`);
  if (totals.Meters > 0) parts.push(`${formatQty(totals.Meters)} m`);
  if (totals.Kg > 0) parts.push(`${formatQty(totals.Kg)} kg`);
  return parts.join(' · ') || '—';
};

/* ------------------------------------------------------------------ */
/* Map a saved sale into the printed bill-book format                 */
/* ------------------------------------------------------------------ */

export const saleToInvoiceData = (sale: SaleInvoice, party: Party): InvoiceData => {
  const customer: CustomerDetails = {
    name: party.contact.trim() || party.name,
    business: party.name,
    gstin: party.gstin,
    phone: party.phone,
    email: party.email,
    address: party.address,
    city: party.city,
    state: party.state,
    pincode: party.pincode,
    bales: sale.transport.bales,
    transport: sale.transport.transport,
    place: sale.transport.place,
    lrNo: sale.transport.lrNo,
    lrDate: sale.transport.lrDate,
    lrThrough: sale.transport.lrThrough,
    weight: sale.transport.weight,
    freight: sale.transport.freight,
    mode: sale.transport.mode,
  };
  const rawOrderDate = sale.salesInfo?.orderDate?.trim() ?? '';
  const orderDate = /^\d{4}-\d{2}-\d{2}$/.test(rawOrderDate) ? isoToDisplay(rawOrderDate) : rawOrderDate;
  return {
    invoiceNo: sale.invoiceNo,
    issuedAt: isoToDisplay(sale.date),
    orderDate,
    customer,
    lines: sale.lines.map(line => ({
      fabricId: line.itemId,
      name: line.name,
      origin: '',
      hsn: line.hsn,
      meters: line.unit === 'Meters' ? line.qty : 0,
      pes: line.unit === 'Meters' ? 1 : line.qty,
      unit: line.unit,
      rate: line.rate,
      amount: line.amount,
    })),
    totals: sale.totals,
    amountInWords: amountInWords(sale.totals.netTotal),
    gstRate: GST_RATE,
  };
};

/* ------------------------------------------------------------------ */
/* Persistence                                                        */
/* ------------------------------------------------------------------ */

export const parseDbJson = (text: string): ErpDb | null => {
  try {
    const data: unknown = JSON.parse(text);
    if (!data || typeof data !== 'object') return null;
    const candidate = data as Partial<ErpDb>;
    if (candidate.version !== 1) return null;
    const collections = [
      candidate.parties,
      candidate.items,
      candidate.sales,
      candidate.purchases,
      candidate.entries,
      candidate.challans,
    ];
    if (!collections.every(Array.isArray)) return null;
    return candidate as ErpDb;
  } catch {
    return null;
  }
};

export const loadDb = (): ErpDb => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = parseDbJson(raw);
      if (parsed) return parsed;
    }
  } catch {
    // Storage can be blocked in private windows; the demo books still load.
  }
  return createSeedDb();
};

export const saveDb = (db: ErpDb): boolean => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return true;
  } catch {
    // Quota or blocked storage — keep working in memory.
    return false;
  }
};

export const emptyDb = (): ErpDb => ({
  version: 1,
  parties: [],
  items: [],
  sales: [],
  purchases: [],
  entries: [],
  challans: [],
  months: [],
});

export const downloadJson = (filename: string, data: unknown): void => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/* ------------------------------------------------------------------ */
/* Demo books — modelled on the Obuli Tex bill book and trade ledger  */
/* ------------------------------------------------------------------ */

export const createSeedDb = (): ErpDb => {
  const parties: Party[] = [
    {
      id: 'pty-mahaveer',
      name: 'Mahaveer Silk House',
      contact: 'Mahesh Jain',
      type: 'Customer',
      phone: '9876543210',
      email: '',
      gstin: '29ABMFM7290F1ZQ',
      address: 'Pai Complex 1',
      city: 'Shirali',
      state: 'Karnataka',
      pincode: '581354',
      openingBalance: 0,
      createdAt: '2026-04-08T09:00:00.000Z',
    },
    {
      id: 'pty-sakthi-silks',
      name: 'Sri Sakthi Silks',
      contact: 'K. Sakthivel',
      type: 'Customer',
      phone: '9843012345',
      email: '',
      gstin: '33AABFS1234C1Z5',
      address: '42, Brough Road',
      city: 'Erode',
      state: 'Tamil Nadu',
      pincode: '638001',
      openingBalance: 0,
      createdAt: '2026-04-12T09:00:00.000Z',
    },
    {
      id: 'pty-sakthi-tex',
      name: 'Sakthi Tex',
      contact: 'R. Sakthivel',
      type: 'Customer',
      phone: '9442056789',
      email: '',
      gstin: '33AAGFS5678E1Z3',
      address: '17, First Agraharam Street',
      city: 'Salem',
      state: 'Tamil Nadu',
      pincode: '636001',
      openingBalance: 0,
      createdAt: '2026-05-02T09:00:00.000Z',
    },
    {
      id: 'pty-mahalaxmi',
      name: 'Mahalaxmi Silks',
      contact: 'Rakesh Mehta',
      type: 'Customer',
      phone: '9820011223',
      email: '',
      gstin: '27ABMFM7290F1ZQ',
      address: 'Shop 12, Dadar West',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400028',
      openingBalance: 0,
      createdAt: '2026-06-15T09:00:00.000Z',
    },
    {
      id: 'pty-coimbatore',
      name: 'Coimbatore Cotton Mills',
      contact: 'S. Ramesh',
      type: 'Supplier',
      phone: '9843098765',
      email: '',
      gstin: '33AABCC5678D1Z2',
      address: 'SIDCO Industrial Estate',
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      pincode: '641021',
      openingBalance: 0,
      createdAt: '2026-04-05T09:00:00.000Z',
    },
    {
      id: 'pty-kanchi',
      name: 'Kanchipuram Weavers Co-op',
      contact: 'M. Devan',
      type: 'Supplier',
      phone: '9443176543',
      email: '',
      gstin: '33AABCK9012F1Z7',
      address: 'Weavers Colony, Pillaiyarpalayam',
      city: 'Kanchipuram',
      state: 'Tamil Nadu',
      pincode: '631502',
      openingBalance: 0,
      createdAt: '2026-04-05T09:00:00.000Z',
    },
    {
      id: 'pty-bhagalpur',
      name: 'Bhagalpur Tussar House',
      contact: 'Anil Kumar',
      type: 'Supplier',
      phone: '9431122334',
      email: '',
      gstin: '10AABCB3456G1Z8',
      address: 'Tilkamanjhi Market',
      city: 'Bhagalpur',
      state: 'Bihar',
      pincode: '812001',
      openingBalance: 0,
      createdAt: '2026-04-05T09:00:00.000Z',
    },
  ];

  const items: Item[] = [
    {
      id: 'itm-jari-kattam',
      name: '50s Jari Kattam No 226',
      category: 'Fabric',
      hsn: '540710',
      unit: 'Pes',
      rate: 570,
      openingStock: 140,
      minStock: 20,
      notes: 'Jari border kattam, 50s count — Salem staple.',
      createdAt: '2026-04-05T09:00:00.000Z',
    },
    {
      id: 'itm-cotton-yarn',
      name: '60s Count Cotton Yarn',
      category: 'Yarn',
      hsn: '5205',
      unit: 'Kg',
      rate: 265,
      openingStock: 850,
      minStock: 100,
      notes: 'Combed hank yarn for handloom warp.',
      createdAt: '2026-04-05T09:00:00.000Z',
    },
    {
      id: 'itm-viscose-yarn',
      name: '2/120s Viscose Yarn',
      category: 'Yarn',
      hsn: '5403',
      unit: 'Kg',
      rate: 238,
      openingStock: 420,
      minStock: 60,
      notes: 'Bright viscose, 2/120s twist.',
      createdAt: '2026-04-05T09:00:00.000Z',
    },
    {
      id: 'itm-dhoti',
      name: 'Cotton Dhoti 8x4',
      category: 'Garment',
      hsn: '6205',
      unit: 'Pes',
      rate: 480,
      openingStock: 18,
      minStock: 25,
      notes: 'Bleached 8x4 dhoti with gold border.',
      createdAt: '2026-04-06T09:00:00.000Z',
    },
    {
      id: 'itm-banarasi',
      name: 'Banarasi Katan Silk',
      category: 'Fabric',
      hsn: '5007',
      unit: 'Meters',
      rate: 2490,
      openingStock: 45,
      minStock: 5,
      notes: 'Kadhwa brocade in real zari.',
      createdAt: '2026-04-06T09:00:00.000Z',
    },
    {
      id: 'itm-kanjivaram',
      name: 'Kanjivaram Pure Silk',
      category: 'Fabric',
      hsn: '5007',
      unit: 'Meters',
      rate: 3890,
      openingStock: 28,
      minStock: 4,
      notes: 'Korvai three-shuttle border join.',
      createdAt: '2026-04-06T09:00:00.000Z',
    },
    {
      id: 'itm-chanderi',
      name: 'Chanderi Cotton-Silk',
      category: 'Fabric',
      hsn: '5212',
      unit: 'Meters',
      rate: 890,
      openingStock: 80,
      minStock: 10,
      notes: 'Sheer plain weave with fine zari checks.',
      createdAt: '2026-04-06T09:00:00.000Z',
    },
    {
      id: 'itm-chikankari',
      name: 'Chikankari Cotton',
      category: 'Fabric',
      hsn: '5208',
      unit: 'Meters',
      rate: 1290,
      openingStock: 60,
      minStock: 10,
      notes: 'Lucknow shadow-work embroidery.',
      createdAt: '2026-04-06T09:00:00.000Z',
    },
    {
      id: 'itm-linen',
      name: 'Belgian Flax Linen',
      category: 'Fabric',
      hsn: '5309',
      unit: 'Meters',
      rate: 1490,
      openingStock: 55,
      minStock: 10,
      notes: 'Garment-washed European flax.',
      createdAt: '2026-04-06T09:00:00.000Z',
    },
    {
      id: 'itm-pashmina',
      name: 'Kashmir Kani Pashmina',
      category: 'Fabric',
      hsn: '5111',
      unit: 'Meters',
      rate: 5990,
      openingStock: 2,
      minStock: 3,
      notes: 'Changthangi down, Kani twill.',
      createdAt: '2026-04-06T09:00:00.000Z',
    },
    {
      id: 'itm-blockprint',
      name: 'Jaipur Hand Block Print',
      category: 'Fabric',
      hsn: '5208',
      unit: 'Meters',
      rate: 640,
      openingStock: 90,
      minStock: 15,
      notes: 'Sanganeri indigo and madder blocks.',
      createdAt: '2026-04-06T09:00:00.000Z',
    },
    {
      id: 'itm-tussar',
      name: 'Tussar Raw Silk',
      category: 'Fabric',
      hsn: '5007',
      unit: 'Meters',
      rate: 1180,
      openingStock: 50,
      minStock: 8,
      notes: 'Bhagalpur slub plain weave.',
      createdAt: '2026-04-06T09:00:00.000Z',
    },
  ];

  const findItem = (id: string): Item => {
    const found = items.find(item => item.id === id);
    if (!found) throw new Error(`Seed item missing: ${id}`);
    return found;
  };
  const findParty = (id: string): Party => {
    const found = parties.find(party => party.id === id);
    if (!found) throw new Error(`Seed party missing: ${id}`);
    return found;
  };

  const saleLine = (itemId: string, qty: number, rate?: number): SaleLine => {
    const item = findItem(itemId);
    const resolvedRate = rate ?? item.rate;
    return {
      itemId: item.id,
      name: item.name,
      hsn: item.hsn,
      unit: item.unit,
      qty,
      rate: resolvedRate,
      amount: round2(qty * resolvedRate),
    };
  };

  const makeSale = (
    invoiceNo: string,
    date: string,
    partyId: string,
    lines: SaleLine[],
    transport: Partial<TransportDetails>,
    notes = '',
  ): SaleInvoice => {
    const party = findParty(partyId);
    const gross = round2(lines.reduce((sum, line) => sum + line.amount, 0));
    return {
      id: `seed-sale-${invoiceNo}`,
      invoiceNo,
      date,
      partyId,
      lines,
      transport: { ...EMPTY_TRANSPORT, ...transport },
      notes,
      totals: computeTotals(gross, party.state),
      createdAt: `${date}T10:00:00.000Z`,
    };
  };

  const purchaseLine = (itemId: string, qty: number, rate: number): PurchaseLine => {
    const item = findItem(itemId);
    return {
      itemId: item.id,
      name: item.name,
      hsn: item.hsn,
      unit: item.unit,
      qty,
      rate,
      amount: round2(qty * rate),
    };
  };

  const makePurchase = (
    purchaseNo: string,
    supplierBillNo: string,
    date: string,
    partyId: string,
    lines: PurchaseLine[],
    notes = '',
  ): PurchaseEntry => {
    const party = findParty(partyId);
    const gross = round2(lines.reduce((sum, line) => sum + line.amount, 0));
    return {
      id: `seed-${purchaseNo}`,
      purchaseNo,
      supplierBillNo,
      date,
      partyId,
      lines,
      notes,
      totals: computePurchaseTotals(gross, party.state),
      createdAt: `${date}T11:00:00.000Z`,
    };
  };

  const sales: SaleInvoice[] = [
    makeSale(
      '399',
      '2026-12-28',
      'pty-mahaveer',
      [saleLine('itm-jari-kattam', 60, 570)],
      {
        bales: '3',
        transport: 'VRL',
        place: 'Salem',
        lrNo: 'VRL-884210',
        lrDate: '28/12/2026',
        lrThrough: 'Gugai',
        weight: '72 kg',
        freight: 'To Pay',
        mode: 'To Pay',
      },
      'Reference bill-book entry — 2% cash discount with IGST.',
    ),
    makeSale(
      '398',
      '2026-12-24',
      'pty-sakthi-silks',
      [saleLine('itm-kanjivaram', 6, 3890), saleLine('itm-tussar', 4, 1180)],
      {
        bales: '2',
        transport: 'KPN',
        place: 'Salem',
        lrNo: 'KPN-55214',
        lrDate: '24/12/2026',
        lrThrough: 'Erode',
        weight: '18 kg',
        freight: 'Paid',
        mode: 'Paid',
      },
    ),
    makeSale(
      '397',
      '2026-12-18',
      'pty-mahalaxmi',
      [saleLine('itm-chanderi', 20, 890), saleLine('itm-linen', 10, 1490)],
      {
        bales: '2',
        transport: 'VRL',
        place: 'Salem',
        lrNo: 'VRL-883190',
        lrDate: '18/12/2026',
        lrThrough: 'Gugai',
        weight: '26 kg',
        freight: 'To Pay',
        mode: 'To Pay',
      },
    ),
    makeSale(
      '396',
      '2026-11-12',
      'pty-sakthi-tex',
      [saleLine('itm-blockprint', 30, 640)],
      {
        bales: '1',
        transport: 'Own',
        place: 'Salem',
        lrThrough: 'Direct delivery',
        weight: '12 kg',
        freight: 'Paid',
        mode: 'Paid',
      },
    ),
    makeSale(
      '395',
      '2026-11-05',
      'pty-mahalaxmi',
      [saleLine('itm-chikankari', 20, 1290)],
      {
        bales: '1',
        transport: 'VRL',
        place: 'Salem',
        lrNo: 'VRL-880012',
        lrDate: '05/11/2026',
        lrThrough: 'Gugai',
        weight: '15 kg',
        freight: 'To Pay',
        mode: 'To Pay',
      },
    ),
    makeSale(
      '394',
      '2026-10-18',
      'pty-mahaveer',
      [saleLine('itm-tussar', 15, 1180)],
      {
        bales: '1',
        transport: 'VRL',
        place: 'Salem',
        lrNo: 'VRL-877420',
        lrDate: '18/10/2026',
        lrThrough: 'Gugai',
        weight: '10 kg',
        freight: 'To Pay',
        mode: 'To Pay',
      },
    ),
    makeSale(
      '393',
      '2026-09-22',
      'pty-sakthi-tex',
      [saleLine('itm-jari-kattam', 40, 570)],
      {
        bales: '2',
        transport: 'Own',
        place: 'Salem',
        lrThrough: 'Direct delivery',
        weight: '48 kg',
        freight: 'Paid',
        mode: 'Paid',
      },
    ),
  ];

  const purchases: PurchaseEntry[] = [
    makePurchase('PUR-001', 'CCM/2412', '2026-12-20', 'pty-coimbatore', [
      purchaseLine('itm-cotton-yarn', 200, 250),
    ]),
    makePurchase('PUR-002', 'KWC/118', '2026-12-22', 'pty-kanchi', [
      purchaseLine('itm-kanjivaram', 12, 3100),
    ]),
    makePurchase('PUR-003', 'BTH/76', '2026-12-15', 'pty-bhagalpur', [
      purchaseLine('itm-tussar', 40, 920),
    ]),
    makePurchase('PUR-004', 'CCM/2389', '2026-11-28', 'pty-coimbatore', [
      purchaseLine('itm-viscose-yarn', 100, 220),
    ]),
  ];

  const entries: MoneyEntry[] = [
    {
      id: 'seed-rcp-001',
      kind: 'Receipt',
      no: 'RCP-001',
      date: '2026-12-26',
      partyId: 'pty-sakthi-silks',
      amount: 10000,
      mode: 'UPI',
      reference: 'UTR 6412 8891 2026',
      notes: 'Part payment against invoice 398.',
      createdAt: '2026-12-26T12:00:00.000Z',
    },
    {
      id: 'seed-rcp-002',
      kind: 'Receipt',
      no: 'RCP-002',
      date: '2026-12-29',
      partyId: 'pty-mahaveer',
      amount: 5000,
      mode: 'Cash',
      reference: '',
      notes: 'Cash received at the shop.',
      createdAt: '2026-12-29T12:00:00.000Z',
    },
    {
      id: 'seed-rcp-003',
      kind: 'Receipt',
      no: 'RCP-003',
      date: '2026-11-20',
      partyId: 'pty-mahalaxmi',
      amount: 30000,
      mode: 'NEFT',
      reference: 'NEFT HDFC 911204',
      notes: 'Against October and November supplies.',
      createdAt: '2026-11-20T12:00:00.000Z',
    },
    {
      id: 'seed-pay-001',
      kind: 'Payment',
      no: 'PAY-001',
      date: '2026-12-23',
      partyId: 'pty-coimbatore',
      amount: 20000,
      mode: 'Bank',
      reference: 'NEFT 7741902',
      notes: 'Part payment against PUR-001.',
      createdAt: '2026-12-23T12:00:00.000Z',
    },
    {
      id: 'seed-pay-002',
      kind: 'Payment',
      no: 'PAY-002',
      date: '2026-12-27',
      partyId: 'pty-kanchi',
      amount: 15000,
      mode: 'Cheque',
      reference: 'CHQ 440192',
      notes: 'Against PUR-002.',
      createdAt: '2026-12-27T12:00:00.000Z',
    },
    {
      id: 'seed-pay-003',
      kind: 'Payment',
      no: 'PAY-003',
      date: '2026-12-05',
      partyId: 'pty-coimbatore',
      amount: 10000,
      mode: 'UPI',
      reference: 'UTR 6405 2210 4420',
      notes: 'Advance against November yarn purchase.',
      createdAt: '2026-12-05T12:00:00.000Z',
    },
  ];

  const challans: DeliveryChallan[] = [
    {
      id: 'seed-dc-001',
      dcNo: 'DC-001',
      date: '2026-12-28',
      partyId: 'pty-mahaveer',
      lines: [{ itemId: 'itm-jari-kattam', name: '50s Jari Kattam No 226', hsn: '540710', unit: 'Pes', qty: 60 }],
      bales: '3',
      vehicle: 'TN 30 AB 4421',
      lrNo: 'VRL-884210',
      lrDate: '28/12/2026',
      through: 'Gugai',
      place: 'Salem',
      notes: 'Delivered along with invoice 399.',
      createdAt: '2026-12-28T12:30:00.000Z',
    },
    {
      id: 'seed-dc-002',
      dcNo: 'DC-002',
      date: '2026-12-24',
      partyId: 'pty-sakthi-silks',
      lines: [
        { itemId: 'itm-kanjivaram', name: 'Kanjivaram Pure Silk', hsn: '5007', unit: 'Meters', qty: 6 },
        { itemId: 'itm-tussar', name: 'Tussar Raw Silk', hsn: '5007', unit: 'Meters', qty: 4 },
      ],
      bales: '2',
      vehicle: 'TN 33 CD 9087',
      lrNo: 'KPN-55214',
      lrDate: '24/12/2026',
      through: 'Erode',
      place: 'Salem',
      notes: 'Delivered along with invoice 398.',
      createdAt: '2026-12-24T12:30:00.000Z',
    },
  ];

  return { version: 1, parties, items, sales, purchases, entries, challans };
};
