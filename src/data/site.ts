import type { ProcessStep, Testimonial } from '../types';

export const COMPANY = {
  name: 'Obuli Tex',
  tagline: 'Textiles & Silks · Salem',
  addressLines: [
    '41/22, North Muniyappan Kovil Street No.1',
    'Karungalpatty, Salem-636006',
    'Tamil Nadu, India',
  ],
  phones: ['+91 91504 29680', '+91 91504 07115'],
  phone: '+91 91504 29680',
  supplierState: 'Tamil Nadu',
  supplierStateCode: '33',
  gstin: '33ABYPO2406P1Z1',
  udyam: 'UDYAM-TN-20-0058154',
  bankLine: 'Axis Bank · Gugai Branch',
  account: '919020074676971',
  ifsc: 'UTIB0001109',
  jurisdiction: 'Salem',
} as const;

export const STATE_CODES: Record<string, string> = {
  'Jammu and Kashmir': '01',
  'Himachal Pradesh': '02',
  Punjab: '03',
  Chandigarh: '04',
  Uttarakhand: '05',
  Haryana: '06',
  Delhi: '07',
  Rajasthan: '08',
  'Uttar Pradesh': '09',
  Bihar: '10',
  Sikkim: '11',
  'Arunachal Pradesh': '12',
  Nagaland: '13',
  Manipur: '14',
  Mizoram: '15',
  Tripura: '16',
  Meghalaya: '17',
  Assam: '18',
  'West Bengal': '19',
  Jharkhand: '20',
  Odisha: '21',
  Chhattisgarh: '22',
  'Madhya Pradesh': '23',
  Gujarat: '24',
  'Dadra and Nagar Haveli and Daman and Diu': '26',
  Maharashtra: '27',
  Karnataka: '29',
  Goa: '30',
  Lakshadweep: '31',
  Kerala: '32',
  'Tamil Nadu': '33',
  Puducherry: '34',
  'Andaman and Nicobar Islands': '35',
  Telangana: '36',
  'Andhra Pradesh': '37',
  Ladakh: '38',
};

export const MARQUEE_ITEMS = [
  'Banarasi Katan',
  'Kanjivaram',
  'Chanderi',
  'Chikankari',
  'Belgian Linen',
  'Kani Pashmina',
  'Jaipur Block Print',
  'Tussar Raw Silk',
];

export const PROCESS_STEPS: ProcessStep[] = [
  {
    index: '01',
    title: 'Sourcing at the source',
    description:
      'Mulberry cocoons from Mysore, Kala cotton from Kutch, Changthangi down from the Changthang plateau. We buy direct from cooperatives and pay on delivery, in full.',
  },
  {
    index: '02',
    title: 'Colour from the earth',
    description:
      'Indigo vats, madder root, pomegranate rind, iron filings and turmeric. No azo dyes, no optical brighteners — colour is coaxed over days, not forced in an hour.',
  },
  {
    index: '03',
    title: 'Woven on the handloom',
    description:
      'Between 200 and 400 picks a day, depending on the pattern. Brocade, jamdani and Kani work are placed by hand, thread by thread, with nothing cut on the reverse.',
  },
  {
    index: '04',
    title: 'Finished, marked, signed',
    description:
      'Hand-washed in soft water, pressed on the reverse, and stamped with the weaver’s loom mark. Every bolt leaves with a batch card and a care stamp.',
  },
];

export const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      'The Kanjivaram bolt arrived with the loom mark still chalked on the end. Our Bridal clients have not stopped asking for it.',
    author: 'Meera Raghavan',
    role: 'Couture studio owner',
    city: 'Mumbai',
  },
  {
    quote:
      'I specify Obuli Tex linen on every residential project now. The dye tone is consistent from bolt to bolt, which is rarer than it should be.',
    author: 'Theo Marchetti',
    role: 'Interior designer',
    city: 'London',
  },
  {
    quote:
      'The tax invoice arrived printed like our old bill book, the GST split was right for inter-state, and the silk sold out twice in six weeks.',
    author: 'Ananya Sood',
    role: 'Buyer, concept store',
    city: 'New Delhi',
  },
];

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export const EMPTY_CUSTOMER = {
  name: '',
  business: '',
  gstin: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  bales: '1',
  transport: '',
  place: '',
  lrNo: '',
  lrDate: '',
  lrThrough: '',
  weight: '',
  freight: '',
  mode: 'To Pay',
};
