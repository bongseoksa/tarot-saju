import { describe, it, expect, vi, beforeEach } from "vitest";
vi.hoisted(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-anon-key");
});
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import App from "@/App";
import { CheckinCard } from "@/components/CheckinCard";
import { useReadingStore } from "@/stores/useReadingStore";
import { useHistoryStore } from "@/stores/useHistoryStore";
import { useBirthStore } from "@/stores/useBirthStore";

const at = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const CONCERN = "요즘 걸리는 게 있나요? (선택)";
const LAST = "상대가 마지막으로 보낸 말 (선택)";
const draw = () => { for (const b of screen.getAllByRole("button", { name: /카드 선택/ }).slice(0, 3)) fireEvent.click(b); };
const press = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const events = (name: string) => (window.dataLayer ?? []).filter((e) => e.event === name);
const cards = [
  { cardId: 16, positionIndex: 0, isReversed: false },
  { cardId: 9, positionIndex: 1, isReversed: true },
  { cardId: 17, positionIndex: 2, isReversed: false },
];

beforeEach(() => {
  vi.restoreAllMocks();
  window.scrollTo = vi.fn() as never;
  window.dataLayer = [];
  useReadingStore.getState().reset();
  useHistoryStore.getState().clear();
  useBirthStore.getState().clear();
});

describe("crisis wording stops the reading", () => {
  it.each([[CONCERN, "109"], [LAST, "109"]])("replaces the draw with help (%s)", (field, number) => {
    at("/reading/love-heart");
    type(screen.getByPlaceholderText(field), "죽고 싶다는 생각이 들어요");
    draw();
    press(/점 보기/);
    expect(screen.getByText("지금은 풀이를 멈추겠습니다.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: new RegExp(number) })).toHaveAttribute("href", `tel:${number}`);
    expect(screen.queryByRole("button", { name: /점 보기/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /카드 선택/ })).toBeNull();
    expect(JSON.stringify(window.dataLayer)).not.toMatch(/죽고|crisis/);
  });
  it("offers the violence helpline for violence", () => {
    at("/reading/love-heart");
    type(screen.getByPlaceholderText(CONCERN), "남편이 때렸어요");
    draw();
    press(/점 보기/);
    expect(screen.getByRole("link", { name: /1366/ })).toHaveAttribute("href", "tel:1366");
  });
  it("does not interrupt typing, and lets the user go back to the text", () => {
    at("/reading/love-heart");
    type(screen.getByPlaceholderText(CONCERN), "회사 때려");
    expect(screen.queryByText("지금은 풀이를 멈추겠습니다.")).toBeNull();
    draw();
    press(/점 보기/);
    press("다시 적기");
    expect(screen.getByPlaceholderText(CONCERN)).toHaveValue("회사 때려");
  });
  it("does not save a check-in note with crisis wording", () => {
    const onSave = vi.fn();
    render(<MemoryRouter><CheckinCard onSave={onSave} action="산책" onContinue={() => {}} /></MemoryRouter>);
    type(screen.getByPlaceholderText("어땠는지 한 줄로 남겨 주세요"), "살고 싶지 않아요");
    press("안 됐어요");
    press("저장");
    expect(screen.getByText("지금은 풀이를 멈추겠습니다.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "저장" })).toBeNull();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe("contact info is refused on the device", () => {
  it.each([CONCERN, LAST])("blocks the result button (%s)", (field) => {
    at("/reading/love-heart");
    for (const b of screen.getAllByRole("button", { name: /카드 선택/ }).slice(0, 3)) fireEvent.click(b);
    expect(screen.getByRole("button", { name: /점 보기/ })).toBeEnabled();
    type(screen.getByPlaceholderText(field), "010-1234-5678");
    expect(screen.getByText("연락처는 넣을 수 없어요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /점 보기/ })).toBeDisabled();
  });
  it("blocks saving a check-in note", () => {
    render(<CheckinCard onSave={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "됐어요" }));
    type(screen.getByPlaceholderText("어땠는지 한 줄로 남겨 주세요"), "me@example.com");
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
  });
});

describe("no verdict for money, health and legal worries", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("down"));
  });
  it("hides the badge while live and after it is saved", async () => {
    useReadingStore.setState({ themeId: "wealth-fortune", cards, context: { situation: "빚이 부담돼요" } });
    const { unmount } = at("/result/risky");
    expect(await screen.findByText("지금은 기본 해석을 보여 드려요")).toBeInTheDocument();
    expect(screen.queryByTestId("verdict-badge")).toBeNull();
    expect(screen.getByText(/카드가 결론을 내리지 않아요/)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "종합 조언" }).textContent).not.toMatch(/해 보세요|멈추세요|기다리세요/);
    unmount();
    at("/result/risky");
    expect(screen.queryByTestId("verdict-badge")).toBeNull();
  });
  it("keeps the badge for other worries", async () => {
    useReadingStore.setState({ themeId: "career-change", cards, context: { situation: "제안을 받았어요" } });
    at("/result/plain");
    expect(await screen.findByTestId("verdict-badge")).toBeInTheDocument();
  });
});

describe("unknown result address", () => {
  it("says the record is missing instead of showing an empty reading", () => {
    at("/result/nope");
    expect(screen.getByText("기록을 찾을 수 없어요")).toBeInTheDocument();
    expect(screen.queryByText("종합 조언")).toBeNull();
    expect(events("result_view")).toHaveLength(0);
  });
});

describe("birth date check", () => {
  const year = new Date().getFullYear();
  it.each([["0001-01-01", /1900년/], [`${year - 10}-01-01`, /만 14세/], [`${year + 1}-01-01`, /오늘 이후/]])("refuses %s", (value, message) => {
    at("/");
    type(screen.getByLabelText("생년월일"), value);
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(useBirthStore.getState().birth).toBeNull();
  });
});

describe("funnel events (spec 08 section 6)", () => {
  it("records home_view and reading_start once", () => {
    at("/").unmount();
    at("/reading/love-heart");
    expect(events("home_view")).toHaveLength(1);
    expect(events("reading_start")).toEqual([expect.objectContaining({ theme_id: "love-heart" })]);
  });
  it("records shared_view and labels the shared page as AI-made", async () => {
    const row = { id: "x", theme_id: "love-heart", theme_title: "그 사람의 마음", cards, interpretation: "### 종합 조언\n쉬어요", summary: "s" };
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify([row]), { status: 200, headers: { "Content-Type": "application/json" } }));
    at("/shared/7b1f0a52-0000-4000-8000-000000000000");
    expect(await screen.findByText(/AI가 생성/)).toBeInTheDocument();
    expect(events("shared_view")).toHaveLength(1);
  });
});

describe("sharing", () => {
  const open = async (share: () => Promise<void>) => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(null, { status: 201 }));
    Object.defineProperty(navigator, "share", { value: vi.fn(share), configurable: true });
    useHistoryStore.getState().addResult({ id: "r1", request: { themeId: "love-heart", cards }, interpretation: "### 종합 조언\n쉬어요", summary: "s", createdAt: new Date().toISOString() });
    at("/result/r1");
    expect(screen.getByText(/링크를 아는 사람은 누구나/)).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByText("공유하기")));
    Reflect.deleteProperty(navigator, "share");
  };
  it("does not call a cancelled share a failure", async () => {
    await open(() => Promise.reject(new DOMException("cancel", "AbortError")));
    expect(screen.queryByText("공유에 실패했어요")).toBeNull();
  });
  it("records share_click with the method", async () => {
    await open(() => Promise.resolve());
    expect(events("share_click")).toEqual([expect.objectContaining({ method: "web_share" })]);
  });
});
