import { describe, it, expect, vi, beforeEach } from "vitest";
const insert = vi.fn();
const rpc = vi.fn();
const from = vi.fn(() => ({ insert }));
vi.mock("@/lib/supabase", () => ({ supabase: { from, rpc } }));
const { saveSharedReading, getSharedReading } = await import("@/lib/shareService");
const data = { themeId: "love-heart", themeTitle: "그 사람의 마음", cards: [], interpretation: "i", summary: "s" };

describe("shareService", () => {
  beforeEach(() => vi.clearAllMocks());
  it("makes the id on the device, so saving needs no read access to the table", async () => {
    insert.mockResolvedValue({ error: null });
    const id = await saveSharedReading(data);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ id, theme_id: "love-heart" }));
  });
  it("reads one reading by id through the function, never the table", async () => {
    rpc.mockResolvedValue({ data: [{ id: "x" }], error: null });
    expect(await getSharedReading("x")).toEqual({ id: "x" });
    expect(rpc).toHaveBeenCalledWith("get_shared_reading", { share_id: "x" });
    expect(from).not.toHaveBeenCalled();
  });
  it("returns null when missing or expired", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    expect(await getSharedReading("x")).toBeNull();
  });
});
