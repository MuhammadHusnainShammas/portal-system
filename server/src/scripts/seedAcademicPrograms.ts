import { Types } from 'mongoose';
import { database } from '../config/database.js';
import { University } from '../models/University.js';
import {
  AcademicProgram,
  AcademicProgramLevel,
  AcademicProgramStatus,
} from '../models/AcademicProgram.js';
import { SchemeCourse } from '../models/SchemeCourse.js';
import { logger } from '../utils/logger.js';

interface SeedProgramItem {
  name: string;
  code: string;
  level: AcademicProgramLevel;
  faculty: string;
  totalSemesters: number;
  status: AcademicProgramStatus;
  description?: string;
}

interface SeedCourseItem {
  semesterNumber: number;
  courseCode: string;
  courseTitle: string;
  creditHours: number;
  isCore?: boolean;
  isThesisAlt?: boolean;
}

const RIPHAH_PROGRAMS: SeedProgramItem[] = [
  // Faculty of Computing (Undergraduate)
  {
    name: 'BS Computer Science',
    code: 'BS-CS',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Computing',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Software Engineering',
    code: 'BS-SE',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Computing',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
    description: 'Scheme of Studies — Total: 131 Credit Hours across 8 Semesters.',
  },
  {
    name: 'BS Cyber Security',
    code: 'BS-CYS',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Computing',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
    description: 'Scheme of Studies — Total: 131 Credit Hours across 8 Semesters.',
  },
  {
    name: 'BS Information Technology',
    code: 'BS-IT',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Computing',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
    description: 'Scheme of Studies — Total: 133 Credit Hours across 8 Semesters.',
  },
  {
    name: 'Bachelor of Computer Arts',
    code: 'BCA',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Computing',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
    description: 'Scheme of Studies — Total: 132 Credit Hours across 8 Semesters.',
  },
  {
    name: 'BS Artificial Intelligence',
    code: 'BS-AI',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Computing',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Data Science',
    code: 'BS-DS',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Computing',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'ADP Computer Science',
    code: 'ADP-CS',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Computing',
    totalSemesters: 4,
    status: AcademicProgramStatus.ACTIVE,
  },

  // Faculty of Engineering & Applied Sciences (Undergraduate)
  {
    name: 'BS Electrical Engineering',
    code: 'BS-EE',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Engineering & Applied Sciences',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Mechanical Engineering',
    code: 'BS-ME',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Engineering & Applied Sciences',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Biomedical Engineering',
    code: 'BS-BME',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Engineering & Applied Sciences',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Physics',
    code: 'BS-PHY',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Engineering & Applied Sciences',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Mathematics',
    code: 'BS-MATH',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Engineering & Applied Sciences',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },

  // Faculty of Management Sciences (Undergraduate)
  {
    name: 'BBA (Hons)',
    code: 'BBA',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Management Sciences',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Accounting & Finance',
    code: 'BS-AF',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Management Sciences',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Business Analytics',
    code: 'BS-BA',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Management Sciences',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },

  // Faculty of Rehabilitation & Allied Health Sciences (Undergraduate)
  {
    name: 'Doctor of Physical Therapy (DPT)',
    code: 'DPT',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Rehabilitation & Allied Health Sciences',
    totalSemesters: 10,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Medical Laboratory Technology',
    code: 'BS-MLT',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Rehabilitation & Allied Health Sciences',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Human Nutrition & Dietetics',
    code: 'BS-HND',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Rehabilitation & Allied Health Sciences',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Speech & Language Pathology',
    code: 'BS-SLP',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Rehabilitation & Allied Health Sciences',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },

  // Faculty of Social Sciences & Humanities (Undergraduate)
  {
    name: 'BS English',
    code: 'BS-ENG',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Social Sciences & Humanities',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Psychology',
    code: 'BS-PSY',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Social Sciences & Humanities',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Media & Communication Studies',
    code: 'BS-MCS',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Social Sciences & Humanities',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'BS Islamic Studies',
    code: 'BS-IS',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Social Sciences & Humanities',
    totalSemesters: 8,
    status: AcademicProgramStatus.ACTIVE,
  },

  // Postgraduate Programs
  {
    name: 'MSCS',
    code: 'MSCS',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 4,
    status: AcademicProgramStatus.ACTIVE,
    description:
      'Semester 1 lists Core Courses (any four core courses offered). Semester 2 lists Elective Courses (★ = Thesis Alternative: students without the 6-credit Thesis take any two ★ courses).',
  },
  {
    name: 'MS Information Technology',
    code: 'MS-IT',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 4,
    status: AcademicProgramStatus.ACTIVE,
    description:
      'Eligibility: 60% marks or CGPA 2.0 (on a 4.0 scale) with 16 years of education in computer science or equivalent related discipline from a recognized university/institute, plus university admission test or GAT by NTS (deficiency coursework may be required if determined by the admissions committee).',
  },
  {
    name: 'MS Computer Science',
    code: 'MS-CS',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 4,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'MS Software Engineering',
    code: 'MS-SE',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 4,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'MS Data Science',
    code: 'MS-DS',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 4,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'MS Electrical Engineering',
    code: 'MS-EE',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 4,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'MBA (Executive / Regular)',
    code: 'MBA',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 4,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'MS Engineering Management',
    code: 'MS-EM',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 3,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'MPhil English',
    code: 'MPHIL-ENG',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 4,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'PhD Computer Science',
    code: 'PHD-CS',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 6,
    status: AcademicProgramStatus.ACTIVE,
  },
  {
    name: 'PhD Management Sciences',
    code: 'PHD-MS',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 6,
    status: AcademicProgramStatus.ACTIVE,
  },

  // Upcoming Programs
  {
    name: 'BS Robotics & Intelligent Systems',
    code: 'BS-RIS',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Computing',
    totalSemesters: 8,
    status: AcademicProgramStatus.UPCOMING,
  },
  {
    name: 'BS Cloud Computing',
    code: 'BS-CC',
    level: AcademicProgramLevel.UNDERGRADUATE,
    faculty: 'Faculty of Computing',
    totalSemesters: 8,
    status: AcademicProgramStatus.UPCOMING,
  },
  {
    name: 'MS Information Security',
    code: 'MS-IS',
    level: AcademicProgramLevel.POSTGRADUATE,
    faculty: 'Postgraduate',
    totalSemesters: 4,
    status: AcademicProgramStatus.UPCOMING,
  },
];

const BSCS_SCHEME_COURSES: SeedCourseItem[] = [
  // Semester 1
  { semesterNumber: 1, courseCode: 'CS1134', courseTitle: 'Programming Fundamentals', creditHours: 4 },
  { semesterNumber: 1, courseCode: 'CS1103', courseTitle: 'Applications of Information & Communication Technologies', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'MT1113', courseTitle: 'Calculus and Analytical Geometry', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'NS1113', courseTitle: 'Applied Physics', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'GE1113', courseTitle: 'Functional English', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'IS1011', courseTitle: 'Understanding of Quran - I', creditHours: 1 },

  // Semester 2
  { semesterNumber: 2, courseCode: 'CS1234', courseTitle: 'Object Oriented Programming', creditHours: 4 },
  { semesterNumber: 2, courseCode: 'CS1223', courseTitle: 'Discrete Structures', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'CS1244', courseTitle: 'Digital Logic Design', creditHours: 4 },
  { semesterNumber: 2, courseCode: 'GE1213', courseTitle: 'Expository Writing', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'GE1222', courseTitle: 'Islamic Studies', creditHours: 2 },
  { semesterNumber: 2, courseCode: 'IS1021', courseTitle: 'Understanding of Quran - II', creditHours: 1 },

  // Semester 3
  { semesterNumber: 3, courseCode: 'CS2134', courseTitle: 'Data Structures & Algorithms', creditHours: 4 },
  { semesterNumber: 3, courseCode: 'CS2144', courseTitle: 'Database Systems', creditHours: 4 },
  { semesterNumber: 3, courseCode: 'CS2153', courseTitle: 'Computer Organization & Assembly Language', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'MT2113', courseTitle: 'Linear Algebra', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'MT2123', courseTitle: 'Multivariable Calculus', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'IS2031', courseTitle: 'Understanding of Quran - III', creditHours: 1 },

  // Semester 4
  { semesterNumber: 4, courseCode: 'CS2234', courseTitle: 'Operating Systems', creditHours: 4 },
  { semesterNumber: 4, courseCode: 'CS2243', courseTitle: 'Software Engineering', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'CS2253', courseTitle: 'Computer Networks', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'CS2263', courseTitle: 'Theory of Automata', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'MT2213', courseTitle: 'Probability & Statistics', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'IS2041', courseTitle: 'Understanding of Quran - IV', creditHours: 1 },

  // Semester 5
  { semesterNumber: 5, courseCode: 'CS3113', courseTitle: 'Design & Analysis of Algorithms', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'CS3123', courseTitle: 'Artificial Intelligence', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'CS3133', courseTitle: 'Computer Architecture', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'CS3143', courseTitle: 'Web Engineering & Technologies', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'CS3153', courseTitle: 'Human Computer Interaction', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'GE3112', courseTitle: 'Ideology & Constitution of Pakistan', creditHours: 2 },

  // Semester 6
  { semesterNumber: 6, courseCode: 'CS3213', courseTitle: 'Compiler Construction', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CS3223', courseTitle: 'Information Security', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CS3233', courseTitle: 'Parallel & Distributed Computing', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CS3243', courseTitle: 'CS Elective - I (Machine Learning)', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CS3253', courseTitle: 'CS Elective - II (Mobile App Development)', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'GE3211', courseTitle: 'Civic & Community Engagement', creditHours: 1 },

  // Semester 7
  { semesterNumber: 7, courseCode: 'CS4913', courseTitle: 'Final Year Project - I', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'CS4113', courseTitle: 'CS Elective - III (Cloud & DevOps)', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'CS4123', courseTitle: 'CS Elective - IV (Data Mining)', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'GE4113', courseTitle: 'Technical & Business Writing', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'GE4123', courseTitle: 'Professional Practices & Ethics', creditHours: 3 },

  // Semester 8
  { semesterNumber: 8, courseCode: 'CS4923', courseTitle: 'Final Year Project - II', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'CS4213', courseTitle: 'CS Elective - V (Deep Learning)', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'CS4223', courseTitle: 'CS Elective - VI (Software Quality Assurance)', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'MG4213', courseTitle: 'Entrepreneurship', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'SS4213', courseTitle: 'Foreign Language / Social Science Elective', creditHours: 3 },
];

const BS_SE_SCHEME_COURSES: SeedCourseItem[] = [
  // Semester 1 (18)
  { semesterNumber: 1, courseCode: 'SS1423', courseTitle: 'Introduction to Information and Communication Technology', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'MT1323', courseTitle: 'Applied Physics', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'SS1433', courseTitle: 'English Composition and Comprehension', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'MT1313', courseTitle: 'Discrete Structure', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'CS1134', courseTitle: 'Programming Fundamentals', creditHours: 4 },
  { semesterNumber: 1, courseCode: 'UR-330', courseTitle: 'Life and Living-III (Introduction to Basic Teachings of Quran)', creditHours: 2 },
  // Semester 2 (18)
  { semesterNumber: 2, courseCode: 'MT1313', courseTitle: 'Calculus and Analytical Geometry', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'SE3503', courseTitle: 'Business Process Engineering (SE Supporting)', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'CS2104', courseTitle: 'Object Oriented Programming', creditHours: 4 },
  { semesterNumber: 2, courseCode: 'CS2114', courseTitle: 'Introduction to Software Engineering', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'SS1443', courseTitle: 'Communication and Presentation Skills', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'UR-324', courseTitle: 'Life and Living-IV (Introduction to Hadith and Sirah)', creditHours: 2 },
  // Semester 3 (18)
  { semesterNumber: 3, courseCode: 'CS2124', courseTitle: 'Data Structures and Algorithms', creditHours: 4 },
  { semesterNumber: 3, courseCode: 'SE3203', courseTitle: 'Software Requirements Engineering', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'CS2613', courseTitle: 'SE-Elective-I (Web Design and Development)', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'MT2303', courseTitle: 'Linear Algebra', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'CS2603', courseTitle: 'SE-Elective-II (Computer Organizations and Architecture)', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'UR-450', courseTitle: 'Life and Living-V (Professional Ethics)', creditHours: 2 },
  // Semester 4 (17)
  { semesterNumber: 4, courseCode: 'CS3104', courseTitle: 'Operating Systems', creditHours: 4 },
  { semesterNumber: 4, courseCode: 'CS3613', courseTitle: 'SE-Elective-III (Theory of Automata)', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'CS2144', courseTitle: 'Database Systems', creditHours: 4 },
  { semesterNumber: 4, courseCode: 'MT2313', courseTitle: 'Computing Supportive Studies (Probability & Statistics)', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'UR-110', courseTitle: 'Life and Living-I (Islamic Ethical Principles and Contemporary Issues)', creditHours: 3 },
  // Semester 5 (18)
  { semesterNumber: 5, courseCode: 'SE3233', courseTitle: 'Software Construction and Development', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'SE3243', courseTitle: 'Web Engineering (SE Domain Core)', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'SE3203', courseTitle: 'Software Requirement Engineering', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'CS3673', courseTitle: 'SE-Elective-IV (Analysis of Algorithms)', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'SE4733', courseTitle: 'Formal Methods in Software Engineering (SE Supporting)', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'UR-220', courseTitle: 'Life and Living-II (Pakistan Studies)', creditHours: 3 },
  // Semester 6 (18)
  { semesterNumber: 6, courseCode: 'SE3213', courseTitle: 'Software Design & Architecture', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'SE4223', courseTitle: 'Software Re-Engineering (Domain SE Core)', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CS3703', courseTitle: 'SE-Elective-V (Artificial Intelligence)', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CS3633', courseTitle: 'SE-Elective-VI (Web Programming)', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CS3123', courseTitle: 'Computer Communication & Networks', creditHours: 4 },
  { semesterNumber: 6, courseCode: 'UR-460', courseTitle: 'Life and Living-VI (Family Life in 21st Century: Challenges and Prospects)', creditHours: 2 },
  // Semester 7 (15)
  { semesterNumber: 7, courseCode: 'CS4103', courseTitle: 'Senior Design Project-I', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'SE4203', courseTitle: 'Software Quality Engineering', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'SS4403', courseTitle: 'English-III (Technical & Business Writing)', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'CS4123', courseTitle: 'Information Security (Computing Core)', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'SE3223', courseTitle: 'Human Computer Interaction', creditHours: 3 },
  // Semester 8 (9)
  { semesterNumber: 8, courseCode: 'CS4113', courseTitle: 'Senior Design Project-II', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'SE4213', courseTitle: 'Software Project Management', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'MT3543', courseTitle: 'Operations Research (SE Supporting-3)', creditHours: 3 },
];

const BS_CYS_SCHEME_COURSES: SeedCourseItem[] = [
  // Semester 1
  { semesterNumber: 1, courseCode: 'SS1423', courseTitle: 'Introduction to Information and Communication Technology', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'CS1134', courseTitle: 'Programming Fundamentals', creditHours: 4 },
  { semesterNumber: 1, courseCode: 'SS1433', courseTitle: 'English Composition and Comprehension', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'CS1123', courseTitle: 'Discrete Structure', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'MT1323', courseTitle: 'Applied Physics', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'UR-330', courseTitle: 'Life and Living-III (Introduction to Basic Teachings of Quran)', creditHours: 2 },
  // Semester 2
  { semesterNumber: 2, courseCode: 'CS2104', courseTitle: 'Object Oriented Programming', creditHours: 4 },
  { semesterNumber: 2, courseCode: 'SS1443', courseTitle: 'Communication and Presentation Skills', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'CY1013', courseTitle: 'Information Risk Management', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'MT1313', courseTitle: 'Calculus and Analytical Geometry', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'UR-220', courseTitle: 'Life and Living-II (Pakistan Studies)', creditHours: 3 },
  // Semester 3
  { semesterNumber: 3, courseCode: 'CS2124', courseTitle: 'Data Structures and Algorithms', creditHours: 4 },
  { semesterNumber: 3, courseCode: 'CY2023', courseTitle: 'Introduction to Cryptography', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'CY2123', courseTitle: 'Internet of Things', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'MT2303', courseTitle: 'Linear Algebra', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'CY2033', courseTitle: 'Fundamentals of Security Engineering', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'UR-324', courseTitle: 'Life and Living-IV (Introduction to Hadith and Sirah)', creditHours: 2 },
  // Semester 4
  { semesterNumber: 4, courseCode: 'CY2053', courseTitle: 'Access Management', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'MT2313', courseTitle: 'Probability and Statistics (Computing Supportive Studies)', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'CY2133', courseTitle: 'Cloud Computing', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'CS3703', courseTitle: 'Artificial Intelligence', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'CS1113', courseTitle: 'Software Engineering', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'UR-110', courseTitle: 'Life and Living-I (Islamic Ethical Principles and Contemporary Issues)', creditHours: 3 },
  // Semester 5
  { semesterNumber: 5, courseCode: 'CS3114', courseTitle: 'Computer Networks', creditHours: 4 },
  { semesterNumber: 5, courseCode: 'CY3063', courseTitle: 'Security Testing', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'CY2163', courseTitle: 'Information Security Management', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'CS3104', courseTitle: 'Operating Systems', creditHours: 4 },
  { semesterNumber: 5, courseCode: 'CS2144', courseTitle: 'Database Systems', creditHours: 4 },
  // Semester 6
  { semesterNumber: 6, courseCode: 'CY3103', courseTitle: 'Hacking Fundamentals', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CY3043', courseTitle: 'Introduction to Network Security', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CY3093', courseTitle: 'Computer Forensics', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CY3113', courseTitle: 'Web Application Security', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CY3083', courseTitle: 'Secure Software Development', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'UR-450', courseTitle: 'Life and Living-V (Professional Ethics)', creditHours: 2 },
  // Semester 7
  { semesterNumber: 7, courseCode: 'CS4103', courseTitle: 'Final Year Project-I', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'CY4073', courseTitle: 'Security Operation', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'CS4123', courseTitle: 'Information Security (Computing Core)', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'SS4403', courseTitle: 'Technical and Business Writing', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'UR-460', courseTitle: 'Life and Living-VI (Family Life in 21st Century: Challenges and Prospects) (University Elective)', creditHours: 2 },
  // Semester 8
  { semesterNumber: 8, courseCode: 'CS4113', courseTitle: 'Final Year Project-II', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'CY4203', courseTitle: 'Advance Programming', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'SS4413', courseTitle: 'Professional Practices', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'SS2063', courseTitle: 'Psychology (University Elective)', creditHours: 3 },
];

const BS_IT_SCHEME_COURSES: SeedCourseItem[] = [
  // Semester 1
  { semesterNumber: 1, courseCode: 'SS1423', courseTitle: 'Introduction to Information and Communication Technology (General Education)', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'CS1134', courseTitle: 'Programming Fundamentals (Common Computing Core for all programs)', creditHours: 4 },
  { semesterNumber: 1, courseCode: 'SS1433', courseTitle: 'English Composition and Comprehension (General Education)', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'MT1313', courseTitle: 'Calculus and Analytical Geometry (Mathematics and Science Foundation Course)', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'MT1323', courseTitle: 'Applied Physics (Mathematics and Science Foundation Course)', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'UR-330', courseTitle: 'Life and Living-III (Introduction to Basic Teachings of Quran)', creditHours: 2 },
  // Semester 2
  { semesterNumber: 2, courseCode: 'CS2104', courseTitle: 'Object Oriented Programming (Common Computing Core for all programs)', creditHours: 4 },
  { semesterNumber: 2, courseCode: 'SS1443', courseTitle: 'Communication and Presentation Skills (General Education)', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'SS4413', courseTitle: 'Professional Practices (General Education)', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'MT2313', courseTitle: 'Probability and Statistics (Mathematics and Science Foundation Course)', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'SS4403', courseTitle: 'Technical and Business Writing', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'UR-324', courseTitle: 'Life and Living-IV (Introduction to Hadith and Sirah)', creditHours: 2 },
  // Semester 3
  { semesterNumber: 3, courseCode: 'CS2124', courseTitle: 'Data Structures and Algorithms (Common Computing Core for all programs)', creditHours: 4 },
  { semesterNumber: 3, courseCode: 'CS1123', courseTitle: 'Discrete Structures (Common Computing Core for all programs)', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'CS1113', courseTitle: 'Software Engineering (Common Computing Core for all programs)', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'ITXXXX', courseTitle: 'Enterprise Systems (IT Supporting) / Linear Algebra', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'MT2303', courseTitle: 'Linear Algebra (Mathematics and Science Foundation Course)', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'UR-450', courseTitle: 'Life and Living-V (Professional Ethics)', creditHours: 2 },
  // Semester 4
  { semesterNumber: 4, courseCode: 'CS3104', courseTitle: 'Operating Systems (Common Computing Core for all programs)', creditHours: 4 },
  { semesterNumber: 4, courseCode: 'SE3203', courseTitle: 'Software Requirements Engineering (IT Supporting)', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'CS3114', courseTitle: 'Computer Networks (Common Computing Core for all programs)', creditHours: 4 },
  { semesterNumber: 4, courseCode: 'CS2613', courseTitle: 'Web Design and Development (IT Elective-3)', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'UR-110', courseTitle: 'Life and Living-I (Islamic Ethical Principles and Contemporary Issues)', creditHours: 3 },
  // Semester 5
  { semesterNumber: 5, courseCode: 'CS2144', courseTitle: 'Database Systems (Common Computing Core for all programs)', creditHours: 4 },
  { semesterNumber: 5, courseCode: 'CS4123', courseTitle: 'Information Security (Common Computing Core for all programs)', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'CS3673', courseTitle: 'Data Communication (IT Elective-1)', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'ITXXXX', courseTitle: 'System and Network Administration (IT Core)', creditHours: 4 },
  { semesterNumber: 5, courseCode: 'UR-220', courseTitle: 'Life and Living-II (Pakistan Studies)', creditHours: 3 },
  // Semester 6
  { semesterNumber: 6, courseCode: 'ITXXXX', courseTitle: 'Information Technology Project Management (IT Core)', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CS3603', courseTitle: 'Advanced Computer Programming (IT Elective-2)', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'ITXXXX', courseTitle: 'Information Technology Infrastructure (IT Core)', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'SE4733', courseTitle: 'Formal Methods in Software Engineering (IT Supporting)', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'ITXXXX', courseTitle: 'Cyber Security (IT Core)', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CS3633', courseTitle: 'Web Programming (IT Elective-5)', creditHours: 3 },
  // Semester 7
  { semesterNumber: 7, courseCode: 'ITXXXX', courseTitle: 'Virtual Systems and Services (IT Core)', creditHours: 4 },
  { semesterNumber: 7, courseCode: 'ITXXXX', courseTitle: 'Web Technologies (IT Core)', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'SE3603', courseTitle: 'Object Oriented Analysis and Design (IT Elective-4)', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'SS2023', courseTitle: 'Human Resource Management (University Elective)', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'UR-460', courseTitle: 'Life and Living-VI (Family Life in 21st Century: Challenges and Prospects)', creditHours: 2 },
  // Semester 8
  { semesterNumber: 8, courseCode: 'ITXXXX', courseTitle: 'Final Year Project-II (Common Computing Core for all programs)', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'ITXXXX', courseTitle: 'Database Administration and Management (IT Core)', creditHours: 4 },
  { semesterNumber: 8, courseCode: 'SE3223', courseTitle: 'Human Computer Interaction', creditHours: 3 },
];

const BCA_SCHEME_COURSES: SeedCourseItem[] = [
  // Semester 1
  { semesterNumber: 1, courseCode: 'CA1203', courseTitle: 'History of Arts', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'CA1213', courseTitle: 'Design-I', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'SS1433', courseTitle: 'English Composition and Comprehension', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'CA1223', courseTitle: 'Drawing-I', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'CA1103', courseTitle: 'Introduction to ICT', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'CA1113', courseTitle: 'Introduction to Graphics Tool', creditHours: 3 },
  // Semester 2
  { semesterNumber: 2, courseCode: 'CA1233', courseTitle: 'Design-II', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'CA1243', courseTitle: 'Drawing-II', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'CA1133', courseTitle: 'Graphic Design', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'CA1003', courseTitle: 'Creative Content Writing', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'CA1123', courseTitle: 'Introduction to Programming', creditHours: 3 },
  // Semester 3
  { semesterNumber: 3, courseCode: 'CA2103', courseTitle: 'Introduction to Photography', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'CA2113', courseTitle: 'Story Boarding', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'SS1443', courseTitle: 'Communication and Presentation Skills', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'UR-110', courseTitle: 'Life and Living-I (Islamic Ethical Principles and Contemporary Issues)', creditHours: 3 },
  { semesterNumber: 3, courseCode: 'MT2302', courseTitle: 'Business Mathematics', creditHours: 1 },
  { semesterNumber: 3, courseCode: 'SS2313', courseTitle: 'Introduction to Psychology', creditHours: 3 },
  // Semester 4
  { semesterNumber: 4, courseCode: 'CA2123', courseTitle: 'Color Theory', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'CS2613', courseTitle: 'Web Design and Development', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'IT2323', courseTitle: 'Introduction to Freelancing', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'UR-220', courseTitle: 'Life and Living-II (Pakistan Studies)', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'SS3013', courseTitle: 'Process of Creativity', creditHours: 3 },
  { semesterNumber: 4, courseCode: 'CA2603', courseTitle: 'Introduction to Digital Video Tools', creditHours: 3 },
  // Semester 5
  { semesterNumber: 5, courseCode: 'CA3103', courseTitle: 'Basic Animation', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'CA3503', courseTitle: 'User Experience and User Interface', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'IT3303', courseTitle: 'Marketing Principal', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'UR-330', courseTitle: 'Life and Living-III (Introduction to Basic Teaching of Quran)', creditHours: 2 },
  { semesterNumber: 5, courseCode: 'SE3713', courseTitle: 'Entrepreneurship', creditHours: 3 },
  { semesterNumber: 5, courseCode: 'CA3003', courseTitle: 'Introduction to Digital Audio Tools', creditHours: 3 },
  // Semester 6
  { semesterNumber: 6, courseCode: 'CA3703', courseTitle: 'Introduction to Game Development', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CA3803', courseTitle: 'Online Pedagogies', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CA3713', courseTitle: 'Augmented Virtual and Mix Reality', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'UR-324', courseTitle: 'Life and Living-IV (Introduction to Hadith and Sirah)', creditHours: 2 },
  { semesterNumber: 6, courseCode: 'CA3723', courseTitle: 'Advance Animation Techniques', creditHours: 3 },
  { semesterNumber: 6, courseCode: 'CA3513', courseTitle: 'Desktop Publishing', creditHours: 3 },
  // Semester 7
  { semesterNumber: 7, courseCode: 'UR-450', courseTitle: 'Life and Living-V (Professional Ethics)', creditHours: 2 },
  { semesterNumber: 7, courseCode: 'CA4403', courseTitle: 'Project Management', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'CA4813', courseTitle: 'Architectural Designing and Auto CAD', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'CS4103', courseTitle: 'Project-I', creditHours: 3 },
  { semesterNumber: 7, courseCode: 'CA4603', courseTitle: 'Camera and Lighting', creditHours: 3 },
  // Semester 8
  { semesterNumber: 8, courseCode: 'CA4833', courseTitle: 'Art Culture and Society', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'CA4823', courseTitle: 'Home Designing in Auto CAD', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'SS4431', courseTitle: 'Professional Ethics in Computer Arts', creditHours: 1 },
  { semesterNumber: 8, courseCode: 'SS3023', courseTitle: 'Foreign Language', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'CS4113', courseTitle: 'Project-II', creditHours: 3 },
  { semesterNumber: 8, courseCode: 'UR-460', courseTitle: 'Life and Living-VI (Family Life in 21st Century: Challenges and Prospects)', creditHours: 2 },
];

const MS_IT_SCHEME_COURSES: SeedCourseItem[] = [
  // Semester 1
  { semesterNumber: 1, courseCode: 'IT-XXX', courseTitle: 'Network & System Administration', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'IT-XXX', courseTitle: 'Information Security and Assurance', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'IT-XXX', courseTitle: 'Information Technology Infrastructure', creditHours: 3 },
  { semesterNumber: 1, courseCode: 'IT-XXX', courseTitle: 'Research Methods', creditHours: 3 },
  // Semester 2
  { semesterNumber: 2, courseCode: 'CM5001', courseTitle: 'Advance Computer Networks', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'CM5011', courseTitle: 'Advanced Database Management System', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'CM5011', courseTitle: 'Multimedia Systems and Design', creditHours: 3 },
  { semesterNumber: 2, courseCode: 'CM5011', courseTitle: 'Advanced Web Architecture & Technologies', creditHours: 3 },
  // Semester 3
  { semesterNumber: 3, courseCode: 'IT-XXX', courseTitle: 'Thesis (to be continued in 4th semester)', creditHours: 6 },
  { semesterNumber: 3, courseCode: 'IT-XXX', courseTitle: 'Professional Ethics-I', creditHours: 2 },
  // Semester 4
  { semesterNumber: 4, courseCode: 'IT-XXX', courseTitle: 'Thesis', creditHours: 6 },
];

const MSCS_SCHEME_COURSES: SeedCourseItem[] = [
  // Core Courses (Semester 1)
  { semesterNumber: 1, courseCode: 'DS5523', courseTitle: 'Advanced Analysis of Algorithms', creditHours: 3, isCore: true },
  { semesterNumber: 1, courseCode: 'DS5033', courseTitle: 'Advanced Operating Systems', creditHours: 3, isCore: true },
  { semesterNumber: 1, courseCode: 'CS5793', courseTitle: 'Advanced Theory of Computation', creditHours: 3, isCore: true },
  { semesterNumber: 1, courseCode: 'CS5113', courseTitle: 'Advanced Computer Architecture', creditHours: 3, isCore: true },
  { semesterNumber: 1, courseCode: 'CS5633', courseTitle: 'Theory of Programming Languages', creditHours: 3, isCore: true },

  // Elective Courses (Semester 2)
  { semesterNumber: 2, courseCode: 'CS5553', courseTitle: 'Advanced Human Computer Interaction', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'CS5233', courseTitle: 'Advanced Network Security', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'CS5223', courseTitle: 'Advanced Computer Networks', creditHours: 3, isThesisAlt: true },
  { semesterNumber: 2, courseCode: 'CS5373', courseTitle: 'Data Mining', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'CS5563', courseTitle: 'Advanced Software Engineering', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'SE5283', courseTitle: 'Secure Software Engineering', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'CS5793', courseTitle: 'Distributed and Cloud Computing', creditHours: 3, isThesisAlt: true },
  { semesterNumber: 2, courseCode: 'CS5113', courseTitle: 'Graph Algorithms', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'CS5123', courseTitle: 'Advanced Software Security', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'CS5133', courseTitle: 'Information Retrieval', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'CS5723', courseTitle: 'Image Processing', creditHours: 3, isThesisAlt: true },
  { semesterNumber: 2, courseCode: 'IS6713', courseTitle: 'Cryptography', creditHours: 3, isThesisAlt: true },
  { semesterNumber: 2, courseCode: 'CS5163', courseTitle: 'Computer Security', creditHours: 3, isThesisAlt: true },
  { semesterNumber: 2, courseCode: 'CS5413', courseTitle: 'Exploratory Data Analysis', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'CS5993', courseTitle: 'Combinatorics', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'CS5153', courseTitle: 'Data Science', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'CS5633', courseTitle: 'Computer Vision', creditHours: 3, isThesisAlt: true },
  { semesterNumber: 2, courseCode: 'CS5433', courseTitle: 'Research Methodology', creditHours: 3, isThesisAlt: false },
  { semesterNumber: 2, courseCode: 'CS5468', courseTitle: 'Machine Learning Technique', creditHours: 3, isThesisAlt: true },
  { semesterNumber: 2, courseCode: 'CS6016', courseTitle: 'Thesis', creditHours: 3, isThesisAlt: false },
];

const SCHEME_BY_PROGRAM_NAME: Record<string, SeedCourseItem[]> = {
  'BS Computer Science': BSCS_SCHEME_COURSES,
  'BS Software Engineering': BS_SE_SCHEME_COURSES,
  'BS Cyber Security': BS_CYS_SCHEME_COURSES,
  'BS Information Technology': BS_IT_SCHEME_COURSES,
  'Bachelor of Computer Arts': BCA_SCHEME_COURSES,
  'MS Information Technology': MS_IT_SCHEME_COURSES,
  MSCS: MSCS_SCHEME_COURSES,
};

export const seedAcademicProgramsForUniversity = async (
  universityId: Types.ObjectId
): Promise<{
  createdPrograms: number;
  createdCourses: number;
  programCourseCounts: Array<{ name: string; count: number; totalCredits: number }>;
}> => {
  let createdPrograms = 0;
  let createdCourses = 0;
  const programCourseCounts: Array<{ name: string; count: number; totalCredits: number }> = [];

  for (const item of RIPHAH_PROGRAMS) {
    let program = await AcademicProgram.findOne({
      universityId,
      level: item.level,
      name: item.name,
    });

    if (!program) {
      program = await AcademicProgram.create({
        universityId,
        name: item.name,
        code: item.code,
        level: item.level,
        faculty: item.faculty,
        totalSemesters: item.totalSemesters,
        status: item.status,
        ...(item.description ? { description: item.description } : {}),
      });
      createdPrograms += 1;
    } else if (item.description && !program.description) {
      program.description = item.description;
      await program.save();
    }

    const coursesToSeed = SCHEME_BY_PROGRAM_NAME[item.name];
    if (coursesToSeed && coursesToSeed.length > 0) {
      for (const course of coursesToSeed) {
        const existing = await SchemeCourse.findOne({
          universityId,
          programId: program._id,
          semesterNumber: course.semesterNumber,
          courseCode: course.courseCode.toUpperCase(),
          courseTitle: course.courseTitle,
        });

        if (!existing) {
          await SchemeCourse.create({
            universityId,
            programId: program._id,
            semesterNumber: course.semesterNumber,
            courseCode: course.courseCode.toUpperCase(),
            courseTitle: course.courseTitle,
            creditHours: course.creditHours,
            isCore: Boolean(course.isCore),
            isThesisAlt: Boolean(course.isThesisAlt),
          });
          createdCourses += 1;
        }
      }

      const programCourses = await SchemeCourse.find({
        universityId,
        programId: program._id,
      }).exec();
      const totalCredits = programCourses.reduce((sum, c) => sum + c.creditHours, 0);
      programCourseCounts.push({
        name: program.name,
        count: programCourses.length,
        totalCredits,
      });
    }
  }

  return { createdPrograms, createdCourses, programCourseCounts };
};

export const seedAcademicPrograms = async () => {
  await database.connect();
  const universities = await University.find().exec();

  if (universities.length === 0) {
    logger.warn('No University records found. Run `npm run seed:admin` first.');
    return;
  }

  for (const university of universities) {
    const { createdPrograms, createdCourses, programCourseCounts } =
      await seedAcademicProgramsForUniversity(university._id);
    logger.info(
      `Academic Programs seeded for ${university.name} (${university.code}): +${createdPrograms} programs, +${createdCourses} scheme courses.`
    );
    for (const stat of programCourseCounts) {
      logger.info(`  -> ${stat.name}: ${stat.count} courses (${stat.totalCredits} credit hours)`);
    }
  }
};

if (process.argv[1]?.includes('seedAcademicPrograms')) {
  seedAcademicPrograms()
    .then(async () => {
      await database.disconnect();
      process.exit(0);
    })
    .catch(async (error) => {
      logger.error('Error seeding academic programs:', { error });
      await database.disconnect();
      process.exit(1);
    });
}
