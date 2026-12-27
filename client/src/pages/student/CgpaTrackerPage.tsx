import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { z } from 'zod';
import { examinationService } from '../../services/examinationService.js';
import { academicProgramService } from '../../services/academicProgramService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { CourseGradeItem, SemesterTranscript } from '../../types/examination.js';
import { IAcademicProgram } from '../../types/academicProgram.js';
import { FormModal } from '../../components/shared/FormModal.js';
import { cn } from '../../utils/cn.js';

interface EditableSubject {
  id: string;
  courseCode: string;
  courseTitle: string;
  creditHours: number;
  marks?: number;
  gradeLetter: string;
  gradePoints: number;
  isExcludedFromGpa?: boolean;
}

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

const GRADE_SCALE: Array<{ letter: string; gpa: number }> = [
  { letter: 'A', gpa: 4.0 },
  { letter: 'A-', gpa: 3.7 },
  { letter: 'B+', gpa: 3.3 },
  { letter: 'B', gpa: 3.0 },
  { letter: 'B-', gpa: 2.7 },
  { letter: 'C+', gpa: 2.3 },
  { letter: 'C', gpa: 2.0 },
  { letter: 'C-', gpa: 1.7 },
  { letter: 'D', gpa: 1.0 },
  { letter: 'F', gpa: 0.0 },
];

const semesterSchema = z.object({
  semesterName: z.string().trim().min(2, 'Semester name must be at least 2 characters'),
  semesterNumber: z.number().int().min(1, 'Semester number must be at least 1').max(16),
  academicYear: z.string().trim().optional(),
});

const subjectSchema = z.object({
  courseTitle: z.string().trim().min(2, 'Subject name must be at least 2 characters'),
  creditHours: z.number().min(0, 'Credit hours must be 0–12').max(12, 'Credit hours must be 0–12'),
  marks: z
    .number()
    .min(0, 'Marks must be between 0 and 100')
    .max(100, 'Marks must be between 0 and 100')
    .optional(),
  gradeLetter: z.string().trim().min(1, 'Grade is required'),
  gradePoints: z
    .number()
    .min(0, 'Grade points must be between 0.00 and 4.00')
    .max(4.0, 'Grade points cannot exceed 4.00'),
});

const findMatchingProgramId = (
  programs: IAcademicProgram[],
  ...hints: Array<string | undefined | null>
): string => {
  if (!programs || programs.length === 0) return '';
  for (const hint of hints) {
    if (!hint || !hint.trim()) continue;
    const h = hint.trim().toLowerCase();
    const exactId = programs.find((p) => p.id === hint);
    if (exactId) return exactId.id;
    const exactName = programs.find(
      (p) => p.name.toLowerCase() === h || (p.code && p.code.toLowerCase() === h)
    );
    if (exactName) return exactName.id;
    const partialMatch = programs.find(
      (p) =>
        p.name.toLowerCase().includes(h) ||
        h.includes(p.name.toLowerCase()) ||
        (p.faculty && p.faculty.toLowerCase().includes(h))
    );
    if (partialMatch) return partialMatch.id;
  }
  return '';
};

const marksToGradeAndGpa = (marks: number): { letter: string; gpa: number } => {
  const m = Math.max(0, Math.min(100, marks));
  if (m >= 85) return { letter: 'A', gpa: 4.0 };
  if (m >= 80) return { letter: 'A-', gpa: 3.7 };
  if (m >= 75) return { letter: 'B+', gpa: 3.3 };
  if (m >= 70) return { letter: 'B', gpa: 3.0 };
  if (m >= 65) return { letter: 'B-', gpa: 2.7 };
  if (m >= 61) return { letter: 'C+', gpa: 2.3 };
  if (m >= 58) return { letter: 'C', gpa: 2.0 };
  if (m >= 55) return { letter: 'C-', gpa: 1.7 };
  if (m >= 50) return { letter: 'D', gpa: 1.0 };
  return { letter: 'F', gpa: 0.0 };
};

const gpaToNearestLetter = (gpa: number): string => {
  if (gpa >= 4.0) return 'A';
  if (gpa >= 3.7) return 'A-';
  if (gpa >= 3.3) return 'B+';
  if (gpa >= 3.0) return 'B';
  if (gpa >= 2.7) return 'B-';
  if (gpa >= 2.3) return 'C+';
  if (gpa >= 2.0) return 'C';
  if (gpa >= 1.7) return 'C-';
  if (gpa >= 1.0) return 'D';
  return 'F';
};

const computeSemesterSgpa = (
  subjects: Array<{ creditHours: number; gradePoints: number; gradeLetter?: string; isExcludedFromGpa?: boolean }>
) => {
  let totalCredits = 0;
  let gpaCredits = 0;
  let totalQualityPoints = 0;
  for (const s of subjects) {
    const ch = Number(s.creditHours) || 0;
    const gp = Number(s.gradePoints) || 0;
    totalCredits += ch;
    const isUngraded = Boolean(s.isExcludedFromGpa) || s.gradeLetter === 'PENDING';
    if (!isUngraded && ch > 0) {
      gpaCredits += ch;
      totalQualityPoints += ch * gp;
    }
  }
  const sgpa = gpaCredits > 0 ? Math.round((totalQualityPoints / gpaCredits) * 100) / 100 : 0;
  return { totalCredits, gpaCredits, sgpa };
};

const getGradePillClass = (letter: string): string => {
  const upper = (letter || '').toUpperCase();
  if (upper === 'PENDING') return 'bg-pending/10 text-pending';
  if (upper.startsWith('A')) return 'bg-success/10 text-success';
  if (upper.startsWith('B')) return 'bg-main/10 text-main';
  if (upper.startsWith('C')) return 'bg-pending/10 text-pending';
  if (upper.startsWith('D')) return 'bg-pending/15 text-pending';
  return 'bg-danger/10 text-danger';
};

const getSemesterKey = (sem: SemesterTranscript, idx: number): string =>
  sem.id || sem._id || sem.semesterId || sem.semesterName || `sem-${idx}`;

const mapCoursesToEditable = (courses: CourseGradeItem[]): EditableSubject[] =>
  (courses || []).map((c, idx) => {
    const gp =
      c.gradePoints !== undefined && c.gradePoints !== null
        ? Number(c.gradePoints)
        : Number(c.gpa) || 0;
    const isPending = Boolean(c.isExcludedFromGpa || c.gradeLetter === 'PENDING');
    return {
      id: c.gradeId || c.courseId || `sub-${idx}-${Date.now()}`,
      courseCode: c.courseCode || c.code || `SUB-${idx + 1}`,
      courseTitle: c.courseTitle || c.title || `Subject ${idx + 1}`,
      creditHours: Number(c.creditHours ?? 3),
      marks:
        c.marks !== undefined && c.marks !== null
          ? Number(c.marks)
          : c.totalMarks !== undefined && c.totalMarks !== null
            ? Number(c.totalMarks)
            : undefined,
      gradeLetter: isPending ? 'PENDING' : c.gradeLetter || gpaToNearestLetter(gp),
      gradePoints: isPending ? 0 : Math.round(gp * 100) / 100,
      isExcludedFromGpa: isPending,
    };
  });

// --- Responsive Smooth Area/Line Chart Component ---
interface SgpaChartProps {
  semesters: SemesterTranscript[];
  selectedKey: string | null;
  onSelectSemester: (key: string) => void;
}

const SgpaProgressionChart: React.FC<SgpaChartProps> = ({
  semesters,
  selectedKey,
  onSelectSemester,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (semesters.length === 0) {
    return (
      <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-bg/40 p-6 text-center">
        <TrendingUp className="mb-2 h-8 w-8 text-text/40" />
        <p className="text-sm font-semibold text-heading">No SGPA Progression Yet</p>
        <p className="mt-1 max-w-xs text-xs text-text">
          Add your first semester and subjects to visualize your semester-by-semester SGPA curve.
        </p>
      </div>
    );
  }

  const width = 640;
  const height = 240;
  const padLeft = 42;
  const padRight = 28;
  const padTop = 28;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const points = semesters.map((sem, idx) => {
    const x =
      semesters.length === 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (semesters.length - 1)) * innerW;
    const clampedSgpa = Math.max(0, Math.min(4.0, Number(sem.sgpa) || 0));
    const y = padTop + ((4.0 - clampedSgpa) / 4.0) * innerH;
    return {
      idx,
      x,
      y,
      sgpa: clampedSgpa,
      credits: sem.totalCredits ?? sem.semesterCredits ?? 0,
      subjectsCount: sem.courses?.length ?? 0,
      name: sem.semesterName || `Semester ${idx + 1}`,
      shortLabel: `Sem ${sem.semesterNumber || idx + 1}`,
      key: getSemesterKey(sem, idx),
    };
  });

  // Smooth cubic bezier path
  const linePath = points.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[i - 1];
    const cpX = (prev.x + pt.x) / 2;
    return `${acc} C ${cpX} ${prev.y}, ${cpX} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${padTop + innerH} L ${points[0].x} ${padTop + innerH} Z`
      : '';

  const yTicks = [0, 1, 2, 3, 4];
  const activeHover = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-60 w-full overflow-visible select-none"
        role="img"
        aria-label="SGPA progression line chart"
      >
        <defs>
          <linearGradient id="sgpaAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Y-Axis Horizontal Gridlines & Labels */}
        {yTicks.map((tick) => {
          const y = padTop + ((4.0 - tick) / 4.0) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                className="text-border"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={padLeft - 10}
                y={y + 4}
                textAnchor="end"
                className="fill-text text-[11px] font-medium"
              >
                {tick.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Vertical Area Gradient */}
        {points.length > 1 && <path d={areaPath} fill="url(#sgpaAreaGrad)" />}

        {/* Smooth Line Stroke */}
        {points.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Data Points, SGPA Value Labels & X-axis Labels */}
        {points.map((pt) => {
          const isHovered = hoveredIdx === pt.idx;
          const isSelected = selectedKey === pt.key;
          return (
            <g
              key={pt.key}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(pt.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelectSemester(pt.key)}
            >
              {/* Hover Vertical Guide */}
              {isHovered && (
                <line
                  x1={pt.x}
                  y1={padTop}
                  x2={pt.x}
                  y2={padTop + innerH}
                  stroke="#3b82f6"
                  strokeOpacity="0.28"
                  strokeDasharray="3 3"
                  strokeWidth="1.5"
                />
              )}

              {/* Value Label Above Point */}
              <text
                x={pt.x}
                y={pt.y - 12}
                textAnchor="middle"
                className={cn(
                  'text-[11px] font-bold transition-colors',
                  isHovered || isSelected ? 'fill-main' : 'fill-heading'
                )}
              >
                {pt.sgpa.toFixed(2)}
              </text>

              {/* Outer Halo for Active/Hovered */}
              {(isHovered || isSelected) && (
                <circle cx={pt.x} cy={pt.y} r="9" fill="#3b82f6" fillOpacity="0.16" />
              )}

              {/* Crisp Data Point */}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 6 : 5}
                fill="#ffffff"
                stroke="#3b82f6"
                strokeWidth="2.5"
              />

              {/* X-Axis Semester Label */}
              <text
                x={pt.x}
                y={height - 8}
                textAnchor="middle"
                className={cn(
                  'text-[11px] font-medium',
                  isSelected ? 'fill-main font-semibold' : 'fill-text'
                )}
              >
                {pt.shortLabel}
              </text>

              {/* Invisible larger hit target for smooth hover */}
              <rect
                x={pt.x - 22}
                y={padTop}
                width="44"
                height={innerH + 10}
                fill="transparent"
              />
            </g>
          );
        })}
      </svg>

      {/* Rich Custom Hover Tooltip */}
      {activeHover && (
        <div
          className="pointer-events-none absolute top-2 z-20 min-w-44 -translate-x-1/2 rounded-xl border border-border bg-card px-3.5 py-2.5 shadow-lg"
          style={{
            left: `${Math.min(84, Math.max(16, (activeHover.x / width) * 100))}%`,
          }}
        >
          <p className="text-xs font-bold text-heading">{activeHover.name}</p>
          <div className="mt-1.5 space-y-0.5 text-[11px] text-text">
            <p className="flex items-center justify-between gap-4">
              <span>SGPA:</span>
              <span className="font-bold text-main">{activeHover.sgpa.toFixed(2)} / 4.00</span>
            </p>
            <p className="flex items-center justify-between gap-4">
              <span>Credit Hours:</span>
              <span className="font-semibold text-heading">{activeHover.credits}</span>
            </p>
            <p className="flex items-center justify-between gap-4">
              <span>Subjects:</span>
              <span className="font-semibold text-heading">{activeHover.subjectsCount}</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

// --- Main CGPA Tracker Page ---
export const CgpaTrackerPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  const [selectedSemesterKey, setSelectedSemesterKey] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Inline bulk subject editing state
  const [isEditingSubjects, setIsEditingSubjects] = useState(false);
  const [draftSubjects, setDraftSubjects] = useState<EditableSubject[]>([]);
  const [inlineError, setInlineError] = useState<string | null>(null);

  // Add / Edit Semester Modal state
  const [semesterModal, setSemesterModal] = useState<{
    mode: 'add' | 'edit';
    semester?: SemesterTranscript;
  } | null>(null);
  const [semForm, setSemForm] = useState({
    semesterName: '',
    semesterNumber: 1,
    academicYear: '',
    programId: '',
  });
  const [semFormError, setSemFormError] = useState<string | null>(null);

  // Import from Scheme of Studies modal (for existing empty/partial semesters)
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importForm, setImportForm] = useState({
    programId: '',
    semesterNumber: 1,
  });
  const [importError, setImportError] = useState<string | null>(null);

  // Add / Edit Subject Modal state
  const [subjectModal, setSubjectModal] = useState<{
    mode: 'add' | 'edit';
    subjectIndex?: number;
  } | null>(null);
  const [subForm, setSubForm] = useState({
    courseTitle: '',
    courseCode: '',
    creditHours: 3,
    marks: '' as string,
    gradeLetter: 'A',
    gradePoints: '4.00',
  });
  const [subFormError, setSubFormError] = useState<string | null>(null);

  // Delete Confirmation Modal state
  const [confirmDelete, setConfirmDelete] = useState<
    | { type: 'semester'; semester: SemesterTranscript }
    | { type: 'subject'; subjectIndex: number; title: string }
    | null
  >(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  // Query real semester & CGPA data
  const {
    data: academicData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['student-cgpa-data'],
    queryFn: () => examinationService.getMyTranscript(),
  });

  // Fetch Academic Programs for Scheme of Studies auto-import
  const { data: academicPrograms = [] } = useQuery({
    queryKey: ['academic-programs-for-cgpa'],
    queryFn: () => academicProgramService.listPrograms(),
  });

  const activePreviewProgramId = semesterModal?.mode === 'add'
    ? semForm.programId
    : importModalOpen
      ? importForm.programId
      : '';

  const { data: schemePreviewData, isLoading: isLoadingSchemePreview } = useQuery({
    queryKey: ['program-scheme-preview', activePreviewProgramId],
    queryFn: () => academicProgramService.getProgramScheme(activePreviewProgramId),
    enabled: Boolean(activePreviewProgramId),
  });

  const activePreviewSemesterNumber = semesterModal?.mode === 'add'
    ? semForm.semesterNumber
    : importForm.semesterNumber;

  const matchedSchemePreview = useMemo(() => {
    if (!schemePreviewData) return null;
    const foundSem = schemePreviewData.semesters.find(
      (s) => s.semesterNumber === Number(activePreviewSemesterNumber)
    );
    return {
      totalSubjects: foundSem?.courses.length ?? 0,
      totalCreditHours: foundSem?.totalCreditHours ?? 0,
      courses: foundSem?.courses ?? [],
    };
  }, [schemePreviewData, activePreviewSemesterNumber]);

  const semesters: SemesterTranscript[] = academicData?.semesters || [];
  const overallCgpa = academicData?.overallCgpa ?? academicData?.cgpa ?? 0.0;
  const totalCredits =
    academicData?.totalCreditsAttempted ??
    academicData?.totalEarnedCredits ??
    academicData?.totalCreditsEarned ??
    0;
  const totalSubjects = useMemo(
    () => semesters.reduce((sum, s) => sum + (s.courses?.length || 0), 0),
    [semesters]
  );

  // Keep selected semester valid across refreshes
  useEffect(() => {
    if (semesters.length === 0) {
      setSelectedSemesterKey(null);
      return;
    }
    const exists = semesters.some((s, i) => getSemesterKey(s, i) === selectedSemesterKey);
    if (!exists) {
      const latestIdx = semesters.length - 1;
      setSelectedSemesterKey(getSemesterKey(semesters[latestIdx], latestIdx));
    }
  }, [semesters, selectedSemesterKey]);

  const selectedSemesterIndex = useMemo(() => {
    if (!selectedSemesterKey) return -1;
    return semesters.findIndex((s, i) => getSemesterKey(s, i) === selectedSemesterKey);
  }, [semesters, selectedSemesterKey]);

  const selectedSemester =
    selectedSemesterIndex >= 0 ? semesters[selectedSemesterIndex] : null;

  // Automatically open inline Bulk Marks/Grade table when a semester contains ungraded imported subjects
  useEffect(() => {
    setInlineError(null);
    if (!selectedSemester) {
      setIsEditingSubjects(false);
      return;
    }
    const mapped = mapCoursesToEditable(selectedSemester.courses || []);
    const hasPending = mapped.some((s) => s.gradeLetter === 'PENDING' || s.isExcludedFromGpa);
    if (hasPending) {
      setDraftSubjects(mapped);
      setIsEditingSubjects(true);
    } else {
      setIsEditingSubjects(false);
    }
  }, [selectedSemesterKey, selectedSemester]);

  // Compute trend vs previous cumulative CGPA
  const cgpaTrend = useMemo(() => {
    if (semesters.length < 2) return null;
    let prevQP = 0;
    let prevCr = 0;
    for (let i = 0; i < semesters.length - 1; i++) {
      for (const c of semesters[i].courses || []) {
        if (c.isExcludedFromGpa || c.gradeLetter === 'PENDING') continue;
        const cr = Number(c.creditHours) || 0;
        const gp =
          c.gradePoints !== undefined && c.gradePoints !== null
            ? Number(c.gradePoints)
            : Number(c.gpa) || 0;
        prevQP += cr * gp;
        prevCr += cr;
      }
    }
    if (prevCr === 0) return null;
    const prevCgpa = Math.round((prevQP / prevCr) * 100) / 100;
    return Math.round((overallCgpa - prevCgpa) * 100) / 100;
  }, [semesters, overallCgpa]);

  const latestSemesterSgpa =
    semesters.length > 0 ? Number(semesters[semesters.length - 1].sgpa || 0) : 0;

  // Mutations
  const saveSemesterMutation = useMutation({
    mutationFn: examinationService.saveSemester,
    onSuccess: (res) => {
      queryClient.setQueryData(['student-cgpa-data'], res.transcript || res);
      queryClient.invalidateQueries({ queryKey: ['student-cgpa-data'] });
    },
  });

  const importSchemeMutation = useMutation({
    mutationFn: ({
      semesterId,
      programId,
      semesterNumber,
    }: {
      semesterId: string;
      programId: string;
      semesterNumber?: number;
    }) => examinationService.importSemesterFromScheme(semesterId, { programId, semesterNumber }),
    onSuccess: (res) => {
      queryClient.setQueryData(['student-cgpa-data'], res.transcript || res);
      queryClient.invalidateQueries({ queryKey: ['student-cgpa-data'] });
    },
  });

  const bulkUpdateGradesMutation = useMutation({
    mutationFn: ({
      semesterId,
      courses,
    }: {
      semesterId: string;
      courses: Array<{
        courseCode: string;
        courseTitle: string;
        creditHours: number;
        marks?: number | null;
        gradeLetter?: string;
        gradePoints?: number | null;
        isExcludedFromGpa?: boolean;
      }>;
    }) => examinationService.bulkUpdateSemesterGrades(semesterId, { courses }),
    onSuccess: (res) => {
      queryClient.setQueryData(['student-cgpa-data'], res.transcript || res);
      queryClient.invalidateQueries({ queryKey: ['student-cgpa-data'] });
    },
  });

  const updateSemesterMetaMutation = useMutation({
    mutationFn: ({
      semesterId,
      payload,
    }: {
      semesterId: string;
      payload: { semesterName?: string; semesterNumber?: number; academicYear?: string };
    }) => examinationService.updateSemesterMetadata(semesterId, payload),
    onSuccess: (res) => {
      queryClient.setQueryData(['student-cgpa-data'], res.transcript || res);
      queryClient.invalidateQueries({ queryKey: ['student-cgpa-data'] });
    },
  });

  const deleteSemesterMutation = useMutation({
    mutationFn: examinationService.deleteSemester,
    onSuccess: (res) => {
      queryClient.setQueryData(['student-cgpa-data'], res);
      queryClient.invalidateQueries({ queryKey: ['student-cgpa-data'] });
    },
  });

  const isMutating =
    saveSemesterMutation.isPending ||
    importSchemeMutation.isPending ||
    bulkUpdateGradesMutation.isPending ||
    updateSemesterMetaMutation.isPending ||
    deleteSemesterMutation.isPending;

  const lastUsedProgramId = useMemo(
    () => semesters.find((s) => s.programId)?.programId || '',
    [semesters]
  );

  // --- Handlers: Add / Edit Semester ---
  const openAddSemesterModal = () => {
    const nextNum =
      semesters.reduce((max, s, idx) => Math.max(max, s.semesterNumber || idx + 1), 0) + 1;
    const defaultProgramId = findMatchingProgramId(
      academicPrograms,
      lastUsedProgramId,
      currentUser?.programName,
      academicData?.student?.program,
      currentUser?.departmentName
    );
    setSemForm({
      semesterName: `Semester ${nextNum}`,
      semesterNumber: nextNum,
      academicYear: '',
      programId: defaultProgramId,
    });
    setSemFormError(null);
    setSemesterModal({ mode: 'add' });
  };

  const openEditSemesterModal = (sem: SemesterTranscript, idx: number) => {
    setSemForm({
      semesterName: sem.semesterName || `Semester ${idx + 1}`,
      semesterNumber: sem.semesterNumber || idx + 1,
      academicYear: sem.academicYear || '',
      programId: sem.programId || '',
    });
    setSemFormError(null);
    setSemesterModal({ mode: 'edit', semester: sem });
  };

  const openImportSchemeModal = () => {
    if (!selectedSemester) return;
    const defaultProgramId = findMatchingProgramId(
      academicPrograms,
      selectedSemester.programId,
      lastUsedProgramId,
      currentUser?.programName,
      academicData?.student?.program,
      currentUser?.departmentName
    );
    setImportForm({
      programId: defaultProgramId || academicPrograms[0]?.id || '',
      semesterNumber: selectedSemester.semesterNumber || selectedSemesterIndex + 1 || 1,
    });
    setImportError(null);
    setImportModalOpen(true);
  };

  const handleImportSchemeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSemester) return;
    setImportError(null);

    if (!importForm.programId) {
      setImportError('Please select an Academic Program.');
      return;
    }

    const semId = selectedSemester.id || selectedSemester._id;
    if (!semId) {
      setImportError('Semester ID is missing. Please save semester first.');
      return;
    }

    try {
      const res = await importSchemeMutation.mutateAsync({
        semesterId: semId,
        programId: importForm.programId,
        semesterNumber: importForm.semesterNumber,
      });
      setImportModalOpen(false);
      if (res.importedCount > 0) {
        showToast(
          'success',
          `Loaded ${res.importedCount} subjects from Scheme of Studies. Enter marks or grades below and click Save Results.`
        );
      } else {
        showToast('success', 'All subjects from this scheme semester are already added.');
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || 'Unable to import subjects from scheme.';
      setImportError(msg);
      showToast('error', msg);
    }
  };

  const handleSemesterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSemFormError(null);

    const parsed = semesterSchema.safeParse({
      semesterName: semForm.semesterName,
      semesterNumber: Number(semForm.semesterNumber),
      academicYear: semForm.academicYear,
    });
    if (!parsed.success) {
      setSemFormError(parsed.error.issues[0]?.message || 'Invalid semester details.');
      return;
    }

    try {
      if (semesterModal?.mode === 'add') {
        const shouldAutoImport = Boolean(
          semForm.programId && matchedSchemePreview && matchedSchemePreview.totalSubjects > 0
        );
        const res = await saveSemesterMutation.mutateAsync({
          semesterName: parsed.data.semesterName,
          semesterNumber: parsed.data.semesterNumber,
          academicYear: parsed.data.academicYear,
          programId: semForm.programId || undefined,
          schemeSemesterNumber: parsed.data.semesterNumber,
          autoImportScheme: shouldAutoImport,
          courses: [],
        });
        const savedId = res.savedRecord?.id || res.savedRecord?._id;
        if (savedId) setSelectedSemesterKey(savedId);
        showToast(
          'success',
          res.importedCount && res.importedCount > 0
            ? `Added "${parsed.data.semesterName}" with ${res.importedCount} subjects from Scheme of Studies.`
            : `Added "${parsed.data.semesterName}".`
        );
      } else if (semesterModal?.mode === 'edit' && semesterModal.semester) {
        const sem = semesterModal.semester;
        if (sem.isCustom && (sem.id || sem._id)) {
          await updateSemesterMetaMutation.mutateAsync({
            semesterId: (sem.id || sem._id)!,
            payload: {
              semesterName: parsed.data.semesterName,
              semesterNumber: parsed.data.semesterNumber,
              academicYear: parsed.data.academicYear,
            },
          });
        } else {
          const existingSubjects = mapCoursesToEditable(sem.courses || []);
          await saveSemesterMutation.mutateAsync({
            semesterName: parsed.data.semesterName,
            semesterNumber: parsed.data.semesterNumber,
            academicYear: parsed.data.academicYear,
            courses: existingSubjects.map((s) => ({
              courseCode: s.courseCode,
              courseTitle: s.courseTitle,
              creditHours: s.creditHours,
              marks: s.marks,
              gradeLetter: s.gradeLetter,
              gradePoints: s.gradePoints,
              isExcludedFromGpa: s.isExcludedFromGpa,
            })),
          });
        }
        showToast('success', `Updated semester "${parsed.data.semesterName}".`);
      }
      setSemesterModal(null);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || 'Failed to save semester.';
      setSemFormError(msg);
      showToast('error', msg);
    }
  };

  // --- Handlers: Add / Edit Single Subject Modal ---
  const openAddSubjectModal = () => {
    setSubForm({
      courseTitle: '',
      courseCode: '',
      creditHours: 3,
      marks: '',
      gradeLetter: 'A',
      gradePoints: '4.00',
    });
    setSubFormError(null);
    setSubjectModal({ mode: 'add' });
  };

  const openEditSubjectModal = (subject: EditableSubject, idx: number) => {
    setSubForm({
      courseTitle: subject.courseTitle,
      courseCode: subject.courseCode,
      creditHours: subject.creditHours,
      marks: subject.marks !== undefined ? String(subject.marks) : '',
      gradeLetter: subject.gradeLetter,
      gradePoints: subject.gradePoints.toFixed(2),
    });
    setSubFormError(null);
    setSubjectModal({ mode: 'edit', subjectIndex: idx });
  };

  const handleSubjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSemester) return;
    setSubFormError(null);

    const marksVal = subForm.marks.trim() === '' ? undefined : Number(subForm.marks);
    const gpVal = Number(subForm.gradePoints);
    const creditsVal = Number(subForm.creditHours);

    const parsed = subjectSchema.safeParse({
      courseTitle: subForm.courseTitle,
      creditHours: creditsVal,
      marks: marksVal,
      gradeLetter: subForm.gradeLetter,
      gradePoints: gpVal,
    });

    if (!parsed.success) {
      setSubFormError(parsed.error.issues[0]?.message || 'Invalid subject details.');
      return;
    }

    const currentSubjects = mapCoursesToEditable(selectedSemester.courses || []);
    const nextCode =
      subForm.courseCode.trim().toUpperCase() ||
      `SUB-${
        subjectModal?.mode === 'edit' && subjectModal.subjectIndex !== undefined
          ? subjectModal.subjectIndex + 1
          : currentSubjects.length + 1
      }`;

    const updatedItem: EditableSubject = {
      id: `sub-${Date.now()}`,
      courseCode: nextCode,
      courseTitle: parsed.data.courseTitle,
      creditHours: parsed.data.creditHours,
      marks: parsed.data.marks,
      gradeLetter: parsed.data.gradeLetter,
      gradePoints: Math.round(parsed.data.gradePoints * 100) / 100,
    };

    if (subjectModal?.mode === 'edit' && subjectModal.subjectIndex !== undefined) {
      currentSubjects[subjectModal.subjectIndex] = updatedItem;
    } else {
      currentSubjects.push(updatedItem);
    }

    try {
      await saveSemesterMutation.mutateAsync({
        semesterId: selectedSemester.isCustom ? selectedSemester.id || selectedSemester._id : undefined,
        semesterName: selectedSemester.semesterName || `Semester ${selectedSemesterIndex + 1}`,
        semesterNumber: selectedSemester.semesterNumber || selectedSemesterIndex + 1,
        academicYear: selectedSemester.academicYear || '',
        courses: currentSubjects.map((s) => ({
          courseCode: s.courseCode,
          courseTitle: s.courseTitle,
          creditHours: s.creditHours,
          marks: s.marks,
          gradeLetter: s.gradeLetter,
          gradePoints: s.gradePoints,
        })),
      });
      setSubjectModal(null);
      showToast(
        'success',
        subjectModal?.mode === 'edit'
          ? `Updated "${updatedItem.courseTitle}".`
          : `Added "${updatedItem.courseTitle}".`
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || 'Failed to save subject.';
      setSubFormError(msg);
      showToast('error', msg);
    }
  };

  // --- Handlers: Bulk Inline Edit Subjects ---
  const enterInlineEditMode = () => {
    if (!selectedSemester) return;
    setDraftSubjects(mapCoursesToEditable(selectedSemester.courses || []));
    setInlineError(null);
    setIsEditingSubjects(true);
  };

  const updateDraftSubject = (
    idx: number,
    patch: Partial<EditableSubject>
  ) => {
    setDraftSubjects((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const handleSaveInlineSubjects = async () => {
    if (!selectedSemester) return;
    setInlineError(null);

    for (let i = 0; i < draftSubjects.length; i++) {
      const row = draftSubjects[i];
      const check = subjectSchema.safeParse({
        courseTitle: row.courseTitle,
        creditHours: Number(row.creditHours),
        marks: row.marks,
        gradeLetter: row.gradeLetter || 'PENDING',
        gradePoints: Number(row.gradePoints) || 0,
      });
      if (!check.success) {
        setInlineError(`Row ${i + 1}: ${check.error.issues[0]?.message}`);
        return;
      }
    }

    const mappedPayloadCourses = draftSubjects.map((s) => ({
      courseCode: (s.courseCode || '').trim().toUpperCase() || 'COURSE',
      courseTitle: s.courseTitle.trim(),
      creditHours: Number(s.creditHours),
      marks: s.marks ?? null,
      gradeLetter: s.gradeLetter || 'PENDING',
      gradePoints: Math.round((Number(s.gradePoints) || 0) * 100) / 100,
      isExcludedFromGpa: Boolean(s.isExcludedFromGpa || s.gradeLetter === 'PENDING'),
    }));

    try {
      const semId = selectedSemester.id || selectedSemester._id;
      if (selectedSemester.isCustom && semId) {
        await bulkUpdateGradesMutation.mutateAsync({
          semesterId: semId,
          courses: mappedPayloadCourses,
        });
      } else {
        await saveSemesterMutation.mutateAsync({
          semesterName: selectedSemester.semesterName || `Semester ${selectedSemesterIndex + 1}`,
          semesterNumber: selectedSemester.semesterNumber || selectedSemesterIndex + 1,
          academicYear: selectedSemester.academicYear || '',
          courses: mappedPayloadCourses,
        });
      }
      setIsEditingSubjects(false);
      showToast('success', 'Semester results saved and SGPA/CGPA recalculated.');
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || 'Failed to save results.';
      setInlineError(msg);
      showToast('error', msg);
    }
  };

  // --- Handlers: Confirm Delete Semester or Subject ---
  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;

    try {
      if (confirmDelete.type === 'semester') {
        const targetId =
          confirmDelete.semester.id ||
          confirmDelete.semester._id ||
          confirmDelete.semester.semesterName ||
          '';
        await deleteSemesterMutation.mutateAsync(targetId);
        showToast('success', `Deleted "${confirmDelete.semester.semesterName}".`);
      } else if (confirmDelete.type === 'subject' && selectedSemester) {
        const currentSubjects = mapCoursesToEditable(selectedSemester.courses || []);
        const filtered = currentSubjects.filter((_, idx) => idx !== confirmDelete.subjectIndex);
        await saveSemesterMutation.mutateAsync({
          semesterId: selectedSemester.isCustom
            ? selectedSemester.id || selectedSemester._id
            : undefined,
          semesterName: selectedSemester.semesterName || `Semester ${selectedSemesterIndex + 1}`,
          semesterNumber: selectedSemester.semesterNumber || selectedSemesterIndex + 1,
          academicYear: selectedSemester.academicYear || '',
          courses: filtered.map((s) => ({
            courseCode: s.courseCode,
            courseTitle: s.courseTitle,
            creditHours: s.creditHours,
            marks: s.marks,
            gradeLetter: s.gradeLetter,
            gradePoints: s.gradePoints,
          })),
        });
        showToast('success', `Removed "${confirmDelete.title}".`);
      }
      setConfirmDelete(null);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Delete operation failed.';
      showToast('error', msg);
    }
  };

  const displayedSubjects = isEditingSubjects
    ? draftSubjects
    : mapCoursesToEditable(selectedSemester?.courses || []);

  const liveSelectedStats = useMemo(
    () => computeSemesterSgpa(displayedSubjects),
    [displayedSubjects]
  );

  // --- Loading Skeleton ---
  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="space-y-2">
          <div className="h-7 w-48 animate-pulse rounded bg-border" />
          <div className="h-4 w-96 animate-pulse rounded bg-border" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <div className="h-24 animate-pulse rounded-xl border-2 border-border bg-card" />
            <div className="h-24 animate-pulse rounded-xl border-2 border-border bg-card" />
            <div className="h-24 animate-pulse rounded-xl border-2 border-border bg-card" />
          </div>
          <div className="h-80 animate-pulse rounded-xl border-2 border-border bg-card lg:col-span-8" />
        </div>
      </div>
    );
  }

  // --- Error State ---
  if (isError) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-danger/30 bg-card p-10 text-center">
        <AlertCircle className="mx-auto mb-3 h-10 w-10 text-danger" />
        <h2 className="text-lg font-bold text-heading">Failed to Load CGPA Records</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-text">
          {(error as any)?.response?.data?.message ||
            (error as Error)?.message ||
            'An unexpected error occurred while fetching your semesters.'}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-main px-4 py-2 text-sm font-semibold text-white hover:bg-main-hover cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      {/* Header & Intro */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">CGPA Tracker</h1>
          <p className="mt-1 text-sm text-text">
            Track and manage your semester grades, credit hours, and cumulative GPA independently.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <span className="inline-flex items-center rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-heading shadow-xs">
            Scale: 4.00
          </span>
          <button
            type="button"
            onClick={openAddSemesterModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-main px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-main-hover sm:hidden cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Semester
          </button>
        </div>
      </div>

      {/* Top Analytics Row (~30% Left KPI Stack / ~70% Right Chart) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: 3 Stacked KPI Cards */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-4">
          {/* 1. Current CGPA */}
          <div className="flex items-center justify-between rounded-xl border-2 border-border bg-card p-5 shadow-xs">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-main/10 text-main">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-text">Current CGPA</p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="text-2xl font-bold text-heading">
                    {overallCgpa.toFixed(2)}
                  </span>
                  <span className="text-xs font-medium text-text">/ 4.0</span>
                </div>
              </div>
            </div>

            {cgpaTrend !== null && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                  cgpaTrend > 0
                    ? 'bg-success/10 text-success'
                    : cgpaTrend < 0
                      ? 'bg-danger/10 text-danger'
                      : 'bg-bg text-text'
                )}
              >
                {cgpaTrend > 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : cgpaTrend < 0 ? (
                  <TrendingDown className="h-3 w-3" />
                ) : null}
                {cgpaTrend > 0 ? `+${cgpaTrend.toFixed(2)}` : cgpaTrend.toFixed(2)} vs last sem
              </span>
            )}
          </div>

          {/* 2. Total Credit Hours */}
          <div className="flex items-center justify-between rounded-xl border-2 border-border bg-card p-5 shadow-xs">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-text">Total Credit Hours</p>
                <p className="mt-0.5 text-2xl font-bold text-heading">{totalCredits}</p>
              </div>
            </div>

            <span className="rounded-full bg-bg px-3 py-1 text-xs font-semibold text-text">
              {totalSubjects} {totalSubjects === 1 ? 'subject' : 'subjects'}
            </span>
          </div>

          {/* 3. Completed Semesters */}
          <div className="flex items-center justify-between rounded-xl border-2 border-border bg-card p-5 shadow-xs">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-pending/10 text-pending">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-text">Completed Semesters</p>
                <p className="mt-0.5 text-2xl font-bold text-heading">{semesters.length}</p>
              </div>
            </div>

            <span className="rounded-full bg-bg px-3 py-1 text-xs font-semibold text-text">
              Last {latestSemesterSgpa.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Right Column: SGPA Progression Chart Card */}
        <div className="flex flex-col justify-between rounded-xl border-2 border-border bg-card p-6 shadow-xs lg:col-span-8">
          <div className="mb-4 flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
            <h2 className="text-base font-bold text-heading">SGPA Progression</h2>
            <span className="text-xs text-text">
              Hover a point to inspect semester details
            </span>
          </div>

          <SgpaProgressionChart
            semesters={semesters}
            selectedKey={selectedSemesterKey}
            onSelectSemester={(key) => setSelectedSemesterKey(key)}
          />
        </div>
      </div>

      {/* Semesters Selector Section */}
      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-heading">Semesters</h2>
            <p className="text-xs text-text">
              Select a semester to view or edit subjects
            </p>
          </div>

          <button
            type="button"
            onClick={openAddSemesterModal}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-main px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-main-hover cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Semester</span>
          </button>
        </div>

        {semesters.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-border bg-card p-12 text-center">
            <Calendar className="mx-auto mb-3 h-10 w-10 text-text/50" />
            <h3 className="text-base font-bold text-heading">No semesters added yet</h3>
            <p className="mx-auto mt-1 max-w-md text-xs text-text">
              Click + Add Semester to get started and begin tracking your grades and CGPA.
            </p>
            <button
              type="button"
              onClick={openAddSemesterModal}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-main px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Semester
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {semesters.map((sem, idx) => {
              const key = getSemesterKey(sem, idx);
              const isSelected = key === selectedSemesterKey;
              const semCredits = sem.totalCredits ?? sem.semesterCredits ?? 0;
              const semSubCount = sem.courses?.length ?? 0;
              const semNumLabel = sem.semesterNumber || idx + 1;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedSemesterKey(key)}
                  className={cn(
                    'flex flex-col rounded-xl bg-card p-4 text-left transition-all cursor-pointer',
                    isSelected
                      ? 'border-2 border-main ring-4 ring-main/10 shadow-sm'
                      : 'border border-border hover:border-main/50 hover:shadow-xs'
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                        isSelected ? 'bg-main text-white' : 'bg-bg text-text'
                      )}
                    >
                      Sem {semNumLabel}
                    </span>
                    <span className="text-base font-bold text-heading">
                      {(Number(sem.sgpa) || 0).toFixed(2)}
                    </span>
                  </div>

                  <p className="mt-3 truncate text-sm font-bold text-heading">
                    {sem.semesterName || `Semester ${semNumLabel}`}
                  </p>
                  <p className="mt-1 text-xs text-text">
                    {semCredits} credit {semCredits === 1 ? 'hour' : 'hours'} &bull;{' '}
                    {semSubCount} {semSubCount === 1 ? 'subject' : 'subjects'}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Semester Detail Panel */}
      {selectedSemester && (
        <div className="rounded-xl border-2 border-border bg-card shadow-xs">
          {/* Panel Top Bar */}
          <div className="flex flex-col justify-between gap-4 border-b border-border p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-main/10 px-2.5 py-0.5 text-xs font-bold text-main">
                  Sem {selectedSemester.semesterNumber || selectedSemesterIndex + 1}
                </span>
                <h3 className="text-lg font-bold text-heading">
                  {selectedSemester.semesterName}
                </h3>
              </div>
              <p className="text-xs text-text">
                SGPA:{' '}
                <span className="font-semibold text-heading">
                  {liveSelectedStats.sgpa.toFixed(2)}
                </span>{' '}
                &bull; {liveSelectedStats.totalCredits} credit{' '}
                {liveSelectedStats.totalCredits === 1 ? 'hour' : 'hours'} &bull;{' '}
                {displayedSubjects.length}{' '}
                {displayedSubjects.length === 1 ? 'subject' : 'subjects'}
              </p>
            </div>

            {/* Right Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openEditSemesterModal(selectedSemester, selectedSemesterIndex)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 text-text" />
                <span>Edit Semester</span>
              </button>

              {!isEditingSubjects && displayedSubjects.length > 0 && (
                <button
                  type="button"
                  onClick={enterInlineEditMode}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5 text-text" />
                  <span>Edit Results</span>
                </button>
              )}

              {selectedSemester.isCustom && (
                <button
                  type="button"
                  onClick={openImportSchemeModal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-main/30 bg-main/8 px-3 text-xs font-semibold text-main transition-colors hover:bg-main/15 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Import Scheme</span>
                </button>
              )}

              <button
                type="button"
                onClick={openAddSubjectModal}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-3.5 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Subject</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setConfirmDelete({ type: 'semester', semester: selectedSemester })
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger transition-colors hover:bg-danger/10 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Semester</span>
              </button>
            </div>
          </div>

          {/* Inline Bulk Edit Control Bar */}
          {isEditingSubjects && (
            <div className="flex flex-col justify-between gap-3 border-b border-border bg-main/5 px-6 py-3 sm:flex-row sm:items-center">
              <div className="text-xs">
                <span className="font-semibold text-heading">
                  Bulk Marks &amp; Grade Entry ({draftSubjects.length} subjects)
                </span>
                <span className="ml-2 text-text">
                  Live SGPA: <strong className="text-main">{liveSelectedStats.sgpa.toFixed(2)}</strong>
                </span>
                {inlineError && <p className="err-msg mt-1">{inlineError}</p>}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => {
                    setIsEditingSubjects(false);
                    setInlineError(null);
                  }}
                  className="inline-flex h-8 items-center rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={handleSaveInlineSubjects}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-main px-3.5 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{isMutating ? 'Saving...' : 'Save Results'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Subjects Table */}
          {displayedSubjects.length === 0 ? (
            <div className="p-10 text-center">
              <BookOpen className="mx-auto mb-2.5 h-8 w-8 text-text/40" />
              <p className="text-sm font-semibold text-heading">No Subjects Recorded Yet</p>
              <p className="mt-1 text-xs text-text">
                Auto-load all courses from your Scheme of Studies or add subjects one by one.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                {selectedSemester.isCustom && (
                  <button
                    type="button"
                    onClick={openImportSchemeModal}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-main/30 bg-main/10 px-4 py-2 text-xs font-semibold text-main transition-colors hover:bg-main/15 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Import from Scheme of Studies
                  </button>
                )}
                <button
                  type="button"
                  onClick={openAddSubjectModal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-main px-3.5 py-2 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add First Subject
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-bg text-[11px] font-bold uppercase tracking-wider text-text">
                  <tr>
                    <th className="px-4 py-3.5">Course Code</th>
                    <th className="px-4 py-3.5">Course Title</th>
                    <th className="px-4 py-3.5 text-center">Cr Hrs</th>
                    <th className="px-4 py-3.5 text-center">Marks</th>
                    <th className="px-4 py-3.5 text-center">Grade</th>
                    <th className="px-4 py-3.5 text-center">Grade Points</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-border">
                  {displayedSubjects.map((sub, idx) => (
                    <tr
                      key={sub.id}
                      className="transition-colors hover:bg-bg/40"
                    >
                      {/* Course Code */}
                      <td className="px-4 py-3.5">
                        {isEditingSubjects ? (
                          <input
                            type="text"
                            value={sub.courseCode}
                            onChange={(e) =>
                              updateDraftSubject(idx, { courseCode: e.target.value.toUpperCase() })
                            }
                            className="h-9 w-24 rounded-lg border border-border px-2 font-mono text-xs font-semibold text-heading"
                          />
                        ) : (
                          <span className="font-mono text-xs font-semibold text-text">
                            {sub.courseCode}
                          </span>
                        )}
                      </td>

                      {/* Course Title */}
                      <td className="px-4 py-3.5">
                        {isEditingSubjects ? (
                          <input
                            type="text"
                            value={sub.courseTitle}
                            onChange={(e) =>
                              updateDraftSubject(idx, { courseTitle: e.target.value })
                            }
                            className="h-9 w-full min-w-44 rounded-lg border border-border px-2.5 text-xs font-medium text-heading"
                          />
                        ) : (
                          <span className="font-medium text-heading">{sub.courseTitle}</span>
                        )}
                      </td>

                      {/* Credit Hours */}
                      <td className="px-4 py-3.5 text-center">
                        {isEditingSubjects ? (
                          <select
                            value={sub.creditHours}
                            onChange={(e) =>
                              updateDraftSubject(idx, {
                                creditHours: Number(e.target.value) ?? 3,
                              })
                            }
                            className="h-9 rounded-lg border border-border px-2 text-xs font-semibold text-heading"
                          >
                            {[0, 1, 2, 3, 4, 5, 6].map((cr) => (
                              <option key={cr} value={cr}>
                                {cr}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-heading">{sub.creditHours}</span>
                        )}
                      </td>

                      {/* Marks */}
                      <td className="px-4 py-3.5 text-center">
                        {isEditingSubjects ? (
                          <input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="—"
                            value={sub.marks ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw === '') {
                                updateDraftSubject(idx, { marks: undefined });
                                return;
                              }
                              const num = Math.max(0, Math.min(100, Number(raw) || 0));
                              const suggested = marksToGradeAndGpa(num);
                              updateDraftSubject(idx, {
                                marks: num,
                                gradeLetter: suggested.letter,
                                gradePoints: suggested.gpa,
                                isExcludedFromGpa: false,
                              });
                            }}
                            className="h-9 w-20 rounded-lg border border-border px-2 text-center text-xs text-heading"
                          />
                        ) : (
                          <span className="text-text">
                            {sub.marks !== undefined ? `${sub.marks}%` : '—'}
                          </span>
                        )}
                      </td>

                      {/* Grade */}
                      <td className="px-4 py-3.5 text-center">
                        {isEditingSubjects ? (
                          <select
                            value={sub.gradeLetter}
                            onChange={(e) => {
                              const letter = e.target.value;
                              if (letter === 'PENDING') {
                                updateDraftSubject(idx, {
                                  gradeLetter: 'PENDING',
                                  gradePoints: 0,
                                  marks: undefined,
                                  isExcludedFromGpa: true,
                                });
                                return;
                              }
                              const found = GRADE_SCALE.find((g) => g.letter === letter);
                              updateDraftSubject(idx, {
                                gradeLetter: letter,
                                isExcludedFromGpa: false,
                                ...(found ? { gradePoints: found.gpa } : {}),
                              });
                            }}
                            className="h-9 rounded-lg border border-border px-2 text-xs font-semibold text-heading"
                          >
                            <option value="PENDING">Pending</option>
                            {GRADE_SCALE.map((g) => (
                              <option key={g.letter} value={g.letter}>
                                {g.letter}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={cn(
                              'inline-flex min-w-9 items-center justify-center rounded-full px-2.5 py-0.5 text-xs font-bold',
                              getGradePillClass(sub.gradeLetter)
                            )}
                          >
                            {sub.gradeLetter === 'PENDING' ? 'Pending' : sub.gradeLetter}
                          </span>
                        )}
                      </td>

                      {/* Grade Points (Editable Decimal) */}
                      <td className="px-4 py-3.5 text-center">
                        {isEditingSubjects ? (
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            max={4}
                            value={sub.gradePoints}
                            onChange={(e) => {
                              const raw = parseFloat(e.target.value);
                              const clamped = isNaN(raw)
                                ? 0
                                : Math.max(0, Math.min(4.0, raw));
                              updateDraftSubject(idx, {
                                gradePoints: clamped,
                                gradeLetter: gpaToNearestLetter(clamped),
                                isExcludedFromGpa: false,
                              });
                            }}
                            className="h-9 w-20 rounded-lg border border-border px-2 text-center font-mono text-xs font-semibold text-heading"
                          />
                        ) : (
                          <span className="font-mono font-semibold text-heading">
                            {sub.gradeLetter === 'PENDING' ? '—' : sub.gradePoints.toFixed(2)}
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditSubjectModal(sub, idx)}
                            aria-label={`Edit ${sub.courseTitle}`}
                            title="Edit Subject"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-text transition-colors hover:bg-bg hover:text-heading cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                type: 'subject',
                                subjectIndex: idx,
                                title: sub.courseTitle,
                              })
                            }
                            aria-label={`Delete ${sub.courseTitle}`}
                            title="Delete Subject"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-text transition-colors hover:bg-danger/10 hover:text-danger cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* --- Modal: Add / Edit Semester --- */}
      {semesterModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-bold text-heading">
                {semesterModal.mode === 'add' ? 'Add New Semester' : 'Edit Semester'}
              </h3>
              <button
                type="button"
                onClick={() => setSemesterModal(null)}
                className="rounded-lg p-1 text-text hover:bg-bg hover:text-heading cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSemesterSubmit} className="mt-4 space-y-4">
              {semesterModal.mode === 'add' && academicPrograms.length > 0 && (
                <div className="space-y-3 rounded-xl border border-border bg-bg/60 p-3.5">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-heading">
                      Degree / Academic Program (Optional Auto-Import)
                    </label>
                    <select
                      value={semForm.programId}
                      onChange={(e) =>
                        setSemForm((prev) => ({ ...prev, programId: e.target.value }))
                      }
                      className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-heading"
                    >
                      <option value="">None — Add subjects manually</option>
                      {academicPrograms.map((prog) => (
                        <option key={prog.id} value={prog.id}>
                          {prog.name} ({prog.totalSemesters} Semesters)
                        </option>
                      ))}
                    </select>
                  </div>

                  {semForm.programId && (
                    <div className="rounded-lg border border-main/20 bg-main/8 px-3 py-2 text-xs text-main">
                      {isLoadingSchemePreview ? (
                        <span>Checking Scheme of Studies subjects...</span>
                      ) : matchedSchemePreview && matchedSchemePreview.totalSubjects > 0 ? (
                        <span className="font-medium">
                          {matchedSchemePreview.totalSubjects} subjects (
                          {matchedSchemePreview.totalCreditHours} credit hours) found in Scheme of
                          Studies — will be loaded automatically.
                        </span>
                      ) : (
                        <span>
                          No subjects found for Semester {semForm.semesterNumber} in this program —
                          semester will be created empty.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-heading">
                  Semester Name / Term *
                </label>
                <input
                  type="text"
                  autoFocus
                  value={semForm.semesterName}
                  onChange={(e) =>
                    setSemForm((prev) => ({ ...prev, semesterName: e.target.value }))
                  }
                  placeholder="e.g. Semester 2 — Spring 2024"
                  className="h-10 w-full rounded-lg border border-border px-3 text-sm text-heading"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-heading">
                    Semester Number *
                  </label>
                  <select
                    value={semForm.semesterNumber}
                    onChange={(e) => {
                      const nextSemNum = Number(e.target.value) || 1;
                      setSemForm((prev) => ({
                        ...prev,
                        semesterNumber: nextSemNum,
                        semesterName:
                          semesterModal.mode === 'add' && /^Semester \d+$/i.test(prev.semesterName.trim())
                            ? `Semester ${nextSemNum}`
                            : prev.semesterName,
                      }));
                    }}
                    className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-medium text-heading"
                  >
                    {Array.from(
                      {
                        length: Math.max(
                          semForm.semesterNumber,
                          academicPrograms.find((p) => p.id === semForm.programId)?.totalSemesters || 12
                        ),
                      },
                      (_, i) => i + 1
                    ).map((num) => (
                      <option key={num} value={num}>
                        Semester {num}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-heading">
                    Academic Year
                  </label>
                  <input
                    type="text"
                    value={semForm.academicYear}
                    onChange={(e) =>
                      setSemForm((prev) => ({ ...prev, academicYear: e.target.value }))
                    }
                    placeholder="e.g. 2024-2025"
                    className="h-10 w-full rounded-lg border border-border px-3 text-sm text-heading"
                  />
                </div>
              </div>

              {semFormError && <p className="err-msg">{semFormError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSemesterModal(null)}
                  className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
                >
                  {isMutating
                    ? 'Saving...'
                    : semesterModal.mode === 'add'
                      ? 'Create Semester'
                      : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- Modal: Add / Edit Subject --- */}
      {subjectModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-bold text-heading">
                {subjectModal.mode === 'add' ? 'Add Subject' : 'Edit Subject'}
              </h3>
              <button
                type="button"
                onClick={() => setSubjectModal(null)}
                className="rounded-lg p-1 text-text hover:bg-bg hover:text-heading cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubjectSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-heading">
                  Subject Name *
                </label>
                <input
                  type="text"
                  autoFocus
                  value={subForm.courseTitle}
                  onChange={(e) =>
                    setSubForm((prev) => ({ ...prev, courseTitle: e.target.value }))
                  }
                  placeholder="e.g. Data Structures & Algorithms"
                  className="h-10 w-full rounded-lg border border-border px-3 text-sm text-heading"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-heading">
                    Credit Hours *
                  </label>
                  <select
                    value={subForm.creditHours}
                    onChange={(e) =>
                      setSubForm((prev) => ({
                        ...prev,
                        creditHours: Number(e.target.value) || 3,
                      }))
                    }
                    className="h-10 w-full rounded-lg border border-border px-3 text-sm text-heading"
                  >
                    {[1, 2, 3, 4, 5, 6].map((cr) => (
                      <option key={cr} value={cr}>
                        {cr} {cr === 1 ? 'Credit Hour' : 'Credit Hours'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-heading">
                    Marks (0–100, optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="e.g. 85"
                    value={subForm.marks}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') {
                        setSubForm((prev) => ({ ...prev, marks: '' }));
                        return;
                      }
                      const num = Math.max(0, Math.min(100, Number(raw) || 0));
                      const suggested = marksToGradeAndGpa(num);
                      setSubForm((prev) => ({
                        ...prev,
                        marks: raw,
                        gradeLetter: suggested.letter,
                        gradePoints: suggested.gpa.toFixed(2),
                      }));
                    }}
                    className="h-10 w-full rounded-lg border border-border px-3 text-sm text-heading"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-heading">
                    Letter Grade *
                  </label>
                  <select
                    value={subForm.gradeLetter}
                    onChange={(e) => {
                      const letter = e.target.value;
                      const found = GRADE_SCALE.find((g) => g.letter === letter);
                      setSubForm((prev) => ({
                        ...prev,
                        gradeLetter: letter,
                        gradePoints: found ? found.gpa.toFixed(2) : prev.gradePoints,
                      }));
                    }}
                    className="h-10 w-full rounded-lg border border-border px-3 text-sm font-semibold text-heading"
                  >
                    {GRADE_SCALE.map((g) => (
                      <option key={g.letter} value={g.letter}>
                        {g.letter} ({g.gpa.toFixed(2)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-heading">
                    Grade Points (0.00–4.00) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={4}
                    value={subForm.gradePoints}
                    onChange={(e) => {
                      const rawStr = e.target.value;
                      const num = parseFloat(rawStr);
                      setSubForm((prev) => ({
                        ...prev,
                        gradePoints: rawStr,
                        gradeLetter: !isNaN(num)
                          ? gpaToNearestLetter(Math.max(0, Math.min(4.0, num)))
                          : prev.gradeLetter,
                      }));
                    }}
                    className="h-10 w-full rounded-lg border border-border px-3 font-mono text-sm font-bold text-heading"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-bg px-3 py-2 text-xs">
                <span className="text-text">Quality Points Preview</span>
                <span className="font-mono font-bold text-heading">
                  {(
                    (Number(subForm.creditHours) || 0) *
                    (Math.max(0, Math.min(4, Number(subForm.gradePoints) || 0)))
                  ).toFixed(2)}{' '}
                  QP
                </span>
              </div>

              {subFormError && <p className="err-msg">{subFormError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSubjectModal(null)}
                  className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
                >
                  {isMutating
                    ? 'Saving...'
                    : subjectModal.mode === 'add'
                      ? 'Add Subject'
                      : 'Save Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- Modal: Import Subjects from Scheme of Studies --- */}
      {importModalOpen && selectedSemester && (
        <FormModal
          isOpen={importModalOpen}
          onClose={() => !isMutating && setImportModalOpen(false)}
          title="Import from Scheme of Studies"
          subtitle={selectedSemester.semesterName || `Semester ${selectedSemesterIndex + 1}`}
          icon={
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-main/15 text-main">
              <GraduationCap className="h-4 w-4" />
            </span>
          }
          maxWidthClass="max-w-md"
        >
          <form onSubmit={handleImportSchemeSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-heading">
                Degree / Academic Program *
              </label>
              <select
                value={importForm.programId}
                onChange={(e) =>
                  setImportForm((prev) => ({ ...prev, programId: e.target.value }))
                }
                className="h-10 w-full rounded-lg border border-border bg-card px-3 text-xs font-medium text-heading"
              >
                <option value="">Select Academic Program</option>
                {academicPrograms.map((prog) => (
                  <option key={prog.id} value={prog.id}>
                    {prog.name} ({prog.totalSemesters} Semesters)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-heading">
                Scheme Semester *
              </label>
              <select
                value={importForm.semesterNumber}
                onChange={(e) =>
                  setImportForm((prev) => ({
                    ...prev,
                    semesterNumber: Number(e.target.value) || 1,
                  }))
                }
                className="h-10 w-full rounded-lg border border-border bg-card px-3 text-xs font-medium text-heading"
              >
                {Array.from(
                  {
                    length: Math.max(
                      importForm.semesterNumber,
                      academicPrograms.find((p) => p.id === importForm.programId)?.totalSemesters || 8
                    ),
                  },
                  (_, i) => i + 1
                ).map((num) => (
                  <option key={num} value={num}>
                    Semester {num}
                  </option>
                ))}
              </select>
            </div>

            {importForm.programId && (
              <div className="rounded-xl border border-main/20 bg-main/8 px-3.5 py-2.5 text-xs text-main">
                {isLoadingSchemePreview ? (
                  <span>Loading Scheme of Studies subjects...</span>
                ) : matchedSchemePreview && matchedSchemePreview.totalSubjects > 0 ? (
                  <span className="font-medium">
                    {matchedSchemePreview.totalSubjects} subjects (
                    {matchedSchemePreview.totalCreditHours} credit hours) found in Scheme of
                    Studies — will be loaded automatically.
                  </span>
                ) : (
                  <span>No subjects found for Semester {importForm.semesterNumber} in this program.</span>
                )}
              </div>
            )}

            {importError && <p className="err-msg">{importError}</p>}

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                disabled={isMutating}
                onClick={() => setImportModalOpen(false)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  isMutating ||
                  !importForm.programId ||
                  !matchedSchemePreview ||
                  matchedSchemePreview.totalSubjects === 0
                }
                className="h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
              >
                {importSchemeMutation.isPending ? 'Importing...' : 'Load Subjects'}
              </button>
            </div>
          </form>
        </FormModal>
      )}

      {/* --- Modal: Delete Confirmation --- */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-xl">
            <h3 className="text-base font-bold text-heading">
              {confirmDelete.type === 'semester' ? 'Delete Semester?' : 'Delete Subject?'}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-text">
              {confirmDelete.type === 'semester'
                ? `Are you sure you want to delete "${confirmDelete.semester.semesterName}" and all its subjects? Your overall CGPA will recalculate automatically.`
                : `Are you sure you want to remove "${confirmDelete.title}" from this semester? SGPA and CGPA will recalculate immediately.`}
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isMutating}
                onClick={() => setConfirmDelete(null)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={handleConfirmDelete}
                className="h-9 rounded-lg bg-danger px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
              >
                {isMutating ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- Toast Notification --- */}
      {toast && (
        <div
          role="status"
          className={cn(
            'fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg',
            toast.type === 'success'
              ? 'border-success/30 bg-card text-success'
              : 'border-danger/30 bg-card text-danger'
          )}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span className="text-heading">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-1 text-text hover:text-heading cursor-pointer"
          >
            <Check className="h-3.5 w-3.5 hidden" />
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
