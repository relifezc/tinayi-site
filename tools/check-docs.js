global.window = {};
const fs = require('fs');
const path = require('path');
const SITE = path.join(__dirname, '..', 'handover', 'site');
const src = fs.readFileSync(path.join(SITE, 'main.js'), 'utf8');

function grab(name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('not found ' + name);
  let depth = 0;
  for (let k = src.indexOf('{', i); k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (!depth) return src.slice(i, k + 1); }
  }
}
eval(grab('cleanDocTitle'));
eval(grab('docKindOf'));
eval(grab('docSubOf'));

require(path.join(SITE, 'docs.js'));
require(path.join(SITE, 'era21.js'));
const E = window.ERA21;
const DOCS = (window.SITE_DOCS || []).concat((E.docs || []).map((d) => ({
  title: cleanDocTitle(d.title, d.group),
  date: d.group, kind: d.kind, size: d.size, file: d.file, group: d.group, era: '21'
})));
DOCS.forEach((d) => console.log('[' + (d.era || '20') + '] ' + d.title + '   ==>  ' + docSubOf(d)));
