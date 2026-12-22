# SmartUni — AI-Powered Smart University Management & Learning Portal

An enterprise-grade, multi-tenant university management platform and Learning Management System (LMS) branded for **Riphah International University**, featuring AI-assisted Final Year Project (FYP) supervisor matching, a collaborative Kanban & milestone workspace, a text-only campus forum, dynamic CGPA tracking, and role-governed student support workflows.

> **Project Status:** Active & Production-Ready Across All Core Portals (`STUDENT`, `TEACHER`, `ADMIN`)  
> **Automated Backend Suites:** **333 / 333 Tests Passing (100% Pass Rate Across 12 Test Suites)**  
> **Build Verification:** **0 TypeScript Compilation Errors &bull; Verified `tsc` & Vite Production Builds**

---

## 1. Monorepo Project Structure

```
portal-system-main/
├── client/              # Frontend SPA (React 18, Vite 5, TypeScript, Tailwind CSS v4)
├── server/              # Backend REST API (Node.js, Express, TypeScript, Mongoose)
├── docs/                # Architectural, Schema, API, Roadmap & Testing Documentation
│   ├── PROJECT_REQUIREMENTS.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_DOCUMENTATION.md
│   ├── DEVELOPMENT_ROADMAP.md
│   ├── PROGRESS_TRACKER.md
│   ├── SETUP_GUIDE.md
│   ├── CHAT_HISTORY_SUMMARY.md
│   └── TESTING_REPORT.md
├── ANTIGRAVITY_AGENT_INSTRUCTIONS.md
└── README.md            # Master Project Overview & Quick Start Guide
```

---

## 2. Technology Stack & Implemented Modules

### Client (`client/`)
- **Runtime & Bundler:** Vite 5 + React 18 with TypeScript
- **Design System & Shell (`client/src/index.css` & `components/layouts/DashboardsLayout.tsx`):**
  - Tailwind CSS v4 `@theme inline` tokens (`--main: #3b82f6`, `--bg-whole: #f9fafb`, `--card: #ffffff`, `--bg: #f3f4f6`, `--color-border: #e5e7eb`, `--heading: #000000`, `--text: #6b7280`, `--success: #22c55e`, `--pending: #f97316`, `--danger: #d4183d`)
  - Collapsible role-based `Sidebar` (persisted via `localStorage`) and dynamic `Header` with route titles, notification bell, Light/Dark theme toggle (`useThemeStore`), and user profile/settings/logout dropdown
  - `ScrollToTop` router guard and strict post-login redirect to each role's dashboard home
- **State & Routing:** Zustand (`useAuthStore`, `useThemeStore`), TanStack Query v5, React Router v6 with `ProtectedRoute`, React Hook Form + Zod

#### Role Portals & Active Navigation
- **Student Portal (11 Sidebar Items + Profile/Support Sub-routes):**
  - **Dashboard** (`/student/dashboard`): Riphah Navy/Gold welcome hero and quick actions
  - **Teachers** (`/student/teachers` & `/student/teachers/:id`): Live supervisor directory, slot availability bars, research tags, published literature, featured projects, and direct proposal handoff
  - **Proposals** (`/student/proposals`, `/student/proposals/new`, `/student/proposals/:id/edit`): 4-step FYP proposal wizard (`Project Details`, `Select Supervisor`, `Invite Students`, `Review & Send`), Team Approval Gate (`AWAITING_TEAM_APPROVAL`), team invites tab, withdraw/duplicate/delete controls
  - **Project** (`/student/project`): Auto-created shared FYP workspace with Admin-managed milestone stepper (Green/Orange/Red status colors), 4-column Kanban board (`To Do`, `In Progress`, `Under Review`, `Completed`), and **Milestones/Board vs. Calendar View** switcher
  - **CGPA Tracking** (`/student/cgpa-tracking`): Multi-semester SGPA/CGPA tracker, Recharts SGPA progression area chart, custom decimal grade point support, inline subject editor, and add/edit/delete semester modals
  - **Courses** (`/student/courses` & `/student/courses/:id`): Course catalog, enrollment/drop actions, and published study materials viewer
  - **Forum** (`/student/forum`, `/student/forum/new`, `/student/forum/:id`): Text-only, flair-filtered campus discussions (`Discussion`, `Help`, `Question`, `Resource`, `Bug/Issue`, `Announcement`) with nested replies, upvotes/downvotes, and Roll-Number-only privacy option
  - **Todo Calendar** (`/student/todo-calendar`): Unified monthly schedule combining personal to-dos with exams, meetings, and milestones
  - **Chatbot** (`/student/chatbot`): Clean centered AI University Chatbot workspace (`max-w-4xl mx-auto`)
  - **Support** (`/student/support` & `/student/support/new`): Student support ticket tracker and creation form (with selectable flairs including `Profile Update` and optional 2 MB image attachment)
  - **Settings & Profile** (`/student/settings`, `/student/profile`, `/student/profile/edit`, `/students/:id`): Public/Private profile visibility toggle, 2 MB Base64 photo upload, locked institutional identity fields (`firstName`, `lastName`, `rollNo`, `department`, `program`) with **`Request Profile Change`** support links, password change, and forum privacy toggle
- **Teacher Portal (9 Sidebar Items + Detail Sub-routes):**
  - **Dashboard** (`/teacher/dashboard`), **Update Profile** (`/teacher/profile`), **Research** (`/teacher/research` merging Research Expertise & Publications), **Supervisor Intake** (`/teacher/supervisor-intake`), **Proposals** (`/teacher/proposals`), **Projects** (`/teacher/projects` & read-only `/teacher/projects/:id`), **Schedule** (`/teacher/schedule`), **Chatbot** (`/teacher/chatbot`), **Settings** (`/teacher/settings`), plus clickable student profiles (`/teacher/students/:id`) and Forum access
- **Admin Portal (15 Sidebar Items + Sub-routes):**
  - **Dashboard** (`/admin/dashboard`), **User Approvals** (`/admin/user-approvals`), **Academics** (`/admin/academics` merging Departments & Degree Programs), **Semesters** (`/admin/semesters`), **Faculties** (`/admin/faculties`), **Verify Publications** (`/admin/verify-publications`), **Supervisors** (`/admin/supervisors`), **FYP Proposal** (`/admin/fyp-proposal` & `/admin/milestones` Admin global milestone management), **Courses** (`/admin/courses`), **Students** (`/admin/students` & `/admin/students/:id/edit` active student directory with open ticket indicators and locked-field editor), **Support Tickets** (`/admin/support-tickets`), **Todo Calendar** (`/admin/todo-calendar`), **Chatbot** (`/admin/chatbot`), **Alumni Network** (`/admin/alumni-network`), **Settings** (`/admin/settings` including University Profile tab)

### Server (`server/`)
- **Runtime & Framework:** Node.js, Express.js (`express.json({ limit: '10mb' })`), TypeScript
- **Database:** MongoDB with Mongoose (multi-tenant `universityId` scoping and compound indexes)
- **Security & Validation:** Helmet, CORS, Express Rate Limit, Bcrypt (12 salt rounds), short-lived JWT access tokens + rotated HttpOnly refresh tokens, Zod schemas, backend RBAC enforcement:
  - Student `PATCH /api/v1/students/profile` & `PATCH /api/v1/users/me/profile` reject locked identity modifications with `403 Forbidden`
  - Privacy-enforced `GET /api/v1/students/:id/profile` (`403` to other students if private; accessible to owner, teachers, and admins)
  - `YYYY-DEPT-NNNNN` roll number format + unique 5-digit suffix check enforced on Admin updates (`PATCH /api/v1/admin/students/:id`)
  - Validated Base64 image storage (max 2 MB) via `avatarValidation.ts` for profile avatars and support ticket attachments
  - Team Approval Gate (`POST /api/v1/proposals/:id/send-to-supervisor`), read-only Teacher Project Workspace enforcement (`403`), and author-only Forum editing/deleting (`403`)

---

## 3. Quick Start & Setup Guide

### Step 1: Backend Setup, Seed & Tests
```bash
cd server
cp .env.example .env
npm install

# Provision foundational university, admin, departments, programs, semesters, faculty & sample records
npm run seed:admin

# Run automated TypeScript suites (12 suites / 333 assertions)
npm run test:all

# Typecheck & build production dist/
npm run build

# Launch development server (http://localhost:5000)
npm run dev
```
Health Check: `http://localhost:5000/api/v1/health`

### Step 2: Frontend Setup & Build
```bash
cd client
cp .env.example .env
npm install

# Typecheck & build Vite bundle
npm run build

# Launch development server (http://localhost:5173)
npm run dev
```

---

## 4. Detailed Documentation Suite

- [docs/PROJECT_REQUIREMENTS.md](docs/PROJECT_REQUIREMENTS.md) — Functional & non-functional requirements
- [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) — Layered architecture, RBAC flows, and monorepo file map
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) — Mongoose schemas, field constraints, and compound indexes
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) — REST endpoints, payloads, and access rules
- [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) — Engineering roadmap and milestone breakdown
- [docs/PROGRESS_TRACKER.md](docs/PROGRESS_TRACKER.md) — Chronological step-by-step progress log
- [docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md) — Environment configuration and deployment notes
- [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) — Automated test suites and build verification reports
- [ANTIGRAVITY_AGENT_INSTRUCTIONS.md](ANTIGRAVITY_AGENT_INSTRUCTIONS.md) — Developer & AI agent architecture handover guide
