import React, { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { FormModal } from './FormModal.js';
import { Button } from '../ui/button.js';
import {
  AcademicProgramLevel,
  AcademicProgramStatus,
  CreateAcademicProgramPayload,
  IAcademicProgram,
} from '../../types/academicProgram.js';

export const CANONICAL_FACULTIES = [
  'Faculty of Computing',
  'Faculty of Engineering & Applied Sciences',
  'Faculty of Management Sciences',
  'Faculty of Rehabilitation & Allied Health Sciences',
  'Faculty of Social Sciences & Humanities',
  'Postgraduate',
] as const;

export interface AcademicProgramFormModalProps {
  isOpen: boolean;
  initialProgram?: IAcademicProgram | null;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateAcademicProgramPayload) => void;
}

export const AcademicProgramFormModal: React.FC<AcademicProgramFormModalProps> = ({
  isOpen,
  initialProgram,
  isSubmitting = false,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [level, setLevel] = useState<AcademicProgramLevel>('UNDERGRADUATE');
  const [faculty, setFaculty] = useState<string>('Faculty of Computing');
  const [totalSemesters, setTotalSemesters] = useState<number>(8);
  const [status, setStatus] = useState<AcademicProgramStatus>('ACTIVE');

  useEffect(() => {
    if (!isOpen) return;
    if (initialProgram) {
      setName(initialProgram.name);
      setCode(initialProgram.code || '');
      setLevel(initialProgram.level);
      setFaculty(initialProgram.faculty);
      setTotalSemesters(initialProgram.totalSemesters);
      setStatus(initialProgram.status);
    } else {
      setName('');
      setCode('');
      setLevel('UNDERGRADUATE');
      setFaculty('Faculty of Computing');
      setTotalSemesters(8);
      setStatus('ACTIVE');
    }
  }, [isOpen, initialProgram]);

  const handleLevelChange = (nextLevel: AcademicProgramLevel) => {
    setLevel(nextLevel);
    if (!initialProgram) {
      if (nextLevel === 'POSTGRADUATE') {
        if (faculty === 'Faculty of Computing') setFaculty('Postgraduate');
        if (totalSemesters === 8) setTotalSemesters(4);
      } else {
        if (faculty === 'Postgraduate') setFaculty('Faculty of Computing');
        if (totalSemesters === 4) setTotalSemesters(8);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name: name.trim(),
      code: code.trim() ? code.trim().toUpperCase() : undefined,
      level,
      faculty: faculty.trim(),
      totalSemesters: Number(totalSemesters),
      status,
    });
  };

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title={initialProgram ? 'Edit Academic Program' : 'Add Academic Program'}
      subtitle={
        initialProgram
          ? 'Update degree metadata, faculty grouping, or semester count.'
          : 'Register a new undergraduate, postgraduate, or upcoming program.'
      }
      icon={
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:border dark:border-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400">
          <GraduationCap className="h-5 w-5" />
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-heading">
              Program Name *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. BS Computer Science"
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-heading placeholder:text-text focus:border-main focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">
              Code (Optional)
            </label>
            <input
              type="text"
              maxLength={30}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. BS-CS"
              className="h-10 w-full rounded-lg border border-border bg-card px-3 font-mono text-sm uppercase text-heading placeholder:text-text focus:border-main focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">
              Level *
            </label>
            <select
              value={level}
              onChange={(e) => handleLevelChange(e.target.value as AcademicProgramLevel)}
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-heading focus:border-main focus:outline-none"
            >
              <option value="UNDERGRADUATE">Undergraduate</option>
              <option value="POSTGRADUATE">Postgraduate</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">
              Status *
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as AcademicProgramStatus)}
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-heading focus:border-main focus:outline-none"
            >
              <option value="ACTIVE">Active (Offered)</option>
              <option value="UPCOMING">Upcoming</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-heading">
              Faculty *
            </label>
            <input
              type="text"
              required
              list="academic-faculty-options"
              value={faculty}
              onChange={(e) => setFaculty(e.target.value)}
              placeholder="Select or type faculty name..."
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-heading placeholder:text-text focus:border-main focus:outline-none"
            />
            <datalist id="academic-faculty-options">
              {CANONICAL_FACULTIES.map((fac) => (
                <option key={fac} value={fac} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">
              Total Semesters *
            </label>
            <input
              type="number"
              required
              min={1}
              max={16}
              value={totalSemesters}
              onChange={(e) => setTotalSemesters(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-heading focus:border-main focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || name.trim().length < 2 || faculty.trim().length < 2}
          >
            {isSubmitting
              ? 'Saving...'
              : initialProgram
              ? 'Save Changes'
              : 'Create Program'}
          </Button>
        </div>
      </form>
    </FormModal>
  );
};
