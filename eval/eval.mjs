// Модельді нағыз қари жазбаларымен сынау.
// node eval/eval.mjs <model-id-or-path> '<dtype JSON>' <lang|none>
// Үш сынақ: 1) толық дұрыс оқу (жоғары ұпай күтіледі),
// 2) аудионың соңғы 40%-ы кесілген (қалып кеткен сөздер табылуы керек),
// 3) басқа аяттың мәтінімен салыстыру (төмен ұпай күтіледі).
import { pipeline, env } from '@huggingface/transformers';
import { createRequire } from 'module';
import fs from 'fs';
import { execSync } from 'child_process';
const require = createRequire(import.meta.url);
const A = require('../align.js');
const AU = require('../audio.js');
const Q = JSON.parse(fs.readFileSync(new URL('../quran.json', import.meta.url)));
const [model, dtypeArg, lang] = process.argv.slice(2);
if (model.startsWith('./') || model.startsWith('/')) { env.allowLocalModels = true; env.localModelPath = ''; }
const dtype = dtypeArg ? JSON.parse(dtypeArg) : 'fp32';
const pipe = await pipeline('automatic-speech-recognition', model, { dtype });
async function run(raw) {
  // Сайттағыдай: тыныштықты кесу, үзілістер бойынша ≤24 с бөліктерге бөлу
  const x = AU.trimNormalize(raw); if (!x) return '';
  const parts = [];
  for (const seg of AU.splitOnPauses(x)) parts.push(await run1(seg));
  return parts.join(' ').trim();
}
async function run1(audio) {
  const opt = { no_repeat_ngram_size: 4 };
  if (lang && lang !== 'none') Object.assign(opt, { language: lang, task: 'transcribe' });
  try { return (await pipe(audio, opt)).text.trim(); }
  catch (e) { if (opt.language) { delete opt.language; delete opt.task; return (await pipe(audio, opt)).text.trim(); } throw e; }
}
const files = fs.readdirSync('audio').filter(f => f.endsWith('.mp3')).sort();
const R = { full: [], cut: [], wrongRef: [] };
let ms = 0;
for (const f of files) {
  const [, reciter, s, a] = f.match(/^(\w+?)_(\d{3})(\d{3})\.mp3$/);
  const raw = execSync(`ffmpeg -loglevel error -i audio/${f} -ac 1 -ar 16000 -f f32le -`, { maxBuffer: 1 << 28 });
  const audio = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const ref = Q[+s - 1].v[+a - 1];
  const t0 = Date.now(); const hyp = await run(audio); ms += Date.now() - t0;
  const full = A.align(ref, hyp);
  const hypCut = await run(audio.slice(0, Math.floor(audio.length * 0.6)));
  const cut = A.align(ref, hypCut);
  // ұқсас, бірақ басқа аят: келесі аят (сүре соңында алдыңғы)
  const sv = Q[+s - 1].v, other = sv[+a] ?? sv[+a - 2];
  const wr = A.align(other, hyp);
  R.full.push(full.accuracy); R.cut.push(cut.counts.missing / Math.max(1, full.total)); R.wrongRef.push(wr.accuracy);
  console.log(`${f}\tfull=${full.accuracy}%\tcut: missing ${cut.counts.missing}/${full.total} acc=${cut.accuracy}%\twrongRef=${wr.accuracy}%`);
  console.log(`   REF: ${ref}\n   HYP: ${hyp}\n   CUT: ${hypCut}`);
}
const mean = a => (a.reduce((x, y) => x + y, 0) / a.length);
console.log(`SUMMARY model=${model} dtype=${JSON.stringify(dtype)} lang=${lang} | full ${mean(R.full).toFixed(1)}% (higher better) | cut-detected-missing ${(mean(R.cut) * 100).toFixed(0)}% of words (~40% expected) | wrong-ayah ${mean(R.wrongRef).toFixed(1)}% (lower better) | ${(ms / files.length).toFixed(0)} ms/file`);
