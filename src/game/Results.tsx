"use client";
import Link from "next/link";
import { formatTime } from "@/lib/race/laps";
import type { RaceResults } from "@/game/useDrive";

/** End-of-race screen: finishing order, lap times, fastest lap and the local personal best. */
export function Results({ results }: { results: RaceResults }) {
  const { standings, pb } = results;
  const me = standings.find((r) => r.self)!;
  return (
    <div className="pause results" role="dialog" aria-label="תוצאות" data-testid="results">
      <div className="panel results-panel">
        <h1>תוצאות המרוץ</h1>
        <p className="results-place">
          סיימת במקום <b className="gauge-digits" data-testid="results-place">{me.place}</b>
        </p>
        <table className="results-table">
          <thead>
            <tr><th>מקום</th><th>נהג</th><th>זמן כולל</th><th>הקפה מהירה</th></tr>
          </thead>
          <tbody>
            {standings.map((r) => (
              <tr key={r.name} className={r.self ? "me" : undefined} data-testid="results-row">
                <td className="gauge-digits">{r.place}</td>
                <td>{r.name}</td>
                <td className="gauge-digits">{r.finished ? formatTime(r.total) : "לא סיים"}</td>
                <td className="gauge-digits">{formatTime(r.best)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2>זמני ההקפות שלך</h2>
        <ul className="results-laps" data-testid="results-laps">
          {me.lapTimes.map((t, i) => (
            <li key={i} className={t === me.best ? "best" : undefined}>
              <span>הקפה {i + 1}</span> <span className="gauge-digits">{formatTime(t)}</span>
            </li>
          ))}
        </ul>
        <p>
          הקפה מהירה ביותר: <b className="gauge-digits" data-testid="results-best-lap">{formatTime(me.best)}</b>
        </p>
        <p className="results-pb" data-testid="results-pb">
          שיא אישי: <b className="gauge-digits" data-testid="results-pb-lap">{formatTime(pb.pb.bestLap)}</b> להקפה,{" "}
          <b className="gauge-digits">{formatTime(pb.pb.bestRace)}</b> למרוץ
          {(pb.newBestLap || pb.newBestRace) && <span className="new-record" data-testid="results-new-record"> שיא חדש!</span>}
        </p>
        <a href="/drive" className="button">מרוץ נוסף</a>
        <Link href="/" className="button secondary">חזרה לתפריט</Link>
      </div>
    </div>
  );
}
