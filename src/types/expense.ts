export type Category = string;

export interface CustomCategory {
  name: string;
  color: string; // hex
  icon: string;  // emoji
}

export interface Expense {
  id: string;
  amount: number;
  category: Category;
  description: string;
  date: string; // ISO date string YYYY-MM-DD
  createdAt: string; // ISO timestamp
}

export interface ExpenseFormData {
  amount: string;
  category: Category;
  description: string;
  date: string;
}

export interface FilterState {
  category: Category | 'All';
  dateFrom: string;
  dateTo: string;
  search: string;
}

export const CATEGORIES: string[] = [
  'Food',
  'Transportation',
  'Entertainment',
  'Shopping',
  'Bills',
  'Other',
];

export const CATEGORY_COLORS: Record<string, string> = {
  Food: '#f59e0b',
  Transportation: '#3b82f6',
  Entertainment: '#8b5cf6',
  Shopping: '#ec4899',
  Bills: '#ef4444',
  Other: '#6b7280',
};

export const CATEGORY_BG: Record<string, string> = {
  Food: 'bg-amber-100 text-amber-800',
  Transportation: 'bg-blue-100 text-blue-800',
  Entertainment: 'bg-violet-100 text-violet-800',
  Shopping: 'bg-pink-100 text-pink-800',
  Bills: 'bg-red-100 text-red-800',
  Other: 'bg-gray-100 text-gray-700',
};

export const CATEGORY_ICONS: Record<string, string> = {
  Food: '🍔',
  Transportation: '🚗',
  Entertainment: '🎬',
  Shopping: '🛍️',
  Bills: '📄',
  Other: '📦',
};

export const CUSTOM_CATEGORY_COLOR_PALETTE: string[] = [
  '#10b981', '#f97316', '#06b6d4', '#84cc16',
  '#a855f7', '#f43f5e', '#14b8a6', '#eab308',
];

export const CUSTOM_CATEGORY_DEFAULT_ICON = '🏷️';
