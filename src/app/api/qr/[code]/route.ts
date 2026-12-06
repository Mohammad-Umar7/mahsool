import { getDb } from "@/lib/db/client";
import { getFarmByStallCode } from "@/lib/db/queries/farms";
import { qrMatrix } from "@/lib/qr/matrix";
import { siteOrigin } from "@/lib/site";

export const dynamic = "force-dynamic";

/** The stall QR code as an SVG the farmer can print and put on the table. */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const farm = await getFarmByStallCode(await getDb(), code);
  if (!farm) return new Response("Not found", { status: 404 });

  const url = `${await siteOrigin()}/ar/s/${farm.stallCode}`;
  const rows = qrMatrix(url);
  const quiet = 4;
  const size = rows.length + quiet * 2;
  let path = "";
  rows.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) path += `M${x + quiet} ${y + quiet}h1v1h-1z`;
    });
  });
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="720" height="720" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#10130e"/></svg>`;
  return new Response(svg, {
    headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
