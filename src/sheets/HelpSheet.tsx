import { CloseIcon, Tile } from '../components/Icons';

const ROWS = [
  { title: 'Liquid At The Bottom', text: 'Cooking gas is stored as a liquid. It stays level with gravity, so it sloshes when you tilt your phone.',
    icon: <><path d="M12 3.5c3 3.6 5.5 6.7 5.5 10a5.5 5.5 0 0 1-11 0c0-3.3 2.5-6.4 5.5-10z" /><path d="M9.2 14.5a2.8 2.8 0 0 0 2.3 2.4" /></> },
  { title: 'Bubbles Rise And Pop', text: 'The liquid boils gently. Bubbles grow as they rise, gather at the surface and pop.',
    icon: <><circle cx="9" cy="15" r="4" /><circle cx="16" cy="8.5" r="2.8" /><circle cx="17.5" cy="16.5" r="1.6" /><path d="M7.4 13.6a1.8 1.8 0 0 1 1.5-.8" /></> },
  { title: 'More Gas, More Collisions', text: 'Touching bubbles merge. A fuller cylinder holds more bubbles, so they collide more often.',
    icon: <><circle cx="7.5" cy="12" r="3.5" /><circle cx="16.5" cy="12" r="3.5" /><path d="M12 5v2M12 17v2M9 6.5l.8 1.5M15 6.5l-.8 1.5" /></> },
  { title: 'Your Week At A Glance', text: 'Daily bars and the kg per day dial follow your level. Orange and red mark heavier days.',
    icon: <><rect x="4" y="3.5" width="16" height="17" rx="3" /><path d="M4 9h16M8.5 2.5v2M15.5 2.5v2M8 13.5h3M8 16.5h6" /></> },
];

export function HelpSheet({ onClose }: { onClose: () => void }) {
  return (
    <>
      <button className="how-x" aria-label="Close" onClick={onClose}><CloseIcon size={16} /></button>
      <h3 id="sheetTitle">How Your Gas Level Works</h3>
      <ul className="how-list">
        {ROWS.map(r => <li key={r.title}><Tile>{r.icon}</Tile><div><b>{r.title}</b><p>{r.text}</p></div></li>)}
      </ul>
    </>
  );
}
