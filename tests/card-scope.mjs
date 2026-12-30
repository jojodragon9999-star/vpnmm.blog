import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.env.BASE || "http://127.0.0.1:4190";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const cases = [],
  navigation = [];
const approved = JSON.parse(fs.readFileSync("tests/approved.json"));
const output = "reports/v3/";
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  p.setDefaultTimeout(5000);
  for (const path of ["/", "/brands/"]) {
    await p.goto(base + path);
    const test = async (id, codes, n, amount) => {
      const el = p.locator('#results [data-id="' + id + '"]');
      assert(await el.isVisible(), id);
      const rows = await el.locator(".rows p").allTextContents();
      assert.equal(rows.length, n, id);
      if (amount) assert(rows[0].includes(amount), rows[0]);
      const actual = await el
        .locator(".coupon-shortcut:visible")
        .allTextContents();
      assert.deepEqual(actual, codes, id);
      assert.equal(
        await el.locator("a.btn").getAttribute("href"),
        approved.find((a) => a[0] === id)[2],
      );
      assert((await el.locator(".signup").innerText()).includes("佣金"));
      cases.push({ path, id, rows, actual });
    };
    const reset = async () => {
      await p.locator("#filter button").click();
      await p.waitForFunction(
        () =>
          document.querySelectorAll("#results .box:not([hidden])").length ===
            14 &&
          document.querySelectorAll(
            "#results .brand-codes [data-plans]:not([hidden])",
          ).length === 15,
      );
    };
    await p.selectOption("#cycle", "年付");
    for (const id of ["firefly", "flash-leap", "xingdaomeng"])
      await test(id, [], 1, "¥96");
    await test("edge-node", ["xk808"], 1, "¥89");
    await test("trust-cloud", ["kexin888"], 1, "¥96");
    assert(
      (await p.innerText('[data-id="trust-cloud"] .brand-codes')).includes(
        "档位待核实",
      ),
    );
    if (path === "/brands/")
      for (const id of ["edge-node", "firefly"])
        await p
          .locator('[data-id="' + id + '"]')
          .screenshot({ path: output + id + "-yearly.jpg" });
    await p.selectOption("#cycle", "一次性");
    await test("trust-cloud", [], 1, "¥50");
    await reset();
    await p.selectOption("#discount", "7.8折");
    await test("edge-node", ["by668"], 1, "120GB");
    await p.selectOption("#discount", "8折");
    await test("edge-node", ["xk808"], 4, "200GB");
    await reset();
    await p.selectOption("#amount", "50GB");
    await test("edge-node", [], 1, "¥15");
    await p.selectOption("#amount", "120GB");
    await test("edge-node", ["by668"], 1, "¥23.50起");
    await reset();
    await p.selectOption("#sort", "流量降序");
    await test("edge-node", ["xk808"], 4, "1000GB");
    await p.selectOption("#sort", "支付金额升序");
    await test("edge-node", ["by668", "xk808"], 4, "¥15");
    await p.fill("#word", "BY668");
    await test("edge-node", ["by668"], 1, "120GB");
    await p.selectOption("#cycle", "年付");
    assert(await p.isVisible("#empty"));
    await reset();
    await test("edge-node", ["by668", "xk808"], 4);
    await p.selectOption("#cycle", "年付");
    await p
      .locator('[data-id="edge-node"] .coupon-shortcut:visible')
      .press("Enter");
    await p.locator(".voucher:target [data-copy]").press("Enter");
    await p.waitForFunction(() =>
      document.querySelector("#toast span").textContent.includes("xk808"),
    );
    assert.equal(
      await p.evaluate(() => navigator.clipboard.readText()),
      "xk808",
    );
  }
  await p.close();
  for (const mode of ["normal", "noscript", "blocked"]) {
    const page = await b.newPage({ javaScriptEnabled: mode !== "noscript" });
    page.setDefaultTimeout(4000);
    if (mode === "blocked") await page.route("**/app.js*", (r) => r.abort());
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      for (const path of [
        "/",
        "/compare/",
        "/knowledge/traffic-reset/",
        "/brands/edge-node/",
      ]) {
        await page.goto(base + path);
        const normal = mode === "normal";
        const button = page.locator(normal ? "#menu" : "header summary");
        assert.equal(await page.isVisible("#search"), normal);
        await button.press("Enter");
        assert(await page.isVisible("#site-nav"), mode);
        const links = page.locator("#site-nav a");
        assert.deepEqual(
          await links.evaluateAll((es) => es.map((a) => a.pathname)),
          [
            "/brands/",
            "/pricing/",
            "/coupons/",
            "/guides/",
            "/knowledge/",
            "/tools/",
          ],
        );
        if (!normal) await page.keyboard.press("Tab");
        for (let i = 0; i < 6; i++) {
          const a = links.nth(i);
          assert(
            await a.evaluate((el) => el === document.activeElement),
            [mode, width, path, i].join(" "),
          );
          const r = await a.boundingBox();
          assert(r.x >= 0 && r.x + r.width <= width && r.height >= 40);
          if (i < 5) await page.keyboard.press("Tab");
        }
        if (mode === "noscript" && width === 390 && path === "/")
          await page.screenshot({ path: output + "nav-noscript.jpg" });
        if (normal) {
          await page.keyboard.press("Escape");
          assert(await button.evaluate((el) => el === document.activeElement));
        } else await button.press("Enter");
        assert(!(await page.isVisible("#site-nav")));
        navigation.push({ mode, width, path });
      }
    }
    await page.close();
  }
  fs.writeFileSync(
    output + "scope-checks.json",
    JSON.stringify({ time: new Date(), cases, navigation }, null, 2),
  );
  console.log(
    "PASS",
    cases.length,
    "coupon checks,",
    navigation.length,
    "menu cases",
  );
} finally {
  await b.close();
}
