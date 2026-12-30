import bcrypt from 'bcryptjs';
import { database } from '../config/database.js';
import { University } from '../models/University.js';
import { User } from '../models/User.js';
import { AlumniProfile } from '../models/AlumniProfile.js';
import { AccountStatus, UserRole } from '../constants/roles.js';
import { logger } from '../utils/logger.js';

interface DemoAlumniSeed {
  email: string;
  firstName: string;
  lastName: string;
  identifier: string;
  departmentName: string;
  graduationYear: number;
  degreeCompleted: string;
  currentCompany: string;
  currentRole: string;
  city: string;
  bio: string;
  skills: string[];
  isAvailableForMentorship: boolean;
  linkedInUrl: string;
  githubUrl?: string;
  portfolioUrl?: string;
}

const DEMO_ALUMNI: DemoAlumniSeed[] = [
  {
    email: 'hamza.tariq@alumni.riphah.edu.pk',
    firstName: 'Hamza',
    lastName: 'Tariq',
    identifier: '24108',
    departmentName: 'Software Engineering',
    graduationYear: 2026,
    degreeCompleted: 'BS Software Engineering',
    currentCompany: 'Systems Limited',
    currentRole: 'Associate Software Engineer',
    city: 'Lahore, Pakistan',
    bio: 'Building enterprise cloud web applications and helping final-year students structure scalable MERN architectures.',
    skills: ['React', 'Node.js', 'TypeScript', 'PostgreSQL', 'Docker'],
    isAvailableForMentorship: true,
    linkedInUrl: 'https://linkedin.com/in/hamza-tariq-se',
    githubUrl: 'https://github.com/hamzatariq-dev',
    portfolioUrl: 'https://hamzatariq.dev',
  },
  {
    email: 'ayesha.siddiqui@alumni.riphah.edu.pk',
    firstName: 'Ayesha',
    lastName: 'Siddiqui',
    identifier: '24142',
    departmentName: 'Computer Science',
    graduationYear: 2026,
    degreeCompleted: 'BS Artificial Intelligence',
    currentCompany: '10Pearls',
    currentRole: 'Junior Machine Learning Engineer',
    city: 'Islamabad, Pakistan',
    bio: 'Focused on applied NLP, LLM evaluation pipelines, and healthcare computer vision models.',
    skills: ['Python', 'AI/ML', 'PyTorch', 'FastAPI'],
    isAvailableForMentorship: true,
    linkedInUrl: 'https://linkedin.com/in/ayesha-siddiqui-ai',
    githubUrl: 'https://github.com/ayeshasiddiqui-ml',
  },
  {
    email: 'usman.farooq@alumni.riphah.edu.pk',
    firstName: 'Usman',
    lastName: 'Farooq',
    identifier: '23119',
    departmentName: 'Computer Science',
    graduationYear: 2025,
    degreeCompleted: 'BS Computer Science',
    currentCompany: 'Arbisoft',
    currentRole: 'Mobile Application Developer',
    city: 'Lahore, Pakistan',
    bio: 'Cross-platform Flutter engineer shipping high-performance fintech and edtech mobile products.',
    skills: ['Flutter', 'Dart', 'Firebase', 'REST APIs'],
    isAvailableForMentorship: true,
    linkedInUrl: 'https://linkedin.com/in/usman-farooq-flutter',
    githubUrl: 'https://github.com/usmanfarooq-mobile',
    portfolioUrl: 'https://usmanfarooq.pk',
  },
  {
    email: 'fatima.noor@alumni.riphah.edu.pk',
    firstName: 'Fatima',
    lastName: 'Noor',
    identifier: '23165',
    departmentName: 'Cyber Security',
    graduationYear: 2025,
    degreeCompleted: 'BS Cyber Security',
    currentCompany: 'Netsol Technologies',
    currentRole: 'Information Security Analyst',
    city: 'Faisalabad, Pakistan',
    bio: 'Specializing in SOC threat detection, cloud security hardening, and OWASP application audits.',
    skills: ['Python', 'Cyber Security', 'SIEM', 'Network Defense'],
    isAvailableForMentorship: false,
    linkedInUrl: 'https://linkedin.com/in/fatima-noor-sec',
    githubUrl: 'https://github.com/fatimanoor-sec',
  },
  {
    email: 'bilal.mahmood@alumni.riphah.edu.pk',
    firstName: 'Bilal',
    lastName: 'Mahmood',
    identifier: '22104',
    departmentName: 'Software Engineering',
    graduationYear: 2024,
    degreeCompleted: 'BS Software Engineering',
    currentCompany: 'Tkxel',
    currentRole: 'Senior Full Stack Engineer',
    city: 'Lahore, Pakistan',
    bio: 'Leading TypeScript and Next.js teams, mentoring graduates on clean system design and code reviews.',
    skills: ['React', 'Node.js', 'Next.js', 'MongoDB', 'AWS'],
    isAvailableForMentorship: true,
    linkedInUrl: 'https://linkedin.com/in/bilal-mahmood-eng',
    githubUrl: 'https://github.com/bilalmahmood-dev',
    portfolioUrl: 'https://bilalmahmood.io',
  },
  {
    email: 'zainab.raza@alumni.riphah.edu.pk',
    firstName: 'Zainab',
    lastName: 'Raza',
    identifier: '22188',
    departmentName: 'Computer Science',
    graduationYear: 2024,
    degreeCompleted: 'BS Computer Science',
    currentCompany: 'Contour Software',
    currentRole: 'Data & Analytics Engineer',
    city: 'Karachi, Pakistan',
    bio: 'Designing data warehouses, automated ETL pipelines, and predictive BI dashboards.',
    skills: ['Python', 'AI/ML', 'SQL', 'Power BI'],
    isAvailableForMentorship: false,
    linkedInUrl: 'https://linkedin.com/in/zainab-raza-data',
    githubUrl: 'https://github.com/zainabraza-data',
  },
];

export async function seedAlumni(): Promise<void> {
  await database.connect();

  const university = await University.findOne({ isActive: true }).sort({ createdAt: 1 });
  if (!university) {
    throw new Error('No active university found in database. Run seed:admin first.');
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('Alumni@2026!', salt);

  let createdOrUpdated = 0;

  for (const item of DEMO_ALUMNI) {
    const user = await User.findOneAndUpdate(
      { universityId: university._id, email: item.email.toLowerCase() },
      {
        $set: {
          universityId: university._id,
          email: item.email.toLowerCase(),
          role: UserRole.STUDENT,
          firstName: item.firstName,
          lastName: item.lastName,
          identifier: item.identifier,
          departmentName: item.departmentName,
          programName: item.degreeCompleted,
          semesterLabel: 'Graduated',
          status: AccountStatus.GRADUATED,
          isEmailVerified: true,
          isApproved: true,
          isProfilePublic: true,
          bio: item.bio,
          skills: item.skills,
          socialLinks: {
            linkedin: item.linkedInUrl,
            ...(item.githubUrl ? { github: item.githubUrl } : {}),
            ...(item.portfolioUrl ? { portfolio: item.portfolioUrl } : {}),
          },
        },
        $setOnInsert: {
          passwordHash,
        },
      },
      { upsert: true, new: true }
    );

    await AlumniProfile.findOneAndUpdate(
      { studentId: user._id, universityId: university._id },
      {
        $set: {
          studentId: user._id,
          universityId: university._id,
          graduationYear: item.graduationYear,
          degreeCompleted: item.degreeCompleted,
          currentCompany: item.currentCompany,
          currentRole: item.currentRole,
          city: item.city,
          bio: item.bio,
          skills: item.skills,
          isAvailableForMentorship: item.isAvailableForMentorship,
          linkedInUrl: item.linkedInUrl,
          githubUrl: item.githubUrl,
          portfolioUrl: item.portfolioUrl,
          isPublic: true,
        },
      },
      { upsert: true, new: true }
    );

    createdOrUpdated++;
  }

  logger.info(
    `✅ Seeded ${createdOrUpdated} graduated Pakistani university alumni profiles for ${university.name}.`
  );
}

const invokedDirectly =
  process.argv[1] && process.argv[1].toLowerCase().includes('seedalumni');

if (invokedDirectly) {
  seedAlumni()
    .then(() => database.disconnect())
    .then(() => process.exit(0))
    .catch(async (err) => {
      console.error('❌ Alumni seed error:', err);
      await database.disconnect().catch(() => undefined);
      process.exit(1);
    });
}
