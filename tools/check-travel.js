const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const fs=require('fs');
const probe=JSON.parse(fs.readFileSync(process.env.TEMP+'/probe.json','utf8'));
const BASE='http://127.0.0.1:8099';
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const p=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.text()))errs.push(m.text().slice(0,160));});
  await p.goto(BASE+'/index.html',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(2200);
  await p.evaluate(async c=>{await cloud.auth.signInWithPassword({email:c.email,password:c.password});},probe);
  await p.goto(BASE+'/travel.html',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(3500);
  console.log('list', JSON.stringify(await p.evaluate(()=>({
    cards:document.querySelectorAll('.tpost-card').length,
    titles:Array.from(document.querySelectorAll('.tpost-title')).map(x=>x.textContent.trim())
  }))));
  await p.goto(BASE+'/travel-post.html?id=yokohama-1',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(4500);
  console.log('post', JSON.stringify(await p.evaluate(()=>({
    title:(document.getElementById('tpTitle')||{}).textContent,
    figs:document.querySelectorAll('.tp-fig').length,
    h2:Array.from(document.querySelectorAll('#tpArticle h2')).map(x=>x.textContent.trim()).slice(0,8),
    paras:document.querySelectorAll('#tpProse p').length,
    notes:document.querySelectorAll('.tp-note').length,
    broken:Array.from(document.querySelectorAll('.tp-fig img')).filter(i=>i.complete&&i.naturalWidth===0).length
  }))));
  await p.screenshot({path:'tools/travel-1.png',fullPage:false});
  console.log('errs',JSON.stringify(errs.slice(0,4)));
  await b.close();
})();
