/* 21 届素材构建：压缩图片、复制文档、生成数据清单
   用法：node tools/build-21.js
   输出：site/assets/photos/gNNNN(-t).webp、site/assets/docs21/*、site/era21.js */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const SRC = 'C:/Users/zhong/Desktop/素材/21届天翼动漫社';
const SITE = path.resolve(__dirname, '../handover/site');
const OUT_PHOTO = path.join(SITE, 'assets/photos');
const OUT_DOC = path.join(SITE, 'assets/docs21');
const FFMPEG = 'D:/ffmpeg/bin/ffmpeg.exe';

const GROUPS = [
  { id: 'g01', name: '迎新晚会', dir: '活动/1迎新晚会', tag: '2021 秋 · 新生第一场' },
  { id: 'g02', name: '百鬼夜行 · 秋日游', dir: '活动/2百鬼夜行（秋日游）', tag: '秋日游园' },
  { id: 'g03', name: '观影会', dir: '活动/3观影会', tag: '教室里的第一场放映' },
  { id: 'g04', name: '漫画比赛', dir: '活动/4漫画比赛', tag: '一支笔一张纸' },
  { id: 'g05', name: '动漫研讨会', dir: '活动/5动漫研讨会', tag: '演讲与讨论' },
  { id: 'g06', name: '黏土 DIY', dir: '活动/6黏土DIY活动', tag: '手作现场' },
  { id: 'g07', name: '桌游比赛', dir: '活动/7桌游比赛', tag: '一桌人一下午' },
  { id: 'g08', name: '摆台招新', dir: '迎新/摆台招新', tag: '把摊子摆出去' },
  { id: 'g09', name: '漫画部 · 禁毒漫画', dir: '漫画部/禁毒漫画by凌叶', tag: '凌叶作品' },
  { id: 'g10', name: '漫画部 · 第一节课', dir: '漫画部/第一节课作品：推', tag: '课堂练习' },
  { id: 'g11', name: '漫画部 · 第二节课', dir: '漫画部/第二节课作品', tag: '第二次作业' }
];

const DOC_ONLY = [
  { id: 'd01', name: '动漫高手（未办）', dir: '活动/动漫高手（未办', tag: '只留了一份规则' },
  { id: 'd02', name: '招新题库', dir: '迎新/题目', tag: '二次元浓度测试' }
];

const DOC_MAX = 20 * 1024 * 1024; // 超过 20MB 的原件不收录

const IMG_RE = /\.(jpe?g|png)$/i;
const DOC_RE = /\.(docx?|pdf|pptx?|xlsx?)$/i;

function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) out.push(...listFiles(p));
    else out.push(p);
  }
  return out;
}

function probeSize(file) {
  try {
    const out = execFileSync('D:/ffmpeg/bin/ffprobe.exe', [
      '-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file
    ], { encoding: 'utf8' });
    const [w, h] = out.trim().split(',').map(Number);
    return [w || 0, h || 0];
  } catch (e) {
    return [0, 0];
  }
}

function convert(src, dst, maxWidth, quality) {
  execFileSync(FFMPEG, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', src,
    '-vf', `scale='min(${maxWidth},iw)':-2`,
    '-c:v', 'libwebp', '-quality', String(quality), '-compression_level', '5',
    '-preset', 'picture',
    dst
  ], { stdio: 'pipe' });
}

function humanSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

(function main() {
  fs.mkdirSync(OUT_PHOTO, { recursive: true });
  fs.mkdirSync(OUT_DOC, { recursive: true });

  const meta = {};
  const groups = [];
  let total = 0;
  let done = 0;

  const allImages = [];
  GROUPS.forEach((g) => {
    const files = listFiles(path.join(SRC, g.dir)).filter((f) => IMG_RE.test(f)).sort();
    g.count = files.length;
    files.forEach((f) => allImages.push({ group: g.id, file: f }));
  });

  console.log(`待处理图片 ${allImages.length} 张`);

  GROUPS.forEach((g) => {
    const mine = allImages.filter((x) => x.group === g.id);
    const keys = [];
    mine.forEach((item, i) => {
      const key = `${g.id}${String(i + 1).padStart(2, '0')}`;
      const full = path.join(OUT_PHOTO, `${key}.webp`);
      const thumb = path.join(OUT_PHOTO, `${key}-t.webp`);
      try {
        convert(item.file, full, 1400, 80);
        convert(item.file, thumb, 560, 70);
        meta[key] = probeSize(full);
        keys.push(key);
        total += fs.statSync(full).size + fs.statSync(thumb).size;
      } catch (e) {
        console.log(`  跳过 ${path.basename(item.file)}：${e.message.split('\n')[0]}`);
      }
      done += 1;
      if (done % 20 === 0) console.log(`  ${done}/${allImages.length}`);
    });
    groups.push({ id: g.id, name: g.name, tag: g.tag, photos: keys });
  });

  // 文档
  const docs = [];
  const skipped = [];
  let docSeq = 0;

  const docSources = [];
  GROUPS.forEach((g) => docSources.push({ group: g.name, dir: path.join(SRC, g.dir) }));
  DOC_ONLY.forEach((g) => docSources.push({ group: g.name, dir: path.join(SRC, g.dir) }));

  docSources.forEach((src) => {
    listFiles(src.dir).filter((f) => DOC_RE.test(f)).sort().forEach((f) => {
      const st = fs.statSync(f);
      const base = path.basename(f);
      if (st.size > DOC_MAX) {
        skipped.push({ title: base.replace(/\.[^.]+$/, ''), group: src.group, size: humanSize(st.size) });
        return;
      }
      docSeq += 1;
      const ext = path.extname(f).toLowerCase();
      const name = `d21-${String(docSeq).padStart(2, '0')}${ext}`;
      fs.copyFileSync(f, path.join(OUT_DOC, name));
      const stem = base.replace(/\.[^.]+$/, '');
      docs.push({
        title: stem,
        group: src.group,
        kind: kindOf(ext),
        file: `assets/docs21/${name}`,
        size: humanSize(st.size),
        paras: ext === '.docx' ? extractDocx(f) : []
      });
    });
  });

  const payload = { groups, docs, skipped, meta };
  fs.writeFileSync(path.join(SITE, 'era21.js'),
    '/* 21 届素材清单，由 tools/build-21.js 生成 */\nwindow.ERA21 = ' +
    JSON.stringify(payload, null, 1) + ';\n', 'utf8');

  /* 剔除举着纸拍的那批文档照，清单见 tools/drop-paper.js */
  try { require('./drop-paper').main(); } catch (e) { console.log('剔除步骤跳过：' + e.message); }

  console.log(`完成：图片 ${Object.keys(meta).length} 张，${humanSize(total)}；文档 ${docs.length} 份，跳过 ${skipped.length} 份超大件`);
})();

function kindOf(ext) {
  if (ext === '.doc' || ext === '.docx') return '文档';
  if (ext === '.pdf') return 'PDF';
  if (ext === '.ppt' || ext === '.pptx') return '演示';
  if (ext === '.xls' || ext === '.xlsx') return '表格';
  return '文件';
}

/* .docx 是 zip，取 word/document.xml 里的纯文本，够列表展示用 */
function extractDocx(file) {
  try {
    const { execFileSync } = require('child_process');
    const xml = execFileSync('python', ['-c',
      'import sys,zipfile,re;z=zipfile.ZipFile(sys.argv[1]);x=z.read("word/document.xml").decode("utf8");' +
      'x=re.sub(r"</w:p>","\\n",x);x=re.sub(r"<[^>]+>","",x);print(x)', file
    ], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    return xml.split('\n').map((s) => s.trim()).filter((s) => s.length > 1).slice(0, 14);
  } catch (e) {
    return [];
  }
}
