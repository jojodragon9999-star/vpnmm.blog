import { pages } from "../src/pages.ts";
import { hash, read, save } from "./inventory.mjs";
import fs from "node:fs";
const file = "content/revisions.json";
const old = fs.existsSync(file) ? JSON.parse(read(file)) : {};
for (const p of pages) {
  const rev = hash(p.title + p.desc + p.html);
  if (old[p.url]?.hash !== rev)
    old[p.url] = { hash: rev, date: new Date().toISOString().slice(0, 10) };
}
save(file, old);
