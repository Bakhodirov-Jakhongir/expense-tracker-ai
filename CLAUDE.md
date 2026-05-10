# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start dev server at http://localhost:3000
npm run build    # Production build
npm run lint     # ESLint 9
```

There are no tests in this project.

## Architecture

**Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, recharts, date-fns, react-hot-toast. Data persists in **localStorage only** — no backend.

### Data Flow

```
localStorage ←→ src/lib/storage.ts ←→ src/hooks/useExpenses.ts ←→ pages/components
```

`useExpenses` is the single source of truth. Both pages (`/` and `/expenses`) instantiate this hook independently — they do not share state. The hook uses a `hydrated` flag to avoid SSR/client mismatch when reading localStorage.

### Key Files

| File | Purpose |
|------|---------|
| `src/types/expense.ts` | `Expense`, `ExpenseFormData`, `FilterState` types + `CATEGORIES`, `CATEGORY_COLORS`, `CATEGORY_ICONS` constants |
| `src/hooks/useExpenses.ts` | State + CRUD actions + filtering; auto-syncs to localStorage |
| `src/lib/utils.ts` | `formatCurrency`, `formatDate`, analytics helpers (`getCategoryTotals`, `getMonthlyTrend`), `exportToCSV` |
| `src/lib/storage.ts` | `loadExpenses()` / `saveExpenses()` wrappers around localStorage |

### Routes

- `/` — Dashboard: summary cards, spending charts (pie + bar via recharts), last 5 expenses
- `/expenses` — Full list with `FilterBar` (search, category, date range) and full CRUD

### Tailwind CSS v4

This project uses Tailwind v4's CSS-based config — **there is no `tailwind.config.ts`**. The entry point is `src/app/globals.css` with `@import "tailwindcss";`. Add custom styles there.

### Conventions

- All interactive components use `'use client'` directive.
- Dates are stored as ISO strings (`YYYY-MM-DD`); `createdAt` is a full ISO timestamp.
- Expenses are sorted by `date` descending on every mutation.
- CRUD uses modals: add/edit share `ExpenseForm` inside `Modal`; delete has a separate confirmation modal.
- User actions are confirmed with `react-hot-toast` notifications.
- Path alias: `@/*` → `./src/*` (configured in `tsconfig.json`).

### Important

Before you make any changes , create and checkout a feature branch named "feature/some-short-name".
Make and then commit your changes in this branch.
