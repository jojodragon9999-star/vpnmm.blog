import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
import { pages } from "../src/pages.ts";
import { brands, coupons } from "../src/data.ts";
const url = process.env.BASE || "http://127.0.0.1:4190";
let results = [],
  errors = [],
  axe = {},
  perf = {},
  overflow = [];
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await browser.newPage({
  viewport: { width: 1440, height: 960 },
  permissions: ["clipboard-read", "clipboard-write"],
});
p.setDefaultTimeout(3000);
p.on("pageerror", (e) => errors.push(String(e)));
const goto = async (path) => {
  let response = await p.goto(url + path);
  assert.equal(response.status(), 200, path);
};
const check = async (name, f) => {
  try {
    await f();
    results.push([name, "PASS"]);
  } catch (e) {
    results.push([name, "FAIL", String(e).slice(0, 400)]);
    console.log(name, String(e).slice(0, 300));
  }
};
const click = (s) => p.locator(s).first().click(),
  txt = (s) => p.locator(s).first().innerText();
await p.addInitScript(() => {
  window.lcp = 0;
  window.cls = 0;
  new PerformanceObserver(
    (l) => (window.lcp = l.getEntries().at(-1).startTime),
  ).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) =>
    l.getEntries().forEach((e) => {
      if (!e.hadRecentInput) window.cls += e.value;
    }),
  ).observe({ type: "layout-shift", buffered: true });
});
await check("首页与旗舰票", async () => {
  await goto("/");
  await p.waitForTimeout(600);
  perf = await p.evaluate(() => ({
    lcp,
    cls,
    ua: navigator.userAgent,
    viewport: innerWidth,
  }));
  await p.screenshot({ path: "reports/home.jpg", quality: 90 });
  for (let k of ["可信云", "¥96", "每月", "60GB", "¥8", "kexin888"])
    assert((await txt(".pass")).includes(k));
});
await check("快捷筛选", async () => {
  await click(".flows a");
  await p.waitForSelector("#filter");
  assert.equal(await p.inputValue("#amount"), "60GB");
  assert((await p.locator("#results .box:visible").count()) > 0);
});
await check("筛选排序与重置", async () => {
  await goto("/brands/");
  await p.selectOption("#line", "待核实");
  assert.equal(await p.locator("#results .box:visible").count(), 1);
  await p.fill("#word", "no match");
  assert(await p.isVisible("#empty"));
  await click("#filter button");
  await p.waitForTimeout(150);
  await p.selectOption("#sort", "支付金额升序");
  assert.equal(await txt("#results h3"), "边缘节点");
  await p.selectOption("#cycle", "一次性");
  assert.equal(await p.locator("#results .box:visible").count(), 2);
});
await check("四家对比与套餐切换", async () => {
  await goto("/brands/");
  for (let i = 0; i < 5; i++)
    await p.locator("input[type=checkbox]").nth(i).click();
  assert.equal(await p.locator(":checked[type=checkbox]").count(), 4);
  await click("#compare");
  await p.waitForSelector("#compareTable select");
  assert.equal(await p.locator("th").count(), 4);
  await p.locator("th select").first().selectOption({ index: 2 });
  assert((await txt("tbody")).includes("¥8.00"));
});
await check("复制全部优惠码且无跳转", async () => {
  await goto("/coupons/");
  for (let c of coupons) {
    await click('[data-copy="' + c.code + '"]');
    await p.waitForFunction(
      (code) =>
        document.querySelector("#toast span").textContent.endsWith(code),
      c.code,
    );
    assert.equal(
      await p.evaluate(() => navigator.clipboard.readText()),
      c.code,
    );
    assert.equal(p.url(), url + "/coupons/");
  }
});
await check("手动复制", async () => {
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: null }),
  );
  await click("[data-copy]");
  assert.equal(await p.evaluate(() => String(getSelection())), "kexin888");
});
await check("全文检索", async () => {
  await goto("/");
  await click("#search");
  await p.fill("#query", "可信云机场");
  await p.waitForSelector("#hits a");
  assert((await txt("#hits a")).includes("可信云"));
  await p.fill("#query", "noMatch987654");
  assert(await p.isVisible("#none"));
  await p.keyboard.press("Escape");
});
for (const [i, k] of [
  "8.00",
  "16.67",
  "300.00",
  "120.00",
  "100.00",
  "暂不试算",
].entries())
  await check("计算器 " + i, async () => {
    const route = pages.find(
      (x) =>
        x.url.startsWith("/tools/") &&
        x.url != "/tools/" &&
        x.html.includes('data-calc="' + i + '"'),
    );
    await goto(route.url);
    assert((await txt("output")).includes(k));
    if (i === 5) {
      await p.selectOption("#deal", { index: 54 });
      assert((await txt("output")).includes("18.33"));
      await p.selectOption("#deal", { index: 59 });
      assert((await txt("output")).includes("71.20"));
      return;
    }
    if (i === 1) {
      await p.selectOption("#period", "年付");
      await p.locator(".calc input").nth(0).fill("96");
      await p.locator(".calc input").nth(1).fill("60");
      assert((await txt("output")).includes("13.33"));
      await p.selectOption("#unit", "TB");
      await p.locator(".calc input").nth(1).fill("0.06");
      assert((await txt("output")).includes("13.33"));
      await p.locator(".calc input").nth(1).fill("0");
      assert((await txt("output")).includes("请输入"));
    }
    for (let v of ["", "-1", "1e15"]) {
      await p.locator(".calc input").first().fill(v);
      assert((await txt("output")).includes("请输入"));
    }
    await click(".calc [type=reset]");
    await p.waitForTimeout(80);
    assert((await txt("output")).includes(k));
  });
await check("移动端导航", async () => {
  await p.setViewportSize({ width: 390, height: 900 });
  await goto("/");
  await p.screenshot({ path: "reports/mobile.jpg" });
  await click("#menu");
  assert(await p.isVisible("nav"));
  await click("nav a");
  await p.waitForSelector("#filter");
});
await check("直接打开及刷新全部内容页", async () => {
  for (let page of pages.filter((o) => o.url != "/404.html")) {
    await goto(page.url);
    assert.equal((await p.reload()).status(), 200);
    assert.equal(await p.locator("h1").count(), 1);
  }
});
for (let path of [
  "/",
  "/brands/",
  "/coupons/",
  "/compare/",
  "/tools/traffic-cost/",
  "/guides/",
  "/research/price/",
  "/brands/trust-cloud/",
  "/pricing/",
]) {
  await goto(path);
  for (let width of [320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920]) {
    await p.setViewportSize({ width, height: 900 });
    let sw = await p.evaluate(() => document.documentElement.scrollWidth);
    if (sw > width) overflow.push([path, width, sw]);
  }
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  axe[path] = await p.evaluate(async () =>
    (
      await axe.run({
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
        },
      })
    ).violations.map((v) => [
      v.id,
      v.nodes.length,
      v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
    ]),
  );
}
await check("90 个布局检查", () => assert.deepEqual(overflow, []));
await check("脚本异常", () => assert.deepEqual(errors, []));
await check("axe 基础检查", () => assert(!Object.values(axe).flat().length));
await browser.close();
fs.writeFileSync(
  "reports/browser.json",
  JSON.stringify({ results, overflow, errors, axe, perf }, null, 2),
);
console.log(results.length, "tests", perf);
if (results.some((r) => r[1] === "FAIL")) process.exitCode = 1;
