import { chromium } from "playwright-core";
let b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
let p = await b.newPage();
p.on("pageerror", console.log);
for (let width of [1440, 390, 1024, 320, 768, 1920]) {
  await p.setViewportSize({ width, height: width > 1100 ? 1060 : 900 });
  await p.goto("http://localhost:4180/");
  await p.waitForTimeout(150);
  await p.screenshot({ path: "/tmp/" + width + ".jpg" });
}
await b.close();
