'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Expense,
  ExpenseFormData,
  FilterState,
  CustomCategory,
  CATEGORIES,
  CUSTOM_CATEGORY_COLOR_PALETTE,
  CUSTOM_CATEGORY_DEFAULT_ICON,
} from '@/types/expense';
import { loadExpenses, saveExpenses, loadCustomCategories, saveCustomCategories } from '@/lib/storage';
import { generateId } from '@/lib/utils';
import { parseISO } from 'date-fns';

function applyFilters(expenses: Expense[], filters: FilterState): Expense[] {
  return expenses.filter((e) => {
    if (filters.category !== 'All' && e.category !== filters.category) return false;
    if (filters.search) {
      const q = filters.search.toLowerCase();
      if (
        !e.description.toLowerCase().includes(q) &&
        !e.category.toLowerCase().includes(q)
      )
        return false;
    }
    if (filters.dateFrom) {
      const from = parseISO(filters.dateFrom);
      const expDate = parseISO(e.date);
      if (expDate < from) return false;
    }
    if (filters.dateTo) {
      const to = parseISO(filters.dateTo);
      const expDate = parseISO(e.date);
      if (expDate > to) return false;
    }
    return true;
  });
}

export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    category: 'All',
    dateFrom: '',
    dateTo: '',
    search: '',
  });

  useEffect(() => {
    setExpenses(loadExpenses());
    setCustomCategories(loadCustomCategories());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveExpenses(expenses);
  }, [expenses, hydrated]);

  useEffect(() => {
    if (hydrated) saveCustomCategories(customCategories);
  }, [customCategories, hydrated]);

  const addExpense = useCallback((data: ExpenseFormData) => {
    const expense: Expense = {
      id: generateId(),
      amount: parseFloat(data.amount),
      category: data.category,
      description: data.description.trim(),
      date: data.date,
      createdAt: new Date().toISOString(),
    };
    setExpenses((prev) => [expense, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
  }, []);

  const updateExpense = useCallback((id: string, data: ExpenseFormData) => {
    setExpenses((prev) =>
      prev
        .map((e) =>
          e.id === id
            ? {
                ...e,
                amount: parseFloat(data.amount),
                category: data.category,
                description: data.description.trim(),
                date: data.date,
              }
            : e
        )
        .sort((a, b) => b.date.localeCompare(a.date))
    );
  }, []);

  const deleteExpense = useCallback((id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const addCategory = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCustomCategories((prev) => {
      const exists = [...CATEGORIES, ...prev.map((c) => c.name)].some(
        (c) => c.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) return prev;
      const color = CUSTOM_CATEGORY_COLOR_PALETTE[prev.length % CUSTOM_CATEGORY_COLOR_PALETTE.length];
      return [...prev, { name: trimmed, color, icon: CUSTOM_CATEGORY_DEFAULT_ICON }];
    });
  }, []);

  const filteredExpenses = applyFilters(expenses, filters);
  const allCategories = [...CATEGORIES, ...customCategories.map((c) => c.name)];

  return {
    expenses,
    filteredExpenses,
    filters,
    setFilters,
    addExpense,
    updateExpense,
    deleteExpense,
    customCategories,
    allCategories,
    addCategory,
    hydrated,
  };
}
