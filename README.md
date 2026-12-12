# korea-labor-calc

한국 노동·세무 계산 함수 모음입니다. 의존성 없는 순수 JavaScript(ES 모듈)이고 브라우저와 Node에서 그대로 씁니다. 2026·2027년 기준입니다.

실제로 쓰이는 곳: [사장님툴](https://sajang-tool.pages.dev/) (무료 계산기·양식)

## 들어 있는 것

| 파일 | 함수 |
| --- | --- |
| `src/labor-calc.js` | `juhyu` 주휴수당, `laborCost` 알바 인건비, `insuranceFull` 4대보험(국민연금 상·하한 포함), `overtime` 연장·야간·휴일, `minWageCheck` 최저임금 위반 확인, `severance` 퇴직금, `annualLeave` 연차, `noticePay` 해고예고수당, `unemployment` 실업급여, `claimEstimate` 못 받은 임금 어림, `compareHours` 주 근무시간 두 안 비교(주 15시간 기준), `payAudit` 일한 시간으로 법정 최소 임금과 받은 돈 비교 |
| `src/tax-calc.js` | `fromSupply`·`fromTotal` 부가세 분리, `general`·`simple` 일반·간이과세 납부세액, `docTotals` 견적서·거래명세서 합계, `incomeTax` 종합소득세 세율표, `refund33` 3.3% 원천징수 환급 어림, `RATES_94` 2025년 귀속 인적용역 단순경비율(국세청 고시) |
| `src/kakao-parse.js` | `parseChat` 카카오톡 대화 내보내기(.txt/.csv, PC·안드로이드·아이폰) 읽기, `summarize`, `filter` |
| `src/text-tools.js` | `textStats` 글자 수·원고지 매수, `checkText` 자주 틀리는 맞춤법·번역투·긴 문장, `royalty` 인세, `spine` 책등 두께, `cite`·`inText` APA 참고문헌 |

## 예

```js
import { unemployment, insuranceFull } from './src/labor-calc.js';

unemployment({ year: 2027, wage3: 6708900, days3: 92, insuredYears: 1 });
// { daily: 68480, days: 150, total: 10272000, kind: 'low', ... }

insuranceFull({ gross: 2500000, year: 2027, sanjae: 0.9 });
```

```js
import { parseChat, summarize } from './src/kakao-parse.js';
const msgs = parseChat(text); // [{ date: '2026-12-01', time: '15:21', name, text }]
summarize(msgs);              // 사람별 수, 금액 언급, 분류별 수
```

## 시험

```
npm test
```

## 기준과 한계

- 최저임금 2026년 10,320원, 2027년 10,700원. 국민연금 2026년 4.75%, 2027년 5%(근로자 몫).
- 2027년 실업급여 상한은 현행 시행령(68,100원) 기준이고, 개정안(약 70,568원)은 `draft: true`로만 계산합니다.
- 2027년 고용보험 요율 인상안은 확정 전이라 반영하지 않았습니다.
- 참고용 계산이며 노무·세무 자문이 아닙니다. 틀린 곳을 찾으면 이슈로 알려 주세요.

MIT License
