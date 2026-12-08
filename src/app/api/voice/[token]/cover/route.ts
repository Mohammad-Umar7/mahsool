import { deletePhoto, putPhoto } from "@/lib/photos/route";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ token: string }> };

/** The farmer adds or replaces the photo of his farm, the one on its card. The body is the JPEG itself. */
export async function PUT(request: Request, { params }: Context) {
  const { token } = await params;
  return putPhoto(request, token, { kind: "cover" });
}

export async function DELETE(request: Request, { params }: Context) {
  const { token } = await params;
  return deletePhoto(request, token, { kind: "cover" });
}
