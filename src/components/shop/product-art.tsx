import { getVariety } from "@/lib/domain/dates";

type Kind = "dates" | "syrup" | "honey" | "craft" | "sweet" | "other";

/** A tiny seeded generator so each product's picture is stable between visits. */
function seeded(text: string): () => number {
  let state = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    state ^= text.charCodeAt(index);
    state = Math.imul(state, 16777619);
  }
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(hex: string, amount: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const base = (value >> shift) & 255;
    const next = amount >= 0 ? base + (255 - base) * amount : base * (1 + amount);
    return Math.max(0, Math.min(255, Math.round(next)));
  };
  return `rgb(${channel(16)} ${channel(8)} ${channel(0)})`;
}

/**
 * A drawn picture of the product, used when the picture library has nothing
 * that fits (see `productPictureKey`). It is plainly a drawing, so it can stand
 * in for anything a farm lists without claiming to show it.
 */
export function ProductArt({
  id,
  kind,
  variety,
  className,
}: {
  id: string;
  kind: Kind;
  variety: string | null;
  className?: string;
}) {
  const random = seeded(id);
  const tone =
    kind === "dates"
      ? (getVariety(variety)?.color ?? "#a15a22")
      : kind === "honey"
        ? "#d89a1e"
        : kind === "syrup"
          ? "#5a2a12"
          : kind === "craft"
            ? "#b98f52"
            : "#b0652c";
  const gradient = `art-${id.replace(/[^a-z0-9]/gi, "")}`;

  return (
    <svg viewBox="0 0 320 240" className={className} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={shade(tone, 0.82)} />
          <stop offset="1" stopColor={shade(tone, 0.55)} />
        </linearGradient>
      </defs>
      <rect width="320" height="240" fill={`url(#${gradient})`} />
      {/* The mat the fruit sits on */}
      <g opacity="0.22" stroke={shade(tone, -0.35)} strokeWidth="1">
        {Array.from({ length: 12 }, (_, index) => (
          <line key={`h${index}`} x1="0" x2="320" y1={150 + index * 9} y2={150 + index * 9} />
        ))}
        {Array.from({ length: 30 }, (_, index) => (
          <line key={`v${index}`} x1={index * 12} x2={index * 12 - 30} y1="146" y2="240" />
        ))}
      </g>

      {kind === "dates" || kind === "sweet" || kind === "other"
        ? Array.from({ length: 13 }, (_, index) => {
            const column = index % 5;
            const row = Math.floor(index / 5);
            const cx = 82 + column * 40 + (row % 2) * 18 + (random() - 0.5) * 10;
            const cy = 128 + row * 30 + (random() - 0.5) * 8;
            const angle = (random() - 0.5) * 70;
            const depth = -0.18 - random() * 0.3;
            return (
              <g key={index} transform={`rotate(${angle} ${cx} ${cy})`}>
                <ellipse cx={cx + 3} cy={cy + 9} rx="25" ry="8" fill="#000" opacity="0.14" />
                <ellipse cx={cx} cy={cy} rx="25" ry="13" fill={shade(tone, depth)} />
                <ellipse cx={cx - 6} cy={cy - 5} rx="11" ry="3" fill="#fff" opacity="0.26" />
                <circle cx={cx + 24} cy={cy} r="2.4" fill={shade(tone, 0.45)} />
              </g>
            );
          })
        : null}

      {kind === "syrup" || kind === "honey" ? (
        <g>
          <ellipse cx="160" cy="206" rx="62" ry="10" fill="#000" opacity="0.16" />
          <rect x="112" y="84" width="96" height="120" rx="22" fill={shade(tone, -0.1)} />
          <rect x="112" y="84" width="96" height="120" rx="22" fill="#fff" opacity="0.08" />
          <rect x="124" y="98" width="12" height="86" rx="6" fill="#fff" opacity="0.28" />
          <rect x="122" y="60" width="76" height="30" rx="8" fill={shade(tone, 0.6)} />
          <rect x="126" y="132" width="68" height="44" rx="6" fill={shade(tone, 0.86)} />
          <rect x="136" y="144" width="48" height="5" rx="2.5" fill={shade(tone, -0.2)} opacity="0.7" />
          <rect x="144" y="156" width="32" height="4" rx="2" fill={shade(tone, -0.2)} opacity="0.45" />
        </g>
      ) : null}

      {kind === "craft" ? (
        <g>
          <ellipse cx="160" cy="204" rx="84" ry="12" fill="#000" opacity="0.16" />
          <path d="M84 110 Q160 92 236 110 L218 196 Q160 212 102 196 Z" fill={shade(tone, -0.08)} />
          <g stroke={shade(tone, -0.4)} strokeWidth="2" opacity="0.5">
            {Array.from({ length: 9 }, (_, index) => (
              <path key={index} d={`M${92 + index * 17} 112 L${106 + index * 13.5} 198`} />
            ))}
            {Array.from({ length: 5 }, (_, index) => (
              <path key={`r${index}`} d={`M${88 + index * 3} ${126 + index * 16} Q160 ${138 + index * 16} ${232 - index * 3} ${126 + index * 16}`} fill="none" />
            ))}
          </g>
          <ellipse cx="160" cy="110" rx="76" ry="12" fill={shade(tone, -0.3)} />
        </g>
      ) : null}
    </svg>
  );
}
