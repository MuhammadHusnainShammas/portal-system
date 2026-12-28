import { type CSSProperties, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, GraduationCap, ShieldCheck, Users } from "lucide-react";
import { CAMPUS_SLIDES } from "../../data/riphahLandingData";

const WORDMARK_LETTERS = ["R", "I", "P", "H", "A", "H"];

export default function HeroSection() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || CAMPUS_SLIDES.length < 2) return;

    const timer = window.setInterval(() => {
      if (!paused && !document.hidden) {
        setActiveSlide((prev) => (prev + 1) % CAMPUS_SLIDES.length);
      }
    }, 4000);

    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <section className="su-hero" id="su-top">
      <div className="su-wrap su-hero-grid">
        <div className="su-hero-copy">
          <h1 className="hero-in" style={{ "--d": ".08s" } as CSSProperties}>
            Riphah APMS
          </h1>
          <p
            className="su-hero-formal hero-in"
            style={{ "--d": ".2s" } as CSSProperties}
          >
            Academic Portal &amp; Project Management System
          </p>
          <p
            className="su-hero-sub hero-in"
            style={{ "--d": ".32s" } as CSSProperties}
          >
            Your education journey, beautifully connected — find an{" "}
            <b>FYP supervisor</b> matched to your idea, send proposals with
            your team, and watch your <b>CGPA</b> grow semester by semester.
          </p>
          <div
            className="su-hero-ctas hero-in"
            style={{ "--d": ".5s" } as CSSProperties}
          >
            <Link className="su-btn su-btn-grad" to="/login">
              Sign In to Portal <ArrowRight aria-hidden="true" />
            </Link>
            <Link className="su-btn su-btn-glass" to="/register">
              Register
            </Link>
          </div>
          <div
            className="su-trust hero-in"
            style={{ "--d": ".62s" } as CSSProperties}
          >
            <span>One portal for</span>
            <span>
              <GraduationCap aria-hidden="true" />
              Students
            </span>
            <span>
              <Users aria-hidden="true" />
              Faculty
            </span>
            <span>
              <ShieldCheck aria-hidden="true" />
              Administrators
            </span>
          </div>
        </div>

        <div
          className="su-grad hero-in"
          style={{ "--d": ".45s" } as CSSProperties}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="su-grad-stage">
            <div className="su-grad-glow" aria-hidden="true" />
            <div className="su-grad-blur" aria-hidden="true">
              <img src="/assets/landing/hero-grad-blur.jpg" alt="" />
            </div>
            <div className="su-grad-shadow" aria-hidden="true" />

            <div className="su-grad-frame-wrap">
              <div className="su-grad-frame">
                {CAMPUS_SLIDES.map((slide, idx) => (
                  <img
                    key={slide.src}
                    src={slide.src}
                    alt={slide.alt}
                    loading={idx === 0 ? undefined : "eager"}
                    className={idx === activeSlide ? "is-active" : undefined}
                  />
                ))}
                <div
                  className="su-grad-dots"
                  role="tablist"
                  aria-label="Riphah campus slideshow controls"
                >
                  {CAMPUS_SLIDES.map((slide, idx) => (
                    <button
                      key={slide.src}
                      type="button"
                      role="tab"
                      aria-selected={idx === activeSlide}
                      aria-label={`Show Riphah campus slide ${idx + 1}`}
                      className={idx === activeSlide ? "is-active" : undefined}
                      onClick={() => setActiveSlide(idx)}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="su-grad-word" aria-hidden="true">
              {WORDMARK_LETTERS.map((ch, idx) => (
                <span key={ch + idx} style={{ "--i": idx } as CSSProperties}>
                  {ch}
                </span>
              ))}
            </div>

            <div className="su-grad-figure-wrap">
              <img
                className="su-grad-figure"
                src="/assets/landing/muhammad-hero.png"
                alt="Muhammad wearing a graduation cap and black graduation gown"
              />
            </div>

            <div
              className="su-grad-word su-grad-word-line"
              aria-hidden="true"
            >
              {WORDMARK_LETTERS.map((ch, idx) => (
                <span key={ch + idx} style={{ "--i": idx } as CSSProperties}>
                  {ch}
                </span>
              ))}
            </div>
            <div className="su-grad-rule" aria-hidden="true" />
            <div className="su-grad-chip">
              <GraduationCap aria-hidden="true" />
              Riphah APMS
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
