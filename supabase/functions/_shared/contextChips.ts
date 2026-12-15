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
