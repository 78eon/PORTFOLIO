import { SPECIMENS } from "@/lib/ecosystem/registry";
import EcosystemMarks from "@/components/ecosystem/EcosystemMarks";
import PublicFrame from "@/components/layout/PublicFrame";
import { humanLabel } from "@/lib/content/presentation";
import Icon from "@/components/Icon";
import Head from "next/head";
import Link from "next/link";
import { publicPage } from "@/lib/publicPage";
import { publicSearch, searchInput } from "@/server/publicSearch";
export const getServerSideProps = publicPage(async ({ query }) => {
  const filters = searchInput(query);
  const data = await publicSearch(filters);
  return { props: JSON.parse(JSON.stringify({ ...data, filters })) };
});
export default function Labs({
  results = [],
  filters = {},
  has_more,
  offset = 0,
  unavailable,
}) {
  return (
    <PublicFrame className="catalogue-page">
      <Head>
        <title>Labs &amp; Field Work — NEON</title>
        <meta
          name="description"
          content="Published cybersecurity laboratories, assessment reports and technical Field Notes."
        />
      </Head>
      <header className="archive-heading shell">
        <h1>
          Field work.
          <br />
          <span>Documented.</span>
        </h1>
        <p>
          Security laboratories, published assessments and technical notes.
          Search the evidence, follow a topic, or start with a question.
        </p>
      </header>
      <div className="shell catalogue-layout">
        <form
          method="get"
          className="catalogue-search"
          aria-label="Search published content"
        >
          <label>
            Search
            <input
              name="q"
              type="search"
              maxLength={100}
              placeholder="Title or summary"
              defaultValue={filters.q || ""}
            />
          </label>
          <label>
            Content type
            <select name="type" defaultValue={filters.type || ""}>
              <option value="">All published content</option>
              <option value="labs">Labs and writeups</option>
              <option value="reports">Reports</option>
              <option value="notes">Field Notes</option>
            </select>
          </label>
          <label>
            Category
            <input
              name="category"
              maxLength={100}
              defaultValue={filters.category || ""}
            />
          </label>
          <label>
            Tag / tool
            <input
              name="tag"
              maxLength={100}
              defaultValue={filters.tag || ""}
            />
          </label>
          <label>
            Optional NEON classification
            <select name="ecosystem" defaultValue={filters.ecosystem || ""}>
              <option value="">All classifications and unclassified</option>
              {SPECIMENS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.category} — {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="catalogue-actions">
            <button className="button button-primary" type="submit">
              Search
            </button>
            <Link className="text-link" href="/labs">
              Reset filters
            </Link>
          </div>
          <p>Published material only. Private drafts are excluded.</p>
        </form>
        <div className="catalogue-results">
          {unavailable ? (
            <div className="empty-state">
              <h2>Content temporarily unavailable.</h2>
              <p>Please try again shortly.</p>
            </div>
          ) : results.length ? (
            <>
              <p className="results-caption">
                {results.length} {results.length === 1 ? "result" : "results"}{" "}
                on this page
              </p>
              {results.map((row) => (
                <article key={row.type + row.slug} className="journal-entry">
                  <div className="entry-kind">
                    <span>
                      {row.type === "labs"
                        ? "Laboratory"
                        : row.type === "notes"
                          ? "Field Note"
                          : "Report"}
                    </span>
                    <span>{humanLabel(row.category || row.report_type)}</span>
                  </div>
                  <div>
                    <h2>
                      <Link
                        href={`/${row.type === "labs" ? "writeups" : row.type}/${row.slug}`}
                      >
                        {row.title}
                      </Link>
                    </h2>
                    <p>{row.summary}</p>
                    <EcosystemMarks ids={row.ecosystem_ids} compact />
                  </div>
                  <Icon name="diagonal" size={18} />
                </article>
              ))}
            </>
          ) : (
            <div className="empty-state">
              <h2>No published content matches.</h2>
              <p>
                Try a broader title, change the content type or reset the
                filters. New material appears here only when published.
              </p>
              <Link className="text-link" href="/labs">
                Reset filters
              </Link>
            </div>
          )}
          {has_more && (
            <Link
              className="button button-outline"
              href={{
                pathname: "/labs",
                query: { ...filters, offset: offset + 20 },
              }}
            >
              Next results
            </Link>
          )}
        </div>
      </div>
    </PublicFrame>
  );
}
