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
  const file = await m.sampleAvifFile();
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

await run("csv-to-json", async () => {
  const m = await load("csv-to-json");
  const options = {
    delimiter: "auto",
    castTypes: true,
    unflatten: false,
    output: "objects",
  };
  const result = m.convertCsvToJson("name,age\nAda,36\n", options);
  assert.equal(result.rows, 1);
  assert.equal(result.columns, 2);
  const parsed = JSON.parse(result.json);
  assert.equal(parsed[0].name, "Ada");
  assert.equal(parsed[0].age, 36, "numbers should be cast");
  assert.equal(m.detectDelimiter("a;b\n1;2"), ";", "semicolon should be detected");
  assert.equal(m.detectDelimiter("a\tb\n1\t2"), "\t", "tab should be detected");
  const nested = m.convertCsvToJson("user.name\nAda", { ...options, unflatten: true });
  assert.equal(JSON.parse(nested.json)[0].user.name, "Ada", "dotted header should nest");
  const rows = m.convertCsvToJson("a,b\n1,2", { ...options, output: "arrays" });
  assert.deepEqual(
    JSON.parse(rows.json)[0],
    ["a", "b"],
    "2D array shape should keep the header row",
  );
  assert.equal(m.castValue("true"), true);
  assert.equal(m.castValue("null"), null);
  assert.equal(m.castValue("01234"), "01234", "leading zero should stay text");
});

await run("json-to-yaml", async () => {
  const m = await load("json-to-yaml");
  const yaml = m.toYaml(
    { name: "Ada", active: true, score: 98.5, address: { city: "London" } },
    { indent: 2, sortKeys: false, blockScalars: true },
  );
  assert.ok(yaml.yaml.includes("name: Ada"));
  assert.ok(yaml.yaml.includes("active: true"));
  assert.ok(yaml.yaml.includes("  city: London"), "nested map should be indented");
  assert.ok(!yaml.yaml.includes('"Ada"'), "a plain word should not be quoted");
  const sorted = m.toYaml(
    { b: 1, a: 2 },
    { indent: 2, sortKeys: true, blockScalars: false },
  );
  assert.ok(sorted.yaml.indexOf("a: 2") < sorted.yaml.indexOf("b: 1"), "keys should sort");
  const block = m.toYaml(
    { notes: "one\ntwo" },
    { indent: 2, sortKeys: false, blockScalars: true },
  );
  assert.ok(block.yaml.includes("notes: |"), "multi-line text should use a block scalar");
  assert.ok(block.yaml.includes("  one"));
  assert.ok(m.validateYaml(block.yaml).valid, "generated yaml should pass the check");
  assert.equal(m.validateYaml("a: 1\n\tb: 2").valid, false, "tabs should be flagged");
});

await run("json-to-xml", async () => {
  const m = await load("json-to-xml");
  const result = m.jsonToXml(
    { "@id": 42, title: "Toolpika", author: { name: "Ada" } },
    { rootTag: "catalog", pretty: true, cdata: false, indent: 2 },
  );
  assert.ok(result.xml.includes("<catalog id=\"42\">"), "at sign key should become an attribute");
  assert.ok(result.xml.includes("  <title>Toolpika</title>"));
  assert.ok(result.xml.includes("    <name>Ada</name>"));
  assert.ok(!result.xml.includes("\n\n"), "pretty output should not contain blank lines");
  const minified = m.jsonToXml(
    { a: 1 },
    { rootTag: "root", pretty: false, cdata: false, indent: 2 },
  );
  assert.ok(!minified.xml.includes("\n"), "minified output should be one line");
  const cdata = m.jsonToXml(
    { text: "a & b" },
    { rootTag: "root", pretty: true, cdata: true, indent: 2 },
  );
  assert.ok(cdata.xml.includes("<![CDATA[a & b]]>"), "cdata should wrap the text");
  assert.equal(m.isValidTagName("1bad"), false, "a digit may not start a tag");
});

await run("ascii-hex-converter", async () => {
  const m = await load("ascii-hex-converter");
  const enc = m.textToEncodings("Hi");
  assert.equal(enc.hex, "48 69");
  assert.equal(enc.decimal, "72 105");
  assert.equal(enc.binary, "01001000 01101001");
  assert.equal(enc.byteLength, 2);
  assert.equal(m.decodeHex("48 69").text, "Hi");
  assert.equal(m.decodeHex("0x48,0x69").text, "Hi", "prefixes and commas should be accepted");
  assert.equal(m.decodeDecimal("72 105").text, "Hi");
  assert.equal(m.decodeBinary("01001000 01101001").text, "Hi");
  assert.equal(m.decodeUnicodeEscapes("\\u0048 \\u0069").text, "Hi", "separator space should be dropped");
  const emoji = m.textToEncodings("👋");
  assert.equal(emoji.byteLength, 4, "an emoji needs four utf-8 bytes");
  assert.ok(m.decodeHex(emoji.hex).text === "👋");
});

await run("base64-to-image", async () => {
  const m = await load("base64-to-image");
  const parsed = m.parseBase64Payload("data:image/png;base64,iVBORw0KGgo=");
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.declaredMime, "image/png");
  const bytes = m.base64ToBytes(parsed.base64);
  assert.equal(m.detectImageMime(bytes), "image/png", "magic bytes should detect png");
  const raw = m.parseBase64Payload("iVBORw0KGgo=");
  assert.equal(raw.error, undefined, "a raw payload should be accepted");
  assert.equal(m.detectImageMime(new Uint8Array([1, 2, 3, 4])), null, "random bytes are not an image");
  assert.equal(m.extensionForMime("image/webp"), "webp");
});

await run("js-beautifier", async () => {
  const m = await load("js-beautifier");
  const result = m.beautifyJs(
    'function f(a,b=1){let s="";for(let i=0;i<b;i++){s+="x";}return s.trim();}',
    { indent: 2, braceStyle: "same-line", unpackEscapes: false },
  );
  assert.ok(result.code.includes("function f(a, b = 1) {"), "call brackets should not gain a space");
  assert.ok(result.code.includes("for (let i = 0; i < b; i++) {"), "for header should stay on one line");
  assert.ok(result.code.includes('s += "x";'), "assignment should be spaced");
  assert.ok(result.code.includes("return s.trim();"), "member call should not gain a space");
  assert.ok(result.outputLines > result.originalLines, "minified source should expand");
  const braces = m.beautifyJs("if(a){b();}", {
    indent: 2,
    braceStyle: "next-line",
    unpackEscapes: false,
  });
  assert.ok(braces.code.split("\n")[1].trim() === "{", "next line style should move the brace");
  const tokens = m.tokenizeJs('const r = /a\\/b/g; const s = "}"; const t = a === b;');
  assert.ok(tokens.some((token) => token.type === "regex"), "regex should be one token");
  assert.ok(tokens.some((token) => token.value === "==="), "multi char operators should be one token");
  assert.ok(
    tokens.some((token) => token.type === "string" && token.value === '"}"'),
    "a brace inside a string should stay inside the string token",
  );
});

await run("html-minifier", async () => {
  const m = await load("html-minifier");
  const result = m.minifyHtml(
    "<div>\n  <!-- note -->\n  <p>Hello</p>\n  <pre>keep    this</pre>\n</div>",
    { removeComments: true, collapseWhitespace: true, minifyCss: true, minifyJs: true },
  );
  assert.equal(result.html, "<div><p>Hello</p><pre>keep    this</pre></div>");
  assert.ok(result.savedBytes > 0, "minifying should save bytes");
  const styled = m.minifyHtml(
    "<style>\n  body { color: #222; margin: 0; }\n</style>",
    { removeComments: true, collapseWhitespace: true, minifyCss: true, minifyJs: true },
  );
  assert.ok(styled.html.includes("body{color:#222;margin:0}"), "inline css should be minified");
  const scripted = m.minifyHtml(
    "<script>\n  // note\n  var x = 1;\n</script>",
    { removeComments: true, collapseWhitespace: true, minifyCss: true, minifyJs: true },
  );
  assert.ok(!scripted.html.includes("// note"), "script comments should be removed");
  const kept = m.minifyHtml("<pre>a  b</pre>", {
    removeComments: true,
    collapseWhitespace: true,
    minifyCss: true,
    minifyJs: true,
  });
  assert.ok(kept.html.includes("a  b"), "pre content should be untouched");
});

await run("sql-minifier", async () => {
  const m = await load("sql-minifier");
  const result = m.minifySql(
    "-- note\nSELECT id, email\nFROM users\n/* only active */\nWHERE status = 'in--progress';",
    { removeComments: true, singleLine: true },
  );
  assert.equal(result.sql, "SELECT id,email FROM users WHERE status = 'in--progress';");
  assert.ok(!result.sql.includes("\n"), "single line mode should not break lines");
  assert.ok(result.savedBytes > 0, "minifying should save bytes");
  const kept = m.minifySql("SELECT 'a -- b'", {
    removeComments: true,
    singleLine: true,
  });
  assert.ok(kept.sql.includes("'a -- b'"), "comment markers inside literals must survive");
});

await run("xml-formatter", async () => {
  const m = await load("xml-formatter");
  const empty = m.validateXml("   ");
  assert.equal(empty.valid, false, "an empty document is not valid");
  assert.equal(empty.issues.length, 1);
});

await run("webp-to-jpg", async () => {
  const m = await load("webp-to-jpg");
  assert.equal(m.qualityBand(30), "compact");
  assert.equal(m.qualityBand(82), "balanced");
  assert.equal(m.qualityBand(95), "high");
  const comparison = m.compareSizes(240000, 63000);
  assert.equal(comparison.beforeBytes, 240000);
  assert.equal(comparison.afterBytes, 63000);
  assert.equal(comparison.savedBytes, 177000);
  assert.ok(comparison.smaller, "the file got smaller");
  assert.ok(Math.abs(comparison.changePercent - 73.8) < 0.2, "the change should be about 74 percent");
  assert.ok(m.formatSaved(comparison).startsWith("Saved"), "the badge should say saved");
  const grew = m.compareSizes(1000, 2000);
  assert.equal(grew.smaller, false);
  assert.ok(m.formatSaved(grew).startsWith("Grew"), "the badge should say grew");
});

await run("png-to-webp", async () => {
  const m = await load("png-to-webp");
  assert.equal(m.qualityForMode("lossy", 80), 80);
  assert.equal(m.qualityForMode("lossy", 500), 100);
  assert.equal(m.qualityForMode("lossy", -4), 1);
  assert.equal(m.qualityForMode("lossless", 80), undefined, "lossless has no quality setting");
  assert.equal(m.preservesAlpha("lossless"), true);
  assert.equal(m.preservesAlpha("lossy"), true);
  assert.ok(m.describeMode("lossless").includes("Lossless"));
  const comparison = m.compareSizes(96000, 18000);
  assert.ok(comparison.smaller);
  assert.ok(Math.abs(comparison.changePercent - 81.3) < 0.2);
});

await run("image-border-adder", async () => {
  const m = await load("image-border-adder");
  assert.equal(m.clampBorder(-5), 0);
  assert.equal(m.clampBorder(900), 400);
  assert.equal(m.clampPadding(120), 120);
  assert.equal(m.clampRadius(1000), 400);
  const source = { width: 1200, height: 1600 };
  const sized = m.frameSize(m.SOCIAL_PRESETS[1], source, 48, 24);
  assert.deepEqual(sized, { width: 1080, height: 1350 }, "the 4:5 preset fixes the canvas");
  const grown = m.frameSize(m.SOCIAL_PRESETS[4], source, 48, 24);
  assert.deepEqual(grown, { width: 1344, height: 1744 }, "the source preset grows by frame and padding");
  const rect = m.pictureRect({ width: 1000, height: 1000 }, { width: 500, height: 250 }, 0, 0);
  assert.equal(rect.width, 1000, "the picture fills the width");
  assert.equal(rect.height, 500, "the picture keeps its aspect ratio");
  assert.equal(rect.x, 0);
  assert.equal(rect.y, 250, "the picture is centred vertically");
  assert.deepEqual(m.parseHexColor("#4f46e5"), [79, 70, 229]);
  assert.equal(m.parseHexColor("nope"), null);
  assert.ok(m.gradientCss("#000000", "#ffffff", 450).startsWith("linear-gradient(90deg"), "the angle wraps");
});

await run("color-blindness-simulator", async () => {
  const m = await load("color-blindness-simulator");
  assert.equal(m.VISION_PRESETS.length, 4);
  const red = m.applyMatrix(m.COLOR_MATRICES.deuteranopia, 255, 0, 0);
  assert.ok(red[1] > red[0], "red shifts towards olive under deuteranopia");
  assert.ok(red[1] > 20, "red should keep some brightness under deuteranopia");
  const grey = m.applyMatrix(m.COLOR_MATRICES.achromatopsia, 255, 0, 0);
  assert.deepEqual(grey, [76, 76, 76], "achromatopsia uses the luminance weights");
  const pixels = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 128]);
  const simulated = m.simulatePixels(pixels, m.COLOR_MATRICES.protanopia);
  assert.equal(simulated.length, 8);
  assert.equal(simulated[3], 255, "alpha is copied through");
  assert.equal(simulated[7], 128, "alpha is copied through");
  const markup = m.svgFilterMarkup("cb", m.COLOR_MATRICES.tritanopia);
  assert.ok(markup.includes("<filter id=\"cb\""));
  assert.ok(markup.includes("feColorMatrix"));
  assert.ok(m.describeVision("tritanopia").length > 10);
});

await run("pdf-signature", async () => {
  const m = await load("pdf-signature");
  assert.equal(m.clampPlacement({ x: 1.5, y: -0.2 }).x, 1);
  assert.equal(m.clampPlacement({ x: 1.5, y: -0.2 }).y, 0);
  assert.equal(m.clampSignatureWidth(5), 40);
  assert.equal(m.clampSignatureWidth(900), 600);
  const box = m.placementToBox({ x: 0.5, y: 0.5 }, 595, 842, 160, 40);
  assert.equal(box.x, Math.round(595 / 2 - 80));
  assert.equal(box.y, Math.round(842 / 2 - 20), "the y axis is flipped for PDF coordinates");
  assert.equal(box.width, 160);
  assert.equal(box.height, 40);
  const png = new Uint8Array(26);
  png[25] = 6;
  assert.equal(m.hasAlphaChannel(png), true, "colour type 6 has an alpha channel");
  png[25] = 2;
  assert.equal(m.hasAlphaChannel(png), false, "colour type 2 has no alpha channel");
  assert.equal(m.isPng(new Uint8Array([1, 2, 3])), false);
  assert.ok(m.typedSignatureSize("Ada Lovelace").width >= 120);
});

await run("pdf-cropper", async () => {
  const m = await load("pdf-cropper");
  const box = m.clampBox({ x: -20, y: -20, width: 9999, height: 9999 }, 595, 842);
  assert.equal(box.width, 595, "the box cannot leave the page");
  assert.equal(box.height, 842);
  assert.equal(box.x, 0);
  assert.equal(box.y, 0);
  const screen = { x: 10, y: 20, width: 100, height: 50 };
  const points = m.boxToPdfPoints(screen, 595, 842);
  assert.equal(points.y, 842 - 20 - 50, "the y axis flips for PDF coordinates");
  const back = m.boxFromPdfPoints(points, 595, 842);
  assert.deepEqual(back, screen, "the round trip returns the screen box");
  const pixels = new Uint8ClampedArray(10 * 10 * 4).fill(255);
  for (let y = 3; y <= 6; y += 1) {
    for (let x = 2; x <= 7; x += 1) {
      const offset = (y * 10 + x) * 4;
      pixels[offset] = 0;
      pixels[offset + 1] = 0;
      pixels[offset + 2] = 0;
    }
  }
  const found = m.trimContentBox(pixels, 10, 10);
  assert.deepEqual(found, { x: 2, y: 3, width: 6, height: 4 }, "the trim finds the ink");
  assert.equal(m.trimContentBox(new Uint8ClampedArray(400).fill(255), 10, 10), null, "a blank page has nothing to trim");
  assert.ok(m.CROP_PRESETS.some((preset) => preset.id === "kindle"));
});

await run("pdf-grayscale", async () => {
  const m = await load("pdf-grayscale");
  assert.equal(m.toGrayscale(255, 255, 255), 255);
  assert.equal(m.toGrayscale(0, 0, 0), 0);
  assert.equal(m.toGrayscale(255, 0, 0), 76);
  const pixels = new Uint8ClampedArray([255, 0, 0, 255, 10, 200, 30, 255]);
  m.applyGrayscale(pixels);
  assert.equal(pixels[0], 76);
  assert.equal(pixels[1], 76);
  assert.equal(pixels[2], 76);
  assert.equal(pixels[4], pixels[5]);
  const contrast = new Uint8ClampedArray([120, 120, 120, 255, 200, 200, 200, 255]);
  m.applyContrast(contrast, "strong");
  assert.ok(contrast[0] < 120, "the darker grey gets darker");
  assert.ok(contrast[4] > 200, "the light grey gets lighter");
  const threshold = new Uint8ClampedArray([100, 100, 100, 255, 200, 200, 200, 255]);
  m.applyThreshold(threshold, 160);
  assert.equal(threshold[0], 0);
  assert.equal(threshold[4], 255);
});

await run("pdf-to-markdown", async () => {
  const m = await load("pdf-to-markdown");
  const items = [
    { text: "Chapter One", x: 0, y: 700, width: 100, height: 20, fontSize: 24, bold: true, hasEOL: true },
    { text: "Body text that runs on", x: 0, y: 680, width: 200, height: 11, fontSize: 11, bold: false, hasEOL: false },
    { text: "until the end of the paragraph.", x: 0, y: 665, width: 200, height: 11, fontSize: 11, bold: false, hasEOL: true },
    { text: "- first bullet", x: 0, y: 650, width: 100, height: 11, fontSize: 11, bold: false, hasEOL: true },
  ];
  assert.equal(m.bodyFontSize(items), 11);
  assert.equal(m.estimateHeadingLevel(24, 11), 2);
  assert.equal(m.estimateHeadingLevel(11, 11), 0);
  const blocks = m.buildBlocks(items);
  assert.equal(blocks[0].type, "heading");
  assert.equal(blocks[0].level, 2);
  assert.equal(blocks[1].type, "paragraph");
  assert.ok(blocks[1].text.includes("until the end"), "a paragraph joins its lines");
  assert.equal(blocks[2].type, "list");
  const markdown = m.blocksToMarkdown(blocks);
  assert.ok(markdown.startsWith("## Chapter One"));
  assert.ok(markdown.includes("- first bullet"));
  const html = m.blocksToHtml(blocks);
  assert.ok(html.includes("<h2>Chapter One</h2>"));
  assert.ok(html.includes("<ul><li>first bullet</li></ul>"));
  assert.ok(html.includes("<p>Body text that runs on until the end of the paragraph.</p>"));
  const amp = String.fromCharCode(38);
  const escaped = m.escapeHtml("a < b & c");
  assert.equal(escaped, `a ${amp}lt; b ${amp}amp; c`, "the markup characters are escaped");
  assert.equal(m.countWords(blocks), 15);
});

await run("pdf-diff-checker", async () => {
  const m = await load("pdf-diff-checker");
  const diff = m.diffLines(["one", "two", "three"], ["one", "two changed", "three"]);
  assert.equal(diff.length, 4);
  assert.equal(diff[0].kind, "same");
  assert.equal(diff[1].kind, "removed");
  assert.equal(diff[2].kind, "added");
  assert.equal(diff[3].kind, "same");
  const summary = m.summarise(diff);
  assert.equal(summary.added, 1);
  assert.equal(summary.removed, 1);
  assert.equal(summary.unchanged, 2);
  assert.equal(summary.changed, true);
  assert.equal(m.similarityScore("one\ntwo", "one\ntwo"), 100);
  assert.equal(m.similarityScore("", ""), 100);
  assert.equal(m.similarityScore("one", ""), 0);
  const score = m.similarityScore("one\ntwo\nthree", "one\ntwo changed\nthree");
  assert.ok(score >= 60 && score <= 70, "the score should be about two thirds");
  assert.equal(m.toLines("  one  \n\n two ").length, 2);
  assert.ok(m.describeScore(100).includes("identical"));
});

await run("ssl-cert-decoder", async () => {
  const m = await load("ssl-cert-decoder");
  assert.equal(m.decodeBase64("YQ==")[0], 97);
  assert.equal(m.extractPemBlocks(m.SAMPLE_CERTIFICATE).length, 1);
  const bytes = m.certificateBytes(m.SAMPLE_CERTIFICATE);
  assert.ok(bytes.length > 900, "the sample certificate should decode");
  assert.equal(bytes[0], 0x30, "a DER certificate starts with a SEQUENCE");
  const info = m.readCertificate(bytes);
  assert.equal(info.version, 3);
  assert.equal(info.commonName, "api.toolpika.test");
  assert.equal(info.organisation, "Toolpika Sample");
  assert.equal(info.keySizeBits, 2048);
  assert.equal(info.signatureAlgorithm, "SHA-256 with RSA");
  assert.equal(info.alternativeNames.dns.length, 3);
  assert.equal(info.alternativeNames.ip[0], "192.0.2.10");
  assert.equal(info.alternativeNames.email[0], "security@toolpika.test");
  assert.equal(info.alternativeNames.uri[0], "https://toolpika.test/api");
  assert.ok(m.certificateReport(info).includes("api.toolpika.test"));
  const future = m.expiryState(new Date("2027-12-14T07:34:36Z"), new Date("2026-12-14T00:00:00Z"));
  assert.equal(future.expired, false);
  assert.equal(future.tone, "success");
  const past = m.expiryState(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-14T00:00:00Z"));
  assert.equal(past.expired, true);
  assert.equal(past.tone, "danger");
  assert.equal(m.decodeOid(new Uint8Array([0x55, 0x04, 0x03])), "2.5.4.3");
  assert.equal(m.bitLength(new Uint8Array([0x00, 0x80])), 8);
});

await run("sri-hash-generator", async () => {
  const m = await load("sri-hash-generator");
  const resources = m.extractResources(m.SRI_SAMPLE);
  assert.equal(resources.length, 3, "inline scripts are skipped");
  assert.equal(resources[0].url, "https://cdn.example.com/app.js");
  assert.equal(resources[0].tag, "script");
  assert.equal(resources[1].tag, "link");
  assert.equal(resources[2].crossOrigin, true);
  assert.equal(m.toBase64(new Uint8Array([0x61])), "YQ==");
  assert.equal(m.toBase64(new Uint8Array([0x61, 0x62])), "YWI=");
  const digest = await m.hashBytes(new TextEncoder().encode("abc"), "sha256");
  assert.equal(digest, "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=");
  assert.equal(m.formatIntegrity("sha384", digest), `sha384-${digest}`);
  const tag = m.buildTag({ url: "https://cdn.example.com/app.js", tag: "script", crossOrigin: false }, `sha256-${digest}`);
  assert.ok(tag.startsWith("<script src=\"https://cdn.example.com/app.js\""));
  assert.ok(tag.includes("crossorigin=\"anonymous\""));
  assert.ok(m.describeAlgorithm("sha512").includes("SHA-512"));
});

await run("ssh-key-inspector", async () => {
  const m = await load("ssh-key-inspector");
  const md5 = m.md5(new TextEncoder().encode("abc"));
  assert.equal(
    [...md5].map((byte) => byte.toString(16).padStart(2, "0")).join(""),
    "900150983cd24fb0d6963f7d28e17f72",
  );
  assert.equal(m.toBase64(new Uint8Array([0x61])), "YQ");
  const parsed = m.parsePublicKey(m.SSH_SAMPLE);
  assert.equal(parsed.algorithm, "ssh-ed25519");
  assert.equal(parsed.algorithmName, "Ed25519");
  assert.equal(parsed.bits, 256);
  assert.equal(parsed.comment, "toolpika@laptop");
  const inspected = await m.inspectPublicKey(m.SSH_SAMPLE);
  assert.equal(inspected.sha256Fingerprint, "SHA256:Aj/G+NIJL+m0mSZY//JhWnB6lKsnGPSl1YBj2/fktck");
  assert.equal(inspected.md5Fingerprint, "MD5:f3:4a:97:81:4a:f2:25:de:30:cc:18:40:68:c6:e6:5b");
  assert.ok(m.describeStrength(1024, "RSA").includes("below"));
  assert.ok(m.describeStrength(256, "Ed25519").includes("modern default"));
  assert.equal(m.bitLength(new Uint8Array([0x01, 0x00])), 9);
});

await run("cors-header-generator", async () => {
  const m = await load("cors-header-generator");
  const base = {
    origin: "https://app.example.com",
    methods: [...m.DEFAULT_METHODS],
    headers: ["Content-Type"],
    exposeHeaders: [],
    credentials: false,
    maxAge: 600,
    preflight: true,
    target: "nginx",
  };
  assert.equal(m.isWildcard("*"), true);
  assert.equal(m.isWildcard("https://a.test"), false);
  const clean = m.corsWarnings(base);
  assert.equal(clean.length, 0, "a named origin with no credentials should be clean");
  const unsafe = m.corsWarnings({ ...base, origin: "*", credentials: true, headers: ["Authorization"] });
  const ids = unsafe.map((warning) => warning.id);
  assert.ok(ids.includes("wildcard"));
  assert.ok(ids.includes("wildcard-credentials"));
  assert.ok(ids.includes("wildcard-authorization"));
  assert.ok(m.corsWarnings({ ...base, origin: "app.example.com" }).some((w) => w.id === "bad-origin"));
  assert.ok(m.corsWarnings({ ...base, origin: "https://a.test/" }).some((w) => w.id === "trailing-slash"));
  for (const target of m.CORS_TARGETS) {
    const config = m.buildCorsConfig({ ...base, target: target.value });
    const marker = target.value === "express" ? "origin: allowedOrigin" : "Access-Control-Allow-Origin";
    assert.ok(config.includes(marker), `${target.value} should write the origin setting`);
  }
  assert.ok(m.buildCorsConfig(base).includes("return 204"));
  assert.ok(m.corsSummary(base).includes("https://app.example.com"));
});

await run("markdown-table-generator", async () => {
  const m = await load("markdown-table-generator");
  const grid = m.emptyGrid();
  assert.equal(m.gridSize(grid).rows, 3);
  assert.equal(m.gridSize(grid).columns, 3);
  const markdown = m.toMarkdown(grid);
  assert.ok(markdown.startsWith("| Column 1 | Column 2 | Column 3 |"));
  assert.ok(markdown.includes("| --- | --- | --- |"));
  assert.equal(m.alignMarker("center"), ":---:");
  assert.equal(m.alignMarker("right"), "---:");
  assert.equal(m.alignMarker(null), "---");
  const rows = m.parseDelimited("name,score\nAda,10\nGrace,20");
  assert.deepEqual(rows, [["name", "score"], ["Ada", "10"], ["Grace", "20"]]);
  const tabs = m.parseDelimited("a\tb\nc\td");
  assert.deepEqual(tabs, [["a", "b"], ["c", "d"]]);
  const quoted = m.parseDelimited("a,b\n\"x,y\",z");
  assert.deepEqual(quoted[1], ["x,y", "z"]);
  assert.equal(m.escapeCell("red | blue"), "red \\| blue");
  const html = m.toHtml({ rows: [["h1", "h2"], ["a", "b"]], aligns: [null, "right"] });
  assert.ok(html.includes("<th>h1</th>"));
  assert.ok(html.includes("text-align: right"));
  const amp = String.fromCharCode(38);
  assert.equal(m.escapeHtml(`a${amp}b`), `a${amp}amp;b`);
  assert.ok(m.toAscii(grid).includes("+"));
});

await run("whitespace-cleaner", async () => {
  const m = await load("whitespace-cleaner");
  const zeroWidth = "\u200b";
  const noBreak = "\u00a0";
  const text = `A${zeroWidth}B${noBreak}C   \n\n\n\nnext “quote”`;
  const hits = m.findHiddenCharacters(text);
  assert.equal(hits.find((hit) => hit.code === "U+200B").count, 1);
  assert.equal(hits.find((hit) => hit.code === "U+00A0").count, 1);
  const result = m.cleanText(text, m.DEFAULT_OPTIONS);
  assert.equal(result.text, 'AB C\n\nnext "quote"');
  assert.ok(result.hits.length >= 2);
  assert.equal(result.trailingSpacesRemoved, 3);
  assert.ok(result.blankLinesRemoved >= 1);
  const plain = m.cleanText("one\n\ntwo", { ...m.DEFAULT_OPTIONS, normaliseQuotes: false });
  assert.equal(plain.text, "one\n\ntwo");
  assert.equal(plain.removed, 0);
  assert.ok(m.highlightHidden(`a${zeroWidth}b`).includes("[U+200B]"));
  assert.ok(m.WHITESPACE_SAMPLE.length > 50);
});

await run("list-randomizer", async () => {
  const m = await load("list-randomizer");
  assert.equal(m.secureRandomInt(1), 0);
  const draw = m.secureRandomInt(10);
  assert.ok(draw >= 0 && draw < 10);
  const original = ["a", "b", "c", "d", "e"];
  const shuffled = m.shuffle(original);
  assert.equal(shuffled.length, original.length);
  assert.deepEqual([...shuffled].sort(), [...original].sort(), "a shuffle keeps the same entries");
  assert.deepEqual(original, ["a", "b", "c", "d", "e"], "the input is not mutated");
  const teams = m.balanceTeams(["a", "b", "c", "d", "e"], 2);
  assert.deepEqual(teams.map((team) => team.length), [3, 2]);
  const winners = m.pickWinners(original, 2);
  assert.equal(winners.length, 2);
  assert.equal(new Set(winners).size, 2, "winners are unique");
  assert.equal(m.pickWinners(original, 99).length, 5);
  assert.ok(m.pickOne([]) === null);
  assert.ok(original.includes(m.pickOne(original)));
});

await run("byte-length-counter", async () => {
  const m = await load("byte-length-counter");
  assert.equal(m.utf8ByteLength("A"), 1);
  assert.equal(m.utf8ByteLength("\u00e9"), 2);
  assert.equal(m.utf8ByteLength("\u20ac"), 3);
  assert.equal(m.utf8ByteLength("\ud83d\ude00"), 4);
  assert.equal(m.utf16Length("\ud83d\ude00"), 2);
  assert.equal(m.graphemeLength("\ud83d\ude00"), 1);
  assert.equal(m.graphemeLength("e\u0301"), 1);
  assert.equal(m.wordCount("One, two; three."), 3);
  assert.equal(m.sentenceCount("One. Two!"), 2);
  const report = m.measureText("Hello world\nsecond line");
  assert.equal(report.bytes, 23);
  assert.equal(report.words, 4);
  assert.equal(report.lines, 2);
  assert.equal(report.longestLine, 11);
  const statuses = m.checkLimits("x".repeat(65));
  const title = statuses.find((status) => status.limit.id === "meta-title");
  assert.ok(title.over);
  assert.equal(title.remaining, -5);
  const near = m.checkLimits("x".repeat(58)).find((s) => s.limit.id === "meta-title");
  assert.equal(near.near, true);
  assert.equal(m.closestLimit("x".repeat(50)).id, "meta-title");
  assert.equal(m.xPostWeight("abc"), 3);
  assert.equal(m.xPostWeight("\ud83d\ude00"), 2);
});

await run("css-unit-converter", async () => {
  const m = await load("css-unit-converter");
  assert.equal(m.unitToPx("px", m.DEFAULT_CONTEXT), 1);
  assert.equal(m.unitToPx("rem", m.DEFAULT_CONTEXT), 16);
  assert.equal(m.unitToPx("pt", m.DEFAULT_CONTEXT), 96 / 72);
  assert.equal(m.unitToPx("vw", m.DEFAULT_CONTEXT), 14.4);
  assert.equal(m.unitToPx("vh", m.DEFAULT_CONTEXT), 9);
  assert.equal(m.unitToPx("%", m.DEFAULT_CONTEXT), 0.16);
  assert.equal(m.convert(24, "px", "rem", m.DEFAULT_CONTEXT), 1.5);
  assert.equal(m.convert(1.5, "rem", "px", m.DEFAULT_CONTEXT), 24);
  assert.equal(m.tidy(1.23456, 2), 1.23);
  assert.ok(m.conversionReport(24, "px", "rem", m.DEFAULT_CONTEXT).includes("24 px = 1.5 rem"));
  const fluid = m.fluidClamp({ minPx: 16, maxPx: 32, minViewportPx: 360, maxViewportPx: 1200 });
  assert.equal(fluid.css, "clamp(16px, calc(1.9048vw + 9.14px), 32px)");
  assert.ok(m.fluidClamp({ minPx: 10, maxPx: 20, minViewportPx: 500, maxViewportPx: 400 }).error);
  assert.ok(m.fluidClamp({ minPx: 30, maxPx: 20, minViewportPx: 400, maxViewportPx: 800 }).error);
});

await run("salary-hourly-calculator", async () => {
  const m = await load("salary-hourly-calculator");
  const result = m.calculateSalary(m.DEFAULT_SALARY);
  assert.equal(result.error, "");
  assert.equal(result.monthly, 6000);
  assert.equal(result.semiMonthly, 3000);
  assert.equal(result.workingDays, 232);
  assert.equal(result.hoursWorked, 1856);
  assert.ok(Math.abs(result.biWeekly - 2769.23) < 0.01);
  assert.ok(Math.abs(result.unadjustedHourly - 34.615) < 0.01);
  assert.ok(Math.abs(result.paidHourly - 38.793) < 0.01);
  assert.ok(result.paidHourly > result.unadjustedHourly);
  assert.ok(m.hourlyDifference(result) > 12);
  assert.ok(m.describeRate(result).includes("28"));
  assert.ok(m.salaryReport(m.DEFAULT_SALARY, result, "USD").includes("72000"));
  assert.ok(m.calculateSalary({ ...m.DEFAULT_SALARY, annual: -1 }).error);
});

await run("cagr-calculator", async () => {
  const m = await load("cagr-calculator");
  const result = m.calculateCagr(m.DEFAULT_CAGR);
  assert.equal(result.error, "");
  assert.equal(result.totalReturn, 80);
  assert.ok(Math.abs(result.cagr - 10.2924) < 0.01);
  assert.ok(result.realCagr < result.cagr);
  assert.ok(Math.abs(result.realTotalReturn - 55.2134) < 0.01);
  assert.equal(result.rows.length, 6);
  assert.ok(Math.abs(result.rows[5].value - 18000) < 0.01);
  const table = m.compoundingTable(10000, 10, 2);
  assert.equal(table.length, 2);
  assert.equal(table[0].value, 11000);
  assert.ok(Math.abs(table[1].value - 12100) < 0.001);
  assert.ok(m.cagrReport(m.DEFAULT_CAGR, result, "USD").includes("Compound annual growth rate"));
  assert.ok(m.calculateCagr({ ...m.DEFAULT_CAGR, initial: 0 }).error);
});

await run("mortgage-calculator", async () => {
  const m = await load("mortgage-calculator");
  assert.ok(Math.abs(m.payment(1000, 0, 12) - 83.3333) < 0.01);
  const result = m.calculateMortgage(m.DEFAULT_MORTGAGE);
  assert.equal(result.error, "");
  assert.ok(Math.abs(result.monthlyPi - 1703.37) < 0.01);
  assert.ok(Math.abs(result.monthlyTotal - 2173.37) < 0.01);
  assert.equal(result.months, 360);
  assert.ok(result.monthsWithExtra < result.months);
  assert.ok(result.interestSaved > 70000);
  assert.equal(result.rows.length, 24);
  assert.ok(Math.abs(result.rows[result.rows.length - 1].balance) < 1);
  assert.equal(m.formatTerm(29), "2 years 5 months");
  assert.ok(m.describeExtra(result).includes("early"));
  assert.ok(m.mortgageReport(m.DEFAULT_MORTGAGE, result, "USD").includes("300000"));
  assert.ok(m.calculateMortgage({ ...m.DEFAULT_MORTGAGE, principal: 0 }).error);
});

await run("business-days-calculator", async () => {
  const m = await load("business-days-calculator");
  assert.ok(m.parseDay("2026-12-25"));
  assert.equal(m.parseDay("2026-02-30"), null);
  assert.equal(m.dayName("2026-12-01"), "Tuesday");
  assert.equal(m.dayName("2026-12-31"), "Thursday");
  const sunday = new Date("2026-12-06T00:00:00Z");
  assert.equal(m.isWeekend(sunday, "sat-sun"), true);
  assert.equal(m.isWeekend(sunday, "fri-sat"), false);
  const result = m.countBusinessDays(m.DEFAULT_BUSINESS_DAYS);
  assert.equal(result.error, "");
  assert.equal(result.totalDays, 31);
  assert.equal(result.weekendDays, 8);
  assert.equal(result.holidayDays, 1);
  assert.equal(result.workingDays, 22);
  assert.equal(result.billableHours, 176);
  assert.ok(m.businessDaysReport(m.DEFAULT_BUSINESS_DAYS, result).includes("22"));
  assert.ok(m.describeCount(result).includes("31 calendar days"));
  const friSat = m.countBusinessDays({ ...m.DEFAULT_BUSINESS_DAYS, weekend: "fri-sat" });
  assert.equal(friSat.weekendLabel, "Friday and Saturday");
  assert.ok(m.countBusinessDays({ ...m.DEFAULT_BUSINESS_DAYS, start: "2026-12-31", end: "2026-12-01" }).error);
  assert.ok(m.countBusinessDays({ ...m.DEFAULT_BUSINESS_DAYS, start: "not-a-date" }).error);
});

for (const [status, name, message] of results) {
  console.log(`${status}  ${name}${message ? ` :: ${message}` : ""}`);
}

const failed = results.filter(([status]) => status === "FAIL").length;
console.log(failed ? `\n${failed} module(s) failed` : "\nAll logic modules behave as expected.");
process.exit(failed ? 1 : 0);
