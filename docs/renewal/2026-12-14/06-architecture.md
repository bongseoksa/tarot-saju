# 06. 리뉴얼 v2 아키텍처 검토 (아키텍처 부서, 풀스택 아키텍트)

- 기준: 2026-12-14, `master` `0b7729e`. 외부 사실은 2026-12-14에 확인한 URL을 붙였다
- 범위: 브리프(`00-brief.md`)의 리뉴얼 방향 6가지가 기술적으로 요구하는 것, 유지와 재작성, 1인 개발 공수, 운영비, 리스크, v2 목표 구조와 이행 순서
- 코드는 고치지 않았다. 숫자 중 확인하지 못한 것은 "가정"으로 적었다

## 요약

현재 점하나는 정적 SPA(`apps/web`, React 19 + Vite + `react-router` 7) + Supabase Edge Function 2개(`interpret`, `og-image`) + 테이블 1개(`shared_readings`)다. 서버 상태가 거의 없어서 회원, 결제, 사주를 붙이는 데 버릴 것이 적다. 대신 실제 운영 전에 막아야 할 구멍이 셋 있다. (1) `interpret`에 요청 한도가 없고 CORS `*`라 외부 API로 바꾸는 순간 누구나 비용을 태울 수 있다. (2) `shared_readings`는 누구나 임의 해석문을 insert할 수 있어 점하나 도메인으로 가짜 결과를 퍼뜨릴 수 있다. (3) 공유 링크가 SPA 경로(`/shared/:id`)라 카카오톡 미리보기에 결과가 안 뜨고, `og-image` 함수는 어디서도 쓰지 않는다. 그리고 Vercel Hobby는 상업적 이용을 금지하므로 광고를 붙이는 순간 플랜을 바꿔야 한다.

판단:
- 유지: Supabase(Postgres, Auth, Edge Functions), React + Vite, `packages/shared`의 정적 데이터와 프롬프트, D-v1의 "결정적 층 → 정적 문장 → LLM 서술 → 대체" 구조. 이 구조는 사주에 그대로 맞는다
- 재작성: `interpret`을 범용 `reading` 함수로(서버가 결과를 저장하고 공유 원본이 됨), 공유와 기록을 서버 테이블로, 라우팅을 React Router 프레임워크 모드(사전 렌더 + SPA 대체)로, LLM 호출을 OpenAI 호환 어댑터로
- 사주 계산은 직접 만들지 않는다. MIT 라이선스 라이브러리(`manseryeok` 또는 `ssaju`)를 어댑터 뒤에 두고, 한국천문연구원 자료로 만든 골든 테스트로 검증한다
- LLM은 외부 저가 API(예: Gemini 2.5 Flash-Lite 입력 $0.10, 출력 $0.40/100만 토큰)가 운영 기본이다. 로컬 Ollama는 오프라인 콘텐츠 생성과 품질 테스트로 역할을 바꾼다
- 결제는 웹 먼저, 단건(열람권)부터. 구독과 앱 인앱결제는 단건 수요가 확인된 뒤

공수(가정: 1인, AI 보조 코딩, 하루 실작업 6시간, TDD 포함, PG 심사 대기 제외): 운영 안전 조치 2~3일, LLM 어댑터 2~3일, SEO와 공유 6~8일, 회원과 서버 기록 6~8일, 사주 엔진 8~12일(해석 콘텐츠 제외), 단건 결제 7~9일, 자유 질문 4~6일, 구독 5~7일. 합계 약 40~56일. 고정 운영비는 월 약 7만~8만 원(Supabase Pro $25 + 호스팅 $20 가정) + PG 가입비. 변동비는 LLM이 지배하지만 유료 사주 1건당 수 원 수준이라 가격 대비 작다.

---

## 1. 현재 구조와 사실

| 구성 | 사실 | 출처 |
|------|------|------|
| 프론트 | React 19 + Vite 6 SPA, `react-router` ^7.5.3(라이브러리 모드), Zustand, Tailwind 4 | `apps/web/package.json` |
| 라우트 | `/`, `/reading/:themeId`, `/result/:resultId`, `/history`, `/shared/:shareId` | `apps/web/src/App.tsx:11-19` |
| HTML 메타 | 제목 하나(`점하나 — AI 타로`), description, OG 태그 없음 | `apps/web/index.html:6` |
| 해석 API | `interpret`: 요청 검사는 `themeId`, `cards` 존재 여부뿐, Ollama `/api/generate`에 시스템, 사용자 구분 없는 한 덩어리 프롬프트, CORS `*`, 요청 한도 없음 | `supabase/functions/interpret/index.ts:14-18,33-60` |
| 응답 검사 | 스트림이 끝난 뒤 `validateResponse` 실행, 실패해도 `error` 이벤트만 덧붙임(본문은 이미 화면에 나감) | `supabase/functions/interpret/index.ts:80-100`, `packages/shared/src/prompts/guard.ts` |
| 질문 | 사용자 입력 없음. 테마 설명이 질문 | `packages/shared/src/prompts/build-prompt.ts:49` |
| 공유 저장 | 클라이언트가 `shared_readings`에 직접 insert. RLS `anyone can insert WITH CHECK (true)`, 길이 제한 없음, 30일 만료 컬럼은 있지만 삭제 작업은 마이그레이션에 없음 | `supabase/migrations/20260510000000_create_shared_readings.sql`, `apps/web/src/lib/shareService.ts:16-37` |
| 공유 링크 | `${window.location.origin}/shared/${shareId}`(SPA 경로) | `apps/web/src/pages/ResultPage.tsx:116` |
| OG 함수 | `og-image`는 제목, 요약 메타 + JS 리다이렉트 HTML. `og:image` 없음. 앱 코드에서 호출하는 곳 없음 | `supabase/functions/og-image/index.ts:39-56`, `grep og-image apps/web/src` 결과 0건 |
| 기록 | localStorage, AES 키가 코드에 고정(`jeomhana-v1`). 보안이 아니라 난독화 | `apps/web/src/utils/storageUtil.ts:4` |
| 공유 코드 사본 | Edge Function용 `_shared/mod.ts`(262줄)는 `packages/shared`를 손으로 옮긴 사본, 어긋남은 테스트로 잡음. `scripts/local-proxy.mjs`도 테마를 다시 적음 | `CLAUDE.md` 환경 변수 절, `apps/web/src/lib/edgeSync.test.ts`, `scripts/local-proxy.mjs:20-32` |
| LLM | 로컬 Ollama + Cloudflare Tunnel(Quick Tunnel, 실행마다 URL 바뀜). 실측 해석 1건 149초(`gemma4:12b`) | `docs/specs/06-infra-spec.md:40-57`, `docs/specs/08-business-model.md:18` |
| 서빙 결정 | 출시는 외부 저가 API + 정적 대체. 남은 일: OpenAI 호환 어댑터, IP당 요청 한도, 월 비용 상한 | `docs/specs/08-business-model.md:111-129` |
| 관측 | Sentry는 스펙에만 있고 코드에 없음. CI 워크플로 없음 | `docs/specs/06-infra-spec.md:166`, `grep -rn sentry apps/web/src` 0건, `.github/workflows` 없음 |
| 호스팅 | Vercel(`jeomhana.vercel.app`), "MVP 운영 비용 0원" | `docs/specs/06-infra-spec.md:7-23` |

오케스트레이터 교차 검토: `AI-orchestrator/output/meetings/`의 2026-12-14 점하나 파일은 D-v1 2단계, 출시 서빙과 캐시 결정 2건뿐이고 리뉴얼 아키텍처 산출물은 아직 없다. 이 문서의 6장은 두 회의의 결정(외부 API 기본, 캐시 보류)과 충돌하지 않는다.

## 2. 방향별 검토

### 2-1. 회원 (Supabase Auth, 카카오 로그인)

필요한 것:
- Supabase Auth의 카카오는 내장 공급자다. 카카오 개발자 앱의 REST API 키와 Client Secret, 콜백 URL 등록, 동의 항목 `profile_nickname`, `profile_image`. `account_email`은 "비즈 앱" 전환이 필요하다. 이메일 없이 쓰려면 Supabase에서 "Allow users without an email"을 켠다 ([Supabase 카카오 문서](https://supabase.com/docs/guides/auth/social-login/auth-kakao), 2026-12-14)
- 익명 로그인(anonymous sign-in)으로 첫 방문부터 `user_id`를 주고, 결제나 기록 보관 시점에 카카오를 연결해 영구 계정으로 바꾼다. 익명 가입은 IP당 시간 30회 한도가 기본이고 CAPTCHA 또는 Turnstile을 권장한다 ([Supabase 익명 로그인](https://supabase.com/docs/guides/auth/auth-anonymous), 2026-12-14). 이렇게 하면 비회원 흐름(브리프의 강점)을 깨지 않고, 요청 한도와 무료 횟수를 사람 단위로 걸 수 있다
- 테이블: `profiles`, RLS는 `auth.uid() = user_id`
- 첫 로그인 때 localStorage 기록을 서버로 옮기는 1회 이관
- 회원 탈퇴(데이터 삭제) 화면과 개인정보처리방침 갱신(`docs/legal/privacy-policy.md`)
- iOS 앱을 낼 때 제3자 로그인을 쓰면 Sign in with Apple 등 동등한 로그인 옵션이 요구된다 ([App Store 심사 지침 4.8](https://developer.apple.com/app-store/review/guidelines/#login-services)). 웹 v2에는 해당 없음

| 유지 | 재작성 | 공수 | 운영비 | 리스크 |
|------|------|------|------|------|
| Supabase 프로젝트, `supabase-js` 클라이언트(`apps/web/src/lib/supabase.ts`) | 기록 저장 계층(`useHistoryStore`, `storageAdapter`)을 서버 우선 + 로컬 캐시로 | 6~8일(Auth 2, 익명→카카오 연결과 이관 2, 탈퇴와 RLS 테스트 2, 여유 1~2) | Free 50,000 MAU, Pro $25/월에 100,000 MAU 포함 ([Supabase 가격](https://supabase.com/pricing)) | 카카오 비즈 앱 심사(이메일이 필요할 때만), 익명 계정 남용으로 DB 증가 |

### 2-2. 결제 (단건, 구독, 국내 PG)

필요한 것:
- 사업자등록, 통신판매업 신고, 전자상거래법상 청약 철회와 환불 고지(법무 부서 확인 필요, 이 문서는 기술 범위만)
- PG: 토스페이먼츠 직접 계약 또는 PortOne(여러 PG를 한 API로). 토스페이먼츠 공시 요금은 카드 3.4%, 가입비 220,000원, 연관리비 110,000원(VAT 별도), 영중소 등급은 반기별 자동 적용 ([토스페이먼츠 요금](https://www.tosspayments.com/about/service/fee), 2026-12-14). 자동결제(빌링)는 상점관리자에서 별도 전자계약으로 신청하고 일반 결제보다 실패율이 높을 수 있다 ([토스페이먼츠 빌링 안내](https://www.tosspayments.com/blog/articles/34411)). PortOne V2는 빌링키 발급과 예약 결제 API를 제공한다 ([PortOne 빌링키 API](https://developers.portone.io/api/rest-v2/payment.billingKey)). PortOne 자체 수수료는 확인하지 못했다(가정: 별도 확인)
- 서버 구조(공통):
  - 결제 승인은 반드시 서버(Edge Function)에서. 클라이언트 금액을 믿지 않고 서버의 상품표로 금액을 대조
  - 웹훅 수신 함수(서명 검증, 같은 이벤트 중복 처리 방지)
  - 원장 테이블: `orders`, `payments`, `entitlements`(열람권 잔액 또는 구독 만료일). 권한 판정은 `entitlements` 하나만 본다
  - 환불, 취소 처리와 관리자용 최소 조회(Supabase Studio로 대신 가능)
- 단건(예: 사주 리포트 1건, 타로 심화 1건)은 위 구조만으로 된다. 구독은 빌링키 저장, 매월 청구 작업(PG 예약 결제 또는 `pg_cron`), 실패 재시도와 해지, 만료 처리가 추가된다
- 앱(Capacitor)에서 디지털 상품을 팔면 스토어 결제 정책이 걸린다. 한국은 제3자 결제를 허용하지만 애플은 26% 수수료를 받는다는 보도가 있고(2022년 기준) ([CNBC](https://www.cnbc.com/2022/06/30/apple-opens-up-third-party-app-payments-in-korea-will-take-26percent-cut-.html), [Apple 한국 외부 결제 안내](https://developer.apple.com/tw/support/storekit-external-entitlement-kr/)), 2026-10 방통위 제재 보도도 있다 ([MacRumors](https://macrumors.com/2026/10/28/south-korea-rules-against-apple/)). 조건이 유동적이라 v2는 웹 결제만 한다

| 유지 | 재작성 | 공수 | 운영비 | 리스크 |
|------|------|------|------|------|
| 없음(신규) | 신규: 결제 함수 3개(준비, 승인, 웹훅), 원장 테이블, 결제 화면 | 단건 7~9일, 구독 추가 5~7일. PG 심사와 계약 대기 1~3주(가정, 별도) | 카드 3.4% + VAT, 가입비 22만 원, 연 11만 원(토스 직접 기준) | 웹훅 누락과 중복으로 권한 불일치, 환불 분쟁, 구독 실패율, 앱 출시 시 정책 재설계 |

판단: 구독은 단건 구매 데이터(재구매율)를 본 뒤 정한다. 같은 원장 구조 위에 올라가므로 단건을 먼저 만들어도 버리는 코드가 없다.

### 2-3. 사주 (만세력 계산: 직접 구현 vs 라이브러리)

필요한 것:
- 입력: 생년월일, 양력/음력, 윤달 여부, 태어난 시각(모름 허용), 성별(대운 방향), 선택적으로 출생지 경도(진태양시)
- 계산: 연주(입춘 절입 시각 기준), 월주(절기 경계), 일주, 시주, 오행 분포, 십신, 대운. 한국 음력은 윤달 위치가 중국과 다를 수 있어 중국 음력 라이브러리를 그대로 쓰면 틀릴 수 있다 (`@fullstackfamily/manseryeok` README의 설명)
- 해석: 계산 결과(결정적) → 정적 문장(일간, 오행 과다/부족 등) → LLM 서술. D-v1과 같은 구조다(`docs/specs/08-business-model.md:23`)

라이브러리 조사(npm 레지스트리, GitHub API, 2026-12-14 조회):

| 패키지 | 라이선스 | 월 다운로드 | 특징 | 링크 |
|------|------|------|------|------|
| `manseryeok` 2.0.0 | MIT | 91,168 | KASI 정본 음력(1391~2100), 정밀 절입표(1800~2300, KASI와 분 단위 일치 주장), 진태양시, 야자시 관법, 십신, 대운, 공망. 의존성 0, 약 40KB | [npm](https://www.npmjs.com/package/manseryeok), [GitHub](https://github.com/yhj1024/manseryeok) (별 49) |
| `ssaju` 0.2.0 | MIT | 8,144 | 원국, 십성, 12운성, 합충, 신살, 격국, 용신, 대운, 세운. LLM용 압축 출력 `toCompact()` 약 950토큰. gzip 15KB | [npm](https://www.npmjs.com/package/ssaju), [GitHub](https://github.com/golbin/ssaju) (별 142) |
| `@fullstackfamily/manseryeok` 1.3.0 | MIT | 13,837 | 공공데이터포털 KASI 음양력 자료로 1391~2050 음력표, 실제 절입 시각, 균시차, 1954~1961 표준시와 서머타임 | [npm](https://www.npmjs.com/package/@fullstackfamily/manseryeok), [GitHub](https://github.com/urstory/manseryeok-js) (별 51) |
| `korean-lunar-calendar` 0.4.0 | MIT | 210,926 | 음양력 변환만(사주 계산 없음) | [GitHub](https://github.com/usingsky/korean_lunar_calendar_js) |
| `lunar-javascript` 1.7.9 | MIT | 489,954 | 중국 음력, 팔자 지원. 가장 성숙(별 1,777)하지만 한국 윤달 차이 검증 필요 | [GitHub](https://github.com/6tail/lunar-javascript) |

검증 기준 자료: 한국천문연구원 음양력 정보제공 서비스(공공데이터포털) ([data.go.kr 15012679](https://www.data.go.kr/data/15012679/openapi.do)).

판단(ADR-v2-03): 직접 구현하지 않는다. 절기 절입 시각, 윤달, 과거 표준시 변경 같은 경계 조건이 정확도의 대부분이고, 1인이 15~25일(가정)을 들여 만들어도 검증 부담은 같다.
- 1안 `manseryeok`: 계산 범위가 "학파와 무관하게 결정되는 값"으로 좁고 정확도 근거가 명확하다. 신살, 격국, 용신은 우리가 콘텐츠로 정의하거나 뺀다
- 2안 `ssaju`: 해석용 정보가 풍부하고 LLM 입력 형식이 바로 나온다. 다만 격국, 용신은 학파 판단이 들어간 값이라 그대로 사용자에게 보이면 "틀렸다" 민원 리스크가 있다
- 결정 방식: `packages/shared/src/saju/engine.ts`에 `computeChart(input)` 어댑터 하나를 두고, 두 라이브러리와 KASI API로 만든 골든 세트(가정: 200건, 절입일 전후, 윤달, 자시, 1954~1961 출생 포함)를 돌려 불일치가 없는 쪽을 쓴다. 라이브러리를 바꿔도 어댑터 밖은 안 바뀐다
- 계산은 순수 JS라 클라이언트에서 즉시 표시(무료 미리보기)하고, 유료 리포트는 서버가 다시 계산한다(클라이언트 값을 믿지 않음)

| 유지 | 재작성 | 공수 | 운영비 | 리스크 |
|------|------|------|------|------|
| D-v1 구조, 프롬프트 빌더 방식, `scripts/ai-test` 하네스 | 신규: 엔진 어댑터, 골든 테스트, 입력 화면, 사주 결과 화면, 사주 프롬프트 | 8~12일(어댑터와 골든 3~4, 입력 UX 2~3, 결과 화면과 프롬프트 3~5). 정적 해석 문장(일간 10 × 오행 상태 등) 작성은 콘텐츠 부서 몫으로 별도 | 계산 0원. LLM은 6장 | 학파 차이로 인한 "틀렸다" 민원, 시각 모름 처리, 라이브러리 유지 중단(어댑터로 완화), 생년월일시는 개인정보라 저장 시 동의와 보관 기간 필요 |

### 2-4. 자유 질문 (사용자가 쓴 질문을 LLM에)

지금은 사용자 입력이 없어서 개인정보 필터를 두지 않기로 했다(`docs/specs/08-business-model.md:120`). 자유 질문을 열면 그 전제가 깨진다.

필요한 것:
- 입력 제한: 길이(가정 200자), 사람 단위 요청 한도(2-1의 익명 계정 + IP), 무료 횟수
- 입력 검사: 위기 신호(자해, 자살 등)는 LLM에 보내지 않고 상담 안내 화면으로. 의료, 법률, 투자 단정 요청은 프롬프트로 단정 금지 + 고지. 외부 분류기를 쓸 경우 OpenAI `omni-moderation`은 무료다 ([OpenAI 가격](https://developers.openai.com/api/docs/pricing), 2026-12-14). 단 질문 원문이 그 공급자에게도 간다
- 프롬프트 인젝션: 지금은 시스템 지시와 내용을 한 문자열로 이어 붙인다(`build-prompt.ts:51`, Ollama `/api/generate`). 자유 질문을 넣으려면 chat 형식으로 바꿔 시스템 지시는 system 역할, 질문은 구분자로 감싼 user 역할에만 둔다. 모델은 도구나 비밀 정보를 갖지 않으므로 인젝션의 최대 피해는 "엉뚱하거나 부적절한 문장"이고, 이것은 출력 검사로 막는다
- 출력 검사 위치: 지금은 스트림이 끝난 뒤 검사해서 이미 보인 문장을 못 막는다. 자유 질문 결과는 (a) 서버가 문장 단위로 버퍼링하며 금칙 검사 후 내보내거나 (b) 완료 후 검사 통과분만 저장, 공유하고 실패 시 정적 대체로 바꾼다. 1인 운영에는 (b)가 단순하다
- 개인정보: 질문에는 이름, 관계, 건강 같은 정보가 들어온다. 보관 기간(가정 90일), 처리방침, 학습 제외(유료 API 등급 사용, 6장), 공유 페이지에는 기본으로 질문을 숨김
- 비용: 질문 100~200토큰이 늘어나는 것은 무시할 수준이다. 진짜 비용 요인은 (1) 결과 캐시가 불가능해지는 것(지금도 캐시 안 함이라 차이 없음) (2) 남용으로 인한 호출 폭증이다. 그래서 요청 한도가 자유 질문의 선행 조건이다

| 유지 | 재작성 | 공수 | 운영비 | 리스크 |
|------|------|------|------|------|
| `validateResponse`의 모드별 검사 틀, 정적 대체 | 프롬프트를 chat 메시지 형식으로, 검사를 저장 전 단계로, 입력 검사 모듈 신규 | 4~6일(회원과 요청 한도가 먼저 있다는 전제) | 호출당 수 원 미만 증가 | 위기 상황 오대응(가장 큰 평판 리스크), 개인정보 보관 책임, 부적절 출력의 캡처 확산 |

### 2-5. 서버 기록, 공유 페이지, OG 이미지, SEO

현재 상태의 문제:
- 크롤러(카카오톡, 검색엔진)는 JS를 거의 실행하지 않거나 제한적으로 실행한다. 지금은 모든 경로가 같은 `index.html`(제목 하나, OG 없음)을 받는다. 공유 링크 미리보기에 결과가 안 뜬다(`ResultPage.tsx:116`)
- 공유 원본을 클라이언트가 쓰므로 위조가 가능하다(1장)

SEO에 필요한 것(두 종류를 나눈다):
1. 정적 공개 페이지(홈, 테마별 소개, 사주 소개, 카드 22장 의미 페이지 등): 빌드 시 사전 렌더(prerender)로 충분하다. 앱이 이미 `react-router` 7을 쓰므로 프레임워크 모드로 바꾸고 `ssr: false` + `prerender: [경로 목록]`을 주면, 나열한 경로는 HTML로 굽고 나머지는 SPA 대체 파일로 돈다 ([React Router 사전 렌더](https://reactrouter.com/how-to/pre-rendering), 2026-12-14). 경로별 `meta`(제목, 설명, OG), `sitemap.xml`, `robots.txt`
2. 동적 공유 페이지(`/s/:slug`): 요청 시점에 DB를 읽어 메타를 넣은 HTML이 필요하다. 사전 렌더로는 안 된다. 호스팅의 서버리스 함수 1개가 `/s/:slug` 요청에 대해 DB 조회 → `og:title`, `og:description`, `og:image`가 든 HTML을 돌려주고 본문은 SPA로 하이드레이트한다. OG 이미지는 Satori 계열(`@vercel/og` 등)로 카드 3장 + 한 줄 요약 1200×630을 만들고 Storage에 캐시한다
- Next.js 전면 이전은 하지 않는다(ADR-v2-05). 필요한 것은 "몇 개 정적 경로 + 공유 경로 1개"이고, 라우터를 그대로 쓰는 프레임워크 모드가 재작성 범위가 훨씬 작다

서버 기록:
- `readings` 테이블: `id`, `user_id`, `kind`(tarot, saju), `input`(jsonb), `result`(jsonb), `share_slug`(null이면 비공개), `created_at`. RLS: 본인만 읽기, 쓰기는 서버 함수만(service role). 공개 조회는 `share_slug`로만, 노출 컬럼 제한
- 결과는 `reading` 함수가 생성 직후 저장한다. 공유는 "이 기록에 slug 부여"일 뿐이라 위조가 불가능해진다. `shared_readings`의 `anyone can insert` 정책은 제거
- 만료 삭제는 `pg_cron`으로 실제 작업을 등록(지금은 스펙에만 있음, `docs/specs/04-backend-spec.md:105`)

호스팅:
- Vercel Hobby는 "personal or non-commercial use"로 제한되고, 상업적 이용은 Pro 이상이 필요하다 ([Vercel 약관](https://vercel.com/terms), [Vercel Hobby 문서](https://vercel.com/docs/plans/hobby)). 광고 수익이 있는 점하나는 지금도 해당된다고 보는 것이 안전하다. Pro는 개발자 1석 $20/월
- 대안: Cloudflare Workers 유료 $5/월(무료는 하루 10만 요청) ([Cloudflare Workers 한도](https://developers.cloudflare.com/workers/platform/limits/), [가격](https://developers.cloudflare.com/workers/platform/pricing/)). 무료 플랜의 상업적 이용 조건은 확인하지 못했다
- 판단(ADR-v2-06): 이전 비용이 가장 작은 Vercel Pro를 기본으로 한다. 월 고정비를 더 줄여야 하면 Cloudflare로 옮기는 것은 정적 빌드 + 함수 1개라 2~3일이면 된다(가정)

| 유지 | 재작성 | 공수 | 운영비 | 리스크 |
|------|------|------|------|------|
| 페이지 컴포넌트 대부분, `SharedResultPage` 화면 | 라우터를 프레임워크 모드로, 공유 함수와 OG 이미지 신규, `readings` 테이블, `shareService` | 프레임워크 모드와 사전 렌더 3~4일, 공유 HTML과 OG 이미지 3~4일, 서버 기록 3~4일(회원과 같이 하면 일부 겹침) | 호스팅 $20/월(Vercel Pro) 또는 $5(Cloudflare), OG 이미지 생성은 캐시하면 무시 수준 | 카카오 미리보기 캐시(한 번 긁힌 OG는 잘 안 바뀜), 사전 렌더 경로 누락 |

### 2-6. LLM 서빙 (외부 API vs 로컬)과 D-v1의 위치

사실:
- 로컬: 1건 149초(`docs/specs/08-business-model.md:18`), PC 1대, 동시 1~2명(`docs/specs/06-infra-spec.md:87-88`), Quick Tunnel URL이 바뀐다. 실제 운영 서빙으로 쓸 수 없다. 유료 상품이 생기면 가동률이 곧 환불 문제다
- 외부 가격(100만 토큰당, 2026-12-14): Gemini 2.5 Flash-Lite 입력 $0.10, 출력 $0.40. Gemini 3 Flash Preview $0.50, $3.00. 유료 등급 데이터는 제품 개선에 쓰지 않고 무료 등급은 쓴다 ([Google AI Studio 가격](https://aistudio.google.com/docs/pricing)). OpenAI `gpt-4o-mini` $0.15, $0.60 ([OpenAI 가격](https://developers.openai.com/api/docs/pricing))

호출당 비용(환율 1,400원 가정, 토큰 수는 가정):

| 용도 | 입력/출력 토큰(가정) | Flash-Lite | 3 Flash |
|------|------|------|------|
| 타로 종합 조언(D-v1) | 1,500 / 400 | 0.43원 | 2.73원 |
| 사주 무료 요약 | 2,500 / 400 | 0.57원 | 3.43원 |
| 사주 유료 리포트 | 2,500 / 2,500 | 1.75원 | 12.25원 |

사주 입력 2,500은 `ssaju` `toCompact()` 약 950토큰 + 시스템 지시 약 1,500토큰으로 잡았다. 유료 리포트를 더 좋은 모델로 써도 건당 수십 원 이하라 가격(가정 수천 원) 대비 작다. 비용보다 품질과 가동률이 선택 기준이다.

판단(ADR-v2-04):
- 운영 서빙은 외부 API. 무료 흐름은 저가 모델, 유료 리포트는 상위 모델. 모델 선택은 환경 변수(`LLM_BASE_URL`, `LLM_MODEL`, 용도별 2개)로, Edge Function에 OpenAI 호환 chat 스트리밍 어댑터 하나를 둔다(08 문서 9장의 남은 일 2번과 같다). Gemini의 OpenAI 호환 엔드포인트 사용 가능 여부는 구현 시 확인
- 로컬 Ollama의 새 역할: (1) 정적 문장 오프라인 생성(타로 792조각 `08-business-model.md:20`, 사주 정적 문장) (2) `scripts/ai-test` 회귀 테스트 (3) 공급자 장애 시 수동 대체는 하지 않는다(PC 의존을 운영에 남기지 않음)
- 비용 통제: `llm_usage` 테이블(사용자, 용도, 토큰, 원가), 사람 단위 일일 한도, 공급자 대시보드 월 상한, 일일 원가가 기준을 넘으면 LLM 층을 끄고 정적 대체만 쓰는 스위치(환경 변수 1개)
- D-v1은 그대로 v2의 기본 패턴이 된다: "결정적 층(카드 뽑기, 만세력) → 정적 문장 즉시 표시 → LLM 서술 스트리밍 → 검사 → 실패 시 정적 대체". 무료는 이 구조로 빠르고 싸게, 유료는 같은 구조에서 LLM 층을 길고 좋게. 캐시는 08 문서 9장대로 보류하되, 사주는 "같은 사람 + 같은 상품" 재요청이 많아 `readings` 재사용만으로 사실상 캐시가 된다

| 유지 | 재작성 | 공수 | 운영비 | 리스크 |
|------|------|------|------|------|
| `useSummaryStream`의 15초 대체, 모드별 검사, 프롬프트 자산 | Ollama 전용 호출을 어댑터로, 프롬프트를 chat 형식으로, 사용량 기록 | 2~3일 | 6장 표 참고 | 공급자 가격, 정책 변경(어댑터로 교체 비용 최소화), 한국어 문체 품질 차이(공급자별 `ai-test` 비교 필요) |

## 3. 운영 안전 조치 (리뉴얼과 무관하게 먼저)

외부 API로 바꾸거나 트래픽을 받기 전에 해야 한다. 2~3일.

1. `interpret`(이후 `reading`)에 요청 한도: IP당, 익명 사용자당. Supabase는 Upstash Redis를 쓰는 공식 예시가 있다 ([Supabase 요청 한도 예시](https://supabase.com/docs/guides/functions/examples/rate-limiting)). 외부 서비스를 늘리지 않으려면 Postgres 테이블 카운터로 시작한다. 함수 안에서 막는 것은 호출 자체는 일어난다는 한계가 있어, 공급자 월 상한을 함께 건다
2. 요청 검사 강화: `cards` 길이 3, `cardId` 0~21, `positionIndex` 0~2, 중복 카드 금지. 알 수 없는 `themeId`는 지금 500으로 떨어진다(`build-prompt.ts:22-24`가 throw) → 400으로
3. `shared_readings` insert를 서버 함수 경유로 바꾸고 RLS insert 정책 제거, 텍스트 길이 제한, `pg_cron` 만료 삭제
4. CORS를 서비스 도메인으로 제한
5. 호스팅 플랜 정리(2-5)
6. Sentry 연결(스펙만 있음)

## 4. v2 목표 아키텍처

```
[브라우저 / 이후 Capacitor 앱]
  React 19 + Vite + React Router 프레임워크 모드
  ├─ 사전 렌더 경로: /, /tarot/:theme, /saju, /cards/:id  (SEO, 메타, sitemap)
  ├─ SPA 경로: 리딩, 결과, 기록, 결제
  └─ 결정적 층은 클라이언트에서도 즉시 계산(카드 뽑기, 만세력 미리보기)

[호스팅: Vercel Pro (대안 Cloudflare)]
  └─ 함수 1개: GET /s/:slug → readings 조회 → OG 메타 HTML, /og/:slug.png (Satori, Storage 캐시)

[Supabase Pro]
  Auth: 익명 → 카카오 연결 (iOS 출시 시 Apple 추가)
  Postgres (RLS: 본인만, 쓰기는 서버 함수만)
    profiles, birth_profiles, readings, orders, payments, entitlements,
    subscriptions(구독 단계), llm_usage, rate_limits
  Edge Functions
    reading        : 입력 검사 → 한도 → (자유 질문 검사) → 결정적 층 재계산
                     → 정적 문장 → LLM 어댑터 스트리밍 → 검사 → readings 저장
    pay-prepare    : 서버 상품표로 주문 생성
    pay-confirm    : PG 승인 API 호출, 금액 대조, entitlements 부여
    pay-webhook    : 서명 검증, 멱등 처리
  pg_cron: 공유 만료 삭제, (구독) 정기 청구, 일일 원가 집계

[LLM: 외부 API, OpenAI 호환 어댑터]
  LLM_FREE_MODEL (저가) / LLM_PAID_MODEL (상위), 일일 원가 스위치
[로컬 Ollama: 운영 경로 밖]
  정적 문장 오프라인 생성, scripts/ai-test 회귀
[PG: 토스페이먼츠 직접 또는 PortOne]
```

`packages/shared` 정리: `_shared/mod.ts` 손 사본을 빌드 스크립트가 만드는 생성물로 바꾼다(`scripts/`에서 `packages/shared`를 번들해 `supabase/functions/_shared/`로 출력). `scripts/local-proxy.mjs`의 테마 사본도 같은 생성물을 쓴다. 손 사본 + 어긋남 테스트는 사주 엔진이 들어오면 유지 비용이 커진다.

ADR 목록(이 문서에서 제안, 대표 승인 대상):

| 번호 | 결정 | 버린 대안과 이유 |
|------|------|------|
| v2-01 | Supabase 유지(Auth, DB, Functions) | 별도 백엔드 서버: 1인 운영 대상이 늘어남 |
| v2-02 | 익명 로그인 우선, 카카오 연결로 영구 계정 | 가입 강제: 첫 사용 마찰, 브리프의 비회원 강점 상실 |
| v2-03 | 만세력은 MIT 라이브러리 + 어댑터 + 골든 테스트 | 직접 구현: 15~25일, 정확도 검증 부담 동일 |
| v2-04 | 운영 LLM은 외부 API, 로컬은 오프라인 생성 전용 | 로컬 운영: 149초, 단일 PC 가동률 |
| v2-05 | React Router 프레임워크 모드(사전 렌더 + SPA 대체) | Next.js 이전: 전면 재작성, 필요 대비 과함 |
| v2-06 | Vercel Pro(상업 이용 조건 충족) | Hobby 유지: 약관 위반 소지 |
| v2-07 | 결제는 웹 단건 먼저, 원장은 `entitlements` 하나로 판정 | 구독 먼저: 실패, 해지 처리가 수요 확인 전 부담. 앱 인앱결제: 수수료와 정책 유동 |
| v2-08 | 공유 원본은 서버가 저장한 `readings` | 클라이언트 insert: 위조 가능 |

## 5. 이행 순서

앞 단계가 뒤 단계의 전제가 되도록 묶었다. 각 단계는 끝나면 배포 가능한 상태다.

| 단계 | 내용 | 공수(일) | 전제 |
|------|------|------|------|
| 0 | 운영 안전 조치(3장), 호스팅 플랜, Sentry | 2~3 | 없음 |
| 1 | LLM 어댑터 + `llm_usage` + 원가 스위치, 프롬프트 chat 형식 | 2~3 | 0 (공급자 선택, 학습 제외 확인은 대표 결정) |
| 2 | React Router 프레임워크 모드, 사전 렌더, 공유 HTML과 OG 이미지 | 6~8 | 0 |
| 3 | 익명 로그인 + 카카오, `readings` 서버 기록, 로컬 이관, 탈퇴 | 6~8 | 0, 2 (공유가 `readings`로 넘어감) |
| 4 | 사주 엔진(어댑터, 골든 테스트), 입력 화면, 무료 사주 요약 | 8~12 | 1, 3 (생년월일 저장은 회원 필요) |
| 5 | 단건 결제(사주 리포트 등), 원장, 환불 | 7~9 + PG 심사 대기 | 3, 4. 사업자, 통신판매업 신고 |
| 6 | 자유 질문(입력 검사, 위기 안내, 저장 전 검사) | 4~6 | 1, 3 (사람 단위 한도) |
| 7 | 구독 | 5~7 | 5, 단건 지표 |
| 8 | Capacitor 앱, 스토어 결제 결정, Apple 로그인 | 별도 산정 | 7 |

합계(0~7): 약 40~56일. PG 계약은 단계 0과 동시에 신청해 대기 시간을 겹친다. 5와 6은 제품 우선순위에 따라 순서를 바꿀 수 있다(둘 다 3에만 의존).

## 6. 운영비

월 고정(가정: 월 10만 방문, 환율 1,400원):

| 항목 | 금액 | 근거 |
|------|------|------|
| Supabase Pro | $25(약 35,000원) | 무료는 1주 비활성 시 일시정지, Pro는 정지 없음 ([가격](https://supabase.com/pricing)). 유료 상품이 있으면 Pro가 맞다 |
| 호스팅 | $20(약 28,000원), 대안 $5 | 2-5 |
| 도메인 | 약 2,000원 | `08-business-model.md:29` |
| PG | 가입비 22만 원 1회, 연 11만 원 | 토스 공시 |
| Sentry, GA4 | 0원(무료 범위 가정) | 확인 필요 |

변동:

| 항목 | 계산 | 금액 |
|------|------|------|
| 타로 LLM | 10만 방문 × 1.5회 × 0.43원 | 약 65,000원 |
| 사주 무료 요약 | 가정 월 2만 건 × 0.57원 | 약 11,000원 |
| 사주 유료 리포트 | 가정 월 1,000건 × 12.25원(상위 모델) | 약 12,000원 |
| PG 수수료 | 결제액 × 3.4% + VAT | 결제액 비례 |
| Supabase 초과 | Pro 포함 100,000 MAU, 함수 200만 호출 | 10만 방문 규모는 포함 범위(가정) |

비용 요인 순서: PG 수수료(결제가 생기면 가장 큼) > 고정비 > LLM. LLM은 남용만 막으면 작다. 그래서 요청 한도와 원가 스위치가 비용 통제의 핵심이다.

## 7. 리스크 정리

| 리스크 | 영향 | 대응 |
|------|------|------|
| 요청 한도 없는 상태로 외부 API 연결 | 비용 폭주 | 단계 0을 단계 1보다 먼저 |
| 공유 위조 | 브랜드 피해 | v2-08, 단계 0에서 insert 정책 제거 |
| 사주 학파 차이 민원 | 신뢰 하락, 환불 | 결정적 값만 "계산 결과"로 표시, 해석은 관점으로 서술, 골든 테스트 |
| 위기 질문 오대응 | 평판, 법적 리스크 | 자유 질문은 입력 검사와 안내 화면 없이는 열지 않음 |
| 웹훅 누락, 중복 | 권한 불일치 | 멱등 키, 승인 시 서버 조회로 재확인, 일일 대사 작업 |
| 공급자 정책, 가격 변경 | 품질, 비용 | 어댑터 + 용도별 모델 변수, `ai-test`로 공급자 비교 |
| 1인 운영 장애 대응 | 가동률 | 정적 대체로 결과 화면은 항상 뜸(D-v1), Sentry 알림, 관리 화면은 Supabase Studio로 대신 |
| 개인정보(생년월일시, 질문) | 법적 책임 | 수집 동의, 보관 기간, 탈퇴 시 삭제, 공유 시 기본 비공개 항목 |

## 8. 사용자 결정 필요

1. LLM 공급자와 유료 등급(학습 제외) 선택
2. 호스팅: Vercel Pro($20) vs Cloudflare($5, 이전 2~3일)
3. PG: 토스페이먼츠 직접 vs PortOne(PortOne 수수료 확인 후)
4. 사주 라이브러리 1안(`manseryeok`) vs 2안(`ssaju`): 골든 테스트 결과로 결정할지
5. 자유 질문을 v2 범위에 넣을지(넣으면 단계 6, 위기 대응 정책 필요)
6. 사업자등록, 통신판매업 신고 시점(결제 단계 5의 전제)
