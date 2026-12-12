import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import db from "@/lib/db";
import { checkAuth } from "@/lib/authGuard";
import { publicPage } from "@/lib/publicPage";
import { adminRequest } from "@/lib/adminRequest";
export const getServerSideProps = publicPage(async ({ req, res }) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (!(await checkAuth(req, { throwOnUnavailable: true })))
    return { redirect: { destination: "/login", permanent: false } };
  const rows = (
    await db.query(
      "SELECT id,title,report_type,status,classification,published FROM reports ORDER BY updated_at DESC LIMIT 200",
    )
  ).rows;
  return {
    props: {
      initial: rows,
      adminPath: (process.env.ADMIN_PATH || "admin").trim(),
    },
  };
});
export default function Reports({ initial = [], adminPath, unavailable }) {
  const [rows, setRows] = useState(initial),
    [error, setError] = useState("");
  async function remove(row) {
    if (!window.confirm("Permanently delete this report and its findings?"))
      return;
    try {
      await adminRequest("/api/admin/reports/" + row.id, { method: "DELETE" });
      setRows(rows.filter((v) => v.id !== row.id));
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <main id="main-content" className="max-w-5xl mx-auto p-6">
      <Head>
        <title>Reports — NEON Studio</title>
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      <Link href={"/" + adminPath}>Studio / Labs</Link>
      <h1 className="text-3xl my-6">Reports</h1>
      {error && <p role="alert">{error}</p>}
      {unavailable ? (
        <p>Studio temporarily unavailable.</p>
      ) : (
        <>
          <Link href={`/${adminPath}/reports/new`}>Create private report</Link>
          <p>
            {rows.filter((r) => r.published).length} published ·{" "}
            {rows.filter((r) => !r.published).length} private / draft (up to 200
            recent records)
          </p>
          {rows.map((row) => (
            <article key={row.id} className="border p-4 my-4">
              <h2>
                <Link href={`/${adminPath}/reports/${row.id}`}>
                  {row.title}
                </Link>
              </h2>
              <p>
                {row.report_type} · {row.status} · {row.classification} ·{" "}
                {row.published ? "public" : "unpublished"}
              </p>
              <button type="button" onClick={() => remove(row)}>
                Delete report
              </button>
            </article>
          ))}
        </>
      )}
    </main>
  );
}
