import { database } from '../config/database.js';
import { University } from '../models/University.js';
import { MilestoneTemplate, FypMilestonePhase } from '../models/MilestoneTemplate.js';
import { ProjectWorkspace } from '../models/ProjectWorkspace.js';
import { WorkspaceService } from '../modules/workspaces/workspace.service.js';
import { logger } from '../utils/logger.js';

export const seedRiphahMilestones = async () => {
  await database.connect();

  const universities = await University.find({});
  const now = new Date();
  const addDays = (days: number) => {
    const d = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    d.setHours(23, 59, 59, 999);
    return d;
  };

  const fyp1Stages = [
    {
      order: 1,
      title: 'Proposal Acceptance & Team Confirmation',
      description: 'Finalize FYP group formation, supervisor allocation, and approved topic scope.',
      submitTo: 'Project Coordinator',
      templateRef: '',
      dueDate: addDays(-7),
    },
    {
      order: 2,
      title: 'Chapters 1–4 Documentation',
      description: 'Complete Chapters 1–4: Introduction, Literature Review, Methodology, and SRS / System Design.',
      submitTo: 'Supervisor',
      templateRef: '',
      dueDate: addDays(21),
    },
    {
      order: 3,
      title: 'Mid-Term Evaluation',
      description: 'Present functional prototype and interim progress report to the evaluation panel.',
      submitTo: 'Evaluation Panel',
      templateRef: '',
      dueDate: addDays(50),
    },
    {
      order: 4,
      title: 'Final FYP-I Defense & Documentation',
      description: 'Defend FYP-I progress, present architectural deliverables, and submit approved FYP-I report.',
      submitTo: 'Exam Committee / Supervisors',
      templateRef: '',
      dueDate: addDays(85),
    },
  ];

  let updatedCount = 0;
  let createdCount = 0;

  for (const uni of universities) {
    // Ensure workspaces without currentPhase default to FYP_1
    await ProjectWorkspace.updateMany(
      { universityId: uni._id, currentPhase: { $exists: false } },
      { $set: { currentPhase: 'FYP_1' } }
    );

    // Ensure legacy templates have phase set
    await MilestoneTemplate.updateMany(
      { universityId: uni._id, phase: { $exists: false } },
      { $set: { phase: 'FYP_1' } }
    );

    // Upgrade existing un-phased FYP I templates in-place where applicable (preserving completedMilestones ObjectIds)
    const existingFyp1 = await MilestoneTemplate.find({
      universityId: uni._id,
      phase: 'FYP_1',
    }).sort({ order: 1, dueDate: 1 });

    if (existingFyp1.length > 0) {
      // Rename legacy generic placeholder titles cleanly if present
      const legacyTitleMap: Record<string, typeof fyp1Stages[number]> = {
        'Project Registration & Team Confirmation': fyp1Stages[0],
        'Proposal Acceptance & Team Confirmation': fyp1Stages[0],
        'SRS & Architecture Documentation': fyp1Stages[1],
        'Chapters 1–4 Documentation': fyp1Stages[1],
        'UI/UX Prototype & Core Module Setup': fyp1Stages[2],
        'Mid-Term Evaluation': fyp1Stages[2],
        'Full Development & System Testing': fyp1Stages[3],
        'Final Thesis & FYP Defense': fyp1Stages[3],
        'Final FYP-I Defense & Documentation': fyp1Stages[3],
      };

      const usedIds = new Set<string>();
      const allWorkspaces = await ProjectWorkspace.find({ universityId: uni._id })
        .select('completedMilestones')
        .lean();
      for (const ws of allWorkspaces) {
        for (const entry of ws.completedMilestones || []) {
          if (entry.milestoneId) usedIds.add(entry.milestoneId.toString());
        }
      }

      // Update first 4 existing templates to match official 4 FYP I stages cleanly if legacy 6-template layout
      const isLegacySix =
        existingFyp1.length === 6 &&
        existingFyp1.some((t) => t.title === 'UI/UX Prototype & Core Module Setup') &&
        existingFyp1.some((t) => t.title === 'Full Development & System Testing');

      if (isLegacySix) {
        for (let i = 0; i < 4; i++) {
          const tpl = existingFyp1[i];
          const spec = fyp1Stages[i];
          tpl.title = spec.title;
          tpl.description = spec.description;
          tpl.submitTo = spec.submitTo;
          tpl.templateRef = spec.templateRef;
          tpl.order = spec.order;
          tpl.phase = 'FYP_1' as FypMilestonePhase;
          await tpl.save();
          updatedCount += 1;
        }
        // Remove surplus 5th & 6th legacy generic milestones only if not referenced in completedMilestones
        for (let i = 4; i < existingFyp1.length; i++) {
          const tpl = existingFyp1[i];
          if (!usedIds.has(tpl._id.toString())) {
            await MilestoneTemplate.deleteOne({ _id: tpl._id });
          }
        }
      } else {
        for (const tpl of existingFyp1) {
          const match = legacyTitleMap[tpl.title];
          if (match && !tpl.submitTo) {
            tpl.submitTo = match.submitTo;
            await tpl.save();
            updatedCount += 1;
          }
        }
      }
    }

    // Trigger WorkspaceService.getMilestoneTemplates to automatically ensure FYP_1 + official 9 FYP_2 milestones
    const beforeTotal = await MilestoneTemplate.countDocuments({ universityId: uni._id });
    await WorkspaceService.getMilestoneTemplates(uni._id.toString(), 'ADMIN');
    const afterTotal = await MilestoneTemplate.countDocuments({ universityId: uni._id });
    createdCount += Math.max(0, afterTotal - beforeTotal);
  }

  const summary = {
    universitiesProcessed: universities.length,
    updatedTemplates: updatedCount,
    createdTemplates: createdCount,
    totalFyp1: await MilestoneTemplate.countDocuments({ phase: 'FYP_1' }),
    totalFyp2: await MilestoneTemplate.countDocuments({ phase: 'FYP_2' }),
  };

  logger.info('[SeedRiphahMilestones] Completed 2-phase milestone migration', { ...summary });
  return summary;
};

const isDirectExecution =
  process.argv[1]?.replace(/\\/g, '/').endsWith('/seedRiphahMilestones.ts') ||
  process.argv[1]?.replace(/\\/g, '/').endsWith('/seedRiphahMilestones.js');

if (isDirectExecution) {
  seedRiphahMilestones()
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
