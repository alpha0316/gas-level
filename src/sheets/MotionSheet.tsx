import { useState } from 'react';

/** Shown when the app opens on an iPhone. iOS only shows its own permission popup after a tap, so this provides one. */
export function MotionSheet({ onAllow, onSkip }: { onAllow: () => Promise<void>; onSkip: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <div className="done">
        <div className="tick motion-ic" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="9" y="4" width="10" height="20" rx="2.5" /><path d="M4.5 9.5v9M23.5 9.5v9" />
          </svg>
        </div>
        <h3 id="sheetTitle">Tilt to move the gas</h3>
        <p className="sub">Allow motion access and the gas moves as you tilt or shake your phone.</p>
      </div>
      <button className="go" disabled={busy} onClick={async () => { setBusy(true); await onAllow(); }}>Turn on motion</button>
      <button className="later" onClick={onSkip}>Not now</button>
    </>
  );
}
