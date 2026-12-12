// Owner-approved graph removal: verify absence, preserved URLs and usable field guide.
require("./environment.cjs").verify();
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const b = await chromium.launch({ headless: true }),
    p = await b.newPage();
  try {
    await p.goto(process.env.QA_BASE_URL + "/");
    assert.equal(
      await p.locator("#cyber-explorer,.cyber-scene,canvas").count(),
      0,
    );
    assert.equal(
      await p.getByRole("link", { name: "Knowledge Lab", exact: true }).count(),
      0,
    );
    await p.goto(process.env.QA_BASE_URL + "/lab");
    assert.equal(new URL(p.url()).pathname, "/ecosystem");
    assert.equal(await p.locator(".specimen-choice").count(), 24);
    assert.ok(
      !JSON.stringify(
        await p.evaluate(() =>
          performance.getEntriesByType("resource").map((x) => x.name),
        ),
      ).match(/three|CyberScene|cyber-explorer/i),
    );
    fs.mkdirSync(".qa/results", { recursive: true });
    fs.writeFileSync(
      ".qa/results/retired-graph.json",
      JSON.stringify(
        {
          passed: true,
          graph_absent: true,
          legacy_lab_redirect: true,
          field_guide_available: true,
          webgl_status: "not applicable: owner removed graph in v1.0",
        },
        null,
        2,
      ),
    );
    console.log(
      "PASS retired graph absence, legacy route and static field guide",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
