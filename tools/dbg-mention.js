const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const fs=require('fs');
const probe=JSON.parse(fs.readFileSync(process.env.TEMP+'/probe.json','utf8'));
const BASE='http://127.0.0.1:8099';
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const p=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
  p.on('console',m=>{if(m.type()==='error')errs.push('C '+m.text().slice(0,150));});
  await p.goto(BASE+'/index.html',{waitUntil:'domcontentloaded'});await p.waitForTimeout(2000);
  await p.evaluate(async c=>{await cloud.auth.signInWithPassword({email:c.email,password:c.password});},probe);
  await p.goto(BASE+'/discuss.html',{waitUntil:'domcontentloaded'});await p.waitForTimeout(4000);
  const r=await p.evaluate(async()=>{
    const log={};
    log.a=document.querySelectorAll('.post-item').length;
    log.b=document.querySelectorAll('[data-owner]').length;
    log.c=document.querySelectorAll('.post-item [data-owner]').length;
    log.ownerParents=Array.from(document.querySelectorAll('[data-owner]')).map(n=>{
      let path=[],x=n;while(x&&x!==document.body&&path.length<6){path.push(x.tagName+'.'+(x.className||'').toString().split(' ')[0]);x=x.parentElement;}return path.join(' < ');
    });
    log.ownerHtml=Array.from(document.querySelectorAll('[data-owner]')).map(n=>n.outerHTML.slice(0,120));
    const node=document.querySelector('[data-owner]');
    log.tag=node?node.tagName+'.'+node.className:'none';
    log.name=node?node.dataset.name:null;
    if(node){
      node.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,pointerType:'touch'}));
      await new Promise(r=>setTimeout(r,3500));
      log.toast=(document.getElementById('scToast')||{}).textContent||null;
      const ta=document.querySelector('.post-thread textarea');
      log.ta=ta?ta.value:null;
      log.threadHidden=!!document.querySelector('.post-thread.is-hidden');
      log.threadHtml=(document.querySelector('.post-thread')||{}).innerHTML||'';
      log.focused=document.activeElement?document.activeElement.tagName+'.'+document.activeElement.className:'';
      log.toastExists=!!document.getElementById('scToast');
    }
    return log;
  });
  console.log(JSON.stringify(r));
  console.log('ERRS',JSON.stringify(errs.slice(0,5)));
  await b.close();
})();
