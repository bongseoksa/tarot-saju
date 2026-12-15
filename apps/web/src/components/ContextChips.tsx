import { useState } from "react";
import type { ContextChipSet } from "@tarot-saju/shared";
import { CHIP_DETAIL, hasContactInfo } from "@tarot-saju/shared";

type ChipValue = { situation?: string; want?: string; detail?: string };

/**
 * Renders two groups of chips for context: "Current Situation" and "Desired Outcome".
 * Each group allows only one selection at a time.
 *
 * @param {ContextChipSet} chips - The set of available chips for each category.
 * @param {Object} value - The current selected values for each category.
 * @param {Function} onChange - Callback to update the selected values.
 */
export function ContextChips({
  chips,
  value,
  onChange,
}: {
  chips: ContextChipSet;
  value: ChipValue;
  onChange: (next: ChipValue) => void;
}) {
  const [detailText, setDetailText] = useState(value.detail ?? "");
  const [blocked, setBlocked] = useState(false);
  const detailInfo = value.situation ? CHIP_DETAIL[value.situation] : undefined;

  // Loop 16: contact info is refused on the device, before anything is sent.
  const handleDetail = (text: string) => {
    setDetailText(text);
    const next: ChipValue = { ...value };
    delete next.detail;
    if (hasContactInfo(text)) {
      setBlocked(true);
    } else {
      setBlocked(false);
      if (text.trim()) next.detail = text.trim();
    }
    onChange(next);
  };

  const handleSelect = (
    type: "situation" | "want",
    chipValue: string
  ) => {
    const currentSelection = value[type];

    const nextValue: ChipValue = { ...value };
    // The detail belongs to one situation chip, so changing the situation drops it.
    if (type === "situation") {
      delete nextValue.detail;
      setDetailText("");
      setBlocked(false);
    }
    if (currentSelection === chipValue) {
      delete nextValue[type];
    } else {
      nextValue[type] = chipValue;
    }
    onChange(nextValue);
  };

  // Helper to render a group of chips
  const renderChipGroup = (
    label: string,
    chipList: string[],
    type: "situation" | "want"
  ) => {
    return (
      <div className="mt-4">
        <p className="mb-2 text-xs font-semibold text-primary">{label}</p>
        <div className="flex flex-wrap gap-2">
          {chipList.map((chip) => (
            <button
              key={chip}
              type="button"
              aria-pressed={value[type] === chip}
              onClick={() => handleSelect(type, chip)}
              className={`flex items-center justify-center rounded-full border py-1 px-3 text-[10px] font-medium transition-colors ${
                value[type] === chip
                  ? "border-primary bg-primary-container text-primary"
                  : "border-outline-variant bg-surface-container text-on-surface-variant"
              }`}
            >
              {chip}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {renderChipGroup("지금 상황", chips.situation, "situation")}
      {detailInfo && (
        <div>
          <label className="block text-xs text-on-surface-variant">
            <span>{detailInfo.question}</span>
            <input
              value={detailText}
              onChange={(e) => handleDetail(e.target.value)}
              maxLength={40}
              placeholder={detailInfo.example}
              className="mt-1 w-full rounded-xl border border-outline-variant bg-transparent px-3 py-2 text-sm"
            />
          </label>
          <p className="mt-1 text-[11px] text-on-surface-variant">선택 사항이에요. 이름, 연락처는 적지 마세요.</p>
          {blocked && <p className="mt-1 text-[11px] text-error">연락처는 넣을 수 없어요</p>}
        </div>
      )}
      {renderChipGroup("바라는 결과", chips.want, "want")}
    </div>
  );
}
