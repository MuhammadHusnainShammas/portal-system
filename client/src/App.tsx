import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BaseLayout } from './components/layout/BaseLayout.js';
import { DashboardsLayout } from './components/layouts/DashboardsLayout.js';
import { HomePage } from './pages/HomePage.js';
import { NotFoundPage } from './pages/NotFoundPage.js';
import { LoginPage } from './pages/auth/LoginPage.js';
import { RegisterPage } from './pages/auth/RegisterPage.js';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage.js';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage.js';
import { StudentOverviewPage } from './pages/student/StudentOverviewPage.js';
import { TeacherOverviewPage } from './pages/teacher/TeacherOverviewPage.js';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage.js';
import { UserManagementPage } from './pages/admin/UserManagementPage.js';
import { SemesterManagementPage } from './pages/admin/SemesterManagementPage.js';
import { TeacherProfilePage } from './pages/teacher/TeacherProfilePage.js';
import { TeacherProfileViewPage } from './pages/teacher/TeacherProfileViewPage.js';
import { TeacherResearchPage } from './pages/teacher/TeacherResearchPage.js';
import { TeacherDirectoryAdminPage } from './pages/admin/TeacherDirectoryAdminPage.js';
import { PublicationVerificationAdminPage } from './pages/admin/PublicationVerificationAdminPage.js';
import { SupervisorDirectoryAdminPage } from './pages/admin/SupervisorDirectoryAdminPage.js';
import { FindTeachersPage } from './pages/student/FindTeachersPage.js';
import { TeacherDetailPage } from './pages/student/TeacherDetailPage.js';
import { MyProposalsPage } from './pages/student/MyProposalsPage.js';
import { ProposalWizardPage } from './pages/student/ProposalWizardPage.js';
import { StudentProposalDetailPage } from './pages/student/StudentProposalDetailPage.js';
import { ProposalReviewPage } from './pages/teacher/ProposalReviewPage.js';
import { TeacherProposalDetailPage } from './pages/teacher/TeacherProposalDetailPage.js';
import { AdminProposalsPage } from './pages/admin/AdminProposalsPage.js';
import { FypChatsPage } from './pages/fypChat/FypChatsPage.js';
import { MyProjectWorkspacePage } from './pages/student/MyProjectWorkspacePage.js';
import { SupervisionWorkspacePage } from './pages/teacher/SupervisionWorkspacePage.js';
import { SupervisorProjectDetailPage } from './pages/teacher/SupervisorProjectDetailPage.js';
import { AdminCoursesPage } from './pages/admin/AdminCoursesPage.js';
import { StudentCoursesPage } from './pages/student/StudentCoursesPage.js';
import { CourseViewerPage } from './pages/student/CourseViewerPage.js';
import { AcademicProgramsPage } from './pages/academics/AcademicProgramsPage.js';
import { SchemeOfStudiesPage } from './pages/academics/SchemeOfStudiesPage.js';
import { CgpaTrackerPage } from './pages/student/CgpaTrackerPage.js';
import { StudentForumPage } from './pages/student/StudentForumPage.js';
import { ForumFeedPage } from './pages/forum/ForumFeedPage.js';
import { ForumPostDetailPage } from './pages/forum/ForumPostDetailPage.js';
import { ForumPostEditorPage } from './pages/forum/ForumPostEditorPage.js';
import { AlumniDirectoryPage } from './pages/alumni/AlumniDirectoryPage.js';
import { MyCalendarPage } from './pages/calendar/MyCalendarPage.js';
import { HelpDeskPage } from './pages/helpdesk/HelpDeskPage.js';
import { AdminTicketsPage } from './pages/admin/AdminTicketsPage.js';
import { AccountSettingsPage } from './pages/shared/AccountSettingsPage.js';
import { StudentProfilePage } from './pages/student/StudentProfilePage.js';
import { StudentProfileEditPage } from './pages/student/StudentProfileEditPage.js';
import { StudentSupportPage } from './pages/student/StudentSupportPage.js';
import { NewSupportTicketPage } from './pages/student/NewSupportTicketPage.js';
import { AdminStudentsPage } from './pages/admin/AdminStudentsPage.js';
import { AdminEditStudentPage } from './pages/admin/AdminEditStudentPage.js';
import { AdminLogsPage } from './pages/admin/AdminLogsPage.js';
import { ProtectedRoute } from './components/auth/ProtectedRoute.js';
import { useAuthStore } from './store/useAuthStore.js';
import { authService } from './services/authService.js';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 10000,
    },
  },
});

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTop = 0;
    }
  }, [pathname]);

  return null;
};

export const App: React.FC = () => {
  const { setAuth, setInitialized } = useAuthStore();

  useEffect(() => {
    // Attempt silent session restoration on app load via HttpOnly cookie
    authService
      .refresh()
      .then((res) => {
        setAuth(res.user, res.accessToken);
      })
      .catch(() => {
        // No active session or expired cookie - safe to proceed in unauthenticated state
      })
      .finally(() => {
        setInitialized(true);
      });
  }, [setAuth, setInitialized]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          <Route element={<BaseLayout />}>
            {/* Auth & Utility Public Routes */}
            <Route path="reset-password" element={<ResetPasswordPage />} />
            <Route path="docs" element={<Navigate to="/" replace />} />

            {/* 404 Route */}
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* Authenticated Role-Based Dashboard Routes wrapped with DashboardsLayout */}
          <Route
            element={
              <ProtectedRoute allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                <DashboardsLayout />
              </ProtectedRoute>
            }
          >
            {/* --- STUDENT DASHBOARD ROUTES (10 sidebar items + detail sub-routes) --- */}
            <Route
              path="student/dashboard"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentOverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/teachers"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <FindTeachersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/teachers/:id"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <TeacherDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/proposals"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <MyProposalsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/proposals/new"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <ProposalWizardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/proposals/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <ProposalWizardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/proposals/:id"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentProposalDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/fyp-chats"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <FypChatsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/project"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <MyProjectWorkspacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/cgpa-tracking"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <CgpaTrackerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/courses"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentCoursesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/courses/:id"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <CourseViewerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/academic-programs"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <AcademicProgramsPage isAdmin={false} rolePrefix="student" />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/academic-programs/:id"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <SchemeOfStudiesPage isAdmin={false} rolePrefix="student" />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/forum"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentForumPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/forum/new"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <ForumPostEditorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/forum/:id"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <ForumPostDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/forum/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <ForumPostEditorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/forum"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <ForumFeedPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/forum/new"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <ForumPostEditorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/forum/:id"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <ForumPostDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/forum/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <ForumPostEditorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/forum"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <ForumFeedPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/forum/new"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <ForumPostEditorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/forum/:id"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <ForumPostDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/forum/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <ForumPostEditorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/todo-calendar"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <MyCalendarPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/chatbot"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <HelpDeskPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/support"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentSupportPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/support/new"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <NewSupportTicketPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/profile"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/profile/edit"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentProfileEditPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="students/:id"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                  <StudentProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teachers/:id"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
                  <TeacherProfileViewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/students/:id"
              element={
                <ProtectedRoute allowedRoles={['TEACHER', 'ADMIN']}>
                  <StudentProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/settings"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <AccountSettingsPage />
                </ProtectedRoute>
              }
            />

            {/* --- TEACHER DASHBOARD ROUTES (9 sidebar items) --- */}
            <Route
              path="teacher/dashboard"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherOverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/profile"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherProfileViewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/profile/edit"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/research"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherResearchPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/supervisor-intake"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <Navigate to="/teacher/dashboard" replace />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/proposals"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <ProposalReviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/proposals/:id"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherProposalDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/fyp-chats"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <FypChatsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/projects"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <SupervisionWorkspacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/projects/:id"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <SupervisorProjectDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/academic-programs"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <AcademicProgramsPage isAdmin={false} rolePrefix="teacher" />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/academic-programs/:id"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <SchemeOfStudiesPage isAdmin={false} rolePrefix="teacher" />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/schedule"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <MyCalendarPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/chatbot"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <HelpDeskPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="teacher/settings"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <AccountSettingsPage />
                </ProtectedRoute>
              }
            />

            {/* --- ADMIN DASHBOARD ROUTES (14 sidebar items) --- */}
            <Route
              path="admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminOverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/user-approvals"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <UserManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/academics"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <Navigate to="/admin/academic-programs" replace />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/semesters"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <SemesterManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/faculties"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <TeacherDirectoryAdminPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/verify-publications"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <PublicationVerificationAdminPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/supervisors"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <SupervisorDirectoryAdminPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/fyp-proposal"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminProposalsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/milestones"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminProposalsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/courses"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminCoursesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/academic-programs"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AcademicProgramsPage isAdmin={true} rolePrefix="admin" />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/academic-programs/:id"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <SchemeOfStudiesPage isAdmin={true} rolePrefix="admin" />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/students"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminStudentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/students/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminEditStudentPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/support-tickets"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminTicketsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/todo-calendar"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <MyCalendarPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/chatbot"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <HelpDeskPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/alumni-network"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AlumniDirectoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/logs"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLogsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/settings"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AccountSettingsPage />
                </ProtectedRoute>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
};
