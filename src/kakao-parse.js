// 카카오톡 대화 내보내기 파일 읽기(순수 함수). 브라우저 안에서만 돌고 서버로 보내지 않는다.
// 지원: PC 내보내기(.txt, .csv), 안드로이드·아이폰 내보내기(.txt), 대화창 복사 붙여넣기
const pad = (n) => String(n).padStart(2, '0');
function hm(ap, h, m) {
  h = Number(h); m = Number(m);
  if (/오후|PM/i.test(ap || '') && h < 12) h += 12;
  if (/오전|AM/i.test(ap || '') && h === 12) h = 0;
  return pad(h) + ':' + pad(m);
}
const AP = '(오전|오후|AM|PM)?';
const RE = {
  pcHead: /^-+\s*(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일.*-+$/,
  pcMsg: new RegExp('^\\[([^\\]]+)\\]\\s*\\[' + AP + '\\s*(\\d{1,2}):(\\d{2})\\s*(AM|PM)?\\]\\s?(.*)$', 'i'),
  mob: new RegExp('^(\\d{4})(?:년|\\.)\\s*(\\d{1,2})(?:월|\\.)\\s*(\\d{1,2})(?:일|\\.)?\\s*' + AP + '\\s*(\\d{1,2}):(\\d{2})\\s*(AM|PM)?,\\s*([^:]+?)\\s:\\s?(.*)$', 'i'),
  mobHead: new RegExp('^(\\d{4})(?:년|\\.)\\s*(\\d{1,2})(?:월|\\.)\\s*(\\d{1,2})(?:일|\\.)?\\s*(?:[월화수목금토일]요일)?\\s*' + AP + '\\s*(\\d{1,2})?:?(\\d{2})?$', 'i'),
  csv: /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})(?::\d{2})?,"((?:[^"]|"")*)","((?:[^"]|"")*)"?$/,
};
export function parseChat(text) {
  const out = []; let day = '';
  for (const raw of String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const ln = raw.replace(/[\u200e\u200f\u202a-\u202e]/g, '');
    let m;
    if ((m = ln.match(RE.pcHead))) { day = `${m[1]}-${pad(m[2])}-${pad(m[3])}`; continue; }
    if ((m = ln.match(RE.pcMsg))) { out.push({ date: day, time: hm(m[2] || m[5], m[3], m[4]), name: m[1].trim(), text: m[6] }); continue; }
    if ((m = ln.match(RE.mob))) { out.push({ date: `${m[1]}-${pad(m[2])}-${pad(m[3])}`, time: hm(m[4] || m[7], m[5], m[6]), name: m[8].trim(), text: m[9] }); continue; }
    if ((m = ln.match(RE.csv))) { out.push({ date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}`, name: m[6].replace(/""/g, '"'), text: m[7].replace(/""/g, '"') }); continue; }
    if ((m = ln.match(RE.mobHead))) { day = `${m[1]}-${pad(m[2])}-${pad(m[3])}`; continue; }
    if (out.length && ln.trim() && !/저장한 날짜|님과 카카오톡 대화|^Date,User,Message/.test(ln)) out[out.length - 1].text += '\n' + ln.replace(/"$/, '');
  }
  out.forEach((x, i) => (x.i = i));
  return out;
}
export const CATS = [
  { id: 'money', label: '돈·입금', re: /(\d[\d,.]*\s*(천|만|억)?\s*원|입금|송금|이체|빌려|빌린|갚|계좌|월급|급여|임금|시급|주휴|퇴직금|보증금|월세|환불|외상|미수)/ },
  { id: 'promise', label: '약속·기한', re: /(약속|하겠습니다|할게|줄게|드릴게|보낼게|보내줄게|까지\s*(줄|드|보|할|입금)|기한|언제까지)/ },
  { id: 'fire', label: '해고·퇴사', re: /(나오지\s*마|안\s*나와도|그만\s*나와|해고|잘렸|자를|퇴사|사직|그만두|그만둬)/ },
  { id: 'abuse', label: '폭언·협박', re: /(죽여|죽을래|죽고\s*싶|씨발|시발|ㅅㅂ|병신|ㅂㅅ|꺼져|가만\s*안\s*둬|가만\s*안\s*둔|찾아간다|미친\s*(놈|년|새))/ },
  { id: 'admit', label: '인정·사과', re: /(미안|죄송|잘못했|인정합니다|인정할게|내\s*잘못|제\s*잘못)/ },
];
export function tag(msg) { return CATS.filter((c) => c.re.test(msg.text)).map((c) => c.id); }
export function summarize(msgs) {
  const names = {}, cats = {}; const amounts = [];
  for (const m of msgs) {
    names[m.name] = (names[m.name] || 0) + 1;
    for (const c of tag(m)) cats[c] = (cats[c] || 0) + 1;
    const a = m.text.match(/\d[\d,.]*\s*(?:천|만|억)?\s*원/g);
    if (a) amounts.push({ i: m.i, date: m.date, name: m.name, amounts: a.map((s) => s.replace(/\s+/g, '')) });
  }
  const dates = msgs.map((m) => m.date).filter(Boolean).sort();
  return { count: msgs.length, names, cats, amounts, from: dates[0] || '', to: dates[dates.length - 1] || '' };
}
export function filter(msgs, { name = '', from = '', to = '', q = '', cat = '' } = {}) {
  const c = CATS.find((x) => x.id === cat); const kw = q.trim().toLowerCase();
  return msgs.filter((m) => (!name || m.name === name) && (!from || m.date >= from) && (!to || m.date <= to) && (!kw || m.text.toLowerCase().includes(kw)) && (!c || c.re.test(m.text)));
}
