"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { loadIdentity, saveIdentity, NICKNAME_MAX, type Identity } from "@/lib/identity";

export default function Home() {
  const [hydrated, setHydrated] = useState(false);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [nick, setNick] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setIdentity(loadIdentity(localStorage));
    setHydrated(true);
  }, []);

  function login(e: React.FormEvent) {
    e.preventDefault();
    const saved = saveIdentity(localStorage, nick);
    if (!saved) return setError(`נא להזין כינוי (1–${NICKNAME_MAX} תווים)`);
    setError("");
    setIdentity(saved);
  }

  return (
    <main className="screen">
      <div className="pines" aria-hidden />
      <div className="panel">
        <h1>Endless Drive</h1>
        {!hydrated ? null : identity ? (
          <>
            <p className="who">שלום, <strong>{identity.nickname}</strong></p>
            <Link href="/drive" className="button" role="button">נגד המחשב</Link>
            <button type="button" className="secondary">נגד חברים</button>
            <p className="gauges"><span className="gauge-digits">000 km/h</span></p>
          </>
        ) : (
          <form onSubmit={login}>
            <p className="sub">מרוץ מהקוקפיט בהרים מושלגים בשקיעה</p>
            <label htmlFor="nick">כינוי</label>
            <input id="nick" value={nick} maxLength={NICKNAME_MAX} autoComplete="off" onChange={(e) => setNick(e.target.value)} />
            <p className="error" role="alert">{error}</p>
            <button type="submit">כניסה</button>
          </form>
        )}
      </div>
    </main>
  );
}
