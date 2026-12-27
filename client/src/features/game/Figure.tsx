/** A paper standee for the flat table. Players are told apart by what they wear on their head, never by a house. A lit lamp means alive. */
const HATS = [
  // wide straw hat
  'M10 33C30 12 42 5 50 4C58 5 70 12 90 33C72 40 28 40 10 33Z',
  // helmet with two horns
  'M35 32C33 14 42 8 50 8C58 8 67 14 65 32L58 28L42 28ZM36 17C26 16 20 9 20 0C27 8 34 9 40 10ZM64 17C74 16 80 9 80 0C73 8 66 9 60 10Z',
  // hood with a point
  'M31 42C29 20 40 9 53 2C52 9 56 13 62 19C69 26 70 34 69 42L61 30L39 30Z',
  // topknot and headband
  'M36 30C35 17 42 12 48 11C44 7 46 1 52 2C58 3 58 9 53 11C60 12 66 18 64 30ZM64 24L82 19L79 25L88 27L66 29Z',
];

export function Figure({ seat, fallen }: { seat: number; fallen?: boolean }) {
  return (
    <svg className={`figure${fallen ? ' fallen' : ''}`} viewBox="0 0 100 130" aria-hidden="true">
      <g className="figure-lamp">
        <path d="M-15 94h22v27h-22Z" /><path d="M-18 90h28v6h-28ZM-16 120h24v5h-24ZM-5 95v26M-10 90c0-9 12-9 12 0" fill="none" stroke="#15161a" strokeWidth="3" />
      </g>
      <g className="figure-body">
        <path d="M58 45C76 40 84 53 99 43C95 58 78 60 63 54Z" fill="#c9d0dc" stroke="#15161a" strokeWidth="1.5" />
        <path d="M50 38C36 40 29 50 25 68C21 88 15 104 6 122L17 119L23 126L32 120L41 127L50 121L60 127L69 120L78 126L84 119L94 122C85 104 79 88 75 68C71 50 64 40 50 38Z" fill="#17181d" />
        <path d="M37 58C33 78 29 96 24 112M45 62C43 82 41 98 38 114M57 62C59 82 61 98 64 114M65 58C69 78 72 94 78 110" fill="none" stroke="#5b606b" strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="50" cy="32" rx="14" ry="14" fill="#101115" />
        <path d="M39 30C46 28 54 28 61 30L60 35.5C54 34 46 34 40 35.5Z" fill="#e8e3d8" />
        <path d="M44 32.2h4M52.5 32.2h4" stroke="#101115" strokeWidth="2.2" />
        <path d={HATS[seat % HATS.length]} fill="#24262c" stroke="#0b0c0f" strokeWidth="1.5" />
        <path d="M34 47C42 53 58 53 66 47L65 53C57 58 43 58 35 53Z" fill="#c9d0dc" />
      </g>
    </svg>
  );
}
