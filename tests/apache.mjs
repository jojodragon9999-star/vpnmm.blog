import { request } from "node:http";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
let logs = [];
for (let [path, host, status, expected] of [
  ["/not-found/", "localhost", 404, "航线未找到"],
  ["/brands", "localhost", 301, "/brands/"],
  ["/brands/index.html", "localhost", 301, "/brands/"],
  ["/brands/", "www.vpnmm.blog", 301, "https://vpnmm.blog/brands/"],
  ["/coupons/", "vpnmm.blog", 301, "https://vpnmm.blog/coupons/"],
  [
    "/brands/index.html?gb=60GB",
    "www.vpnmm.blog",
    301,
    "https://vpnmm.blog/brands/?gb=60GB",
  ],
  ["/brands", "vpnmm.blog", 301, "https://vpnmm.blog/brands/"],
  [
    "/brands//trust-cloud/",
    "vpnmm.blog",
    301,
    "https://vpnmm.blog/brands/trust-cloud/",
  ],
  [
    "/brands/%74rust-cloud/",
    "vpnmm.blog",
    301,
    "https://vpnmm.blog/brands/trust-cloud/",
  ],
  ["/app.js", "localhost", 200, "max-age=3600"],
  ["/app.js", "localhost", 200, "gzip"],
  ["/sky.webp", "localhost", 200, "max-age=604800"],
  ["/pricing/", "localhost", 200, "gzip"],
]) {
  await new Promise((resolve, reject) =>
    request(
      {
        hostname: "127.0.0.1",
        port: 4190,
        path,
        headers: {
          Host: host,
          "Accept-Encoding": expected === "gzip" ? "gzip" : "identity",
        },
      },
      (res) => {
        let body = "";
        res.on("data", (d) => (body += d));
        res.on("end", () => {
          try {
            assert.equal(res.statusCode, status);
            assert((JSON.stringify(res.headers) + body).includes(expected));
            logs.push([path, host, status, expected, "PASS"]);
            resolve();
          } catch (e) {
            reject(e);
          }
        });
      },
    )
      .on("error", reject)
      .end(),
  );
}
writeFileSync("reports/apache.json", JSON.stringify(logs, null, 2));
