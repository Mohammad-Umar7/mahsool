import { deletePhoto, putPhoto } from "@/lib/photos/route";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ token: string; id: string }> };

/** The farmer adds or replaces his own photo of one product. The body is the JPEG itself. */
export async function PUT(request: Request, { params }: Context) {
  const { token, id } = await params;
  return putPhoto(request, token, { kind: "product", productId: id });
}

/** The farmer takes his photo down. The shop shows an illustration again. */
export async function DELETE(request: Request, { params }: Context) {
  const { token, id } = await params;
  return deletePhoto(request, token, { kind: "product", productId: id });
}
