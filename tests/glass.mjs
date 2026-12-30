import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { load } from "cheerio";
import fs from "node:fs";
let cards = 0;
for (const file of fs
  .readdirSync("dist", { recursive: true })
  .filter((f) => f.endsWith(".html"))) {
  const $ = load(fs.readFileSync("dist/" + file, "utf8"));
  assert(!/查看使用条件|折扣待核实|如何核对优惠限制/.test($("body").text()));
  assert.equal(
    $(".voucher details,.voucher p,.voucher small:not(.signup small)").length,
    0,
  );
  $(".voucher").each((_, e) => {
    cards++;
    assert.equal($(e).find(".signup small").text(), "推广链接 · 可能获佣金");
    assert.equal($(e).find("[data-copy],a.btn,a.more").length, 3);
  });
  if ($("#trust-cloud").length)
    assert.equal($("#trust-cloud em").text(), "8折");
}
assert.equal(cards, 33);
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await b.newPage({ reducedMotion: "reduce" });
const root = process.env.BASE || "http://127.0.0.1:3000";
p.setDefaultTimeout(2500);
for (let width of [
  320, 360, 375, 390, 414, 768, 960, 961, 1024, 1280, 1440, 1920,
]) {
  await p.setViewportSize({ width, height: 850 });
  await p.goto(root + "/coupons/#trust-cloud");
  await p.waitForFunction(() => scrollY > 100);
  const info = await p.evaluate(() => {
    const h = document.querySelector("header"),
      box = h.getBoundingClientRect();
    return {
      position: getComputedStyle(h).position,
      blur: getComputedStyle(h).backdropFilter,
      top: box.top,
      bottom: box.bottom,
      anchor: document.querySelector("#trust-cloud").getBoundingClientRect()
        .top,
      overflow: h.scrollWidth - h.clientWidth,
    };
  });
  assert(
    info.position === "fixed" &&
      info.blur.includes("blur") &&
      info.top >= 0 &&
      info.bottom <= info.anchor + 1 &&
      info.overflow <= 1,
    JSON.stringify({ width, info }),
  );
  if ([390, 1440].includes(width))
    await p.screenshot({
      path: "reports/coupons-" + width + ".jpg",
      quality: 92,
    });
  if (width < 961) {
    await p.click("#menu");
    assert(await p.isVisible("nav"));
    await p.keyboard.press("Escape");
    assert(!(await p.isVisible("nav")));
  }
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  assert(
    await p
      .locator("header")
      .evaluate((e) => e.getBoundingClientRect().top <= 22),
  );
}
await p.goto(root + "/brands/");
await p.selectOption("#discount", "8折");
assert(await p.isVisible('[data-id="trust-cloud"]'));
await p.selectOption("#discount", "9折");
assert(!(await p.isVisible('[data-id="trust-cloud"]')));
await p.goto(root + "/brands/trust-cloud/");
assert.equal(await p.innerText(".voucher em"), "8折");
await b.close();
console.log(
  "PASS: 33 cards, 12 viewport sizes, fixed header and anchor offsets, mobile menu, 8折 filter and trust-cloud",
);
