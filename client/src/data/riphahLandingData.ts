export interface ShelfProgram {
  title: string;
  code: string;
  dept: string;
  degree: string;
  semesters: number;
  credits: number;
  years: string;
  color: string;
  text: string;
  w: number;
  h: number;
  desc: string;
  subjects: string[];
  note: string;
  circle?: string;
  closing?: string;
}

export interface CampusSlide {
  src: string;
  alt: string;
}

export interface JourneyMoment {
  icon:
    | "door-open"
    | "compass"
    | "book-open"
    | "users"
    | "coffee"
    | "utensils"
    | "library"
    | "flask-conical"
    | "presentation"
    | "notebook-pen"
    | "clock"
    | "file-text"
    | "medal"
    | "trophy"
    | "music"
    | "camera"
    | "bus"
    | "cloud-rain"
    | "message-circle"
    | "lightbulb"
    | "sunset"
    | "laptop"
    | "mic"
    | "heart"
    | "graduation-cap";
  label: string;
  title: string;
  text: string;
  color: string;
}

export interface LifeGalleryItem {
  src: string;
  alt: string;
  tag: string;
  caption: string;
}

export const MARQUEE_ITEMS: string[] = [
  "Riphah APMS",
  "AI Supervisor Matching",
  "CGPA Tracking",
  "FYP Group Chat",
  "Academic Programs",
  "Forum",
  "AI Chatbot",
];

export const CAMPUS_SLIDES: CampusSlide[] = [
  {
    src: "/assets/landing/campus-slide-1-block.jpg",
    alt: "Riphah University brick academic block with green lawns and gardens",
  },
  {
    src: "/assets/landing/campus-slide-2-library-shelves.jpg",
    alt: "Riphah University library interior with book-tree shelves",
  },
  {
    src: "/assets/landing/campus-slide-3-library-reading.jpg",
    alt: "Riphah University library reading area with blue chairs",
  },
  {
    src: "/assets/landing/campus-slide-4-entrance.jpg",
    alt: "Front entrance of Riphah College building",
  },
  {
    src: "/assets/landing/campus-slide-5-group.jpg",
    alt: "Students and faculty group photo at Riphah International University Faisalabad Campus entrance",
  },
];

export const SHELF_PROGRAMS: ShelfProgram[] = [
  {
    title: "Computer Science",
    code: "BS · CS",
    dept: "Computing",
    degree: "BS Computer Science",
    semesters: 8,
    credits: 132,
    years: "4 yrs",
    color: "linear-gradient(165deg,#1B4A80,#0F2F55 72%)",
    text: "#F4EAD2",
    w: 176,
    h: 360,
    desc: "The foundation degree — algorithms, systems and the theory underneath every program you will ever write. Graduate ready for software roles, research, or a master's anywhere.",
    subjects: [
      "Programming Fundamentals",
      "Data Structures & Algorithms",
      "Operating Systems",
      "Database Systems",
      "Computer Networks",
      "Theory of Automata",
    ],
    note: "Final year: build a full software system, supervised end to end.",
    circle: "supervised end to end",
  },
  {
    title: "Pharmacy",
    code: "Pharm-D",
    dept: "Pharmacy",
    degree: "Doctor of Pharmacy (Pharm-D)",
    semesters: 10,
    credits: 186,
    years: "5 yrs",
    color: "linear-gradient(165deg,#5B2A5E,#3E1C42 78%)",
    text: "#F3E9F5",
    w: 172,
    h: 368,
    desc: "Medicines from the laboratory to the patient — how drugs are made, how they act in the body, and how pharmacists keep treatment safe and effective.",
    subjects: [
      "Pharmaceutics",
      "Pharmacology",
      "Pharmaceutical Chemistry",
      "Pharmacognosy",
      "Clinical Pharmacy",
      "Pharmacy Practice",
    ],
    note: "Final year: clinical rotations in hospital and community pharmacy.",
    circle: "clinical rotations",
    closing:
      "Plus laboratory work, hospital rotations and a research project in your final year.",
  },
  {
    title: "Business Administration",
    code: "BBA",
    dept: "Management Sciences",
    degree: "BBA (Bachelor of Business Administration)",
    semesters: 8,
    credits: 132,
    years: "4 yrs",
    color: "linear-gradient(165deg,#A44A24,#7C3418 78%)",
    text: "#FBEEE4",
    w: 170,
    h: 342,
    desc: "Marketing, finance, people and operations — the complete grounding for running a business, joining one, or starting your own.",
    subjects: [
      "Principles of Marketing",
      "Financial Accounting",
      "Human Resource Management",
      "Business Finance",
      "Operations Management",
      "Entrepreneurship",
    ],
    note: "Final year: a business plan or internship with a real organisation.",
    circle: "a real organisation",
  },
  {
    title: "Psychology",
    code: "BS · PSY",
    dept: "Social Sciences",
    degree: "BS Psychology",
    semesters: 8,
    credits: 130,
    years: "4 yrs",
    color: "linear-gradient(165deg,#4B4E7A,#32355A 78%)",
    text: "#ECECF6",
    w: 166,
    h: 330,
    desc: "How the mind works and why people behave the way they do — studied through research, testing and careful observation.",
    subjects: [
      "Introduction to Psychology",
      "Cognitive Psychology",
      "Developmental Psychology",
      "Personality Psychology",
      "Psychological Testing",
      "Clinical Psychology",
    ],
    note: "Final year: design and run your own research study.",
    circle: "your own research study",
  },
  {
    title: "English",
    code: "BS · ENG",
    dept: "English",
    degree: "BS English",
    semesters: 8,
    credits: 128,
    years: "4 yrs",
    color: "linear-gradient(165deg,#5A6236,#40481F 78%)",
    text: "#F0F2DF",
    w: 162,
    h: 318,
    desc: "Literature and language together — read the great texts closely, understand how English works, and learn to write with precision.",
    subjects: [
      "English Literature",
      "Introduction to Linguistics",
      "Academic Writing",
      "Literary Theory",
      "Phonetics & Phonology",
      "Research Methods",
    ],
    note: "Final year: a research thesis on a text or language question.",
    circle: "a research thesis",
    closing:
      "Plus electives in literature and linguistics, and a thesis in your last two semesters.",
  },
  {
    title: "Allied Health",
    code: "BS · MLT",
    dept: "Allied Health Sciences",
    degree: "BS Medical Laboratory Technology",
    semesters: 8,
    credits: 134,
    years: "4 yrs",
    color: "linear-gradient(165deg,#6B4226,#4C2D17 78%)",
    text: "#F6EBDD",
    w: 174,
    h: 354,
    desc: "The laboratory science behind diagnosis — blood, tissue and microbiology testing that doctors rely on for every treatment decision.",
    subjects: [
      "Human Anatomy",
      "Physiology",
      "Pathology",
      "Microbiology",
      "Hematology",
      "Clinical Biochemistry",
    ],
    note: "Final year: supervised clinical laboratory rotations.",
    circle: "clinical laboratory rotations",
    closing:
      "Plus laboratory practice, clinical rotations and a research project in your final year.",
  },
];

export const PORTAL_STATS = [
  {
    count: 14,
    title: "Academic Subsystems",
    description: "Connected workflows from FYP to CGPA",
    delay: "0.05s",
  },
  {
    count: 3,
    title: "User Roles",
    description: "Students, faculty & administrators",
    delay: "0.17s",
  },
  {
    count: 4,
    title: "Proposal Steps",
    description: "Team-verified structured submission flow",
    delay: "0.29s",
  },
  {
    count: 1,
    title: "Unified Portal",
    description: "One home for your whole degree",
    delay: "0.41s",
  },
];

export const JOURNEY_MOMENTS: JourneyMoment[] = [
  {
    icon: "door-open",
    label: "The beginning",
    title: "Admission Day",
    text: "The first morning on campus — new faces, a nervous heart, and a bag full of dreams.",
    color: "#123B66",
  },
  {
    icon: "compass",
    label: "First week",
    title: "Finding My Way",
    text: "Wrong corridors, right classrooms — slowly the whole campus starts to feel like home.",
    color: "#0F766E",
  },
  {
    icon: "book-open",
    label: "First class",
    title: "Front Row Focus",
    text: "Taking the front seat and meeting the teachers who shape the years ahead.",
    color: "#1D4ED8",
  },
  {
    icon: "users",
    label: "New faces",
    title: "First Friends",
    text: "A shared bench, a small introduction — and friends for the whole degree.",
    color: "#A63D50",
  },
  {
    icon: "coffee",
    label: "Between lectures",
    title: "Friends & Chai",
    text: "Canteen chai and laughter in the corridors, again and again.",
    color: "#9A3412",
  },
  {
    icon: "utensils",
    label: "Lunch hour",
    title: "Canteen Breaks",
    text: "Samosas, fries and long talks that never really end on time.",
    color: "#B45309",
  },
  {
    icon: "library",
    label: "Quiet hours",
    title: "Library Corners",
    text: "A quiet corner, a good book, and time that moves slowly.",
    color: "#5B4B8A",
  },
  {
    icon: "flask-conical",
    label: "Practical work",
    title: "Lab Days",
    text: "Experiments, observations and learning by doing it yourself.",
    color: "#0369A1",
  },
  {
    icon: "presentation",
    label: "Teamwork",
    title: "Group Projects",
    text: "Dividing the work, arguing over slides, presenting as one team.",
    color: "#2F7D4F",
  },
  {
    icon: "notebook-pen",
    label: "Late nights",
    title: "Assignment Nights",
    text: "Notes spread everywhere and a deadline that will not wait.",
    color: "#4338CA",
  },
  {
    icon: "clock",
    label: "Small tests",
    title: "Quiz Mornings",
    text: "Five minutes of revision outside the door, heart beating fast.",
    color: "#0E7490",
  },
  {
    icon: "file-text",
    label: "Finals",
    title: "Exam Weeks",
    text: "Highlighted notes, early mornings and long, quiet nights.",
    color: "#9F1239",
  },
  {
    icon: "medal",
    label: "Results",
    title: "Result Day",
    text: "Refreshing the portal again and again — then the big smile.",
    color: "#15803D",
  },
  {
    icon: "trophy",
    label: "On the field",
    title: "Sports Day",
    text: "Cheering louder than studying, just for one loud, happy day.",
    color: "#C2410C",
  },
  {
    icon: "music",
    label: "Society week",
    title: "Campus Events",
    text: "Music, stalls and colours — campus at its most alive.",
    color: "#7C2D5E",
  },
  {
    icon: "camera",
    label: "With friends",
    title: "Photo Memories",
    text: "Blurry group photos that somehow hold the clearest memories.",
    color: "#334155",
  },
  {
    icon: "bus",
    label: "The daily ride",
    title: "Morning Bus",
    text: "Half-asleep rides, window seats and revision on the way.",
    color: "#854D0E",
  },
  {
    icon: "cloud-rain",
    label: "Monsoon days",
    title: "Rainy Campus",
    text: "Wet corridors, hot chai and classes that feel cozier.",
    color: "#155E75",
  },
  {
    icon: "message-circle",
    label: "Guidance",
    title: "Teacher's Advice",
    text: "One kind sentence from a teacher that stays for years.",
    color: "#6D28D9",
  },
  {
    icon: "lightbulb",
    label: "New ideas",
    title: "Seminar Hall",
    text: "Listening, questioning, and leaving with a bigger mind.",
    color: "#047857",
  },
  {
    icon: "sunset",
    label: "Time to breathe",
    title: "Semester Break",
    text: "Slow mornings at home before the next round begins.",
    color: "#A16207",
  },
  {
    icon: "laptop",
    label: "Final year",
    title: "FYP Days",
    text: "One idea, one team, countless late fixes — building our own.",
    color: "#1E40AF",
  },
  {
    icon: "mic",
    label: "The defence",
    title: "Viva Day",
    text: "A deep breath, a steady voice, and answers we worked for.",
    color: "#86198F",
  },
  {
    icon: "heart",
    label: "Last days",
    title: "Farewell",
    text: "Hugs, signatures and promises to always stay in touch.",
    color: "#BE3455",
  },
  {
    icon: "graduation-cap",
    label: "The horizon",
    title: "Graduation",
    text: "Cap in the air and family smiling — every hard day was worth it.",
    color: "#9A6B12",
  },
];

export const LIFE_GALLERY: LifeGalleryItem[] = [
  {
    src: "/assets/landing/life-01-green-shade.jpg",
    alt: "A student in a brown sweater under green campus leaves",
    tag: "Campus Life",
    caption: "Under the green shade",
  },
  {
    src: "/assets/landing/life-02-morning-campus.jpg",
    alt: "A student in a white sweater with his backpack on campus",
    tag: "Student Journey",
    caption: "Morning on campus",
  },
  {
    src: "/assets/landing/life-03-traditional-day.jpg",
    alt: "A student in a maroon kurta standing on campus",
    tag: "Campus Life",
    caption: "Traditional day",
  },
  {
    src: "/assets/landing/life-04-between-lectures.jpg",
    alt: "A student in a navy jacket between lectures",
    tag: "Student Journey",
    caption: "Between lectures",
  },
  {
    src: "/assets/landing/life-05-corridor-walk.jpg",
    alt: "A student in a grey hoodie in the university corridor",
    tag: "Campus Life",
    caption: "The corridor walk",
  },
  {
    src: "/assets/landing/life-06-ready-for-class.jpg",
    alt: "A student in a brown sweater ready for class",
    tag: "Lecture Hall",
    caption: "Ready for class",
  },
  {
    src: "/assets/landing/life-07-front-row-focus.jpg",
    alt: "A student seated in the lecture hall",
    tag: "Lecture Hall",
    caption: "Front row focus",
  },
  {
    src: "/assets/landing/life-08-one-step-at-a-time.jpg",
    alt: "A student climbing the campus stairs",
    tag: "Student Journey",
    caption: "One step at a time",
  },
];
