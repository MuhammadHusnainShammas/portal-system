# System Architecture Document
## AI-Powered Smart University Management & Learning Portal (SmartUni)

**Document Version:** 2.1.0  
**Status:** Steps 0–21 Implemented & Verified  
**Architecture Pattern:** Clean Layered Modular Architecture (Multi-Tenant MERN with TypeScript + Tailwind CSS v4)

---

## 1. Authentication & RBAC Architecture (Step 2)

The authentication system employs a triple-layer security model designed for enterprise scalability, tenant isolation, and defense in depth.

```mermaid
sequenceDiagram
    autonumber
    actor User as Student / Teacher / Admin
    participant Client as React SPA (Client)
    participant Gateway as Security & Auth Middleware
    participant Controller as AuthController
    participant Service as AuthService
    participant DB as MongoDB (User & RefreshToken)

    %% Registration Flow
    Note over User,DB: Registration Flow (Student / Teacher only; Admin strictly forbidden)
    User->>Client: Enters details & role (Student/Teacher)
    Client->>Gateway: POST /api/v1/auth/register
    Gateway->>Gateway: Zod Schema Validation (Rejects role = ADMIN)
    Gateway->>Controller: Invokes register handler
    Controller->>Service: AuthService.register(payload)
    Service->>DB: Check duplicate email in university
    Service->>Service: Hash password (bcrypt salt rounds: 12)
    Service->>DB: Create User & RefreshToken record
    Service-->>Controller: Return User, AccessToken, RefreshToken
    Controller-->>Client: Set HttpOnly SameSite cookie + return in-memory AccessToken

    %% Login Flow
    Note over User,DB: Login & Token Rotation Flow
    User->>Client: Enters Email & Password
    Client->>Gateway: POST /api/v1/auth/login
    Gateway->>Controller: Invokes login handler
    Controller->>Service: AuthService.login(credentials)
    Service->>DB: Find User by email
    Service->>Service: Verify bcrypt hash & account status
    Service->>DB: Create new RefreshToken family
    Controller-->>Client: Set HttpOnly Cookie + return 15-min AccessToken
```

---

## 2. Academic Hierarchy & Multi-Tenant Organization (Step 3)

The academic organizational structure mirrors university governance models while enforcing strict multi-tenant boundaries.

```mermaid
flowchart TD
    subgraph MultiTenantIsolation["Multi-Tenant Boundary (Enforced by req.user.universityId)"]
        U["University Tenant (University)"] --> D1["Department (e.g. CS)"]
        U --> D2["Department (e.g. EE)"]
        
        D1 --> P1["Program (BSCS)"]
        D1 --> P2["Program (MSSE)"]
        D2 --> P3["Program (BSEE)"]

        U --> S1["Academic Semester (Spring 2026 - ACTIVE)"]
        U --> S2["Academic Semester (Fall 2025 - COMPLETED)"]
        U --> S3["Academic Semester (Summer 2026 - UPCOMING)"]
    end
```

---

## 3. Faculty Expertise, Research & Supervisor Architecture (Step 4)

Faculty members manage scholarly credentials, research output, and supervision capabilities under administrative oversight with privacy safeguards.

```mermaid
flowchart LR
    subgraph FacultyDomain["Faculty Identity & Research Engine"]
        TP["TeacherProfile (Designation, Qualifications, Bio)"]
        RE["ResearchExpertise (Category, Proficiency, Keywords)"]
        RPub["ResearchPublication (DOI, Type, Citations)"]
        RProj["ResearchProject (Role, Sponsor, Ongoing Status)"]
        SP["SupervisorProfile (Intake, Capacity, Degree Levels)"]

        TP --- RE
        TP --- RPub
        TP --- RProj
        TP --- SP
    end

    subgraph VerificationWorkflow["Administrative Verification Pipeline"]
        TP -- "Submit Credentials" --> AdminVerif["Admin Verification Hub"]
        RPub -- "Submit DOI / Citations" --> AdminVerif
        AdminVerif -- "Approve / Reject" --> VerifiedBadge["Verified Status & Directory Exposure"]
    end

    subgraph StudentPortal["Student Exploration & Privacy Shield"]
        VerifiedBadge --> Directory["Supervisor Directory Explorer"]
        Directory --> StudentView["Student Perspective (Private contact number & office location stripped)"]
    end
```

---

## 4. Directory Layout & Module Structure

```
university-portal/
├── client/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── admin/
│   │   │   │   ├── AdminOverviewPage.tsx               # Admin stats & governance dashboard
│   │   │   │   ├── UniversityProfilePage.tsx           # University institutional metadata
│   │   │   │   ├── DepartmentManagementPage.tsx        # Department CRUD & active toggles
│   │   │   │   ├── ProgramManagementPage.tsx           # Degree Program CRUD & credit limits
│   │   │   │   ├── SemesterManagementPage.tsx          # Academic Semester CRUD & single active policy
│   │   │   │   ├── TeacherDirectoryAdminPage.tsx       # Faculty credential review & verification
│   │   │   │   ├── PublicationVerificationAdminPage.tsx# Scholarly paper citation verification
│   │   │   │   └── SupervisorDirectoryAdminPage.tsx    # Supervisor capacity & visibility administration
│   │   │   ├── teacher/
│   │   │   │   ├── TeacherOverviewPage.tsx             # Faculty portfolio & stats overview
│   │   │   │   ├── TeacherProfilePage.tsx              # Bio, degrees, & contact management
│   │   │   │   ├── TeacherExpertisePage.tsx            # Research domains & proficiency levels
│   │   │   │   ├── TeacherPublicationsPage.tsx         # Papers, DOI validation, review submission
│   │   │   │   ├── TeacherProjectsPage.tsx             # Grants, sponsors, ongoing/completed tabs
│   │   │   │   └── SupervisorSettingsPage.tsx          # Intake toggle, max capacity, degree levels
│   │   │   ├── student/
│   │   │   │   ├── StudentOverviewPage.tsx             # Student dashboard with directory action
│   │   │   │   └── SupervisorDirectoryPage.tsx         # Public supervisor explorer & details drawer
│   │   ├── services/
│   │   │   ├── apiClient.ts
│   │   │   ├── authService.ts
│   │   │   ├── organizationService.ts
│   │   │   └── facultyService.ts                       # Step 4 faculty API client methods
│   │   └── types/
│   │       ├── auth.ts
│   │       ├── organization.ts
│   │       └── faculty.ts                              # Step 4 faculty & research types
├── server/
│   ├── src/
│   │   ├── models/
│   │   │   ├── University.ts
│   │   │   ├── User.ts
│   │   │   ├── RefreshToken.ts
│   │   │   ├── Department.ts
│   │   │   ├── Program.ts
│   │   │   ├── AcademicSemester.ts
│   │   │   ├── TeacherProfile.ts                       # Step 4 faculty profile schema
│   │   │   ├── ResearchExpertise.ts                    # Step 4 research domains schema
│   │   │   ├── ResearchPublication.ts                  # Step 4 publications schema
│   │   │   ├── ResearchProject.ts                      # Step 4 research grants schema
│   │   │   └── SupervisorProfile.ts                    # Step 4 supervisor intake schema
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── university/
│   │   │   ├── departments/
│   │   │   ├── programs/
│   │   │   ├── academicSemesters/
│   │   │   ├── teacherProfiles/                        # Step 4 controller, service, route, validator
│   │   │   ├── researchExpertise/                      # Step 4 controller, service, route, validator
│   │   │   ├── researchPublications/                   # Step 4 controller, service, route, validator
│   │   │   ├── researchProjects/                       # Step 4 controller, service, route, validator
│   │   │   └── supervisorDirectory/                    # Step 4 controller, service, route, validator
│   │   ├── tests/
│   │   │   ├── auth.test.ts                            # 18 Step 2 automated security tests
│   │   │   ├── organization.test.ts                    # 24 Step 3 automated hierarchy tests
│   │   │   └── teacher.test.ts                         # 32 Step 4 automated faculty & supervisor tests
│   │   └── server.ts
```

---

## 5. Current Full-Stack Module Architecture (Steps 17 – 21)

### 5.1 Frontend Design System & Navigation Shell (`client/src/`)
- **Design Tokens (`index.css`):** Tailwind CSS v4 `@theme inline` palette (`--main: #3b82f6`, `--bg-whole: #f9fafb`, `--card: #ffffff`, `--bg: #f3f4f6`, `--color-border: #e5e7eb`, `--heading: #000000`, `--text: #6b7280`, `--success: #22c55e`, `--pending: #f97316`, `--danger: #d4183d`) with `.dark` theme overrides.
- **Unified Dashboard Shell:** `components/layouts/DashboardsLayout.tsx`, collapsible `components/shared/Sidebar.tsx`, dynamic `components/shared/Header.tsx` (Notifications + Theme Toggle + Account Dropdown), and `ScrollToTop` inside `App.tsx`.
- **Active Frontend Pages (`client/src/pages/`):**
  - **Student:** `StudentOverviewPage.tsx`, `FindTeachersPage.tsx`, `TeacherDetailPage.tsx`, `MyProposalsPage.tsx`, `ProposalWizardPage.tsx`, `MyProjectWorkspacePage.tsx`, `CgpaTrackerPage.tsx`, `StudentCoursesPage.tsx`, `CourseViewerPage.tsx`, `StudentProfilePage.tsx`, `StudentProfileEditPage.tsx`, `StudentSupportPage.tsx`, `NewSupportTicketPage.tsx`
  - **Teacher:** `TeacherOverviewPage.tsx`, `TeacherProfilePage.tsx`, `TeacherResearchPage.tsx`, `SupervisorSettingsPage.tsx`, `ProposalReviewPage.tsx`, `SupervisionWorkspacePage.tsx`, `SupervisorProjectDetailPage.tsx`
  - **Admin:** `AdminOverviewPage.tsx`, `UserManagementPage.tsx`, `AdminAcademicsPage.tsx`, `SemesterManagementPage.tsx`, `TeacherDirectoryAdminPage.tsx`, `PublicationVerificationAdminPage.tsx`, `SupervisorDirectoryAdminPage.tsx`, `AdminProposalsPage.tsx`, `AdminCoursesPage.tsx`, `AdminStudentsPage.tsx`, `AdminEditStudentPage.tsx`, `AdminTicketsPage.tsx`, `AlumniDirectoryPage.tsx`
  - **Shared / Cross-Role:** `ForumFeedPage.tsx`, `ForumPostDetailPage.tsx`, `ForumPostEditorPage.tsx`, `MyCalendarPage.tsx`, `HelpDeskPage.tsx` (centered `max-w-4xl mx-auto` AI Chatbot), `AccountSettingsPage.tsx`

### 5.2 Backend Layered Architecture (`server/src/`)
- **Models (`models/`):** 34 Mongoose schema files including `User`, `University`, `Department`, `Program`, `AcademicSemester`, `TeacherProfile`, `SupervisorProfile`, `FYPProposal`, `ProjectWorkspace`, `MilestoneTemplate`, `StudentSemesterRecord`, `ForumPost`, `ForumReply`, `BlockedUser`, `SupportTicket`, `Course`, `Enrollment`, `CourseMaterial`, `Exam`, `Result`, `Grade`, `FeeStructure`, `FeeVoucher`, `CalendarEvent`, `FAQ`, `AuditLog`, `AlumniProfile`, and `JobPosting`.
- **Shared Validation Helpers (`utils/`):** `avatarValidation.ts` (2 MB PNG/JPG/WEBP/GIF Base64 + URL checks) and `studentAcademicValidation.ts` (`YYYY-DEPT-NNNNN` + unique 5-digit roll suffix, department/program/semester validation).
- **Security Boundaries:** Strict `req.user.universityId` tenant isolation, `403` locks on student identity mutations, `403` read-only enforcement for Teachers in Project Workspaces, `403` privacy gate on private student profiles, and team approval checks before FYP supervisor submission.
