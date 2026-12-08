"use client";
import { useEffect, useState } from "react";
import { loadIdentity, saveIdentity, type Identity } from "@/lib/identity";

export default function Home() {
  const [ready, setReady] = useState(false);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [nick, setNick] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setIdentity(loadIdentity(localStorage));
    setReady(true);
  }, []);

  function login(e: React.FormEvent) {
    e.preventDefault();
    const id = saveIdentity(localStorage, nick);
    if (!id) return setError("נא להזין כינוי (1–16 תווים)");
    setError("");
    setIdentity(id);
  }

  return (
    <main className="screen">
      <div className="pines" aria-hidden />
      <div className="panel">
        <h1>Endless Drive</h1>
        {!ready ? null : identity ? (
          <>
            <p className="who">שלום, <strong>{identity.nickname}</strong></p>
            <button type="button">נגד המחשב</button>
            <button type="button" className="secondary">נגד חברים</button>
            <p className="gauges"><span className="gauge-digits">000 km/h</span></p>
            <button type="button" className="secondary" onClick={() => { localStorage.removeItem("endless-drive:identity"); setIdentity(null); setNick(""); }}>החלפת כינוי</button>
          </>
        ) : (
          <form onSubmit={login}>
            <p className="sub">מרוץ מהקוקפיט בהרים מושלגים בשקיעה</p>
            <label htmlFor="nick">כינוי</label>
            <input id="nick" value={nick} maxLength={16} autoComplete="off" onChange={(e) => setNick(e.target.value)} />
            <p className="error" role="alert">{error}</p>
            <button type="submit">כניסה</button>
          </form>
        )}
      </div>
    </main>
  );
}
