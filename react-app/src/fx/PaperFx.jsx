// Small paper effects that live on a card or page (not full-screen):
// tear drops that land and make the ink run, and paper flowers that bloom.

// Where tears land, as % of the text area. Fixed so it looks the same each
// time and never sits on the very edge.
const TEAR_SPOTS = [
  { x: 24, y: 38, s: 1 },
  { x: 63, y: 62, s: 1.25 },
  { x: 81, y: 30, s: 0.85 },
  { x: 41, y: 78, s: 1.1 },
  { x: 12, y: 70, s: 0.8 },
];

// A wet spot never has a clean edge: an ellipse pushed around by noise.
// `ring` draws only the edge, for the darker tide line where water stops.
function wetMask(seed, ring = false, core = false) {
  const shape = ring
    ? "fill='none' stroke='white' stroke-width='1.6'"
    : "fill='white'";
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><filter id='f' x='-30%' y='-30%' width='160%' height='160%'><feTurbulence type='fractalNoise' baseFrequency='0.045' numOctaves='3' seed='${seed}'/><feDisplacementMap in='SourceGraphic' scale='${ring ? 16 : 18}' xChannelSelector='R' yChannelSelector='G'/><feGaussianBlur stdDeviation='${ring ? 0.7 : core ? 3.2 : 2.2}'/></filter><ellipse cx='50' cy='50' rx='${core ? 22 : 36}' ry='${core ? 19 : 31}' ${shape} filter='url(%23f)'/></svg>`;
  return `url("data:image/svg+xml,${svg.replace(/</g, "%3C").replace(/>/g, "%3E").replace(/'/g, "%27")}")`;
}

const MASKS = TEAR_SPOTS.map((_, i) => ({
  wet: wetMask(i * 7 + 3),
  core: wetMask(i * 7 + 3, false, true),
  ring: wetMask(i * 7 + 3, true),
}));

// Each tear: a clear drop falls, sits as a bead for a moment with a few tiny
// splashes around it, then soaks in. The wet spot spreads with a ragged edge,
// the ink under it bleeds and blurs, and a faint tide line marks the edge.
export function TearDrops({ active, count = 4 }) {
  return (
    <span className={`tears ${active ? "is-crying" : ""}`} aria-hidden="true">
      {TEAR_SPOTS.slice(0, count).map((spot, i) => (
        <span
          key={i}
          className="tear"
          style={{
            "--tx": `${spot.x}%`,
            "--ty": `${spot.y}%`,
            "--ts": spot.s,
            "--td": `${0.25 + i * 0.7}s`,
            "--wet-mask": MASKS[i].wet,
            "--ring-mask": MASKS[i].ring,
            "--core-mask": MASKS[i].core,
          }}
        >
          <span className="tear-wet" />
          <span className="tear-wet tear-core" />
          <span className="tear-ring" />
          <span className="tear-splash" style={{ "--sx": "-16px", "--sy": "-9px", "--ss": 0.5 }} />
          <span className="tear-splash" style={{ "--sx": "15px", "--sy": "-12px", "--ss": 0.35 }} />
          <span className="tear-splash" style={{ "--sx": "19px", "--sy": "8px", "--ss": 0.42 }} />
          <span className="tear-drop" />
        </span>
      ))}
    </span>
  );
}

const FLOWER_COLORS = ["#ff9cc9", "#ffd23f", "#fff3e0", "#f7a8c4", "#b8e0b0"];

export function PaperFlowers({ active, spots }) {
  return (
    <span className={`paper-flowers ${active ? "is-blooming" : ""}`} aria-hidden="true">
      {spots.map((spot, i) => (
        <span
          key={i}
          className="paper-flower"
          style={{
            left: spot.x,
            top: spot.y,
            "--fs": spot.s || 1,
            "--fd": `${0.5 + i * 0.18}s`,
            "--fc": FLOWER_COLORS[i % FLOWER_COLORS.length],
            "--fr": `${(i * 47) % 60 - 30}deg`,
          }}
        >
          {Array.from({ length: 5 }, (_, p) => (
            <span key={p} className="paper-petal" style={{ "--p": p }} />
          ))}
          <span className="paper-flower-heart" />
        </span>
      ))}
    </span>
  );
}
