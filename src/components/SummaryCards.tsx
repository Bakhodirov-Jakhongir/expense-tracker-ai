'use client';

import { Expense } from '@/types/expense';
import { formatCurrency, getTotalSpending, getMonthlySpending, getTopCategory } from '@/lib/utils';
import { CATEGORY_ICONS } from '@/types/expense';

interface Props {
  expenses: Expense[];
}

interface CardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent: string;
}

function Card({ title, value, subtitle, icon, accent }: CardProps) {
  return (
    <div className={`bg-white rounded-2xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500 font-medium">{title}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
          {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
        </div>
        <div className={`p-2.5 rounded-xl ${accent}`}>{icon}</div>
      </div>
    </div>
  );
}

export default function SummaryCards({ expenses }: Props) {
  const total = getTotalSpending(expenses);
  const monthly = getMonthlySpending(expenses);
  const topCat = getTopCategory(expenses);
  const count = expenses.length;

  const monthName = new Date().toLocaleString('default', { month: 'long' });

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Card
        title="Total Spending"
        value={formatCurrency(total)}
        subtitle={`${count} expense${count !== 1 ? 's' : ''} total`}
        accent="bg-indigo-100 text-indigo-600"
        icon={
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        }
      />
      <Card
        title={`${monthName} Spending`}
        value={formatCurrency(monthly)}
        subtitle="Current month"
        accent="bg-emerald-100 text-emerald-600"
        icon={
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        }
      />
      <Card
        title="Top Category"
        value={topCat ? topCat.category : '—'}
        subtitle={topCat ? formatCurrency(topCat.total) : 'No expenses yet'}
        accent="bg-amber-100 text-amber-600"
        icon={
          <span className="text-lg">
            {topCat ? CATEGORY_ICONS[topCat.category] : '📊'}
          </span>
        }
      />
      <Card
        title="Avg per Expense"
        value={count > 0 ? formatCurrency(total / count) : '$0.00'}
        subtitle="Across all expenses"
        accent="bg-violet-100 text-violet-600"
        icon={
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        }
      />
    </div>
  );
}
