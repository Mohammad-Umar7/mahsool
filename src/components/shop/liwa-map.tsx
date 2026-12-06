import Link from "next/link";
import { LIWA_LANDMARKS, LIWA_VILLAGES } from "@/lib/domain/liwa";
import { pick, type Locale } from "@/lib/i18n";

export type MapFarm = { slug: string; nameEn: string; nameAr: string; village: string };

const W = 1000;
const H = 520;
const px = (x: number) => 60 + x * (W - 120);
const py = (y: number) => 40 + y * (H - 110);

/** A smooth line through the villages: the crescent itself. */
function arcPath(): string {
  const points = LIWA_VILLAGES.map((village) => [px(village.x), py(village.y)] as const);
  let path = `M${points[0]![0]} ${points[0]![1]}`;
  for (let index = 1; index < points.length; index += 1) {
    const [x0, y0] = points[index - 1]!;
    const [x1, y1] = points[index]!;
    const mx = (x0 + x1) / 2;
    path += ` C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}`;
  }
  return path;
}

/**
 * The Liwa crescent, drawn. Farms sit on their village; the dunes of the Empty
 * Quarter lie to the south. It is a picture of the shape, not a survey.
 */
export function LiwaMap({ farms, locale, note }: { farms: MapFarm[]; locale: Locale; note: string }) {
  const arc = arcPath();
  return (
    <figure className="relative overflow-hidden rounded-3xl bg-oasis-900 text-white">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={note}>
        <defs>
          <linearGradient id="liwa-sand" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#12281e" />
            <stop offset="0.55" stopColor="#3a2a1c" />
            <stop offset="1" stopColor="#a0562a" />
          </linearGradient>
          <radialGradient id="liwa-glow" cx="50%" cy="30%" r="60%">
            <stop offset="0" stopColor="#f2a72b" stopOpacity="0.22" />
            <stop offset="1" stopColor="#f2a72b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill="url(#liwa-sand)" />
        <rect width={W} height={H} fill="url(#liwa-glow)" />

        {/* Dune crests of the Empty Quarter, south of the oases */}
        <g fill="none" stroke="#f7be55" strokeOpacity="0.22" strokeWidth="1.5">
          {Array.from({ length: 9 }, (_, index) => {
            const y = 300 + index * 26;
            const lift = 14 + index * 2;
            return (
              <path
                key={index}
                d={`M-20 ${y} C 160 ${y - lift}, 300 ${y + lift}, 480 ${y - lift * 0.6} S 820 ${y + lift}, 1020 ${y - lift}`}
              />
            );
          })}
        </g>

        {/* The band of palms along the arc */}
        <path d={arc} fill="none" stroke="#17855f" strokeOpacity="0.35" strokeWidth="34" strokeLinecap="round" />
        <path d={arc} fill="none" stroke="#3da57c" strokeOpacity="0.5" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />

        {LIWA_VILLAGES.map((village) => {
          const here = farms.filter((farm) => farm.village === village.key);
          const x = px(village.x);
          const y = py(village.y);
          return (
            <g key={village.key}>
              <circle cx={x} cy={y} r={here.length > 0 ? 5 : 3} fill={here.length > 0 ? "#f2a72b" : "#dcf0e6"} fillOpacity={here.length > 0 ? 1 : 0.55} />
              <text
                x={x}
                y={y - 16}
                textAnchor="middle"
                fontSize={village.major || here.length > 0 ? 15 : 12}
                fill="#fff"
                fillOpacity={village.major || here.length > 0 ? 0.95 : 0.5}
                style={{ fontFamily: "var(--font-sans)" }}
              >
                {pick(locale, village.nameEn, village.nameAr)}
              </text>
            </g>
          );
        })}

        {LIWA_LANDMARKS.map((landmark) => (
          <text
            key={landmark.key}
            x={px(landmark.x)}
            y={py(landmark.y)}
            textAnchor="middle"
            fontSize="13"
            letterSpacing={locale === "ar" ? 0 : 3}
            fill="#fad488"
            fillOpacity="0.55"
            style={{ fontFamily: "var(--font-sans)", textTransform: "uppercase" }}
          >
            {pick(locale, landmark.nameEn, landmark.nameAr)}
          </text>
        ))}

        {/* Farms: a pin you can follow to the farm page */}
        {farms.map((farm, index) => {
          const village = LIWA_VILLAGES.find((item) => item.key === farm.village);
          if (!village) return null;
          const x = px(village.x);
          const y = py(village.y);
          const below = index % 2 === 1;
          const labelY = below ? y + 58 : y - 58;
          const name = pick(locale, farm.nameEn, farm.nameAr);
          const width = Math.max(120, name.length * 9.5 + 34);
          return (
            <Link key={farm.slug} href={`/${locale}/farm/${farm.slug}`} aria-label={name}>
              <g className="cursor-pointer">
                <line x1={x} y1={y} x2={x} y2={below ? labelY - 16 : labelY + 16} stroke="#f2a72b" strokeWidth="1.5" />
                <circle cx={x} cy={y} r="11" fill="none" stroke="#f2a72b" strokeOpacity="0.6">
                  <animate attributeName="r" values="8;18;8" dur="3.2s" repeatCount="indefinite" />
                  <animate attributeName="stroke-opacity" values="0.7;0;0.7" dur="3.2s" repeatCount="indefinite" />
                </circle>
                <rect x={x - width / 2} y={labelY - 16} width={width} height="32" rx="16" fill="#f2a72b" />
                <text
                  x={x}
                  y={labelY + 5}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight="600"
                  fill="#10130e"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {name}
                </text>
              </g>
            </Link>
          );
        })}
      </svg>
      <figcaption className="absolute bottom-3 start-4 text-xs text-white/50">{note}</figcaption>
    </figure>
  );
}
