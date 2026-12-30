import {chromium} from 'playwright-core'
import fs from 'node:fs'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
let p=await b.newPage({offline:true});p.setDefaultTimeout(2500);p.on('pageerror',e=>console.log(e.message))
await p.setContent(fs.readFileSync('../VPNMM-preview.html','utf8'),{timeout:15000})
console.log(await p.title(),await p.locator('.aya').evaluate(i=>i.naturalWidth))
await p.click('.flows a');console.log(await p.inputValue('#amount'))
await p.locator('input[type=checkbox]:visible').first().click();await p.click('#compare');console.log(await p.innerText('#compareTable'))
await p.click('#search');await p.fill('#query','可信云机场');await p.click('#hits a');console.log(await p.innerText('h1'))
await b.close()
