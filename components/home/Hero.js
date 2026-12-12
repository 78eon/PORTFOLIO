import Link from "next/link";
import Icon from "@/components/Icon";
import Specimen from "@/components/ecosystem/Specimen";
export default function Hero({ showArtwork = true }) {
  return (
    <section
      className={`hero ecosystem-hero ${showArtwork ? "" : "without-specimen"}`}
      aria-labelledby="hero-heading"
    >
      <div className="shell ecosystem-hero-grid">
        <div className="ecosystem-hero-copy">
          <h1 id="hero-heading">
            The anatomy
            <br />
            of <em>security.</em>
          </h1>
          <p className="hero-description">
            An independent cybersecurity laboratory.
            <br />
            Investigate the system. Question the boundary.
            <br />
            Document what the evidence supports.
          </p>
          <div className="hero-actions">
            <Link href="/labs" className="button button-primary">
              Explore the labs <Icon name="diagonal" size={16} />
            </Link>
            <Link href="/reports" className="text-link">
              Read the assessments <Icon name="diagonal" size={16} />
            </Link>
          </div>
        </div>
        {showArtwork && (
          <figure className="ecosystem-hero-specimen">
            <Specimen id="raven" priority />
            <figcaption>
              <span>Raven</span>
              <span>Threat reporting</span>
              <Link
                href="/ecosystem/raven"
                aria-label="Explore the raven threat-reporting metaphor"
              >
                <Icon name="diagonal" size={18} />
              </Link>
            </figcaption>
          </figure>
        )}
        <div className="ecosystem-hero-note">
          <span>Observe. Understand. Defend.</span>
          <p>
            Security labs, assessments and field notes — with scope, method and
            context intact.
          </p>
        </div>
      </div>
      <div className="shell hero-colophon">
        <span>NEON — The Anatomy of Security</span>
        <Link href="/ecosystem">
          Discover the cybersecurity ecosystem{" "}
          <Icon name="diagonal" size={14} />
        </Link>
      </div>
    </section>
  );
}
