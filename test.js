"use strict";
// Offline tests for the core logic in index.html. Run with: node test.js
// Extracts the <script id="core"> block and runs it in a vm context, so no
// browser, network or DOM is needed.

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");

// Non-ASCII scan: the app must stay ASCII clean.
const nonAscii = html.match(/[^\x00-\x7F]/g);
assert.ok(!nonAscii, "index.html has non-ASCII characters: " + (nonAscii || []).slice(0, 5).map((c) => c.charCodeAt(0).toString(16)).join(" "));

// Required head tags appear exactly once.
const headTags = [
  /<meta name="viewport"/g,
  /<link rel="apple-touch-icon"/g,
  /<meta name="apple-mobile-web-app-title"/g,
  /<meta name="apple-mobile-web-app-capable"/g,
  /<meta name="mobile-web-app-capable"/g,
  /<meta name="apple-mobile-web-app-status-bar-style"/g,
  /<link rel="manifest"/g,
  /<script src="https:\/\/augustineiacopelli.github.io\/appaday\/save.js" defer>/g
];
for (const re of headTags) {
  const count = (html.match(re) || []).length;
  assert.strictEqual(count, 1, "expected exactly one of " + re + ", found " + count);
}

const coreMatch = /<script id="core">([\s\S]*?)<\/script>/.exec(html);
assert.ok(coreMatch, "core script block not found");
const uiMatch = /<script>\n\(function \(\) \{([\s\S]*?)\}\)\(\);\n<\/script>/.exec(html);
assert.ok(uiMatch, "UI script block not found");

const ctx = vm.createContext({});
vm.runInContext(coreMatch[1], ctx, { filename: "index.html#core" });
// Syntax check of the UI block without running it (it needs the DOM).
new vm.Script(uiMatch[0].replace(/^<script>\n/, "").replace(/\n<\/script>$/, ""), { filename: "index.html#ui" });

const run = (src) => vm.runInContext(src, ctx);
const score = run("score");
const STORMS = JSON.parse(JSON.stringify(run("STORMS")));
const feat = (r) => ({
  snow_by7: r.snow_by7,
  snow_school_day: r.snow_school_day,
  depth_prev: r.depth_prev,
  wind_chill_am: r.wind_chill_am
});
const byDate = (d) => STORMS.find((r) => r.date === d);
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, msg + ": got " + actual + ", expected " + expected + " +/- " + tol);

let passed = 0;
const t = (name, fn) => {
  fn();
  passed += 1;
  console.log("ok - " + name);
};

t("shipped model reproduces the manifest scores", () => {
  near(score(feat(byDate("2024-01-09")), 0).p, 0.822, 0.002, "2024-01-09");
  near(score(feat(byDate("2025-01-10")), 0).p, 0.999, 0.002, "2025-01-10");
  near(score(feat(byDate("2026-01-26")), 0).p, 0.988, 0.002, "2026-01-26");
  assert.ok(score(feat(byDate("2025-02-19")), 0).p >= 0.999, "2025-02-19 should be at least 0.999");
  near(score(feat(byDate("2024-01-05")), 0).p, 0.005, 0.002, "2024-01-05");
});

t("open-day case from the manifest scores 0.220", () => {
  near(score({ snow_by7: 0, snow_school_day: 5.0, depth_prev: 3, wind_chill_am: 8.9 }, 0).p, 0.22, 0.002, "2025-01-09 open case");
});

t("2025-01-07 scores 0.463 as Toss Up", () => {
  const s = score(feat(byDate("2025-01-07")), 0);
  near(s.p, 0.463, 0.002, "2025-01-07");
  assert.strictEqual(s.verdict, "Toss Up");
});

t("baseline logit is -11.040 and contributions sum to the logit", () => {
  const s = score({}, 0);
  near(s.baseline, -11.04, 0.001, "baseline");
  for (const r of STORMS) {
    const x = score(feat(r), 0);
    const sum = x.baseline + x.contribs.reduce((a, c) => a + c.points, 0);
    near(sum, x.logit, 1e-9, r.date + " contributions");
  }
});

t("shift is added to the logit and verdict bands are right", () => {
  const base = score(feat(byDate("2024-01-09")), 0).logit;
  near(score(feat(byDate("2024-01-09")), 1.5).logit, base + 1.5, 1e-9, "shift");
  assert.strictEqual(score({ snow_by7: 0, snow_school_day: 0, depth_prev: 0, wind_chill_am: 40 }, 0).verdict, "School On");
  assert.strictEqual(score({ snow_by7: 3, snow_school_day: 0, depth_prev: 0, wind_chill_am: 5 }, 0).verdict, "Closed");
});

t("parseDuration reads ISO durations", () => {
  assert.strictEqual(run('parseDuration("P1DT6H")'), 30);
  assert.strictEqual(run('parseDuration("PT6H")'), 6);
  assert.strictEqual(run('parseDuration("PT1H")'), 1);
});

t("expandLayer splits snow and repeats temperature, keeping nulls", () => {
  const split = run(
    'expandLayer({uom:"wmoUnit:mm", values:[{validTime:"2026-12-08T06:00:00+00:00/PT6H", value:6}]}, "split")'
  );
  assert.strictEqual(split.size, 6);
  for (const v of split.values()) assert.strictEqual(v, 1);
  const rep = run(
    'expandLayer({uom:"wmoUnit:degF", values:[{validTime:"2026-12-08T06:00:00+00:00/PT3H", value:-4}, {validTime:"2026-12-08T09:00:00+00:00/PT1H", value:null}]}, "repeat")'
  );
  assert.strictEqual(rep.size, 4);
  for (const k of rep.keys()) {
    const v = rep.get(k);
    if (k === Array.from(rep.keys())[3]) assert.strictEqual(v, null);
    else assert.strictEqual(v, -4);
  }
});

t("unit conversions", () => {
  assert.strictEqual(run('toInches(25.4, "wmoUnit:mm")'), 1);
  assert.strictEqual(run('toF(0, "wmoUnit:degC")'), 32);
  assert.strictEqual(run('toF(-12, "wmoUnit:degF")'), -12);
  assert.strictEqual(run('toF(null, "wmoUnit:degC")'), null);
});

t("pickTarget uses America/Chicago and rolls weekends forward", () => {
  // Friday Dec 4 2026, 8 PM Chicago (CST is UTC-6) rolls to Monday Dec 7.
  assert.strictEqual(run("pickTarget(Date.UTC(2026, 11, 5, 2), 'America/Chicago')"), "2026-12-07");
  // Tuesday Dec 8, 6 AM Chicago stays Tuesday.
  assert.strictEqual(run("pickTarget(Date.UTC(2026, 11, 8, 12), 'America/Chicago')"), "2026-12-08");
  // Tuesday Dec 8, 7:30 AM Chicago goes to Wednesday.
  assert.strictEqual(run("pickTarget(Date.UTC(2026, 11, 8, 13, 30), 'America/Chicago')"), "2026-12-09");
  // 6:30 AM in Denver is 7:30 AM in Chicago on the same instant, so the Chicago grid rolls to Wednesday.
  assert.strictEqual(run("pickTarget(Date.UTC(2026, 11, 8, 13, 30), 'America/Chicago')"), "2026-12-09");
});

t("hand-built fixture gives the hand-calculated features", () => {
  const f = run("buildFeatures(fixtureGrid(), 'America/Chicago', '2026-12-08', {depth: 0, fallen: 0})");
  assert.strictEqual(f.error, undefined);
  // 2.54 mm at 00:00 Dec 7 is inside the window, 2.54 mm at 23:00 Dec 6 is outside it, plus 7 mm from 00:00 to 06:59 on Dec 8.
  near(f.snow_by7, 9.54 / 25.4, 1e-6, "snow_by7");
  // 30 mm split evenly over 30 hours is 1 mm per hour; 07:00 to 23:59 is 17 hours.
  near(f.snow_school_day, 17 / 25.4, 1e-6, "snow_school_day");
  // Wind chill is null at 06:00, so the temperature of -12 F must be used there.
  assert.strictEqual(f.wind_chill_am, -12);
  assert.strictEqual(f.maxPop, 40);
  assert.strictEqual(f.hours.length, 20);
  assert.strictEqual(f.hours[0].label, "9 PM");
  assert.strictEqual(f.hours[f.hours.length - 1].label, "4 PM");
});

t("manual fallen and depth feed into the features", () => {
  const f = run("buildFeatures(fixtureGrid(), 'America/Chicago', '2026-12-08', {depth: 2, fallen: 1.5})");
  near(f.snow_by7, 9.54 / 25.4 + 1.5, 1e-6, "snow_by7 with fallen");
  assert.strictEqual(f.depth_prev, 2);
});

t("no wind chill or temperature in the window returns noWindow", () => {
  const f = run(
    "buildFeatures(Object.assign(fixtureGrid(), {windChill: undefined, temperature: undefined}), 'America/Chicago', '2026-12-08', {})"
  );
  assert.strictEqual(f.error, "noWindow");
});

t("guardrails flag warm heavy snow, ice, and not typical days", () => {
  const warm = run("guardrails({snow_by7: 3, snow_school_day: 0, depth_prev: 0, wind_chill_am: 28}, 0)");
  assert.ok(warm.some((g) => g.id === "warm_heavy"));
  const ice = run("guardrails({snow_by7: 0, snow_school_day: 0, depth_prev: 0, wind_chill_am: 20}, 0.1)");
  assert.ok(ice.some((g) => g.id === "ice"));
  const typical = run("guardrails({snow_by7: 1, snow_school_day: 0.5, depth_prev: 1, wind_chill_am: 10}, 0)");
  assert.strictEqual(typical.length, 0);
});

t("in-page self test passes every check", () => {
  const results = run("runSelfTests()");
  const failed = results.filter((r) => !r.ok);
  assert.strictEqual(failed.length, 0, "self test failures: " + JSON.stringify(failed));
});

console.log("\n" + passed + " test groups passed.");
