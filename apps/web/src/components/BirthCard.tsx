import { useState, useEffect } from "react";
import { useBirthStore } from "@/stores/useBirthStore";
import { birthDateError, computeSaju, todayTenGod, TEN_GOD_DAILY, SAJU_METHOD_NOTE } from "@/lib/saju";

/**
 * A component to collect and store the user's birth date and time.
 * It computes the Four Pillars (Saju) and shows the daily fortune based on the Day Master.
 */
export function BirthCard() {
  const { birth, setBirth, clear } = useBirthStore();
  const [inputValue, setInputValue] = useState<string>("");
  const [timeValue, setTimeValue] = useState<string>("");
  const [isUnknownTime, setIsUnknownTime] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync local input state with store
  useEffect(() => {
    if (birth) {
      setIsSubmitted(true);
      setInputValue(birth.year.toString() + "-" + birth.month.toString().padStart(2, "0") + "-" + birth.day.toString().padStart(2, "0"));
      setTimeValue(birth.hour !== null ? `${birth.hour.toString().padStart(2, "0")}:${(birth.minute ?? 0).toString().padStart(2, "0")}` : "");
      setIsUnknownTime(birth.hour === null);
    } else {
      setIsSubmitted(false);
      setInputValue("");
      setTimeValue("");
      setIsUnknownTime(false);
    }
  }, [birth]);

  const handleSave = () => {
    if (!inputValue) return;

    const dateParts = inputValue.split("-");
    const year = parseInt(dateParts[0], 10);
    const month = parseInt(dateParts[1], 10);
    const day = parseInt(dateParts[2], 10);
    
    const problem = birthDateError({ year, month, day });
    setError(problem);
    if (problem) return;

    let hour: number | null = null;
    let minute = 0;

    if (!isUnknownTime && timeValue) {
      const timeParts = timeValue.split(":");
      hour = parseInt(timeParts[0], 10);
      minute = parseInt(timeParts[1], 10);
    }

    // An unknown time is stored as hour: null with no minute.
    setBirth(hour === null ? { year, month, day, hour } : { year, month, day, hour, minute });
  };

  const handleClear = () => {
    clear();
    setInputValue("");
    setTimeValue("");
    setIsUnknownTime(false);
    setIsSubmitted(false);
  };

  if (isSubmitted && birth) {
    const result = computeSaju(birth);
    const today = todayTenGod(result.dayMaster);
    const dayLine = TEN_GOD_DAILY[today];

    return (
      <section className="mt-3 rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-4">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="text-xs font-semibold text-primary">연주</p>
              <p className="text-sm font-bold text-on-surface">{result.pillars.year}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-primary">월주</p>
              <p className="text-sm font-bold text-on-surface">{result.pillars.month}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-primary">일주</p>
              <p className="text-sm font-bold text-on-surface">{result.pillars.day}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-primary">시주</p>
              <p className="text-sm font-bold text-on-surface">{result.pillars.hour || "모름"}</p>
            </div>
          </div>
          
          <div className="pt-2">
            <p className="text-sm font-bold text-on-surface">
              오늘은 {today}: {dayLine}
            </p>
            <p className="mt-1 text-[10px] text-on-surface-variant">
              {SAJU_METHOD_NOTE}
            </p>
          </div>

          <button
            type="button"
            onClick={handleClear}
            className="w-full py-2 rounded-xl bg-primary text-white font-bold"
          >
            지우기
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-3 rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-4">
      <h2 className="text-lg font-bold text-on-surface">내 사주로 오늘 보기</h2>
      <div className="mt-4 space-y-4">
        <div className="space-y-1">
          <label htmlFor="birthDate" className="text-sm font-medium">
            생년월일
          </label>
          <input
            id="birthDate"
            type="date"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            className="w-full border border-outline-variant rounded-lg p-2"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="birthTime" className="text-sm font-medium">
            태어난 시각
          </label>
          <input
            id="birthTime"
            type="time"
            value={timeValue}
            onChange={(e) => setTimeValue(e.target.value)}
            disabled={isUnknownTime}
            className="w-full border border-outline-variant rounded-lg p-2 disabled:bg-gray-100"
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            id="isUnknownTime"
            type="checkbox"
            checked={isUnknownTime}
            onChange={(e) => setIsUnknownTime(e.target.checked)}
            className="w-4 h-4"
          />
          <label htmlFor="isUnknownTime" className="text-sm font-medium">
            시각 모름
          </label>
        </div>
        <p className="text-xs text-on-surface-variant">
          생년월일은 이 기기에만 저장돼요
        </p>
        {error && (
          <p role="alert" className="text-xs text-error">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={handleSave}
          disabled={!inputValue}
          className="w-full py-2 rounded-xl bg-primary text-white font-bold disabled:bg-gray-300"
        >
          저장
        </button>
      </div>
    </section>
  );
}
