import type { LucideIcon } from 'lucide-react';
import { FileText, Settings } from 'lucide-react';

export type WorkspaceModule = 'billing' | 'utilities';

export interface NavItem {
  id: WorkspaceModule;
  label: string;
  subtitle: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Billing',
    items: [{ id: 'billing', label: 'Billing', subtitle: 'Create & store GST bills', icon: FileText }],
  },
  {
    label: 'Settings',
    items: [{ id: 'utilities', label: 'Settings', subtitle: 'Owner password & backup', icon: Settings }],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap(group => group.items);

export const MODULE_META: Record<WorkspaceModule, { title: string; subtitle: string }> = Object.fromEntries(
  ALL_NAV_ITEMS.map(item => [item.id, { title: item.label, subtitle: item.subtitle }]),
) as Record<WorkspaceModule, { title: string; subtitle: string }>;
