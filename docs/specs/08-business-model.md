# 08. 비즈니스 모델 v1

- 기준: 2026-12-13, master `8bff446`
- 출처: AI-orchestrator 에이전트 회의 2건(비즈니스 모델 v1, 해석 생성 방식), 전략, 데이터 부서 단독 작업, 대표(사용자 위임) 결정
- 숫자는 근거가 있으면 근거를, 없으면 '가정'을 붙였다. 가정은 출시 뒤 실측으로 바꾼다

## 1. 결정 요약

| 항목 | 결정 |
|------|------|
| 수익 구조 | 타로 무료 무제한. 결과 하단 배너 매회 + 전면 광고(빈도 제한). 광고 제거 구독(행운패스)은 출시 뒤 지표를 보고 정한다 |
| 해석 생성 방식 | D-v1 하이브리드: 카드별 해석은 정적 데이터로 즉시, '종합 조언'과 한 줄 요약만 LLM(약 300자), 같은 조합 결과는 캐시 |
| LLM 서빙 | 저가 외부 API를 기본 후보로 둔다(3장). 확정은 출시 전 점검 2번(가동률, p95)에서 |
| 차별점 | 광고 꼼수와 긴 대기 없이 바로 뜨는 3단 해석 + 한 줄 요약을 링크로 공유한다(4장) |

## 2. 해석 생성 방식 D-v1

전량 실시간 LLM(현행)은 이 장비 실측 해석 1건 149초(`gemma4:12b`), 문서상 8GB급 30~90초(`docs/specs/06-infra-spec.md`)로 출시 기준(가정 p95 30초)을 넘는다. 사용자 질문은 자유 입력이 아니라 테마 설명 고정값이라(`packages/shared/src/prompts/build-prompt.ts` `const question = theme.description`) 입력 공간이 유한하다.

1. 즉시 층: 카드 3장의 위치별 해석은 `packages/shared/data/tarot-cards.json`의 `meaningUpright`, `meaningReversed`, `contextHints`(daily, love, career, wealth, study, general)로 만든다. 조각 단위는 카드×방향×위치×카테고리(22×2×3×6 = 792개). 첫 구현은 문장 틀, 다음 단계에서 오프라인 LLM 생성과 검수로 바꾼다
2. LLM 층: '종합 조언'과 한 줄 요약만 생성한다. 같은 테마, 카드, 방향 조합의 결과는 캐시한다
3. 대체: 첫 응답 15초 초과 또는 실패면 정적 종합 문구를 쓴다. 결과 화면은 언제나 뜬다
4. 사주(Phase 2)는 계산(만세력) 결과가 정적이고 해석만 생성하는 같은 구조로 확장한다

## 3. 단위 경제 (대표 검산)

전략 부서 산출의 계산 오류(호출당 비용, RPM을 노출당 수익으로 적용)를 대표가 바로잡은 값이다.

입력값(가정): 저가 API A 입력 $0.10 / 출력 $0.50, B(Flash-Lite급) $0.30 / $2.50 (100만 토큰당, 2026-12 집계 사이트 기준, 공식 가격표 재확인 필요). 환율 1,400원. 호출당 입력 1,500, 출력 400토큰. 캐시 적중 0%. 방문당 해석 1.5회(1회 방문 50%, 2회 방문 50%). 월 고정비 도메인 2,000원, 로컬 서빙 시 전기료 15,000원 추가.

| 항목 | 식 | 값 |
|------|------|------|
| 호출당 비용 A | (1,500×0.10 + 400×0.50) / 10^6 × 1,400 | 0.49원 |
| 호출당 비용 B | (1,500×0.30 + 400×2.50) / 10^6 × 1,400 | 2.03원 |
| 방문당 전면 광고 | 세션 2번째 해석에 노출(5장 규칙) → 2회 방문 비율 50% | 0.5회 |
| 방문당 배너 | 결과 화면마다 1회 | 1.5회 |

방문당 광고 수익 = 전면 0.5 × 전면 RPM/1,000 + 배너 1.5 × 배너 RPM/1,000. RPM 가정: 전면 1,500 / 3,000 / 6,000원, 배너 300 / 600 / 1,200원.

| 서빙 | 비관 | 기준 | 낙관 |
|------|------|------|------|
| 방문당 광고 수익 | 1.2원 | 2.4원 | 4.8원 |
| API A 방문당 순수익 (−0.74원) | 0.47원 → 손익분기 월 약 4,300방문 | 1.67원 → 약 1,200방문 | 4.07원 → 약 490방문 |
| API B 방문당 순수익 (−3.05원) | 적자 | 적자 | 1.75원 → 약 1,100방문 |
| 로컬 (변동비 0, 고정비 17,000원) | 약 14,200방문 | 약 7,100방문 | 약 3,500방문 |

해석:
- 광고만으로는 방문당 몇 원이 남는 구조다. 캐시 적중률과 저가 API 선택이 손익을 좌우한다. B급 모델은 RPM이 낙관일 때만 남는다
- 로컬은 변동비가 없지만 가동률, 응답 시간(149초) 문제가 있어 출시 서빙으로 쓰기 어렵다
- 수익 비중은 배너가 크다. 배너 위치와 결과 도달률이 전면 광고 빈도보다 중요하다

## 4. 차별점

한 줄: 광고 꼼수와 긴 대기 없이 바로 뜨는 과거/현재/미래 해석과 한 줄 요약을 링크로 공유한다.

| 근거 | 출처 |
|------|------|
| 광고 닫기 지연, 스킵 버튼이 광고로 연결되는 다크 패턴 불만(점신) | `docs/reference/user-reviews.md` 2장 부정 |
| "로딩이 너무 오래 걸려요"(보라). D-v1은 카드 해석을 즉시 보여 준다 | `docs/reference/user-reviews.md` 2장 부정 |
| "길지만 남는 게 없음", 모든 경우를 덮는 조건문(점신 타로) → 3단 + 한 줄 요약 | `docs/reference/user-reviews.md` 1장 패턴 요약, `docs/reference/app-hands-on.md` 1장 |

## 5. 광고 정책 v1

- 전면 광고: 세션 안 해석 순번 n이 2, 5, 8…(n ≥ 2이고 (n − 2) % 3 = 0)일 때 '점 보기' 직후 결과 화면 진입 전에 노출한다. 세션 첫 해석은 광고 없음. 광고가 결과 도착을 막지 않고, 닫기 버튼은 즉시 보인다
- 배너: 결과 화면 하단 매회
- 실제 광고 SDK(AdSense)는 호스팅, 도메인 확정 뒤. 첫 구현은 광고 자리 컴포넌트, 빈도 제어, 계측까지
- 노출 대상이었지만 규칙으로 빠진 경우도 계측한다
- 실제 광고가 없는 동안은 광고 자리(전면, 배너, 홈 목록)를 그리지 않는다(`apps/web/src/lib/adPolicy.ts`의 `HAS_AD_CONTENT = false`, 2026-12-14). 빈 오버레이는 팝업, 내용 없는 화면 금지에 걸릴 수 있다(`docs/renewal/2026-12-14/12-legal-policy.md` 4장). 빈도 규칙과 `ad_interstitial` 계측은 그대로 돈다. `eligible`은 규칙의 판단, `shown`은 실제로 그렸을 때만 true이고, 규칙이 골랐지만 광고가 없으면 `reason`은 `no_ad_content`

## 6. 계측 이벤트 (데이터 부서 설계, 대표 검토)

모든 이벤트는 앱의 `track(event, props)` 한 곳으로 모은다(GTM `dataLayer`가 이미 `apps/web/index.html`에 있다). 공통 속성: 익명 방문자 id, 세션 id, 앱 버전. 개인정보는 보내지 않는다.

| 이벤트 | 위치 | 속성 | 지표 |
|------|------|------|------|
| `home_view` | `HomePage.tsx` 진입 | — | 방문, 재방문(1일, 7일) |
| `reading_start` | `ReadingPage.tsx` 진입 | `theme_id` | 퍼널 |
| `view_result_click` | `ReadingPage.tsx` `handleViewResult` | `theme_id`, `reading_index` | 결과 도달률 분모 |
| `ad_interstitial` | 전면 광고 판단 시점 | `shown`, `eligible`, `reason`(shown, no_ad_content, first_reading, frequency), `reading_index` | 방문당 광고, 규칙 검증 |
| `result_view` | `ResultPage.tsx` 결과 표시 | `theme_id`, `from_store` | 결과 도달률 분자 |
| `summary_ready` | 종합 조언 표시 | `source`(llm, cache, fallback), `latency_ms` | D-v1 대체율, 응답 시간 |
| `share_click` | `ResultPage.tsx` `handleShare` | `method`(web_share, clipboard) | 공유 |
| `shared_view` | `SharedResultPage.tsx` 진입 | — | 공유 유입 |

사주 수요 신호는 지금 측정 수단이 없다. 출시 뒤 결과 화면에 사주 예고 버튼을 두고 클릭을 재는 안을 백로그에 둔다.

## 7. 구현 범위와 완료 기준 (다음 단계)

| 순서 | 내용 | 완료 기준 |
|------|------|------|
| 1 | `track()` 추상화와 공통 속성 | 단위 테스트, `dataLayer`에 이벤트가 쌓인다 |
| 2 | 전면 광고 빈도 제어(`shouldShowInterstitial(n)`)와 광고 자리 컴포넌트 | 규칙 단위 테스트(n = 1~8) |
| 3 | D-v1 즉시 층: 정적 데이터로 위치별 해석 즉시 표시 | 로컬에서 '점 보기' 뒤 1초 안에 카드 해석이 보인다 |
| 4 | D-v1 LLM 층: 종합 조언만 요청, 15초 대체 | 로컬 프록시에서 끊어도 결과 화면이 뜬다 |

모든 단계는 `RULES.md`의 TDD와 `apps/web`의 `pnpm test`, `pnpm lint` 통과를 따른다.

## 8. D-v1 2단계 계약 (2026-12-14)

출처: AI-orchestrator 회의 "점하나 D-v1 2단계"(아키텍트, 프론트엔드)의 합의(정적 즉시 층, 종합 조언만 스트리밍, 15초 대체, `summary_ready`의 `source`와 `latency_ms`)에 대표가 구체 형식을 정했다. 회의가 제안한 스키마 버전 관리는 쓰지 않는다. 응답 형식 `{ interpretation, summary }`를 그대로 두면 공유, 기록과 호환되기 때문이다.

| 항목 | 계약 |
|------|------|
| 요청 | `InterpretRequest`에 선택 필드 `mode?: "full" \| "summary"`(기본 `full`). 서버(Edge Function `interpret`, `scripts/local-proxy.mjs`)는 `summary`면 요약 프롬프트를 쓴다 |
| 요약 프롬프트 | `packages/shared/src/prompts/v2-summary.ts`의 `SUMMARY_FORMAT`: `### 종합 조언`(250~350자) + `### 한줄 요약`(20자 이내) 두 섹션만. `buildPrompt(request, cards, spread)`는 `request.mode === "summary"`면 `THREE_CARD_FORMAT` 대신 `SUMMARY_FORMAT`을 붙인다 |
| 응답 | 형식 그대로 `{ interpretation: "### 종합 조언\n…", summary }`. `parseResponse` 변경 없음 |
| 클라이언트 훅 | `apps/web/src/hooks/useSummaryStream.ts`. 15초 안에 첫 조각이 없거나 오류면 `fallback`(정적 `buildStaticSummary`), 그 뒤 도착한 응답은 버린다. `summary_ready { source: llm \| fallback, latency_ms }`를 한 번 기록 |
| 결과 화면 | 위치별 해석은 `buildStaticPosition`으로 첫 렌더에 바로, 종합 조언 영역만 훅 상태로 표시(`aria-live="polite"`, 최소 높이). 전체 화면 로딩은 없앤다. 저장, 공유용 `interpretation`은 정적 3섹션(`### 과거 해석` …)과 LLM `### 종합 조언`을 이어 붙여 기존 4섹션 형식을 지킨다 |
| 캐시 | 이번 단계에서 넣지 않는다(저장소 선택이 호스팅 결정에 묶임) |
| 폴백 위치 | 회의 결정 카드는 데이터 계층을 골랐다. 이 앱에는 리포지토리 계층이 없으므로 데이터 관리 훅(`useSummaryStream`)에 둔다 |

## 9. 출시 서빙과 캐시 결정 (2026-12-14)

회의 "점하나 출시 LLM 서빙과 결과 캐시 결정"(인프라, 아키텍처, 전략) 결과를 대표가 코드와 대조해 정했다.

| 항목 | 결정 | 근거 |
|------|------|------|
| 출시 서빙 | 외부 저가 API 기본 + 정적 대체 | 대체는 `useSummaryStream`에 이미 있어 서빙이 느리거나 죽어도 결과 화면은 뜬다. 공급자, 키, 학습 제외(opt-out) 확인은 사용자 결정 |
| 결과 캐시 | v1에 넣지 않음 | 입력 조합 813,120가지, 예상 월 방문 약 1,200~7,100이라 적중률 1% 미만으로 추정. 호출당 약 0.49원. `summary_ready` 월 5만 건을 넘으면 다시 검토 |
| 대체 위치 | `useSummaryStream`에 둠 | 회의의 "Data Layer로 이동" 안은 동작이 같아 하지 않음. 화면은 성공, 실패와 관계없이 같은 상태를 받는다 |
| 개인정보 필터 | 두지 않음 | 요청에는 `themeId`와 카드 번호만 있고 사용자 자유 입력이 없다(질문은 테마 설명) |
| 모델 설정 | `LLM_MODEL` 하나 | Edge Function(`gemma2:2b`)과 `scripts/local-proxy.mjs`(`gemma4:e4b`)가 달랐다. 기본 `gemma4:12b` |
| 응답 검사 | 모드별 | `validateResponse(raw, mode)`. summary 모드는 종합 조언, 한줄 요약만 요구한다(전에는 full 섹션을 요구해 매번 실패 이벤트를 보냈다) |
| Edge Function 사본 | 동기화 + 어긋남 테스트 | `_shared/mod.ts`가 summary 모드를 몰라 배포본은 full 프롬프트를 썼다. `edgeSync.test.ts`가 프롬프트와 검사 결과를 비교한다 |

출시 전 남은 일(순서대로):
1. 외부 API 공급자 선택과 학습 제외 확인(사용자)
2. Edge Function에 OpenAI 호환 스트리밍 어댑터 추가(`LLM_BASE_URL`, `LLM_MODEL`, 키는 Supabase Secret)
3. 요청 한도(IP당)와 공급자 대시보드 월 비용 상한
4. 호스팅, 도메인 결정 뒤 AdSense 연동

