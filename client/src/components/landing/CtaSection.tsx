import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export default function CtaSection() {
  return (
    <section className="su-cta">
      <div className="rv-slide">
        <h2>
          Start Building Your <span>Future</span> Today.
        </h2>
        <p>
          Supervisors, proposals, grades and your whole project team — sign in
          and pick up your journey right where you left off.
        </p>
        <div className="su-cta-btns">
          <Link className="su-btn su-btn-grad" to="/login">
            Sign In to Portal <ArrowRight aria-hidden="true" />
          </Link>
          <Link className="su-btn su-btn-outline" to="/register">
            Register
          </Link>
        </div>
      </div>
    </section>
  );
}
