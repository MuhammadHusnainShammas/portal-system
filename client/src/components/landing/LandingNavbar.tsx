import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { href: "#su-about", label: "About" },
  { href: "#su-shelf", label: "Academics" },
  { href: "#su-journey", label: "FYP Supervisors" },
  { href: "#su-campus", label: "Campus Life" },
];

export default function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let ticking = false;
    const updateScroll = () => {
      setScrolled((window.scrollY || 0) > 30);
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateScroll);
      }
    };
    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateScroll);
    };
  }, []);

  return (
    <header className={`su-head${scrolled ? " scrolled" : ""}`} id="suHead">
      <div className="su-wrap su-bar">
        <a className="su-wordmark" href="#su-top" aria-label="Riphah APMS home">
          Riphah <span className="wm-i">APMS</span>
          <small>Academic Portal</small>
        </a>

        <nav className="su-nav" aria-label="Landing">
          {NAV_LINKS.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="su-head-actions">
          <Link className="su-signin" to="/login">
            Sign In
          </Link>
          <Link className="su-btn su-btn-grad su-register" to="/register">
            Register
          </Link>
          <button
            className="su-burger"
            id="suBurger"
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      <nav
        className={`su-mobile-nav${mobileOpen ? " open" : ""}`}
        id="suMobileNav"
        aria-label="Mobile"
      >
        {NAV_LINKS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
          >
            {item.label} <span aria-hidden="true">→</span>
          </a>
        ))}
        <div className="su-mobile-cta">
          <Link
            className="su-btn su-btn-glass"
            to="/login"
            onClick={() => setMobileOpen(false)}
          >
            Sign In
          </Link>
          <Link
            className="su-btn su-btn-grad"
            to="/register"
            onClick={() => setMobileOpen(false)}
          >
            Register
          </Link>
        </div>
      </nav>
    </header>
  );
}
