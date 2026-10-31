const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.text()))errs.push(m.text().slice(0,140));});
  await p.goto('http://127.0.0.1:8099/era.html?era=19',{waitUntil:'networkidle',timeout:60000});
  await p.waitForTimeout(4000);
  const r1=await p.evaluate(()=>({groups:document.querySelectorAll('.era-group, .eg-block, section').length,
    figs:document.querySelectorAll('.photo-grid figure').length,
    meta:(document.getElementById('eraMeta')||{}).textContent,
    titles:Array.from(document.querySelectorAll('.era-group-head h2, .eg-title, h2')).map(x=>x.textContent.trim()).slice(0,6)}));
  console.log('era19',JSON.stringify(r1));
  // 滚动到底加载懒图
  for(let i=0;i<6;i++){await p.evaluate(()=>window.scrollBy(0,1200));await p.waitForTimeout(600);}
  const broken=await p.evaluate(()=>Array.from(document.querySelectorAll('.photo-grid img')).filter(i=>i.complete&&i.naturalWidth===0).length);
  console.log('broken',broken,'errs',JSON.stringify(errs.slice(0,3)));
  await p.screenshot({path:'tools/era19.png'});
  await b.close();
})();
