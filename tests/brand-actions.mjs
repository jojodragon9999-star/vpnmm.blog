import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const approved = JSON.parse(fs.readFileSync("tests/approved.json"));
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const base = process.env.BASE || "http://127.0.0.1:3000";
const context = await browser.newContext({
  viewport: { width: 1476, height: 840 },
});
let intercepted = 0;
await context.route("https://**/*", (route) => {
  intercepted++;
  return route.fulfill({ contentType: "text/html", body: "local test only" });
});
const p = await context.newPage();
p.setDefaultTimeout(10000);
const check = async (p) => {
  const cards = p.locator("#results > [data-id]");
  assert.equal(await cards.count(), 14);
  for (const [id, name, url, codes] of approved) {
    const card = p.locator('#results [data-id="' + id + '"]');
    const reg = card.locator("a.btn");
    assert.equal(await reg.getAttribute("href"), url);
    assert.equal(await reg.getAttribute("rel"), "nofollow sponsored noopener");
    assert.equal(await reg.getAttribute("target"), "_blank");
    assert((await reg.getAttribute("aria-label")).includes(name));
    assert.deepEqual(
      await card.locator(".coupon-shortcut").allTextContents(),
      codes,
    );
    assert(
      (await card.locator(".more").getAttribute("href")).endsWith(
        "/brands/" + id + "/",
      ),
    );
  }
};
for (const path of ["/", "/brands/#filter"]) {
  await p.goto(base + path);
  await check(p);
  if (path === "/") continue;
  for (const width of [
    1476, 1440, 1280, 1024, 960, 768, 414, 390, 375, 360, 320,
  ]) {
    await p.setViewportSize({ width, height: 840 });
    await p.waitForTimeout(240);
    if ([1476, 390].includes(width)) {
      await p
        .locator(width === 390 ? "#count" : "#filter")
        .evaluate((e) => e.scrollIntoView());
      await p.screenshot({ path: "reports/brands-" + width + ".jpg" });
    }
    assert.deepEqual(
      await p.evaluate(() =>
        [...document.querySelectorAll(".brand-actions a")]
          .filter((el) => {
            const r = el.getBoundingClientRect(),
              box = el.closest(".box").getBoundingClientRect();
            return (
              r.left < box.left ||
              r.right > box.right ||
              r.width < 40 ||
              r.height < 35 ||
              el.scrollWidth > el.clientWidth + 1
            );
          })
          .map((el) => el.innerText),
      ),
      [],
      String(width),
    );
  }
  await p.setViewportSize({ width: 1476, height: 840 });
  await p.selectOption("#sort", { index: 1 });
  for (const [id, , url] of approved) {
    const [popup] = await Promise.all([
      context.waitForEvent("page"),
      p.locator('#results [data-id="' + id + '"] a.btn').click(),
    ]);
    await popup.waitForLoadState();
    assert.equal(popup.url(), url);
    await popup.close();
  }
  assert.equal(intercepted, 14);
  await p.selectOption("#line", "BGP");
  assert.deepEqual(
    (
      await p
        .locator("#results .box:visible")
        .evaluateAll((es) => es.map((e) => e.dataset.id))
    ).sort(),
    ["sogo-cloud", "yunjiexian"],
  );
  await p.locator("#filter button").click();
  await p.locator('#results [data-id="edge-node"]').waitFor();
  for (const [i, code] of ["by668", "xk808"].entries()) {
    await p.locator('[data-id="edge-node"] .coupon-shortcut').nth(i).click();
    await p.locator(".voucher:target").waitFor();
    assert.equal(await p.locator(".voucher:target code").textContent(), code);
    await p.goBack();
  }
}
const off = await browser.newPage({ offline: true });
await off.setContent(fs.readFileSync("../VPNMM-preview.html", "utf8"));
await check(off);
await off.evaluate(() => (location.hash = "/brands/"));
await off.waitForSelector("body:not(.home) #results");
await check(off);
console.log(
  "PASS 14 brands on home and library, preview and offline, 11 widths, 14 intercepted register clicks after sorting, BGP filter, two edge-node coupon anchors",
);
await browser.close();
