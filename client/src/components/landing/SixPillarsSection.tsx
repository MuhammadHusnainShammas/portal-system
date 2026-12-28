import type { CSSProperties } from "react";
import {
  Bot,
  ClipboardList,
  KanbanSquare,
  MessageCircle,
  TrendingUp,
  Users,
} from "lucide-react";

const PILLARS = [
  {
    num: "01",
    title: "Supervisor Matching",
    description:
      "AI ranks faculty by expertise, research interests and open slots — with the reason behind every score.",
    delay: "0.05s",
    icon: Users,
  },
  {
    num: "02",
    title: "Proposals",
    description:
      "A guided four-step flow your whole team approves before anything reaches the supervisor.",
    delay: "0.12s",
    icon: ClipboardList,
  },
  {
    num: "03",
    title: "Project Workspace",
    description:
      "Kanban board, group chat and project files open the moment your FYP is approved.",
    delay: "0.19s",
    icon: KanbanSquare,
  },
  {
    num: "04",
    title: "CGPA Tracking",
    description:
      "Subjects load from your scheme of studies; grades, SGPA and CGPA calculate themselves.",
    delay: "0.26s",
    icon: TrendingUp,
  },
  {
    num: "05",
    title: "Forum",
    description:
      "Ask seniors, share notes and learn from every batch that walked this road before you.",
    delay: "0.33s",
    icon: MessageCircle,
  },
  {
    num: "06",
    title: "AI Chatbot",
    description:
      "Instant answers about deadlines, proposals and the portal — day or night.",
    delay: "0.4s",
    icon: Bot,
  },
];

export default function SixPillarsSection() {
  return (
    <section className="su-section su-pillars-sec" id="su-about">
      <div className="su-wrap">
        <div className="su-pillars-head">
          <div className="rv">
            <span className="su-label">Connected Ecosystem</span>
            <h2 className="su-h2">
              Six Core Pillars <em>Working Together</em>
            </h2>
          </div>
          <p className="su-lead rv" style={{ "--d": ".14s" } as CSSProperties}>
            One account, one campus, six connected tools — so nothing about your
            degree ever lives in a separate notebook again.
          </p>
        </div>

        <div className="su-pillars" id="suPillars">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                className="su-pillar"
                key={pillar.num}
                style={{ "--d": pillar.delay } as CSSProperties}
              >
                <div className="su-pillar-top">
                  <span className="ic">
                    <Icon aria-hidden="true" />
                  </span>
                  <span className="num" aria-hidden="true">
                    {pillar.num}
                  </span>
                </div>
                <h3>{pillar.title}</h3>
                <p>{pillar.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
