import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { facultyService } from '../../services/facultyService.js';
import { authService } from '../../services/authService.js';
import { organizationService } from '../../services/organizationService.js';
import { AcademicQualification, EmploymentType, ProfileVisibility } from '../../types/faculty.js';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card.js';
import { Button } from '../../components/ui/button.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import {
  Clock,
  GraduationCap,
  Save,
  Plus,
  Trash2,
  ArrowLeft,
  MapPin,
  Briefcase,
  Mail,
  Settings,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { UserAvatar } from '../../components/shared/UserAvatar.js';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import { VerificationStatusBadge } from '../../components/teacher/VerificationStatusBadge.js';

export const TeacherProfilePage: React.FC = () => {
  const { user, updateUser } = useAuthStore();
  const queryClient = useQueryClient();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showQualModal, setShowQualModal] = useState(false);

  // Fetch departments
  const { data: deptData } = useQuery({
    queryKey: ['departments', { isActive: true }],
    queryFn: () => organizationService.getDepartments({ isActive: true, limit: 100 }),
  });

  // Fetch current profile
  const { data: profileData, isLoading } = useQuery({
    queryKey: ['myTeacherProfile'],
    queryFn: facultyService.getMyTeacherProfile,
  });

  // Fetch research interests / expertise
  const { data: expertiseList = [] } = useQuery({
    queryKey: ['myExpertise'],
    queryFn: facultyService.getMyExpertise,
  });

  const existingProfile = profileData?.profile;
  const supervisorProfile = profileData?.supervisor;

  const [formData, setFormData] = useState({
    departmentId: '',
    designation: '',
    employeeId: '',
    professionalSummary: '',
    yearsOfExperience: 0,
    employmentType: 'FULL_TIME' as EmploymentType,
    officeLocation: '',
    officeHours: '',
    contactEmail: '',
    contactNumber: '',
    personalWebsite: '',
    linkedInUrl: '',
    googleScholarUrl: '',
    orcidId: '',
    profileVisibility: 'PUBLIC' as ProfileVisibility,
  });

  const [qualifications, setQualifications] = useState<AcademicQualification[]>([]);

  const [qualForm, setQualForm] = useState<AcademicQualification>({
    degreeTitle: '',
    institution: '',
    fieldOfStudy: '',
    graduationYear: new Date().getFullYear(),
    country: '',
  });

  useEffect(() => {
    if (existingProfile) {
      setFormData({
        departmentId: typeof existingProfile.departmentId === 'object' ? existingProfile.departmentId.id || (existingProfile.departmentId as any)._id : existingProfile.departmentId || '',
        designation: existingProfile.designation || '',
        employeeId: existingProfile.employeeId
          ? (existingProfile.employeeId.match(/(\d{5})$/)?.[1] || existingProfile.employeeId)
          : '',
        professionalSummary: existingProfile.professionalSummary || '',
        yearsOfExperience: existingProfile.yearsOfExperience || 0,
        employmentType: existingProfile.employmentType || 'FULL_TIME',
        officeLocation: existingProfile.officeLocation || '',
        officeHours: existingProfile.officeHours || '',
        contactEmail: existingProfile.contactEmail || '',
        contactNumber: existingProfile.contactNumber || '',
        personalWebsite: existingProfile.personalWebsite || '',
        linkedInUrl: existingProfile.linkedInUrl || '',
        googleScholarUrl: existingProfile.googleScholarUrl || '',
        orcidId: existingProfile.orcidId || '',
        profileVisibility:
          existingProfile.profileVisibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      });
      setQualifications(existingProfile.academicQualifications || []);
    }
  }, [existingProfile]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...formData,
        academicQualifications: qualifications,
      };
      if (existingProfile) {
        return facultyService.updateTeacherProfile(payload);
      } else {
        return facultyService.createTeacherProfile(payload);
      }
    },
    onSuccess: () => {
      setSuccessMessage('Faculty profile saved successfully!');
      setErrorMessage(null);
      queryClient.invalidateQueries({ queryKey: ['myTeacherProfile'] });
      queryClient.invalidateQueries({ queryKey: ['teacherProfileView'] });
      authService
        .getMe()
        .then(({ user: freshUser }) => {
          updateUser(freshUser);
        })
        .catch(() => {
          // Non-blocking profile state sync
        });
      setTimeout(() => setSuccessMessage(null), 4000);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to save faculty profile');
      setTimeout(() => setErrorMessage(null), 5000);
    },
  });

  const handleAddQualification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qualForm.degreeTitle || !qualForm.institution || !qualForm.fieldOfStudy) {
      alert('Please fill out title, institution, and field of study.');
      return;
    }
    setQualifications([...qualifications, qualForm]);
    setQualForm({
      degreeTitle: '',
      institution: '',
      fieldOfStudy: '',
      graduationYear: new Date().getFullYear(),
      country: '',
    });
    setShowQualModal(false);
  };

  const handleRemoveQualification = (index: number) => {
    setQualifications(qualifications.filter((_, i) => i !== index));
  };

  if (isLoading) {
    return <div className="p-8 text-center text-slate-500">Loading faculty profile...</div>;
  }

  const departmentObj =
    typeof existingProfile?.departmentId === 'object' ? existingProfile.departmentId : null;
  const departmentDisplay =
    departmentObj?.name ||
    deptData?.departments?.find((d) => d.id === formData.departmentId)?.name ||
    'Faculty Department';
  const currentLoad = supervisorProfile?.currentSupervisionLoad ?? 0;
  const maxCapacity = supervisorProfile?.maximumSupervisionCapacity ?? 0;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      {/* Unified Profile Summary Hero Card */}
      <div className="rounded-xl border-2 border-border bg-card p-6 shadow-xs space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <UserAvatar
              src={user?.avatarUrl}
              firstName={user?.firstName}
              lastName={user?.lastName}
              fallbackInitials="TR"
              size="xl"
              className="border-2 border-main/30"
              fallbackClassName="bg-main text-white border-transparent shadow-xs"
            />

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-heading">
                  {user?.firstName} {user?.lastName}
                </h2>
                <span className="rounded-full bg-main/10 px-2.5 py-0.5 text-xs font-bold text-main">
                  Teacher
                </span>
              </div>
              <p className="text-xs font-medium text-text">
                {existingProfile?.designation || formData.designation || 'Faculty Member'} •{' '}
                <span className="text-heading font-semibold">{departmentDisplay}</span>
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-main" />
                  {existingProfile?.contactEmail || user?.email}
                </span>
                {(existingProfile?.officeHours || formData.officeHours) && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-main" />
                    Office Hours: {existingProfile?.officeHours || formData.officeHours}
                  </span>
                )}
              </div>
            </div>
          </div>

          <Link
            to="/teacher/settings"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading transition-colors hover:bg-bg self-start sm:self-center"
          >
            <Settings className="h-3.5 w-3.5 text-main" />
            <span>Account Settings</span>
          </Link>
        </div>

        {(existingProfile?.professionalSummary || formData.professionalSummary) && (
          <p className="text-xs leading-relaxed text-text border-t border-border pt-4">
            {existingProfile?.professionalSummary || formData.professionalSummary}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-bg/50 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-heading">
                <Users className="h-3.5 w-3.5 text-main" />
                FYP Supervision Capacity
              </span>
              <span className="font-bold text-main">
                {currentLoad} / {maxCapacity} slots filled
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-main transition-all"
                style={{
                  width: `${maxCapacity > 0 ? Math.min(100, Math.round((currentLoad / maxCapacity) * 100)) : 0}%`,
                }}
              />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-bg/50 p-3.5 space-y-1.5">
            <span className="block text-xs font-semibold text-heading">Research Interests</span>
            {expertiseList.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {expertiseList.slice(0, 6).map((exp) => (
                  <span
                    key={exp.id}
                    className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-heading"
                  >
                    {exp.expertiseName}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-text">No research domains added yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Link to="/teacher/profile" className="text-slate-500 hover:text-slate-700">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">
              Faculty Profile &amp; Qualifications
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Manage your academic credentials, designation, contact info, and visibility.
          </p>
        </div>

        <VerificationStatusBadge
          status={existingProfile?.verificationStatus}
          verifiedLabel="Institutional Verification Active"
          pendingLabel="Verification Pending Review"
        />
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

      {/* Main Profile Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="space-y-6"
      >
        {/* Section 1: Core Academic Position */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2 text-slate-800">
              <Briefcase className="h-4 w-4 text-emerald-600" />
              Academic Position & Department
            </CardTitle>
            <CardDescription className="text-xs">
              Institutional assignment and employee identity.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department *
              </label>
              <select
                required
                value={formData.departmentId}
                onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Select Department...</option>
                {deptData?.departments?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Academic Designation *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Associate Professor, Assistant Professor"
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Employee / Faculty ID (5 Digits) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={5}
                required
                disabled={!!existingProfile}
                placeholder="e.g. 12345"
                value={formData.employeeId}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    employeeId: e.target.value.replace(/\D/g, '').slice(0, 5),
                  })
                }
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5 font-mono disabled:bg-slate-100 disabled:text-slate-500"
              />
              {existingProfile ? (
                <span className="text-[10px] text-slate-400">Employee ID is locked to prevent administrative desynchronization.</span>
              ) : (
                <span className="text-[10px] text-slate-400">Enter your 5-digit numeric Employee ID (e.g., 12345).</span>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Years of Academic Experience
              </label>
              <input
                type="number"
                min="0"
                value={formData.yearsOfExperience}
                onChange={(e) => setFormData({ ...formData, yearsOfExperience: Number(e.target.value) })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Employment Type
              </label>
              <select
                value={formData.employmentType}
                onChange={(e) => setFormData({ ...formData, employmentType: e.target.value as EmploymentType })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5 bg-white"
              >
                <option value="FULL_TIME">Full-Time Faculty</option>
                <option value="PART_TIME">Part-Time Faculty</option>
                <option value="VISITING">Visiting Professor</option>
                <option value="ADJUNCT">Adjunct Faculty</option>
                <option value="CONTRACT">Contractual</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Directory Profile Visibility
              </label>
              <select
                value={formData.profileVisibility}
                onChange={(e) => setFormData({ ...formData, profileVisibility: e.target.value as ProfileVisibility })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5 bg-white"
              >
                <option value="PUBLIC">Public (Visible on Profile &amp; Directory)</option>
                <option value="PRIVATE">Private (Hide Bio, Contact Info &amp; Forum Posts)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Professional Research Summary
              </label>
              <textarea
                rows={3}
                placeholder="Brief narrative of your academic background, research interests, and mentoring philosophies..."
                value={formData.professionalSummary}
                onChange={(e) => setFormData({ ...formData, professionalSummary: e.target.value })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
              />
            </div>
          </CardContent>
        </Card>

        {/* Section 2: Academic Qualifications */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2 text-slate-800">
                <GraduationCap className="h-4 w-4 text-emerald-600" />
                Academic Qualifications ({qualifications.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Postgraduate and undergraduate degrees verified by the institution.
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowQualModal(true)}
              className="text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50"
            >
              <Plus className="h-3.5 w-3.5 mr-1" /> Add Degree
            </Button>
          </CardHeader>
          <CardContent>
            {qualifications.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs border border-dashed rounded-lg">
                No academic qualifications listed yet. Click "Add Degree" to record your degrees.
              </div>
            ) : (
              <div className="space-y-2">
                {qualifications.map((q, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 bg-slate-50 border border-slate-100 rounded-lg text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-800">{q.degreeTitle}</p>
                      <p className="text-slate-500">
                        {q.institution} • {q.fieldOfStudy} ({q.graduationYear})
                        {q.country && ` • ${q.country}`}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemoveQualification(idx)}
                      className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Section 3: Office & Contact Information */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2 text-slate-800">
              <MapPin className="h-4 w-4 text-emerald-600" />
              Office & Communication
            </CardTitle>
            <CardDescription className="text-xs">
              Campus contact info and links. Note: private phone is hidden from students.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Institutional Contact Email *
              </label>
              <input
                type="email"
                required
                value={formData.contactEmail}
                onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Direct Contact Phone (Private)
              </label>
              <input
                type="text"
                placeholder="+92-300-XXXXXXX"
                value={formData.contactNumber}
                onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Office Location
              </label>
              <input
                type="text"
                placeholder="e.g. Block B, Room 314"
                value={formData.officeLocation}
                onChange={(e) => setFormData({ ...formData, officeLocation: e.target.value })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Office Hours
              </label>
              <input
                type="text"
                placeholder="e.g. Mon & Wed 2:00 PM - 4:00 PM"
                value={formData.officeHours}
                onChange={(e) => setFormData({ ...formData, officeHours: e.target.value })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Personal / Lab Website
              </label>
              <input
                type="url"
                placeholder="https://..."
                value={formData.personalWebsite}
                onChange={(e) => setFormData({ ...formData, personalWebsite: e.target.value })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Google Scholar URL
              </label>
              <input
                type="url"
                placeholder="https://scholar.google.com/citations?user=..."
                value={formData.googleScholarUrl}
                onChange={(e) => setFormData({ ...formData, googleScholarUrl: e.target.value })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                LinkedIn Profile URL
              </label>
              <input
                type="url"
                placeholder="https://linkedin.com/in/..."
                value={formData.linkedInUrl}
                onChange={(e) => setFormData({ ...formData, linkedInUrl: e.target.value })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ORCID Identifier
              </label>
              <input
                type="text"
                placeholder="0000-0002-1825-0097"
                value={formData.orcidId}
                onChange={(e) => setFormData({ ...formData, orcidId: e.target.value })}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5 font-mono"
              />
            </div>
          </CardContent>
        </Card>

        {/* Submit Button */}
        <div className="flex justify-end gap-3">
          <Link to="/teacher/profile">
            <Button type="button" variant="outline" className="text-xs">
              Cancel
            </Button>
          </Link>
          <Button
            type="submit"
            disabled={saveMutation.isPending}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
          >
            <Save className="h-4 w-4 mr-1.5" />
            {saveMutation.isPending ? 'Saving...' : 'Save Faculty Profile'}
          </Button>
        </div>
      </form>

      {/* Modal: Add Qualification */}
      {showQualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-800">Add Academic Degree</h3>
            <form onSubmit={handleAddQualification} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Degree Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. PhD Computer Science, MS Software Engineering"
                  value={qualForm.degreeTitle}
                  onChange={(e) => setQualForm({ ...qualForm, degreeTitle: e.target.value })}
                  className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Institution *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. University of Oxford, NUST"
                  value={qualForm.institution}
                  onChange={(e) => setQualForm({ ...qualForm, institution: e.target.value })}
                  className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Field of Study *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Artificial Intelligence, Distributed Systems"
                  value={qualForm.fieldOfStudy}
                  onChange={(e) => setQualForm({ ...qualForm, fieldOfStudy: e.target.value })}
                  className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Graduation Year *
                  </label>
                  <input
                    type="number"
                    required
                    min="1950"
                    max={new Date().getFullYear() + 5}
                    value={qualForm.graduationYear}
                    onChange={(e) => setQualForm({ ...qualForm, graduationYear: Number(e.target.value) })}
                    className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. United Kingdom"
                    value={qualForm.country || ''}
                    onChange={(e) => setQualForm({ ...qualForm, country: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowQualModal(false)}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                >
                  Add Degree
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
