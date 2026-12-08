const KEY = "endless-drive:identity";

export type Identity = { id: string; nickname: string };

export function normalizeNickname(raw: string): string | null {
  const n = raw.trim().replace(/\s+/g, " ");
  return n.length >= 1 && n.length <= 16 ? n : null;
}

export function loadIdentity(storage: Pick<Storage, "getItem">): Identity | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (typeof v?.id === "string" && typeof v?.nickname === "string") return v;
  } catch {}
  return null;
}

/** Creates (or updates) the guest identity; the anonymous id is kept stable across nickname changes. */
export function saveIdentity(
  storage: Pick<Storage, "getItem" | "setItem">,
  rawNickname: string,
  newId: () => string = () => crypto.randomUUID(),
): Identity | null {
  const nickname = normalizeNickname(rawNickname);
  if (!nickname) return null;
  const identity = { id: loadIdentity(storage)?.id ?? newId(), nickname };
  storage.setItem(KEY, JSON.stringify(identity));
  return identity;
}
