import { type CSSProperties, useEffect, useRef, useState } from "react";
import { PORTAL_STATS } from "../../data/riphahLandingData";

interface StatsBandSectionProps {
  reducedMotion: boolean;
}

export default function StatsBandSection({ reducedMotion }: StatsBandSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [counts, setCounts] = useState<number[]>(() =>
    reducedMotion ? PORTAL_STATS.map((s) => s.count) : PORTAL_STATS.map(() => 0)
  );
  const startedRef = useRef(false);

  useEffect(() => {
    if (reducedMotion) {
      setCounts(PORTAL_STATS.map((s) => s.count));
      return;
    }

    const section = sectionRef.current;
    if (!section || !("IntersectionObserver" in window)) {
      setCounts(PORTAL_STATS.map((s) => s.count));
      return;
    }

    let rafId = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || startedRef.current) return;
        startedRef.current = true;
        io.disconnect();

        const duration = 1900;
        const start = performance.now();

        const tick = (now: number) => {
          const p = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - p, 4);
          setCounts(PORTAL_STATS.map((s) => Math.round(s.count * eased)));
          if (p < 1) {
            rafId = window.requestAnimationFrame(tick);
          }
        };

        rafId = window.requestAnimationFrame(tick);
      },
      { threshold: 0.08, rootMargin: "0px 0px -2% 0px" }
    );

    io.observe(section);
    return () => {
      io.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  return (
    <section
      className="su-stats"
      id="suStats"
      ref={sectionRef}
      aria-label="Riphah APMS at a glance"
    >
      <div className="su-wrap">
        <div className="su-center-head rv" style={{ marginBottom: 0 }}>
          <span className="su-eyebrow-plain on-dark">Portal Scale</span>
          <h2 className="su-h2 on-dark">
            Built for Complete <em>Academic Coordination</em>
          </h2>
        </div>

        <div className="su-stats-grid">
          {PORTAL_STATS.map((stat, idx) => (
            <div
              className="su-stat"
              key={stat.title}
              style={{ "--d": stat.delay } as CSSProperties}
            >
              <b>{counts[idx]}</b>
              <span>{stat.title}</span>
              <p>{stat.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
