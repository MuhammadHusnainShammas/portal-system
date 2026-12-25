# SmartUni / Riphah Portal — Frontend Architecture & Design Rules

Follow these rules on **every new feature, bug fix, or refactor** across the frontend (`client/`). Keep new code indistinguishable from our existing institutional UI—clean, modular, typed, and free of generic AI boilerplate.

---

## 1. Reuse Existing Components FIRST

Before building new UI, inspect `client/src/components/` and reuse existing components wherever they fit:

- **`client/src/components/shared/`**
  - `DashboardHeader` — single-row compact role dashboard header (`title`, `subtitle`, `badge`, `actions`)
  - `DashboardStatCard` — compact KPI metric card with semantic tone icon box (`blue` | `emerald` | `amber` | `purple` | `rose` | `neutral`)
  - `DashboardActionCard` — `quick` (2-col) and `management` (3-col) dashboard action cards
  - `RoleWelcomeHero` — 2-column Riphah Navy/Gold welcome banner (legacy/public usage)
  - `UserAvatar` (+ `getInitials`) — circular profile avatar with automatic image-error fallback to initials
  - `FeedbackBanner` — dismissible `success` / `error` / `warning` / `info` alert banner
  - `SearchInput` — icon-prefixed controlled search input
  - `PaginationBar` — `card` or `table` pagination footer with Previous/Next controls
  - `SupportTicketStatusBadge` — `OPEN` / `IN_PROGRESS` / `RESOLVED` status pill
  - `FormModal` — accessible dialog overlay (`role="dialog"`, Escape-to-close, `icon`, `subtitle`, `maxWidthClass`, `children`)
  - `ProposalStatusBadge` — unified proposal batch/status pill (`DRAFT`, `AWAITING_TEAM_APPROVAL`, `PENDING`, `REVISION_REQUESTED`, `ACCEPTED`, `REJECTED`, `WITHDRAWN`, `COMPLETED`)
  - `ProposalGroupCard` — expandable grouped proposal batch card reused across Teacher and Student dashboards
  - `ProposalDetailView` — unified proposal detail view reused across Teacher and Student proposal detail routes
  - `StudentBlockToggle` — synchronized Block/Unblock student toggle button + confirmation modal reused across Proposal Review, Proposal Details, and Student Profile pages
- **`client/src/components/student/`**
  - `SupervisorSlotBadge` (+ `computeSupervisorSlots`) — supervisor capacity calculation, availability pill, and optional slot progress bar
  - `CountFilterTabs` — generic typed pill filter bar with live count badges
- **`client/src/components/teacher/`**
  - `VerificationStatusBadge` — `VERIFIED` / `REJECTED` / `PENDING` badge (`solid` or `translucent`)
- **`client/src/components/admin/`**
  - `AdminFilterToolbar` — white filter card composing `SearchInput` on the left with a `children` slot for `<select>` filters and toolbar actions
- **`client/src/components/ui/`** — `Card` (`CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`), `Button`, `Badge`
- **`client/src/components/common/`** — `RiphahLogo`
- **`client/src/components/forum/`** — `forumUi.tsx` (`ForumAuthorDisplay`, `ForumVoteControl`, `FLAIR_BADGE_CLASSES`, `ROLE_BADGE_META`, `formatRelativeTime`, `getForumBasePath`)

---

## 2. Rule of 2+ & Exact Folder Placement

- **Extract at 2+ uses:** Whenever any UI pattern, card, badge, toolbar, or modal is needed in **2 or more places**, extract it immediately into its matching folder:
  - `client/src/components/student/` — reused across 2+ **Student** pages only
  - `client/src/components/teacher/` — reused across 2+ **Teacher** pages only
  - `client/src/components/admin/` — reused across 2+ **Admin** pages only
  - `client/src/components/shared/` — reused across **2+ dashboards** or public/shared modules
- **No speculative wrappers:** Do **not** create single-use wrapper components for code that only appears once. Keep page-specific sections inline inside their page component until a second reuse site exists.

---

## 3. SOLID Principles (React + TypeScript)

- **Single Responsibility (SRP):** Each extracted component owns one clear UI job. Keep React Query hooks, Axios service calls, mutations, and heavy business logic inside pages/hooks/services—not inside presentational components.
- **Open/Closed (OCP):** Extend shared components through clean props and composition slots (`children`, `variant`, `actions`, `className`) instead of adding role-specific `if (role === ...)` branches inside shared components.
- **Liskov Substitution (LSP):** Variant components and specialized props (e.g., `compactLabel`, `variant="table"`) must preserve predictable layout and interaction semantics without surprising side effects.
- **Interface Segregation (ISP):** Define small, explicit TypeScript prop interfaces. Never use `any`, and never pass full domain models (`user`, `proposal`, `ticket`) when a component only needs 2–3 primitive props (`firstName`, `lastName`, `src`).
- **Dependency Inversion (DIP):** Presentational components depend on typed props and callbacks (`onChange`, `onClose`, `onPageChange`, `onDismiss`) rather than importing page state stores or coupling directly to API endpoints.

---

## 4. Locked Design System (No Generic AI UI)

Strictly use the semantic **Tailwind v4 design tokens** defined in `client/src/index.css` (`@theme inline`) so light and dark themes stay consistent:

| Token | Light Value | Dark Value | Semantic Class Usage |
| :--- | :--- | :--- | :--- |
| `--main` | `#3b82f6` | `#3b82f6` | `bg-main`, `text-main`, `border-main` |
| `--main-hover` | `#2563eb` | `#2563eb` | `hover:bg-main-hover` |
| `--bg-whole` | `#f9fafb` | `#0a0a0a` | `bg-bg-whole` (page canvas) |
| `--card` | `#ffffff` | `#111111` | `bg-card` (surfaces/cards/modals) |
| `--bg` | `#f3f4f6` | `#1a1a1a` | `bg-bg` (subtle pills, table headers, tracks) |
| `--color-border` | `#e5e7eb` | `#262626` | `border-border` (`1px` or `2px` crisp borders) |
| `--heading` | `#000000` | `#ededed` | `text-heading` |
| `--text` | `#6b7280` | `#a1a1aa` | `text-text` |
| `--success` | `#22c55e` | `#22c55e` | `text-success`, `bg-success/10` |
| `--pending` | `#f97316` | `#f97316` | `text-pending`, `bg-pending/10` |
| `--danger` | `#d4183d` | `#ef4444` | `text-danger`, `bg-danger/10` |

### Visual Guardrails
- **Match existing layout rhythm:** Use clean `bg-card` surfaces (`rounded-xl`, `border border-border` or `border-2 border-border`, `shadow-xs dark:shadow-none`, subtle hover `dark:hover:border-white/20 dark:hover:bg-[#171717]`), `max-w-5xl`/`max-w-6xl`/`max-w-7xl` page containers, `space-y-6` vertical pacing, and `lucide-react` icons exclusively.
- **Dark-mode icon & badge surfaces:** Never leave bare light pastel backgrounds (`bg-white`, `bg-blue-50`, `bg-emerald-50`, `bg-purple-50`, `bg-amber-50`, `bg-sky-100`, etc.) without translucent dark variants—pair them with `dark:bg-*-500/15 dark:text-*-400 dark:border dark:border-*-500/20` (e.g., `bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400 dark:border dark:border-blue-500/20`).
- **No generic AI chrome:** Do **not** introduce unapproved rainbow/purple gradients, neon glow rings, oversized decorative hero sections on secondary pages, extra icon packs, or generic SaaS marketing templates. Reserve the Riphah Navy (`#071D40` / `#0B2A5B`) & Gold (`#F5B727`) palette for Light Mode branding (`RoleWelcomeHero`, `RiphahLogo`, public/auth headers) while keeping Dark Mode neutral Next.js/Geist (`#0a0a0a` / `#111111`).
- **Accessible & mobile-first:** Preserve responsive grid/flex stacking (`grid-cols-1` up to `md:`/`lg:`), `overflow-x-auto` tables, `aria-label` attributes on icon buttons/inputs, and clean focus states across light and dark modes.

---

## 5. Build Verification Gate

Before marking any task complete:
1. Run `cd client && npm run build` (`tsc -b && vite build`) and verify **0 TypeScript or Vite errors**.
2. If backend files were changed, also run `cd server && npm run build` and verify **0 TypeScript/build errors**.
