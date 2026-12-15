# 리뉴얼 문서 색인

점하나 리뉴얼(2026-12-14~) 문서의 시작점이다.

## 현재 결론 (2026-12-15)

- 독립 블라인드 판정에서 강한 모델 대리 + 고민 맥락 칩과 사실 한 줄이 고정 패널 20명 중 **14명(70%)**, 종료 기준 65%를 넘었다
- 같은 앱, 같은 입력에서 로컬 `gemma4:12b`는 **0/20**이다. 로컬 12B로는 출시하지 않는다
- 판정 편향 위험이 있다. 강한 모델 판을 쓴 쪽과 판정한 쪽이 모두 Claude라, 출시 후보 모델의 실제 출력을 다른 판정자(다른 공급자 모델 또는 실제 사람)가 다시 판정해야 한다
- 결정 요청(출시 모델 선택, 실제 사람 시험)은 기안에 있다. 기안의 결정 2(`feature/action-checkin` 병합)는 master에 반영됐다(`b164bfd`)

## 읽는 순서

1. [`2026-12-15-plan.md`](./2026-12-15-plan.md): 기안. 결론, 바뀐 기능, 결정 요청, 위험과 한계
2. [`loop-measurements.md`](./loop-measurements.md): 회차별 측정 요약(r0~r3 패널 판정, R13~R16b 실험). 회차마다 바꾼 것, 방법, 수치, 한계, 원자료 위치
3. [`panel.md`](./panel.md): 판정 패널 20명과 판정 규칙(고정). 새 측정을 할 때 판정자에게 이 파일만 준다
4. [`2026-12-14-rejected-cases.md`](./2026-12-14-rejected-cases.md): 폐기된 방향(2026-12-14 1~5회차, 2026-12-15 새 루프 1~8회차)과 확인된 사실. 설계 근거로 쓰지 않는다

## 원자료

### `2026-12-15/` 고정 패널 루프

다시 판정할 때 쓰는 원문이다. 요약은 `loop-measurements.md`에 있다.

| 파일 | 내용 |
|---|---|
| [`panel-r0.md`](./2026-12-15/panel-r0.md) | 기준점 판정, 표본 4건 |
| [`panel-r1.md`](./2026-12-15/panel-r1.md) | 결론 배지 회차, Chrome 구동 확인과 판정 |
| [`panel-r2.md`](./2026-12-15/panel-r2.md) | 사주 원국 회차 |
| [`panel-r3.md`](./2026-12-15/panel-r3.md) | 근거 카드 회차, 배지와 조언 대조표 |
| [`exp-r13-depth.md`](./2026-12-15/exp-r13-depth.md) | 맥락 대 모델 실험. 프롬프트 원문, A, B, C판 원문, 라벨표, 판정표 |
| [`exp-r14-prompt.md`](./2026-12-15/exp-r14-prompt.md) | 프롬프트 충돌 제거 재측정. A'판 원문 8건 |
| [`exp-r15-chips.md`](./2026-12-15/exp-r15-chips.md) | 맥락 칩 실험. C'판 원문 |
| [`exp-r16-detail.md`](./2026-12-15/exp-r16-detail.md) | 사실 한 줄 실험. 프롬프트, C''판 원문 |
| [`exp-r16b-blind.md`](./2026-12-15/exp-r16b-blind.md) | 독립 블라인드 자료, 정답 키, D판(12B) 원문, 독립 판정 원문 |

### `2026-12-14/` 첫 리뉴얼 루프에서 남긴 근거

남긴 이유는 `2026-12-14-rejected-cases.md`의 '남긴 근거 파일' 표에 있다.

| 파일 | 내용 |
|---|---|
| [`08-infra-costs.md`](./2026-12-14/08-infra-costs.md) | 호스팅, LLM, PG 비용과 남용 방지 조사. `supabase/functions/_shared/guard.ts`, `docs/specs/04-backend-spec.md`가 근거로 가리킴 |
| [`11-qa-quality.md`](./2026-12-14/11-qa-quality.md) | 정적 문장 전수 실행과 시뮬레이션(측정) |
| [`12-legal-policy.md`](./2026-12-14/12-legal-policy.md) | 개인정보, 광고, AI 고지 점검. `apps/web/src/lib/disclosure.ts`, `adPolicy.ts`, `docs/legal/`가 근거로 가리킴 |
| [`17-cmp-loop1.md`](./2026-12-14/17-cmp-loop1.md) | 실제 고민 6개 손 비교(측정) |
| [`18-saju-accuracy-test.md`](./2026-12-14/18-saju-accuracy-test.md) | 만세력 정확도 80기둥 대조(측정) |
| [`27-qa-handson.md`](./2026-12-14/27-qa-handson.md) | 현재 앱 직접 사용 기록 |
| [`48-blind-test-b-vs-c.md`](./2026-12-14/48-blind-test-b-vs-c.md) | 평가자 5명 블라인드 비교(측정) |
| [`57-panel-loop4.md`](./2026-12-14/57-panel-loop4.md) | 맥락 없는 평가자 6명 판정표(측정) |
| [`60-room-cards.md`](./2026-12-14/60-room-cards.md), [`60-room-cards.json`](./2026-12-14/60-room-cards.json) | 카드 22장 문구 자산 |

## 다른 폴더와의 관계

- 제품, 기술 스펙: `docs/specs/README.md`
- 진행 현황과 완료 이력: `docs/PROGRESS.md`
- 유형별 전문 지식(타로, 사주, 점성술, 별자리) 조사: `docs/knowledge/README.md`
