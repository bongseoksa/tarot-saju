# 10. 프론트엔드: 성장 경로 점검 (검색, 공유, 성능, 접근성, 재방문)

작성: 프론트엔드 부서(리더 프론트엔드 시니어, 화면 구조, 성능, 접근성 담당). 기준 2026-12-14, `master` `0b7729e`. 실제 스택은 React 19 + Vite 6 SPA + react-router 7(라이브러리 모드). Next.js가 아니다.
오케스트레이터 산출물: `AI-orchestrator/output/meetings/`의 2026-12-14 점하나 파일 4건은 D-v1 결과 화면, LLM 서빙 안건이다. 이 주제(성장 경로)를 다룬 파일은 아직 없어 교차 검토는 하지 못했다.

## 요약

광고와 공유로 크는 서비스인데, 지금 웹앱은 검색에도 공유에도 거의 잡히지 않는다.

1. 검색: 모든 주소가 같은 빈 HTML(`<div id="root">`)과 제목 하나를 돌려준다. description, canonical, favicon, `robots.txt`, `sitemap.xml`이 없다(`apps/web/index.html:1-30`, `public/` 폴더 자체가 없음). 색인할 만한 콘텐츠 페이지(카드 의미, 테마 소개)도 없다.
2. 공유(핵심 바이럴 고리): 공유 링크는 `/shared/<id>`(`ResultPage.tsx:116`)인데 이 주소의 HTML에 OG 태그가 없어 카카오톡 미리보기는 "점하나 — AI 타로" 제목만 나오고 이미지, 설명이 없다. 동적 OG용 `supabase/functions/og-image`는 있지만 어디서도 연결되지 않았고, `og:image`가 없으며, Supabase 기본 도메인은 HTML 응답을 막는다. 카카오 SDK 공유는 없다(백로그 P0로만 존재).
3. 성능: JS 588 kB(gzip 181 kB) 한 덩어리. 그 안에서 Supabase SDK가 공유 저장 1곳에만 쓰이고, `crypto-js`는 코드에 박힌 키로 기록을 "암호화"한다. 카드 PNG가 장당 0.9~1.6 MB(848x1264)인데 64x96으로 표시된다. 폰트는 Pretendard 4굵기 약 3.1 MB + Material Symbols 약 1.1 MB. 첫 방문 한 번(홈→카드 선택→결과)에 약 9~10 MB를 받는다.
4. 제품 결함 발견: 카드 선택 격자가 섞이지 않는다. 같은 자리를 누르면 늘 같은 카드다(`ReadingPage.tsx:104-116`, 셔플 코드 없음). 스크린리더에는 뒤집힌 카드의 이름이 읽힌다. 공유 결과의 신뢰를 무너뜨리는 문제라 최우선으로 고친다(작성 시점 작업 트리에 덱 섞기, 라벨 수정이 커밋 전 상태로 진행 중: `ReadingPage.tsx`, `cardUtils.ts`의 `shuffled`).
5. 재방문: manifest, 서비스 워커, 아이콘, `theme-color`가 없다. 홈 화면 추가, 웹 푸시(오늘의 카드)는 아직 불가.

권고: 스택은 유지(React 19, Vite, Tailwind 4, zustand)하고 react-router 7을 프레임워크 모드로 올려 홈, 테마 11개, 카드 22장 페이지를 빌드 시 미리 렌더링하고, `/s/:id` 공유 페이지만 호스트 엣지에서 OG를 넣는다. 카카오 공유 + 동적 OG 이미지를 붙인다. 이미지, 폰트, 번들 정리로 첫 방문 전송량을 1 MB 안팎으로 줄인다(추정). 1인 기준 P0 약 7일, P1 약 7일, P2 약 3~6일.

---

## 1. 검색 노출 (SEO)

### 현재 사실

| 항목 | 상태 | 근거 |
|---|---|---|
| 렌더링 | 순수 CSR. 서버가 주는 HTML은 빈 `#root` | `apps/web/index.html:27`, `src/main.tsx:7-13` |
| 페이지별 제목, 설명 | 전 페이지 `<title>점하나 — AI 타로</title>` 하나. meta description 없음. JS로 제목을 바꾸는 코드도 없음 | `index.html:6`, `grep document.title` 결과 없음 |
| canonical, OG, favicon, `theme-color` | 없음 | `index.html` 전체 |
| `robots.txt`, `sitemap.xml` | 없음. `apps/web/public/` 폴더가 없다 | `ls apps/web` |
| 라우트 | `/`, `/reading/:themeId`, `/result/:resultId`, `/history`, `/shared/:shareId`, 그 밖은 `/`로 이동 | `src/App.tsx:11-18` |
| 404 처리 | 없는 주소를 홈으로 돌려 200 응답이 된다. Google은 이것을 soft 404로 본다 | `App.tsx:18` |
| 호스팅 딥링크 | Vercel 예정이나 `vercel.json` 없음. Vercel 문서상 Vite SPA는 rewrite 없이 딥링크가 동작하지 않는다 | 저장소에 `vercel.json` 없음, `docs/specs/06-infra-spec.md:7-18`, `docs/PROGRESS.md:79`(배포 IN_PROGRESS) |
| 링크 구조 | 홈의 테마 목록은 `<Link>`(실제 `<a href>`)라 크롤러가 따라갈 수 있다 | `HomePage.tsx:38-40, 91-93` |

### 판단

- 색인할 내용이 거의 없다. 홈 + 카드 고르기 화면 11개(테마만 다르고 내용은 같은 카드 뒷면 22장)뿐이다. `/result/:id`는 브라우저 localStorage에만 있어 다른 기기에서 열면 빈 화면이고, `/shared/:id`는 개인 결과이고 30일 뒤 만료된다(`supabase/migrations/20260510000000_create_shared_readings.sql:10`). 두 곳 모두 색인 대상이 아니다(`noindex`).
- 검색 유입을 원한다면 색인용 페이지를 새로 만들어야 한다. 이미 데이터가 있다: 카드 22장 정의(`packages/shared/data/tarot-cards.json`), 위치별 정적 해석(`apps/web/src/lib/staticReading.ts`), 테마 11개(`packages/shared/src/data/themes.ts`). "타로 카드 의미 바보", "연애운 타로" 같은 검색어를 받는 카드 의미 22쪽, 테마 소개 11쪽이 1차 후보다. 실제 검색량은 확인하지 않았다(가정).
- 렌더링 방식: Google은 JS를 실행해 색인하지만 렌더링 대기열을 거치고, "모든 봇이 JS를 실행하지는 않는다"며 서버 렌더링이나 미리 렌더링을 권한다. 동적 렌더링(봇에게만 다른 HTML)은 2024년 2월부터 "권장하지 않는 임시방편"으로 표현이 바뀌었다. 네이버의 JS 렌더링 지원 범위는 공식 문서를 찾지 못했다(확인 필요). 그래서 검색 대상 페이지는 HTML에 본문, 제목, 설명이 들어 있도록 빌드 시 미리 렌더링한다.

## 2. 공유 (주요 바이럴 고리)

### 현재 흐름 (코드 기준)

1. 결과 화면 "공유하기" 또는 헤더 공유 아이콘(`AppHeader.tsx:49-57` → `ResultPage.tsx:132-136`)
2. 누를 때마다 `shared_readings`에 새 행을 넣는다(`ResultPage.tsx:109-115`, `shareService.ts:16-37`). 백로그 스펙의 "shareId 재사용"(`docs/specs/backlog.md:86-87`)은 구현되지 않았다.
3. 링크는 `${window.location.origin}/shared/${shareId}`(`ResultPage.tsx:116`). `navigator.share`가 있으면 시스템 공유 시트(제목 "점하나 - 테마명", 본문 한 줄 요약), 없으면 클립보드 복사(`ResultPage.tsx:117-123`).
4. 스트리밍이 끝나야 공유 버튼이 켜진다(`ResultPage.tsx:289`). 최악 15초.

### 받는 사람이 보는 것

- 카카오톡 미리보기: 카카오 스크랩 봇(`facebookexternalhit/1.1; kakaotalk-scrap/1.0`)은 받은 HTML의 OG 태그를 읽는다. 지금 HTML에는 OG가 없어 `<title>`만 쓰이거나 미리보기가 비어 보일 가능성이 크다(실기 확인은 배포 뒤 공유 디버거로 해야 한다). 이미지 없음, 설명 없음, 어떤 테마 결과인지도 안 보인다.
- `supabase/functions/og-image/index.ts`는 테마명, 요약으로 OG를 만들고 JS로 앱에 넘기는 함수지만 (a) 공유 링크가 이 함수를 가리키지 않고 (b) `og:image`가 없고(`:44-50`) (c) 기본값이 아직 없는 `jeomhana.vercel.app`(`:10`)이고 (d) Supabase는 커스텀 도메인 없이 Edge Function의 HTML 응답을 허용하지 않는다(Supabase changelog). 지금 구조로는 쓸 수 없다.
- 링크를 열면: 앱 JS 181 kB(gzip)를 받고 나서 Supabase를 조회하는 동안 "결과를 불러오는 중이에요"(`SharedResultPage.tsx:41-50`). 이후 카드 3장, 한 줄 요약, 접힌 해석(첫 칸만 열림), CTA "나도 점 하나 찍어볼까?"는 홈으로 간다(`:161-167`). 같은 테마로 바로 뽑게 하지 않아 한 단계 손해다.
- 헤더의 뒤로 가기(`AppHeader.tsx:24-31`, `navigate(-1)`)는 카톡에서 막 들어온 사람에게는 갈 곳이 없다.
- 30일이 지나면 "결과를 찾을 수 없어요"(`SharedResultPage.tsx:52-64`). 단톡방에 남은 옛 링크가 모두 막다른 길이 된다.

### 공유 이미지

없다. 백로그 스펙은 카드 3장 합성 1200x630을 적었다(`backlog.md:77`). 카카오 스크랩은 800x400(2:1)에 맞춰 스마트 크롭하고, JPG, PNG만 받는다(Kakao DevTalk 점검 목록). OG 캐시는 1시간, 썸네일 캐시는 100일이라 이미지 주소에 버전을 넣어야 한다(DevTalk 답변).

### 개선 방향

- 공유 주소를 짧게 `/s/<id>`로 바꾸고, 호스트 엣지(Vercel 함수 또는 Cloudflare Pages Functions)에서 이 경로만 받아 `index.html`에 `og:title`(예: "연애운 결과가 도착했어요"), `og:description`(한 줄 요약), `og:image`, `og:url`, `robots noindex`를 끼워 넣는다. 본문은 그대로 SPA가 그린다.
- OG 이미지: `/og/<id>.png`를 엣지에서 satori 계열로 만든다(카드 3장 + 테마명 + 한 줄 요약, 1200x630, 가운데 800x400 안전 영역). 카드 조합은 22x21x20x8 정도라 결과별 캐시가 잘 맞는다.
- 카카오: JS SDK `Kakao.Share.sendDefault()` + feed 템플릿(제목, 설명, `imageUrl`, `link.mobileWebUrl/webUrl`, 버튼 2개 "결과 보기", "나도 뽑기")으로 결과 화면에 "카카오톡 공유" 1순위 버튼을 둔다. 실패, 미지원이면 `navigator.share`, 그다음 링크 복사. JS 키, 앱 도메인 등록이 필요하므로 도메인 확정이 먼저다(Kakao 문서). SDK는 공유 버튼을 누를 때 늦게 불러온다.
- 받는 쪽 화면: 첫 화면에 카드 3장과 한 줄 요약, 그 바로 아래 "나도 이 테마로 뽑기"(`/reading/<theme_id>`)를 둔다. 뒤로 가기 대신 로고. 만료 뒤에는 오류 대신 같은 테마 소개 + 뽑기 버튼으로 연결(또는 만료를 없앤다, 백엔드와 합의).
- 계측: `share_click{method}`, `share_success`, `shared_view`, `shared_cta_click`을 넣고 공유 링크에 `utm_source=kakao&utm_medium=share`를 붙여 바이럴 계수(공유 1건당 신규 방문)를 잰다. 지금은 `result_view`, `view_result_click`, `ad_interstitial`뿐이다(`ResultPage.tsx:163`, `ReadingPage.tsx:45-50`).

## 3. 성능

### 빌드 결과 (`pnpm build`, 2026-12-14 실행)

| 파일 | 크기 | gzip |
|---|---|---|
| `index-*.js` (전체 앱, 1개 청크) | 588.23 kB | 180.91 kB |
| `index-*.css` | 21.73 kB | 4.93 kB |
| 카드 PNG 23장(앞면 22 + 뒷면) | 장당 938 kB~1,616 kB, 합계 약 26 MB | PNG라 효과 없음 |
| 마스코트 PNG 3장 (1024x1024) | 660 kB, 672 kB, 1.8 MB(폴더 합계) | |

빌드는 "Some chunks are larger than 500 kB" 경고를 낸다.

JS 구성(소스맵 원본 기준 비율, 압축 후 비율과 다를 수 있음): `react-dom` 26%, Supabase 계열(auth-js, postgrest, storage, realtime, phoenix 등) 약 38%, `react-router` 17%, `crypto-js` 11%, 나머지 앱 코드와 데이터.

- Supabase SDK는 공유 저장, 조회 2곳에만 쓰인다(`src/lib/supabase.ts`, `shareService.ts`). 해석 호출은 이미 `fetch`로 한다(`hooks/useSummaryStream.ts:102`). PostgREST를 `fetch`로 부르면 SDK 전체가 빠진다. 또 `supabase.ts:6-8`은 환경변수가 없으면 모듈 로드 시 예외를 던져 앱 전체가 죽는다.
- `crypto-js` + `lz-string`은 기록 저장용인데 키가 코드에 박혀 있다(`utils/storageUtil.ts:4`). 보안 효과는 없고 11%를 차지한다.
- `framer-motion`은 `package.json`에 있지만 코드에서 쓰지 않는다(빌드에는 안 들어감, 의존성 정리 대상).
- 위 둘을 빼면 gzip JS는 약 100 kB 안팎으로 줄 것으로 본다(추정, 실측 아님).

### 이미지

- 카드는 `src/assets/cards/*.png`를 `import.meta.glob(..., { eager: true })`로 묶어 해시 URL로 낸다(`utils/cardUtils.ts:12-15`). CDN, 리사이즈, WebP/AVIF, `srcset`, `width/height`, `loading="lazy"` 모두 없다.
- 표시 크기는 64x96(`ResultPage.tsx:180`), 80x112(`ReadingPage.tsx:75`), 격자 한 칸 약 80px 폭. 원본은 848x1264. 시험 삼아 `card_00.png`를 400px 폭 JPEG(품질 70)로 줄이니 1,450 kB → 28.7 kB(약 50분의 1)였다. WebP/AVIF면 더 작다.
- 마스코트 1024x1024 PNG 660 kB를 헤더 28px(`AppHeader.tsx:20`), 홈 144px(`HomePage.tsx:27-28`)에 쓴다. 모든 페이지에 걸린다.

### 폰트, 외부 스크립트

- Pretendard `static/pretendard.css`(`index.html:15-18`)는 굵기별 전체 한글 woff2를 쓴다. 코드가 쓰는 굵기 4개(400, 500, 600, 700) 실측 765~791 kB씩, 합계 약 3.1 MB. 동적 서브셋 CSS(`pretendard-dynamic-subset.css`)를 쓰면 화면에 나온 글자 조각만 받는다.
- Material Symbols 가변 폰트(`index.html:19-22`) 약 1.1 MB(iOS UA 실측). 실제로 쓰는 아이콘은 약 15개. 인라인 SVG로 바꾸면 수 kB. 또 아이콘 폰트는 로드 전 "arrow_back" 같은 글자가 잠깐 보인다.
- GTM은 `<head>`에서 비동기 로드(`index.html:8-13`). AdSense가 붙으면 추가 비용이 생긴다(광고 SDK는 아직 자리만 있음, `components/ads/BannerSlot.tsx:1-5`).

### 모바일 첫 방문 비용 (추정)

| 단계 | 받는 것 | 대략 |
|---|---|---|
| 홈 | JS 181 kB + CSS 5 kB + Pretendard 약 3.1 MB + Material Symbols 약 1.1 MB + 마스코트 660 kB + GTM | 약 5.1 MB |
| 카드 선택 | 카드 뒷면 1.07 MB(22칸 같은 파일), 고른 카드 앞면 3장 약 3.5 MB(슬롯에 앞면 표시, `ReadingPage.tsx:81-86`) | 약 4.6 MB |
| 결과 | 같은 카드(캐시), 광고 | 약 0 |
| 합계 | | 약 9~10 MB |

Lighthouse 모바일 기본 조건(약 1.6 Mbps, 가정)으로 홈만 30초 가까이, LTE 실사용(10 Mbps 가정)으로도 전송만 약 8초다. 글자는 `font-display: swap`으로 먼저 뜨지만 LCP 후보인 마스코트(660 kB)가 늦다. 카톡 인앱 브라우저로 들어오는 공유 수신자가 가장 큰 피해자다. 목표는 첫 화면 300 kB 이하, 첫 세션 1 MB 안팎(추정 가능 수준: JS 100 kB + 폰트 서브셋 수백 kB + 카드 썸네일 수십 kB).

CLS: 배너 자리는 높이를 미리 잡았고(`BannerSlot.tsx:10`, `h-16`), 한 줄 요약도 자리를 잡는다(`ResultPage.tsx:218-220`). 좋다. 이미지에 크기 속성이 없지만 부모 상자가 고정 크기라 문제는 작다.

## 4. 접근성, 모바일 레이아웃

| 문제 | 근거 | 조치 |
|---|---|---|
| 뒤집힌 카드 버튼의 `aria-label`이 카드 이름("바보 카드 선택")을 읽어 준다. 격자가 고정 순서라 화면을 보는 사람도 자리만 외우면 같은 카드가 나온다 | `ReadingPage.tsx:104-116`, 셔플 코드 없음(`grep shuffle` 결과 없음), 뒤집힘만 무작위(`cardUtils.ts:8-10`) | 세션마다 덱 섞기, 라벨은 "n번째 카드" |
| 아이콘 폰트 글자를 스크린리더가 읽는다("auto_awesome", "expand_more") | `ResultPage.tsx:221, 241-243`, `SharedResultPage.tsx:55, 124, 143, 166`, `HomePage.tsx:43` | `aria-hidden` 또는 SVG 교체 |
| 아코디언 버튼에 `aria-expanded`, `aria-controls` 없음 | `ResultPage.tsx:236-244`, `SharedResultPage.tsx:138-146` | 추가 |
| 카테고리 칩에 선택 상태(`aria-pressed`) 없음 | `HomePage.tsx:58-80` | 추가 |
| 전면 광고 대화상자에 `aria-modal`, 포커스 가두기 없음(닫기 버튼 즉시 포커스는 좋음) | `components/ads/InterstitialSlot.tsx:8-22` | 추가 |
| 홈 밖 페이지에 `h1`이 없다(테마명이 `h2`) | `AppHeader.tsx:21, 34` | 페이지마다 `h1` 하나 |
| 대비: 대부분 4.5:1 이상(보조 글자 #6B6078 on #FEF7FF 5.59). 스트리밍 자리 표시 글자(50% 투명)는 약 2.3:1 | `index.css:3-50`, `ResultPage.tsx:223` | 자리 표시 색 조정 |
| 10px 배지 글자 | `ResultPage.tsx:191`, `SharedResultPage.tsx:107` | 12px 이상 |
| 공유 수신 화면의 뒤로 가기 버튼이 갈 곳 없음 | `AppHeader.tsx:24-31` | 이력 없으면 홈 링크 |
| 푸터 약관, 개인정보 링크가 `https://notion.so` 자리 표시, 연도 2024 | `HomePage.tsx:133-140` | 실제 문서 연결. 광고 심사에도 필요 |

모바일 레이아웃: `max-w-screen-sm` 한 칸, `min-h-dvh`, 하단 고정 버튼(`ResultPage.tsx:286`, `ReadingPage.tsx:137`). 확대 금지가 없어 좋다(`index.html:5`). 홈 화면 앱으로 띄울 때를 대비해 `viewport-fit=cover`와 하단 버튼의 `env(safe-area-inset-bottom)` 여백이 필요하다. 카드 격자 4열에 22장이면 6줄이라 360px 폭 기기에서 고정 버튼이 마지막 줄을 가린다(`pb-24`로 여백은 있음).

## 5. 재방문: PWA, 알림

- 지금: manifest, 서비스 워커, 앱 아이콘, `apple-touch-icon`, `theme-color` 모두 없다. 기록은 localStorage뿐이라 브라우저를 바꾸면 사라진다(`stores/useHistoryStore.ts`).
- 가능한 것:
  - 홈 화면 추가: manifest + 아이콘 + 간단한 서비스 워커(정적 자원 캐시). iOS 26부터는 manifest가 없어도 홈 화면 추가 시 웹앱으로 열리지만, 아이콘과 이름은 우리가 정해야 한다.
  - 웹 푸시 "오늘의 카드": Android Chrome은 바로 가능. iOS는 홈 화면에 추가한 웹앱에서, 사용자 동작에 대한 응답으로만 권한을 요청할 수 있다(iOS 16.4+, WebKit). 즉 iOS 사용자는 "홈 화면에 추가 → 알림 켜기" 두 단계를 넘어야 해 도달률이 낮다(가정). 백엔드(VAPID 키, 구독 저장, 매일 발송 스케줄)가 필요하다.
  - 카카오 채널 친구 + 메시지는 국내 재방문 채널로 더 강할 수 있으나 사업자, 비용 조건이 있어 마케팅, 백엔드 부서 판단으로 넘긴다.
- 프론트 권고: P2로 manifest와 설치 안내(두 번째 방문 이후, 결과 화면 아래 한 줄)를 먼저 하고, 웹 푸시는 "오늘의 카드" 같은 매일 돌아올 이유가 기획에서 확정된 뒤 붙인다.

## 6. 리뉴얼 프론트엔드 계획

### 유지

- React 19, Vite, Tailwind 4, zustand, react-router 7. 디자인 토큰(`index.css` `@theme`), 결과 화면 D-v1 구조(정적 해석 즉시 + 종합 조언 스트리밍, `aria-live`), 광고 자리의 높이 예약, 전면 광고 즉시 닫기, GTM `track()` 단일 창구, 테스트 114건.

### 바꿈

1. 렌더링: react-router 7을 프레임워크 모드(Vite 플러그인)로 올린다. 같은 라이브러리라 페이지 코드 대부분이 그대로 간다. `prerender`로 `/`, `/t/<테마>` 11쪽, `/cards/<카드>` 22쪽을 빌드 시 HTML로 만들고, 라우트별 `meta`로 제목, 설명, OG, canonical을 넣는다. 나머지(카드 선택, 결과, 기록)는 SPA 대체 HTML로 둔다. Next.js 전환은 얻는 것 대비 비용이 커서 하지 않는다.
2. 공유 페이지: `/s/<id>`만 호스트 엣지 함수에서 OG를 주입하고 OG 이미지를 만든다(프레임워크 모드 SSR을 이 경로에만 써도 된다). Supabase Edge Function으로 HTML을 내는 방식은 버린다.
3. 카카오 공유 SDK, 받는 쪽 화면 재구성, 공유 계측.
4. 자원: 카드, 마스코트를 빌드 단계에서 WebP/AVIF 두 크기(썸네일 약 160px, 상세 약 480px)로 만들고 `srcset`, 크기 속성, 지연 로드. 폰트는 Pretendard 동적 서브셋, 아이콘은 SVG.
5. 번들: Supabase SDK 제거(`fetch`), `crypto-js`, `lz-string` 제거(가짜 암호화 대신 평문 JSON, 민감하면 저장 자체를 줄임), 라우트별 코드 분할.
6. 카드 덱 섞기와 접근성 정리, 404 페이지와 `noindex` 규칙(`/s/*`, `/result/*`, `/history`).

### 순서와 공수 (1인, 일 단위, 추정)

| 순위 | 할 일 | 공수 | 선행 |
|---|---|---|---|
| P0-1 | 카드 덱 섞기 + 카드 이름 라벨 제거(제품 신뢰 결함). 작업 트리에서 진행 중, 커밋, 검증만 남음 | 0.5 | 없음 |
| P0-2 | 도메인, 호스팅 확정 + rewrite, favicon, 기본 meta, `robots.txt`, `noindex`, 404 | 0.5 | 도메인 구매(대표 결정) |
| P0-3 | 이미지 파이프라인(카드, 마스코트 WebP/AVIF, `srcset`) | 1 | 없음 |
| P0-4 | 폰트 서브셋 + 아이콘 SVG 교체 | 1 | 없음 |
| P0-5 | Supabase SDK, `crypto-js` 제거, 코드 분할 | 1 | 기록 마이그레이션 방침 |
| P0-6 | 공유: `/s/<id>` 엣지 OG 주입 + OG 이미지 + 카카오 `sendDefault` + 받는 쪽 화면 + 공유 계측 | 3 | P0-2, 카카오 앱 등록 |
| P1-1 | react-router 프레임워크 모드 전환 + 미리 렌더링 + 라우트별 meta, sitemap | 3 | P0-2 |
| P1-2 | 카드 의미 22쪽, 테마 소개 11쪽 화면(문구는 콘텐츠 부서) | 2 | P1-1 |
| P1-3 | 접근성 표 항목 일괄 수정 + 자동 점검(axe)을 테스트에 추가 | 1 | 없음 |
| P1-4 | Web Vitals 측정(GTM으로 LCP, INP, CLS 전송), 성능 예산 CI 검사 | 1 | 없음 |
| P2-1 | manifest, 아이콘, 서비스 워커, 설치 안내 | 1 | P0-2 |
| P2-2 | 웹 푸시 "오늘의 카드"(프론트 몫) | 2~5 | 기획 확정, 백엔드 발송 |

P0 합계 약 7일, P1 약 7일, P2 약 3~6일. P0 전에는 광고, 마케팅으로 사람을 데려오지 않는 것을 권한다. 지금 데려오면 첫 화면 5 MB와 미리보기 없는 공유 링크로 유입을 버린다.

### 다른 부서에 넘기는 것

- 대표: 도메인 구매와 호스팅 결정이 P0 전체를 막는다. 카카오 앱 등록, 공유 링크 만료(30일) 유지 여부.
- 백엔드: `shared_readings` 누구나 insert(`migrations/...sql:18`)는 남용 방지(요청 제한)가 필요. 공유 ID 재사용. 만료 정책.
- 광고: 직접 만든 전면 광고 자리(`InterstitialSlot.tsx`)에 AdSense 단위를 넣는 것이 정책에 맞는지 확인 필요(AdSense는 자체 전면 형식이 따로 있음, 미확인).
- 콘텐츠: 카드, 테마 페이지 문구.

## 출처

- Google Search Central, "Understand the JavaScript SEO basics", https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics (2026-12-14 확인)
- Google Search Central, "Dynamic rendering as a workaround", https://developers.google.com/search/docs/crawling-indexing/javascript/dynamic-rendering (2026-12-14 확인), 2024년 2월 개정 해설 https://www.seroundtable.com/google-search-updates-javascript-docs-36849.html
- Kakao Developers, "카카오톡 공유: JavaScript", https://developers.kakao.com/docs/ko/kakaotalk-share/js-link (2026-12-14 확인: `sendDefault`/`sendScrap`/`sendCustom`, feed 템플릿 필드, 이미지 5 MB, 스크랩 도메인 등록)
- Kakao DevTalk, "카카오톡 scrap(url 미리보기) 안될때 체크 리스트", https://devtalk.kakao.com/t/scrap-url/116202 (2026-12-14 확인: 800x400 2:1, 봇 UA, curl로 OG 확인 권고), 캐시 관련 https://devtalk.kakao.com/t/topic/33298
- Supabase changelog, "XHTML responses are only allowed with a Custom Domain enabled", https://supabase.com/changelog/29633-xhtml-responses-are-only-allowed-with-a-custom-domain-enabled (2026-12-14 확인)
- Vercel, "Vite on Vercel" (SPA rewrite), https://vercel.com/docs/frameworks/frontend/vite (문서 갱신 2026-11-14, 2026-12-14 확인)
- React Router, "Pre-Rendering", https://reactrouter.com/how-to/pre-rendering (2026-12-14 확인, 최신 문서 기준이라 v7과 세부 차이 가능)
- WebKit, "Web Push for Web Apps on iOS and iPadOS", https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ , iOS 26 홈 화면 동작은 https://firt.dev/notes/pwa-ios/ 등 2차 자료(확인 필요)
- 폰트 크기: jsDelivr `pretendard@v1.3.9` woff2 4종, Google Fonts Material Symbols woff2를 2026-12-14 직접 내려받아 측정
