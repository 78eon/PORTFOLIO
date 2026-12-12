import Head from "next/head";
import { useState } from "react";
import db from "@/lib/db";
import { uuid } from "@/lib/api/validation";
import { checkAuth } from "@/lib/authGuard";
import { publicPage } from "@/lib/publicPage";
import { presentReport } from "@/server/reportPresentation";
import ReportView from "@/components/reports/ReportView";
export const getServerSideProps = publicPage(async ({ req, res, params }) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (!(await checkAuth(req, { throwOnUnavailable: true })))
    return { redirect: { destination: "/login", permanent: false } };
  try {
    uuid(params.id);
  } catch {
    return { notFound: true };
  }
  const row = (await db.query("SELECT * FROM reports WHERE id=$1", [params.id]))
    .rows[0];
  if (!row) return { notFound: true };
  return {
    props: JSON.parse(
      JSON.stringify({
        working: presentReport({
          id: row.id,
          classification:
            row.classification === "restricted"
              ? "Restricted working content"
              : "Private working content",
          edition: "Private working preview",
          title: row.title,
          report_type: row.report_type,
          sections: row.sections,
          ecosystem_ids: row.ecosystem_ids,
          findings: row.findings,
          preview: true,
        }),
        edition: presentReport({
          id: row.id,
          edition: "Public edition preview",
          title: row.public_title || "Untitled public edition",
          summary: row.public_summary,
          report_type: row.report_type,
          sections: row.public_sections,
          ecosystem_ids: row.public_ecosystem_ids,
          findings: row.public_findings,
          preview: true,
        }),
      }),
    ),
  };
});
export default function Preview({ working, edition, unavailable }) {
  const [publicEdition, setPublicEdition] = useState(false);
  return (
    <main id="main-content">
      <Head>
        <title>Authenticated preview — NEON</title>
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      {unavailable ? (
        <p>Preview temporarily unavailable.</p>
      ) : (
        <>
          <div className="preview-toolbar print:hidden">
            <label>
              <input
                type="checkbox"
                checked={publicEdition}
                onChange={(e) => setPublicEdition(e.target.checked)}
              />{" "}
              Preview public edition
            </label>
            <button
              type="button"
              className="ml-6"
              onClick={() => window.print()}
            >
              Print / save PDF
            </button>
            <p>
              Private saved content. Printed copies are outside application
              access controls.
            </p>
          </div>
          <ReportView report={publicEdition ? edition : working} />
        </>
      )}
    </main>
  );
}
