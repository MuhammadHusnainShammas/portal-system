import React from 'react';
import { useAuthStore } from '../../store/useAuthStore.js';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card.js';
import { Badge } from '../../components/ui/badge.js';
import { Button } from '../../components/ui/button.js';
import { ArrowRight, BookOpen, BrainCircuit, FileText, FolderGit2, Award, Calendar, TrendingUp, MessagesSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RoleWelcomeHero } from '../../components/shared/RoleWelcomeHero.js';

export const StudentOverviewPage: React.FC = () => {
  const { user } = useAuthStore();

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
      <RoleWelcomeHero
        portalLabel="🎓 Riphah Student Portal"
        statusBadge={
          <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold">
            Active Student
          </Badge>
        }
        title={
          <>
            Welcome, <span className="text-[#F5B727]">{user?.firstName} {user?.lastName}</span>
          </>
        }
        subtitle='"Learning Today, Leading Tomorrow."'
        metaItems={[
          { label: 'Student ID', value: user?.identifier || 'RIU-STD-2026', mono: true, highlight: true },
          { label: 'Campus Email', value: user?.email, mono: true },
        ]}
        actions={
          <>
            <Link to="/student/proposals/new">
              <Button size="sm" className="bg-[#F5B727] hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-amber-500/20 border-none transition-all duration-300 hover:scale-105">
                <BrainCircuit className="h-3.5 w-3.5" /> Submit FYP Proposal
              </Button>
            </Link>
            <Link to="/student/teachers">
              <Button size="sm" variant="outline" className="bg-white/10 hover:bg-white/20 text-white border-white/25 text-xs">
                Find Teachers
              </Button>
            </Link>
            <Link to="/student/courses">
              <Button size="sm" variant="ghost" className="text-slate-200 hover:text-white hover:bg-white/10 text-xs">
                My Courses
              </Button>
            </Link>
          </>
        }
        heroImageAlt="Riphah University Student"
      />

      {/* Upgraded Dashboard Action Hub Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="border-amber-200/50 shadow-sm dark:border-slate-800 riphah-glass hover:shadow-xl hover:border-amber-400/70 transition-all duration-300 hover:-translate-y-1">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2 text-slate-900 dark:text-white font-serif">
                <BrainCircuit className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                AI Supervisor Matching
              </CardTitle>
              <Badge className="bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 border-none text-[10px]">
                Active Lock
              </Badge>
            </div>
            <CardDescription className="text-xs">
              FYP Proposal Authoring & Compatibility
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-slate-600 dark:text-slate-400 space-y-3">
            <p>
              Submit your project abstract for AI suitability analysis, keyword extraction, and matching with eligible faculty mentors.
            </p>
            <div className="flex gap-2">
              <Link to="/student/proposals/new" className="flex-1">
                <Button size="sm" className="w-full bg-[#F5B727] hover:bg-amber-400 text-slate-950 font-bold text-xs">
                  Submit <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </Link>
              <Link to="/student/proposals" className="flex-1">
                <Button size="sm" variant="outline" className="w-full text-xs">
                  <FileText className="h-3 w-3 mr-1" /> My List
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm dark:border-slate-800 hover:shadow-xl hover:border-amber-400/70 transition-all duration-300 hover:-translate-y-1">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2 text-slate-900 dark:text-white font-serif">
                <FolderGit2 className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                Project Workspace
              </CardTitle>
              <Badge className="bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-300 border-none text-[10px]">
                Milestones
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Sprint Tasks, Deliverables & Meetings
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-slate-600 dark:text-slate-400 space-y-3">
            <p>
              Track approved FYP sprint milestones, upload deliverable submission links, receive supervisor feedback, and join scheduled syncs.
            </p>
            <Link to="/student/project">
              <Button size="sm" variant="outline" className="w-full border-sky-300 text-sky-900 hover:bg-sky-50 dark:border-sky-800 dark:text-sky-300 dark:hover:bg-sky-950 text-xs font-semibold">
                Open Workspace <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm dark:border-slate-800 hover:shadow-xl hover:border-amber-400/70 transition-all duration-300 hover:-translate-y-1">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2 text-slate-900 dark:text-white font-serif">
                <BookOpen className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                Academic LMS & Courses
              </CardTitle>
              <Badge className="bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300 border-none text-[10px]">
                Semester LMS
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Lecture Slides, Notes & Videos
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-slate-600 dark:text-slate-400 space-y-3">
            <p>
              Explore registered semester courses, download teacher-uploaded lecture slides and study materials, and access reference video links.
            </p>
            <Link to="/student/courses">
              <Button size="sm" variant="outline" className="w-full border-emerald-300 text-emerald-900 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950 text-xs font-semibold">
                View My Courses <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Quick Navigation Footer */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/student/cgpa-tracking" className="block">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md hover:border-amber-400/50 transition-all duration-300 hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <TrendingUp className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 font-serif">CGPA Tracking</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Semesters, SGPA &amp; analytics</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </div>
        </Link>

        <Link to="/student/teachers" className="block">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md hover:border-amber-400/50 transition-all duration-300 hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Award className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 font-serif">Find Supervisors</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Faculty directory &amp; profiles</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </div>
        </Link>

        <Link to="/student/forum" className="block">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md hover:border-amber-400/50 transition-all duration-300 hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <MessagesSquare className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 font-serif">Student Forum</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">FYP ideas &amp; peer discussions</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </div>
        </Link>

        <Link to="/student/todo-calendar" className="block">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md hover:border-amber-400/50 transition-all duration-300 hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Calendar className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 font-serif">Todo Calendar</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Tasks, deadlines &amp; meetings</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </div>
        </Link>
      </div>
    </div>
  );
};
