import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useParams, Link, useLocation, useNavigate } from "react-router";
import { useReadingStore } from "@/stores/useReadingStore";
import { CheckinCard } from "@/components/CheckinCard";
import { ActionChoice } from "@/components/ActionChoice";
import { QuoteLine } from "@/components/QuoteLine";
import { MessageDrafts } from "@/components/MessageDrafts";
import { useHistoryStore } from "@/stores/useHistoryStore";
import { getCardById, getCardImageUrl } from "@/utils/cardUtils";
import { parseSections } from "@/utils/parseSections";
import { saveSharedReading } from "@/lib/shareService";
import { THEMES, computeVerdict, verdictApplies, VERDICT_LABELS, isHighStakes } from "@tarot-saju/shared";
import { VerdictBadge } from "@/components/VerdictBadge";
import { useBirthStore } from "@/stores/useBirthStore";
import { computeSaju, todayTenGod } from "@/lib/saju";
import mascotIdle from "@/assets/mascot/mascot-idle.webp";
import { track } from "@/lib/analytics";
import InterstitialSlot from "@/components/ads/InterstitialSlot";
import BannerSlot from "@/components/ads/BannerSlot";
import { useSummaryStream } from "@/hooks/useSummaryStream";
import { useDraftTone } from "@/hooks/useDraftTone";
import { DISCLOSURE } from "@/lib/disclosure";
import { buildStaticOneLiner, buildStaticPosition, buildStaticSummary } from "@/lib/staticReading";

const ADVICE_TITLE = "종합 조언";

const CHECKIN_LABELS = { done: "됐어요", failed: "안 됐어요", skipped: "안 해봤어요" } as const;

export default function ResultPage() {
  const { resultId } = useParams<{ resultId: string }>();
  // Snapshot the reading on mount: ReadingPage resets the store when it unmounts,
  // which happens right after it navigates here.
  const [{ themeId, cards, previous, concern, lastMessage, context }] = useState(() => {
    const { themeId: id, cards: drawn, previous: prev, concern: worry, lastMessage: last, context: ctx } = useReadingStore.getState();
    return { themeId: id, cards: drawn, previous: prev, concern: worry, lastMessage: last, context: ctx };
  });
  const addResult = useHistoryStore((s) => s.addResult);
  const storedResult = useHistoryStore((s) => s.getResult(resultId ?? ""));

  const [openSection, setOpenSection] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [shareToast, setShareToast] = useState("");

  const location = useLocation();
  const [showAd, setShowAd] = useState(
    () => (location.state as { interstitial?: boolean } | null)?.interstitial === true,
  );
  const navigate = useNavigate();
  const resultViewTracked = useRef(false);
  const savedRef = useRef(false);

  const theme = THEMES.find((t) => t.id === (storedResult?.request.themeId ?? themeId));
  const isFromStore = !!storedResult;
  // Whether this page opened a saved reading (not one that was just saved after streaming).
  const openedFromStore = useRef(!!storedResult);
  const isLive = !openedFromStore.current;

  // D-v1 (docs/specs/08-business-model.md section 8): per-position readings are static and
  // shown at once; only the overall advice comes from the LLM, with a static fallback.
  const displayCards = isLive ? cards : storedResult!.request.cards;
  const positionLabels = useMemo(() => theme?.positions ?? ["과거", "현재", "미래"], [theme]);
  const entries = useMemo(
    () =>
      displayCards.flatMap((dc) => {
        const card = getCardById(dc.cardId);
        return card ? [{ card, isReversed: dc.isReversed }] : [];
      }),
    [displayCards],
  );
  const staticSections = useMemo(
    () =>
      theme
        ? entries.map((e, i) => ({
            title: `${positionLabels[i]} 해석`,
            content: buildStaticPosition(e.card, e.isReversed, positionLabels[i], theme.category),
          }))
        : [],
    [entries, positionLabels, theme],
  );

  // Loop 10: the verdict is decided by the cards in code, so the same cards always give the same answer.
  const verdictThemeId = storedResult?.request.themeId ?? themeId ?? "";
  // Money, health and legal worries: the cards give no verdict (the prompt follows the same rule).
  const verdictWithheld = isLive ? isHighStakes(concern, context) : !!storedResult?.verdictWithheld;
  const verdictResult = useMemo(
    () => (!verdictWithheld && verdictApplies(verdictThemeId) && displayCards.length >= 3 ? computeVerdict(displayCards) : null),
    [verdictWithheld, verdictThemeId, displayCards],
  );
  const verdictReasons = useMemo(
    () =>
      verdictResult?.drivers.flatMap((id) => {
        const card = getCardById(id);
        const drawn = displayCards.find((d) => d.cardId === id);
        return card && drawn ? [`${card.nameKo}(${drawn.isReversed ? "역방향" : "정방향"})`] : [];
      }) ?? [],
    [verdictResult, displayCards],
  );
  const verdict = verdictResult?.verdict ?? null;
  const staticAdvice = buildStaticSummary(entries);

  // Loop 11: the birth date stays on the device; only the day master and today's ten god are sent.
  const birth = useBirthStore((st) => st.birth);
  const saju = useMemo(() => {
    if (!birth) return undefined;
    const { dayMaster } = computeSaju(birth);
    return { dayMaster, todayTenGod: todayTenGod(dayMaster) };
  }, [birth]);

  const stream = useSummaryStream({
    themeId: themeId ?? "",
    cards,
    enabled: isLive && !!theme && cards.length >= 3,
    fallback: { advice: verdict ? `${VERDICT_LABELS[verdict]}. ${staticAdvice}` : staticAdvice, summary: buildStaticOneLiner(entries) },
    previous: previous ?? undefined,
    concern: concern || undefined,
    lastMessage: lastMessage || undefined,
    saju,
    context,
  });
  // Message drafts can be re-asked in another tone without regenerating the advice.
  const draftTone = useDraftTone({
    themeId,
    cards,
    initial: isLive ? stream.drafts : storedResult?.drafts,
    concern: concern || undefined,
    lastMessage: lastMessage || undefined,
  });
  const isStreaming = isLive && (stream.status === "connecting" || stream.status === "streaming");

  const storedSections = isLive ? [] : parseSections(storedResult!.interpretation);
  const positionSections = isLive ? staticSections : storedSections.filter((sec) => sec.title !== ADVICE_TITLE);
  const advice = isLive
    ? stream.advice
    : (storedSections.find((sec) => sec.title === ADVICE_TITLE)?.content ?? "");
  const summary = isLive ? stream.summary : storedResult!.summary;
  const action = isLive ? stream.action : (storedResult?.action ?? null);
  // Saved and shared text keeps the original four-section format.
  const interpretation = [...positionSections, { title: ADVICE_TITLE, content: advice }]
    .map((sec) => `### ${sec.title}\n${sec.content}`)
    .join("\n");

  // --- Hooks must be called before conditional returns ---
  const handleShare = useCallback(async () => {
    if (sharing || isStreaming || !interpretation || !theme) return;
    setSharing(true);
    try {
      const shareCards = isFromStore ? storedResult!.request.cards : cards;
      const shareThemeId = isFromStore ? storedResult!.request.themeId : themeId!;
      const shareId = await saveSharedReading({
        themeId: shareThemeId,
        themeTitle: theme.title,
        cards: shareCards,
        interpretation,
        summary,
      });
      const shareUrl = `${window.location.origin}/shared/${shareId}`;
      track("share_click", { method: "share" in navigator ? "web_share" : "clipboard" });
      if (navigator.share) {
        await navigator.share({ title: `점하나 - ${theme.title}`, text: summary, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setShareToast("링크가 복사되었어요");
        setTimeout(() => setShareToast(""), 2000);
      }
    } catch (err) {
      // Closing the share sheet is a choice, not a failure.
      if (err instanceof DOMException && err.name === "AbortError") return;
      setShareToast("공유에 실패했어요");
      setTimeout(() => setShareToast(""), 2000);
    } finally {
      setSharing(false);
    }
  }, [sharing, isStreaming, interpretation, summary, theme, isFromStore, storedResult, cards, themeId]);

  useEffect(() => {
    const handler = () => handleShare();
    window.addEventListener("share-reading", handler);
    return () => window.removeEventListener("share-reading", handler);
  }, [handleShare]);

  // Consume the one-time interstitial flag so reload or back/forward does not show the ad again.
  useEffect(() => {
    if ((location.state as { interstitial?: boolean } | null)?.interstitial) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate]);

  // Save a fresh reading to history once its advice is final (LLM or fallback).
  useEffect(() => {
    if (!isLive || savedRef.current || !themeId || !resultId) return;
    if (stream.status !== "completed" && stream.status !== "fallback") return;
    savedRef.current = true;
    addResult({
      id: resultId,
      request: { themeId, cards },
      interpretation,
      summary,
      action: stream.action ?? undefined,
      ...(concern ? { concern } : {}),
      ...(verdictWithheld ? { verdictWithheld } : {}),
      ...(previous ? { previous } : {}),
      ...(stream.drafts ? { drafts: stream.drafts } : {}),
      createdAt: new Date().toISOString(),
    });
    // The follow-up has been asked; do not carry the snapshot into the next reading.
    useReadingStore.getState().setPrevious(null);
  }, [isLive, stream.status, stream.action, stream.drafts, themeId, resultId, cards, concern, previous, verdictWithheld, interpretation, summary, addResult]);

  // Record result_view once, when the result first becomes visible.
  useEffect(() => {
    if (resultViewTracked.current || !theme) return;
    resultViewTracked.current = true;
    track("result_view", { theme_id: theme.id, from_store: openedFromStore.current });
  }, [theme]);

  // An old link, a record past the 20-item limit, or a reload before the reading was saved.
  if (!theme || displayCards.length < 3) {
    return (
      <div className="flex flex-col items-center gap-4 px-5 pt-20 text-center">
        <p className="font-semibold text-on-surface">기록을 찾을 수 없어요</p>
        <p className="text-sm text-on-surface-variant">결과는 본 기기에만 최근 20개까지 남아요.</p>
        <Link to="/" className="rounded-full bg-primary px-6 py-2 text-sm font-semibold text-on-primary">
          홈으로 가기
        </Link>
      </div>
    );
  }

  return (
    <div className="px-5 pb-28">
      {showAd && <InterstitialSlot onClose={() => setShowAd(false)} />}
      {/* Card Summary Strip */}
      <section className="mt-2 rounded-2xl bg-surface-container-lowest p-4 shadow-sm">
        <div className="flex justify-center gap-5">
          {displayCards.map((dc, i) => {
            const card = getCardById(dc.cardId);
            if (!card) return null;
            return (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <span className="text-xs text-on-surface-variant">
                  {positionLabels[i]}
                </span>
                <div className="h-24 w-16 overflow-hidden rounded-lg border border-outline-variant">
                  <img
                    src={getCardImageUrl(dc.cardId)}
                    decoding="async"
                    alt={card.nameKo}
                    className={`h-full w-full object-cover ${dc.isReversed ? "rotate-180" : ""}`}
                  />
                </div>
                <span className="text-xs font-medium text-on-surface">
                  {card.nameKo}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    dc.isReversed
                      ? "bg-secondary-container text-secondary"
                      : "bg-primary-container text-primary"
                  }`}
                >
                  {dc.isReversed ? "역방향" : "정방향"}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mascot Bubble */}
      <section className="mt-5 flex items-start gap-3">
        <div className="w-10 shrink-0">
          <img src={mascotIdle} alt="" className="h-auto w-full rounded-full" />
        </div>
        <div className="rounded-2xl rounded-tl-none bg-surface-container-high px-4 py-3">
          <p className="text-sm text-on-surface-variant">
            {isStreaming ? "점하나가 당신의 카드를 읽고 있어요..." : "점하나가 읽어본 결과예요"}
          </p>
        </div>
      </section>

      {/* One-line Takeaway */}
      {/* Reserve the box while the summary streams so the page does not jump when it arrives */}
      {(summary || isStreaming) && (
        <section className="mt-5 flex min-h-14 items-start gap-2 rounded-2xl bg-primary-container px-4 py-4">
          <span className="material-symbols-outlined text-xl text-primary">auto_awesome</span>
          <p className="text-sm font-semibold leading-relaxed text-on-primary-container">
            {summary || <span className="text-on-primary-container/50">한마디를 고르는 중이에요</span>}
          </p>
        </section>
      )}

      {/* Suggested action, plus a check-in when the reading is reopened from history */}
      {/* The user's own words, quoted by code rather than paraphrased by the model */}
      {(isLive ? previous : storedResult?.previous) && <QuoteLine previous={(isLive ? previous : storedResult?.previous)!} />}
      {isLive && stream.actions ? (
        <ActionChoice
          actions={stream.actions}
          previous={previous ?? undefined}
          onPick={(picked) => resultId && useHistoryStore.getState().setAction(resultId, picked)}
        />
      ) : (
        action && (
          <section className="mt-3 rounded-2xl bg-surface-container px-4 py-4">
            {storedResult?.previous && (
              <p className="mb-2 text-xs text-on-surface-variant">
                지난번: {storedResult.previous.action} → {CHECKIN_LABELS[storedResult.previous.status]}
              </p>
            )}
            <p className="text-xs font-semibold text-primary">지금 할 행동</p>
            <p className="mt-1 text-sm font-semibold leading-relaxed text-on-surface">{action}</p>
          </section>
        )
      )}
      {draftTone.drafts && resultId && (
        <MessageDrafts
          drafts={draftTone.drafts}
          onSent={(tone) => useHistoryStore.getState().setSentTone(resultId, tone)}
          tone={draftTone.tone}
          onTone={isLive ? draftTone.changeTone : undefined}
          loading={draftTone.loading}
        />
      )}
      {action && !isLive && resultId && (
        <CheckinCard
          initial={storedResult?.checkin}
          action={action}
          onSave={(checkin) => useHistoryStore.getState().setCheckin(resultId, checkin)}
          onContinue={(snapshot) => {
            useReadingStore.getState().setPrevious(snapshot);
            navigate(`/reading/${storedResult!.request.themeId}`);
          }}
        />
      )}

      {/* Accordion Sections */}
      <section className="mt-5 space-y-3">
        {positionSections.map(
          (sec, i) => {
            const isOpen = openSection === i;
            const hasContent = sec.content.length > 0;
            return (
              <div key={i} className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest">
                <button
                  onClick={() => setOpenSection(isOpen ? -1 : i)}
                  className="flex w-full items-center justify-between px-4 py-3.5"
                >
                  <span className="text-sm font-semibold text-on-surface">{sec.title}</span>
                  <span className="material-symbols-outlined text-on-surface-variant">
                    {isOpen ? "expand_less" : "expand_more"}
                  </span>
                </button>
                {isOpen && (
                  <div className="border-l-2 border-primary mx-4 mb-4 pl-3">
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-on-surface">
                      {hasContent ? sec.content : ""}
                    </p>
                  </div>
                )}
              </div>
            );
          },
        )}
      </section>

      {verdict && <VerdictBadge verdict={verdict} reasons={verdictReasons} />}
      {verdictWithheld && (
        <p className="mt-4 rounded-lg border border-outline-variant p-3 text-sm text-on-surface">
          돈, 건강, 법률이 걸린 고민에는 카드가 결론을 내리지 않아요. 결정은 전문가와 상의해 주세요.
        </p>
      )}
      {/* Overall advice: the only part generated by the LLM */}
      <section
        aria-labelledby="advice-title"
        aria-live="polite"
        className="mt-3 min-h-28 rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-3.5"
      >
        <h2 id="advice-title" className="text-sm font-semibold text-on-surface">
          {ADVICE_TITLE}
        </h2>
        <p className="mt-2 whitespace-pre-wrap border-l-2 border-primary pl-3 text-sm leading-relaxed text-on-surface">
          {advice || (isStreaming ? "점하나가 흐름을 정리하고 있어요" : "")}
          {isStreaming && <span className="ml-0.5 inline-block h-3.5 w-1 animate-pulse bg-primary" />}
        </p>
        {/* Be honest when the LLM did not answer in time and the static text is shown */}
        {isLive && stream.source === "fallback" && (
          <p className="mt-2 text-xs text-on-surface-variant">지금은 기본 해석을 보여 드려요</p>
        )}
      </section>

      {/* Entertainment and AI notice (docs/renewal/2026-12-14/12-legal-policy.md sections 5, 6) */}
      <p className="mt-3 px-1 text-xs leading-relaxed text-on-surface-variant">
        <span>{DISCLOSURE}</span> 의료, 법률, 재정 판단은 전문가와 상의하세요.
      </p>

      <p className="mt-1 px-1 text-xs leading-relaxed text-on-surface-variant">
        공유하면 링크를 아는 사람은 누구나 30일 동안 볼 수 있어요. 적은 고민이 풀이에 담겼을 수 있으니 확인해 주세요.
      </p>

      {/* Ad Slot */}
      <div className="mt-6">
        <BannerSlot />
      </div>

      {/* Share Toast */}
      {shareToast && (
        <div className="fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full bg-on-surface px-5 py-2.5 text-sm text-surface shadow-lg">
          {shareToast}
        </div>
      )}

      {/* Sticky Footer */}
      <div className="fixed inset-x-0 bottom-0 mx-auto flex max-w-screen-sm gap-3 bg-surface/80 px-5 py-3 backdrop-blur-sm">
        <button
          onClick={handleShare}
          disabled={sharing || isStreaming}
          className="rounded-2xl border border-outline-variant px-6 py-3.5 text-sm font-semibold text-on-surface disabled:opacity-50"
        >
          {sharing ? "공유 중..." : "공유하기"}
        </button>
        <Link
          to="/"
          className="flex-1 rounded-2xl bg-secondary py-3.5 text-center text-sm font-semibold text-on-secondary"
        >
          점 하나 더 찍어볼까?
        </Link>
      </div>
    </div>
  );
}
