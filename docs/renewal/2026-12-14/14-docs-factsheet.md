# 14. 문서 부서(서기) 사실 시트와 문서 감사

기준: 2026-12-14, `master` 0b7729e 위에 커밋되지 않은 변경이 있는 작업 트리(작성 중 다른 부서가 `ReadingPage.tsx`, `cardUtils.ts`, `staticReading.ts`를 고쳐 변경 파일이 10개에서 14개로 늘었다). 아래 사실은 따로 적지 않으면 HEAD와 작업 트리가 같은 부분이다. 코드와 `git log`에서 확인한 것만 쓴다. 실행, 빌드는 하지 않았고 "코드에 있다"로 쓴다. 코드는 고치지 않았다.

## 요약

- 점하나는 홈, 카드 뽑기, 결과, 기록, 공유 보기 5화면 SPA다(`apps/web/src/App.tsx:12-19`). 테마 11개(6개 카테고리), 카드 22장(메이저 아르카나만), 스프레드는 쓰리카드 1종이다. 사주는 코드에 없다.
- 카드별 해석은 정적 문장이고 LLM은 종합 조언과 한줄 요약만 만든다. 15초 안에 첫 조각이 없으면 정적 문구로 대체한다(`useSummaryStream.ts:29,78`). 모델 기본값 `gemma4:12b`(`interpret/index.ts:12`), 전부 로컬 Ollama 전제다.
- 광고는 자리표시 컴포넌트뿐이고(결과 배너, 전면, 홈 목록 3번째 자리) 실제 SDK는 없다(`BannerSlot.tsx:3`, `InterstitialSlot.tsx:4`, `HomePage.tsx:21,90,146`). 즉 현재 광고 수익 0이다. 빈도 규칙(세션 2, 5, 8번째)만 구현됐다(`adPolicy.ts:12-15`).
- 계측 이벤트는 스펙 8개 중 4개만 구현됐다: `view_result_click`, `ad_interstitial`, `result_view`, `summary_ready`. `home_view`, `reading_start`, `share_click`, `shared_view`는 코드에 없다.
- 저장은 브라우저 localStorage(최대 20건, 고정 키 AES, 사실상 난독화)와 공유 시 Supabase `shared_readings`(30일 만료, 누구나 읽기, 쓰기 가능)다.
- 배포: Vercel 설정 파일 없음, PROGRESS는 3-4 진행중. 에지 함수는 리모트 배포됐다고 문서에 적혀 있으나 코드로는 확인 불가. 로컬 PC와 터널 전제라 운영 서비스로는 아직 아니다.
- HEAD의 카드 선택 격자는 섞이지 않는다(`git show HEAD:apps/web/src/pages/ReadingPage.tsx` 104행 `TAROT_CARDS.map`). 작업 트리에는 `shuffled()` 수정이 커밋 전 상태로 있다.
- 문서 감사 핵심: `CLAUDE.md`가 "코드 없음"이라 쓴다. 06, 05 스펙의 모델(`gemma4:e4b`, `gemma2:2b`)과 타임아웃(30, 90, 150초), 02 스펙의 카드 78장, "AI 폴백 없음", 개인정보 방침의 "서버 전송 없음"이 코드와 다르다. 상세는 2장.
- 다른 부서 산출물 01~12는 읽었고 13은 없었다. 충돌은 3장. 가장 큰 것: 로컬 응답 "149초"(02, 03, 06, 07 인용) 대 같은 모델 실측 22.5초, 16.4초(`PROGRESS.md:171`), 전면 광고 유지(04) 대 삭제(03) 대 AdSense 자체 형식만(12), 가입 없음(03) 대 익명 로그인과 카카오 회원(06).

## 1. 현재 제품 사실 시트

### 1-1. 화면과 경로

| 사실 | 근거 |
|---|---|
| 라우트 5개: `/`, `/reading/:themeId`, `/result/:resultId`, `/history`, `/shared/:shareId`. 나머지는 `/`로 리다이렉트 | `apps/web/src/App.tsx:13-18` |
| 홈: 일상 카테고리 테마 2개를 빠른 시작 카드로, 카테고리 칩 필터(상태는 `useState`, URL 쿼리 아님) | `HomePage.tsx:8,15-19,36-40` |
| 카드 뽑기: 22장 중 3장 선택, 정/역방향은 `Math.random() < 0.5`. HEAD는 22장을 배열 순서 그대로 깔고(셔플 없음) 카드 버튼 `aria-label`에 카드 이름이 있다. 작업 트리(커밋 전)는 `shuffled()`와 "N번째 카드 선택" 라벨로 고쳤다 | `git show HEAD:apps/web/src/pages/ReadingPage.tsx` 104-116행, 작업 트리 `ReadingPage.tsx:5,17,118`, `cardUtils.ts:9-16` |
| 결과: 카드별 정적 해석 즉시 표시, 종합 조언 스트리밍, 공유 버튼, 하단 배너 | `ResultPage.tsx:83-93,103-120,275` |
| 기록: localStorage 목록. 공유 보기: Supabase 조회, 없거나 만료면 안내 | `HistoryPage.tsx`, `SharedResultPage.tsx:58` |
| 홈 하단 이용약관, 개인정보처리방침 링크가 모두 `https://notion.so`, 저작권 `2024` | `HomePage.tsx:131-139` |
| 홈 목록 3번째 자리에 회색 "광고 영역" 자리표시(스펙 02, 04는 "홈 배너 없음") | `HomePage.tsx:21,90,146-155` |
| 사주 화면, 회원, 결제, 로그인 화면 없음 | `App.tsx` 전체, 앱 이름만 "타로&사주" |

### 1-2. 테마, 카드, 스프레드

| 사실 | 근거 |
|---|---|
| 테마 11개. 일상 2, 연애 3, 직장 2, 재물 1, 학업 1, 기타 2. 모두 `three-card`, 위치 과거/현재/미래 | `packages/shared/src/data/themes.ts:3-103` |
| 사용자 질문 입력 없음. 프롬프트의 질문은 `theme.description` | `build-prompt.ts`의 `const question = theme.description`(스펙 08:18도 같은 인용) |
| 카테고리 메타 6개(일상, 연애, 직장, 재물, 학업, 기타) | `apps/web/src/data/categories.ts:14-21` |
| 카드 22장(메이저 아르카나). 필드: 정/역방향 의미, 설명, 점성, 상징, 카테고리별 `contextHints` 6종. 이미지 `card_00~21.png`와 뒷면 1장 | `packages/shared/data/tarot-cards.json`(22건 확인), `apps/web/src/assets/cards/` |
| 에지 함수용 카드 JSON은 shared와 동일(diff 없음) | `supabase/functions/_shared/tarot-cards.json` |
| 스프레드 1종: 쓰리카드 | `packages/shared/src/data/spreads.ts:3-13` |

### 1-3. 해석 생성

| 사실 | 근거 |
|---|---|
| 카드별 문장은 정적 조립: 키워드 앞 2개 + 카테고리 힌트 첫 구절. 요약과 한 줄은 두 번째 카드 첫 키워드를 끼운 정형 문장. HEAD는 역방향에도 정방향 힌트를 붙이고, 작업 트리(커밋 전)는 역방향에서 힌트를 뺀다 | `apps/web/src/lib/staticReading.ts:17-39,47-71`(HEAD), 작업 트리 diff |
| 종합 조언만 `mode: "summary"`로 요청. 첫 조각이 15초 안에 없거나 오류, 빈 응답이면 정적 문구로 대체하고 늦은 응답은 버림 | `useSummaryStream.ts:29,74-100`, 커밋 b9a7c53 |
| 서버: Edge Function `interpret`가 Ollama `/api/generate`를 스트리밍 중계. 모델 `LLM_MODEL` 기본 `gemma4:12b`, `OLLAMA_URL` 기본 `localhost:11434` | `supabase/functions/interpret/index.ts:10-12,52-59` (커밋 전 변경) |
| 요약 형식: `### 종합 조언`(250~350자), `### 한줄 요약`(20자 이내) | `supabase/functions/_shared/mod.ts` `SUMMARY_FORMAT`(커밋 전 변경), 커밋 42ca924 |
| 가드: 필수 섹션, 금지어 4개(`죽음을 맞이`, `파멸`, `절망적`, `최악의`), 50자 미만 거부. 실패해도 `done` 뒤에 `error` 이벤트만 보내고 클라이언트는 그 결과로 막지 않음 | `guard.ts:6-14`, `interpret/index.ts:81-100` |
| 클라이언트 SSE 타임아웃: 최초 90초, 중단 시 60초로 1회 재시도 | `apps/web/src/utils/sseClient.ts:9-10,18-22` |
| 요약 모드 실측(문서 기록, 이 장비): 첫 조각 3.9초, 전체 16.4초. 재측정하지 않음 | `docs/PROGRESS.md:171` |
| 클라이언트는 `VITE_SUPABASE_URL/functions/v1/interpret`로 호출. 로컬은 `scripts/local-proxy.mjs`(포트 54321) | `useSummaryStream.ts:102`, `local-proxy.mjs:142-144` |

### 1-4. 광고

| 사실 | 근거 |
|---|---|
| 실제 광고 SDK 없음. 배너와 전면 모두 "광고" 글자만 있는 자리표시 | `components/ads/BannerSlot.tsx:1-14`, `InterstitialSlot.tsx:1-26` |
| 전면 광고 판정: 세션 해석 순번 n이 2, 5, 8…(`n>=2 && (n-2)%3===0`). 순번은 `sessionStorage` 키 `jh_reading_n` | `apps/web/src/lib/adPolicy.ts:12-27` |
| 전면 광고는 결과 화면 위에 덮고 해석 수신을 막지 않음. 닫기 즉시 표시. 새로고침, 뒤로 가기에서 다시 뜨지 않음 | `InterstitialSlot.tsx:6-23`, `ResultPage.tsx:138-143`, 커밋 94916c5 |
| 배너는 결과 화면 하단 매회 | `ResultPage.tsx:275` |
| `.env.example`에 AdSense 변수 자리만 있고 코드에서 쓰지 않음 | `.env.example`(`VITE_ADSENSE_CLIENT_ID`), `apps/web/src` 검색 결과 없음 |

### 1-5. 계측

| 사실 | 근거 |
|---|---|
| `track()`은 GTM `dataLayer`에 push. 공통 속성: 방문자 id(localStorage `jh_vid`), 세션 id(sessionStorage `jh_sid`), 앱 버전 | `apps/web/src/lib/analytics.ts:13-34` |
| 구현된 이벤트 4개: `view_result_click`, `ad_interstitial`(ReadingPage), `result_view`(ResultPage), `summary_ready`(훅) | `ReadingPage.tsx:45-46`, `ResultPage.tsx:163`, `useSummaryStream.ts:68` |
| 스펙 08 6장의 8개 중 미구현: `home_view`, `reading_start`, `share_click`, `shared_view` | `track(` 호출부 전수 검색, `08-business-model.md:68-77` |
| GTM 스니펫은 `index.html`에 컨테이너 ID 하드코딩. `.env.example`의 `VITE_GTM_ID`는 코드에서 안 씀. GA4 태그가 GTM 안에 실제로 있는지는 코드로 확인 불가 | `apps/web/index.html:8-12,24-27` |
| Sentry 코드 없음(문서에만 있음) | `apps`, `packages`, `supabase`, `scripts` 검색 결과 없음 |

### 1-6. 저장과 공유

| 사실 | 근거 |
|---|---|
| 기록: zustand persist, 키 `jeomhana-history`, 최대 20건, 최신순 | `stores/useHistoryStore.ts:6,19-28` |
| 암호화: crypto-js AES + lz-string, 비밀값이 소스에 고정 문자열. 보안이 아니라 난독화 수준 | `utils/storageUtil.ts:4-14` |
| 손상 데이터는 지우고 없는 것으로 처리 | `utils/storageAdapter.ts:9-17`, 커밋 ea413d2 |
| 공유: 결과를 Supabase `shared_readings`에 insert, 링크 `/shared/<id>`, Web Share API 또는 클립보드 | `ResultPage.tsx:103-122`, `lib/shareService.ts:16-37` |
| 테이블: 만료 30일 기본값, RLS는 누구나 select, 누구나 insert | `supabase/migrations/20260510000000_create_shared_readings.sql` |
| 미완료 세션 저장 기능은 코드에 없음 | `apps/web/src` 검색 결과 없음 |

### 1-7. 배포와 운영 상태

| 사실 | 근거 |
|---|---|
| 모노레포: `apps/web`, `packages/shared`, `packages/msw-handler`, `supabase`, `scripts`. 에지 함수 2개(`interpret`, `og-image`) | `git ls-files`, `README.md:86-95` |
| Vercel, GitHub Actions 설정 파일 없음. `.vercel`은 gitignore | `.gitignore`, 추적 파일 검색 |
| `apps/web/dist/`는 gitignore. 로컬 빌드 산출물만 있음 | `.gitignore` |
| LLM 서빙은 로컬 PC의 Ollama, 외부 노출은 Cloudflare Quick Tunnel(실행마다 URL 변경). 도메인 없음 | `docs/specs/06-infra-spec.md:45-56`, `docs/PROGRESS.md:160` |
| 출시 서빙 결정은 "외부 저가 API 기본"이지만 어댑터(`LLM_BASE_URL`)는 아직 없음 | `08-business-model.md` 9장(커밋 전), `interpret/index.ts`에 Ollama 형식만 있음 |
| 요청 한도, 비용 상한 없음. CORS `*` | `interpret/index.ts:14-18`, 스펙 08 9장 "출시 전 남은 일 3" |
| 리모트 Supabase 배포, 마이그레이션 push 완료는 문서 주장이며 코드로 검증 불가. 라이브 호출은 하지 않았다 | `docs/PROGRESS.md:154-155` |
| 테스트: `it(`/`test(` 호출 정적 집계 118건(작업 트리, 작성 초기 집계는 112건). 문서는 114건 통과로 적음. 실행하지 않음 | 정적 집계 vs `docs/PROGRESS.md:175` |

### 1-8. 최근 변경 흐름

2026-12-13 해석 생성 방식 D-v1 결정(`16bcfda`), 12-14 계측과 광고 빈도(`a9ca7b4`), 정적 해석과 광고 자리(`f9620da`), 광고 화면 연결(`44cb671`), 요약 프롬프트 모드(`42ca924`), 스트림 훅(`b9a7c53`), 결과 화면 전환(`34f0227`), 기록 빈 상태 수정(`54a5d07`). 서빙 설정 정리(`LLM_MODEL`)는 아직 커밋되지 않았다.

## 2. 문서 감사 (고치지 않음)

심각도: 상=사실 오류로 의사결정 오도, 중=낡음, 하=사소.

### 2-1. 코드와 어긋나거나 낡은 주장

| # | 문서:줄 | 주장 | 코드 사실 | 심각도 |
|---|---|---|---|---|
| 1 | `CLAUDE.md:83` | "스펙 문서만 존재하며 애플리케이션 코드는 아직 없음" | 앱, 에지 함수, 테스트 존재 | 상 |
| 2 | `CLAUDE.md:127-128` | 브랜치 `main` + `feature/*` | 기본 브랜치 `master`(이 레포 브랜치 목록) | 중 |
| 3 | `CLAUDE.md:83` 외 `docs/specs/README.md:7-8` | 사주는 Phase 2 수익화 핵심 | 사주 기능 없음. 08 스펙의 수익 모델은 광고. 방향 문서 충돌 | 상 |
| 4 | `06-infra-spec.md:31,63-66,70` | 모델 `gemma4:e4b`, `gemma2:2b`, 8GB+에서 30~90초, "현재 사용 모델 e4b", FE 타임아웃 90초 | 기본 `gemma4:12b`. 08:18이 실측 149초(이 장비)로 적음. 90초는 `sseClient.ts:9`에 남아 있으나 종합 조언은 15초 대체가 먼저 적용 | 상 |
| 5 | `06-infra-spec.md:75`, `04-backend-spec.md:42`, `05-ai-spec.md:41`, `backlog.md:37` | "Edge Function 스트리밍 타임아웃 150초", AI 생성 5~30초 | 150초는 이 레포 코드가 정한 값이 아니다(`interpret/index.ts`, `config.toml`에 없음). 08 산출물이 Supabase 플랫폼 응답 대기 한도로 적었으나 공식 문서 확인은 못 했다. 5~30초는 근거 없음. 실측은 요약 16.4초, 전체 22.5초(`PROGRESS.md:171`) | 상 |
| 6 | `05-ai-spec.md:34` | 호출 모델 `gemma4:e4b` | `LLM_MODEL` 기본 `gemma4:12b` | 중 |
| 7 | `05-ai-spec.md:383` | MVP 모델 `gemma2:2b` | 위와 같음. 같은 문서 안에서도 34행과 383행이 서로 다름 | 중 |
| 8 | `05-ai-spec.md:356-359` | "정적 폴백 없음. 정적 해석은 오히려 역효과", 미완료 세션 최대 3건 저장 | 정적 대체가 핵심 설계(`useSummaryStream.ts`). 미완료 세션 코드 없음 | 상 |
| 9 | `02-product-spec.md:126-127` | Ollama 타임아웃 30초, 재시도 15초 | 최초 90초, 재시도 60초(`sseClient.ts:9-10`), 종합 조언은 15초 | 중 |
| 10 | `02-product-spec.md:164-167` | 결과 전 전체 로딩 화면, 광고 로드 타임아웃 5초, 광고 시청 후 결과 | 전체 화면 로딩 제거, 광고는 결과 위에 덮음, 광고 SDK 없음(`PROGRESS.md:173`) | 중 |
| 11 | `02-product-spec.md:93-95`, `04-backend-spec.md:52` | 전면 광고 매회 1회 | 세션 2, 5, 8번째(`adPolicy.ts:12`). 08:5가 현행 | 상 |
| 12 | `02-product-spec.md:197` | 타로 카드 78장 데이터 구조 | 22장(`tarot-cards.json`). 같은 문서 85행, 304행은 22장 | 중 |
| 13 | `03-frontend-spec.md:72` | 카테고리 필터 `/?category=love` | `useState`만 사용(`HomePage.tsx:15`) | 하 |
| 14 | `02-product-spec.md:23,60` | 카테고리 탭 전체/연애/직장/재물/학업/기타 | `일상` 카테고리 존재(`categories.ts:15`) | 하 |
| 15 | `04-backend-spec.md:30` | 요청 `{ themeId, cards }` | `mode`도 받음(`interpret/index.ts:33`) | 하 |
| 16 | `06-infra-spec.md:187-236`(Sentry 절), `PROGRESS.md:81` | Sentry 도입 설계 | 코드 없음. PROGRESS는 TODO로 맞게 적음. 06은 설계 서술이라 현행처럼 읽힘 | 중 |
| 17 | `06-infra-spec.md:115-150`, `PROGRESS.md:80` | GA4 이벤트 트래킹 3-5 TODO, GTM에서 GA4 라우팅 | `dataLayer` push는 구현. GA4 태그 구성은 코드로 확인 불가. 이벤트 8개 중 4개 | 중 |
| 18 | `08-business-model.md:68-77` | 계측 이벤트 8개 표(위치 포함) | 4개만 코드에 있음. 표는 목표인지 현황인지 표시 없음 | 중 |
| 19 | `docs/PROGRESS.md:13-19` | Sprint 3 0/9, 합계 20/29 | 3-4 진행중, 계측과 광고 자리는 완료(완료 이력에는 있으나 표에 3-1, 3-5가 TODO로 남음). 표와 이력 불일치 | 중 |
| 20 | `docs/PROGRESS.md:186` | "prompt-builder 단일 소스, 복사본 금지" | 에지 함수 `_shared/mod.ts`는 손 복사본(`CLAUDE.md:145`, 스펙 08 9장도 인정) | 중 |
| 21 | `docs/PROGRESS.md:161,175` | 타임아웃 30초를 90초로, 114건 통과 | 정적 집계 112건. 통과 여부는 재실행 전 확인 불가 | 하 |
| 22 | `docs/legal/privacy-policy.md:26-30` | 서버로 전송되지 않음, 미완료 세션 3건 | 공유 시 결과가 Supabase에 30일 저장됨(`shareService.ts`, 마이그레이션). 미완료 세션 기능 없음. 법적 문서라 우선 정정 대상 | 상 |
| 23 | `docs/legal/privacy-policy.md:18-22,41` | Google AdSense 쿠키, GAID/IDFA 수집 | AdSense 미연동(자리표시), 앱 없음. 연동 시점과 맞춰야 함 | 중 |
| 24 | `README.md:50` | 프로덕션 Supabase 프로젝트 주소를 평문으로 기재 | 코드 동작과는 무관. 공개 레포라면 노출 정책 결정 필요(사용자 결정) | 하 |
| 25 | `06-infra-spec.md:17`, `CLAUDE.md:93` | 도메인 `jeomhana.vercel.app`, Vercel 배포 | 설정 파일, 배포 증거 없음. PROGRESS는 진행중 | 중 |
| 26 | `CLAUDE.md:4-66` | 일반 LLM 행동 지침 영문 본문이 프로젝트 지침과 섞임, 상단 문서 설명 문구 | 구조 문제 | 하 |
| 27 | `docs/specs/08-business-model.md:18`, `PROGRESS.md:171` | 본문은 "이 장비 실측 해석 1건 149초(`gemma4:12b`)". 같은 문서군의 PROGRESS는 같은 모델, 같은 장비, full 22.5초, summary 16.4초, Chrome 종합 조언 2.7초 | 149초는 2026-12-13 회의 1건(`2026-12-13_[대표-지시]-점하나...회의록`)이 근거이고 조건(생각 단계, 첫 로드)은 기록이 없다. 두 수치가 한 레포에 공존하고 02, 03, 06, 07 산출물이 149초를 그대로 인용한다 | 상 |
| 28 | `docs/specs/02-product-spec.md:97`, `04-backend-spec.md:52` | 홈 화면 배너 없음 | 홈 목록에 광고 자리표시(`HomePage.tsx:90,146-155`) | 중 |
| 29 | `scripts/ai-test/runner.ts:15`, `docs/PROGRESS.md:152` | "test:ai:quick 25/25 통과"를 품질 근거로 인용 | 하네스가 `gemma2:2b`, full 모드로 돌아 운영(`gemma4:12b`, summary)과 다르다. 11 산출물도 지적 | 중 |

커밋되지 않은 변경 중 모델 이름 정리(`README.md`, `CLAUDE.md`, 06의 구현 메모)는 위 4, 6번을 일부 해소하지만 06, 05의 본문 표는 그대로다.

### 2-2. 리뉴얼 때 정리할 문서 구조 제안

1. 현행/목표 분리: `docs/specs/` 안에 현행(구현됨)과 목표(계획)가 섞여 있다. 스펙마다 맨 위에 "상태: 현행 | 목표" 표시를 달고, 현행 사실은 한 페이지 `docs/status.md`(이 사실 시트 같은 형식, 파일:줄 근거)에만 둔다.
2. 같은 값은 한 곳에: 모델 이름, 타임아웃, 광고 빈도, 계측 이벤트는 각각 정본 문서 1곳(08 또는 신설 `docs/specs/09-serving.md`)을 정하고 나머지는 링크만 건다. 지금은 모델이 05, 06, 08, README, CLAUDE.md에 흩어져 있다.
3. 낡은 스펙은 지우지 않고 `docs/archive/`로 옮기고 맨 위에 "대체됨 → 새 문서" 한 줄. 05의 폴백 없음 방침, 02의 광고 게이트 절이 대상이다.
4. `docs/PROGRESS.md`는 표(Sprint 3)와 완료 이력이 따로 논다. 리뉴얼은 마일스톤 기준 표 하나로 합치고, 완료 이력은 `CHANGELOG.md`(신설)로 옮긴다. 이 레포에는 CHANGELOG가 없다.
5. `CLAUDE.md`는 프로젝트 사실 부분(개요, 아키텍처, 브랜치, 환경 변수)을 현행화하고, 일반 행동 지침 영문 블록은 분리한다.
6. 방향 문서 확정 필요: 사주(수익화 핵심)냐 광고 단독이냐를 대표가 정한 뒤 `specs/README.md`, `CLAUDE.md`, 03, 06 요약을 한 번에 맞춘다.
7. 법적 문서는 구현과 연동 상태에 맞춰 버전을 달고(시행일 "[서비스 출시일]" 자리표시 해소) 변경 시 코드 변경과 같은 PR에서 고친다.
8. 문서 자동 점검: 모델 이름, 타임아웃 상수, 이벤트 이름을 코드에서 뽑아 문서와 대조하는 스크립트를 리뉴얼 CI에 둔다(서기 부서 제안, 현재 CI 없음).

## 3. 부서 산출물 대조

확인 시각: 처음 확인했을 때 `00-brief.md`만 있었고, 이후 01~12가 생겼다. 13은 마지막 확인(22:58)까지 없음.

### 3-1. 브리프와 코드의 차이(이미 확인된 것)

| 브리프 주장 | 코드 확인 | 비고 |
|---|---|---|
| "수익은 광고뿐" | 광고는 자리표시이고 SDK 없음, 현재 실수익 0 | 수익 "구조"와 "현황"을 구분해야 함 |
| 방문당 순수익 1.67원, 월 10만 방문 약 17만 원 | 1.67원은 가정(저가 API A, RPM 기준값). 로컬 서빙 기준으로는 변동비 0이나 고정비 17,000원 | `08-business-model.md:24-48`, 전부 가정 |
| "15초 안에 첫 조각이 없으면 정적 문구" | 일치 | `useSummaryStream.ts:78` |
| 브리프 "master 0b7729e" | 커밋 전 변경 10개 파일이 작업 트리에 있음(서빙 설정, 문서) | 산출물 작성자는 HEAD와 작업 트리 차이를 알아야 함 |

### 3-2. 부서 간 충돌 목록

읽은 파일: 01, 02, 03, 04, 05(`.md`, `.csv`는 제목만), 06, 07, 08, 09, 10, 11, 12. 13은 없음(확인 시각 22:58). 오케스트레이터 회의록은 2026-12-13, 12-14 점하나 건 4개만 있고 리뉴얼 착수 이후 파일은 없었다. 각 항목: 충돌하는 주장, 어디, 서기 판정(코드로 가릴 수 있는 것만).

| # | 주제 | 주장 A | 주장 B | 서기 판정 |
|---|---|---|---|---|
| C1 | 로컬 LLM 응답 시간 | 해석 1건 149초(02:94, 03:220, 06:37, 07:143, 스펙 08:18) | 같은 모델, 같은 장비 full 22.5초, summary 16.4초, 종합 조언 2.7초(`PROGRESS.md:171,173`) | 149초는 12-13 회의의 1건. 12-14 실측과 어긋난다. 어느 조건인지 미기록. 재측정 필요 |
| C2 | 방문당 순수익 | 1.67원, 월 300만 원에 약 180만 방문(02, 08, 01, 브리프. 호출당 0.49원, 출력 $0.50) | 1.75원, 월 223.6만 원에 약 130만 방문(05. 호출당 0.434원, 출력 $0.40) | 입력 가정이 다르다(출력 단가, 목표 금액). 한 값으로 맞춰야 한다. 둘 다 코드가 아닌 가정 |
| C3 | LLM 호출당 원가 | 0.49원(A), 2.03원(B)(스펙 08:3장) | 0.434원(05), 3장 요약 0.6~1.8원(07:124 이하), 1건 "수 원"(06:18) | 토큰 수와 모델이 달라서 값이 갈린다. 표 하나로 통일 필요 |
| C4 | 전면 광고 | 삭제(03:16,23,106) | 유지, 오늘의 카드만 면제(04:248). 05 광고 수익 계산은 전면 0.5회를 포함 | 03이 맞으면 05 광고 수익 A안과 B~D의 광고 항이 바뀐다 |
| C5 | 전면 광고 형식 | 직접 만든 오버레이를 AdSense에 쓸 수 있는지 미확인(10:179) | 직접 오버레이는 정책 위반 가능, AdSense 자체 비네트만(12) | 현재 구현은 직접 만든 오버레이(`InterstitialSlot.tsx`). 12 판단이 현행 구현과 충돌 |
| C6 | 가입, 회원 | 가입 없이(03:14, 가입 없는 웹 단건) | 익명 로그인 + 카카오 회원, 기록 서버 이전 6~8일(06:46-58) | 03의 "가입 없음"과 06의 회원 설계가 맞지 않는다. 12는 14세 미만 동의, 방침 갱신을 회원 전제로 서술 |
| C7 | 호스팅 | Vercel Pro $20 가정, 고정비 월 7~8만 원(06:18) | Cloudflare Pages 무료, 1만 방문 월 7,700원(08) | 두 부서 모두 Vercel Hobby 불가는 일치. 고정비 값은 호스팅 선택에 종속 |
| C8 | LLM 공급자 | Gemini 2.5 Flash-Lite 기본(05, 06, 08) | Gemini 약관은 18세 미만 이용 가능성이 큰 앱을 금지, 타로는 해당(08:14). 12는 14세 미만, 19세 미만 취소권을 별도 요구 | 공급자 확정 전 법무 확인이 선행. 07의 모델명(Gemini 3.6 Flash 등)은 서기가 확인하지 못함 |
| C9 | 공수 | 합계 40~56일(06:18) | 백엔드 20~30인일(07), FE P0 7일 + P1 7일 + P2 3~6일(10). 12는 광고 전용 1~2주, 유료 3~6주 | 범위가 겹친다(SEO, 공유, LLM 어댑터). 단순 합산하면 중복. 12의 3~6주는 PG 심사 포함으로 06 일수와 단위가 다르다 |
| C10 | 카드 이미지 크기와 전송량 | 장당 1.2~1.6MB, 22장 합계 약 28MB, 방문당 약 6MB(가정)(08) | 장당 0.9~1.6MB, 첫 방문 약 9~10MB(폰트 포함)(10) | 실측: 이미지 23개 합계 27.4MB, 장당 0.94~1.62MB. 08의 하한이 틀렸고 JS 588KB는 일치. 방문당 전송량은 둘 다 추정 |
| C11 | 계측 이벤트 수와 이름 | 스펙 08 8개 + 04의 추가 9개(`question_submit` 등)(04:24) | 09의 v2 17개, GA4 권장 이름(`share`, `purchase`, `ad_impression`)(09:11) | 개수는 17로 같으나 이름 규칙이 다르다(`share_click` 대 `share`). 구현된 것은 4개뿐 |
| C12 | 카드 셔플 결함의 현재 상태 | 코드 결함으로 서술, 셔플 없음, aria-label에 카드 이름(02 요약 1, 2번, 04 요약 약점 2번, 10 요약 4번) | 10은 작업 트리에 수정이 진행 중이라고도 씀 | HEAD는 결함, 작업 트리는 수정됨(커밋 전). 산출물마다 "현재"의 기준이 다르다. 11의 역방향 힌트 지적(132/132)도 작업 트리에서 수정 중 |
| C13 | 신년운세 가격 앵커 | 9,900원(03:15, 05:79) | 헬로우봇 신년운세 21,000원, 총운+신년 58,500원(01:27) | 03은 척척사주 9,900원을 앵커로 들었고 01의 헬로우봇 가격과는 다른 서비스라 직접 충돌은 아님. 단 "3천~1만 원이 빈 구간"(01)과 9,900원은 구간 끝 값 |
| C14 | 테스트 건수 | 114건(10:145, PROGRESS) | 작업 트리 정적 집계 118건, HEAD 112건 | 실행하지 않아 통과 건수는 미확인 |
| C15 | AI 품질 근거 | PROGRESS의 AI 테스트 25/25 통과 | 11: 하네스가 `gemma2:2b`, full 모드(`runner.ts:15`)라 운영 모델을 검증하지 못함 | 11이 맞다(코드 확인) |
| C16 | 유료 가격 기준 단위 | 1,300원/30초 사람 상담, 990원, 1.6만 원 주력(01) | 03의 9,900원, 05의 B안 9,900원 | 충돌 아님. 01이 말한 "3천~1만 원" 빈 구간과 9,900원이 겹침 |
| C17 | 사주 계산 위치 | 클라이언트 미리보기, 유료 시 서버 재계산(06:66) | 브라우저에서 계산하고 서버와 LLM에는 간지만 전송(12 요약 2) | 서버가 생년월일을 받는지가 갈린다. 개인정보 범위가 달라지므로 한 가지로 정해야 함 |
| C18 | 출시 차단 항목 | 호스팅 이전, 외부 LLM 어댑터, 요청 한도와 비용 상한, 자체 도메인, Sentry(08) | 운영 안전 조치 2~3일, LLM 어댑터 2~3일 먼저(06). 12는 `notion.so` 링크, AI 표시, 방침 정정이 먼저 | 목록이 서로 다르다. 합치면 법무 항목(12)이 08 목록에 없음 |
| C19 | 현재 광고 수익 전제 | 브리프 "수익은 광고뿐", 02, 05 광고 수익을 방문당 1.2~4.8원으로 계산 | 코드상 광고 SDK 없음, 수익 0(09:9) | 모델은 가정치. 현황과 목표를 구분해 쓸 것 |
| C20 | 홈 광고 자리 | 04는 홈 3번째 자리 표시 존재를 기록 | 스펙 02, 04(백엔드)는 홈 배너 없음. 03, 08 광고 정책도 결과 화면만 서술 | 코드는 홈 자리표시가 있다(`HomePage.tsx:90`). 정책 문서에 반영 안 됨 |

### 3-3. 서기 제안, 리뉴얼 문서 정리 순서

1. C1을 재측정으로 닫는다(모델, 모드, 첫 로드 여부 기록). 아래 모든 비용, 일정 산출물이 이 값을 인용한다.
2. C2, C3은 단가표 한 장(공급자, 입력, 출력, 환율, 토큰 수)을 정본으로 두고 05, 07, 08, 스펙 08이 링크만 건다.
3. C4, C5, C6, C17은 대표 결정이 필요한 제품 방향 충돌이다. 결정 전에는 어느 부서 산출물도 "현행"으로 서술하지 않는다.
4. 결정이 나면 2장 제안대로 `docs/status.md`와 `CHANGELOG.md`를 만들고 낡은 스펙은 `docs/archive/`로 보낸다.
