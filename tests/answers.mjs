import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
import { units } from "../src/questions.ts";
const base = process.env.BASE || "http://127.0.0.1:3000";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const errors = [],
  results = [],
  shots = [];
try {
  const p = await b.newPage({ reducedMotion: "reduce" });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(base + "/");
  await p.click("#search");
  await p.fill("#query", "专线");
  await p.waitForSelector("#hits a");
  const queries = Object.entries(units).flatMap(([url, t]) =>
    t.answers.flatMap((a) =>
      [a.title, ...a.aliases].map((term) => ({ term, path: url + "#" + a.id })),
    ),
  );
  for (let i = 0; i < queries.length; i += 25) {
    results.push(
      ...(await p.evaluate(
        (rows) =>
          rows.map(({ term, path }) => {
            const input = document.querySelector("#query");
            input.value = term;
            input.dispatchEvent(new Event("input", { bubbles: true }));
            const found = document
              .querySelector("#hits a")
              ?.getAttribute("href");
            return { term, path, found, ok: found === path };
          }),
        queries.slice(i, i + 25),
      )),
    );
  }
  fs.writeFileSync(
    "reports/v3/QA-SEARCH.json",
    JSON.stringify(results, null, 2),
  );
  const missed = results.filter((r) => !r.ok);
  console.log(
    "首结果匹配",
    results.length - missed.length,
    "/",
    results.length,
    missed.slice(0, 5),
  );
  assert.equal(missed.length, 0);
  const sample = queries.find(
    (q) => q.path === "/brands/trust-cloud/#qa-annual",
  );
  await p.fill("#query", sample.term);
  await p.click("#hits a:first-child");
  await p.waitForURL(base + sample.path);
  for (const [width, path] of [
    [360, "/tools/annual-cost/#qa-date"],
    [390, sample.path],
    [768, "/clients/ios/#qa-purchase"],
    [1280, "/research/price/#qa-cliff"],
    [
      1440,
      "/knowledge/billing-cycle/#" +
        units["/knowledge/billing-cycle/"].answers[0].id,
    ],
  ]) {
    await p.setViewportSize({ width, height: 890 });
    await p.goto(base + path);
    await p.waitForTimeout(170);
    const pos = await p.evaluate(() => {
      const el = document.querySelector(location.hash + " h3");
      const y = el.getBoundingClientRect().top;
      return {
        y,
        nav: document.querySelector("header").getBoundingClientRect().bottom,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    console.log(width, path, pos);
    assert(pos.y >= pos.nav - 1 && pos.y < 780 && pos.overflow <= 0);
    const file = "reports/v3/answers-" + width + ".jpg";
    await p.screenshot({ path: file });
    shots.push({ file, width, path, ...pos });
  }
  await p.setViewportSize({ width: 360, height: 820 });
  for (const [url, t] of Object.entries(units)) {
    const r = await p.goto(base + url, { waitUntil: "domcontentloaded" });
    assert.equal(r.status(), 200);
    assert.equal(
      await p.locator(".reader-answer").count(),
      t.answers.length,
      url,
    );
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      url,
    );
  }
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    "reports/v3/QA-MOBILE.json",
    JSON.stringify({ shots, routes: Object.keys(units), errors }, null, 2),
  );
  console.log(
    "PASS",
    Object.keys(units).length,
    "pages mobile, 5 anchor layouts, 0 runtime errors",
  );
} finally {
  await b.close();
}
