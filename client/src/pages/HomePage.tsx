import { useCallback, useEffect, useRef, useState } from "react";
import "../components/landing/landing.css";
import LandingNavbar from "../components/landing/LandingNavbar";
import HeroSection from "../components/landing/HeroSection";
import WelcomeSection from "../components/landing/WelcomeSection";
import KnowledgeShelf from "../components/landing/KnowledgeShelf";
import SixPillarsSection from "../components/landing/SixPillarsSection";
import StatsBandSection from "../components/landing/StatsBandSection";
import JourneyOrbit from "../components/landing/JourneyOrbit";
import LifeGallerySection from "../components/landing/LifeGallerySection";
import CtaSection from "../components/landing/CtaSection";
import LandingFooter from "../components/landing/LandingFooter";

export function HomePage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const [showTop, setShowTop] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Scroll reveals for .rv, .rv-slide, .su-pillars, .su-stats
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const revealEls = root.querySelectorAll(
      ".rv, .rv-slide, .su-pillars, .su-stats"
    );

    if (reducedMotion || !("IntersectionObserver" in window)) {
      revealEls.forEach((el) => el.classList.add("in"));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          en.target.classList.add("in");
          io.unobserve(en.target);
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -2% 0px" }
    );
    revealEls.forEach((el) => io.observe(el));

    return () => io.disconnect();
  }, [reducedMotion]);

  // Back-to-top button visibility on scroll
  useEffect(() => {
    let ticking = false;
    const updateTop = () => {
      setShowTop((window.scrollY || 0) > 700);
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateTop);
      }
    };
    updateTop();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleShowToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 3600);
  }, []);

  const handleScrollTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  }, [reducedMotion]);

  return (
    <div id="landing" className="riphah-landing" ref={rootRef}>
      <LandingNavbar />
      <main>
        <HeroSection />
        <WelcomeSection reducedMotion={reducedMotion} />
        <KnowledgeShelf reducedMotion={reducedMotion} />
        <SixPillarsSection />
        <StatsBandSection reducedMotion={reducedMotion} />
        <JourneyOrbit reducedMotion={reducedMotion} />
        <LifeGallerySection reducedMotion={reducedMotion} />
        <CtaSection />
      </main>
      <LandingFooter
        onShowToast={handleShowToast}
        showTop={showTop}
        onScrollTop={handleScrollTop}
      />
      <div
        className={`su-toast${toastVisible ? " show" : ""}`}
        id="suToast"
        role="status"
      >
        {toastMsg}
      </div>
    </div>
  );
}

export default HomePage;
