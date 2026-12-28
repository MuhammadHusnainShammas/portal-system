import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { SHELF_PROGRAMS, type ShelfProgram } from "../../data/riphahLandingData";

interface KnowledgeShelfProps {
  reducedMotion: boolean;
}

function padTwo(n: number): string {
  return (n < 10 ? "0" : "") + n;
}

function renderCircledNote(note: string, circle?: string) {
  if (!circle || !note.includes(circle)) {
    return note;
  }
  const idx = note.indexOf(circle);
  const before = note.slice(0, idx);
  const after = note.slice(idx + circle.length);
  return (
    <>
      {before}
      <span className="su-circled">
        {circle}
        <svg viewBox="0 0 200 44" preserveAspectRatio="none" aria-hidden="true">
          <ellipse
            cx="100"
            cy="22"
            rx="96"
            ry="19"
            transform="rotate(-1.5 100 22)"
          />
        </svg>
      </span>
      {after}
    </>
  );
}

export default function KnowledgeShelf({ reducedMotion }: KnowledgeShelfProps) {
  const shelfRef = useRef<HTMLDivElement | null>(null);
  const openElRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [renderedIndex, setRenderedIndex] = useState<number>(0);
  const [flipDirection, setFlipDirection] = useState<"none" | "next" | "prev">(
    "none"
  );
  const userClosedRef = useRef(false);
  const flippingRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const isOpen = currentIndex > -1;
  const activeProgram: ShelfProgram = SHELF_PROGRAMS[renderedIndex] ?? SHELF_PROGRAMS[0];

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const openBook = useCallback(
    (nextIdx: number, shouldScroll: boolean) => {
      const wasOpen = currentIndex > -1;
      const dir = currentIndex === -1 ? 0 : nextIdx > currentIndex ? 1 : -1;
      userClosedRef.current = false;
      setCurrentIndex(nextIdx);

      if (!wasOpen) {
        setRenderedIndex(nextIdx);
      } else if (
        !reducedMotion &&
        dir !== 0 &&
        !flippingRef.current &&
        window.innerWidth > 640
      ) {
        flippingRef.current = true;
        setFlipDirection(dir > 0 ? "next" : "prev");
        const t1 = window.setTimeout(() => {
          setRenderedIndex(nextIdx);
        }, 430);
        const t2 = window.setTimeout(() => {
          setFlipDirection("none");
          flippingRef.current = false;
        }, 980);
        timersRef.current.push(t1, t2);
      } else {
        setRenderedIndex(nextIdx);
      }

      if (shouldScroll && !wasOpen) {
        const tScroll = window.setTimeout(() => {
          openElRef.current?.scrollIntoView({
            behavior: reducedMotion ? "auto" : "smooth",
            block: "nearest",
          });
        }, 80);
        timersRef.current.push(tScroll);
      }
    },
    [currentIndex, reducedMotion]
  );

  const closeBook = useCallback(() => {
    clearTimers();
    flippingRef.current = false;
    setFlipDirection("none");
    setCurrentIndex(-1);
    userClosedRef.current = true;
    sectionRef.current?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [reducedMotion]);

  // First book auto-opens when the shelf enters viewport
  useEffect(() => {
    const shelfEl = shelfRef.current;
    if (!shelfEl || reducedMotion || !("IntersectionObserver" in window)) return;

    let shelfOpened = false;
    const shelfIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (
            en.isIntersecting &&
            !shelfOpened &&
            !userClosedRef.current &&
            currentIndex === -1
          ) {
            shelfOpened = true;
            const tAuto = window.setTimeout(() => {
              if (!userClosedRef.current) {
                setCurrentIndex((prev) => {
                  if (prev === -1) {
                    setRenderedIndex(0);
                    return 0;
                  }
                  return prev;
                });
              }
            }, 650);
            timersRef.current.push(tAuto);
            shelfIO.disconnect();
          }
        });
      },
      { threshold: 0.35 }
    );
    shelfIO.observe(shelfEl);
    return () => shelfIO.disconnect();
  }, [reducedMotion, currentIndex]);

  // Keyboard navigation
  useEffect(() => {
    if (currentIndex === -1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeBook();
      } else if (e.key === "ArrowRight") {
        openBook((currentIndex + 1) % SHELF_PROGRAMS.length, false);
      } else if (e.key === "ArrowLeft") {
        openBook(
          (currentIndex - 1 + SHELF_PROGRAMS.length) % SHELF_PROGRAMS.length,
          false
        );
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [currentIndex, openBook, closeBook]);

  return (
    <section className="su-section" id="su-shelf" ref={sectionRef}>
      <div className="su-wrap">
        <div className="su-shelf-head">
          <div className="rv">
            <span className="su-label">Explore Programs</span>
            <h2 className="su-h2">
              The Knowledge <em>Shelf</em>
            </h2>
          </div>
          <p className="su-lead rv" style={{ "--d": ".14s" } as CSSProperties}>
            Riphah APMS is for the full university, not one department. Six
            books stand on the shelf — one for each department, from Computer
            Science and Pharmacy to Business Administration, Psychology, English
            and Allied Health. Pull one out to read its subjects, semesters and
            the road to your final year.
          </p>
        </div>

        <div className="rv-slide" style={{ "--d": ".1s" } as CSSProperties}>
          <div className="su-shelf-row">
            <div
              className="su-shelf"
              id="suShelf"
              ref={shelfRef}
              role="listbox"
              aria-label="Six department programs, one book for each department"
            >
              {SHELF_PROGRAMS.map((program, idx) => {
                const selected = idx === currentIndex;
                return (
                  <button
                    key={program.title}
                    type="button"
                    className={`su-book${selected ? " selected" : ""}`}
                    role="option"
                    aria-selected={selected}
                    aria-label={`Open ${program.title} program book`}
                    style={
                      {
                        "--bw": `${program.w}px`,
                        "--bh": `${program.h}px`,
                        "--bc": program.color,
                        "--bt": program.text,
                      } as CSSProperties
                    }
                    onClick={() => openBook(idx, true)}
                  >
                    <span className="su-book-cover">
                      <span className="vol">Vol. {idx + 1}</span>
                      <span className="ttl">{program.title}</span>
                      <span className="dept">{program.dept}</span>
                      <span className="deg">{program.code}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="su-shelf-plank" />
            <div className="su-shelf-shadow" />
          </div>
        </div>
        <p className="su-shelf-hint">
          Click a book to open it · Use ← → keys to browse
        </p>

        <div
          className={`su-open${isOpen ? " show" : ""}`}
          id="suOpen"
          ref={openElRef}
          aria-live="polite"
        >
          <div className="su-spread-wrap">
            <div className="su-spread" id="suSpread">
              <div className="su-page left" id="suPageLeft">
                <span className="chap">
                  Chapter {padTwo(renderedIndex + 1)} · {activeProgram.dept}
                </span>
                <h3>{activeProgram.title}</h3>
                <p className="byline">
                  a degree in {activeProgram.semesters} semesters
                </p>
                <dl className="facts">
                  <div>
                    <dt>Degree</dt>
                    <dd>{activeProgram.degree}</dd>
                  </div>
                  <div>
                    <dt>Duration</dt>
                    <dd>
                      {activeProgram.years} · {activeProgram.semesters} semesters
                    </dd>
                  </div>
                  <div>
                    <dt>Credit Hours</dt>
                    <dd>{activeProgram.credits}</dd>
                  </div>
                  <div>
                    <dt>Department</dt>
                    <dd>{activeProgram.dept}</dd>
                  </div>
                </dl>
                <p className="note">
                  {renderCircledNote(activeProgram.note, activeProgram.circle)}
                </p>
                <span className="pnum">— {padTwo(renderedIndex * 2 + 1)} —</span>
              </div>

              <div className="su-page right" id="suPageRight">
                <span className="chap">Key Subjects</span>
                <ol className="subjects">
                  {activeProgram.subjects.map((subject) => (
                    <li key={subject}>{subject}</li>
                  ))}
                </ol>
                <p className="note">
                  {activeProgram.closing ? (
                    activeProgram.closing
                  ) : (
                    <>
                      Plus electives, labs and a{" "}
                      <span className="su-mark">final year project</span> in your
                      last two semesters.
                    </>
                  )}
                </p>
                <span className="pnum">— {padTwo(renderedIndex * 2 + 2)} —</span>
              </div>

              <div
                className={`su-leaf${
                  flipDirection === "next"
                    ? " flip-next"
                    : flipDirection === "prev"
                      ? " flip-prev"
                      : ""
                }`}
                id="suLeaf"
              />
            </div>
          </div>

          <div className="su-open-copy">
            <span className="su-label" id="suOpenLabel">
              Program · {activeProgram.dept}
            </span>
            <h3 id="suOpenTitle">{activeProgram.title}</h3>
            <p id="suOpenDesc">{activeProgram.desc}</p>
            <div className="su-open-meta">
              <div>
                <b id="suOpenSem">{activeProgram.semesters}</b>
                <small>Semesters</small>
              </div>
              <div>
                <b id="suOpenCh">{activeProgram.credits}</b>
                <small>Credit Hours</small>
              </div>
              <div>
                <b id="suOpenYears">{activeProgram.years}</b>
                <small>Duration</small>
              </div>
            </div>
            <Link className="su-btn su-btn-navy" id="suSchemeBtn" to="/login">
              View Scheme of Studies <ArrowRight aria-hidden="true" />
            </Link>
            <div className="su-open-nav">
              <button
                className="su-arrow"
                type="button"
                id="suPrev"
                aria-label="Previous program"
                onClick={() =>
                  openBook(
                    ((currentIndex > -1 ? currentIndex : 0) -
                      1 +
                      SHELF_PROGRAMS.length) %
                      SHELF_PROGRAMS.length,
                    false
                  )
                }
              >
                <ArrowLeft aria-hidden="true" />
              </button>
              <span className="su-counter" id="suCounter">
                {padTwo((currentIndex > -1 ? currentIndex : renderedIndex) + 1)} /{" "}
                {padTwo(SHELF_PROGRAMS.length)}
              </span>
              <button
                className="su-arrow"
                type="button"
                id="suNext"
                aria-label="Next program"
                onClick={() =>
                  openBook(
                    ((currentIndex > -1 ? currentIndex : 0) + 1) %
                      SHELF_PROGRAMS.length,
                    false
                  )
                }
              >
                <ArrowRight aria-hidden="true" />
              </button>
              <button
                className="su-close-book"
                type="button"
                id="suCloseBook"
                onClick={closeBook}
              >
                <X aria-hidden="true" /> Close book
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
