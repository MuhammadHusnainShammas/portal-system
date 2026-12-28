import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, Facebook, Instagram, Linkedin, Youtube } from "lucide-react";

interface LandingFooterProps {
  onShowToast: (msg: string) => void;
  showTop: boolean;
  onScrollTop: () => void;
}

export default function LandingFooter({
  onShowToast,
  showTop,
  onScrollTop,
}: LandingFooterProps) {
  return (
    <>
      <footer className="su-footer">
        <div className="su-wrap su-footer-main">
          <div className="su-footer-grid">
            <div className="su-footer-brand">
              <a className="su-footer-logo" href="#su-top">
                Riphah <span>APMS</span>
              </a>
              <span className="su-footer-sub">Academic Portal</span>
              <p className="su-footer-tag">
                One portal for the whole education journey — from admission to
                graduation.
              </p>
              <div className="su-social">
                <button
                  type="button"
                  aria-label="Facebook"
                  onClick={() =>
                    onShowToast(
                      "Riphah APMS on Facebook — page opens with the live portal."
                    )
                  }
                >
                  <Facebook aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Instagram"
                  onClick={() =>
                    onShowToast(
                      "Riphah APMS on Instagram — page opens with the live portal."
                    )
                  }
                >
                  <Instagram aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="LinkedIn"
                  onClick={() =>
                    onShowToast(
                      "Riphah APMS on LinkedIn — page opens with the live portal."
                    )
                  }
                >
                  <Linkedin aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="YouTube"
                  onClick={() =>
                    onShowToast(
                      "Riphah APMS on YouTube — channel opens with the live portal."
                    )
                  }
                >
                  <Youtube aria-hidden="true" />
                </button>
              </div>
            </div>

            <nav className="su-fcol" aria-label="Portal">
              <h4>Portal</h4>
              <Link to="/login">Sign In</Link>
              <Link to="/register">Register</Link>
              <a href="#su-journey">FYP Supervisors</a>
              <Link to="/login">CGPA Tracking</Link>
            </nav>

            <nav className="su-fcol" aria-label="University">
              <h4>University</h4>
              <a href="#su-about">About</a>
              <a href="#su-shelf">Academics</a>
              <a href="#su-campus">Campus Life</a>
            </nav>

            <nav className="su-fcol" aria-label="Resources">
              <h4>Resources</h4>
              <a href="#su-shelf">Knowledge Shelf</a>
              <a href="#su-journey">Education Ka Safar</a>
              <Link to="/login">Student Portal</Link>
            </nav>

            <nav className="su-fcol" aria-label="Legal">
              <h4>Legal</h4>
              <button
                type="button"
                onClick={() =>
                  onShowToast(
                    "The privacy policy will be published with the live portal."
                  )
                }
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() =>
                  onShowToast(
                    "Terms of use will be published with the live portal."
                  )
                }
              >
                Terms of Use
              </button>
              <button
                type="button"
                onClick={() =>
                  onShowToast(
                    "Cookie details will be published with the live portal."
                  )
                }
              >
                Cookies
              </button>
            </nav>
          </div>
        </div>

        <div className="su-scene" aria-hidden="true">
          <svg
            viewBox="0 0 1440 340"
            preserveAspectRatio="xMidYMax slice"
            focusable="false"
          >
            <defs>
              <radialGradient id="suSun" cx=".5" cy=".5" r=".5">
                <stop offset="0" stopColor="#FFE9B8" />
                <stop offset=".65" stopColor="#F7C873" />
                <stop offset="1" stopColor="#EFA94E" />
              </radialGradient>
            </defs>
            <g fill="#E3C078">
              <circle className="tw" cx="180" cy="52" r="2.4" />
              <circle
                className="tw"
                style={{ animationDelay: "-1.2s" } as CSSProperties}
                cx="420"
                cy="34"
                r="2"
              />
              <circle
                className="tw"
                style={{ animationDelay: "-2.1s" } as CSSProperties}
                cx="980"
                cy="44"
                r="2.4"
              />
              <circle
                className="tw"
                style={{ animationDelay: "-.6s" } as CSSProperties}
                cx="1240"
                cy="66"
                r="2"
              />
              <circle
                className="tw"
                style={{ animationDelay: "-1.7s" } as CSSProperties}
                cx="80"
                cy="110"
                r="1.8"
              />
              <circle
                className="tw"
                style={{ animationDelay: "-2.6s" } as CSSProperties}
                cx="1360"
                cy="104"
                r="1.8"
              />
            </g>
            <g transform="translate(255 118)">
              <g className="cloud" fill="#E8C9A8" opacity=".5">
                <ellipse cx="0" cy="0" rx="105" ry="17" />
                <ellipse cx="58" cy="-13" rx="66" ry="14" />
              </g>
            </g>
            <g transform="translate(1085 96)">
              <g className="cloud c2" fill="#E8C9A8" opacity=".48">
                <ellipse cx="0" cy="0" rx="118" ry="16" />
                <ellipse cx="-52" cy="-12" rx="58" ry="12" />
              </g>
            </g>
            <g transform="translate(865 158)">
              <g className="cloud c3" fill="#E8C9A8" opacity=".45">
                <ellipse cx="0" cy="0" rx="66" ry="11" />
              </g>
            </g>
            <g
              fill="none"
              stroke="#16283F"
              strokeWidth="3"
              strokeLinecap="round"
            >
              <g transform="translate(478 128)">
                <path className="bird" d="M0 0 Q7 -7 14 0 Q21 -7 28 0" />
              </g>
              <g transform="translate(548 106)">
                <path className="bird b2" d="M0 0 Q6 -6 12 0 Q18 -6 24 0" />
              </g>
              <g transform="translate(918 140)">
                <path className="bird b3" d="M0 0 Q7 -7 14 0 Q21 -7 28 0" />
              </g>
            </g>
            <g className="sun">
              <circle className="sun-glow" cx="720" cy="272" r="92" fill="#F7C873" />
              <circle cx="720" cy="272" r="57" fill="url(#suSun)" />
            </g>
            <polygon points="0,302 190,238 360,302" fill="#4A5A72" opacity=".8" />
            <polygon
              points="1080,302 1255,238 1440,302"
              fill="#4A5A72"
              opacity=".8"
            />
            <polygon points="240,302 525,222 800,302" fill="#3E5069" opacity=".85" />
            <polygon
              points="640,302 915,222 1200,302"
              fill="#3E5069"
              opacity=".85"
            />
            <g fill="#1B2D47">
              <rect x="0" y="242" width="70" height="60" />
              <rect x="78" y="222" width="52" height="80" />
              <rect x="138" y="252" width="46" height="50" />
              <rect x="192" y="214" width="58" height="88" />
              <rect x="258" y="238" width="62" height="64" />
              <rect x="328" y="228" width="52" height="74" />
              <rect x="388" y="254" width="74" height="48" />
              <rect x="470" y="236" width="54" height="66" />
              <rect x="916" y="236" width="54" height="66" />
              <rect x="978" y="254" width="74" height="48" />
              <rect x="1060" y="228" width="52" height="74" />
              <rect x="1120" y="238" width="62" height="64" />
              <rect x="1190" y="214" width="58" height="88" />
              <rect x="1256" y="252" width="46" height="50" />
              <rect x="1310" y="222" width="52" height="80" />
              <rect x="1370" y="242" width="70" height="60" />
            </g>
            <g fill="#FFE3A3">
              <rect className="win" x="92" y="240" width="8" height="10" />
              <rect
                className="win"
                style={{ animationDelay: "-1.4s" } as CSSProperties}
                x="106"
                y="264"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-2.6s" } as CSSProperties}
                x="152"
                y="268"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-.8s" } as CSSProperties}
                x="212"
                y="232"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-3.2s" } as CSSProperties}
                x="228"
                y="258"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-1.9s" } as CSSProperties}
                x="282"
                y="256"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-2.2s" } as CSSProperties}
                x="346"
                y="246"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-.4s" } as CSSProperties}
                x="488"
                y="254"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-2.9s" } as CSSProperties}
                x="934"
                y="254"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-1.1s" } as CSSProperties}
                x="1078"
                y="246"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-3.6s" } as CSSProperties}
                x="1144"
                y="256"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-.9s" } as CSSProperties}
                x="1210"
                y="232"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-2s" } as CSSProperties}
                x="1270"
                y="268"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-1.6s" } as CSSProperties}
                x="1326"
                y="240"
                width="8"
                height="10"
              />
              <rect
                className="win"
                style={{ animationDelay: "-3s" } as CSSProperties}
                x="1396"
                y="260"
                width="8"
                height="10"
              />
            </g>
            <path d="M0 304 Q360 284 720 302 T1440 304 V340 H0 Z" fill="#16283F" />
            <g
              stroke="#E3C078"
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity=".8"
            >
              <line x1="118" y1="308" x2="242" y2="308" />
              <line x1="330" y1="312" x2="478" y2="312" />
              <line x1="962" y1="312" x2="1110" y2="312" />
              <line x1="1198" y1="308" x2="1322" y2="308" />
            </g>
            <polygon points="662,300 778,300 1024,340 416,340" fill="#0E1D31" />
            <g stroke="#E3C078" strokeWidth="2.5">
              <line x1="662" y1="300" x2="416" y2="340" />
              <line x1="778" y1="300" x2="1024" y2="340" />
            </g>
            <line
              className="road-dash"
              x1="720"
              y1="303"
              x2="720"
              y2="340"
              stroke="#FFD98A"
              strokeWidth="4"
              strokeDasharray="6 7"
              strokeLinecap="round"
            />
            <g fill="#0A1626">
              <g transform="translate(700 316)">
                <g className="walker">
                  <circle cx="0" cy="-16" r="4.2" />
                  <path d="M0-12 L-3 2 L-6 10 L-2.5 10 L0 3 L3 10 L6.5 10 L3 1 L7-4 L5-6 L1-2 L-1-6 L-6-3 L-4.5-1 L-1-3 Z" />
                </g>
              </g>
              <g transform="translate(740 318) scale(.92)">
                <g className="walker w2">
                  <circle cx="0" cy="-16" r="4.2" />
                  <path d="M0-12 L-3 2 L-6 10 L-2.5 10 L0 3 L3 10 L6.5 10 L3 1 L7-4 L5-6 L1-2 L-1-6 L-6-3 L-4.5-1 L-1-3 Z" />
                </g>
              </g>
            </g>
          </svg>
        </div>

        <div className="su-footer-bar">
          <div className="su-wrap">
            <span>
              © 2026 <b>Riphah APMS</b> — Academic Portal &amp; Project
              Management System
            </span>
            <span>
              Riphah APMS is a student FYP portal · <b>Built by Muhammad</b>
            </span>
            <span className="cities">Islamabad · Lahore · Faisalabad</span>
          </div>
        </div>
      </footer>

      <button
        className={`su-top${showTop ? " show" : ""}`}
        id="suTop"
        type="button"
        aria-label="Back to top"
        onClick={onScrollTop}
      >
        <ArrowUp aria-hidden="true" />
      </button>
    </>
  );
}
