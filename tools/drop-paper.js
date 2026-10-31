/* 剔除 21 届里的「纸质文档照」：举着策划书/总结/表格拍的那些
   用法：node tools/drop-paper.js */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SITE = path.resolve(__dirname, '../handover/site');
const ERA_FILE = path.join(SITE, 'era21.js');
const PHOTO_DIR = path.join(SITE, 'assets/photos');

/* 人工看过缩略图后挑出来的：画面主体是白纸/打印稿/手写页 */
const PAPER = new Set([
  // 迎新晚会：策划书两张 + 手写批注两页
  'g0101', 'g0102', 'g0105', 'g0106',
  // 百鬼夜行：打印表格与策划书内页
  'g0206', 'g0207', 'g0208',
  // 观影会：策划书 + 打印稿 + 手写页
  'g0305', 'g0306', 'g0307',
  // 漫画比赛：策划书、打印正文、获奖名单
  'g0401', 'g0402', 'g0403', 'g0404',
  // 动漫研讨会：策划书 + 打印稿 + 手写页
  'g0507', 'g0508', 'g0509',
  // 黏土 DIY：策划书 + 手写页
  'g0621', 'g0622',
  // 桌游比赛：策划书 + 手写页
  'g0701', 'g0702'
]);

function main() {
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(ERA_FILE, 'utf8'), ctx);
const E = ctx.window.ERA21;

let removed = 0;
let before = 0;

E.groups.forEach((g) => {
  before += g.photos.length;
  g.photos = g.photos.filter((k) => {
    if (!PAPER.has(k)) return true;
    removed += 1;
    ['', '-t'].forEach((suffix) => {
      const f = path.join(PHOTO_DIR, `${k}${suffix}.webp`);
      if (fs.existsSync(f)) fs.unlinkSync(f);
    });
    return false;
  });
});

/* meta 里也清掉，省得 era21.js 越滚越大 */
PAPER.forEach((k) => { delete E.meta[k]; });

fs.writeFileSync(ERA_FILE,
  '/* 21 届素材清单，由 tools/build-21.js 生成 */\nwindow.ERA21 = ' +
  JSON.stringify(E, null, 1) + ';\n', 'utf8');

const after = E.groups.reduce((n, g) => n + g.photos.length, 0);
console.log(`剔除 ${removed} 张，${before} → ${after}`);
}

if (require.main === module) main();
module.exports = { PAPER, main };
