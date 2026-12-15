# CLAUDE.md

이 파일은 Claude Code (claude.ai/code)가 이 저장소에서 작업할 때 참고하는 가이드 문서입니다.
Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

## 작업 규칙

반드시 `RULES.md`를 읽고 따를 것. 핵심 요약:

1. **문서 먼저, 코드는 나중에** — `docs/specs/` 스펙 문서 확인 후 구현
2. **작업 후 문서 최신화** — 코드 변경 시 관련 `docs/` 문서 반드시 갱신
3. **TDD** — 테스트 케이스 먼저 작성 → 실패 확인 → 구현 → 통과 확인
4. **MCP 도구 활용** — 코드 검증 시 context7 + chrome-devtools MCP 사용
5. **스펙 문서 준수** — `docs/specs/02-product-spec.md` 기반 구현, 임의 기능 추가 금지
6. **pnpm 사용** — npm/yarn 사용 금지, `apps/web/`에서 lint/test/build 실행

---

## 프로젝트 개요

타로 + 사주 웹 애플리케이션. 타로는 무료 진입 훅(유저 획득), 사주는 유료 수익화 레이어(Phase 2). 웹 앱과 Edge Function이 구현되어 있고 출시 전이다. 진행 현황은 `docs/PROGRESS.md`.

## 계획된 아키텍처

모노레포 구조:
- `apps/web/` — React + Vite SPA (TypeScript, Tailwind CSS, React Router, Zustand)
- `supabase/functions/` — Supabase Edge Functions (Deno/TypeScript) 백엔드 API
- `supabase/migrations/` — PostgreSQL 마이그레이션 파일
- `packages/shared/` — 공유 타입 및 상수

배포: Vercel (프론트엔드), Supabase (DB/Auth/Edge Functions), 로컬 PC + Cloudflare Tunnel (Ollama + Gemma를 통한 AI 모델 서빙)

모바일: Capacitor로 SPA를 WebView 기반 네이티브 Android/iOS 앱으로 패키징.

## 핵심 설계 결정

- **AI 역할은 해석 문장 생성에만 한정.** 카드 뽑기는 랜덤, 카드 의미와 스프레드 규칙은 정적 데이터(DB/JSON). AI가 생성하는 것은 최종 해석 문장뿐.
- **프롬프트 품질 = 서비스 품질.** Gemma 모델에 정적 카드 데이터 + 사용자 질문을 프롬프트 컨텍스트로 전달. 심리 기법(바넘 효과, 양면 진술, 감정 레이블링 등)을 프롬프트에 적용하여 "내 얘기 같다"는 납득감을 목표로 설계.
- **MVP 운영 비용 목표: 0원.** 모든 인프라는 무료 티어 또는 로컬 자원 활용.
- **문서 먼저, 코드는 나중에.** 코드 작성 전에 스펙 문서 먼저 작성. 설계 -> 검증 -> 개발 순서 유지.
- 모든 문서는 `docs/specs/`에 위치. 모든 기능 결정은 근거와 함께 문서화 필수.

## 스펙 문서

> 전체 인덱스: `docs/specs/README.md`

### 스펙 (`docs/specs/`)
- `01-benchmark.md` — 경쟁 서비스 벤치마킹 분석 (점신/헬로우봇/보라/coto)
- `02-product-spec.md` — 제품 스펙: 사용자 흐름, IA, 화면 정의, 에지 케이스, 데이터 구조
- `03-frontend-spec.md` — 프론트엔드: 라우팅, 상태관리, 반응형 레이아웃, 접근성
- `04-backend-spec.md` — 백엔드: API 설계, DB 스키마 (Supabase는 옵션)
- `05-ai-spec.md` — AI: 심리 설계, 프롬프트, 모델, 테스트, 하네스
- `06-infra-spec.md` — 인프라: 배포, AI 서빙, 트래킹, 환경 변수
- `07-worldview.md` — "점" 세계관 (캐릭터 가문, 확장 시나리오)
- `08-business-model.md` — 비즈니스 모델 v1 (해석 생성 방식 D-v1, 광고 정책, 계측 이벤트)
- `backlog.md` — 백로그 (P0/P1/P2)

### 디자인 (`docs/design/`)
- `stitch/design-system.md` — 디자인 시스템 (컬러, 타이포, 컴포넌트, 마스코트)
- `stitch/card-prompts.md` — 타로 카드 이미지 생성 프롬프트
- `stitch/figma-prompts.md` — Figma Make 화면별 프롬프트
- `layout-research.md` — 레이아웃 리서치 + 반응형 개선 제안

### 그 밖의 문서
- `docs/PROGRESS.md` — 진행 현황, 완료 이력. 스프린트별 지시는 `docs/handoff/`
- `docs/renewal/README.md` — 리뉴얼 색인 (출시 기안, 고정 패널 루프 측정 기록, 폐기 기록)
- `docs/knowledge/README.md` — 유형별 전문 지식 조사 (타로, 사주, 점성술, 별자리)
- `docs/reference/` — 타로 기초, Waite 번역, 사용자 후기, 경쟁 앱 직접 사용 / `docs/legal/` — 약관, 처리방침 / `docs/benchmark/` — 경쟁 서비스 스크린샷

## Git 컨벤션

- 브랜치: `main` + `feature/*` (develop 없음, 1인 개발)
- main: 항상 배포 가능 상태. feature 완성 후 merge
- 커밋: Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`)
- 릴리스: Semver 태그 (`v0.1.0`)

## 테스트 전략

- TDD: 테스트 먼저 → 실패 확인 → 구현 → 통과 확인
- 프레임워크: Vitest + React Testing Library
- 필수 테스트 대상: 비즈니스 로직 (카드 랜덤, localStorage 암호화/복호화, 미완료 세션, 만료 판정 등)
- UI 테스트: 핵심 인터랙션만
- E2E: MVP 제외 (P1 백로그)
- 커밋 전 `vitest run` 통과 필수

## 환경 변수

- 프론트엔드: `VITE_` 접두사 (Vite 규칙). `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GTM_ID`, `VITE_ADSENSE_CLIENT_ID`
- Edge Function: Supabase Secrets로 관리 (`OLLAMA_URL` — Ollama 엔드포인트, `LLM_MODEL` — 모델 이름(기본 `gemma4:12b`, `scripts/local-proxy.mjs`도 같은 변수), 백엔드 전용)
- `interpret` 입력 검사와 남용 방지는 `supabase/functions/_shared/guard.ts` 한 파일(Edge Function과 `scripts/local-proxy.mjs`가 함께 import, 테스트 `apps/web/src/lib/interpretGuard.test.ts`). `ALLOWED_ORIGINS`(쉼표 목록, 비우면 localhost만), `LLM_TIMEOUT_MS`(기본 20000). IP당 요청 한도는 인스턴스 메모리라 인스턴스마다 따로 센다. 로컬에 Deno가 없어 Edge Function은 Vitest로 helper만 검증한다
- Edge Function의 `supabase/functions/_shared/mod.ts`는 `packages/shared`를 손으로 옮긴 사본이다. 프롬프트나 응답 검사를 고치면 함께 고친다. `apps/web/src/lib/edgeSync.test.ts`가 어긋남을 잡는다. 안전 규칙 `packages/shared/src/safety.ts`와 사본 `_shared/safety.ts`도 같다. `scripts/local-proxy.mjs`는 `_shared`를 그대로 import하므로 따로 고치지 않는다
- 로컬: `.env.local` (git 제외), 템플릿: `.env.example` (git 포함)
- 프로덕션: Vercel 환경 변수 (프론트), Supabase Secrets (Edge Function)

## 언어 규칙

프로젝트 문서는 한국어로 작성. 코드와 코드 주석은 영어 사용. 사용자에게 노출되는 문자열은 한국어.

## 작업 후 문서 최신화

Claude를 통한 작업(코드 생성, 기능 추가, 구조 변경 등) 이후에는 반드시 `docs/` 하위 문서를 최신 상태로 업데이트해야 한다. 코드와 문서의 불일치를 방지하기 위해, 작업 완료 시 관련 스펙 문서의 변경 필요 여부를 확인하고 반영할 것.
