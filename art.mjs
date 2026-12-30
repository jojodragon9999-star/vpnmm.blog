import fs from "node:fs";
import { chromium } from "playwright-core";
import { icon } from "./src/ui.ts";
import { pages } from "./src/pages.ts";
import { brands } from "./src/data.ts";
fs.mkdirSync("public/art", { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
let p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const img = (f) =>
  "data:image/webp;base64," +
  fs.readFileSync("public/" + f + ".webp").toString("base64");
await p.setContent(
  `<style>body{margin:0;background:linear-gradient(90deg,#fff0fbcc,transparent),url(${img("sky")}) center/cover;font:900 78px/1.24 "Noto Sans CJK SC";color:#501334;padding:110px 85px}img{position:absolute;right:0;bottom:0}b{color:#c83172}small{font-size:29px;display:block;margin:30px 0}</style><img src="${img("aya")}" width="610"><small>专线vpn　/　VPNMM.BLOG</small>专线怎么选？<br><b>先看月用量。</b><small>樱空航站楼　·　Sakura Terminal</small>`,
);
await p.screenshot({ path: "public/og.jpg", quality: 90 });
await browser.close();
fs.chmodSync("public/og.jpg", 0o644);
for (let [i, page] of pages.entries()) {
  let b = brands.find((b) => b.url === page.url);
  let glyph =
    [
      "Cloud",
      "Wind",
      "Orbit",
      "Sparkles",
      "Zap",
      "Globe",
      "Rabbit",
      "Radio",
      "Network",
      "Moon",
      "Plane",
      "Eye",
      "Mountain",
      "Route",
    ][b?.index] ||
    [
      "BookOpen",
      "ChartColumn",
      "Compass",
      "Cable",
      "Map",
      "Ticket",
      "Notebook",
    ][i % 7];
  let color = ["#bc3371", "#7563bd", "#466cb9", "#b35242"][i % 4];
  fs.writeFileSync(
    "public/art/" +
      (page.url.split("/").filter(Boolean).join("-") || "main") +
      ".svg",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 210"><g transform="rotate(-8 180 100)"><rect x="33" y="50" width="304" height="132" rx="22" fill="${color}" opacity=".28"/><rect x="27" y="34" width="304" height="136" rx="22" fill="#fff" opacity=".95"/><path d="M268 34V170" stroke="${color}" stroke-dasharray="5 5"/><circle cx="90" cy="100" r="45" fill="${color}" opacity=".13"/><g transform="translate(62 72)" color="${color}">${icon(glyph, 56)}</g><text x="148" y="90" fill="${color}" font-size="17" font-family="sans-serif" font-weight="bold">VPNMM</text><text x="148" y="125" fill="${color}" font-family="monospace" font-size="22">SK ${String(i).padStart(3, "0")}</text>${Array.from({ length: 21 }, (_, j) => `<path d="M285 ${60 + j * 4}h28" stroke="${color}" stroke-width="${1 + ((j + i) % 3)}"/>`).join("")}</g></svg>`,
  );
}
