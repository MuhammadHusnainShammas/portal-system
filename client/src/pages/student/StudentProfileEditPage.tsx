import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Github,
  Globe,
  LifeBuoy,
  Linkedin,
  Lock,
  Plus,
  Save,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { studentService } from '../../services/studentService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { cn } from '../../utils/cn.js';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];

const getInitials = (first: string, last: string): string => {
  const f = first.trim()[0] || '';
  const l = last.trim()[0] || '';
  return `${f}${l}`.toUpperCase() || 'ST';
};

export const StudentProfileEditPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, updateUser } = useAuthStore();
  const queryClient = useQueryClient();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data: profile, isLoading } = useQuery({
    queryKey: ['studentProfile', user?.id],
    queryFn: () => studentService.getStudentProfile(user!.id),
    enabled: Boolean(user?.id),
  });

  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [rollNo, setRollNo] = useState(user?.identifier || '');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [departmentName, setDepartmentName] = useState('');
  const [programName, setProgramName] = useState('');
  const [semesterNumber, setSemesterNumber] = useState('');
  const [github, setGithub] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [portfolio, setPortfolio] = useState('');
  const [isProfilePublic, setIsProfilePublic] = useState<boolean>(true);
  const [hideNameInForum, setHideNameInForum] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    if (profile) {
      setFirstName(profile.firstName || user?.firstName || '');
      setLastName(profile.lastName || user?.lastName || '');
      setRollNo(profile.rollNo && profile.rollNo !== 'Not Assigned' ? profile.rollNo : '');
      setBio(profile.bio || '');
      setSkills(profile.skills || []);
      setAvatarUrl(profile.avatarUrl || '');
      setPhone(profile.phone || '');
      setDepartmentName(profile.department || '');
      setProgramName(profile.program || '');
      const semMatch = (profile.semester || '').match(/\d+/);
      setSemesterNumber(semMatch ? semMatch[0] : '');
      setGithub(profile.socialLinks?.github || '');
      setLinkedin(profile.socialLinks?.linkedin || '');
      setPortfolio(profile.socialLinks?.portfolio || '');
      setIsProfilePublic(profile.isProfilePublic !== false);
      setHideNameInForum(Boolean(profile.hideNameInForum));
    }
  }, [profile, user?.firstName, user?.lastName]);

  const saveMutation = useMutation({
    mutationFn: () =>
      studentService.updateMyStudentProfile({
        bio: bio.trim(),
        skills,
        avatarUrl,
        phone: phone.trim(),
        semesterLabel: semesterNumber.trim(),
        isProfilePublic,
        hideNameInForum,
        socialLinks: {
          github: github.trim(),
          linkedin: linkedin.trim(),
          portfolio: portfolio.trim(),
        },
      }),
    onSuccess: (updated) => {
      updateUser(updated);
      queryClient.invalidateQueries({ queryKey: ['studentProfile', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['myProfile'] });
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
      setFeedback({ type: 'success', message: 'Profile and privacy preferences updated!' });
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.message || err?.message || 'Unable to save profile updates.';
      setFeedback({ type: 'error', message: msg });
    },
  });

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFeedback(null);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setFeedback({
        type: 'error',
        message: 'Please upload a PNG, JPG, WEBP, or GIF image file.',
      });
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setFeedback({
        type: 'error',
        message: 'Profile photo must be 2 MB or smaller.',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.onerror = () => {
      setFeedback({ type: 'error', message: 'Could not read the selected image file.' });
    };
    reader.readAsDataURL(file);
  };

  const handleAddSkill = () => {
    const clean = skillInput.trim();
    if (!clean) return;
    if (!skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkills((prev) => [...prev, clean]);
    }
    setSkillInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (semesterNumber.trim()) {
      const semNum = Number(semesterNumber);
      if (!Number.isInteger(semNum) || semNum < 1 || semNum > 12) {
        setFeedback({ type: 'error', message: 'Current semester must be a whole number from 1 to 12.' });
        return;
      }
    }
    saveMutation.mutate();
  };

  if (isLoading && !profile) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="h-5 w-36 animate-pulse rounded bg-bg" />
        <div className="h-96 animate-pulse rounded-xl border-2 border-border bg-card" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-12">
      <Link
        to="/student/profile"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-text transition-colors hover:text-heading"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to My Profile</span>
      </Link>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border-2 border-border bg-card p-6 shadow-xs space-y-6"
      >
        <div className="flex items-center gap-2.5 border-b border-border pb-4">
          <UserIcon className="h-5 w-5 text-main" />
          <div>
            <h1 className="text-lg font-bold text-heading">Update Student Profile</h1>
            <p className="text-xs text-text">
              Customize your bio, skills, external links, and profile visibility controls.
            </p>
          </div>
        </div>

        {/* Profile Photo Upload */}
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-bg/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Profile preview"
                className="h-20 w-20 shrink-0 rounded-full border-2 border-border object-cover bg-card"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-border bg-main/15 text-xl font-bold text-main">
                {getInitials(firstName, lastName)}
              </div>
            )}

            <div className="space-y-1">
              <p className="text-xs font-bold text-heading flex items-center gap-1.5">
                <Camera className="h-3.5 w-3.5 text-main" />
                <span>Profile Photo</span>
              </p>
              <p className="text-[11px] text-text">
                Upload a PNG, JPG, WEBP, or GIF image (max 2 MB).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleAvatarFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-main" />
              <span>{avatarUrl ? 'Change Photo' : 'Upload Photo'}</span>
            </button>

            {avatarUrl && (
              <button
                type="button"
                onClick={() => setAvatarUrl('')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger transition-colors hover:bg-danger/10 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>

        {/* Locked University Identity Section */}
        <div className="rounded-xl border border-border bg-bg/40 p-4 space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center border-b border-border pb-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-heading flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-pending" />
                <span>Verified Institutional Identity (Locked)</span>
              </p>
              <p className="text-[11px] text-text">
                These official academic records can only be updated by University Administration.
              </p>
            </div>

            <Link
              to="/student/support/new?category=Profile+Update"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-main/30 bg-card px-3 text-xs font-semibold text-main transition-colors hover:bg-main/10 self-start sm:self-auto"
            >
              <LifeBuoy className="h-3.5 w-3.5" />
              <span>Request Profile Change</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-heading">
                <Lock className="h-3 w-3 text-text" />
                <span>First Name</span>
              </label>
              <input
                type="text"
                value={firstName}
                disabled
                readOnly
                className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-xs text-text cursor-not-allowed"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-heading">
                <Lock className="h-3 w-3 text-text" />
                <span>Last Name</span>
              </label>
              <input
                type="text"
                value={lastName}
                disabled
                readOnly
                className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-xs text-text cursor-not-allowed"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-heading">
                <Lock className="h-3 w-3 text-text" />
                <span>Roll Number</span>
              </label>
              <input
                type="text"
                value={rollNo || 'Not Assigned'}
                disabled
                readOnly
                className="h-10 w-full rounded-lg border border-border bg-bg px-3 font-mono text-xs text-text cursor-not-allowed"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-heading">
                <Lock className="h-3 w-3 text-text" />
                <span>Department</span>
              </label>
              <input
                type="text"
                value={departmentName || 'Not Assigned'}
                disabled
                readOnly
                className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-xs text-text cursor-not-allowed"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-heading">
                <Lock className="h-3 w-3 text-text" />
                <span>Program / Degree</span>
              </label>
              <input
                type="text"
                value={programName || 'Not Assigned'}
                disabled
                readOnly
                className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-xs text-text cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* Editable Contact & Semester */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">
              Current Semester
            </label>
            <input
              type="number"
              min={1}
              max={12}
              step={1}
              value={semesterNumber}
              onChange={(e) => setSemesterNumber(e.target.value)}
              placeholder="7"
              className="h-10 w-full rounded-lg border border-border px-3 text-xs text-heading"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">Phone Number</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+92 300 1234567"
              className="h-10 w-full rounded-lg border border-border px-3 text-xs text-heading"
            />
          </div>
        </div>

        {/* Bio */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold text-heading">Bio</label>
            <span className="text-[11px] text-text">{bio.length} / 600</span>
          </div>
          <textarea
            rows={4}
            maxLength={600}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Describe your FYP interests, technical background, and academic goals..."
            className="w-full rounded-lg border border-border p-3 text-xs text-heading"
          />
        </div>

        {/* Skills / Interests Pill Tags */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold text-heading">Skills &amp; Interests</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSkill();
                }
              }}
              placeholder="Add skill or interest (e.g. React, Machine Learning, Cybersecurity)"
              className="h-9 flex-1 rounded-lg border border-border px-3 text-xs text-heading"
            />
            <button
              type="button"
              onClick={handleAddSkill}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-bg px-3 text-xs font-semibold text-heading hover:bg-border cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2 rounded-xl border border-border bg-bg/50 p-3 min-h-[48px]">
            {skills.length === 0 ? (
              <span className="text-xs text-text">No skills added yet.</span>
            ) : (
              skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-full bg-card border border-border px-3 py-1 text-xs font-medium text-heading"
                >
                  <span>{skill}</span>
                  <button
                    type="button"
                    onClick={() => setSkills((prev) => prev.filter((s) => s !== skill))}
                    aria-label={`Remove ${skill}`}
                    className="text-text hover:text-danger cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>

        {/* Social Links */}
        <div className="space-y-3 border-t border-border pt-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text">Social Links</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-heading">
                <Github className="h-3.5 w-3.5" />
                GitHub
              </label>
              <input
                type="url"
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                placeholder="https://github.com/username"
                className="h-9 w-full rounded-lg border border-border px-2.5 text-xs text-heading"
              />
            </div>

            <div>
              <label className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-heading">
                <Linkedin className="h-3.5 w-3.5" />
                LinkedIn
              </label>
              <input
                type="url"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/username"
                className="h-9 w-full rounded-lg border border-border px-2.5 text-xs text-heading"
              />
            </div>

            <div>
              <label className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-heading">
                <Globe className="h-3.5 w-3.5" />
                Portfolio
              </label>
              <input
                type="url"
                value={portfolio}
                onChange={(e) => setPortfolio(e.target.value)}
                placeholder="https://myportfolio.dev"
                className="h-9 w-full rounded-lg border border-border px-2.5 text-xs text-heading"
              />
            </div>
          </div>
        </div>

        {/* Privacy Controls */}
        <div className="space-y-3 border-t border-border pt-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text">
            Profile Visibility &amp; Privacy
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setIsProfilePublic(true)}
              className={cn(
                'flex items-start gap-3 rounded-xl border-2 p-3.5 text-left transition-all cursor-pointer',
                isProfilePublic ? 'border-main bg-main/5' : 'border-border bg-card hover:bg-bg/50'
              )}
            >
              <Eye className={cn('mt-0.5 h-4 w-4 shrink-0', isProfilePublic ? 'text-main' : 'text-text')} />
              <div>
                <p className="text-xs font-bold text-heading">Public Profile</p>
                <p className="mt-0.5 text-[11px] text-text">
                  Anyone on the portal can view your profile
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setIsProfilePublic(false)}
              className={cn(
                'flex items-start gap-3 rounded-xl border-2 p-3.5 text-left transition-all cursor-pointer',
                !isProfilePublic
                  ? 'border-pending bg-pending/5'
                  : 'border-border bg-card hover:bg-bg/50'
              )}
            >
              <Lock className={cn('mt-0.5 h-4 w-4 shrink-0', !isProfilePublic ? 'text-pending' : 'text-text')} />
              <div>
                <p className="text-xs font-bold text-heading">Private Profile</p>
                <p className="mt-0.5 text-[11px] text-text">
                  Only teachers and you can view your profile
                </p>
              </div>
            </button>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-xl border border-border bg-bg/40 px-4 py-3 cursor-pointer">
            <div className="flex items-start gap-2.5">
              <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-text" />
              <div>
                <p className="text-xs font-bold text-heading">
                  Show only my Roll Number in Forum (hide my name)
                </p>
                <p className="text-[11px] text-text">
                  Keeps your Roll No. visible on Forum posts and replies instead of your full name.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={hideNameInForum}
              onChange={(e) => setHideNameInForum(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-main cursor-pointer"
            />
          </label>
        </div>

        {feedback && (
          <div
            className={cn(
              'flex items-center gap-2 rounded-lg border p-3 text-xs font-medium',
              feedback.type === 'success'
                ? 'border-success/30 bg-success/10 text-success'
                : 'border-danger/30 bg-danger/10 text-danger'
            )}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="flex justify-end gap-2.5 border-t border-border pt-4">
          <button
            type="button"
            onClick={() => navigate('/student/profile')}
            className="h-10 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-main px-5 text-xs font-semibold text-white transition-colors hover:bg-main-hover disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saveMutation.isPending ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
