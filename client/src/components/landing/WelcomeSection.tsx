import { type CSSProperties, useEffect, useState } from "react";
import { GraduationCap, MapPin } from "lucide-react";
import { CAMPUS_SLIDES, MARQUEE_ITEMS } from "../../data/riphahLandingData";

interface WelcomeSectionProps {
  reducedMotion: boolean;
}

export default function WelcomeSection({ reducedMotion }: WelcomeSectionProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reducedMotion || CAMPUS_SLIDES.length < 2) return;
    const timer = window.setInterval(() => {
      if (!paused && !document.hidden) {
        setActiveSlide((prev) => (prev + 1) % CAMPUS_SLIDES.length);
      }
    }, 4200);
    return () => window.clearInterval(timer);
  }, [paused, reducedMotion]);

  return (
    <>
      <div className="su-marquee" aria-hidden="true">
        <div className="su-marquee-track" id="suMarqueeTrack">
          {[0, 1].map((dup) => (
            <div className="su-marquee-set" key={dup}>
              {MARQUEE_ITEMS.map((item) => (
                <span key={item} style={{ display: "contents" }}>
                  <span>{item}</span>
                  <i />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section className="su-section su-campus-band">
        <div className="su-wrap su-campus-grid">
          <div className="su-campus-copy rv">
            <span className="su-label">Welcome to Riphah APMS</span>
            <h2 className="su-h2">
              Riphah APMS —{" "}
              <em>Academic Portal &amp; Project Management System</em>
            </h2>
            <p className="su-lead">
              <em>Learning today, leading tomorrow.</em> One unified portal for
              students, faculty and administrators — your whole university life,
              beautifully connected in a single place.
            </p>
            <div className="su-campus-locs">
              <span>
                <MapPin aria-hidden="true" />
                Islamabad
              </span>
              <span>
                <MapPin aria-hidden="true" />
                Lahore
              </span>
              <span>
                <MapPin aria-hidden="true" />
                Faisalabad
              </span>
            </div>
          </div>

          <div
            className="su-campus-visual rv"
            style={{ "--d": ".14s" } as CSSProperties}
          >
            <div className="su-campus-inner">
              <div className="su-campus-shape" aria-hidden="true" />
              <div className="su-campus-ring" aria-hidden="true" />
              <div
                className="su-campus-frame"
                id="suCampusFrame"
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
              >
                {CAMPUS_SLIDES.map((slide, index) => (
                  <img
                    key={slide.src}
                    src={slide.src}
                    alt={slide.alt}
                    loading={index === 0 ? undefined : "lazy"}
                    className={index === activeSlide ? "is-active" : undefined}
                  />
                ))}
                <div className="su-campus-caption">
                  <small>Riphah Campus</small>
                  <b>Learning today, leading tomorrow</b>
                </div>
                <div className="su-campus-dots" aria-label="Campus photo slides">
                  {CAMPUS_SLIDES.map((slide, index) => (
                    <button
                      key={slide.src}
                      type="button"
                      aria-label={`View campus slide ${index + 1}`}
                      className={index === activeSlide ? "is-active" : undefined}
                      onClick={() => setActiveSlide(index)}
                    />
                  ))}
                </div>
              </div>
              <div className="su-campus-chip">
                <span className="ic">
                  <GraduationCap aria-hidden="true" />
                </span>
                <span>
                  <b>One Unified Portal</b>
                  <small>Students · Faculty · Admin</small>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
