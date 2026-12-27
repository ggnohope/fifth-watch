/** The few signs on buttons that are not game symbols, drawn as strokes in the text colour. */
const PATHS = {
  book: 'M4 5c3-1.4 6-1.2 8 .6 2-1.8 5-2 8-.6v13.4c-3-1.3-6-1.1-8 .6-2-1.7-5-1.9-8-.6ZM12 5.6V19',
  sliders: 'M4 7h9M19 7h1M4 17h2M12 17h8M16 4.6v4.8M9 14.6v4.8',
  door: 'M10 4H5v16h5M9.5 12H20M16 7.8l4.2 4.2-4.2 4.2',
  chat: 'M4 5h16v11h-9l-4.5 4v-4H4Z',
  log: 'M8 6h12M8 12h12M8 18h12M3.8 6h.4M3.8 12h.4M3.8 18h.4',
  eye: 'M2.5 12C6.5 6 17.5 6 21.5 12 17.5 18 6.5 18 2.5 12ZM12 9.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2',
  people: 'M9 11.5a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8ZM2.5 20c.4-4 2.8-6 6.5-6s6.1 2 6.5 6M16 5.2a3.2 3.2 0 0 1 0 6M18 14.4c2.2.8 3.3 2.6 3.5 5.2',
  hand: 'M5.2 8.4l6-2.6 5.4 12.4-6 2.6ZM13 6.4l6.4 1-1.8 10.8',
  cards: 'M8.5 4.5h10.4v13.4H8.5ZM15.6 20.3H5.2V7',
  table: 'M12 6c5.2 0 9 1.9 9 4.4s-3.8 4.4-9 4.4-9-1.9-9-4.4S6.8 6 12 6ZM5.5 14v4.5M18.5 14v4.5',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.6l4.6 4.6L19 7.4',
  copy: 'M9 9h10v11H9ZM5.5 15H5V4h10v1.5',
  send: 'M4 12 20 5l-5 15-3.6-6.4ZM11.4 13.6 20 5',
  fold: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  more: 'M5.4 11a1 1 0 1 0 .01 0ZM12 11a1 1 0 1 0 .01 0ZM18.6 11a1 1 0 1 0 .01 0Z',
  scroll: 'M4.5 4.5h15M4.5 19.5h15M6.8 4.5v15M17.2 4.5v15M10 9h4M10 12h4M10 15h2.4',
  back: 'M5 5v5h5M5.6 10A7.5 7.5 0 1 1 4.6 14',
} as const;
export type IconId = keyof typeof PATHS;

export function Icon({ id, size = 22 }: { id: IconId; size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[id]} />
    </svg>
  );
}
