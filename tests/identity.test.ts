import { describe, it, expect } from "vitest";
import { loadIdentity, saveIdentity } from "../src/lib/identity";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("identity", () => {
  it("saves a trimmed nickname and loads it back", () => {
    const s = mem();
    saveIdentity(s, "  רוכב  ", () => "id-1");
    expect(loadIdentity(s)).toEqual({ id: "id-1", nickname: "רוכב" });
  });
  it("rejects empty and over-long nicknames", () => {
    const s = mem();
    expect(saveIdentity(s, "   ")).toBeNull();
    expect(saveIdentity(s, "x".repeat(17))).toBeNull();
    expect(loadIdentity(s)).toBeNull();
  });
  it("keeps the anonymous id when the nickname changes", () => {
    const s = mem();
    saveIdentity(s, "א", () => "id-1");
    saveIdentity(s, "ב", () => "id-2");
    expect(loadIdentity(s)).toEqual({ id: "id-1", nickname: "ב" });
  });
  it("ignores corrupt storage", () => {
    expect(loadIdentity({ getItem: () => "{bad" })).toBeNull();
  });
});
