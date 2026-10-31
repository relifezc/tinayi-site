const fs = require('fs');
const path = require('path');
const dir = 'C:/Users/zhong/Desktop/素材/21届天翼动漫社/迎新/摆台招新';

function listFiles(d) {
  const out = [];
  for (const name of fs.readdirSync(d)) {
    const p = path.join(d, name);
    if (fs.statSync(p).isDirectory()) out.push(...listFiles(p));
    else out.push(p);
  }
  return out;
}

const files = listFiles(dir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort();
files.forEach((f, i) => {
  if (f.includes('宣传海报')) console.log('g08' + String(i + 1).padStart(2, '0'), '|', path.basename(f));
});
