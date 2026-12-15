import type { ContextChipSet } from "@tarot-saju/shared";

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
  value: { situation?: string; want?: string };
  onChange: (next: { situation?: string; want?: string }) => void;
}) {
  const handleSelect = (
    type: "situation" | "want",
    chipValue: string
  ) => {
    const currentSelection = value[type];

    if (currentSelection === chipValue) {
      // If the same chip is clicked, remove it from the selection.
      const nextValue = { ...value };
      delete nextValue[type];
      onChange(nextValue);
    } else {
      // Otherwise, set the new selection for this type.
      onChange({
        ...value,
        [type]: chipValue,
      });
    }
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
      {renderChipGroup("바라는 결과", chips.want, "want")}
    </div>
  );
}
