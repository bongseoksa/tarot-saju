// Response format for D-v1 summary mode (docs/specs/08-business-model.md section 8).
// Per-position readings are built statically on the client, so the model writes only these two sections.
export const SUMMARY_FORMAT = `## 응답 형식
아래 2개 섹션만 정확히 이 제목 그대로 사용하여 답변하세요. 제목을 변형하거나 생략하지 마세요.

### 종합 조언
(과거→현재→미래 흐름을 사용자 입장에서 하나로 잇는 조언. "지금~", "앞으로~"처럼 사용자에게 직접 말하세요. 250~350자)

### 한줄 요약
(사용자에게 건네는 한마디, 20자 이내. 예: "지금의 불안은 성장통이에요")

주의사항:
- "### 과거 해석", "### 현재 해석", "### 미래 해석" 섹션은 쓰지 마세요. 위치별 해석은 이미 화면에 있습니다.
- "이 카드는", "이 카드가" 같은 카드 설명은 하지 마세요.
- "..."(말줄임표)를 절대 사용하지 마세요.`;
