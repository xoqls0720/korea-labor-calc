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
