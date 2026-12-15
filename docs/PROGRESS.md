# 점하나 MVP — 진행 관리

> 최종 업데이트: 2026-12-15
>
> 상세 작업 내용은 [handoff/](./handoff/) 하위 문서 참조.
>
> 리뉴얼(2026-12-14~) 기안, 측정 기록, 폐기 기록은 [renewal/README.md](./renewal/README.md) 참조.

---

## 전체 진행률

| Sprint | 진행률 | 상태 |
|---|---|---|
| [Sprint 0: 공통 기반](./handoff/sprint-0.md) | 3/3 | 완료 |
| [Sprint 1-FE: 프론트엔드](./handoff/sprint-1-fe.md) | 3/3 | 완료 |
| [Sprint 1-BE: 백엔드](./handoff/sprint-1-be.md) | 5/5 | 완료 |
| [Sprint 1-AI: AI](./handoff/sprint-1-ai.md) | 5/5 | 완료 |
| [Sprint 2: 통합](./handoff/sprint-2.md) | 4/4 | 완료 |
| [Sprint 3: 폴리싱+인프라](./handoff/sprint-3.md) | 0/9 | 진행중 |
| [Sprint 4: 출시 전 보완](./handoff/sprint-4-hardening.md) | 12/12 | 완료(마이그레이션, Edge Function 적용 전) |
| **합계** | **32/41** | |

---

## Task 상태 일람

> `TODO` / `IN_PROGRESS` / `DONE` / `BLOCKED`

### Sprint 0: 공통 기반

| Task | 이름 | 상태 | 의존 | 담당 |
|---|---|---|---|---|
| 0-1 | 정적 데이터 packages/shared 통합 | DONE | — | 공통 |
| 0-2 | API 계약 타입 정의 | DONE | — | 공통 |
| 0-3 | MSW interpret mock 핸들러 | DONE | 0-1, 0-2 | FE |

### Sprint 1-FE: 프론트엔드

| Task | 이름 | 상태 | 의존 | 담당 |
|---|---|---|---|---|
| 1-FE-1 | FE 재구축 + 테스트 통과 | DONE | — | FE |
| 1-FE-2 | SSE 클라이언트 API 계약 정합성 | DONE | 0-2 | FE |
| 1-FE-3 | 디자인 시안 적용 + 반응형 레이아웃 검증 | DONE | 1-FE-1 | FE |

### Sprint 1-BE: 백엔드

| Task | 이름 | 상태 | 의존 | 담당 |
|---|---|---|---|---|
| 1-BE-1 | Supabase 프로젝트 초기화 | DONE | — | BE |
| 1-BE-2 | shared_readings DB 마이그레이션 | DONE | 1-BE-1 | BE |
| 1-BE-3 | interpret Edge Function 구현 | DONE | 0-1, 0-2, 1-BE-1 | BE |
| 1-BE-4 | 공유 결과 저장/조회 (SDK + RLS) | DONE | 1-BE-2 | BE |
| 1-BE-5 | 동적 OG 태그 Edge Function | DONE | 1-BE-4 | BE |

### Sprint 1-AI: AI

| Task | 이름 | 상태 | 의존 | 담당 |
|---|---|---|---|---|
| 1-AI-1 | prompt-builder 구현 | DONE | 0-1 | AI |
| 1-AI-2 | 시스템 프롬프트 v1 + Ollama 수동 테스트 | DONE | 1-AI-1 | AI |
| 1-AI-3 | 응답 파싱 + 출력 가드레일 | DONE | 1-AI-1 | AI |
| 1-AI-4 | AI 테스트 인프라 (runner/guard/evaluator) | DONE | 1-AI-1, 1-AI-3 | AI |
| 1-AI-5 | test:ai:quick 실행 + 프롬프트 튜닝 | DONE | 1-AI-4 | AI |

### Sprint 2: 통합

| Task | 이름 | 상태 | 의존 | 담당 |
|---|---|---|---|---|
| 2-1 | BE에 prompt-builder 연결 | DONE | 1-BE-3, 1-AI-1 | BE+AI |
| 2-2 | FE에 실제 API 연결 | DONE | 2-1, 1-FE-2 | FE+BE |
| 2-3 | 공유 기능 E2E | DONE | 2-2, 1-BE-4, 1-BE-5 | FE+BE |
| 2-4 | 에지 케이스 통합 테스트 | DONE | 2-2 | 전체 |

### Sprint 3: 폴리싱 + 인프라

| Task | 이름 | 상태 | 의존 | 담당 |
|---|---|---|---|---|
| 3-1 | 광고 연동 (AdSense) | TODO | 2-2 | FE |
| 3-2 | 카드 선택 애니메이션 폴리싱 | TODO | 1-FE-1 | FE |
| 3-3 | 반응형 레이아웃 최종 검증 | TODO | 2-2 | FE |
| 3-4 | Vercel 배포 + Cloudflare Tunnel | IN_PROGRESS | 2-2 | Infra |
| 3-5 | GA4 이벤트 트래킹 | TODO | 3-4 | Infra |
| 3-6 | Sentry 에러 트래킹 | TODO | 2-2 | Infra+FE+BE |
| 3-7 | test:ai:full 실행 | TODO | 2-1, 1-AI-4 | AI |
| 3-8 | SEO 프리렌더 + 메타데이터 | TODO | 3-4 | FE+Infra |
| 3-9 | CI/CD + Git Hooks (CI만 추가, 훅은 남음) | IN_PROGRESS | 1-FE-1 | Infra |

---

## 병렬 실행 그룹

작업 순서 결정 시 참고. 같은 그룹 내 Task는 동시 착수 가능.

| 그룹 | Task | 선행 조건 |
|---|---|---|
| **A** | 0-1, 0-2, 1-FE-1, 1-BE-1 | 없음 |
| **B** | 0-3, 1-AI-1, 1-BE-2, 1-BE-3 | Group A |
| **C** | 1-FE-2, 1-FE-3, 1-AI-2, 1-AI-3, 1-BE-4 | Group B |
| **D** | 1-AI-4, 1-BE-5 | Group C |
| **E** | 2-1→2-2→2-3→2-4 (순차), 1-AI-5 | Group D |
| **F** | 3-1, 3-2, 3-3, 3-6 (병렬), 3-4→3-5→3-8 (순차), 3-7, 3-9 | Group E (3-9는 Group A) |

---

## 의존 관계 그래프

```
Sprint 0                Sprint 1                    Sprint 2        Sprint 3
─────────────────────────────────────────────────────────────────────────────

0-1 ─┬──→ 0-3 ──→ 1-FE-2 ──┐
     ├──→ 1-AI-1 ──┬→ 1-AI-2│                                      3-1
     │             ├→ 1-AI-3 ┤                                      3-2
     │             │    └→ 1-AI-4 → 1-AI-5              ┌──→ 3-4 → 3-5
     │             │              └────────────→ 3-7     │          3-6
     └──→ 1-BE-3 ──┘──→ 2-1 → 2-2 ──┬→ 2-3              │
                                     ├→ 2-4     ─────────┘          3-3
0-2 ─┬──→ 0-3                       │
     ├──→ 1-FE-2 ───────────────────┘
     └──→ 1-BE-3

1-FE-1 ──→ 1-FE-3

1-FE-1 ──→ 3-9

1-BE-1 ──→ 1-BE-2 ──→ 1-BE-4 ──→ 1-BE-5
     └──→ 1-BE-3                  └──→ 2-3

3-4 ──→ 3-5 ──→ 3-8
```

---

## 완료 이력

| 영역 | 내용 |
|---|---|
| 스펙 문서 | `docs/specs/` 전체 구조화 (01~07 + backlog + README) |
| 디자인 시스템 | `docs/design/stitch/design-system.md` |
| 공유 타입 | `packages/shared/src/types.ts` |
| 공유 데이터 | `packages/shared/src/data/` (themes, spreads, cards) + `data/tarot-cards.json` |
| API 계약 타입 | `packages/shared/src/api.ts` (InterpretRequest, SSEEvent, InterpretResult) |
| MSW 패키지 | `packages/msw-handler/` (createMock, server, browser, gateway, interpret mock) |
| FE 재구축 | `apps/web/` 처음부터 재구축 (라우팅, 페이지, 스토어, SSE 클라이언트, 테스트) |
| GTM | `index.html` GTM 스니펫 (`GTM-549LQWSC`), `.env.example` 업데이트 |
| 디자인 시안 | `docs/design/stitch/stitch_jeomhana_mvp_v2/` (7 페이지 HTML + 스크린샷) |
| 디자인 시스템 | `docs/design/stitch/design-system.md` (컬러, 타이포, 컴포넌트) |
| 이미지 자산 | 타로 카드 22장(`card_00~21.png`) + 뒷면(`card_back.png`), 마스코트 3종, 파비콘 |
| 핸드오프 디자인 가이드 | `docs/handoff/page-design-guide.md` (페이지별 시안↔코드 매핑) |
| prompt-builder | `packages/shared/src/prompts/` (system-prompt, v1-three-card, build-prompt, index) + 테스트 11건 |
| 응답 파싱+가드레일 | `packages/shared/src/prompts/` (parse-response, guard) + 테스트 7건 |
| AI 테스트 인프라 | `scripts/ai-test/` (runner, guard, scenarios, evaluator, report) + `pnpm test:ai:quick/full` |
| 프롬프트 튜닝 | 시스템 프롬프트 v1 + 출력 형식 강화 (섹션 헤더 준수, 길이 제한). 카드명 필수 언급 제약 제거 (UI에서 별도 표시) |
| AI 테스트 100% | test:ai:quick 25/25 통과 |
| Supabase 초기화 | CLI 2.98.2 + `supabase init` + 리모트 프로젝트 연결 (`aecasypyugpftkpvngvs`) |
| DB 마이그레이션 | `supabase/migrations/20260510000000_create_shared_readings.sql` → `supabase db push` 완료 |
| interpret Edge Function | `supabase/functions/interpret/index.ts` + `_shared/mod.ts` (packages/shared 파생) — 리모트 배포 완료 |
| 공유 서비스 | `apps/web/src/lib/supabase.ts` + `shareService.ts` (save/get shared readings) |
| OG 태그 Edge Function | `supabase/functions/og-image/index.ts` — 동적 OG meta + JS redirect |
| prompt-builder 연결 | `_shared/mod.ts`에 packages/shared 로직 완전 구현 (파생 복사+싱크 방식). interpret Edge Function이 실제 buildPrompt 사용 |
| FE 실제 API 연결 | sseClient.ts Authorization 헤더 추가, done 이벤트 InterpretResult JSON 파싱, 로컬 프록시(`scripts/local-proxy.mjs`) E2E 검증 완료 |
| Cloudflare Tunnel 설정 | cloudflared 설치, Named Tunnel `jeomhana` 시스템 데몬 등록, Quick Tunnel 방식으로 Ollama 외부 노출 확인 (`OLLAMA_ORIGINS=* OLLAMA_HOST=0.0.0.0:11434`). 도메인 미보유로 Public Hostname 미설정, Quick Tunnel 사용 중 |
| 모델 업그레이드 | gemma2:2b → gemma4:e4b (8B). 존댓말/심리적 공감 규칙 준수율 크게 향상. FE SSE 타임아웃 30초→90초로 조정 |
| 프롬프트 튜닝 v2 | 시스템 프롬프트에 심리적 공감 규칙 반영 (반말 금지 목록, 물음표 사용 금지, 양면 진술, 성찰 유도). packages/shared + local-proxy + Edge Function _shared/mod.ts 3곳 동기화 |
| 공유 기능 E2E | ResultPage 공유 버튼 + handleShare (saveSharedReading → clipboard/Web Share API), AppHeader share-reading CustomEvent 연동, SharedResultPage 전체 구현 (카드/요약/해석 렌더링 + CTA). Supabase DB insert/select E2E 검증 완료 |
| 에지 케이스 통합 테스트 | sseClient (11건: 청크 분할, 재시도, 타임아웃, 에러 이벤트, 비정상 JSON), useHistoryStore (8건: 용량 초과, 최신순 정렬, 중복 ID), parseSections (8건: 마크다운 파싱 에지 케이스), storageAdapter (6건: 암복호화, 손상 데이터). 총 62건 테스트 전체 통과 |
| 결과 화면 훅 순서 수정 (2026-12-13) | `ResultPage.tsx`의 `handleShare`(useCallback)와 share-reading 리스너(useEffect)를 로딩/에러 조기 return 위로 옮김. 공유 기능 커밋(e167059) 뒤 로딩이 끝나면 "Rendered fewer hooks than expected"로 빈 화면이 되던 출시 블로커. 회귀 테스트 `ResultPage.test.tsx` 2건 추가(수정 전 코드에서 실패 확인). 총 64건 통과, 린트 오류 0건 |
| 손상 저장 데이터 처리 수정 (2026-12-13) | `storageAdapter.ts`가 손상된 암호문을 복호화한 결과가 JSON이 아니면 항목을 지우고 `null`을 돌려준다. crypto-js가 잘못된 암호문에 무작위 salt를 써서 예외 또는 쓰레기 문자열이 무작위로 나와, 기존 테스트가 약 10회 중 1회 실패하던 문제. 테스트를 50회 반복 검사로 바꿈 |
| 비즈니스 모델 v1 (2026-12-13) | `docs/specs/08-business-model.md` 추가. 해석 생성 방식 D-v1(카드별 해석은 정적, 종합 조언만 LLM, 15초 대체), 단위 경제(저가 API 기준 손익분기 월 약 1,200방문, 가정 포함), 차별점, 광고 정책 v1, 계측 이벤트 8개. AI-orchestrator 에이전트 회의와 대표 결정 |
| 계측과 광고 빈도 기반 (2026-12-14) | `apps/web/src/lib/analytics.ts`(`track()`이 GTM `dataLayer`에 익명 방문자 id, 세션 id, 앱 버전과 함께 push), `apps/web/src/lib/adPolicy.ts`(전면 광고는 세션 해석 순번 2, 5, 8…, `nextReadingIndex`). 테스트 먼저 작성 후 구현. 화면 연결은 다음 단계. 총 69건 통과 |
| 정적 해석과 광고 자리 (2026-12-14) | `apps/web/src/lib/staticReading.ts`(`buildStaticPosition`: 카드, 방향, 위치, 카테고리 → 위치별 문장, `buildStaticSummary`: 흐름 요약. D-v1 즉시 층의 첫 문장 틀), `components/ads/InterstitialSlot.tsx`(닫기 버튼 즉시 표시), `components/ads/BannerSlot.tsx`. 실제 광고 SDK 없음. 화면 연결은 다음 단계. 총 80건 통과 |
| 광고와 계측 화면 연결 (2026-12-14) | `ReadingPage`의 '점 보기'가 세션 해석 순번으로 전면 광고 여부를 정하고 `view_result_click`, `ad_interstitial`(shown, reason: shown, first_reading, frequency)을 기록한 뒤 결과로 이동(`state.interstitial`). `ResultPage`는 로딩과 결과 위에 전면 광고를 덮어 해석 수신을 막지 않고, 기존 'Ad Space' 자리를 `BannerSlot`으로 바꾸고, `result_view`를 한 번 기록(`from_store`는 저장된 결과를 열었을 때만 true). 테스트 `ReadingPage.ads.test.tsx` 3건, `ResultPage.ads.test.tsx` 3건. 총 86건 통과 |
| 요약 프롬프트 모드 (2026-12-14) | D-v1 2단계 계약(`docs/specs/08-business-model.md` 8장) 1차. `InterpretRequest`, `ReadingRequest`에 `mode?: "full" \| "summary"`, `SUMMARY_FORMAT`(`### 종합 조언`, `### 한줄 요약`만), `buildPrompt`가 summary면 요약 형식 사용. Edge Function `interpret`와 `scripts/local-proxy.mjs`가 `mode`를 받는다. 응답 형식은 그대로. 실측(gemma4:12b, 이 장비, 같은 카드): summary 첫 조각 3.9초, 전체 16.4초, 466자, 형식 준수 / full 4.0초, 22.5초, 854자. 화면 연결은 다음 단계. 총 91건 통과 |
| 종합 조언 스트림 훅 (2026-12-14) | `apps/web/src/hooks/useSummaryStream.ts`: summary 모드로 요청, 15초 안에 첫 조각이 없거나 오류, 빈 응답이면 정적 문구로 대체하고 늦은 응답은 버린다. `summary_ready { source, latency_ms }` 한 번 기록. 매 렌더 새 배열을 넘겨도 요청은 한 번. 테스트 8건. 화면 연결은 다음 단계. 총 99건 통과 |
| D-v1 결과 화면 (2026-12-14) | `ResultPage`: 카드별 해석은 `buildStaticPosition`으로 첫 렌더에 바로, '종합 조언'은 따로 늘 보이는 영역(`aria-live`)에서 `useSummaryStream`으로 스트리밍, 15초나 실패 시 `buildStaticSummary`, `buildStaticOneLiner`로 대체. 전체 화면 로딩과 오류 화면 제거. 저장, 공유는 기존 4섹션 형식 유지. 결과 화면이 열릴 때 읽기 상태를 복사(카드 선택 화면이 떠나며 저장소를 비워 화면이 비던 문제, Chrome 검증에서 발견). 한 줄 요약 자리를 미리 잡아 완료 시 화면이 밀리지 않게 함. Chrome 검증: 정적 해석 9ms, LLM 종합 조언 2.7초, 20초 지연 시 15.0초에 대체, 기록 저장과 다시 열기, 광고 동작 유지. 총 106건 통과 |
| 기록 화면 빈 상태 수정 (2026-12-14) | `HistoryPage`가 기록이 있어도 "여기는 아직 비어있어요." 안내를 함께 보여 주던 문제. 기록이 없을 때만 보이게 함(Chrome 검증에서 발견). 테스트 `HistoryPage.test.tsx` 2건. 총 108건 통과 |
| 서빙 설정 정리 (2026-12-14) | 출시 서빙 결정(스펙 08 9장). 모델 이름을 `LLM_MODEL` 하나로(기본 `gemma4:12b`, Edge Function과 `local-proxy` 공통). `validateResponse(raw, mode)`로 summary 모드 검사. Edge Function 사본 `_shared/mod.ts`에 summary 모드 동기화(배포본이 summary를 몰랐음) + 어긋남 테스트 `edgeSync.test.ts`. 결과 캐시는 v1에 넣지 않음. 총 114건 통과 |
| 카드 섞기 수정 (2026-12-14) | 카드 선택 화면이 카드를 섞지 않아 같은 자리는 늘 같은 카드였고, 버튼 이름이 카드 이름을 알려 줬다(외부 자문 리뷰에서 발견). 방문마다 한 번 섞고(`shuffled`, Fisher-Yates) 버튼 이름은 'n번째 카드 선택'. 테스트 `ReadingPage.shuffle.test.tsx` 3건. 총 117건 통과 |
| 정적 문장 품질 수정 (2026-12-14) | QA 감사(`docs/renewal/2026-12-14/11-qa-quality.md`) 결과: 역방향 카드에 정방향 맥락 힌트가 붙던 문제(카드 데이터의 힌트는 정방향 전용)는 역방향이면 힌트를 빼서 해결. 괄호 안 쉼표에서 힌트가 잘리던 문제 수정. 역방향 키워드를 '마음을 두어 보세요'로 권하던 대체 문구를 '조심스럽게 살펴보세요'로. 총 120건 통과 |
| 카드 이미지 경량화 (2026-12-14) | 카드 23장을 PNG(848x1264, 합계 27.4 MB)에서 WebP(360x537, 품질 82, 합계 586 kB)로 바꿈. `scripts/build-card-images.mjs`(sharp, 루트 devDependency)가 `docs/design/stitch/cards/*.png` 원본에서 `apps/web/src/assets/cards/*.webp`를 다시 만든다. 카드 `<img>`에 `decoding="async"`, 기록 화면 썸네일에 `loading="lazy"`. 테스트 `cardImages.test.ts` 2건(구현 전 실패 확인). Chrome 검증(같은 카드 3장 + 뒷면): 카드 이미지 전송 4,833,469 B → 76,278 B. 브랜치 단독 122건 통과 |
| `interpret` 입력 검사, 남용 방지 (2026-12-14) | 아키텍처, 백엔드, 인프라 조사(`docs/renewal/2026-12-14-rejected-cases.md`)가 짚은 구멍. `supabase/functions/_shared/guard.ts`에 순수 함수로: 요청 검사(알려진 테마, 서로 다른 카드 3장 0~21, 위치 0~2, 방향 boolean, 모드 `full`/`summary`), `ALLOWED_ORIGINS` 출처 목록(비우면 localhost만, `*` 제거), 상류 제한 시간 `LLM_TIMEOUT_MS`(기본 20초), 출력 상한 `num_predict`, IP당 토큰 버킷(인스턴스별). Edge Function과 `local-proxy`(포트 `PORT` 지정 가능)가 같은 파일을 쓴다. 500 응답에서 내부 메시지 제거, 클라이언트가 끊으면 상류도 중단. Deno가 없어 Edge Function은 실행 검증 못 함. Chrome 검증: 정상 해석 요청 수락, 15초 대체 동작, 카드 2장과 중복 카드 400. 테스트 `interpretGuard.test.ts` 30건. 브랜치 단독 150건 통과 |
| 약관, 처리방침 앱 안 페이지 (2026-12-14) | 홈 하단 링크가 빈 `https://notion.so`였던 것을 앱 안 `/terms`, `/privacy`로. 처리방침을 코드에 맞춰 고침(광고 식별자 삭제, 기기 저장 데이터는 암호화로 보호되지 않는다고 명시, AI 해석에 보내는 값과 공유 30일 저장 기재). 법률 검토 전 초안 표시와 빈칸 유지. 홈 하단과 결과 화면에 "재미로 보는 서비스이며, 종합 조언은 AI가 생성합니다." 고지. 원문은 `apps/web/src/pages/legal/`, `docs/legal/`은 근거표. 테스트 7건, 브랜치 단독 127건 통과 |
| 깨진 약속 수정 (2026-12-14) | QA 직접 사용(`docs/renewal/2026-12-14/27-qa-handson.md`)에서 찾은 신뢰 결함. (1) '오늘의 타로' 설명 "카드 한 장"을 실제 3장 스프레드에 맞게 "세 장의 카드로 읽는 오늘의 흐름"으로(공용 데이터와 Edge Function 사본, 어긋남 테스트 `themeCopy.test.ts`). (2) 종합 조언이 정적 대체일 때 "지금은 기본 해석을 보여 드려요" 표시(`summary_ready { source: fallback }`는 기존대로). (3) 실제 광고가 없으면 전면, 배너, 홈 광고 자리를 그리지 않음(`HAS_AD_CONTENT`, 빈도와 계측은 유지). (4) 화면을 옮기면 맨 위에서 시작(`AppLayout`). 브랜치 단독 129건 통과. 위 네 브랜치를 합친 `integration/loop3-fixes` 기준 총 168건 통과 |
| 출시 전 안전, 개인정보, 안정성 보완 (2026-12-15) | 위기 표현 중단과 안내, 돈과 건강과 법률 고민의 결론 제외, 출력 문장 검사, 공유 조회 제한, 처리방침 정정, 끊긴 응답 처리, 계측 이벤트 4개, 로컬 프록시 사본 제거, CI. 상세: [sprint-4-hardening.md](./handoff/sprint-4-hardening.md). 총 360건 통과. 마이그레이션과 Edge Function은 운영 적용 전 |

---

## 싱크 규칙

| 규칙 | 설명 |
|---|---|
| **계약 변경 시 전 트랙 공유** | `packages/shared/` 타입·API 계약 변경 → 스펙 문서 즉시 갱신 |
| **Sprint 경계에서 통합 테스트** | Sprint 1 완료 후 반드시 Sprint 2 통합 수행 |
| **MSW mock = API 계약의 거울** | FE mock 응답 = BE 실제 응답 포맷. 계약 변경 시 mock도 갱신 |
| **prompt-builder 단일 소스** | BE(Edge Function)와 AI(테스트)가 동일 소스 사용. 복사본 금지 |
| **문서 최신화** | Task 완료 시 관련 `docs/` 문서 변경 여부 확인 + 반영 |
