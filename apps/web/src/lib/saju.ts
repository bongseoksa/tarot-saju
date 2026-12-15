// Saju (four pillars) is computed in the browser; the birth date never leaves the device.
import { calculateFourPillars, getTenGod } from "manseryeok";
import type { HeavenlyStem, TenGod } from "manseryeok";

export interface BirthInput {
  year: number;
  month: number;
  day: number;
  // null when the user does not know the birth time.
  hour: number | null;
  minute?: number;
}

export interface SajuResult {
  pillars: { year: string; month: string; day: string; hour: string | null };
  dayMaster: HeavenlyStem;
}

export const SAJU_METHOD_NOTE = "양력 입력, 자정에 날이 바뀌는 방식, 진태양시 보정 없음, 절입 시각은 분 단위 천문 계산";

/** Why this birth date cannot be used, or null when it is fine. */
export function birthDateError(birth: Pick<BirthInput, "year" | "month" | "day">, now: Date = new Date()): string | null {
  const key = (y: number, m: number, d: number) => y * 10000 + m * 100 + d;
  const born = key(birth.year, birth.month, birth.day);
  const today = key(now.getFullYear(), now.getMonth() + 1, now.getDate());
  // Far-off years make the calendar library throw, and a saved one would break the home screen on every visit.
  if (birth.year < 1900) return "1900년 이후 날짜를 넣어 주세요";
  if (born > today) return "오늘 이후 날짜는 넣을 수 없어요";
  if (today - born < 140000) return "만 14세 미만은 생년월일을 넣을 수 없어요";
  return null;
}

export function computeSaju(birth: BirthInput): SajuResult {
  const known = birth.hour !== null;
  const r = calculateFourPillars({
    year: birth.year,
    month: birth.month,
    day: birth.day,
    hour: known ? (birth.hour as number) : 12,
    minute: known ? (birth.minute ?? 0) : 0,
  });
  return {
    pillars: { year: r.yearString, month: r.monthString, day: r.dayString, hour: known ? r.hourString : null },
    dayMaster: r.day.heavenlyStem,
  };
}

/** Ten god of today's day stem relative to my day master. */
export function todayTenGod(dayMaster: HeavenlyStem, now: Date = new Date()): TenGod {
  const today = calculateFourPillars({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    hour: 12,
    minute: 0,
  });
  return getTenGod(dayMaster, today.day.heavenlyStem);
}

export const TEN_GOD_DAILY: Record<TenGod, string> = {
  비견: "내 편이 되어 줄 사람과 같이 움직이기 좋은 날",
  겁재: "경쟁이 붙는 날, 돈과 약속은 한 번 더 확인",
  식신: "하고 싶던 걸 하나 해 보면 일이 풀리는 날",
  상관: "말이 날카로워지기 쉬운 날, 보내기 전에 한 번 읽기",
  편재: "뜻밖의 기회가 오는 날, 가볍게 손을 내밀어 보기",
  정재: "꾸준히 해 온 일이 값을 받는 날",
  편관: "압박이 큰 날, 오늘 할 일을 하나로 줄이기",
  정관: "정해진 순서를 지키면 인정받는 날",
  편인: "혼자 생각할 시간이 필요한 날",
  정인: "도움을 받기 좋은 날, 먼저 물어보기",
};
