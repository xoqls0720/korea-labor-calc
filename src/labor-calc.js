// 주휴수당·알바 인건비 계산(순수 함수). 화면과 시험(tests.mjs)이 같이 쓴다.
// 근거(확인일 2026-12-12):
//  최저임금: 2026년 10,320원, 2027년 10,700원(고용노동부 고시 제2026-60호)
//  국민연금: 2026년 9.5%(근로자 4.75%), 2027년 10%(근로자 5%) — 국민연금법 부칙(법률 제20903호) 제4조
//  건강보험: 7.19%(근로자 3.595%) — 2027년 동결(제15차 건강보험정책심의위원회)
//  장기요양: 건강보험료 × 13.14%(2026) / 13.90%(2027, 장기요양위원회 의결)
//  고용보험(실업급여): 근로자 0.9%, 사업주 0.9% + 고용안정·직업능력개발 0.25%(150인 미만). 2027년 인상(근로자 1.0%)은 정부안이라 미반영
export const MIN_WAGE = { 2026: 10320, 2027: 10700 };
export const RATES = {
  2026: { np: 0.0475, hi: 0.03595, ltc: 0.1314, ei: 0.009 },
  2027: { np: 0.05, hi: 0.03595, ltc: 0.1390, ei: 0.009 },
};
export const WEEKS_PER_MONTH = 365 / 7 / 12; // 4.345주

const r10 = (n) => Math.floor((n + 1e-6) / 10) * 10; // 보험료 10원 미만 절사(300만 × 0.9% = 26,999.99… 같은 부동소수 오차 보정)

// 주휴수당: 1주 소정근로 15시간 이상, 개근 시 (주 소정근로시간 ÷ 40 × 8)시간분, 40시간 이상은 8시간분
export function juhyu(wage, weekHours) {
  const h = Math.max(0, Number(weekHours) || 0);
  const juhyuH = h >= 15 ? Math.min(h, 40) / 40 * 8 : 0;
  const juhyuPay = Math.round(juhyuH * wage);
  const weekBase = Math.round(h * wage);
  // 월 시간은 근로·주휴 각각 반올림(주 40시간 → 174 + 35 = 209시간, 고용노동부 월 환산과 같음)
  const monthWorkH = Math.round(h * WEEKS_PER_MONTH), monthJuhyuH = Math.round(juhyuH * WEEKS_PER_MONTH);
  return { weekHours: h, juhyuH: Math.round(juhyuH * 100) / 100, juhyuPay, weekBase, weekTotal: weekBase + juhyuPay,
    monthHours: monthWorkH + monthJuhyuH, monthJuhyu: monthJuhyuH * wage, monthPay: (monthWorkH + monthJuhyuH) * wage, eligible: h >= 15 };
}

// 월 인건비: 직원이 받는 돈과 사장이 실제로 내는 돈
// o = { year, wage, dailyHours, days, nightWeek(주당 야간시간), five(상시 5인 이상), deduct: 'ins'|'33'|'none', sanjae(산재 요율 %), months(근무 예정 개월) }
export function laborCost(o) {
  const year = RATES[o.year] ? o.year : 2027;
  const R = RATES[year];
  const wage = Number(o.wage) || 0, dh = Math.max(0, Number(o.dailyHours) || 0), days = Math.min(7, Math.max(0, Number(o.days) || 0));
  const weekH = dh * days;
  const j = juhyu(wage, weekH);
  const overH = o.five ? Math.max(Math.max(0, dh - 8) * days, Math.max(0, weekH - 40)) : 0;
  const nightH = o.five ? Math.max(0, Number(o.nightWeek) || 0) : 0;
  const weekExtra = Math.round((overH + nightH) * wage * 0.5);
  const W = WEEKS_PER_MONTH;
  const base = Math.round(weekH * W) * wage;
  const juhyuM = j.monthJuhyu;
  const extra = Math.round(weekExtra * W);
  const gross = base + juhyuM + extra;
  const monthWorkH = weekH * W;
  // 월 소정근로 60시간 미만(주 15시간 미만)은 국민연금·건강보험 의무 가입 대상이 아님(예외 있음). 고용보험도 원칙적으로 제외(3개월 이상 계속 근로 시 적용).
  const shortTime = weekH < 15;
  let dur = { emp: 0, boss: 0 }, emp = { np: 0, hi: 0, ltc: 0, ei: 0, tax33: 0 }, boss = { np: 0, hi: 0, ltc: 0, ei: 0, sanjae: 0 };
  if (o.deduct === 'ins' && !shortTime) {
    const hi = r10(gross * R.hi), ltc = r10(hi * R.ltc);
    emp = { np: r10(gross * R.np), hi, ltc, ei: r10(gross * R.ei), tax33: 0 };
    boss = { np: emp.np, hi, ltc, ei: r10(gross * (R.ei + 0.0025)), sanjae: 0 };
    // 두루누리: 10인 미만·월평균보수 270만 원 미만·신규가입자 → 국민연금·고용보험 80%(230만 원 이상은 230만 원 기준 상한)
    if (o.durunuri && gross < 2700000) {
      const b = Math.min(gross, 2300000);
      dur = { emp: Math.min(emp.np, r10(b * R.np * 0.8)) + Math.min(emp.ei, r10(b * R.ei * 0.8)), boss: Math.min(boss.np, r10(b * R.np * 0.8)) + Math.min(boss.ei, r10(b * (R.ei + 0.0025) * 0.8)) };
    }
  } else if (o.deduct === '33') {
    emp.tax33 = r10(gross * 0.03) + r10(gross * 0.003);
  }
  boss.sanjae = r10(gross * (Math.max(0, Number(o.sanjae) || 0) / 100)); // 산재는 초단시간도 적용, 전액 사업주
  const empDeduct = emp.np + emp.hi + emp.ltc + emp.ei + emp.tax33 - dur.emp;
  const bossIns = boss.np + boss.hi + boss.ltc + boss.ei + boss.sanjae - dur.boss;
  // 퇴직금: 1년 이상 계속 근로 + 4주 평균 주 15시간 이상이면 1년에 30일분 평균임금 ≈ 한 달 임금. 월 적립으로 환산(근사).
  const severanceDue = !shortTime && (Number(o.months) || 0) >= 12;
  const severanceM = severanceDue ? Math.round(gross / 12) : 0;
  return {
    year, wage, minWage: MIN_WAGE[year], belowMin: wage < MIN_WAGE[year], weekH, juhyuH: j.juhyuH, overH, nightH,
    monthWorkH: Math.round(monthWorkH * 10) / 10, base, juhyuM, extra, gross, emp, empDeduct, net: gross - empDeduct,
    boss, bossIns, dur, severanceM, severanceDue, shortTime, totalCost: gross + bossIns + severanceM,
  };
}

// 날짜 도우미(현지 날짜, 'YYYY-MM-DD')
const D = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const days = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const ymd = (x) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
const addMonths = (s, n) => { const x = D(s); const day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); x.setDate(Math.min(day, last)); return ymd(x); };
const addDays = (s, n) => { const x = D(s); x.setDate(x.getDate() + n); return ymd(x); };

// 퇴직금(근로자퇴직급여 보장법 제8조): 1일 평균임금 × 30일 × 재직일수 ÷ 365
// 평균임금 = 퇴직 전 3개월 임금 총액(+ 연간 상여금·연차수당의 3/12) ÷ 그 3개월 총일수(근로기준법 제2조)
// o = { start(입사일), last(마지막 근무일), wage3(최근 3개월 임금 총액), bonus(1년 상여금), annualPay(1년 연차수당) }
export function severance(o) {
  const quit = addDays(o.last, 1); // 퇴직일 = 마지막 근무일 다음 날
  const serviceDays = days(o.start, quit);
  const from = addMonths(quit, -3);
  const periodDays = days(from, quit);
  const total = (Number(o.wage3) || 0) + (Number(o.bonus) || 0) * 3 / 12 + (Number(o.annualPay) || 0) * 3 / 12;
  const avgDaily = periodDays > 0 ? total / periodDays : 0;
  const amount = serviceDays >= 365 ? Math.floor(avgDaily * 30 * serviceDays / 365) : 0;
  return { quit, serviceDays, eligible: serviceDays >= 365, periodFrom: from, periodDays, avgDaily: Math.round(avgDaily * 100) / 100, amount, years: Math.floor(serviceDays / 365) };
}

// 연차(근로기준법 제60조, 상시 5인 이상): 1년 미만은 1개월 개근마다 1일(최대 11일),
// 1년 80% 이상 출근 15일, 3년차부터 2년마다 1일 가산(최대 25일). 입사일 기준.
export function annualLeave(start, asOf) {
  const out = []; let monthly = 0;
  for (let m = 1; m <= 11; m++) { const d = addMonths(start, m); if (d <= asOf) monthly++; }
  out.push({ label: '1년 미만(매월 1일)', days: monthly });
  for (let y = 1; y <= 40; y++) {
    const d = addMonths(start, 12 * y);
    if (d > asOf) break;
    out.push({ label: `${y}년 근무 후 (${d})`, days: Math.min(25, 15 + Math.floor((y - 1) / 2)) });
  }
  const serviceYears = Math.floor(days(start, asOf) / 365.25 * 100) / 100;
  return { rows: out, total: out.reduce((a, r) => a + r.days, 0), serviceYears };
}

// 연장·야간·휴일 근로수당(근로기준법 제56조). 상시 5인 이상만 가산(시행령 제7조 별표1).
// 연장 50%, 야간(22~06시) 50%, 휴일 8시간 이내 50%·8시간 초과 100%. 야간은 이미 근무시간에 들어 있으므로 가산분만 더한다.
// o = { wage, five, overH(연장), nightH(야간), holH(휴일 8시간 이내), holOverH(휴일 8시간 초과) }
export function overtime(o) {
  const w = Number(o.wage) || 0, n = (x) => Math.max(0, Number(x) || 0);
  const overH = n(o.overH), nightH = n(o.nightH), holH = n(o.holH), holOverH = n(o.holOverH);
  const k = o.five ? 1 : 0;
  const rows = [
    { name: '연장근로', h: overH, base: Math.round(overH * w), add: Math.round(overH * w * 0.5 * k) },
    { name: '야간근로(가산분만)', h: nightH, base: 0, add: Math.round(nightH * w * 0.5 * k) },
    { name: '휴일근로 8시간 이내', h: holH, base: Math.round(holH * w), add: Math.round(holH * w * 0.5 * k) },
    { name: '휴일근로 8시간 초과', h: holOverH, base: Math.round(holOverH * w), add: Math.round(holOverH * w * 1.0 * k) },
  ];
  const base = rows.reduce((a, r) => a + r.base, 0), add = rows.reduce((a, r) => a + r.add, 0);
  return { rows, base, add, total: base + add };
}

// 월급 → 4대보험 근로자 몫(임금명세서용). 국민연금 기준소득월액 상·하한은 적용하지 않음(화면에 안내).
export function insurance(gross, year = 2027) {
  const R = RATES[year] || RATES[2027], g = Number(gross) || 0;
  const hi = r10(g * R.hi);
  return { np: r10(g * R.np), hi, ltc: r10(hi * R.ltc), ei: r10(g * R.ei) };
}

// 4대보험 전체(근로자·사업주). 국민연금 기준소득월액: 2026-07-01~2027-06-30 하한 41만·상한 659만 원(천 원 미만 절사).
// o = { gross, year, sanjae(%), big(150인 이상 여부는 미지원: 0.25% 고정) }
export const NP_BASE = { min: 410000, max: 6590000 };
export function insuranceFull(o) {
  const R = RATES[o.year] || RATES[2027], g = Math.max(0, Number(o.gross) || 0);
  const npBase = g ? Math.min(NP_BASE.max, Math.max(NP_BASE.min, Math.floor(g / 1000) * 1000)) : 0;
  const np = r10(npBase * R.np), hi = r10(g * R.hi), ltc = r10(hi * R.ltc);
  const emp = { np, hi, ltc, ei: r10(g * R.ei) };
  const boss = { np, hi, ltc, ei: r10(g * (R.ei + 0.0025)), sanjae: r10(g * (Math.max(0, Number(o.sanjae) || 0) / 100)) };
  const sum = (x) => Object.values(x).reduce((a, b) => a + b, 0);
  return { npBase, emp, boss, empTotal: sum(emp), bossTotal: sum(boss), net: g - sum(emp), cost: g + sum(boss) };
}

// 최저임금 위반 확인(최저임금법 제6조). 산입: 기본급 + 매월 지급하는 상여금·복리후생비(식대 등) 전액(2024년~).
// 제외: 연장·야간·휴일 가산수당, 연차수당, 매월 지급하지 않는 상여금. 수습 3개월(1년 이상 계약, 단순노무 제외)은 90%.
// o = { year, monthly(산입 임금 월액), weekHours(주 소정근로), probation }
export function minWageCheck(o) {
  const year = MIN_WAGE[o.year] ? o.year : 2027;
  const j = juhyu(0, o.weekHours);
  const hours = j.monthHours;
  const min = Math.floor(MIN_WAGE[year] * (o.probation ? 0.9 : 1));
  const hourly = hours ? (Number(o.monthly) || 0) / hours : 0;
  const need = min * hours;
  return { year, hours, min, hourly: Math.floor(hourly), ok: hourly >= min, need, short: Math.max(0, need - (Number(o.monthly) || 0)) };
}

// 해고예고수당(근로기준법 제26조): 30일 전에 예고하지 않으면 30일분 이상의 통상임금. 계속근로 3개월 미만은 예외.
// o = { wage(통상시급), dailyHours(1일 소정근로), noticeDays(예고한 날수), months(근무 개월) }
export function noticePay(o) {
  const daily = Math.round((Number(o.wage) || 0) * Math.min(8, Math.max(0, Number(o.dailyHours) || 0)));
  const exempt = (Number(o.months) || 0) < 3;
  const due = !exempt && (Number(o.noticeDays) || 0) < 30; // 30일에 하루라도 모자라면 30일분 전액
  return { daily, exempt, due, amount: due ? daily * 30 : 0 };
}

// 실업급여(구직급여) 예상액. 근거(확인일 2026-12-12): 고용보험법 제45조·제46조·제50조 별표1, 시행령 제68조.
//  상한: 기초일액 113,500원 × 60% = 68,100원(현행). 2027년 이직자 상한을 최저임금×8×1.374의 60%(약 70,568원)로 바꾸는
//  시행령 개정안(고용노동부 공고 제2026-446호)은 아직 공포 전이라 draft 옵션으로만 계산한다.
//  하한: 이직일 최저임금 × 1일 소정근로시간(최대 8) × 80%. 60% 금액이 하한보다 낮으면 하한(제46조 제2항).
export const UB_CAP = { 2026: 68100, 2027: 68100 };
export const UB_CAP_DRAFT_2027 = 70568;
export function benefitDays(insuredYears, senior) {
  const y = Number(insuredYears) || 0;
  const i = y < 1 ? 0 : y < 3 ? 1 : y < 5 ? 2 : y < 10 ? 3 : 4;
  return (senior ? [120, 180, 210, 240, 270] : [120, 150, 180, 210, 240])[i];
}
export function unemployment({ year, wage3, days3 = 92, dailyHours = 8, insuredYears = 1, senior = false, draft = false }) {
  const y = Number(year) >= 2027 ? 2027 : 2026;
  const avg = (Number(wage3) || 0) / (Number(days3) || 92);
  const low = Math.floor(MIN_WAGE[y] * Math.min(Math.max(Number(dailyHours) || 0, 0), 8) * 0.8);
  const cap = draft && y === 2027 ? UB_CAP_DRAFT_2027 : UB_CAP[y];
  const raw = Math.floor(avg * 0.6);
  let daily = Math.min(raw, cap), kind = raw > cap ? 'cap' : 'rate';
  if (daily < low) { daily = low; kind = 'low'; }
  const days = benefitDays(insuredYears, senior);
  return { year: y, avg: Math.floor(avg), low, cap, daily, kind, days, total: daily * days, month30: daily * 30 };
}

// 못 받은 돈 어림 계산(직원용). 임금채권 시효 3년. 연도별 최저임금: 2024 9,860 / 2025 10,030 / 2026 10,320 / 2027 10,700
export const MIN_WAGE_HIST = { 2024: 9860, 2025: 10030, 2026: 10320, 2027: 10700 };
export function claimEstimate({ start, end, wage, weekHours, weekDays = 5, five = false, gotJuhyu = true, gotSeverance = true, fired = false, noticeDays = 30, leaveLeft = 0 }) {
  const s = new Date(start + 'T00:00:00Z'), e = new Date(end + 'T00:00:00Z');
  const days = Math.max(0, Math.round((e - s) / 86400000) + 1);
  const lim = new Date(e); lim.setUTCFullYear(lim.getUTCFullYear() - 3);
  const cs = s > lim ? s : new Date(lim.getTime() + 86400000); // 청구 가능 시작(최근 3년)
  const w = Number(wage) || 0, wh = Number(weekHours) || 0, dh = weekDays ? wh / weekDays : 0;
  const jh = wh >= 15 ? Math.min(wh, 40) / 40 * 8 : 0;
  let minGap = 0, juhyu = 0, weeks = 0;
  for (let d = new Date(cs); d <= e; d.setUTCDate(d.getUTCDate() + 7)) {
    const mw = MIN_WAGE_HIST[Math.min(2027, Math.max(2024, d.getUTCFullYear()))];
    weeks++;
    const base = Math.max(w, mw);
    if (w < mw) minGap += (mw - w) * (wh + (gotJuhyu ? jh : 0));
    if (!gotJuhyu) juhyu += base * jh;
  }
  const lastMw = MIN_WAGE_HIST[Math.min(2027, Math.max(2024, e.getUTCFullYear()))], pay = Math.max(w, lastMw);
  const severance = !gotSeverance && days >= 365 && wh >= 15 ? Math.floor(pay * (wh + jh) * (365 / 7 / 12) * days / 365) : 0;
  const months = days / 30.4;
  const notice = fired && months >= 3 && noticeDays < 30 ? Math.round(pay * dh * 30) : 0;
  const leave = five && wh >= 15 ? Math.round((Number(leaveLeft) || 0) * dh * pay) : 0;
  const r = { days, weeks, minGap: Math.round(minGap), juhyu: Math.round(juhyu), severance, notice, leave };
  r.total = r.minGap + r.juhyu + r.severance + r.notice + r.leave;
  return r;
}

// 주 근무시간 두 안 비교(사장님용). 주 15시간이 갈리는 지점: 주휴수당(근로기준법 제18조 제3항·제55조), 연차(제60조),
// 퇴직금(퇴직급여법 제4조 제1항 단서), 국민연금·건강보험(월 60시간), 고용보험(월 60시간 미만 제외, 3개월 이상 계속 근로 시 적용).
// 초단시간 권리 확대(퇴직금·주휴)와 고용보험 소득 기준 전환(월 80만 원 안)은 확정 전이라 계산에 넣지 않는다(확인일 2026-12-12).
// o = { year, wage, hoursA, hoursB, days(주 근무일), months(근무 예정 개월), sanjae(%), cover(가게가 채워야 할 주당 시간) }
export function compareHours(o) {
  const days = Math.min(7, Math.max(1, Number(o.days) || 1));
  const one = (h) => {
    const hh = Math.max(0, Number(h) || 0);
    const c = laborCost({ year: o.year, wage: o.wage, dailyHours: hh / days, days, five: false, deduct: 'ins', sanjae: o.sanjae, months: o.months });
    const workH = Math.round(hh * WEEKS_PER_MONTH);
    const perHour = workH ? Math.round(c.totalCost / workH) : 0;
    const cover = Math.max(0, Number(o.cover) || 0);
    const people = hh && cover ? Math.ceil(cover / hh) : 0;
    return { hours: hh, short: c.shortTime, workH, base: c.base, juhyuM: c.juhyuM, gross: c.gross, bossIns: c.bossIns, severanceM: c.severanceM,
      totalCost: c.totalCost, net: c.net, perHour, people, coverCost: Math.round(perHour * cover * WEEKS_PER_MONTH) };
  };
  const a = one(o.hoursA), b = one(o.hoursB);
  return { a, b, perHourDiff: b.perHour - a.perHour, coverDiff: b.coverCost - a.coverCost };
}

// 월급을 덜 받았는지 확인: 일한 시간으로 법이 정한 최소 금액을 계산해 실제 받은 세전 금액과 비교한다.
// 근거(원문 확인 2026-12-12): 최저임금법 제6조(최저임금 미만 약정은 무효), 제5조 제2항(1년 이상 계약·수습 3개월 이내 감액, 단순노무 제외),
//  근로기준법 제50조(1주 40시간·1일 8시간), 제55조(주휴일), 제18조 제3항(주 15시간 미만은 주휴 없음), 제56조(연장·야간 50%, 휴일 8시간 이내 50%·초과 100% 가산),
//  제11조(5인 미만은 제56조 가산 적용 제외), 제49조(임금채권 시효 3년).
// o = { year, days(주 근무일), dailyHours(하루 실근로, 휴게 제외), nightWeek(주당 22~06시 근로시간), holMonth(월 휴일근로 8시간 이내분), holOverMonth(월 휴일근로 8시간 초과분),
//       wage(약속한 시급, 없으면 0), paid(한 달에 실제 받은 세전 금액), five(상시 5인 이상), probation, months(이렇게 받은 개월 수) }
export function payAudit(o) {
  const n = (x) => Math.max(0, Number(x) || 0), r1 = (x) => Math.round(x * 10) / 10;
  const year = MIN_WAGE[o.year] ? Number(o.year) : 2027;
  const minW = Math.floor(MIN_WAGE[year] * (o.probation ? 0.9 : 1));
  const wage = n(o.wage), rate = Math.max(wage, minW), underMin = wage > 0 && wage < minW;
  const days = Math.min(7, n(o.days)), dh = Math.min(24, n(o.dailyHours)), weekH = days * dh;
  const otW = Math.max(days * Math.max(0, dh - 8), weekH - 40, 0), regW = weekH - otW;
  const k = o.five ? 1 : 0, j = juhyu(rate, regW);
  const otM = r1(otW * WEEKS_PER_MONTH), nightM = r1(n(o.nightWeek) * WEEKS_PER_MONTH), holM = n(o.holMonth), holOverM = n(o.holOverMonth);
  const items = [
    { key: 'base', name: '기본 근로', h: j.monthHours - Math.round(j.juhyuH * WEEKS_PER_MONTH), pay: j.monthPay - j.monthJuhyu },
    { key: 'juhyu', name: '주휴수당', h: Math.round(j.juhyuH * WEEKS_PER_MONTH), pay: j.monthJuhyu },
    { key: 'over', name: k ? '연장근로(1.5배)' : '연장근로(가산 없음)', h: otM, pay: Math.round(otM * rate * (1 + 0.5 * k)) },
    { key: 'night', name: '야간 가산(0.5배)', h: nightM, pay: Math.round(nightM * rate * 0.5 * k) },
    { key: 'hol', name: k ? '휴일근로(1.5배·8시간 초과 2배)' : '휴일근로(가산 없음)', h: holM + holOverM, pay: Math.round(holM * rate * (1 + 0.5 * k)) + Math.round(holOverM * rate * (1 + k)) },
  ];
  const due = items.reduce((a, x) => a + x.pay, 0), paid = n(o.paid);
  const short = Math.max(0, due - paid), months = Math.min(36, n(o.months));
  const paidHours = j.monthHours + otM + holM + holOverM;
  return { year, minW, rate, underMin, weekH, regW, otW, juhyu: j.eligible, items, due, paid, short, over: Math.max(0, paid - due), months, totalShort: short * months, perHour: paidHours ? Math.floor(paid / paidHours) : 0 };
}
