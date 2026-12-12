import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  SPECIMENS,
  specimen,
  selectedSpecimens,
  SCENARIOS,
} from "../../lib/ecosystem/registry.js";
import { ECOSYSTEM_IDS, validEcosystemIds } from "../../lib/ecosystem/ids.js";
import { createRequire, Module } from "node:module";
const require = createRequire(import.meta.url);
function component(file) {
  const output = require("esbuild").buildSync({
    entryPoints: [file],
    bundle: true,
    jsx: "automatic",
    platform: "node",
    format: "cjs",
    write: false,
    loader: { ".js": "jsx" },
    tsconfig: "jsconfig.json",
    packages: "external",
  }).outputFiles[0].text;
  const m = new Module(process.cwd() + "/ecosystem-test.cjs");
  m.paths = Module._nodeModulePaths(process.cwd());
  m._compile(output, m.id);
  return m.exports.default;
}
const Specimen = component("components/ecosystem/Specimen.js");
const EcosystemMarks = component("components/ecosystem/EcosystemMarks.js");
const expected = {
  anglerfish: "Phishing",
  tiger: "Privilege misuse",
  octopus: "Lateral movement",
  chameleon: "Masquerading",
  spider: "Malicious web content",
  mosquito: "Resource exhaustion",
  "parasitic-wasp": "Supply-chain compromise",
  cuckoo: "Unverified identity",
  crab: "Stale permissions",
  ant: "Unrestricted connectivity",
  penguin: "Configuration weaknesses",
  bee: "Independent verification",
  shrimp: "Access revocation",
  beaver: "Network containment",
  gecko: "System recovery and resilience",
  raven: "Threat reporting",
  bison: "Least privilege",
  owl: "Network monitoring",
  pangolin: "Endpoint hardening",
  elephant: "Backup and recovery",
  dolphin: "Security coordination",
  meerkat: "Early warning",
  eagle: "Threat intelligence",
  turtle: "Data protection",
};
test("24 permanent meanings and unique assets match the canonical identifiers", () => {
  assert.equal(SPECIMENS.length, 24);
  assert.deepEqual(
    SPECIMENS.map((s) => s.id),
    ECOSYSTEM_IDS,
  );
  for (const [id, meaning] of Object.entries(expected))
    assert.equal(specimen(id).category, meaning);
  assert.equal(new Set(SPECIMENS.map((s) => s.asset)).size, 24);
});
for (const item of SPECIMENS)
  test("safe, complete specimen: " + item.name, () => {
    for (const key of [
      "description",
      "naturalBehaviour",
      "metaphor",
      "guidance",
      "provenance",
    ])
      assert.ok(item[key]);
    for (const asset of [item.asset, item.compactAsset, item.monochromeAsset]) {
      const s = fs.readFileSync("public" + asset, "utf8");
      assert.match(s, /<svg/);
      assert.match(s, /viewBox="0 0 500 500"/);
      assert.doesNotMatch(
        s,
        /<(?:script|foreignObject|image|use|animate)\b|\bon\w+\s*=|(?:href|src)\s*=|url\((?!#)/i,
      );
    }
    assert.ok(item.scenarios.length && item.concepts.length);
  });
test("provenance hashes preserve every original artwork", () => {
  const manifest = JSON.parse(
    fs.readFileSync("public/ecosystem/provenance.json", "utf8"),
  );
  assert.equal(
    manifest.filter((x) => x.provenance.startsWith("Owner")).length,
    12,
  );
  for (const row of manifest)
    assert.equal(
      createHash("sha256")
        .update(fs.readFileSync("public" + row.asset))
        .digest("hex"),
      row.sha256,
    );
});
test("empty, missing and unknown classifications render no container", () => {
  for (const ids of [undefined, null, [], ["unknown"]])
    assert.equal(
      renderToStaticMarkup(React.createElement(EcosystemMarks, { ids })),
      "",
    );
  assert.equal(
    renderToStaticMarkup(React.createElement(Specimen, { id: "unknown" })),
    "",
  );
});
test("explicit multiple classifications render once without SVG identifier collisions", () => {
  const html = renderToStaticMarkup(
    React.createElement(EcosystemMarks, {
      ids: ["owl", "turtle", "owl", "unknown"],
    }),
  );
  assert.equal((html.match(/class="ecosystem-mark"/g) || []).length, 2);
  assert.ok(html.includes("Network monitoring"));
  assert.ok(!html.includes("<svg"));
  assert.equal(selectedSpecimens(["unknown"]).length, 0);
});
test("strict values and maximum remain bounded, with no keyword inference", () => {
  assert.ok(validEcosystemIds([]));
  assert.ok(validEcosystemIds(["owl", "bee"]));
  for (const value of [
    null,
    "owl",
    [null],
    ["owl", "owl"],
    ["unknown"],
    ECOSYSTEM_IDS.slice(0, 7),
  ])
    assert.equal(validEcosystemIds(value), false);
  assert.equal(specimen("phishing"), undefined);
});
test("three original scenarios retain complete non-exclusive relationships", () => {
  assert.deepEqual(
    SCENARIOS.map((s) => s.name),
    ["Impersonation", "Access control", "Network boundaries"],
  );
  for (const c of SCENARIOS) {
    assert.equal(c.steps.length, 4);
    assert.ok(c.check);
    for (const step of c.steps)
      assert.equal(specimen(step.id).category, step.category);
  }
});
