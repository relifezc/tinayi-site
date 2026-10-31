const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const p=await b.newPage();
  await p.goto('https://tinayi.com/index.html',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(2000);
  const out = await p.evaluate(async () => {
    function make(w, h, noise) {
      const c = document.createElement('canvas'); c.width=w; c.height=h;
      const g = c.getContext('2d');
      const grad = g.createLinearGradient(0,0,w,h); grad.addColorStop(0,'#8ac'); grad.addColorStop(1,'#fca');
      g.fillStyle=grad; g.fillRect(0,0,w,h);
      if (noise) { for (let i=0;i<4000;i++){ g.fillStyle=`hsl(${Math.random()*360},70%,60%)`; g.fillRect(Math.random()*w,Math.random()*h,8,8);} }
      return new Promise(r=>c.toBlob(r,'image/jpeg',0.95));
    }
    async function toFile(blob, name){ return new File([blob], name, {type:'image/jpeg'}); }
    const res = [];
    for (const [w,h] of [[3000,2000],[1600,1200],[800,600]]) {
      const blob = await make(w,h,true);
      const f = await toFile(blob,'t.jpg');
      const small = await window.ClubImage.shrink(f);
      res.push({ src: w+'x'+h, srcKB: Math.round(blob.size/1024), outKB: Math.round(small.size/1024), ratio: Math.round(small.size/blob.size*100)+'%' });
    }
    return res;
  });
  console.log(JSON.stringify(out,null,1));
  await b.close();
})();
