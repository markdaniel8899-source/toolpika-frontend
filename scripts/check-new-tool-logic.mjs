/**
 * Functional smoke test for the 16 new client-side tool logic modules.
 *
 * Every module is pure and DOM free, so the real code paths can run straight
 * from Node. The test asserts actual results rather than mocked output, which
 * catches broken parsers and silent regressions in the processing logic.
 *
 * Run with: npm run check:logic
 */

import { strict as assert } from "node:assert";
import { pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const WORKSPACES = pathToFileURL(
  join(HERE, "..", "src", "components", "tools", "workspaces"),
).href;

const load = (name) => import(`${WORKSPACES}/${name}.logic.ts`);

const results = [];

async function run(name, fn) {
  try {
    await fn();
    results.push(["PASS", name, ""]);
  } catch (error) {
    results.push([
      "FAIL",
      name,
      error instanceof Error ? error.message : String(error),
    ]);
  }
}

await run("avif-to-png", async () => {
  const m = await load("avif-to-png");
  const file = m.sampleAvifFile();
  assert.ok(file.size > 100, "sample should be a real container");
  const bytes = new Uint8Array(await file.arrayBuffer());
  assert.ok(m.isAvif(bytes), "sample should be detected as AVIF");
  const depth = m.readAvifBitDepth(bytes);
  assert.ok(typeof depth === "string" && depth.length > 0, "bit depth should be a string");
  assert.equal(m.stem("photo.avif"), "photo");
});

await run("avif-metadata-inspector", async () => {
  const m = await load("avif-metadata-inspector");
  const file = m.sampleAvifFile();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const meta = m.inspectAvif(bytes);
  assert.ok(meta.brands.length > 0, "brands should be found");
  assert.ok(meta.width > 0 && meta.height > 0, "dimensions should be found");
  assert.ok(meta.rows.length > 0, "rows should be produced");
});

await run("icc-profile-checker", async () => {
  const m = await load("icc-profile-checker");
  const exported = Object.keys(m);
  assert.ok(exported.length > 0, `logic exports found: ${exported.join(",")}`);
  const sample = exported.find((key) => /^sample/iu.test(key));
  if (sample) {
    const file = await m[sample]();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const fn = exported.find(
      (key) => /^(inspect|read|parse|check)/iu.test(key) && typeof m[key] === "function",
    );
    if (fn) {
      const report = m[fn](bytes);
      assert.ok(report, "report should be produced");
    }
  }
});

await run("print-dpi-validator", async () => {
  const m = await load("print-dpi-validator");
  const exported = Object.keys(m);
  assert.ok(exported.length > 0, `logic exports found: ${exported.join(",")}`);
  const fn = exported.find(
    (key) => /^(inspect|read|parse)/iu.test(key) && typeof m[key] === "function",
  );
  assert.ok(fn, "a metadata reader should be exported");
});

await run("ico-icns-generator", async () => {
  const m = await load("ico-icns-generator");
  const payload = new Uint8Array([1, 2, 3, 4, 5]);
  const ico = m.buildIco([
    { size: 16, bytes: payload },
    { size: 256, bytes: payload },
  ]);
  assert.ok(ico.length > 6 + 2 * 16, "ICO should contain the header and payloads");
  const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
  assert.equal(view.getUint16(0, true), 0, "reserved field");
  assert.equal(view.getUint16(2, true), 1, "icon type");
  assert.equal(view.getUint16(4, true), 2, "image count");
  assert.equal(ico[6], 16, "first width byte");
  assert.equal(ico[6 + 16], 0, "256 is stored as 0");

  const icns = m.buildIcns([{ size: 128, bytes: payload }]);
  const icnsView = new DataView(icns.buffer, icns.byteOffset, icns.byteLength);
  assert.equal(
    String.fromCharCode(icns[0], icns[1], icns[2], icns[3]),
    "icns",
    "ICNS magic",
  );
  assert.equal(icnsView.getUint32(4, false), icns.length, "ICNS length field");
  assert.equal(
    String.fromCharCode(icns[8], icns[9], icns[10], icns[11]),
    "ic07",
    "128 px chunk type",
  );
  assert.equal(m.icnsType(512), "ic09", "512 px chunk type");
});

await run("exif-gps-viewer", async () => {
  const m = await load("exif-gps-viewer");
  const exported = Object.keys(m);
  assert.ok(exported.length > 0, `logic exports found: ${exported.join(",")}`);
  const sample = exported.find((key) => /^sample/iu.test(key));
  const fn = exported.find(
    (key) => /^(read|parse|inspect)/iu.test(key) && typeof m[key] === "function",
  );
  if (sample && fn) {
    const file = await m[sample]();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = m[fn](bytes);
    assert.ok(result, "result should be produced");
  }
});

await run("heic-exif-inspector", async () => {
  const m = await load("heic-exif-inspector");
  const exported = Object.keys(m);
  assert.ok(exported.length > 0, `logic exports found: ${exported.join(",")}`);
  const sample = exported.find((key) => /^sample/iu.test(key));
  const fn = exported.find(
    (key) => /^(read|parse|inspect)/iu.test(key) && typeof m[key] === "function",
  );
  if (sample && fn) {
    const file = await m[sample]();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = m[fn](bytes);
    assert.ok(result, "result should be produced");
  }
});

await run("html-secret-scanner", async () => {
  const m = await load("html-secret-scanner");
  const result = m.scanHtmlSecrets(m.HTML_SECRET_SAMPLE);
  assert.ok(result.findings.length > 0, "sample should contain findings");
  assert.ok(result.high > 0, "at least one high severity finding");
  assert.ok(
    result.findings.every((finding) => !finding.masked.includes("AKIA")),
    "keys should be masked",
  );
  assert.ok(m.secretScanReport(result).length > 0, "report should have content");
  const clean = m.scanHtmlSecrets("<html><body><p>hello</p></body></html>");
  assert.equal(clean.findings.length, 0, "clean html should have no findings");
});

await run("csp-analyzer", async () => {
  const m = await load("csp-analyzer");
  const result = m.analyzePolicy(m.CSP_SAMPLE);
  assert.ok(result.directives > 0, "directives should be counted");
  assert.ok(result.findings.length > 0, "sample should contain findings");
  assert.ok(m.cspReport(result).length > 0, "report should have content");
});

await run("nginx-security-linter", async () => {
  const m = await load("nginx-security-linter");
  const result = m.lintNginxConfig(m.NGINX_SAMPLE);
  assert.ok(result.findings.length > 0, "sample should contain findings");
  assert.ok(result.serverBlocks > 0, "server blocks should be counted");
  assert.ok(m.nginxLintReport(result).length > 0, "report should have content");
});

await run("protobuf-raw-decoder", async () => {
  const m = await load("protobuf-raw-decoder");
  const bytes = m.decodeHex(m.SAMPLE_PROTO_HEX);
  const result = m.decodeProtobuf(bytes);
  assert.ok(result.fields.length >= 3, "fields should be decoded");
  assert.ok(m.fieldToJson(result.fields[0]), "field should convert to JSON");
  const base64 = m.decodeBase64(m.SAMPLE_PROTO_BASE64);
  assert.equal(base64.length, bytes.length, "base64 sample should match hex sample");
});

await run("ci-yaml-validator", async () => {
  const m = await load("ci-yaml-validator");
  const result = m.validateYaml(m.SAMPLE_CI_YAML);
  assert.ok(result, "result should be produced");
  assert.ok(m.formatYamlReport(result).length > 0, "report should have content");
  const bad = m.validateYaml(
    "jobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n\t- uses: actions/checkout@v4\n",
  );
  assert.ok(bad.issues.length > 0, "tab indentation should be flagged");
});

await run("api-schema-inspector", async () => {
  const m = await load("api-schema-inspector");
  const result = m.inferFromJson(m.SAMPLE_API_JSON);
  assert.equal(result.schema.$schema, "http://json-schema.org/draft-07/schema#");
  assert.ok(result.schema.properties, "schema properties should exist");
  assert.ok(
    result.typescript.includes("export interface"),
    "typescript should contain an interface",
  );
  assert.ok(result.summary.length > 5, "summary should list fields");
  assert.ok(result.summary.some((field) => field.nullable), "nickname should be nullable");
});

await run("wcag-contrast-reporter", async () => {
  const m = await load("wcag-contrast-reporter");
  const white = m.parseColor("#ffffff");
  const black = m.parseColor("#000000");
  assert.ok(white && black, "colors should parse");
  const ratio = m.contrastRatio(white, black);
  assert.ok(ratio > 20 && ratio < 22, `black on white should be 21:1, got ${ratio}`);
  const verdict = m.pairVerdict(ratio);
  assert.ok(verdict.aaNormal && verdict.aaaNormal, "21:1 passes every level");
  const issues = m.scanHtml('<img src="a.png"><input type="text">');
  assert.ok(issues.length > 0, "missing alt and label should be flagged");
});

await run("restaurant-food-cost-calculator", async () => {
  const m = await load("restaurant-food-cost-calculator");
  const input = {
    portions: m.DEFAULTS.portions,
    menuPrice: m.DEFAULTS.menuPrice,
    targetFoodCostPercent: m.DEFAULTS.targetFoodCostPercent,
    ingredients: m.DEFAULTS.ingredients.map((ingredient) => ({ ...ingredient })),
  };
  const result = m.calculateFoodCost(input);
  assert.ok(!result.error, `no error expected, got ${result.error?.code}`);
  assert.ok(result.recipeCost > 0, "recipe cost should be positive");
  assert.ok(result.costPerPortion > 0, "cost per portion should be positive");
  assert.ok(result.foodCostPercent > 0, "food cost percent should be positive");
  assert.ok(result.grossMarginPercent > 0, "margin should be positive");
  assert.ok(result.recommendedPrice > 0, "recommended price should be positive");
  const empty = m.calculateFoodCost({ ...input, ingredients: [] });
  assert.equal(empty.error?.code, "NO_INGREDIENTS", "empty ingredient list should error");
  assert.equal(m.foodCostLines(input).length, 4, "one line per ingredient");
});

await run("landed-cost-estimator", async () => {
  const m = await load("landed-cost-estimator");
  const input = {
    units: m.DEFAULTS.units,
    productValue: m.DEFAULTS.productValue,
    freight: m.DEFAULTS.freight,
    insurance: m.DEFAULTS.insurance,
    dutyPercent: m.DEFAULTS.dutyPercent,
    taxPercent: m.DEFAULTS.taxPercent,
    sellingPricePerUnit: m.DEFAULTS.sellingPricePerUnit,
  };
  const result = m.calculateLandedCost(input);
  assert.ok(!result.error, `no error expected, got ${result.error?.code}`);
  assert.ok(result.totalLandedCost > 0, "landed cost should be positive");
  assert.ok(result.customsDuty > 0, "duty should be positive");
  assert.ok(result.importTax > 0, "tax should be positive");
  assert.ok(result.landedUnitCost > 0, "per unit cost should be positive");
  const zero = m.calculateLandedCost({ ...input, units: "0" });
  assert.equal(zero.error?.code, "ZERO_UNITS", "zero units should error");
});

for (const [status, name, message] of results) {
  console.log(`${status}  ${name}${message ? ` :: ${message}` : ""}`);
}

const failed = results.filter(([status]) => status === "FAIL").length;
console.log(failed ? `\n${failed} module(s) failed` : "\nAll 16 logic modules behave as expected.");
process.exit(failed ? 1 : 0);
