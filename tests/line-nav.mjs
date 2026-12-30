import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const preview = process.env.BASE || "http://127.0.0.1:3000";
const route = "/dedicated/iepl-vs-iplc/";
const topics = [
  ["IEPL", "IEPL 专线", 7],
  ["IPLC", "IPLC 专线", 6],
  ["BGP", "BGP 优化", 2],
];
for (const [offline, width] of [
  [false, 1476],
  [false, 390],
  [true, 1476],
  [true, 390],
]) {
  const p = await b.newPage({
    offline,
    viewport: { width, height: 850 },
    hasTouch: width === 390,
  });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  if (offline)
    await p.setContent(fs.readFileSync("../VPNMM-preview.html", "utf8"));
  const go = async () => {
    if (offline) await p.evaluate((route) => (location.hash = route), route);
    else await p.goto(preview + route);
    await p
      .getByRole("heading", { name: "IEPL 和 IPLC 区别", level: 1 })
      .waitFor();
  };
  const hit = async (el) => (width === 390 ? el.tap() : el.click());
  const checkList = async (line, count) => {
    await p.locator("#filter").waitFor();
    await p.waitForFunction(
      (count) =>
        document.querySelectorAll("#results .box:not([hidden])").length ===
        count,
      count,
    );
    assert.equal(await p.locator("#line").inputValue(), line);
    assert.equal(await p.locator("#results .btn:visible").count(), count);
  };
  for (const [i, [line, title, count]] of topics.entries()) {
    await go();
    const card = p.locator(".line-links .card").nth(i);
    const panel = p.getByRole("dialog", { name: title });
    assert.equal(
      await card.getAttribute("href"),
      (offline ? "#" : "") + "/dedicated/" + line.toLowerCase() + "/",
    );
    await card.scrollIntoViewIfNeeded();
    const rect = await card.boundingBox();
    const x = rect.x + [31, rect.width / 2, rect.width - 30][i],
      y = rect.y + rect.height / 2;
    if (width === 390) await p.touchscreen.tap(x, y);
    else await p.mouse.click(x, y);
    await panel.waitFor();
    if (!offline && i === 0)
      await p.screenshot({ path: "reports/line-" + width + ".jpg" });
    assert.equal(
      await panel.evaluate((e) => e.scrollWidth <= e.clientWidth),
      true,
    );
    await hit(panel.getByRole("button", { name: "关闭线路详情" }));
    await panel.waitFor({ state: "hidden" });
    await card.focus();
    await p.keyboard.press("Enter");
    await panel.waitFor();
    await p.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    await hit(card);
    await hit(panel.getByRole("link", { name: "打开专题" }));
    await p.getByRole("heading", { name: title, level: 1 }).waitFor();
    await hit(p.locator(".line-actions > a.btn:visible"));
    await checkList(line, count);
    await go();
    await hit(card);
    await hit(panel.locator("a.btn"));
    await checkList(line, count);
    await go();
    await hit(p.locator(".line-actions .more:visible").nth(i));
    await checkList(line, count);
    console.log(
      "PASS",
      offline ? "offline" : "preview",
      width,
      line,
      count,
      "card, keyboard, article, filter, shortcut",
    );
  }
  await go();
  await hit(p.getByRole("link", { name: "按线路查看品牌" }));
  await checkList("全部线路", 14);
  await go();
  await hit(p.locator("#search"));
  await p.locator("dialog #query").waitFor();
  assert.deepEqual(errors, []);
  await p.close();
}
const plain = await b.newPage({ javaScriptEnabled: false });
for (const [i, [, title]] of topics.entries()) {
  await plain.goto(preview + route);
  await plain.locator(".line-links .card").nth(i).click();
  assert.equal(await plain.locator("h1").innerText(), title);
}
console.log("PASS no-JS fallback, all three topics");
await b.close();
