import {chromium} from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']})
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
await page.addInitScript(()=>{
 window.events={}
 new PerformanceObserver(list=>{for(let e of list.getEntries())if(e.interactionId)events[e.interactionId]=Math.max(events[e.interactionId]||0,e.duration)}).observe({type:'event',durationThreshold:16,buffered:true})
})
await page.goto('http://127.0.0.1:4190/')
await page.tap('#menu');await page.tap('#menu')
await page.tap('#search');await page.keyboard.type('IEPL',{delay:80});await page.waitForSelector('#hits a');await page.keyboard.press('Escape')
await page.locator('#word').focus();await page.keyboard.type('firefly',{delay:100})
assert.equal(await page.locator('#results .box:visible').count(),1)
await page.tap('#filter button')
await page.locator('summary').last().focus()
await page.keyboard.press('Enter')
assert(await page.locator('details').last().evaluate(el=>el.open))
await page.waitForTimeout(500)
let metrics=await page.evaluate(()=>({timingsMs:events,longestObservedMs:Math.max(0,...Object.values(events)),lowerLimitMs:16}))
fs.writeFileSync('reports/interaction.json',JSON.stringify(metrics,null,2))
console.log(metrics)
await browser.close()
