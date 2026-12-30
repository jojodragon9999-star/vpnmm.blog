import fs from "node:fs";
import { createHash } from "node:crypto";
import { load } from "cheerio";
import { pages } from "../src/pages.ts";
export const base = "https://vpnmm.blog",
  dir = "reports/v3/",
  read = (f) => fs.readFileSync(f, "utf8"),
  save = (f, x) =>
    fs.writeFileSync(f, typeof x === "string" ? x : JSON.stringify(x, null, 2)),
  hash = (x) => createHash("sha256").update(x).digest("hex"),
  id = (u) =>
    "vpnmm-" + (u.slice(1).replace(/\/$/, "").replaceAll("/", "-") || "home"),
  clean = (s) => s.replace(/\s+/g, " ").trim();
export function snapshot() {
  const source = pages.map((p) => p.url),
    files = fs.readdirSync("dist", { recursive: true });
  const routes = files
    .filter((f) => f.endsWith(".html"))
    .map((f) => "/" + f.replace(/index\.html$/, ""));
  const loc = (f) =>
    load(read("dist/" + f), { xml: true })("loc")
      .toArray()
      .map((o) => new URL(o.children[0].data).pathname);
  const xml = loc("sitemap.xml").flatMap((u) => loc(u.slice(1)));
  let links = [],
    pars = new Map(),
    meta = [],
    states = new Set();
  for (const u of routes) {
    const $ = load(read("dist" + u + (u.endsWith("/") ? "index.html" : "")));
    $("a").each((i, e) => {
      let a = $(e),
        v = new URL(a.attr("href"), base + u);
      if (v.origin !== base || v.pathname === "/catalog.json") return;
      if (v.search) states.add(v.pathname + v.search);
      const zone =
        [
          "header",
          "footer",
          ".crumb",
          ".reader-answer",
          "article section",
          "dialog",
          ".editorial",
          "table",
          "article",
        ].find((k) => a.closest(k).length) || "main";
      links.push({
        from: u,
        to: v.pathname,
        anchor: clean(a.text()),
        hash: decodeURIComponent(v.hash.slice(1)),
        params: v.search,
        zone,
      });
    });
    const m = $("main").clone();
    m.find(
      "dialog,nav,table,form,.crumb,.card,.voucher,.pass,.feature,.brand-actions,.rows,button,script,style,svg,code,pre,aside,[hidden],details:not([open]),.toc,.buddy,.barcode,.more,.btn,small,output",
    ).remove();
    const article = m.find("article"),
      ps = [
        ...new Set(
          (article.length ? article.find("section p") : m.find("p"))
            .toArray()
            .map((e) => clean($(e).text()))
            .filter(Boolean),
        ),
      ];
    for (let p of ps) pars.set(p, 1 + (pars.get(p) || 0));
    const text = clean(m.text());
    meta.push({
      pageId: id(u),
      url: u,
      canonicalURL: $("link[rel=canonical]").attr("href"),
      title: $("head > title").text(),
      h1: clean($("h1").text()),
      description: $("[name=description]").attr("content"),
      source: source.includes(u),
      sitemap: xml.includes(u),
      indexRule: $("[name=robots]").attr("content"),
      indexed: null,
      depth: u.split("/").filter(Boolean).length,
      ps,
      text,
      signature: hash(text),
      ids: $("[id]")
        .toArray()
        .map((o) => o.attribs.id),
      forms: $("main form").length,
      tables: $("main table").length,
      charts: $("main svg[role=img],main table:has(.track)").length,
      chapterMap: Object.fromEntries(
        $("article section[id]>h2,article h3[id],.reader-answer h3")
          .toArray()
          .map((o) => [
            clean($(o).text()),
            o.attribs.id || $(o).parent().attr("id"),
          ]),
      ),
      questions: $(
        "main summary,.editorial h2,article h2,article h3[id],.reader-answer h3",
      )
        .toArray()
        .map((o) => clean($(o).text())),
      data: clean($("main table").text()),
      links: $('main a[href*="code="]').length,
      updated: $("time").text(),
    });
  }
  for (const p of meta) {
    const unique = p.ps.filter((x) => pars.get(x) === 1);
    p.fingerprints = unique.map(hash);
    p.han = (unique.join("").match(/\p{Script=Han}/gu) || []).length;
    p.inbound = links.filter((l) => l.to === p.url && l.from !== p.url).length;
    p.outbound = links.filter((l) => l.from === p.url).length;
  }
  return {
    at: new Date().toISOString(),
    source,
    xml,
    routes,
    union: [
      ...new Set([...source, ...routes, ...xml, ...links.map((l) => l.to)]),
    ],
    states: [...states],
    meta,
    links,
  };
}
if (process.argv[2] === "freeze" && !fs.existsSync("baseline/before.json")) {
  const x = snapshot();
  save("baseline/before.json", x);
  save("baseline/catalog.json", JSON.parse(read("dist/catalog.json")));
  console.log(
    x.union.length,
    x.xml.length,
    x.links.length,
    x.meta.filter((o) => o.han > 1000).map((o) => [o.url, o.han]),
  );
}
