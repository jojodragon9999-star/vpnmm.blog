import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const route = "/knowledge/traffic-reset/",
  base = process.env.BASE || "http://127.0.0.1:3000";
const queries = JSON.parse(
  fs.readFileSync("content/traffic-reset-search.json", "utf8"),
);
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(9000);
  assert.equal((await p.goto(base + route)).status(), 200);
  assert.equal(await p.locator("article h2").count(), 9);
  assert.equal(await p.locator("article h3").count(), 6);
  const text = await p.locator("article section p").allTextContents();
  const han = [...new Set(text)].join("").match(/\p{Script=Han}/gu).length;
  assert(han >= 2500);
  console.log(
    "PASS independent Han",
    han,
    "9 sections, 6 additional questions",
  );
  for (const width of [1440, 1280, 960, 768, 390, 360, 320]) {
    await p.setViewportSize({ width, height: 920 });
    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(140);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if ([1440, 390].includes(width))
      await p.screenshot({ path: "reports/v3/reset-" + width + ".jpg" });
    await p.locator('.reset-index a[href="#calendar"]').click();
    await p.waitForFunction(() => location.hash === "#calendar");
    assert(
      await p.evaluate(
        () =>
          document.querySelector("#calendar").getBoundingClientRect().top >=
          document.querySelector("header").getBoundingClientRect().bottom - 2,
      ),
    );
    if ([1440, 390].includes(width))
      await p.screenshot({ path: "reports/v3/calendar-" + width + ".jpg" });
    assert(
      await p
        .locator(".reset-dates")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await p.locator('.reset-index a[href="#trouble"]').click();
    await p.waitForFunction(() => location.hash === "#trouble");
    console.log("PASS", width, "width, navigation and sticky offset");
  }
  for (const [d, x, y, z] of [
    [
      "2026-01-31",
      "2026年2月1日",
      "2026年3月2日",
      "下月无对应日，请核对短月条款",
    ],
    [
      "2028-01-31",
      "2028年2月1日",
      "2028年3月1日",
      "下月无对应日，请核对短月条款",
    ],
    ["2026-12-20", "2027年1月1日", "2027年1月19日", "2027年1月20日"],
    ["2028-01-29", "2028年2月1日", "2028年2月28日", "2028年2月29日"],
  ]) {
    await p.fill("#cycle-start", d);
    assert.deepEqual(
      await p.locator(".dates-output strong").allTextContents(),
      [x, y, z],
    );
  }
  await p.fill("#cycle-start", "");
  assert.match(await p.innerText(".dates-output"), /有效日期/);
  await p.click("#reset-calendar button");
  await p.waitForFunction(() =>
    document
      .querySelector(".dates-output")
      .textContent.includes("2026年4月17日"),
  );
  console.log(
    "PASS common year, leap year, short month, year-end, clear, reset",
  );
  await p.click("#search");
  await p.fill("#query", "流量");
  await p.waitForSelector("#hits a");
  for (const [key, qs] of Object.entries(queries))
    for (const q of qs) {
      await p.fill("#query", q);
      assert.equal(
        await p.locator("#hits a").first().getAttribute("href"),
        route + "#" + key,
        q,
      );
    }
  console.log(
    "PASS top anchor",
    Object.values(queries).flat().length,
    "long-tail questions",
  );
  await p.fill("#query", "提前续费会重置流量吗");
  await p.click("#hits a");
  await p.waitForFunction(
    () => location.hash === "#renew" && !document.querySelector("dialog[open]"),
  );
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const issues = await p.evaluate(async () =>
    (
      await axe.run({
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
        },
      })
    ).violations.map((t) => [t.id, t.nodes.map((n) => n.target)]),
  );
  assert.deepEqual(issues, []);
  assert.deepEqual(errors, []);
  console.log("PASS search click, runtime errors 0, axe 0");
  const off = await b.newPage({ offline: true });
  off.setDefaultTimeout(9000);
  await off.setContent(fs.readFileSync("../VPNMM-preview.html", "utf8"), {
    timeout: 24000,
  });
  await off.evaluate((r) => (location.hash = r), route);
  await off.waitForSelector("#cycle-start");
  await off.fill("#cycle-start", "2026-01-31");
  assert.match(await off.innerText(".dates-output"), /2026年3月2日/);
  await off.click("#search");
  await off.fill("#query", "月底开通怎么算");
  await off.click("#hits a");
  await off.waitForFunction(() => location.hash.endsWith("#month-end"));
  console.log("PASS offline calendar and search");
} finally {
  await b.close();
}
