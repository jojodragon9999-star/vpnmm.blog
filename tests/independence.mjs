import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { plans } from "../src/data.ts";
import { sliceBudget } from "../src/depth.ts";
const script = `
import {pages} from './src/pages.ts'
import {plans} from './src/data.ts'
import {sliceBudget} from './src/depth.ts'
if(pages.some(p=>p.html.includes('rel="nofollow sponsored')))throw Error('active affiliate found')
console.log(JSON.stringify([plans,sliceBudget(150,30),plans.toSorted((x,y)=>x.actualPrice-y.actualPrice)]))
`;
const off = JSON.parse(
  execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    env: { ...process.env, NO_PROMOTION: "1" },
  }),
);
assert.deepEqual(off, [
  plans,
  sliceBudget(150, 30),
  plans.toSorted((x, y) => x.actualPrice - y.actualPrice),
]);
console.log(
  "PASS promotion off: identical 60 records, costs, sort and budget set, no active static registration",
);
