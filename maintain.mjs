import fs from 'node:fs'
import {Converter} from 'opencc-js'
import assert from 'node:assert/strict'
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'))
const [,,file]=process.argv
const source=file?read(file):[]
const simp=Converter({from:'tw',to:'cn'})
const normalize=t=>simp(t.normalize('NFKC').toLowerCase()).replace(/[\s，。?？·｜]/g,'')
const synonyms=new Map([['機場優惠券','机场优惠券'],['年繳','年付'],['年缴','年付'],['优惠代码','优惠码'],['折扣码','优惠码'],['月缴','月付']])
const key=t=>[...synonyms].reduce((s,[a,b])=>s.replaceAll(a,b),normalize(t))
const urls=new Set(read('reports/coverage.json').map(x=>x.path))
const existing=new Map(read('reports/keywords.json').map(k=>[key(k.keyword),k]))
let incoming=new Map(),review=[],changes=[]
for(let row of source){
 assert(['GSC','Bing','site','feedback','brand','client','analytics'].includes(row.source))
 assert(/^\d{4}-\d\d-\d\d$/.test(row.date))
 if(row.keyword){
 let k=key(row.keyword)
 if(!k||k.length>120||k.includes('://')||k.includes('@'))throw Error('请仅导入脱敏关键词')
 const u=new URL(row.path||'/','https://vpnmm.blog')
 assert.equal(u.hostname,'vpnmm.blog')
 const known=existing.get(k)
 const entry=incoming.get(k)||{keyword:k,paths:[],sources:[],target:known?.targetUrl??null,category:known?.intent||'待研究'}
 entry.paths=[...new Set([...entry.paths,u.pathname])]
 entry.sources=[...new Set([...entry.sources,row.source])]
 if(entry.paths.length>1||!urls.has(u.pathname)||known&&new URL(known.targetUrl).pathname!==u.pathname)review.push(k)
 incoming.set(k,entry)
 }else{
 assert(row.entity&&row.field&&row.evidence)
 changes.push({source:row.source,date:row.date,entity:row.entity,field:row.field,old:row.old,value:row.value,evidence:row.evidence,status:'待复核'})
 }
}
let out={candidates:[...incoming.values()].filter(x=>!x.target),duplicatesOrGaps:[...new Set(review)],changes,matched:[...incoming.values()].filter(x=>x.target)}
fs.writeFileSync('reports/inbox.json',JSON.stringify(out,null,2))
console.log('候选',out.candidates.length,'需复查',review.length,'变更',changes.length)
