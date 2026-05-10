# Export Feature — Code Analysis

Comparing three separate implementations of data export across `feature-data-export-v1`, `feature-data-export-v2`, and `feature-data-export-v3`.

---

## Table of Contents

1. [Version 1 — Simple CSV Export](#version-1--simple-csv-export)
2. [Version 2 — Advanced Export Modal](#version-2--advanced-export-modal)
3. [Version 3 — Cloud Export Hub](#version-3--cloud-export-hub)
4. [Technical Deep Dive — Export Mechanics](#technical-deep-dive--export-mechanics)
5. [Cross-Version Comparison](#cross-version-comparison)
6. [Edge Cases & Error Handling](#edge-cases--error-handling)
7. [Recommendations](#recommendations)

---

## Version 1 — Simple CSV Export

**Branch:** `feature-data-export-v1`
**Commit:** `be2bb61`
**Scope:** 1 file modified, ~16 lines of new code

### Files Changed

| File | Change |
|------|--------|
| `src/lib/utils.ts` | Added `exportToCSV` function (~16 lines) |

No new files created. No new dependencies. The export button was already present in `page.tsx` from the initial implementation — only the column order in `exportToCSV` was corrected (Category moved before Amount to match spec).

### Architecture Overview

Entirely embedded in the existing utility module. The export is a single pure function that takes an array of expenses and synchronously triggers a browser download. No component, no modal, no state — just a function call.

```
page.tsx
  └── onClick → exportToCSV(expenses)   // from src/lib/utils.ts
                    └── Blob → URL.createObjectURL → <a>.click()
```

### Key Components & Responsibilities

**`exportToCSV(expenses: Expense[]): void`** in `src/lib/utils.ts`

```typescript
export function exportToCSV(expenses: Expense[]): void {
  const headers = ['Date', 'Category', 'Amount', 'Description'];
  const rows = expenses.map((e) => [
    e.date,
    e.category,
    e.amount.toString(),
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
```

**Export button in `src/app/page.tsx`:**

```tsx
<button
  onClick={() => { exportToCSV(expenses); toast.success('Exported to CSV'); }}
  className="..."
>
  Export CSV
</button>
```

Button is conditionally rendered: `{expenses.length > 0 && <button ...>}`.

### Libraries & Dependencies

- `date-fns/format` — already imported, used for filename datestamp
- No new dependencies added

### State Management

None. Export is entirely synchronous and stateless. The button lives in the dashboard component's existing render tree with no new state variables.

### Implementation Patterns

- **Utility-function pattern**: export logic lives in a shared lib, not a component
- **Imperative DOM manipulation**: creates a phantom `<a>` element and clicks it
- **Blob URL pattern**: standard browser file download approach
- **RFC 4180 partial compliance**: quotes Description field and escapes internal double-quotes via doubling (`""`); other fields are not quoted (safe because they contain no commas)

### Code Complexity

**Cyclomatic complexity:** 1 (linear, no branches inside the function)
**State variables added:** 0
**Components added:** 0
**Lines of new code:** ~16

### Error Handling

None. The function assumes:
- `expenses` is a non-empty array (enforced by the conditional button render)
- `Blob` and `URL.createObjectURL` are available (modern browser assumed)
- `description` values may contain quotes (handled by escaping)

### Security Considerations

- No XSS risk — data is exported as a file, not rendered as HTML
- `URL.revokeObjectURL` is called immediately after `.click()`, which is correct but could theoretically revoke before the download starts in some older browsers (safe in practice)
- No input sanitization beyond quote escaping — field values containing newlines could break CSV parsing in strict parsers

### Performance

- **Memory:** Entire expenses array is serialised into a single string in memory. For very large datasets (10,000+ records), this could be slow to allocate, but is negligible for a personal expense tracker.
- **Time complexity:** O(n) where n = number of expenses
- No debouncing or async handling needed — synchronous operation completes in <1ms for typical data sizes

### Extensibility & Maintainability

**Strengths:**
- Trivial to understand in isolation
- Zero coupling — the function has no side effects beyond the download
- Easy to unit test with a DOM mock

**Weaknesses:**
- Hardcoded column order and field selection — adding a new column requires editing the function
- No way to filter or customise the export without modifying the function
- Cannot be extended to other formats without creating parallel functions
- Filename format is hardcoded

---

## Version 2 — Advanced Export Modal

**Branch:** `feature-data-export-v2`
**Commit:** `ab3130d`
**Scope:** 2 new files, 1 file modified, ~565 lines of new code

### Files Changed

| File | Change |
|------|--------|
| `src/lib/exporters.ts` | New file — CSV, JSON, PDF export engines (141 lines) |
| `src/components/ExportModal.tsx` | New file — full export UI modal (424 lines) |
| `src/app/page.tsx` | Modified — replaces inline export call with modal state |

### Architecture Overview

Three-layer separation: the dashboard holds modal state, the modal component owns all export configuration state, and the exporters module handles file generation.

```
page.tsx
  ├── state: exportOpen (boolean)
  └── <ExportModal>
        ├── state: format_type, dateFrom, dateTo, selectedCategories, filename, loading
        ├── useMemo: filtered (expenses after filters applied)
        ├── useMemo: totalAmount
        └── handleExport()
              ├── exportCSV()    ─┐
              ├── exportJSON()    ├── src/lib/exporters.ts
              └── exportPDF()   ─┘
                    └── window.open() → print()
```

### Key Components & Responsibilities

#### `src/lib/exporters.ts`

**`triggerDownload(content, filename, mimeType)`** — private helper
- Creates a `Blob`, generates an object URL, appends an invisible `<a>`, clicks it, and revokes the URL

**`exportCSV(expenses, filename)`**
- Headers: `Date, Category, Amount, Description`
- Amount: `.toFixed(2)` (monetary precision, improvement over v1's `.toString()`)
- Description: RFC 4180 double-quote escaping
- Appends `.csv` extension automatically

**`exportJSON(expenses, filename)`**
- Maps each expense to `{date, category, amount, description}`
- Serialises with `JSON.stringify(data, null, 2)` (pretty-printed)
- Appends `.json` extension

**`exportPDF(expenses, filename)`**
- Generates a full HTML document string (~60 lines of HTML+CSS) including:
  - Two stat boxes (total amount, record count)
  - Per-category summary table
  - Full expense detail table with a total row
  - Print-optimised CSS (`@media print`)
- Opens in a new browser window via `window.open('', '_blank')`
- Auto-triggers `window.print()` after a 400ms delay
- Does **not** produce a `.pdf` file directly — relies on the browser's Save as PDF dialog

#### `src/components/ExportModal.tsx`

**Props:**
```typescript
interface Props {
  isOpen: boolean;
  expenses: Expense[];
  onClose: () => void;
  onExported: () => void;
}
```

**State:**
```typescript
const [format_type, setFormatType] = useState<ExportFormat>('csv');
const [dateFrom, setDateFrom] = useState('');
const [dateTo, setDateTo] = useState('');
const [selectedCategories, setSelectedCategories] = useState<Set<Category>>(new Set(CATEGORIES));
const [filename, setFilename] = useState('');
const [loading, setLoading] = useState(false);
```

**Derived state (memoised):**
```typescript
const filtered = useMemo(
  () => expenses.filter(
    (e) => selectedCategories.has(e.category) && dateInRange(e.date, dateFrom, dateTo)
  ),
  [expenses, selectedCategories, dateFrom, dateTo]
);
const totalAmount = useMemo(() => filtered.reduce((sum, e) => sum + e.amount, 0), [filtered]);
```

**Key lifecycle hooks:**
- `useEffect([isOpen])` — resets all state when modal opens
- `useEffect([isOpen])` — locks `document.body.overflow` to prevent background scroll

**`handleExport()`:**
1. Guard: returns early if `filtered.length === 0`
2. Sets `loading = true`
3. Awaits an artificial 600ms delay (UX polish)
4. Resolves filename (custom or auto-generated fallback)
5. Dispatches to the appropriate exporter
6. Calls `onExported()` then `onClose()`

**`dateInRange(dateStr, from, to)`:**
- Uses `date-fns` `parseISO`, `isBefore`, `isAfter`, `isEqual`
- Boundaries are inclusive on both ends

**`FORMAT_META` configuration object:**
```typescript
type ExportFormat = 'csv' | 'json' | 'pdf';
const FORMAT_META: Record<ExportFormat, { label, ext, desc, icon, accent, ring }> = { ... }
```
Centralises all display properties (colour, icon, extension) for each format — the format selector buttons and footer text both read from this object.

**JSX structure:**
```
Modal overlay (fixed, backdrop blur)
  Modal container (max-w-4xl, two-column grid at lg breakpoint)
    Header (icon + title + close button)
    [Left panel — config]
      Format selector (3 cards)
      Date range (from/to date inputs)
      Category checkboxes (+ Select all / Deselect all toggle)
      Filename input (with extension suffix display)
    [Right panel — preview]
      Summary stats (3 stat boxes: records, total amount)
      Preview table (max 8 rows, overflow indicator)
    Footer
      Status text ("Exporting 12 records as CSV · filtered by date")
      Cancel + Export buttons (Export has spinner during loading)
```

**`PREVIEW_LIMIT = 8`** — first 8 matching records shown in preview table; overflow is shown as `"+ N more records not shown"`.

### Libraries & Dependencies

- `date-fns`: `parseISO`, `isBefore`, `isAfter`, `isEqual`, `format` — date comparison and filename
- All existing project dependencies — no new packages

### State Management

All export-specific state is **local to `ExportModal`**. The parent `page.tsx` only needs one boolean (`exportOpen`). This is a clean separation: the modal owns its own lifecycle and resets on open via `useEffect`.

Set-based category selection (`useState<Set<Category>>`) is idiomatic for multi-select toggle scenarios and avoids linear-scan lookups on toggle operations.

### Implementation Patterns

- **Controlled modal pattern**: `isOpen` prop drives visibility; parent holds no export state
- **Derived state via useMemo**: `filtered` and `totalAmount` are computed from state, never stored separately — eliminates sync bugs
- **Configuration object pattern**: `FORMAT_META` decouples display properties from logic
- **Artificial loading delay**: 600ms `setTimeout` gives the impression of async work for UX consistency
- **Scroll lock**: `document.body.style.overflow = 'hidden'` on open, restored on close via cleanup function

### Code Complexity

**Cyclomatic complexity:** ~8 (dateInRange: 4 branches; handleExport: 3 branches; toggle functions: 2 branches)
**State variables:** 6
**Components added:** 1 (ExportModal)
**Lines of new code:** ~565

### Error Handling

| Scenario | Handling |
|----------|----------|
| No records match filters | Export button disabled; empty state shown in preview |
| Empty custom filename | Falls back to auto-generated `expenses-YYYY-MM-DD` |
| PDF popup blocked | `window.open` returns `null` — **not checked**, download silently fails |
| `dateFrom > dateTo` | Not validated — user can set an impossible range; result is an empty filtered set |
| Deselect all categories | Allowed — results in empty filtered set and disabled export button |

### Security Considerations

- No user-generated HTML is injected into the running page
- The PDF exporter generates HTML via string concatenation and writes it to a new window via `win.document.write()`. The `description` field is written directly into HTML table cells without escaping — **a user-crafted description containing `<script>` tags would execute in the PDF preview window**. Low risk in a personal app (user attacks themselves), but a real vulnerability in a multi-user context.

### Performance

- `filtered` is memoised with correct dependencies — recomputes only when expenses, categories, dates change
- `totalAmount` is memoised from `filtered` — no double-iteration
- Preview is truncated to 8 rows — the DOM stays small regardless of dataset size
- For large datasets, the PDF HTML generation (O(n) string concatenation) could be slow; negligible for personal use

### Extensibility & Maintainability

**Strengths:**
- Adding a new format requires: adding a key to `ExportFormat`, adding an entry to `FORMAT_META`, adding a function to `exporters.ts`, adding a case to `handleExport`
- All filter logic is in one place (`useMemo` in `ExportModal`)
- `exporters.ts` functions are independently testable pure-ish functions

**Weaknesses:**
- `exportPDF` uses HTML injection — should use a proper PDF library if multi-user
- Artificial delay is hard-coded at 600ms — should be a constant or removed
- The modal is 424 lines in a single file — a large component for a single feature
- No export history — every export is ephemeral

---

## Version 3 — Cloud Export Hub

**Branch:** `feature-data-export-v3`
**Commit:** `bc46eed`
**Scope:** 3 new files, 2 files modified, ~1,000 lines of new code

### Files Changed

| File | Change |
|------|--------|
| `src/lib/exportHistory.ts` | New file — localStorage state management (111 lines) |
| `src/lib/exporters.ts` | New file — CSV + JSON only, no PDF (38 lines) |
| `src/app/export/page.tsx` | New file — full Export Hub page (823 lines) |
| `src/components/Navbar.tsx` | Added "Export Hub" nav link |
| `src/app/page.tsx` | Replaced inline export with `<Link href="/export">` |

### Architecture Overview

A dedicated page (`/export`) containing the entire export feature surface, with persistent state in `localStorage` and a data-driven component structure.

```
/export (Next.js App Router page)
  ├── ExportHubPage (page.tsx, main component)
  │     ├── TemplatesTab
  │     │     └── Template cards (4) × service buttons (connected services)
  │     ├── DestinationsTab
  │     │     └── ServiceCard (8) × category groups (4)
  │     ├── ScheduleTab
  │     │     └── Frequency picker → Day/Time pickers → Template/Destination selectors
  │     └── HistoryTab
  │           └── ExportRecord rows (up to 50)
  │
  ├── SharePanel (always visible above tabs)
  │     └── QRCode (inline SVG component)
  │
  └── localStorage (3 keys)
        ├── expenseai_export_history   (ExportRecord[])
        ├── expenseai_connections      (ConnectionMap)
        └── expenseai_schedule         (ScheduleConfig)
```

### Key Components & Responsibilities

#### `src/lib/exportHistory.ts`

Centralised persistence layer. All localStorage access goes through typed functions with `try/catch` guards and SSR safety checks (`typeof window === 'undefined'`).

**Types:**
```typescript
interface ExportRecord {
  id: string; timestamp: string; templateId: string; templateName: string;
  format: 'csv' | 'json'; destination: string; destinationName: string;
  recordCount: number; totalAmount: number; filename: string;
  status: 'completed' | 'failed';
}

interface ServiceConnection { account: string; connectedAt: string; }
type ConnectionMap = Record<string, ServiceConnection>;

interface ScheduleConfig {
  enabled: boolean; frequency: 'daily' | 'weekly' | 'monthly';
  templateId: string; destination: string;
  hour: number; dayOfWeek: number; dayOfMonth: number;
}
```

**Generic `get<T>` helper:**
```typescript
function get<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;  // SSR safety
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }                          // Corrupt data safety
}
```

**History functions:** `loadHistory`, `pushHistory`, `deleteHistoryEntry`, `clearHistory`
- `pushHistory` prepends (newest-first), caps at 50 entries via `records.length = 50`
- ID generation: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

**Connection functions:** `loadConnections`, `saveConnection`, `dropConnection`

**Schedule functions:** `loadSchedule`, `saveSchedule`
- `loadSchedule` spreads `DEFAULT_SCHEDULE` first, then loaded values — allows partial config recovery if new fields are added in the future

#### `src/lib/exporters.ts`

Simplified from v2: PDF export is **removed**. JSON output is enhanced with metadata:

```typescript
// v2 JSON output: plain array
[{ date, category, amount, description }, ...]

// v3 JSON output: wrapped with metadata
{
  exportedAt: "2026-03-09T...",
  count: 42,
  total: 1234.56,
  expenses: [{ date, category, amount, description }, ...]
}
```

#### `src/app/export/page.tsx` — The Hub

**Data configuration** (not state — static constants):

```typescript
// 4 export templates, defined as const tuple
const TEMPLATES = [
  { id: 'tax-report',       format: 'csv', filter: (e) => /* current year */ },
  { id: 'monthly-summary',  format: 'csv', filter: (e) => /* current month */ },
  { id: 'category-analysis',format: 'json',filter: (e) => e },
  { id: 'full-archive',     format: 'csv', filter: (e) => e },
] as const;

// 8 integration services
const SERVICES = [
  { id: 'google-sheets', category: 'Spreadsheets',  color: '#34A853', initial: 'GS' },
  { id: 'airtable',      category: 'Spreadsheets',  color: '#FCB400', initial: 'AT' },
  { id: 'dropbox',       category: 'Cloud Storage', color: '#0061FF', initial: 'DB' },
  { id: 'google-drive',  category: 'Cloud Storage', color: '#4285F4', initial: 'GD' },
  { id: 'onedrive',      category: 'Cloud Storage', color: '#0078D4', initial: 'OD' },
  { id: 'notion',        category: 'Productivity',  color: '#000000', initial: 'N'  },
  { id: 'email',         category: 'Communication', color: '#6366F1', initial: '✉'  },
  { id: 'slack',         category: 'Communication', color: '#4A154B', initial: 'S'  },
] as const;
```

Using `as const` makes template IDs and service IDs available as literal types (`TemplateId`, `ServiceId`).

**Main page state (minimal — localStorage is the real store):**
```typescript
const [tab, setTab] = useState<Tab>('templates');
const [connections, setConnections] = useState<ConnectionMap>({});
const [history, setHistory] = useState<ExportRecord[]>([]);
```

**`runExport` (central coordinator):**
```typescript
const runExport = useCallback(async (templateId: string, destination: string) => {
  const tmpl = TEMPLATES.find((t) => t.id === templateId)!;
  const filtered = tmpl.filter([...expenses]);
  if (filtered.length === 0) { toast.error(...); return; }

  // Differentiated delay: local=500ms, cloud=1200ms
  await new Promise((r) => setTimeout(r, destination === 'local' ? 500 : 1200));

  const filename = buildFilename(templateId, destination);
  if (tmpl.format === 'csv') exportCSV(filtered, filename);
  else exportJSON(filtered, filename);

  pushHistory({ ...metadata, status: 'completed' });
  setHistory(loadHistory());  // re-read from localStorage to update UI
  toast.success(`${tmpl.name} ${svc ? `to ${svc.name}` : 'downloaded'}!`);
}, [expenses]);
```

**Sub-components (all defined in the same file):**

| Component | Props | State vars | Purpose |
|-----------|-------|------------|---------|
| `QRCode` | `data: string` | none | Generates 21×21 SVG QR-like grid |
| `SharePanel` | `expenses` | `open`, `copied`, `link` (memo) | Share link + QR display |
| `TemplatesTab` | `expenses`, `connections`, `onRun` | `runningKey` | Template cards grid |
| `DestinationsTab` | `connections`, `onConnected`, `onDisconnected` | `connecting`, `accountInput`, `loading` | Service OAuth simulation |
| `ScheduleTab` | `connections` | `cfg`, `saved` | Automation configuration |
| `HistoryTab` | `history`, `onDelete`, `onClear` | none | Export history list |

#### `QRCode` Component — Technical Details

Implements a 21×21 QR code lookalike (QR version 1 size) using:

1. **DJB2 hash** of the input string for deterministic seeding
2. **Three finder patterns** at corners (7×7 patterns with solid edge + hollow middle + solid center)
3. **Timing patterns** at row/col 6 (alternating modules)
4. **XOR-shift PRNG** seeded from the hash to fill remaining data cells
5. SVG renderer: each `true` cell becomes a `<rect>` element

```typescript
// XOR-shift sequence used for data cell population:
seed ^= (seed << 13); seed ^= (seed >> 7); seed ^= (seed << 17);
seed = seed >>> 0;
cells[r][c] = (seed & 3) !== 0;  // 75% density
```

The result is visually convincing but not a valid QR code (cannot be decoded by a scanner — it encodes no actual data in a parseable format).

#### `ScheduleTab` — `computeNextRun` Logic

```typescript
function computeNextRun(cfg: ScheduleConfig): Date {
  // daily: next occurrence of cfg.hour today or tomorrow
  // weekly: next occurrence of cfg.dayOfWeek at cfg.hour
  //         if today matches but time has passed → add 7 days
  // monthly: set date to cfg.dayOfMonth, advance month if past
  //          capped at day 28 to avoid month-end edge cases
}
```

This uses native `Date` methods rather than `date-fns` to avoid additional imports. The cap at day 28 prevents issues with months shorter than 31 days.

### Libraries & Dependencies

- `date-fns`: `startOfMonth`, `endOfMonth`, `startOfYear`, `endOfYear`, `isWithinInterval`, `parseISO`, `format`, `formatDistanceToNow`
- No new npm packages

### State Management

**Three-tier state pattern:**

| Tier | Mechanism | Scope |
|------|-----------|-------|
| App-level | `useExpenses` hook → component state | Expenses data |
| Page-level | `useState` in `ExportHubPage` | Active tab, connections mirror, history mirror |
| Persistent | `localStorage` via `exportHistory.ts` | Connections, schedule, history |

The `connections` and `history` React state are *mirrors* of localStorage — they are loaded on mount (`useEffect([], [])`) and re-synced after each mutation (`setConnections(loadConnections())`). This means localStorage is the source of truth, and React state is the display layer.

### Implementation Patterns

- **Data-driven configuration**: `TEMPLATES` and `SERVICES` arrays drive all rendering — adding a new template or service requires only adding an entry to the array
- **`as const` type narrowing**: template and service configs are typed as literal tuples, giving type-safe `id` references throughout
- **SSR-safe localStorage access**: all reads guarded by `typeof window === 'undefined'`
- **Optimistic UI with re-read**: after mutations, re-read from localStorage rather than computing the new state locally — ensures UI always reflects actual stored state
- **Artificial delay differentiation**: cloud exports wait 1200ms, local 500ms — reinforces the mental model that cloud exports are doing real network work

### Code Complexity

**Cyclomatic complexity:** ~20 across the file (highest in `DestinationsTab` and `ScheduleTab`)
**State variables:** 9 total across all sub-components
**Components added:** 6 (QRCode, SharePanel, TemplatesTab, DestinationsTab, ScheduleTab, HistoryTab) + 1 page
**Lines of new code:** ~1,000

### Error Handling

| Scenario | Handling |
|----------|----------|
| SSR (no `window`) | `get()` helper returns fallback immediately |
| Corrupt localStorage data | `try/catch` in `get()` returns fallback |
| Empty template result | `toast.error()` + early return in `runExport` |
| Empty account email on connect | `toast.error()` + early return in `handleConnect` |
| History overflow (>50 entries) | Silently truncated via `records.length = 50` |
| Schedule conflict | Not validated |
| `window.open` blocked | Not handled (share QR code and real service exports would fail) |

### Security Considerations

- No HTML injection (unlike v2's PDF) — all user-generated content is rendered as React text nodes or written to `localStorage` only
- Share links are non-functional (`https://expenseai.app/shared/...` is a fake domain) — no actual data exposure
- `localStorage` data is not encrypted — connection account emails stored in plaintext (acceptable for a local-only app)
- The `status` field in `ExportRecord` is always set to `'completed'` — failed exports are never surfaced; the history is misleadingly optimistic

### Performance

- Template `filter` functions create a new array on every `runExport` call — not memoised at the template level (acceptable since export is an intentional user action, not a render-time computation)
- `connections` and `history` state are re-read from localStorage after every mutation — one extra read per action (negligible)
- The QRCode SVG renders up to 441 `<rect>` elements on every render where it is shown — should use `useMemo` in production

### Extensibility & Maintainability

**Strengths:**
- Adding a new integration requires one array entry in `SERVICES`
- Adding a new template requires one array entry in `TEMPLATES` with a `filter` function
- `exportHistory.ts` is fully decoupled from UI — can be imported anywhere
- `DEFAULT_SCHEDULE` spread pattern allows adding new config fields without breaking existing stored configs

**Weaknesses:**
- `export/page.tsx` at 823 lines is a large single file — all sub-components should be split into separate files for maintainability
- No actual scheduling engine — the UI is a mockup; clicking "Save Schedule" stores config but nothing ever reads it to trigger exports
- All service integrations are fully simulated — a real implementation would require OAuth flows, API calls, and backend storage
- QRCode is not a valid QR code — a library like `qrcode` would be needed for real scanning

---

## Technical Deep Dive — Export Mechanics

### File Generation Approach

All three versions use the same fundamental browser download pattern:

```
1. Generate content string (CSV / JSON / HTML)
2. new Blob([content], { type: mimeType })
3. URL.createObjectURL(blob) → object URL
4. Create invisible <a href={url} download={filename}>
5. a.click() → triggers browser download
6. URL.revokeObjectURL(url) → free memory
```

This is the correct, widely-supported approach for client-side file generation. It requires no server and no third-party library.

**PDF is the exception** — v2 generates HTML and opens `window.open()` + `window.print()`. This is not a true PDF generator; it relies on the browser's "Print to PDF" capability. The result is a PDF-quality document but the export is interactive (print dialog), not a silent file download.

### Date Handling

| Version | Date library | Approach |
|---------|-------------|----------|
| v1 | `date-fns/format` | Filename only |
| v2 | `date-fns` (parseISO, isBefore, isAfter, isEqual) | Filter logic + filename |
| v3 | `date-fns` (parseISO, format, startOfYear, etc.) + native Date | Filter logic + schedule computation |

v3 mixes `date-fns` and native `Date` methods — the schedule computation in `computeNextRun` uses native `.setHours()`, `.setDate()`, `.getDay()` rather than date-fns, which is inconsistent but functional.

### User Interaction Flow

```
v1: Dashboard → click "Export CSV" → file downloads immediately
     Total interactions: 1 click

v2: Dashboard → click "Export Data" → modal opens →
    select format → adjust date range → toggle categories →
    enter filename → review preview → click "Export" → file downloads
     Total interactions: 2–8 clicks/inputs

v3: Click "Export Hub" (navbar or dashboard) → navigate to /export →
    select tab → choose template → click "Download" → file downloads
    (or connect a service first in Destinations tab)
     Total interactions: 3–10 clicks
```

### State Management Patterns

| Version | Pattern | Persistence |
|---------|---------|-------------|
| v1 | Stateless function call | None |
| v2 | Local component state, resets on open | None |
| v3 | Local component state + localStorage mirror | localStorage (3 keys) |

---

## Cross-Version Comparison

### Feature Matrix

| Feature | v1 | v2 | v3 |
|---------|:--:|:--:|:--:|
| CSV export | ✓ | ✓ | ✓ |
| JSON export | — | ✓ | ✓ |
| PDF export | — | ✓ | — |
| Date range filter | — | ✓ | — (template-based) |
| Category filter | — | ✓ | — (template-based) |
| Live data preview | — | ✓ | ✓ (record count) |
| Custom filename | — | ✓ | — (auto-generated) |
| Export history | — | — | ✓ (50 entries) |
| Service integrations | — | — | ✓ (8, simulated) |
| Scheduling | — | — | ✓ (UI only) |
| Share link | — | — | ✓ (simulated) |
| QR code | — | — | ✓ (decorative) |
| Export templates | — | — | ✓ (4 presets) |
| PDF (real library) | — | — | — |
| Actual cloud sync | — | — | — |
| Actual scheduling | — | — | — |

### Files & Code Size

| Metric | v1 | v2 | v3 |
|--------|----|----|-----|
| Files changed | 1 | 3 | 5 |
| Files created | 0 | 2 | 3 |
| Lines of new code | ~16 | ~565 | ~1,000 |
| New components | 0 | 1 | 7 |
| New state variables | 0 | 6 | 9 |
| New localStorage keys | 0 | 0 | 3 |
| New pages | 0 | 0 | 1 |
| New npm dependencies | 0 | 0 | 0 |

### Architecture Comparison

```
v1: Flat
  utils.ts function ← one-liner invocation from page

v2: Layered
  page.tsx (state) → ExportModal (UI + logic) → exporters.ts (file gen)

v3: Hub-and-spoke
  /export page
    ├── exportHistory.ts   (persistence layer)
    ├── exporters.ts       (file generation)
    └── 6 sub-components   (each tab + share + QR)
```

### Coupling Analysis

| Version | Inter-component coupling | External coupling |
|---------|--------------------------|-------------------|
| v1 | None | `date-fns/format` only |
| v2 | `ExportModal` ↔ `exporters.ts` (tight) | `date-fns` (5 functions) |
| v3 | Page ↔ `exportHistory.ts` (medium) | `date-fns` (8 functions) |

---

## Edge Cases & Error Handling

### Summary Table

| Edge case | v1 | v2 | v3 |
|-----------|----|----|-----|
| Zero expenses | Button hidden | Export button disabled | `toast.error` + early return |
| Empty filename | N/A | Auto-fallback | N/A (auto-generated) |
| Invalid date range (from > to) | N/A | Not validated | N/A |
| All categories deselected | N/A | Allowed (empty result) | N/A |
| PDF popup blocked | N/A | Silent failure | N/A (PDF removed) |
| localStorage parse error | N/A | N/A | Caught, returns fallback |
| SSR (no window) | Unsafe — no guard | Unsafe — no guard | Safe — explicit guard |
| Description with HTML | Exported as-is | Written to PDF window — XSS risk | Exported as-is |
| Description with commas | Handled (quoted) | Handled (quoted) | Handled (quoted) |
| Description with newlines | Not handled — breaks CSV | Not handled | Not handled |

### The One Real Vulnerability

v2's `exportPDF` writes expense descriptions directly into HTML via string concatenation:

```typescript
// In exportPDF (v2):
<td>${e.description}</td>  // No HTML escaping
```

A description containing `<script>alert(1)</script>` would execute JavaScript in the PDF preview window. In a single-user local app this is self-inflicted, but the pattern would be a stored XSS vulnerability in any multi-user deployment.

**Fix:** Replace with `e.description.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')`.

---

## Recommendations

### If you need it working in one hour → **v1**

Zero risk, zero complexity. It works, it's correct, and it's invisible in the codebase. Accept the limitations (CSV only, no filtering) or address them later.

### If you want a polished feature for power users → **v2 as the base**

The modal UX is the right pattern — it gives users control without requiring navigation. Specific improvements to make before shipping:

1. **Fix the PDF XSS vulnerability** — HTML-escape description content
2. **Handle popup blocker** — check `win` for null after `window.open()`
3. **Validate date range** — show an error if `dateFrom > dateTo`
4. **Remove the artificial delay** — use a real progress pattern or remove entirely
5. **Add export history** — port `exportHistory.ts` from v3 and call `pushHistory` in `handleExport`
6. **Split the modal file** — extract format selector, filter controls, and preview into separate components

### If you want a product-quality feature surface → **combine v2 and v3**

- Use v2's **ExportModal + exporters.ts** as the working export engine (it actually downloads files)
- Port v3's **exportHistory.ts** persistence layer verbatim (it's clean and SSR-safe)
- Port v3's **ScheduleTab UI** without the fake setTimeout — connect it to a real browser scheduling mechanism (`setInterval` on app load, or a service worker)
- Replace v3's **QRCode component** with the `qrcode` npm package if real scan-ability matters
- Keep v3's **TEMPLATES pattern** for the Export Hub page — it's a good UX for non-technical users who don't want to configure filters manually

### What not to carry forward

- The PDF export via `window.print()` — replace with a library like `jsPDF` or `@react-pdf/renderer` if PDF is a real requirement
- The fake OAuth simulation in v3's Destinations tab — either remove it or replace with real OAuth when integrating actual services
- The fake share links — implement real server-side link generation or base64-encode the data into the URL and parse it on a real `/shared/[token]` page
