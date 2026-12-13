import { describe, it, expect, beforeEach } from "vitest";
import { track } from "@/lib/analytics";

const last = () => window.dataLayer![window.dataLayer!.length - 1];

describe("analytics", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.dataLayer = [];
  });

  it("pushes the event with props and common identifiers to dataLayer", () => {
    track("test_event", { custom_prop: "value", count: 10 });

    expect(last()).toMatchObject({ event: "test_event", custom_prop: "value", count: 10 });
    expect(last().visitor_id).toEqual(expect.any(String));
    expect(last().session_id).toEqual(expect.any(String));
    expect(last().app_version).toEqual(expect.any(String));
    expect(last().visitor_id).not.toBe("");
  });

  it("keeps the same visitor_id and session_id across calls", () => {
    track("event_1");
    const first = last();
    track("event_2");

    expect(last().visitor_id).toBe(first.visitor_id);
    expect(last().session_id).toBe(first.session_id);
    expect(localStorage.getItem("jh_vid")).toBe(first.visitor_id);
  });

  it("creates dataLayer when it does not exist", () => {
    delete window.dataLayer;
    track("event_without_layer");
    expect(last().event).toBe("event_without_layer");
  });
});
