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
// 근거(원문 확인 2026-12-12, 법제처 국가법령정보센터·국세청):
//  소득세법 제129조 제1항 제3호(원천징수대상 사업소득 100분의 3) + 지방소득세 10%, 제50조(기본공제 1명당 연 150만 원), 제51조의3(연금보험료공제),
//  제55조 세율(국세청 「과세표준과 산출세액」 표: 1,400만 이하 6% … 10억 초과 45%), 제59조의4 제9항 제2호 나목(표준세액공제 연 7만 원),
//  시행령 제143조 제4항(단순경비율 적용대상자: 해당 과세기간 수입이 제208조 제5항 제2호 금액(인적용역 7,500만 원)에 미달하고, 신규 사업자이거나 직전 과세기간 수입이 3,600만 원(인적용역) 미달),
//  국세청 고시 「2025년 귀속 기준경비율·단순경비율」(2026. 3. 30.) 제4조: 인적용역(94****)은 수입 4천만 원까지 기본율, 초과분은 초과율.
// 경비율 표: 국세청 공지 첨부 「2025년 귀속 기준(단순)경비율.xlsx」의 94 인적용역 39개 업종 [코드, 이름, 단순 기본율, 단순 초과율]. 해마다 고시로 바뀐다.
export const RATE_YEAR = 2025;
export const RATES_94 = [['940909', '기타 자영업(달리 분류되지 않은 인적용역)', 64.1, 49.7], ['940903', '학원강사·강사·과외교습자', 61.7, 46.4], ['940918', '퀵서비스 배달원', 79.4, 71.2], ['940919', '기타 물품 운반원', 74.2, 63.9], ['940913', '대리운전 기사', 73.7, 63.2], ['940926', '소프트웨어 프리랜서', 64.4, 50.2], ['940306', '1인 미디어 콘텐츠 창작자', 64.1, 49.7], ['940100', '작가(번역 포함)', 58.7, 42.2], ['940200', '화가 및 관련 예술가', 68, 55.2], ['940301', '작곡가', 49.7, 29.6], ['940302', '배우·탤런트 등', 29, 10.6], ['940303', '모델', 40.9, 17.3], ['940304', '가수', 13.5, 4.2], ['940305', '성악가 등', 61.6, 46.2], ['940500', '연예 보조 서비스', 70.9, 59.3], ['940600', '자문·감독·지도료·고문료·교정료', 58.4, 41.8], ['940901', '바둑기사', 62.6, 47.6], ['940902', '꽃꽂이 교사', 81.8, 74.5], ['940904', '직업 운동가', 54.5, 36.3], ['940905', '유흥 접객원 및 댄서', 61.7, 46.4], ['940906', '보험설계사', 77.6, 68.6], ['940907', '음료품 배달원', 80, 72], ['940908', '방문판매원(서적·학습지·화장품·정수기·자동차 등)', 75, 65], ['940910', '다단계 판매원의 후원수당', 67.8, 54.9], ['940911', '기타 모집수당·채권회수수당', 67.7, 54.8], ['940912', '개인 간병인', 80.2, 72.3], ['940914', '골프장 캐디', 74.3, 64], ['940915', '목욕관리사', 78.2, 69.5], ['940916', '행사 도우미', 69.8, 57.7], ['940917', '심부름 용역원', 71.5, 60.1], ['940920', '학습지 방문강사', 75, 65], ['940921', '교육교구 방문강사', 75.6, 65.8], ['940922', '대여제품 방문점검원', 75, 65], ['940923', '대출모집인', 67.5, 54.5], ['940924', '신용카드 회원 모집인', 71.3, 59.8], ['940925', '방과후 강사', 69.3, 57], ['940927', '관광통역안내사', 64.1, 49.7], ['940928', '어린이 통학버스 기사', 72.4, 61.4], ['940929', '중고자동차 판매원', 75, 65]];
export const INCOME_TAX = [[14000000, 0.06, 0], [50000000, 0.15, 1260000], [88000000, 0.24, 5760000], [150000000, 0.35, 15440000], [300000000, 0.38, 19940000], [500000000, 0.40, 25940000], [1000000000, 0.42, 35940000], [Infinity, 0.45, 65940000]];
export function incomeTax(base) { const b = Math.max(0, Math.floor(Number(base) || 0)); const [, r, d] = INCOME_TAX.find((x) => b <= x[0]); return Math.max(0, Math.floor(b * r - d)); }
export function refund33(o) {
  const income = Math.max(0, Math.round(Number(o.income) || 0));
  const row = RATES_94.find((x) => x[0] === String(o.code || ''));
  const baseRate = Math.min(100, Math.max(0, row ? row[2] : Number(o.baseRate) || 0)), overRate = Math.min(100, Math.max(0, row ? row[3] : o.overRate === undefined || o.overRate === '' ? baseRate : Number(o.overRate) || 0));
  const LIMIT = 40000000;
  const expense = Math.round(Math.min(income, LIMIT) * baseRate / 100) + Math.round(Math.max(0, income - LIMIT) * overRate / 100);
  const earned = income - expense;
  const people = 1 + Math.max(0, Math.floor(Number(o.dependents) || 0));
  const deduction = people * 1500000 + Math.max(0, Math.round(Number(o.pension) || 0));
  const taxBase = Math.max(0, earned - deduction);
  const tax = incomeTax(taxBase), credit = Math.min(tax, 70000), finalTax = tax - credit, local = Math.floor(finalTax / 10);
  const wTax = Math.floor(income * 0.03), wLocal = Math.floor(wTax / 10), withheld = wTax + wLocal;
  const due = finalTax + local;
  const eligible = income < 75000000 && (!!o.isNew || (Number(o.prevIncome) || 0) < 36000000);
  return { baseRate, overRate, income, expense, earned, deduction, taxBase, tax, credit, finalTax, local, due, withheld, refund: withheld - due, eligible };
}
