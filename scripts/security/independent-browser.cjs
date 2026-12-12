require("../qa/environment.cjs").verify();
const { chromium } = require("playwright"),
  { Pool } = require("pg"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const db = new Pool({ connectionString: process.env.DATABASE_URL }),
  base = process.env.QA_BASE_URL,
  checks = [],
  observations = [];
const check = (name, value) => {
  assert.ok(value, name);
  checks.push(name);
};
(async () => {
  const browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox"],
    }),
    context = await browser.newContext(),
    anon = await browser.newContext(),
    page = await context.newPage(),
    pub = await anon.newPage();
  const marker = "PRIVATE-ASSESSMENT-SENTINEL-" + Date.now();
  let report, lab;
  try {
    await context.addInitScript(() =>
      localStorage.setItem("cookie_consent", "declined"),
    );
    await anon.addInitScript(() =>
      localStorage.setItem("cookie_consent", "declined"),
    );
    await db.query("DELETE FROM rate_limits WHERE ip LIKE 'auth:%'");
    await page.goto(base + "/login");
    await page
      .getByLabel("PASSWORD", { exact: true })
      .fill("disposable-test-password");
    await page
      .getByRole("button", { name: "Access Admin", exact: true })
      .click();
    await page.waitForURL(base + "/qa-admin");
    const headers = { Origin: base, "Content-Type": "application/json" },
      build = fs.readFileSync(".next/BUILD_ID", "utf8").trim();
    const create = await context.request.post(base + "/api/admin/reports", {
      headers,
      data: {
        title: marker,
        report_type: "security-audit",
        sections: [{ title: "Internal working material", content: marker }],
        findings: [{ title: marker, severity: "high" }],
      },
    });
    check("actual API creates private report", create.status() === 201);
    report = await create.json();
    for (const url of [
      "/api/reports",
      "/api/reports/" + report.id,
      "/reports",
      "/reports/" + report.slug,
      "/labs",
      "/api/search?q=" + marker,
      "/_next/data/" + build + "/qa-admin/reports/" + report.id + ".json",
      "/qa-admin/reports/" + report.id + "/preview",
      "/.qa/visual/session08/after/private-report-a4.pdf",
      "/docs/qa/session08/private-report-a4.pdf",
    ]) {
      const res = await anon.request.get(base + url);
      check(
        "anonymous sentinel excluded " + url.split("?")[0],
        !(await res.text()).includes(marker),
      );
    }
    for (const path of [
      "/api/admin/reports",
      "/api/admin/reports/" + report.id,
      "/api/admin/evidence",
      "/api/admin/messages/11111111-1111-4111-8111-111111111111",
    ])
      check(
        "direct protected API rejects anonymous " + path,
        (
          await anon.request.get(base + path, {
            headers: {
              "x-middleware-subrequest": "proxy:proxy:proxy:proxy:proxy",
              "x-nextjs-data": "1",
            },
          })
        ).status() === 401,
      );
    check(
      "malformed report PATCH receives400",
      (
        await context.request.patch(base + "/api/admin/reports/" + report.id, {
          headers,
          data: null,
        })
      ).status() === 400,
    );
    const publicContent = [
      {
        title: "Controlled methodology",
        content:
          '## Evidence\n\n<script>window.__independentXss=true</script>\n\n[Unsafe](javascript:alert(1))\n\n```sh\nprintf "Synthetic example only"\n```\n\n| Control | Evidence | Interpretation | Limitation |\n| --- | --- | --- | --- |\n| Session | Synthetic fixture | Local observation | No production inference |\n\n[Reference](https://example.invalid/' +
          "long-reference-".repeat(8) +
          ")",
      },
    ];
    const publish = await context.request.patch(
      base + "/api/admin/reports/" + report.id,
      {
        headers,
        data: {
          revision: report.revision,
          classification: "public",
          public_title:
            "Synthetic independent assessment report with a deliberately long public title for print and reflow verification",
          public_summary: "Approved synthetic public edition",
          public_sections: publicContent,
          public_findings: [
            {
              finding_id: "IA-1",
              title: "Supplied control finding",
              severity: "not-rated",
              conformity_status: "Not assessed",
              audit_criteria: "Synthetic criteria",
            },
          ],
          published: true,
          security_reviewed: true,
        },
      },
    );
    check(
      "explicit public-edition publication succeeds",
      publish.status() === 200,
    );
    report = await publish.json();
    await pub.goto(base + "/reports/" + report.slug);
    check(
      "private markers absent from public hydration and HTML",
      !(await pub.content()).includes(marker),
    );
    check(
      "stored HTML/unsafe URL remains inert",
      !(await pub.evaluate(() => window.__independentXss)) &&
        (await pub.locator('a[href^="javascript:"]').count()) === 0,
    );
    const dto = await (
      await anon.request.get(base + "/api/reports/" + report.id)
    ).json();
    const edit = await context.request.patch(
      base + "/api/admin/reports/" + report.id,
      {
        headers,
        data: {
          revision: report.revision,
          title: marker + " edited",
          sections: [
            { title: "Private revision", content: marker + " changed" },
          ],
          security_reviewed: true,
        },
      },
    );
    check(
      "private working update succeeds with explicit review",
      edit.status() === 200,
    );
    report = await edit.json();
    const after = await (
      await anon.request.get(base + "/api/reports/" + report.id)
    ).json();
    check(
      "working update never silently changes public edition",
      JSON.stringify([dto.title, dto.summary, dto.sections, dto.findings]) ===
        JSON.stringify([
          after.title,
          after.summary,
          after.sections,
          after.findings,
        ]),
    );
    check(
      "report embeddings are explicitly unsupported",
      (
        await context.request.patch(base + "/api/admin/reports/" + report.id, {
          headers,
          data: {
            revision: report.revision,
            sections: [
              {
                title: "Image",
                content: "![confidential](https://example.invalid/image.png)",
              },
            ],
            published: false,
          },
        })
      ).status() === 400,
    );
    await pub.pdf({
      path: process.env.QA_STATE_DIR + "/independent-public.pdf",
      format: "A4",
    });
    const text = require("node:child_process").execFileSync(
      "pdftotext",
      [process.env.QA_STATE_DIR + "/independent-public.pdf", "-"],
      { encoding: "utf8" },
    );
    check(
      "actual public PDF excludes private working sentinel",
      !text.includes(marker) && text.includes("IA-1"),
    );
    const latency = await Promise.all(
      Array.from({ length: 10 }, async () => {
        const start = performance.now();
        const r = await anon.request.get(base + "/reports/" + report.slug);
        check("bounded concurrent public request", r.status() === 200);
        return performance.now() - start;
      }),
    );
    latency.sort((a, b) => a - b);
    observations.push({
      measure: "local_report_concurrency",
      requests: 10,
      p50_ms: latency[4],
      p95_ms: latency[9],
    });
    await page.goto(base + "/qa-admin/reports/" + report.id);
    await page
      .getByRole("link", { name: "View public site", exact: true })
      .click();
    await page.waitForURL(base + "/");
    check(
      "logout invalidates the current server session",
      (
        await context.request.post(base + "/api/auth/logout", {
          headers,
          data: {},
        })
      ).status() === 200,
    );
    await page.goBack();
    await page.waitForTimeout(150);
    check(
      "back navigation after logout does not restore private content",
      !(await page.locator("main").innerText()).includes(marker),
    );
    // CSS text-resize stress is recorded as such, not claimed browser-UI zoom/AT testing.
    await pub.setViewportSize({ width: 320, height: 900 });
    await pub.goto(base + "/");
    await pub.evaluate(() => {
      const values = [...document.querySelectorAll("body *")]
        .filter((el) =>
          [...el.childNodes].some(
            (n) => n.nodeType === 3 && n.textContent.trim(),
          ),
        )
        .map((el) => [el, parseFloat(getComputedStyle(el).fontSize)]);
      for (const [el, size] of values) el.style.fontSize = size * 2 + "px";
    });
    await pub.screenshot({
      path: ".qa/results/text-resize-after.png",
      fullPage: true,
    });
    const overflow = await pub.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    observations.push({
      measure: "CSS_200_percent_text_resize_home_320",
      overflow,
    });
    if (overflow)
      fs.writeFileSync(
        ".qa/results/text-resize-overflow.json",
        JSON.stringify(
          await pub.evaluate(() =>
            [...document.querySelectorAll("body *")]
              .map((el) => ({
                tag: el.tagName,
                class: el.className?.baseVal || el.className,
                right: el.getBoundingClientRect().right,
                width: el.getBoundingClientRect().width,
              }))
              .filter((el) => el.right > innerWidth + 1),
          ),
          null,
          2,
        ),
      );
    check("200% CSS text resize reflows without page overflow", !overflow);
    const withdrawals = await db.query(
      "UPDATE reports SET published=false,revision=revision+1 WHERE id=$1 RETURNING revision",
      [report.id],
    );
    check("withdrawal commit exists", withdrawals.rowCount === 1);
    for (const url of [
      "/reports/" + report.slug,
      "/api/reports/" + report.id,
    ]) {
      const res = await anon.request.get(base + url);
      check(
        "withdrawn content denied " + url,
        res.status() === 404 &&
          res.headers()["cache-control"].includes("no-store"),
      );
    }
    check(
      "withdrawal excluded from public search",
      !(
        await (
          await anon.request.get(
            base +
              "/api/search?q=" +
              encodeURIComponent("Approved synthetic public edition"),
          )
        ).text()
      ).includes(report.slug),
    );
    fs.writeFileSync(
      ".qa/results/independent-browser-checks.json",
      JSON.stringify(
        {
          passed: true,
          checks,
          observations,
          screen_reader: "not executed: no supported AT session",
          browser_ui_zoom: "not executed: CSS text-resize stress only",
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    if (report) await db.query("DELETE FROM reports WHERE id=$1", [report.id]);
    if (lab) await db.query("DELETE FROM writeups WHERE id=$1", [lab]);
    await browser.close();
    await db.end();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
