import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  BookOpen,
  Boxes,
  Calculator,
  FileText,
  LayoutDashboard,
  Package,
  Receipt,
  ScrollText,
  Settings,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';

export type WorkspaceModule =
  | 'dashboard'
  | 'parties'
  | 'items'
  | 'sales'
  | 'purchases'
  | 'receipts'
  | 'payments'
  | 'challans'
  | 'rates'
  | 'reports'
  | 'utilities';

export interface NavItem {
  id: WorkspaceModule;
  label: string;
  legacy: string;
  shortcut?: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Home',
    items: [{ id: 'dashboard', label: 'Dashboard', legacy: 'Home Menu', icon: LayoutDashboard }],
  },
  {
    label: 'Masters',
    items: [
      { id: 'parties', label: 'Parties & Ledgers', legacy: 'Ledger Create', shortcut: 'F4', icon: Users },
      { id: 'items', label: 'Items & Stock', legacy: 'Item Create', shortcut: 'F5', icon: Boxes },
    ],
  },
  {
    label: 'Transactions',
    items: [
      { id: 'sales', label: 'Sales Entry', legacy: 'Sales Entry / Bill Print', shortcut: 'F7', icon: FileText },
      { id: 'purchases', label: 'Purchase Entry', legacy: 'Purchase Entry', shortcut: 'F6', icon: Package },
      { id: 'receipts', label: 'Receipt Entry', legacy: 'Receipt Entry', shortcut: 'F9', icon: Receipt },
      { id: 'payments', label: 'Payment Entry', legacy: 'Payment Entry', shortcut: 'F8', icon: Wallet },
      { id: 'challans', label: 'Delivery Challan', legacy: 'DC Entry / Packing Slip', shortcut: 'F12', icon: Truck },
    ],
  },
  {
    label: 'Textile',
    items: [
      { id: 'rates', label: 'Sales Rate List', legacy: 'Yarn & Fabric Prices', shortcut: 'Ctrl+L', icon: ScrollText },
    ],
  },
  {
    label: 'Accounts & M.I.S',
    items: [
      { id: 'reports', label: 'Reports & Ledgers', legacy: 'M.I.S / Accounts', shortcut: 'F11', icon: BarChart3 },
    ],
  },
  {
    label: 'Utilities',
    items: [
      { id: 'utilities', label: 'Utilities & Backup', legacy: 'Control Settings / Export', icon: Settings },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap(group => group.items);

export const MODULE_META: Record<WorkspaceModule, { title: string; legacy: string }> = Object.fromEntries(
  ALL_NAV_ITEMS.map(item => [item.id, { title: item.label, legacy: item.legacy }]),
) as Record<WorkspaceModule, { title: string; legacy: string }>;

export const LEGACY_SHORTCUTS: Array<{ keys: string; label: string; module: WorkspaceModule; create?: boolean }> = [
  { keys: 'F4', label: 'Ledger Create', module: 'parties', create: true },
  { keys: 'F5', label: 'Item Create', module: 'items', create: true },
  { keys: 'F6', label: 'Purchase Entry', module: 'purchases', create: true },
  { keys: 'F7', label: 'Sales Entry', module: 'sales', create: true },
  { keys: 'F8', label: 'Payment Entry', module: 'payments', create: true },
  { keys: 'F9', label: 'Receipt Entry', module: 'receipts', create: true },
  { keys: 'F11', label: 'Ledger Details / Reports', module: 'reports' },
  { keys: 'F12', label: 'D.C. Entry', module: 'challans', create: true },
  { keys: 'Ctrl+L', label: 'Sales Rate List', module: 'rates' },
  { keys: 'Ctrl+K', label: 'Command Palette', module: 'dashboard' },
  { keys: 'Ctrl+S', label: 'Save books', module: 'dashboard' },
];

export const MODULE_ICON_MAP = Object.fromEntries(ALL_NAV_ITEMS.map(item => [item.id, item.icon])) as Record<
  WorkspaceModule,
  LucideIcon
>;

// Kept for utilities page quick reference
export const EXTRA_LEGACY_KEYS = [
  'Ctrl+F4 · Sales Entry',
  'Shift+F1 · Packing Slip',
  'Shift+F2 · Packing Print',
  'Ctrl+P · Yarn Sales Print',
  'Ctrl+F7 · Bill Print',
  'Ctrl+F12 · D.C. Print',
  'Ctrl+O · Item Wise Pending List',
  'Ctrl+W · Outstanding Payment Pending',
  'Ctrl+H · Sales Address Cover Print',
];

// Referenced so the icons above stay available to the module switcher.
export const SUITE_ICONS = { Calculator, BookOpen };
