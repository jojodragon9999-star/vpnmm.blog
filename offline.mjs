import fs from 'node:fs'
import {load} from 'cheerio'
const read=f=>fs.readFileSync('dist/'+f,'utf8')
let assets={},pages={}
for(let file of fs.readdirSync('dist',{recursive:true})){
 if(/\.(webp|svg)$/.test(file))assets['/'+file]='data:image/'+(file.endsWith('svg')?'svg+xml':'webp')+';base64,'+fs.readFileSync('dist/'+file).toString('base64')
 if(!file.endsWith('.html'))continue
 let $=load(read(file));$('script[src]').remove();$('img').removeAttr('srcset')
 pages['/'+file.replace(/index\.html$/,'')]=[$('head > title').text(),$('body').attr('class')||'',$('body').html()]
}
assets['/catalog.json']='data:application/json;base64,'+fs.readFileSync('dist/catalog.json').toString('base64')
let js=read('app.js').replace('await (await fetch("/search.json")).json()','searchIndex').replace('location.search','route.search').replace('location.href =','location.hash =')
const embed=x=>JSON.stringify(x).replaceAll('<','\\u003c')
fs.writeFileSync('../VPNMM-preview.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>专线vpn 私有预览</title><style>${read('style.css').replace(/url\(([^)]+)\)/g,(_,f)=>'url('+assets[f]+')')}</style><body><script>
const pages=${embed(pages)},assets=${embed(assets)},searchIndex=${embed(JSON.parse(read('search.json')))}
function init(route){${js}}
function show(){
 const path=location.hash.slice(1)||'/'
 const route=new URL(path,'https://vpnmm.blog/')
 const [title,cls,html]=pages[route.pathname]||pages['/404.html']
 document.title=title;document.body.className=cls;document.body.innerHTML=html
 for(let i of document.images)i.src=assets[i.getAttribute('src')]
 for(let a of document.links){
 let h=a.getAttribute('href')
 if(h==='/catalog.json'){a.href=assets[h];a.download='catalog.json'}
 else if(h.startsWith('/'))a.href='#'+h
 else if(h.startsWith('#'))a.href='#'+route.pathname+route.search+h
 }
 init(route)
 window.scrollTo(0,0)
 if(route.hash)document.getElementById(route.hash.slice(1))?.scrollIntoView()
}
document.addEventListener('click',e=>{let h=e.target.closest('a')?.getAttribute('href');if(h?.startsWith('/')){e.preventDefault();location.hash=h}})
window.onhashchange=show
show()
</script></body></html>`)
