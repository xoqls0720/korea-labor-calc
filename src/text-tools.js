// 원고 점검·참고문헌 형식(순수 함수). 브라우저 안에서만 돈다.
export function textStats(text, perPage = 600) {
  const t = String(text || '');
  const chars = [...t.replace(/\r?\n/g, '')].length, noSpace = [...t.replace(/\s/g, '')].length;
  const words = (t.trim().match(/\S+/g) || []).length;
  const sentences = (t.match(/[^.!?。\n]+[.!?。]+|[^.!?。\n]+$/gm) || []).filter((s) => s.trim()).length;
  const paragraphs = t.split(/\n\s*\n|\r?\n/).filter((p) => p.trim()).length;
  return { chars, noSpace, words, sentences, paragraphs, manuscript: Math.ceil(chars / 200), a4: Math.round(chars / 1700 * 10) / 10, pages: Math.ceil(chars / (perPage || 600)), bytes: new TextEncoder().encode(t).length };
}
// 자주 틀리는 표기. [정규식, 바른 표기, 설명]
export const TYPOS = [
  [/몇\s?일/g, '며칠', '"몇일"은 없는 말'], [/오랫만/g, '오랜만', ''], [/금새/g, '금세', '"금시에"의 준말'], [/어의없/g, '어이없', ''], [/설겆이/g, '설거지', ''],
  [/왠만/g, '웬만', ''], [/웬지/g, '왠지', '"왜인지"의 준말'], [/할께/g, '할게', ''], [/될께/g, '될게', ''], [/갈께/g, '갈게', ''], [/됬/g, '됐', '"되었"의 준말'],
  [/뵈요/g, '봬요', '"뵈어요"의 준말'], [/희안/g, '희한', ''], [/역활/g, '역할', ''], [/않되/g, '안 되', ''], [/않돼/g, '안 돼', ''], [/안되요/g, '안 돼요', ''], [/(?<!안)되요/g, '돼요', '"되어요"의 준말'],
  [/어떻해/g, '어떡해', '"어떻게 해"의 준말'], [/일일히/g, '일일이', ''], [/곰곰히/g, '곰곰이', ''], [/깨끗히/g, '깨끗이', ''], [/틈틈히/g, '틈틈이', ''], [/내노라/g, '내로라', ''],
  [/구지/g, '굳이', ''], [/문안하/g, '무난하', ''], [/낳았으면/g, '나았으면', '병이 낫다'], [/결제를 올리/g, '결재를 올리', '승인은 결재'], [/로서의 수단/g, '로써의 수단', ''],
  [/바램/g, '바람', '"바라다"의 명사형'], [/설레임/g, '설렘', ''], [/알맞는/g, '알맞은', '형용사'], [/걸맞는/g, '걸맞은', '형용사'], [/삼가하/g, '삼가', '"삼가다"'], [/치루/g, '치르', '"치르다"'],
  [/잠궜/g, '잠갔', '"잠그다"'], [/담궜/g, '담갔', '"담그다"'], [/있슴/g, '있음', ''], [/없슴/g, '없음', ''], [/에요\b(?<=이에요)/g, '', ''],
].filter((x) => x[1]);
export const STYLE = [
  [/에 있어서?/g, '"~에 있어"는 번역투 — "~에서", "~할 때"로'], [/로 인하여|로 인해/g, '"~로 인해" → "~ 때문에", "~로"'], [/것으로 보여진다|보여진다|되어진다|쓰여진/g, '이중 피동 → "보인다", "된다", "쓰인"'],
  [/에 대하여|에 대해서/g, '"~에 대해"가 잦으면 "~을"로 줄이기'], [/할 수 있을 것이다|수 있을 것으로/g, '추측이 겹침 → "할 수 있다"'], [/을 통해서?|를 통해서?/g, '"~을 통해"가 잦으면 "~로"'],
  [/적인\s/g, '"~적인"이 잦으면 풀어 쓰기'], [/것 같다|것 같습니다|것 같아요/g, '"~것 같다" → 단정할 수 있으면 단정'],
];
export function checkText(text, longLen = 90) {
  const t = String(text || ''); const typos = [], style = [], long = [];
  for (const [re, fix, why] of TYPOS) { const m = t.match(re); if (m) typos.push({ found: m[0], fix, why, n: m.length }); }
  for (const [re, why] of STYLE) { const m = t.match(re); if (m && m.length >= 2) style.push({ found: m[0], why, n: m.length }); }
  for (const s of t.split(/(?<=[.!?。])\s+|\n+/)) if ([...s.trim()].length > longLen) long.push(s.trim());
  const freq = {};
  for (const w of t.match(/[가-힣]{2,}/g) || []) freq[w] = (freq[w] || 0) + 1;
  const total = Object.values(freq).reduce((a, b) => a + b, 0) || 1;
  const repeat = Object.entries(freq).filter(([w, n]) => n >= 5 && n / total >= 0.012 && !/^(그리고|하지만|그러나|있다|있는|한다|하는|이다|것이|것은|것을|대한|위해|통해|때문)$/.test(w)).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([w, n]) => ({ w, n }));
  return { typos, style, long, repeat };
}
export function royalty({ price, copies, rate = 10, advance = 0 }) {
  const gross = Math.round((Number(price) || 0) * (Number(copies) || 0) * (Number(rate) || 0) / 100);
  const tax = Math.floor(gross * 0.033 / 10) * 10; // 사업소득 3.3% 원천징수
  return { gross, tax, net: gross - tax, afterAdvance: Math.max(0, gross - (Number(advance) || 0)) };
}
export function spine(pages, gsm = 80) { // 책등 두께(mm) 어림: 미색 모조지 두께 ≈ 평량 × 1.25 ÷ 1000
  const th = { 70: 0.09, 80: 0.1, 100: 0.12, 120: 0.14 }[gsm] || gsm * 1.25 / 1000;
  return Math.round((Number(pages) || 0) / 2 * th * 10) / 10;
}
// 참고문헌(APA 7판을 국내 학술지 관행에 맞춘 꼴)
const ko = (s) => /[가-힣]/.test(s);
export function fmtAuthors(list) {
  const a = (list || []).map((s) => String(s).trim()).filter(Boolean);
  if (!a.length) return '';
  if (ko(a[0])) return a.join(', ');
  const f = a.map((n) => { if (n.includes(',')) return n; const p = n.split(/\s+/); const last = p.pop(); return last + ', ' + p.map((x) => x[0].toUpperCase() + '.').join(' '); });
  return f.length === 1 ? f[0] : f.length === 2 ? f.join(', & ') : f.slice(0, -1).join(', ') + ', & ' + f[f.length - 1];
}
export function inText(list, year) {
  const a = (list || []).map((s) => String(s).trim()).filter(Boolean); if (!a.length) return '';
  const k = ko(a[0]), sur = (n) => (k ? n : n.includes(',') ? n.split(',')[0] : n.split(/\s+/).pop());
  const who = a.length === 1 ? sur(a[0]) : a.length === 2 ? sur(a[0]) + (k ? '·' : ' & ') + sur(a[1]) : sur(a[0]) + (k ? ' 외' : ' et al.');
  return `(${who}, ${year || 'n.d.'})`;
}
export function cite({ type = 'journal', authors = [], year = '', title = '', journal = '', volume = '', issue = '', pages = '', publisher = '', site = '', url = '', date = '' }) {
  const A = fmtAuthors(authors), Y = `(${year || 'n.d.'}${type === 'web' && date ? ', ' + date : ''}).`;
  const head = (A ? A + (A.endsWith('.') ? ' ' : '. ') : '') + Y + ' ';
  const end = (s) => (s && !/[.?!]$/.test(s) ? s + '.' : s);
  if (type === 'book') return (head + end(title) + (publisher ? ' ' + end(publisher) : '')).trim();
  if (type === 'web') return (head + end(title) + (site ? ' ' + end(site) : '') + (url ? ' ' + url : '')).trim();
  const vol = volume ? `, ${volume}${issue ? `(${issue})` : ''}` : '';
  return (head + end(title) + ' ' + journal + vol + (pages ? `, ${pages.replace(/\s*[-~]\s*/, '-')}` : '') + '.' + (url ? ' ' + url : '')).trim();
}
