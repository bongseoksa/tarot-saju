// Hand-synced copy of packages/shared/src/data/contextChips.ts (edgeSync.test.ts checks it).
// Loop 15: one-tap context so the reading can tie cards to the user's actual situation.
// Theme ids start with their category (love-heart -> love); daily fortune has no chips.
export interface ContextChipSet {
  situation: string[];
  want: string[];
}

export const CONTEXT_CHIPS: Record<string, ContextChipSet> = {
  love: {
    situation: ["연락이 끊겼어요", "썸 타는 중이에요", "사귀는 중이에요", "헤어진 뒤예요"],
    want: ["다시 가까워지기", "마음 확인하기", "정리하고 싶어요"],
  },
  career: {
    situation: ["제안을 받았어요", "지금 일이 버거워요", "승진, 평가 앞둠", "그만둘지 고민 중"],
    want: ["옮길지 정하기", "버틸 힘 얻기", "인정받기"],
  },
  study: {
    situation: ["시험이 코앞이에요", "계속할지 고민 중", "성적이 안 올라요", "방향을 못 정했어요"],
    want: ["합격하기", "그만둘지 정하기", "집중력 되찾기"],
  },
  wealth: {
    situation: ["돈 들어갈 일이 커요", "투자를 고민 중", "수입이 줄었어요", "빚이 부담돼요"],
    want: ["지출 줄이기", "결정 내리기", "불안 덜기"],
  },
  general: {
    situation: ["두 길 사이에서 고민", "사람 문제로 지쳤어요", "새로 시작하려 해요", "미뤄 둔 일이 있어요"],
    want: ["하나로 정하기", "마음 정리하기", "첫발 떼기"],
  },
};

export function contextChipsFor(themeId: string): ContextChipSet | null {
  return CONTEXT_CHIPS[themeId.split("-")[0]] ?? null;
}

// Loop 16: after a situation chip, one optional line for the personal fact the reading needs.
export const CHIP_DETAIL: Record<string, { question: string; example: string }> = {
  "연락이 끊겼어요": { question: "얼마나 됐나요? 누가 마지막으로?", example: "예: 3주째, 내가 마지막에 보냄" },
  "썸 타는 중이에요": { question: "얼마나 됐고 어디서 만났나요?", example: "예: 한 달, 회사 동기" },
  "사귀는 중이에요": { question: "얼마나 됐고 무엇이 걸리나요?", example: "예: 2년, 결혼 얘기에서 엇갈림" },
  "헤어진 뒤예요": { question: "얼마나 됐고 누가 먼저?", example: "예: 2주, 상대가 먼저 이별 통보" },
  "제안을 받았어요": { question: "어떤 제안인가요?", example: "예: 연봉 15% 인상, 스타트업" },
  "지금 일이 버거워요": { question: "무엇이 가장 버거운가요?", example: "예: 야근 주 3회, 팀장과 갈등" },
  "승진, 평가 앞둠": { question: "언제, 무엇이 걸려 있나요?", example: "예: 다음 달 평가, 프로젝트 지연" },
  "그만둘지 고민 중": { question: "그만두면 무엇을 하려 하나요?", example: "예: 6개월 쉬고 이직 준비" },
  "시험이 코앞이에요": { question: "언제, 무슨 시험인가요?", example: "예: 3주 뒤, 토익 900 목표" },
  "계속할지 고민 중": { question: "얼마나 했고 결과는요?", example: "예: 2년째, 지난 시험 2점 차 탈락" },
  "성적이 안 올라요": { question: "지금과 목표는요?", example: "예: 모의고사 3등급, 목표 1등급" },
  "방향을 못 정했어요": { question: "어떤 길들 사이인가요?", example: "예: 대학원 / 취업" },
  "돈 들어갈 일이 커요": { question: "무엇에 얼마쯤인가요?", example: "예: 전세 보증금 3천" },
  "투자를 고민 중": { question: "무엇에, 내 돈의 어느 정도인가요?", example: "예: 주식, 저축의 30%" },
  "수입이 줄었어요": { question: "얼마나, 왜 줄었나요?", example: "예: 월 20%, 부업 끊김" },
  "빚이 부담돼요": { question: "어떤 빚이 얼마쯤인가요?", example: "예: 학자금, 월 40만 상환" },
  "두 길 사이에서 고민": { question: "두 길은 무엇인가요?", example: "예: 창업 / 지금 회사" },
  "사람 문제로 지쳤어요": { question: "누구와 무슨 일인가요?", example: "예: 오랜 친구와 돈 문제" },
  "새로 시작하려 해요": { question: "무엇을 언제 시작하나요?", example: "예: 다음 달 퇴근 후 공부" },
  "미뤄 둔 일이 있어요": { question: "무엇을 얼마나 미뤘나요?", example: "예: 이사 정리, 두 달째" },
};

/** True when the text looks like a phone number or an email address. */
export function hasContactInfo(text: string): boolean {
  return /\d{2,3}[-\s.]?\d{3,4}[-\s.]?\d{4}/.test(text) || /[^\s@]+@[^\s@]+\.[^\s@]+/.test(text);
}
