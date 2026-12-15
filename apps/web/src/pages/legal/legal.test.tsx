import { describe, it, expect, vi, beforeEach } from "vitest";

// App imports shareService, which creates a Supabase client at import time.
vi.hoisted(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-anon-key");
});

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import App from "@/App";
import { DISCLOSURE } from "@/lib/disclosure";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

// jsdom does not implement scrolling.
beforeEach(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});

describe("legal pages", () => {
  it("starts at the top of the page (footer links sit at the bottom of home)", () => {
    renderAt("/privacy");
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
  });

  it("renders the terms of service at /terms", () => {
    renderAt("/terms");
    expect(screen.getByRole("heading", { level: 1, name: "이용약관" })).toBeInTheDocument();
    expect(screen.getByText(/생성형 인공지능을 이용해/)).toBeInTheDocument();
    expect(screen.getAllByText(/초안/).length).toBeGreaterThan(0);
  });

  it("renders the privacy policy at /privacy", () => {
    renderAt("/privacy");
    expect(
      screen.getByRole("heading", { level: 1, name: "개인정보처리방침" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/초안/).length).toBeGreaterThan(0);
  });

  it("privacy policy matches the web app: no ad ID, no encryption claim, LLM processing listed", () => {
    const { container } = renderAt("/privacy");
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/GAID|IDFA|광고 식별자/);
    expect(text).not.toMatch(/AES 암호화/);
    expect(text).toMatch(/암호화로 보호되지 않습니다/);
    expect(text).toMatch(/AI 해석 생성/);
    expect(text).toMatch(/카드 번호/);
    // Everything useSummaryStream sends, and everything kept on the device
    for (const item of ["고민", "상대가 마지막으로 보낸 말", "상황 보충", "행동 후기", "일간", "십신", "생년월일"]) {
      expect(text).toContain(item);
    }
    expect(text).not.toMatch(/직접 쓴 글이나 개인정보는 보내지 않습니다|생년월일 같은 정보를 입력받지 않습니다/);
  });
});

describe("home footer", () => {
  it("links to the in-app terms and privacy pages", () => {
    renderAt("/");
    expect(screen.getByRole("link", { name: "이용약관" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "개인정보처리방침" })).toHaveAttribute(
      "href",
      "/privacy",
    );
    expect(document.body.innerHTML).not.toContain("notion.so");
  });

  it("shows the entertainment and AI disclosure", () => {
    renderAt("/");
    expect(screen.getByText(DISCLOSURE)).toBeInTheDocument();
  });
});
