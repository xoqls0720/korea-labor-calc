// 부가가치세 계산(순수 함수). 근거(확인일 2026-12-12): 부가가치세법 제30조(세율 10%), 제63조·시행령 제111조 제2항(간이과세 업종별 부가가치율, 2021-07-01 이후 공급분)
export const SIMPLE_RATES = [
  { id: 'retail', name: '소매업·음식점업·재생용 재료수집 판매업', r: 0.15 },
  { id: 'mfg', name: '제조업·농업·임업·어업·소화물 전문 운송업', r: 0.20 },
  { id: 'stay', name: '숙박업', r: 0.25 },
  { id: 'build', name: '건설업·운수 및 창고업·정보통신업·그 밖의 서비스업', r: 0.30 },
  { id: 'pro', name: '금융·보험 관련 서비스업·전문·과학·기술서비스업·사업시설관리·사업지원·임대서비스업·부동산 관련 서비스업·부동산임대업', r: 0.40 },
];
// 공급가액 ↔ 합계
export function fromSupply(supply) { const s = Math.round(Number(supply) || 0); const vat = Math.floor(s * 0.1); return { supply: s, vat, total: s + vat }; }
export function fromTotal(total) { const t = Math.round(Number(total) || 0); const supply = Math.round(t / 1.1); return { supply, vat: t - supply, total: t }; }
// 일반과세자 납부세액 = 매출세액 − 매입세액 − 신용카드 발행 공제(선택)
export function general(o) {
  const salesVat = Math.floor((Number(o.salesSupply) || 0) * 0.1), buyVat = Math.max(0, Number(o.buyVat) || 0);
  const card = cardCredit(o.cardSales, o.cardRate, o.cardCap);
  const pay = salesVat - buyVat - Math.min(card, Math.max(0, salesVat - buyVat));
  return { salesVat, buyVat, card: Math.min(card, Math.max(0, salesVat - buyVat)), pay };
}
// 간이과세자(1년 과세기간): 공급대가 × 부가가치율 × 10% − 매입 공급대가 × 0.5% − 신용카드 발행 공제. 공제가 납부세액을 넘으면 0(환급 없음).
// 해당 과세기간 공급대가 4,800만 원 미만이면 납부의무 면제(제69조).
export function simple(o) {
  const sales = Math.max(0, Number(o.sales) || 0);
  const rate = (SIMPLE_RATES.find((x) => x.id === o.kind) || SIMPLE_RATES[0]).r;
  const tax = Math.floor(sales * rate * 0.1);
  const buy = Math.floor(Math.max(0, Number(o.buyTotal) || 0) * 0.005);
  const card = cardCredit(o.cardSales, o.cardRate, o.cardCap);
  const exempt = sales < 48000000;
  const pay = exempt ? 0 : Math.max(0, tax - buy - card);
  return { rate, tax, buy, card, exempt, pay };
}
function cardCredit(sales, rate = 0.013, cap = 10000000) { return Math.min(Math.floor((Number(sales) || 0) * rate), cap); }

// 견적서·거래명세서 합계. mode: 'excl'(부가세 별도) | 'incl'(부가세 포함 단가) | 'free'(면세·간이, 세액 없음)
export function docTotals(items, mode = 'excl') {
  const rows = (items || []).map((i) => {
    const qty = Number(i.qty) || 0, price = Number(i.price) || 0, amt = Math.round(qty * price);
    let supply = amt, vat = 0;
    if (mode === 'excl') vat = Math.floor(amt * 0.1);
    else if (mode === 'incl') { supply = Math.round(amt / 1.1); vat = amt - supply; }
    return { name: i.name || '', spec: i.spec || '', qty, price, supply, vat };
  }).filter((r) => r.name || r.supply);
  const supply = rows.reduce((a, r) => a + r.supply, 0), vat = rows.reduce((a, r) => a + r.vat, 0);
  return { rows, supply, vat, total: supply + vat };
}

// 3.3% 원천징수(인적용역 사업소득) 환급 어림 — 단순경비율로 추계 신고하는 경우.
// 근거(확인일 2026-12-12): 소득세법 제129조 제1항 제3호(원천징수 3%) + 지방소득세 0.3%, 제55조(세율, 2023년 귀속 이후), 제50조(기본공제 1명 150만 원),
// 제51조의3(연금보험료 공제), 제59조의4 제9항(표준세액공제 7만 원), 시행령 제143조(단순경비율 대상: 인적용역 직전연도 수입 3,600만 원 미만, 신규 사업자는 해당 연도 7,500만 원 미만).
// 인적용역(업종코드 94)은 수입 4,000만 원까지 기본율, 넘는 금액은 초과율. 경비율 값은 해마다 국세청 고시로 정해지므로 입력받는다.
export const INCOME_TAX = [[14000000, 0.06, 0], [50000000, 0.15, 1260000], [88000000, 0.24, 5760000], [150000000, 0.35, 15440000], [300000000, 0.38, 19940000], [500000000, 0.40, 25940000], [1000000000, 0.42, 35940000], [Infinity, 0.45, 65940000]];
export function incomeTax(base) { const b = Math.max(0, Math.floor(Number(base) || 0)); const [, r, d] = INCOME_TAX.find((x) => b <= x[0]); return Math.max(0, Math.floor(b * r - d)); }
export function refund33(o) {
  const income = Math.max(0, Math.round(Number(o.income) || 0));
  const baseRate = Math.min(100, Math.max(0, Number(o.baseRate) || 0)), overRate = Math.min(100, Math.max(0, o.overRate === undefined || o.overRate === '' ? baseRate : Number(o.overRate) || 0));
  const LIMIT = 40000000;
  const expense = Math.round(Math.min(income, LIMIT) * baseRate / 100) + Math.round(Math.max(0, income - LIMIT) * overRate / 100);
  const earned = income - expense;
  const people = 1 + Math.max(0, Math.floor(Number(o.dependents) || 0));
  const deduction = people * 1500000 + Math.max(0, Math.round(Number(o.pension) || 0));
  const taxBase = Math.max(0, earned - deduction);
  const tax = incomeTax(taxBase), credit = Math.min(tax, 70000), finalTax = tax - credit, local = Math.floor(finalTax / 10);
  const wTax = Math.floor(income * 0.03), wLocal = Math.floor(wTax / 10), withheld = wTax + wLocal;
  const due = finalTax + local;
  const eligible = o.isNew ? income < 75000000 : (Number(o.prevIncome) || 0) < 36000000;
  return { income, expense, earned, deduction, taxBase, tax, credit, finalTax, local, due, withheld, refund: withheld - due, eligible };
}
