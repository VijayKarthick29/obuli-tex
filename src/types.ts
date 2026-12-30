export type FabricCategory = 'Silk' | 'Cotton' | 'Linen' | 'Wool';

export type QuantityUnit = 'Meters' | 'Pes' | 'Kg';

export type SwatchPattern =
  | 'banarasi'
  | 'kanjivaram'
  | 'chanderi'
  | 'chikankari'
  | 'linen'
  | 'pashmina'
  | 'blockprint'
  | 'tussar';

export interface Fabric {
  id: string;
  name: string;
  category: FabricCategory;
  origin: string;
  composition: string;
  weave: string;
  gsm: number;
  widthCm: number;
  moq: number;
  hsn: string;
  pricePerMeter: number;
  badge: string;
  description: string;
  care: string[];
  pattern: SwatchPattern;
  image?: string;
}

export interface BasketItem {
  fabricId: string;
  meters: number;
}

export interface CustomerDetails {
  name: string;
  business: string;
  gstin: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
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

export interface InvoiceLine {
  fabricId: string;
  name: string;
  origin: string;
  hsn: string;
  meters: number;
  pes?: number;
  unit?: QuantityUnit;
  rate: number;
  amount: number;
}

export interface InvoiceTotals {
  gross: number;
  cashDiscount: number;
  subTotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  taxTotal: number;
  roundOff: number;
  netTotal: number;
  interState: boolean;
}

export interface InvoiceData {
  invoiceNo: string;
  issuedAt: string;
  orderDate?: string;
  customer: CustomerDetails;
  lines: InvoiceLine[];
  totals: InvoiceTotals;
  amountInWords: string;
  gstRate: number;
}

export interface ProcessStep {
  index: string;
  title: string;
  description: string;
}

export interface Testimonial {
  quote: string;
  author: string;
  role: string;
  city: string;
}
