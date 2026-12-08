"use client";
import { useRef } from "react";
import Link from "next/link";
import { useDrive } from "@/game/useDrive";

export default function DrivePage() {
  const host = useRef<HTMLDivElement>(null);
  const { paused, resume } = useDrive(host);
  return (
    <div className="drive">
      <div ref={host} className="drive-canvas" data-testid="game" />
      {paused && (
        <div className="pause" role="dialog" aria-label="הפסקה">
          <div className="panel">
            <h1>הפסקה</h1>
            <button type="button" onClick={resume}>המשך</button>
            <Link href="/" className="button secondary">יציאה מהמרוץ</Link>
          </div>
        </div>
      )}
    </div>
  );
}
