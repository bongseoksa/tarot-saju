import { describe, it, expect, vi, beforeEach } from "vitest";
const insert = vi.fn();
const rpc = vi.fn();
const single = vi.fn();
const from = vi.fn(() => ({ insert, select: () => ({ eq: () => ({ gt: () => ({ single }) }) }) }));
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
  it("reads the table only while the database does not have the function yet", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
    single.mockResolvedValue({ data: { id: "x" }, error: null });
    expect(await getSharedReading("x")).toEqual({ id: "x" });

    from.mockClear();
    rpc.mockResolvedValue({ data: null, error: { code: "500" } });
    expect(await getSharedReading("x")).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });
  it("returns null when missing or expired", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    expect(await getSharedReading("x")).toBeNull();
  });
});
