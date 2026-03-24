import { format, parseISO, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { Expense, CustomCategory, CATEGORY_COLORS } from '@/types/expense';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateStr: string): string {
  return format(parseISO(dateStr), 'MMM d, yyyy');
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getTotalSpending(expenses: Expense[]): number {
  return expenses.reduce((sum, e) => sum + e.amount, 0);
}

export function getMonthlySpending(expenses: Expense[], date: Date = new Date()): number {
  const start = startOfMonth(date);
  const end = endOfMonth(date);
  return expenses
    .filter((e) => {
      const d = parseISO(e.date);
      return isWithinInterval(d, { start, end });
    })
    .reduce((sum, e) => sum + e.amount, 0);
}

export function getTopCategory(expenses: Expense[]): { category: string; total: number } | null {
  if (expenses.length === 0) return null;
  const totals: Record<string, number> = {};
  for (const e of expenses) {
    totals[e.category] = (totals[e.category] ?? 0) + e.amount;
  }
  let topCat: string | null = null;
  let topVal = 0;
  for (const [cat, val] of Object.entries(totals)) {
    if (val > topVal) {
      topVal = val;
      topCat = cat;
    }
  }
  return topCat ? { category: topCat, total: topVal } : null;
}

export function getCategoryTotals(
  expenses: Expense[],
  customCategories: CustomCategory[] = []
): { category: string; total: number; color: string }[] {
  const totals: Record<string, number> = {};
  for (const e of expenses) {
    totals[e.category] = (totals[e.category] ?? 0) + e.amount;
  }
  const customColorMap = Object.fromEntries(customCategories.map((c) => [c.name, c.color]));
  return Object.entries(totals)
    .map(([category, total]) => ({
      category,
      total,
      color: CATEGORY_COLORS[category] ?? customColorMap[category] ?? '#6b7280',
    }))
    .sort((a, b) => b.total - a.total);
}

export function getMonthlyTrend(expenses: Expense[]): { month: string; total: number }[] {
  const totals: Record<string, number> = {};
  for (const e of expenses) {
    const key = format(parseISO(e.date), 'MMM yyyy');
    totals[key] = (totals[key] ?? 0) + e.amount;
  }
  // Get last 6 months
  const result = Object.entries(totals)
    .map(([month, total]) => ({ month, total }))
    .sort((a, b) => {
      const da = new Date(a.month);
      const db = new Date(b.month);
      return da.getTime() - db.getTime();
    })
    .slice(-6);
  return result;
}

export function exportToCSV(expenses: Expense[]): void {
  const headers = ['Date', 'Amount', 'Category', 'Description'];
  const rows = expenses.map((e) => [
    e.date,
    e.amount.toString(),
    e.category,
    `"${e.description.replace(/"/g, '""')}"`,
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `expenses-${format(new Date(), 'yyyy-MM-dd')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
