import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  SPECIMENS,
  SCENARIOS,
  ECOSYSTEM_GROUPS,
  specimen,
} from "@/lib/ecosystem/registry";
import Specimen from "./Specimen";
import Icon from "@/components/Icon";
export default function FieldGuide({ initialId }) {
  const detailHeading = useRef(null);
  const [filter, setFilter] = useState("all"),
    [query, setQuery] = useState(""),
    [selected, setSelected] = useState(initialId || "anglerfish"),
    [scenario, setScenario] = useState(0);
  const [related, setRelated] = useState({ state: "idle", items: [] });
  const item = specimen(selected),
    current = SCENARIOS[scenario];
  const matchingRelated =
    related.id === selected ? related : { state: "loading", items: [] };
  function choose(id) {
    setSelected(id);
    requestAnimationFrame(() => {
      detailHeading.current?.focus({ preventScroll: true });
      detailHeading.current?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
    });
  }
  const visible = SPECIMENS.filter(
    (s) =>
      (filter === "all" || s.group === filter) &&
      `${s.name} ${s.category}`.toLowerCase().includes(query.toLowerCase()),
  );
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/search?ecosystem=" + encodeURIComponent(selected), {
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error("unavailable");
        return r.json();
      })
      .then((data) =>
        setRelated({
          id: selected,
          state: "ready",
          items: Array.isArray(data.results) ? data.results : [],
        }),
      )
      .catch((e) => {
        if (e.name !== "AbortError")
          setRelated({ id: selected, state: "unavailable", items: [] });
      });
    return () => controller.abort();
  }, [selected]);
  return (
    <>
      <header className="ecosystem-heading shell">
        <div>
          <h1>
            Security has
            <br />
            an <em>ecosystem.</em>
          </h1>
          <p>
            Twenty-four natural behaviours. Twenty-four ways to examine a
            security concept. A field guide for the ideas behind the technical
            work.
          </p>
        </div>
        <div className="ecosystem-intro">
          <p>
            These are NEON’s own supplementary metaphors. They are not MITRE
            ATT&CK, CWE, CVSS or official industry classifications.
          </p>
          <p>
            One animal can relate to many others. Use the terminology; keep the
            context.
          </p>
        </div>
      </header>
      <section
        className="shell specimen-collection"
        aria-labelledby="specimen-heading"
      >
        <div className="guide-controls">
          <h2 id="specimen-heading">The specimen index</h2>
          <label>
            Find a specimen
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Animal or security concept"
            />
          </label>
        </div>
        <div
          className="ecosystem-filters"
          role="group"
          aria-label="Filter specimens"
        >
          <button
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            All specimens
          </button>
          {Object.entries(ECOSYSTEM_GROUPS).map(([key, label]) => (
            <button
              key={key}
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="guide-result" role="status">
          {visible.length} specimens shown
        </p>
        <div className="specimen-grid">
          {visible.map((s) => (
            <button
              key={s.id}
              className="specimen-choice"
              aria-pressed={selected === s.id}
              onClick={() => choose(s.id)}
            >
              <Specimen id={s.id} decorative />
              <span className="specimen-name">{s.name}</span>
              <strong>{s.category}</strong>
              <small>{ECOSYSTEM_GROUPS[s.group]}</small>
            </button>
          ))}
        </div>
        {visible.length === 0 && (
          <div className="empty-state">
            <h3>No specimens match.</h3>
            <button
              className="button button-outline"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Reset search and filters
            </button>
          </div>
        )}
      </section>
      <section
        className="shell specimen-detail"
        aria-labelledby="specimen-detail-title"
        aria-live="polite"
      >
        <div className="specimen-detail-art">
          <Specimen id={selected} />
          <Link href={`/ecosystem/${selected}`} className="text-link">
            Specimen permalink <Icon name="diagonal" size={15} />
          </Link>
        </div>
        <div>
          <p className="specimen-name">
            {item.name} / {ECOSYSTEM_GROUPS[item.group]}
          </p>
          <h2 ref={detailHeading} tabIndex={-1} id="specimen-detail-title">
            {item.category}
          </h2>
          <h3>In nature</h3>
          <p>{item.naturalBehaviour}</p>
          <h3>The security metaphor</h3>
          <p>{item.metaphor}</p>
          <h3>Illustrative scenario</h3>
          <p>{item.scenarios[0]}</p>
          <h3>Verify and defend</h3>
          <p>{item.guidance}</p>
          <div className="specimen-concepts">
            {item.concepts.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
          <p className="guide-caveat">
            Illustrative education, not a finding or evidence of an actual
            incident.
          </p>
        </div>
      </section>
      <section
        className="shell ecosystem-scenarios"
        aria-labelledby="scenario-title"
      >
        <div className="section-heading">
          <h2 id="scenario-title">Follow a relationship.</h2>
          <p>Three starting points, not an exhaustive or exclusive mapping.</p>
        </div>
        <div
          className="ecosystem-filters"
          role="group"
          aria-label="Example scenario"
        >
          {SCENARIOS.map((c, i) => (
            <button
              key={c.name}
              aria-pressed={scenario === i}
              onClick={() => setScenario(i)}
            >
              {c.name}
            </button>
          ))}
        </div>
        <ol className="scenario-path">
          {current.steps.map((step) => (
            <li key={step.id}>
              <button onClick={() => choose(step.id)}>
                <Specimen id={step.id} compact decorative />
                <span>{step.role}</span>
                <strong>{step.category}</strong>
              </button>
              <p>{step.example}</p>
            </li>
          ))}
        </ol>
        <div className="scenario-verification">
          <h3>Check the outcome</h3>
          <p>{current.check}</p>
        </div>
      </section>
      <section className="shell ecosystem-related">
        <h2>Published work with this classification</h2>
        {matchingRelated.state === "ready" &&
        matchingRelated.items.length > 0 ? (
          <ul>
            {matchingRelated.items.map((r) => (
              <li key={`${r.type}-${r.slug}`}>
                <Link
                  href={
                    r.url ||
                    `${r.type === "reports" ? "/reports" : r.type === "notes" ? "/notes" : "/writeups"}/${r.slug}`
                  }
                >
                  {r.title}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            {matchingRelated.state === "loading"
              ? "Checking published links…"
              : matchingRelated.state === "unavailable"
                ? "Published links are temporarily unavailable. Please try again later."
                : "No published work is currently linked to this specimen."}
          </p>
        )}
        <p>
          Only explicit, author-selected classifications are used. Private
          working reports and drafts are excluded.
        </p>
      </section>
    </>
  );
}
