import { positiveInt } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { openAttachment } from "@/services/files";

export async function GET(_: Request, { params }: RouteContext<"/berkas/[id]">) {
  const user = await requireUser();
  const id = positiveInt((await params).id);
  const file = id ? await openAttachment(user, id) : null;
  if (!file) return new Response("Berkas tidak ditemukan.", { status: 404 });
  return new Response(new Uint8Array(file.bytes), {
    headers: { "Content-Type": file.mime, "Cache-Control": "private, max-age=3600", "Content-Disposition": "inline" },
  });
}
