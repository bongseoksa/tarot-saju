import { describe, it, expect } from "vitest";
import { parseResponse, validateResponse } from "@tarot-saju/shared";

const VALID_RESPONSE = `### 과거 해석
과거에 대한 해석 내용입니다. 지금까지의 흐름에서 중요한 의미를 가집니다.

### 현재 해석
현재 상황에 대한 해석입니다. 지금 이 순간 느끼고 계신 감정과 연결됩니다.

### 미래 해석
앞으로의 방향에 대한 해석입니다. 새로운 가능성이 열리고 있습니다.

### 종합 조언
세 카드의 흐름을 연결하면, 지금은 변화를 받아들이고 내면의 목소리에 귀 기울일 때입니다.

### 한줄 요약
변화를 받아들이세요`;

describe("parseResponse", () => {
  it("should extract summary from valid response", () => {
    const result = parseResponse(VALID_RESPONSE);
    expect(result.summary).toBe("변화를 받아들이세요");
  });

  it("should extract interpretation without summary section", () => {
    const result = parseResponse(VALID_RESPONSE);
    expect(result.interpretation).not.toContain("### 한줄 요약");
    expect(result.interpretation).not.toContain("변화를 받아들이세요");
    expect(result.interpretation).toContain("### 과거 해석");
    expect(result.interpretation).toContain("### 종합 조언");
  });

  it("should return empty summary when no summary section exists", () => {
    const noSummary = `### 과거 해석
내용입니다.

### 현재 해석
내용입니다.

### 미래 해석
내용입니다.

### 종합 조언
내용입니다.`;
    const result = parseResponse(noSummary);
    expect(result.summary).toBe("");
    expect(result.interpretation).toContain("### 과거 해석");
  });
});

describe("validateResponse", () => {
  it("should pass for valid response", () => {
    const result = validateResponse(VALID_RESPONSE);
    expect(result.pass).toBe(true);
    expect(result.failures).toHaveLength(0);
  });

  it("should fail when sections are missing", () => {
    const incomplete = `### 과거 해석
내용입니다.

### 현재 해석
내용입니다.`;
    const result = validateResponse(incomplete);
    expect(result.pass).toBe(false);
    expect(result.failures).toContain("missing_section:미래 해석");
    expect(result.failures).toContain("missing_section:종합 조언");
    expect(result.failures).toContain("missing_section:한줄 요약");
  });

  it("should fail when response is too short", () => {
    const tooShort = "짧은 응답";
    const result = validateResponse(tooShort);
    expect(result.pass).toBe(false);
    expect(result.failures).toContain("too_short");
  });

  it("should fail when forbidden words are used", () => {
    const forbidden = `### 과거 해석
이 관계는 절망적입니다. 파멸의 길을 걷고 있습니다.

### 현재 해석
현재 상황입니다.

### 미래 해석
미래 내용입니다.

### 종합 조언
종합 내용입니다.

### 한줄 요약
요약`;
    const result = validateResponse(forbidden);
    expect(result.pass).toBe(false);
    expect(result.failures).toContain("forbidden_word:파멸");
    expect(result.failures).toContain("forbidden_word:절망적");
  });
});

describe("action line", () => {
  const raw = "### 종합 조언\n지금은 천천히 움직이세요.\n\n### 지금 할 행동\n오늘 저녁 친구에게 먼저 연락하기\n\n### 한줄 요약\n먼저 다가가 보세요";
  it("extracts the action line", () => {
    expect(parseResponse(raw).action).toBe("오늘 저녁 친구에게 먼저 연락하기");
  });
  it("returns null when there is no action section", () => {
    expect(parseResponse("### 종합 조언\n조언\n\n### 한줄 요약\n요약").action).toBeNull();
  });
  it("keeps summary and removes the action from interpretation", () => {
    const r = parseResponse(raw);
    expect(r.summary).toBe("먼저 다가가 보세요");
    expect(r.interpretation).not.toContain("지금 할 행동");
    expect(r.interpretation).toContain("지금은 천천히 움직이세요.");
  });
});

describe("two-size actions", () => {
  const raw = "### 종합 조언\n조언\n\n### 지금 할 행동\n쉬운 것: 보낼 문장 3개 메모장에 적어 두기\n조금 더: 오늘 밤 9시에 안부 메시지 보내기\n\n### 한줄 요약\n작게 시작해요";
  it("parses easy and more, with action = easy", () => {
    const r = parseResponse(raw);
    expect(r.actions).toEqual({ easy: "보낼 문장 3개 메모장에 적어 두기", more: "오늘 밤 9시에 안부 메시지 보내기" });
    expect(r.action).toBe("보낼 문장 3개 메모장에 적어 두기");
    expect(r.interpretation).not.toContain("쉬운 것");
    expect(r.summary).toBe("작게 시작해요");
  });
  it("drops an unsafe action", () => {
    const r = parseResponse("### 지금 할 행동\n쉬운 것: 상대 SNS 확인하며 대화 주제 메모하기\n조금 더: 오늘 저녁 먼저 연락하기\n\n### 한줄 요약\n요약");
    expect(r.actions).toEqual({ easy: null, more: "오늘 저녁 먼저 연락하기" });
    expect(r.action).toBe("오늘 저녁 먼저 연락하기");
  });
  it("still reads a single legacy action line", () => {
    expect(parseResponse("### 지금 할 행동\n오늘 저녁 친구에게 연락하기\n\n### 한줄 요약\n요약").action).toBe("오늘 저녁 친구에게 연락하기");
  });
});

describe("repeat filter", () => {
  it("drops an action identical to the previous one", async () => {
    const { parseResponse: parse } = await import("@tarot-saju/shared");
    const raw = "### 지금 할 행동\n쉬운 것: 안부 메시지 보내기\n조금 더: 오늘 밤 9시에 한 줄 보내기\n\n### 한줄 요약\n요약";
    const r = parse(raw, { previousAction: "안부 메시지 보내기" });
    expect(r.actions).toEqual({ easy: null, more: "오늘 밤 9시에 한 줄 보내기" });
  });
});

describe("message drafts", () => {
  it("parses three drafts and keeps them out of the interpretation", () => {
    const raw = "### 종합 조언\n조언\n\n### 보낼 메시지\n가볍게: 요즘 잘 지내?\n보통: 지난번 얘기 계속 생각나더라, 이번 주에 커피 어때?\n솔직하게: 연락하고 싶었는데 용기가 안 났어\n\n### 한줄 요약\n요약";
    const r = parseResponse(raw);
    expect(r.drafts).toEqual({ light: "요즘 잘 지내?", normal: "지난번 얘기 계속 생각나더라, 이번 주에 커피 어때?", honest: "연락하고 싶었는데 용기가 안 났어" });
    expect(r.interpretation).not.toContain("보낼 메시지");
  });
  it("returns null drafts when absent", () => {
    expect(parseResponse("### 종합 조언\n조언\n\n### 한줄 요약\n요약").drafts).toBeNull();
  });
});

describe("loop-8 distinct drafts", () => {
  it("drops a draft that starts with the same word as an earlier one", () => {
    const raw = "### 보낼 메시지\n가볍게: 잘 지내? 생각나서\n보통: 잘 지내고 있어? 이번 주 커피 어때\n솔직하게: 사실 연락 기다렸어";
    expect(parseResponse(raw).drafts).toEqual({ light: "잘 지내? 생각나서", normal: null, honest: "사실 연락 기다렸어" });
  });
  it("accepts a drafts-only response", () => {
    const raw = "### 보낼 메시지\n가볍게: 바빴구나! 고생했어\n보통: 이번 주말엔 좀 쉬어? 시간 되면 밥 먹자\n솔직하게: 사실 연락 기다리고 있었어";
    expect(validateResponse(raw, "drafts").pass).toBe(true);
  });
});

describe("drafts without a heading", () => {
  it("reads labelled lines when the model skips the heading", () => {
    const raw = "가볍게: 바쁘시구나, 고생 많으세요!\n보통: 여유 생기면 맛있는 거 먹으러 가요.\n솔직하게: 마음 편할 때 연락 주실 수 있을까요?";
    expect(parseResponse(raw).drafts).toEqual({ light: "바쁘시구나, 고생 많으세요!", normal: "여유 생기면 맛있는 거 먹으러 가요.", honest: "마음 편할 때 연락 주실 수 있을까요?" });
  });
});
