import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { load } from "cheerio";
import assert from "node:assert/strict";
import { brands, plans } from "../src/data.ts";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const base = process.env.BASE || "http://127.0.0.1:4190";
const errors = [];
let count = 0;
const pass = (t) => {
  console.log("PASS", t);
  count++;
};
const p = await browser.newPage({
  permissions: ["clipboard-read", "clipboard-write"],
  viewport: { width: 1440, height: 940 },
});
p.setDefaultTimeout(8000);
p.on("pageerror", (e) => errors.push(e.message));
await p
  .context()
  .route("https://**/*", (r) => r.fulfill({ body: "offline test" }));
for (const [section, n] of [
  ["", 53],
  ["monthly/", 43],
  ["yearly/", 14],
  ["pay-as-you-go/", 3],
]) {
  const $ = load(readFileSync("dist/pricing/" + section + "index.html"));
  let rows = $(".rates tbody tr");
  assert.equal(rows.length, n);
  rows.each((_, tr) => {
    const cells = $(tr).find("td");
    const b = brands.find((b) => b.url === cells.eq(0).find("a").attr("href"));
    const plan = b.plans.find(
      (o) => cells.eq(0).text() === b.name + " · " + o.planName,
    );
    const expected = b.coupons.find(
      (c) => !c.excludedPlanIds.includes(plan.planId),
    );
    assert.equal(cells.find("[data-copy]").attr("data-copy"), expected?.code);
    const a = cells.find(".signup a");
    assert.equal(a.attr("href"), b.registrationUrl);
    assert.equal(a.attr("target"), "_blank");
    assert.equal(a.attr("rel"), "nofollow sponsored noopener");
  });
  pass(section + " " + n + " 套餐和入口");
}
await p.goto(base + "/pricing/");
const copy = async (sel, code) => {
  let old = p.url();
  await p.locator(sel).first().click();
  await p.waitForFunction(
    (c) => document.querySelector("#toast span").textContent === "已复制 " + c,
    code,
  );
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), code);
  assert.equal(p.url(), old);
};
await copy(".rates code", "kexin888");
const [win] = await Promise.all([
  p.context().waitForEvent("page"),
  p.locator(".rates .btn").first().click(),
]);
await win.waitForLoadState();
assert.equal(win.url(), brands[0].registrationUrl);
await win.close();
pass("价格表复制和隔离注册跳转");
await p.goto(base + "/compare/?ids=edge-node");
const pick = (i) =>
  p.locator("select[data-brand]").first().selectOption({ index: i });
assert.equal(await p.locator("[data-copy]").count(), 0);
await pick(1);
await copy("#compareTable code", "by668");
await pick(2);
await copy("#compareTable code", "xk808");
await p.locator("[value=firefly]").check();
assert.equal(await p.inputValue("[data-brand=edge-node]"), "极界专享套餐");
await pick(3);
assert.equal(await p.locator("#compareTable [data-copy]").count(), 1);
assert.equal(
  await p.locator("#compareTable .signup a").last().getAttribute("href"),
  brands.at(-1).registrationUrl,
);
await p.evaluate(() =>
  Object.defineProperty(navigator, "clipboard", { value: null }),
);
await p.locator("#compareTable [data-copy]").press("Enter");
assert.equal(await p.evaluate(() => String(getSelection())), "xk808");
pass("多品牌切档、保留选项、分码、键盘和手选");
await p.goto(base + "/tools/multiplier/");
const output = async (text) =>
  assert(
    (await p.locator("output").first().innerText()).includes(text),
    await p.locator("output").first().innerText(),
  );
await output("20 GB");
let inputs = p.locator(".calc input");
await inputs.first().fill("20");
await p.selectOption("#mode", "已计费");
await output("已计费 20 GB");
assert(await inputs.last().isDisabled());
await p.selectOption("#mode", "实际传输");
for (const v of ["", "0", "-2", "1e20"]) {
  await inputs.last().fill(v);
  await output("请输入");
}
await inputs.last().fill("1.25");
await output("25 GB");
await inputs.first().fill("0");
await output("0 GB");
await p.click(".calc [type=reset]");
await p.waitForTimeout(90);
await output("20 GB");
pass("实际传输与已计费、倍率边界");
await p.goto(base + "/knowledge/traffic-multiplier/reconcile/");
await output("预计计费 12 GB");
await p.fill("#meter", "12.5");
await output("0.5 GB");
for (const v of ["", "-1", "1e20", "0"]) {
  await p.fill("#rateB", v);
  await output("请输入");
}
pass("多段核账和缺失值");
await p.goto(base + "/research/price/budget/");
await output("11 档 · 10 家");
await p.check("#exact");
await output("10 档 · 9 家");
await p.fill("#cap", "50");
await p.fill("#floor", "300");
await output("9 档");
await p.fill("#floor", "301");
await output("4 档");
await p.fill("#cap", "0");
await output("没有匹配");
for (const v of ["", "-2", "1e12"]) {
  await p.fill("#cap", v);
  await output("请输入");
}
await p.fill("#cap", "49.5");
await output("4 档");
pass("含边界筛选、约价、品牌去重和异常输入");
await p.click("#search");
for (const [term, path] of [
  ["TRUST CLOUD", "/brands/trust-cloud/"],
  ["可信云96元是月付还是年付？", "/brands/trust-cloud/"],
  ["一次搬家", "/guides/#part22"],
  ["分段核对账单", "/knowledge/traffic-multiplier/reconcile/"],
  ["kexin888", "/brands/trust-cloud/"],
]) {
  await p.fill("#query", term);
  await p
    .locator('#hits a[href="' + path + '"]')
    .first()
    .waitFor();
}
await p.fill("#query", "<script>!");
assert(await p.isVisible("#none"));
await p.fill("#query", "");
assert.equal(await p.locator("#hits a").count(), 0);
await p.keyboard.press("Escape");
pass("别名、自然问题、章节、特有词、空白与特殊输入");
for (const width of [360, 390, 768, 1280, 1440]) {
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    hasTouch: width <= 768,
  });
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of [
    "/pricing/",
    "/compare/?ids=trust-cloud,edge-node",
    "/research/price/budget/",
    "/guides/",
    "/pricing/yearly/",
    "/tools/multiplier/",
  ]) {
    await page.goto(base + path);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      path + width,
    );
    if (path === "/pricing/") {
      await page
        .locator(".rates")
        .first()
        .evaluate((el) => el.scrollIntoView());
      await page.screenshot({ path: "reports/v3/pricing-" + width + ".jpg" });
      if (width < 768) {
        await page.locator(".tap-code").first().tap();
        await page.locator("#toast:visible").waitFor();
      }
    }
    if (path === "/guides/") {
      await page.locator("article summary").press("Enter");
      await page.click('article details a[href="#part22"]');
      await page.waitForTimeout(150);
      assert(
        await page.evaluate(
          () =>
            document.querySelector("#part22").getBoundingClientRect().top >=
            document.querySelector("header").getBoundingClientRect().bottom - 2,
        ),
      );
      if (width === 390 || width === 1280)
        await page.screenshot({ path: "reports/v3/guide-" + width + ".jpg" });
    }
    if (width === 390 && path.startsWith("/compare/"))
      await page.screenshot({ path: "reports/v3/compare-mobile.jpg" });
  }
  await page.close();
  pass(width + "px 布局与目录");
}
assert.deepEqual(errors, []);
console.log(count + " groups passed · 0 page errors");
await browser.close();
