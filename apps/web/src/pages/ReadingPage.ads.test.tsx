import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useParams } from "react-router";
import ReadingPage from "@/pages/ReadingPage";

type Pushed = Record<string, unknown>;
const events = (name: string) => (window.dataLayer ?? []).filter((e: Pushed) => e.event === name);

function ResultProbe() {
  const { resultId } = useParams();
  const location = useLocation();
  return <pre data-testid="probe">{JSON.stringify({ resultId, state: location.state })}</pre>;
}

function renderAndViewResult() {
  render(
    <MemoryRouter initialEntries={["/reading/daily-today"]}>
      <Routes>
        <Route path="/reading/:themeId" element={<ReadingPage />} />
        <Route path="/result/:resultId" element={<ResultProbe />} />
      </Routes>
    </MemoryRouter>,
  );
  const cta = screen.getByRole("button", { name: /점 보기/ });
  screen
    .getAllByRole("button")
    .filter((b) => b !== cta)
    .slice(0, 3)
    .forEach((b) => fireEvent.click(b));
  fireEvent.click(cta);
  return JSON.parse(screen.getByTestId("probe").textContent ?? "{}");
}

describe("ReadingPage ad wiring", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    window.dataLayer = [];
  });

  it("skips the interstitial on the first reading and records why", () => {
    const probe = renderAndViewResult();

    expect(probe.resultId).toEqual(expect.any(String));
    expect(probe.resultId.length).toBeGreaterThan(0);
    expect(probe.state).toEqual({ interstitial: false });
    expect(events("view_result_click")[0]).toMatchObject({ theme_id: "daily-today", reading_index: 1 });
    expect(events("ad_interstitial")[0]).toMatchObject({ shown: false, reason: "first_reading", reading_index: 1 });
  });

  it("shows the interstitial on the second reading of the session", () => {
    sessionStorage.setItem("jh_reading_n", "1");
    const probe = renderAndViewResult();

    // The frequency rule picks this reading, but no real ad exists yet (HAS_AD_CONTENT is false),
    // so nothing is drawn and the event must not count it as an impression.
    expect(probe.state).toEqual({ interstitial: true });
    expect(events("ad_interstitial")[0]).toMatchObject({
      shown: false,
      eligible: true,
      reason: "no_ad_content",
      reading_index: 2,
    });
  });

  it("records frequency as the reason when the rule skips the ad", () => {
    sessionStorage.setItem("jh_reading_n", "2");
    renderAndViewResult();

    expect(events("ad_interstitial")[0]).toMatchObject({ shown: false, reason: "frequency", reading_index: 3 });
  });
});
