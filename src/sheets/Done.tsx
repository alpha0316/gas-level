import type React from 'react';
import { TickIcon } from '../components/Icons';

/** The confirmation every flow ends on. */
export function Done({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <>
      <div className="done">
        <div className="tick"><TickIcon /></div>
        <h3 id="sheetTitle">{title}</h3>
        <p className="sub">{children}</p>
      </div>
      <button className="go" onClick={onClose}>Done</button>
    </>
  );
}
