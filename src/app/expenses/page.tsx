'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { useExpenses } from '@/hooks/useExpenses';
import ExpenseCard from '@/components/ExpenseCard';
import FilterBar from '@/components/FilterBar';
import Modal from '@/components/Modal';
import ExpenseForm from '@/components/ExpenseForm';
import { Expense, ExpenseFormData, FilterState } from '@/types/expense';
import { formatCurrency, exportToCSV } from '@/lib/utils';

const DEFAULT_FILTERS: FilterState = {
  category: 'All',
  dateFrom: '',
  dateTo: '',
  search: '',
};

export default function ExpensesPage() {
  const {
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
  } = useExpenses();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  function handleAdd() {
    setEditingExpense(null);
    setModalOpen(true);
  }

  function handleEdit(expense: Expense) {
    setEditingExpense(expense);
    setModalOpen(true);
  }

  function handleDelete(id: string) {
    setDeleteConfirm(id);
  }

  function confirmDelete() {
    if (!deleteConfirm) return;
    deleteExpense(deleteConfirm);
    setDeleteConfirm(null);
    toast.success('Expense deleted');
  }

  function handleFormSubmit(data: ExpenseFormData) {
    if (editingExpense) {
      updateExpense(editingExpense.id, data);
      toast.success('Expense updated');
    } else {
      addExpense(data);
      toast.success('Expense added');
    }
    setModalOpen(false);
    setEditingExpense(null);
  }

  if (!hydrated) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const totalFiltered = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  const isFiltered = filters.category !== 'All' || filters.dateFrom || filters.dateTo || filters.search;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Expenses</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {filteredExpenses.length} expense{filteredExpenses.length !== 1 ? 's' : ''}
            {isFiltered ? ' (filtered)' : ''}
            {filteredExpenses.length > 0 && ` · ${formatCurrency(totalFiltered)}`}
          </p>
        </div>
        <div className="flex gap-2">
          {expenses.length > 0 && (
            <button
              onClick={() => { exportToCSV(filteredExpenses); toast.success('Exported to CSV'); }}
              className="flex items-center gap-2 px-4 py-2 border border-gray-200 bg-white text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition shadow-sm"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Export CSV
            </button>
          )}
          <button
            onClick={handleAdd}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add Expense
          </button>
        </div>
      </div>

      {/* Filters */}
      <FilterBar
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(DEFAULT_FILTERS)}
        categories={allCategories}
      />

      {/* Expense list */}
      {filteredExpenses.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 flex flex-col items-center text-gray-400">
          <svg className="w-14 h-14 mb-4 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          {isFiltered ? (
            <>
              <p className="text-sm font-medium text-gray-500">No expenses match your filters</p>
              <button
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className="mt-3 text-sm text-indigo-600 hover:text-indigo-800 font-medium"
              >
                Clear filters
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-gray-500">No expenses yet</p>
              <button
                onClick={handleAdd}
                className="mt-3 text-sm text-indigo-600 hover:text-indigo-800 font-medium"
              >
                Add your first expense
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredExpenses.map((expense) => (
            <ExpenseCard
              key={expense.id}
              expense={expense}
              onEdit={handleEdit}
              onDelete={handleDelete}
              customCategories={customCategories}
            />
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={modalOpen}
        title={editingExpense ? 'Edit Expense' : 'Add New Expense'}
        onClose={() => { setModalOpen(false); setEditingExpense(null); }}
      >
        <ExpenseForm
          onSubmit={handleFormSubmit}
          onCancel={() => { setModalOpen(false); setEditingExpense(null); }}
          initialData={editingExpense}
          categories={allCategories}
          onAddCategory={addCategory}
        />
      </Modal>

      {/* Delete confirmation modal */}
      <Modal
        isOpen={!!deleteConfirm}
        title="Delete Expense"
        onClose={() => setDeleteConfirm(null)}
      >
        <p className="text-sm text-gray-600 mb-6">
          Are you sure you want to delete this expense? This action cannot be undone.
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => setDeleteConfirm(null)}
            className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button
            onClick={confirmDelete}
            className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition"
          >
            Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
