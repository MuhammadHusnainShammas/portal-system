import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { facultyService } from '../../services/facultyService.js';
import { organizationService } from '../../services/organizationService.js';
import { TeacherProfile, VerificationStatus } from '../../types/faculty.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { Button } from '../../components/ui/button.js';
import { Badge } from '../../components/ui/badge.js';
import {
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowLeft,
  Eye,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import { AdminFilterToolbar } from '../../components/admin/AdminFilterToolbar.js';

export const TeacherDirectoryAdminPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedProfile, setSelectedProfile] = useState<TeacherProfile | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  // Fetch departments
  const { data: deptData } = useQuery({
    queryKey: ['departments', { isActive: true }],
    queryFn: () => organizationService.getDepartments({ isActive: true, limit: 100 }),
  });

  // Fetch teachers
  const { data: teacherData, isLoading } = useQuery({
    queryKey: ['adminTeacherProfiles', { deptFilter, statusFilter, searchTerm }],
    queryFn: () =>
      facultyService.listTeacherProfiles({
        departmentId: deptFilter || undefined,
        verificationStatus: statusFilter || undefined,
        search: searchTerm || undefined,
        limit: 50,
      }),
  });

  const verifyMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: VerificationStatus; notes: string }) => {
      return facultyService.adminVerifyTeacherProfile(id, {
        verificationStatus: status,
        verificationNotes: notes,
      });
    },
    onSuccess: (_, variables) => {
      setSuccessMessage(`Faculty profile marked as ${variables.status}`);
      setErrorMessage(null);
      queryClient.invalidateQueries({ queryKey: ['adminTeacherProfiles'] });
      setSelectedProfile(null);
      setReviewNotes('');
      setTimeout(() => setSuccessMessage(null), 4000);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to update verification status');
    },
  });

  const openReviewModal = (profile: TeacherProfile) => {
    setSelectedProfile(profile);
    setReviewNotes(profile.verificationNotes || '');
  };

  const getStatusBadge = (status: VerificationStatus) => {
    switch (status) {
      case 'VERIFIED':
        return (
          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25 flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> Verified
          </Badge>
        );
      case 'REJECTED':
        return (
          <Badge className="bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25 flex items-center gap-1">
            <AlertCircle className="h-3 w-3 text-rose-600 dark:text-rose-400" /> Rejected
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25 flex items-center gap-1">
            <Clock className="h-3 w-3 text-amber-600 dark:text-amber-400" /> Pending Review
          </Badge>
        );
    }
  };

  const profiles = teacherData?.profiles || [];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Link to="/admin/dashboard" className="text-slate-500 hover:text-slate-700">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">
              Faculty Directory & Verification Review
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Institutional review of faculty academic appointments, employee IDs, and verified credentials.
          </p>
        </div>
      </div>

      {successMessage && (
        <FeedbackBanner
          type="success"
          message={successMessage}
          onDismiss={() => setSuccessMessage(null)}
        />
      )}

      {errorMessage && (
        <FeedbackBanner
          type="error"
          message={errorMessage}
          onDismiss={() => setErrorMessage(null)}
        />
      )}

      {/* Filter Bar */}
      <AdminFilterToolbar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by faculty designation or employee ID..."
        searchClassName="[&_input]:text-xs"
      >
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          <option value="">All Departments</option>
          {deptData?.departments?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.code})
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending Review</option>
          <option value="VERIFIED">Verified</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </AdminFilterToolbar>

      {/* Table */}
      <Card className="border-slate-200 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Faculty Member</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Employee ID</th>
                  <th className="py-3 px-4">Qualifications</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Loading faculty profiles...
                    </td>
                  </tr>
                ) : profiles.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No teacher profiles found matching your search.
                    </td>
                  </tr>
                ) : (
                  profiles.map((profile) => {
                    const u = profile.userId as any;
                    const d = profile.departmentId as any;
                    return (
                      <tr key={profile.id || (profile as any)._id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {u?.firstName} {u?.lastName}
                          <p className="text-[11px] text-slate-400 font-normal">{u?.email}</p>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-medium">{profile.designation}</td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {d?.name} ({d?.code})
                        </td>
                        <td className="py-3.5 px-4 font-mono text-purple-900 font-bold">{profile.employeeId}</td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {profile.academicQualifications?.length || 0} Degree(s)
                        </td>
                        <td className="py-3.5 px-4">{getStatusBadge(profile.verificationStatus)}</td>
                        <td className="py-3.5 px-4 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openReviewModal(profile)}
                            className="text-xs text-purple-700 border-purple-200 hover:bg-purple-50"
                          >
                            <Eye className="h-3.5 w-3.5 mr-1" /> Review
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Review Modal */}
      {selectedProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Faculty Verification: {(selectedProfile.userId as any)?.firstName} {(selectedProfile.userId as any)?.lastName}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedProfile.designation} • Employee ID: <strong className="font-mono">{selectedProfile.employeeId}</strong>
                </p>
              </div>
              {getStatusBadge(selectedProfile.verificationStatus)}
            </div>

            {/* Narrative Summary */}
            {selectedProfile.professionalSummary && (
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase mb-1">Professional Summary</h4>
                <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {selectedProfile.professionalSummary}
                </p>
              </div>
            )}

            {/* Qualifications */}
            <div>
              <h4 className="text-xs font-bold text-slate-700 uppercase mb-1">
                Academic Degrees ({selectedProfile.academicQualifications?.length || 0})
              </h4>
              <div className="space-y-1.5">
                {selectedProfile.academicQualifications?.map((q, idx) => (
                  <div key={idx} className="p-2.5 rounded bg-slate-50 text-xs border border-slate-100">
                    <p className="font-bold text-slate-800">{q.degreeTitle}</p>
                    <p className="text-slate-500">{q.institution} • {q.fieldOfStudy} ({q.graduationYear})</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Verification Action Box */}
            <div className="p-4 bg-purple-50/60 border border-purple-100 dark:bg-purple-500/10 dark:border-purple-500/20 rounded-xl space-y-3">
              <h4 className="text-xs font-bold text-purple-900 dark:text-purple-300 uppercase">
                Administrator Verification Decision
              </h4>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Verification Notes / Rejection Reason
                </label>
                <textarea
                  rows={2}
                  placeholder="Provide institutional review notes or mandatory corrections..."
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-300 p-2 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedProfile(null)}
                  className="text-xs"
                >
                  Close
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    verifyMutation.mutate({
                      id: selectedProfile.id || (selectedProfile as any)._id,
                      status: 'REJECTED',
                      notes: reviewNotes || 'Requirements not met according to institutional criteria.',
                    })
                  }
                  className="text-xs text-rose-700 border-rose-300 hover:bg-rose-50"
                >
                  <AlertCircle className="h-3.5 w-3.5 mr-1" /> Reject Profile
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    verifyMutation.mutate({
                      id: selectedProfile.id || (selectedProfile as any)._id,
                      status: 'VERIFIED',
                      notes: reviewNotes || 'Credentials and qualifications verified by University Administration.',
                    })
                  }
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve & Verify
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
