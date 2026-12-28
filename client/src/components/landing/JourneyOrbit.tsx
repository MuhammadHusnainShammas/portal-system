import { type CSSProperties, useEffect, useRef } from "react";
import {
  BookOpen,
  Bus,
  Camera,
  Clock,
  CloudRain,
  Coffee,
  Compass,
  DoorOpen,
  FileText,
  FlaskConical,
  GraduationCap,
  Heart,
  Laptop,
  Library,
  Lightbulb,
  Medal,
  MessageCircle,
  Mic,
  Music,
  NotebookPen,
  Presentation,
  Sunset,
  Trophy,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { JOURNEY_MOMENTS, type JourneyMoment } from "../../data/riphahLandingData";

interface JourneyOrbitProps {
  reducedMotion: boolean;
}

const MOMENT_ICONS: Record<JourneyMoment["icon"], LucideIcon> = {
  "door-open": DoorOpen,
  compass: Compass,
  "book-open": BookOpen,
  users: Users,
  coffee: Coffee,
  utensils: Utensils,
  library: Library,
  "flask-conical": FlaskConical,
  presentation: Presentation,
  "notebook-pen": NotebookPen,
  clock: Clock,
  "file-text": FileText,
  medal: Medal,
  trophy: Trophy,
  music: Music,
  camera: Camera,
  bus: Bus,
  "cloud-rain": CloudRain,
  "message-circle": MessageCircle,
  lightbulb: Lightbulb,
  sunset: Sunset,
  laptop: Laptop,
  mic: Mic,
  heart: Heart,
  "graduation-cap": GraduationCap,
};

export default function JourneyOrbit({ reducedMotion }: JourneyOrbitProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const orbitStage = stageRef.current;
    if (!orbitStage || reducedMotion) return;

    const ocards = cardRefs.current.filter((el): el is HTMLElement => el !== null);
    if (ocards.length === 0) return;

    orbitStage.classList.add("orbiting");

    const ringOf: number[] = [];
    const ringIndex: number[] = [];
    const ringCount = [0, 0];
    ocards.forEach((_, i) => {
      const ring = i % 2;
      ringOf.push(ring);
      ringIndex.push(ringCount[ring]++);
    });

    let hoverPaused = false;
    let focusPaused = false;
    let touchPaused = false;
    let orbitVisible = true;
    let orbitLast: number | null = null;
    let outerAngle = -Math.PI / 2;
    let innerAngle = -Math.PI / 2 + 0.35;
    let speedFactor = 1;

    const ORBIT_SPEED = (Math.PI * 2) / 7500;
    const INNER_RATIO = 0.8;
    const TILT = -0.21;

    let rafId = 0;

    const orbitFrame = (now: number) => {
      if (orbitLast === null) orbitLast = now;
      const dt = Math.min(now - orbitLast, 50);
      orbitLast = now;

      const target = hoverPaused || focusPaused || touchPaused ? 0 : 1;
      const tau = target === 0 ? 420 : 620;
      speedFactor += (target - speedFactor) * (1 - Math.exp(-dt / tau));
      if (Math.abs(target - speedFactor) < 0.001) speedFactor = target;

      if (orbitVisible && speedFactor > 0) {
        outerAngle += ORBIT_SPEED * speedFactor * dt;
        innerAngle += ORBIT_SPEED * INNER_RATIO * speedFactor * dt;
      }

      if (orbitVisible) {
        const W = orbitStage.clientWidth;
        const H = orbitStage.clientHeight;
        const cardW = ocards[0].offsetWidth || 160;
        const rxOuter = Math.max(W / 2 - cardW * 0.62, W * 0.3);
        const ryOuter = Math.max(Math.min(H / 2 - cardW * 0.72, H * 0.335), 90);
        const rxInner = rxOuter * 0.6;
        const ryInner = ryOuter * 0.56;
        const cosT = Math.cos(TILT);
        const sinT = Math.sin(TILT);

        for (let i = 0; i < ocards.length; i++) {
          const ring = ringOf[i];
          const base = ring === 0 ? outerAngle : innerAngle;
          const a = base + (ringIndex[i] / ringCount[ring]) * Math.PI * 2;
          const rx = ring === 0 ? rxOuter : rxInner;
          const ry = ring === 0 ? ryOuter : ryInner;
          const ex = Math.cos(a) * rx;
          const ey = Math.sin(a) * ry;
          const x = ex * cosT - ey * sinT;
          const y = ex * sinT + ey * cosT;
          const depth = (Math.sin(a) + 1) / 2;
          const scale = ring === 0 ? 0.6 + depth * 0.48 : 0.58 + depth * 0.3;
          const opacity = ring === 0 ? 0.42 + depth * 0.58 : 0.55 + depth * 0.4;
          const effDepth = ring === 0 ? depth : 0.28 + depth * 0.44;
          const rotY = -Math.cos(a) * 30;
          const rot = Math.cos(a) * 4;

          ocards[i].style.transform =
            `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)` +
            ` rotateY(${rotY.toFixed(1)}deg) rotate(${rot.toFixed(1)}deg)` +
            ` scale(${scale.toFixed(3)})`;
          ocards[i].style.opacity = opacity.toFixed(3);
          ocards[i].style.zIndex = String(10 + Math.round(effDepth * 40));
        }
      }

      rafId = window.requestAnimationFrame(orbitFrame);
    };

    rafId = window.requestAnimationFrame(orbitFrame);

    const canHover =
      window.matchMedia && window.matchMedia("(hover: hover)").matches;
    const onMouseEnter = () => {
      hoverPaused = true;
    };
    const onMouseLeave = () => {
      hoverPaused = false;
    };
    const onFocusIn = () => {
      focusPaused = true;
    };
    const onFocusOut = () => {
      focusPaused = false;
    };
    const onTouchStart = () => {
      touchPaused = !touchPaused;
    };

    if (canHover) {
      orbitStage.addEventListener("mouseenter", onMouseEnter);
      orbitStage.addEventListener("mouseleave", onMouseLeave);
    }
    orbitStage.addEventListener("focusin", onFocusIn);
    orbitStage.addEventListener("focusout", onFocusOut);
    orbitStage.addEventListener("touchstart", onTouchStart, { passive: true });

    let io: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entries) => {
          orbitVisible = Boolean(entries[0]?.isIntersecting);
        },
        { threshold: 0.02 }
      );
      io.observe(orbitStage);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      orbitStage.classList.remove("orbiting");
      if (canHover) {
        orbitStage.removeEventListener("mouseenter", onMouseEnter);
        orbitStage.removeEventListener("mouseleave", onMouseLeave);
      }
      orbitStage.removeEventListener("focusin", onFocusIn);
      orbitStage.removeEventListener("focusout", onFocusOut);
      orbitStage.removeEventListener("touchstart", onTouchStart);
      io?.disconnect();
    };
  }, [reducedMotion]);

  return (
    <section
      className="su-section su-journey-sec"
      id="su-journey"
      aria-label="University students' journey life"
    >
      <div className="su-wrap">
        <h2 className="su-journey-title rv">
          University Students&rsquo; <span>Journey Life</span>
        </h2>
        <p className="su-journey-lead rv">
          From admission day to graduation &mdash; the classes, friends, late
          nights and small moments that make a degree.
        </p>

        <div
          className="su-orbit-stage"
          id="suOrbitStage"
          ref={stageRef}
          aria-label="Memories from university students' journey life"
        >
          {JOURNEY_MOMENTS.map((moment, idx) => {
            const Icon = MOMENT_ICONS[moment.icon];
            return (
              <article
                className="su-ocard"
                key={moment.title}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                style={{ "--card": moment.color } as CSSProperties}
              >
                <span className="o-ic" aria-hidden="true">
                  <Icon />
                </span>
                <small>{moment.label}</small>
                <b>{moment.title}</b>
                <p>{moment.text}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
