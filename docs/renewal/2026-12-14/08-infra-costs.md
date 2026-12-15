# 08. 인프라: 실제 운영 비용과 출시 준비 (인프라 부서, 2026-12-14)

> 기록용(2026-12-14 조사, master `0b7729e` 기준). 8ff6b92에서 지웠다가, 지금 코드 주석과 `docs/legal/`, `docs/specs/`가 근거로 가리켜 되살렸다. 본문의 '현재 코드' 지적은 당시 상태이며 이후 고친 것은 `docs/PROGRESS.md` 완료 이력에 있다. 폐기된 리뉴얼 방향은 `docs/renewal/2026-12-14-rejected-cases.md` 참고.

작성: 인프라 부서(리더 인프라 전문가, 배포, 보안, 비용 담당). 가격은 모두 2026-12-14에 공식 페이지에서 확인했다. 공식 페이지에서 확인하지 못한 숫자는 "가정" 또는 "2차 출처"로 표시한다. 환율은 `docs/specs/08-business-model.md:29`와 같은 1달러 = 1,400원(가정)을 쓴다. 부가세 별도.

## 요약

- **권장 구성**: 웹은 Cloudflare Pages(무료, 상업 이용 제한 문구 없음, 정적 파일 요청 무제한 무료), 백엔드는 Supabase(1k~10k 방문은 Free, 결제를 붙이거나 10만 방문에 가까워지면 Pro 25달러), LLM은 Gemini 2.5 Flash-Lite 유료 등급(입력 0.10달러, 출력 0.40달러/100만 토큰, 유료 등급은 학습에 쓰지 않음). 대체 후보는 OpenAI `gpt-4o-mini`.
- **Vercel Hobby는 못 쓴다**: 약관에 "personal or non-commercial use"로 한정. 광고를 붙이는 순간 상업 이용이다. 현재 스펙(`docs/specs/06-infra-spec.md` 1장)의 Vercel 무료 배포는 출시 전에 바꿔야 한다. Vercel을 계속 쓰려면 Pro 월 20달러.
- **월 비용(권장 구성)**: 1천 방문 약 1,900원, 1만 방문 약 7,700원, 10만 방문 약 10만 1천 원(Supabase Pro 3만 5천 원 포함). 방문당 해석 1.5회, 호출당 입력 1,500, 출력 400토큰 가정. 광고 순수익 추정(방문당 1.67원) 대비 1만 방문까지는 흑자, 10만 방문은 Supabase Pro를 넣으면 이익이 크게 준다.
- **가장 큰 위험 3가지**:
  1. 남용: `interpret` 함수가 `Access-Control-Allow-Origin: *`(`supabase/functions/interpret/index.ts:15`)이고 공개 anon 키만 있으면 누구나 호출한다. 외부 API로 바꾸면 그대로 LLM 요금이 된다. IP당 한도, 공급자 월 상한, 출처 제한이 출시 조건이다.
  2. Gemini API 약관은 18세 미만이 쓸 가능성이 큰 앱을 금지한다. 타로 서비스는 미성년 이용 가능성이 높다. 만 18세 이상 이용 조건과 고지를 두거나, 미성년 보호 지침을 따르는 OpenAI를 쓴다(사용자 결정).
  3. 카드 이미지가 장당 약 1.2~1.6MB PNG(`apps/web/dist/assets/card_*.png`, 22장 합계 약 28MB). 방문당 약 6MB 전송(가정)이라 대역폭 과금 호스팅에서는 비용이 커진다. WebP 변환으로 방문당 1MB 안팎으로 줄인다.
- **결제(PG)**: 사주, 운세는 많은 PG가 제한 또는 유의 업종(이니시스, 키움페이, Npay는 받지 않음, 포트원 블로그 2026-10). 토스페이먼츠는 가입비 22만 원, 연관리비 11만 원, 카드 3.4%, 평균 5일 정산. 사업자등록, 통신판매업 신고(없으면 국민카드 심사 제외), 환불 정책, 사업자 정보 표시가 필요하다. 건별 즉시결제가 충전형, 구독형보다 심사에 유리하다.
- **출시 체크리스트**는 7장. 출시 차단 항목은 호스팅 이전, 외부 LLM 어댑터와 키, 요청 한도와 비용 상한, 자체 도메인, Sentry 연결이다.

---

## 1. 지금 있는 것 (레포 기준)

| 항목 | 현재 상태 | 근거 |
|------|-----------|------|
| 웹 배포 | Vercel 무료, 기본 도메인 `jeomhana.vercel.app` 계획 | `docs/specs/06-infra-spec.md` 1장 |
| 운영 비용 계획 | "MVP 운영 비용: 0원" | 같은 파일 1장 |
| LLM | 로컬 Ollama + Cloudflare Quick Tunnel(실행마다 URL 바뀜). `OLLAMA_URL`, `LLM_MODEL`(기본 `gemma4:12b`) | `supabase/functions/interpret/index.ts:10-12`, `06-infra-spec.md` 2장 |
| 출시 서빙 결정 | 외부 저가 API + 정적 대체, 캐시 없음. 공급자, 키, 학습 제외 확인은 사용자 결정. 남은 일: OpenAI 호환 어댑터, IP당 한도, 월 비용 상한, 도메인 뒤 AdSense | `docs/specs/08-business-model.md` 9장(111행 이하) |
| Edge Function | `interpret`, `og-image` 2개. 둘 다 CORS `*` | `supabase/functions/interpret/index.ts:15`, `supabase/functions/og-image/index.ts:4` |
| DB | `shared_readings` 1개. RLS: 누구나 읽기, 누구나 쓰기. 30일 `expires_at`은 읽을 때 걸러낼 뿐 지우는 작업이 없다 | `supabase/migrations/20260510000000_create_shared_readings.sql`, `apps/web/src/lib/shareService.ts:47` |
| Supabase 설정 | 로컬 개발용 기본값(`site_url = http://127.0.0.1:3000`, 회원가입 켜짐). `[functions.*]` 설정 없음 | `supabase/config.toml` |
| 분석 | GTM `GTM-549LQWSC` 하드코딩, GA4 | `06-infra-spec.md` 4장 |
| 오류 추적 | Sentry 계획(무료 5천 건) | `06-infra-spec.md` 5장 |
| 웹 빌드 크기 | `apps/web/dist` 약 28MB. 카드 PNG 장당 1.2~1.6MB, JS 합계 약 0.59MB | `du`, `ls`로 확인(2026-12-14, 기존 빌드 산출물 기준) |

오케스트레이터 회의(`AI-orchestrator/output/meetings/2026-12-14_[대표-안건]-점하나-출시-LLM-서빙과-결과-캐시-결정.-근거_결정사항.md`) 교차 검토: 회의는 Supabase 테이블 캐시 도입과 PII 필터를 결정했지만, 대표는 코드와 대조해 둘 다 넣지 않기로 했다(`08-business-model.md` 9장). 인프라 부서도 대표 결정에 동의한다. 요청에 자유 입력이 없어 PII 필터는 필요 없고, 캐시는 적중률 1% 미만 추정이라 테이블 비용과 관리만 늘린다. 회의의 미결 항목 "Rate Limit 및 Cost Cap 정책"은 이 문서 6장에 수치로 제안한다.

## 2. 웹 호스팅

| 항목 | Vercel | Cloudflare Pages(Workers) | Netlify |
|------|--------|---------------------------|---------|
| 무료 요금 | Hobby 0달러 | Free 0달러 | Free 0달러 |
| 무료 한도 | 전송 100GB, CDN 요청 100만, 함수 호출 100만/월. 넘으면 추가 구매 불가, 30일 대기 | 정적 파일 요청 무료, 무제한. 함수(Workers) 요청 하루 10만, 호출당 CPU 10ms. 빌드 월 500회 | 월 300 크레딧 하드 한도. 전송 1GB = 20크레딧(약 15GB), 요청 1만 = 2크레딧 |
| 무료 상업 이용 | **금지**: "You shall only use the Services under a Hobby plan for your personal or non-commercial use." | 확인한 공식 페이지에 제한 문구 없음 | 확인한 공식 페이지에 명시 없음(무료 플랜 대상 "Individual") |
| 유료 | Pro 20달러/월(20달러 사용 크레딧 포함), 함수 호출 100만당 0.60달러 | Workers Paid 월 최소 5달러, 요청 월 1천만 포함, 초과 100만당 0.30달러 | Pro 20달러/월, 3,000 크레딧, 1,500 크레딧 10달러 추가 |
| 엣지 요청 한도 | WAF 커스텀 규칙 Hobby 3개, Pro 40개 | 무료 요금제 rate limiting 규칙 1개(IP 기준, 10초 창) | 확인 안 함 |

출처(모두 2026-12-14 확인):
- Vercel 가격: https://vercel.com/pricing , Hobby 한도와 비교표: https://vercel.com/docs/plans/hobby (문서 갱신 2026-11-12), 약관 4조 Hobby: https://vercel.com/legal/terms , 초과 요금: https://vercel.com/docs/limits/fair-use-guidelines
- Cloudflare Workers 가격("Requests to static assets are free and unlimited"): https://developers.cloudflare.com/workers/platform/pricing/ , Pages 한도: https://developers.cloudflare.com/pages/platform/limits/ , 무료 rate limiting: https://developers.cloudflare.com/waf/rate-limiting-rules/
- Netlify: https://www.netlify.com/pricing/ , https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/

**권장: Cloudflare Pages.** 근거:
1. 광고가 붙는 서비스라 Vercel Hobby는 약관 위반이다. 상업 이용 정의는 약관에 없지만, 공식 fair use 페이지 문구가 "All commercial usage of the platform requires either a Pro or Enterprise plan"이다(검색 결과 요약 기준, https://vercel.com/docs/limits/fair-use-guidelines 확인일 2026-12-14). 정지되면 서비스가 30일 멈출 수 있다.
2. 현재 빌드는 카드 이미지가 커서 방문당 전송이 크다(가정 약 6MB, 3장 표시 × 1.5회, 일부 캐시 재사용). Vercel Hobby 100GB는 약 1만 6천 방문에서 끝난다. Cloudflare는 정적 파일이 무료, 무제한이라 이 위험이 없다.
3. 같은 계정에서 도메인(원가 등록), 이메일 수신, WAF rate limiting, Pages Functions 프록시를 무료로 묶을 수 있다.

Vite SPA라 이전 작업은 빌드 명령, 출력 폴더(`apps/web/dist`), SPA 라우팅 대체(`_redirects`) 정도다(이전 비용 가정: 반나절). Vercel을 유지하려면 Pro 20달러(월 2만 8천 원)를 비용표에 더한다.

## 3. Supabase Free와 Pro

| 항목 | Free | Pro(25달러/월부터) |
|------|------|--------------------|
| DB 용량 | 500MB(공유 CPU, 500MB RAM) | 프로젝트당 8GB, 초과 GB당 0.125달러 |
| 전송(egress) | 5GB | 250GB, 초과 GB당 0.09달러 |
| 캐시 전송 | 5GB | 250GB, 초과 GB당 0.03달러 |
| Auth MAU | 5만 | 10만, 초과 MAU당 0.00325달러 |
| Edge Function 호출 | 50만 | 200만, 초과 100만당 2달러 |
| 컴퓨트 | 없음 | 월 10달러 크레딧(Micro 1개) |
| 비활성 정지 | 1주 비활성이면 정지 | 정지 없음 |
| 프로젝트 | 활성 2개 | 1개 포함, 추가 10달러부터 |
| 비용 상한 | 해당 없음 | Spend cap 기본 켜짐 |
| Edge Function 실행 시간 | 150초 | 400초 |
| 공통 | 메모리 256MB, CPU 2초, 응답 대기 150초(넘으면 504) | 같음 |

출처: https://supabase.com/pricing , https://supabase.com/docs/guides/functions/limits (2026-12-14 확인)

판단:
- 점하나의 Supabase 사용량은 작다. Edge Function 호출은 방문당 약 2회(해석 1.5회 + 공유, OG 이미지 가정), 10만 방문에도 약 20만 회로 Free 50만 안이다. 정적 파일은 Cloudflare가 내므로 Supabase 전송은 SSE 응답(호출당 수 KB 가정)뿐이다.
- 그래도 Pro로 올리는 시점: (1) 결제를 붙일 때(결제 검증이 멈추면 환불, 분쟁이 생긴다) (2) 월 5만 방문을 넘을 때 (3) 1주 무트래픽 정지 위험이 싫을 때. Free의 정지는 트래픽이 있으면 생기지 않지만, 출시 직후 홍보 공백기에 생길 수 있다.
- Auth를 켜면(회원 기능) 기본 SMTP는 시간당 2통, 팀원 주소만 받는다. 운영에는 사용자 지정 SMTP가 필수다(https://supabase.com/docs/guides/auth/auth-smtp , 2026-12-14 확인). 지금은 회원 기능이 없어 비용 0.
- `shared_readings`는 만료 행을 지우지 않는다. 공유율 5%(가정), 행당 3KB(가정)면 10만 방문에 월 약 22MB씩 쌓여 Free 500MB를 약 1년 반에 채운다. `pg_cron` 정리 작업을 출시 전에 넣는다.

## 4. 운영용 LLM API

계산 기준: 호출당 입력 1,500토큰, 출력 400토큰(`08-business-model.md:29`의 가정을 그대로 씀). 종합 조언 250~350자 + 한 줄 요약이라 출력 400토큰은 한국어 기준으로 여유가 크지 않다(가정, 실측 필요). 생각(thinking, reasoning) 토큰은 출력 요금으로 과금되므로 끄거나 최소로 둔다.

| 후보 | 입력/출력(100만 토큰당) | 호출당 비용 | 학습 사용 | 보존 | 한도 | 한국어 메모 |
|------|------------------------|-------------|-----------|------|------|-------------|
| **Gemini 2.5 Flash-Lite**(권장) | 0.10 / 0.40달러 | 약 0.43원 | 유료 등급: 안 함("Used to improve our products" Paid = No). 무료 등급은 학습에 씀 | 유료 서비스도 금지 사용 탐지를 위해 "limited period" 기록. 일수 명시 없음 | Tier 1은 결제 계정 연결 또는 선불 5달러. RPM은 AI Studio에서만 공개 | 다국어 모델. 품질은 실측 필요(가정). 종료일 미발표 |
| Gemini 3.1 Flash-Lite(상위 대안) | 0.25 / 1.50달러 | 약 1.37원 | 같음 | 같음 | 같음 | 종료일 2027-05-07 예정, 대체는 3.5 Flash-Lite(0.30 / 2.50달러, 약 2.03원) |
| **OpenAI `gpt-4o-mini`**(대체) | 0.15 / 0.60달러 | 약 0.65원 | 기본 학습 안 함 | 남용 감시 로그 최대 30일. 무보존(ZDR)은 사전 승인제 | 5달러 충전 시 월 사용 상한 500달러, 100달러 충전 시 5,000달러 | 한국어 존댓말 생성 안정적이라는 평이 많음(가정, 실측 필요) |
| OpenAI `gpt-5.4-nano` | 0.20 / 1.25달러 | 약 1.12원(추론 토큰 별도) | 같음 | 같음 | 같음 | |
| DeepSeek `deepseek-flash`(V4.1) | 혼잡 시간 0.30 / 1.20달러, 한산 시간 절반 | 혼잡 약 1.30원, 한산 약 0.65원 | 개인정보처리방침이 "기술 학습, 개선"에 추가 이용 가능이라고 씀. 설정에서 거부 가능하나 API 적용 여부는 명시 없음 | 서버가 중국에 있음 | 동시 요청 2,500 | 혼잡 시간(UTC 01~04, 06~10시)이 한국 낮 10~13시, 15~19시와 겹친다 |

출처(모두 2026-12-14 확인):
- Gemini 가격과 학습 여부: https://aistudio.google.com/docs/pricing , 약관(유료 서비스 데이터, 18세 조항): https://aistudio.google.com/docs/terms , 한도 등급: https://aistudio.google.com/docs/rate-limits , 종료 일정: https://aistudio.google.com/docs/deprecations
- OpenAI 가격: https://developers.openai.com/api/docs/pricing , 데이터 정책: https://developers.openai.com/api/docs/guides/your-data , 사용 등급: https://developers.openai.com/api/docs/guides/rate-limits , 미성년 지침: https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance
- DeepSeek 가격: https://api-docs.deepseek.com/quick_start/pricing , 한도: https://api-docs.deepseek.com/quick_start/rate_limit , 개인정보처리방침: https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html

판단:
- **DeepSeek은 운영 후보에서 뺀다.** 값은 싸지만 국외(중국) 이전과 학습 사용이 API에 어떻게 적용되는지 확인되지 않는다. 개인정보처리방침에 국외 이전 고지를 새로 넣어야 하고, 한국 낮 시간대는 혼잡 요금이라 Gemini 2.5 Flash-Lite보다 비싸다.
- **Gemini의 18세 조항이 결정 사항이다.** 약관: "You must be 18 years of age or older to use the APIs", 그리고 18세 미만에게 향하거나 접근 가능성이 큰 API 클라이언트에서 쓰지 말 것. 타로는 10대 이용이 흔한 분야라 그대로는 위반 소지가 있다. 선택지: (a) 이용약관에 만 18세 이상 조건과 시작 화면 고지(연령 확인은 하지 않음, 위험은 남음) (b) OpenAI `gpt-4o-mini`(호출당 약 0.22원 더 비쌈, 10만 방문 기준 월 약 3만 3천 원 차이). OpenAI는 미성년 대상 시 연령에 맞는 내용, 감시, 13세 미만 개인정보 처리 시 ZDR을 요구하는데, 점하나 요청에는 개인정보가 없다(`08-business-model.md` 9장 개인정보 필터 행). **인프라 부서 권고: 법무 확인 전까지 (b) OpenAI로 시작하고, (a)가 법무에서 통과하면 Gemini로 바꿔 비용을 줄인다.** Edge Function 어댑터를 OpenAI 호환으로 만들면(`LLM_BASE_URL`, `LLM_MODEL`) 둘 다 같은 코드로 붙는다(Gemini는 OpenAI 호환 엔드포인트 제공, 가정: 실제 연동 시 확인).
- 공급자 대시보드 비용 상한: OpenAI는 등급별 월 상한이 있어 5달러 충전 단계에서 월 500달러를 못 넘는다. 그래도 프로젝트 예산 알림을 월 10달러로 따로 건다. Gemini는 Google Cloud 결제 예산 알림을 건다(예산 알림은 차단이 아니라 알림이라는 점에 주의, 가정).

## 5. 결제(PG): 1인 사업자 기준

| 항목 | 토스페이먼츠 | 포트원(연동 대행) | 나이스페이먼츠 |
|------|-------------|------------------|---------------|
| 가입비 | 22만 원(최초 1회) | PG 가입비, 연회비를 무료로 해 주는 추천 패키지 안내(프로모션에 따라 다름) | 22만 원(제휴 채널 안내, 2차 출처) |
| 연관리비 | 11만 원/년 | 위와 같음 | 무료(제휴 채널 안내, 2차 출처) |
| 카드, 간편결제 | 3.4%(일반 등급). 영세, 중소는 국세청 명단 기준 반기마다 자동 우대 | 하위 PG 수수료를 따름. 공식 요금표 확인 못 함 | 1.8~3.3%(2차 출처) |
| 계좌이체 | 2.0%(최소 200원) | | 1.8%(2차 출처) |
| 가상계좌 | 건당 400원 | | 건당 250원(2차 출처) |
| 휴대폰 | 디지털 콘텐츠 7.0% | | |
| 정산 | 평균 5일 이내 | 하위 PG를 따름 | 확인 못 함 |
| 부가세 | 10% 별도 | | |

출처: 토스페이먼츠 요금 https://www.tosspayments.com/about/fee , 카드사 심사 체크리스트 https://www.tosspayments.com/blog/articles/53711 , 포트원 블로그 https://blog.portone.io/pricing-plan-updates/ , 사주/운세 업종 PG 가이드 https://blog.portone.io/opi-pg-guide_fortune/ (2026-10-01 글, 2026-09 기준), 나이스페이 제휴 안내(2차) https://imweb.me/pg_event (모두 2026-12-14 확인)

업종 심사(가장 먼저 막히는 곳):
- 포트원 가이드(2026-10) 기준: 사주, 운세는 많은 PG가 제한 또는 고위험 업종이다. **이니시스, 키움페이, 엑심베이, Npay는 받지 않는다.** KCP, 토스페이먼츠, 나이스정보통신, KICC, 카카오페이, 토스페이 등은 받되 정기결제(빌링)나 포인트, 코인 충전형이면 제한이 있을 수 있다. 다날은 단순 운세 사이트만, 1:1 상담 기능이 있으면 제외될 가능성이 크다. 포트원은 이해관계가 있는 출처이므로 토스페이먼츠 등록유의업종 가이드를 직접 확인한다.
- 심사에 유리한 구조: **건별 즉시결제, 소액, 입력값으로 자동 생성되는 결과.** 미래를 확정하는 표현은 빼고, 이용약관(서비스 범위, 환불 규정), 개인정보처리방침, 환불 정책, 미성년 보호 문구를 보이는 곳에 둔다. 이 내용은 전략, 기획 부서의 과금 모델 결정에 넘긴다(충전형, 구독형은 심사 불리).

온보딩 요건:
- 사업자등록증, 통신판매업 신고증. 신고번호가 없으면 **국민카드 심사가 제외**된다(간이과세자 예외, 토스페이먼츠 블로그). 신규 사업자도 가입은 되지만 실적이 없어 서류 심사가 엄격하다(포트원 가이드).
- 홈페이지 하단에 사업자등록번호, 상호(사업자등록증과 같아야 함), 주소, 대표자, 고객센터 전화와 이메일. 지금 구매 가능한 상품이 1개 이상 있고 상품 금액과 결제 금액이 같아야 한다.
- 카드사 심사는 계약 뒤 최대 10~14영업일(토스페이먼츠 블로그).
- 통신판매업 신고 면제(직전 연도 거래 50회 미만 또는 간이과세자)는 2차 자료로만 확인했다. 면제여도 PG가 신고증을 요구하는 경우가 많아 **신고하는 것을 기본으로 한다**(법무 부서 확인 요청).

권장: 토스페이먼츠 직접 계약 또는 포트원 추천 패키지(가입비 면제)로 토스페이먼츠를 붙이는 것. 결제 시작 시 고정비는 연 11만 원(월 약 9,200원) + 첫해 가입비 22만 원(면제 가능), 변동비는 매출의 3.74%(3.4% + 부가세).

## 6. 도메인, 이메일, 모니터링, 분석, 보안

### 6-1. 도메인, 이메일

| 항목 | 선택 | 비용 | 출처 |
|------|------|------|------|
| 도메인 | Cloudflare Registrar(`.com`) | 원가, 마진 없음(공식). `.com` 연 약 10.46달러(2차 출처), 월 약 1,220원 | https://www.cloudflare.com/products/registrar/ , 2차: https://frontdeskreview.com/software/domain-registrars/cloudflare-registrar/ (2026-12-14 확인) |
| 수신 이메일(고객센터, PG 심사용) | Cloudflare Email Routing | 무료, 수신과 전달만 | https://developers.cloudflare.com/email-routing/ |
| 발신 이메일(회원 기능 생길 때) | Resend | Free: 월 3,000통, 하루 100통. Pro 20달러(월 5만 통) | https://resend.com/pricing |

- 자체 도메인은 출시 필수다. 이유: PG 심사의 사업자 정보 페이지, 브랜드 신뢰, AdSense 사이트 등록(AdSense는 도메인 또는 공개 접미사 목록에 오른 플랫폼의 하위 도메인만 사이트로 받는다. https://support.google.com/adsense/answer/12170421 검색 요약 기준), Quick Tunnel을 쓸 일이 없어진다.
- `.kr`이나 한글 도메인 가격은 확인하지 않았다.

### 6-2. 모니터링, 분석

| 항목 | 선택 | 무료 한도 | 출처 |
|------|------|-----------|------|
| 오류 추적 | Sentry Developer | 월 오류 5,000건, 사용자 1명, 리플레이 50, 30일 조회. Team은 월 29달러(오류 5만) | https://sentry.io/pricing/ (2026-12-14 확인) |
| 행동 분석 | GA4 + GTM | 표준 GA4는 무료(가정: 공식 비교 페이지가 리디렉션만 돌려줘 이번에 확인 못 함) | https://marketingplatform.google.com/about/analytics/ |
| 가동 감시 | Sentry 알림 + 공급자 상태 페이지 | 0원 | |

- Sentry 무료 5천 건은 1인 운영에 충분하다. 단 Edge Function에서 LLM 실패를 건마다 보내면 하루에 다 쓸 수 있다. LLM 실패는 샘플링(예: 10%)하고 `summary_ready { source: fallback }` 비율을 GA4에서 본다.
- 로컬 Ollama용 텔레그램 헬스 체크(`06-infra-spec.md` 2장)는 외부 API로 바꾸면 필요 없다.
- GA4, 광고 쿠키를 쓰므로 개인정보처리방침에 수집 항목과 제3자 제공(구글)을 적는다(법무 부서).

### 6-3. 보안 필수 항목

1. **비밀값**: LLM 키는 Supabase Secret(`supabase secrets set`)에만. 브라우저에 가는 값은 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, GTM, AdSense, Sentry DSN뿐이다(모두 공개 전제 값). 키는 공급자 쪽에서 프로젝트 전용 키로 만들고, 레포, 노션, 대화에 붙이지 않는다. 노출되면 폐기, 재발급.
2. **CORS**: `interpret`, `og-image`의 `Access-Control-Allow-Origin: *`를 운영 도메인(와 미리보기 도메인)만 허용하도록 바꾼다. CORS는 브라우저만 막으므로 이것만으로는 남용을 못 막는다. 아래 3과 같이 쓴다.
3. **요청 한도(남용 방지)**: 공개 anon 키로 누구나 `interpret`를 부를 수 있다. 제안 수치:
   - 엣지: 웹과 같은 도메인의 Pages Function `/api/interpret`이 Supabase 함수를 대신 부르게 하고(무료 하루 10만 요청, 10만 방문이면 하루 약 5천 요청), Cloudflare 무료 rate limiting 규칙 1개를 `/api/interpret`에 건다: **IP당 10초 3회 초과 시 차단**.
   - 함수 안: IP 해시당 **하루 20회**(정상 사용 1.5회의 10배 넘음) 초과 시 LLM을 부르지 않고 정적 대체로 응답한다. 카운터는 Supabase 테이블 또는 Workers KV(가정: 무료 한도 안).
   - 전역: 하루 LLM 호출이 **예상치의 5배**(10만 방문 기준 하루 약 2만 5천 회)를 넘으면 그날은 정적 대체만 쓴다(차단 스위치). 공급자 월 예산 알림은 예상 비용의 2배.
4. **DB 쓰기**: `shared_readings`의 "anyone can insert" RLS는 크기 제한이 없다. `interpretation`, `summary` 길이 CHECK 제약과 IP당 공유 한도를 두고, 만료 행을 매일 지운다. 가능하면 삽입을 Edge Function 경유로 바꾼다.
5. **Supabase 설정**: 운영 프로젝트의 Auth `site_url`, 리디렉션 URL을 운영 도메인으로, 쓰지 않는 기능(회원가입, Storage, Realtime)은 끈다. `supabase/config.toml`은 로컬 기본값이다.
6. **헤더**: Cloudflare Pages `_headers`로 `Content-Security-Policy`(GTM, AdSense, Supabase, Sentry 출처만), `X-Content-Type-Options`, `Referrer-Policy`. AdSense가 쓰는 출처가 많아 CSP는 보고 전용으로 먼저 켠다.

## 7. 월 비용표

### 가정

| 항목 | 값 | 근거 |
|------|----|------|
| 방문당 해석(LLM 호출) | 1.5회 | `08-business-model.md:29` |
| 호출당 토큰 | 입력 1,500, 출력 400 | 같은 줄(가정) |
| 방문당 Edge Function 호출 | 2회 | 해석 1.5 + 공유, OG 0.5(가정) |
| 방문당 전송량 | 현재 약 6MB, WebP 변환 후 약 1MB | 카드 PNG 장당 1.2~1.6MB 실측 × 표시 장수 가정. 변환 후 장당 150KB 가정 |
| 남용, 재시도 여유 | 비용표에 넣지 않음. LLM 비용에 1.3배를 더해 볼 것 | 가정 |
| 환율 | 1,400원 | `08-business-model.md:29`와 맞춤 |
| 결제 | 비용표 밖(결제 시작 시 별도) | 5장 |

### 권장 구성 A: Cloudflare Pages + Supabase + Gemini 2.5 Flash-Lite

| 항목 | 1천 방문 | 1만 방문 | 10만 방문 |
|------|---------|---------|-----------|
| LLM 호출 수 | 1,500 | 15,000 | 150,000 |
| LLM(호출당 0.43원) | 651원 | 6,510원 | 65,100원 |
| 웹 호스팅(Cloudflare Pages Free) | 0원 | 0원 | 0원 |
| Supabase | Free 0원 | Free 0원 | Pro 35,000원(권장, 사용량은 Free 안) |
| 도메인(연 10.46달러 ÷ 12) | 1,220원 | 1,220원 | 1,220원 |
| Sentry, GA4, 이메일 수신 | 0원 | 0원 | 0원 |
| **합계** | **약 1,900원** | **약 7,700원** | **약 101,300원**(Supabase Free 유지 시 약 66,300원) |
| 참고: 광고 순수익 추정(방문당 1.67원) | 1,670원 | 16,700원 | 167,000원 |

### 구성 B: 구성 A에서 LLM만 OpenAI `gpt-4o-mini`(18세 조항 회피, 인프라 권고 출발점)

| 항목 | 1천 방문 | 1만 방문 | 10만 방문 |
|------|---------|---------|-----------|
| LLM(호출당 0.65원) | 977원 | 9,765원 | 97,650원 |
| 그 밖(A와 같음) | 1,220원 | 1,220원 | 36,220원 |
| **합계** | **약 2,200원** | **약 11,000원** | **약 133,900원** |

### 구성 C: 현재 스펙 유지에 가까운 안(Vercel Pro + Supabase Pro + `gpt-4o-mini`)

| 항목 | 1천 방문 | 1만 방문 | 10만 방문 |
|------|---------|---------|-----------|
| Vercel Pro | 28,000원 | 28,000원 | 28,000원 + 전송 초과 가능(현재 이미지 크기면 10만 방문에 약 600GB, Pro 포함량과 지역별 초과 단가는 공식 페이지에서 확인 못 함) |
| Supabase Pro | 35,000원 | 35,000원 | 35,000원 |
| LLM | 977원 | 9,765원 | 97,650원 |
| 도메인 | 1,220원 | 1,220원 | 1,220원 |
| **합계** | **약 65,200원** | **약 74,000원** | **약 161,900원 이상** |

읽는 법:
- 구성 A, B에서 비용의 대부분은 LLM이고, LLM은 방문에 비례한다. 고정비는 도메인뿐이다. 창업자가 지금 내는 돈은 월 2천 원대에서 시작한다.
- 10만 방문에서 Supabase Pro를 넣으면 광고 순수익(약 16만 7천 원) 대비 이익이 6만 원대로 준다. 광고만으로는 사업이 아니라는 브리프 판단(`00-brief.md`)과 같은 결론이다. 결제 매출이 생기는 시점이 Pro 전환 시점이다.
- 구성 C는 같은 기능에 월 6만 원 이상을 고정으로 더 낸다. 택할 이유가 없다.
- 결제를 붙이면: 고정 월 약 9,200원(토스페이먼츠 연관리비 ÷ 12) + 첫해 가입비 22만 원(포트원 패키지면 면제 가능) + 매출의 3.74%.

## 8. 출시 체크리스트

차단(이것 없이는 출시하지 않는다):
- [ ] 웹을 Cloudflare Pages로 옮김(빌드 `apps/web/dist`, SPA `_redirects`), 미리보기 배포 확인
- [ ] 자체 도메인 구매, Cloudflare DNS, HTTPS
- [ ] LLM 공급자 결정(구성 A 또는 B)과 18세 조항 처리(법무 확인)
- [ ] Edge Function OpenAI 호환 어댑터(`LLM_BASE_URL`, `LLM_MODEL`, 키는 Supabase Secret), 스트리밍과 15초 정적 대체 동작 확인
- [ ] 공급자 API 키 운영 전용 발급, 월 예산 알림(예상의 2배), 사용 상한 확인
- [ ] CORS를 운영 도메인으로 제한(`interpret`, `og-image`)
- [ ] 요청 한도 3단(엣지 IP 10초 3회, 함수 IP 하루 20회, 전역 하루 차단 스위치)
- [ ] `shared_readings` 길이 제약, 만료 행 매일 삭제(`pg_cron`)
- [ ] 운영 Supabase 프로젝트 Auth URL, 안 쓰는 기능 끄기
- [ ] Sentry 프론트(`VITE_SENTRY_DSN`)와 Edge Function(`SENTRY_DSN`) 연결, LLM 실패 샘플링, 알림 1개
- [ ] 카드 이미지 WebP 변환과 크기 축소(방문당 전송 6MB → 1MB 목표)

출시 직후(첫 2주):
- [ ] GA4에서 `summary_ready` 대체 비율, 지연(p95) 확인. 대체 비율 5% 넘으면 공급자 상태와 타임아웃 재검토
- [ ] 공급자 대시보드 일 비용과 GA4 방문 수 대조(호출당 비용이 0.43원 또는 0.65원에서 크게 벗어나면 토큰 가정 재계산)
- [ ] Cloudflare 보안 이벤트에서 rate limiting 차단 건수 확인
- [ ] AdSense 사이트 등록(자체 도메인)
- [ ] 개인정보처리방침에 LLM 공급자(국외 이전 여부), GA4, AdSense 반영(법무)

결제 붙이기 전:
- [ ] 사업자등록, 통신판매업 신고
- [ ] 홈페이지 하단 사업자 정보, 고객센터 전화, 이메일(Email Routing), 이용약관, 환불 정책
- [ ] 과금 구조를 건별 즉시결제로(충전형, 구독형은 심사 불리)
- [ ] 토스페이먼츠 등록유의업종 확인 또는 문의, 테스트 키로 연동 먼저
- [ ] Supabase Pro 전환, 결제 검증은 Edge Function에서(클라이언트 금액 신뢰 금지), 결제 실패 Sentry critical 알림

## 9. 사용자 결정 필요

1. LLM 공급자: 구성 A(Gemini, 더 쌈, 18세 조항) 또는 구성 B(OpenAI, 인프라 권고 출발점)
2. 호스팅 이전(Vercel → Cloudflare Pages) 승인
3. 도메인 이름과 확장자
4. Supabase Pro 전환 시점(권고: 결제 시작 또는 월 5만 방문)
5. PG 계약 경로(토스페이먼츠 직접 또는 포트원 패키지)와 사업자 형태(간이, 일반과세)

## 10. 다른 부서에 넘기는 것

- 법무: Gemini 18세 조항과 이용 연령 조건, 통신판매업 신고 면제 여부, 개인정보처리방침의 국외 이전, 광고 쿠키 고지
- 전략, 기획: PG 심사에 유리한 과금 구조(건별 즉시결제, 소액). 충전형, 구독형은 심사 위험
- 프론트엔드: 카드 이미지 WebP 변환, `_headers`, Pages Functions 프록시 경로
- 아키텍처: OpenAI 호환 어댑터, 요청 한도 카운터 저장소(Supabase 테이블 또는 Workers KV)
