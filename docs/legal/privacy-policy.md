# 개인정보처리방침

> 원문은 앱 안 페이지 `/privacy` 하나다: `apps/web/src/pages/legal/PrivacyPage.tsx`. 문구를 고칠 때는 그 파일을 고친다(같은 글을 두 벌 두지 않는다).
> 상태: 법률 검토 전 초안(2026-12-14). 화면에 '초안' 표시와 대괄호 빈칸이 있다.

## 코드와 대조한 근거 (2026-12-15)

| 처리방침 문장 | 근거 |
|---|---|
| 이용 기록, 방문자 ID, 세션 ID를 GTM으로 보낸다 | `apps/web/src/lib/analytics.ts`, `apps/web/index.html`(GTM 스니펫) |
| AI 해석에는 테마, 카드, 이용자가 적은 글, 일간과 십신을 보낸다. 생년월일은 보내지 않는다 | `apps/web/src/hooks/useSummaryStream.ts`(`requestParams`), `supabase/functions/_shared/guard.ts` |
| 연락처로 보이는 글은 보내지 않는다 | `packages/shared/src/data/contextChips.ts`(`hasContactInfo`), `guard.ts` |
| 생년월일은 기기에만, 변환 없이 저장. 만 14세 미만은 저장하지 않음 | `apps/web/src/stores/useBirthStore.ts`, `apps/web/src/lib/saju.ts`(`birthDateError`) |
| 언어 모델은 Ollama로 실행하는 오픈 모델 | `supabase/functions/interpret/index.ts`(`OLLAMA_URL`, `LLM_MODEL` 기본 `gemma4:12b`) |
| 공유 시에만 서버 저장, 30일 뒤 링크로 열리지 않음 | `apps/web/src/lib/shareService.ts`, `supabase/migrations/` |
| 공유 결과는 목록으로 조회할 수 없고, 만료 뒤 새 공유가 저장될 때 삭제 | `supabase/migrations/20261215000000_lock_down_shared_readings.sql`(2026-12-15 운영 DB 적용) |
| 결과 기록 최대 20건, 기기에만 저장 | `apps/web/src/stores/useHistoryStore.ts` |
| 암호화로 보호되지 않음(키가 코드에 있음) | `apps/web/src/utils/storageUtil.ts` |
| 광고 도구는 아직 연결되지 않음 | `apps/web/src/components/ads/BannerSlot.tsx`(자리만) |

## 이전 초안에서 고친 것

- 웹앱에 없는 광고 식별자(GAID/IDFA) 항목을 뺐다.
- "AES 암호화"를 안전성 확보 조치에서 빼고, 기기 저장 데이터가 암호화로 보호되지 않는다고 적었다.
- 코드에 없는 "미완료 세션 데이터(최대 3건, 당일 자정 삭제)"를 뺐다.
- AI 해석 생성 과정(보내는 값, 모델, 서버 미저장)과 공유 저장(30일)을 새로 적었다.
- AdSense는 아직 연결되지 않았으므로 "연결 전에 방침에 적는다"로 바꿨다.

## 출시 전에 채울 것 (전문가 확인)

시행일, 보호책임자 이름과 이메일, GA4 보존 기간, GTM 컨테이너 실제 구성, 언어 모델 실행 장소와 위탁 업체, 국외 이전, 만 14세 미만 문구. 상세 점검 목록: `docs/renewal/2026-12-14/12-legal-policy.md` 2-5.
