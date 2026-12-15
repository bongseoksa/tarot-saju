import { useEffect, useState } from "react";
import { HAS_AD_CONTENT } from "@/lib/adPolicy";
import { useParams, useNavigate } from "react-router";
import type { CrisisKind } from "@tarot-saju/shared";
import { THEMES, TAROT_CARDS, contextChipsFor, crisisKind, hasContactInfo } from "@tarot-saju/shared";
import { ContextChips } from "@/components/ContextChips";
import { CrisisNotice } from "@/components/CrisisNotice";
import { useReadingStore } from "@/stores/useReadingStore";
import { getCardBackUrl, getCardImageUrl, getRandomReversed, shuffled } from "@/utils/cardUtils";
import mascotIdle from "@/assets/mascot/mascot-idle.webp";
import { track } from "@/lib/analytics";
import { nextReadingIndex, shouldShowInterstitial } from "@/lib/adPolicy";

export default function ReadingPage() {
  const { themeId } = useParams<{ themeId: string }>();
  const navigate = useNavigate();
  const { cards, setTheme, addCard, clearDraw, concern, setConcern, lastMessage, setLastMessage, context, setContext } = useReadingStore();

  const theme = THEMES.find((t) => t.id === themeId);
  // Shuffle once per visit so a spot on the grid does not map to a fixed card.
  const [deck] = useState(() => shuffled(TAROT_CARDS));
  const [crisis, setCrisis] = useState<CrisisKind | null>(null);

  useEffect(() => {
    if (themeId) setTheme(themeId);
    return () => clearDraw();
  }, [themeId, setTheme, clearDraw]);

  const trackedThemeId = theme?.id;
  useEffect(() => {
    if (trackedThemeId) track("reading_start", { theme_id: trackedThemeId });
  }, [trackedThemeId]);

  if (!theme) {
    navigate("/", { replace: true });
    return null;
  }

  const freeText = [concern, lastMessage, context.detail ?? ""];
  if (crisis) return <CrisisNotice kind={crisis} onBack={() => setCrisis(null)} />;
  const hasContact = freeText.some(hasContactInfo);

  const selectedCardIds = new Set(cards.map((c) => c.cardId));
  const positionLabels = theme.positions;
  const cardBackUrl = getCardBackUrl();
  const allSelected = cards.length >= 3;

  const handleCardSelect = (cardId: number) => {
    if (allSelected || selectedCardIds.has(cardId)) return;
    addCard({
      cardId,
      positionIndex: cards.length,
      isReversed: getRandomReversed(),
    });
  };

  const handleViewResult = () => {
    // Checked here, not while typing: a half-typed word can look like crisis wording.
    const kind = freeText.map(crisisKind).find(Boolean);
    if (kind) {
      setCrisis(kind);
      return;
    }
    const resultId = crypto.randomUUID();
    const n = nextReadingIndex();
    const show = shouldShowInterstitial(n);
    // `eligible` is the frequency rule's decision; `shown` is true only when an ad is actually drawn.
    const shown = show && HAS_AD_CONTENT;
    track("view_result_click", { theme_id: theme.id, reading_index: n });
    track("ad_interstitial", {
      shown,
      eligible: show,
      reason: shown ? "shown" : show ? "no_ad_content" : n === 1 ? "first_reading" : "frequency",
      reading_index: n,
    });
    navigate(`/result/${resultId}`, { state: { interstitial: show } });
  };

  return (
    <div className="flex flex-col px-5 pb-24">
      {/* Mascot Instruction */}
      <section className="mt-2 flex items-start gap-3">
        <div className="w-10 shrink-0">
          <img src={mascotIdle} alt="" className="h-auto w-full rounded-full" />
        </div>
        <div className="rounded-2xl rounded-tl-none bg-surface-container-high px-4 py-3">
          <p className="text-sm text-on-surface">
            세 장의 카드를 신중하게 골라주세요
          </p>
        </div>
      </section>

      {/* Card Slots */}
      {/* Optional worry: shapes only the opening line and the suggested action */}
      <section className="mt-4">
        {/* Loop 15: one tap each for the situation and the wanted outcome */}
        {themeId && contextChipsFor(themeId) && (
          <div className="mb-3">
            <ContextChips chips={contextChipsFor(themeId)!} value={context} onChange={setContext} />
          </div>
        )}
        <input
          value={concern}
          onChange={(e) => setConcern(e.target.value)}
          maxLength={60}
          placeholder="요즘 걸리는 게 있나요? (선택)"
          className="w-full rounded-xl border border-outline-variant bg-transparent px-3 py-2.5 text-sm"
        />
        {/* Love themes: the messages answer what the other person last said */}
        {theme.category === "love" && (
          <input
            value={lastMessage}
            onChange={(e) => setLastMessage(e.target.value)}
            maxLength={60}
            placeholder="상대가 마지막으로 보낸 말 (선택)"
            className="mt-2 w-full rounded-xl border border-outline-variant bg-transparent px-3 py-2.5 text-sm"
          />
        )}
        {hasContact && <p className="mt-1.5 text-xs text-error">연락처는 넣을 수 없어요</p>}
        <p className="mt-1.5 text-xs text-on-surface-variant">
          적은 내용은 해석을 만드는 데만 쓰이고 기록은 이 기기에만 남아요. 이름이나 연락처는 적지 마세요.
        </p>
      </section>

      <section className="mt-5 flex justify-center gap-4">
        {positionLabels.map((label, i) => {
          const card = cards[i];
          return (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <div
                className={`flex h-28 w-20 items-center justify-center overflow-hidden rounded-xl ${
                  card
                    ? "bg-primary-container"
                    : "border-2 border-dashed border-primary/40 bg-surface-container"
                }`}
              >
                {card ? (
                  <img
                    src={getCardImageUrl(card.cardId)}
                    decoding="async"
                    alt=""
                    className={`h-full w-full object-cover ${card.isReversed ? "rotate-180" : ""}`}
                  />
                ) : (
                  <span className="material-symbols-outlined text-2xl text-primary/40">
                    add
                  </span>
                )}
              </div>
              <span className={`text-xs font-medium ${card ? "text-on-surface" : "text-on-surface-variant"}`}>
                {label}
              </span>
            </div>
          );
        })}
      </section>

      {/* Card Grid */}
      <section className="mt-6 rounded-t-[32px] bg-surface-container-lowest p-4 shadow-sm">
        <div className="grid grid-cols-4 gap-2">
          {deck.map((card, i) => {
            const isSelected = selectedCardIds.has(card.id);
            return (
              <button
                key={card.id}
                onClick={() => handleCardSelect(card.id)}
                disabled={allSelected || isSelected}
                className={`relative aspect-[2/3] overflow-hidden rounded-xl transition-transform ${
                  isSelected
                    ? "opacity-40 grayscale"
                    : "hover:-translate-y-1 active:scale-95"
                } ${allSelected && !isSelected ? "opacity-60" : ""}`}
                aria-label={`${i + 1}번째 카드 선택`}
              >
                <img
                  src={cardBackUrl}
                  decoding="async"
                  alt=""
                  className="h-full w-full object-cover"
                />
                {isSelected && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30 text-white">
                    <span className="material-symbols-outlined rounded-full bg-white/20 p-1">
                      check_circle
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Sticky CTA */}
      <div className="fixed inset-x-0 bottom-0 mx-auto max-w-screen-sm bg-surface/80 px-5 py-3 backdrop-blur-sm">
        <button
          onClick={handleViewResult}
          disabled={!allSelected || hasContact}
          className="w-full rounded-2xl bg-secondary py-4 text-base font-semibold text-on-secondary transition-colors disabled:bg-surface-dim disabled:text-on-surface-variant"
        >
          점 보기 ({cards.length}/3)
        </button>
      </div>
    </div>
  );
}
