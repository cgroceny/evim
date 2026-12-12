import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { HttpError } from "./cloud.js";

// A compressed private GET can return W/"..." even when put() requires
// the strong object ETag. Request the original representation in one read:
// fetching metadata separately could pair an old body with a newer revision.
export function createBlobRepo({ readBlob = get, writeBlob = put } = {}) {
  async function read(path) {
    const r = await readBlob(path, {
      access: "private",
      useCache: false,
      headers: { "Accept-Encoding": "identity" },
    });
    if (!r) return null;
    if (!r.blob.etag || r.blob.etag.startsWith("W/"))
      throw new HttpError(503, "Kayıt sürümü doğrulanamadı. Lütfen yeniden deneyin.");
    return { value: await new Response(r.stream).json(), etag: r.blob.etag };
  }
  async function write(path, value, etag) {
    try {
      // Legacy drafts can carry a compressed revision. Only use an actual
      // strong tag freshly read for this very same object and revision.
      if (etag?.startsWith("W/")) {
        const current = await read(path);
        if (!current || "W/" + current.etag !== etag)
          throw new HttpError(409, "Kayıt değişti. Taslağınızı koruyup güncel sürümü kontrol edin.");
        etag = current.etag;
      }
      return await writeBlob(path, JSON.stringify(value), {
        access: "private",
        addRandomSuffix: false,
        contentType: "application/json",
        ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
      });
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError || /already exists/i.test(e.message))
        throw new HttpError(409, "Bu kayıt başka bir cihazda değişti. Güncel sürümü yükleyin; yerel değişiklikleriniz korunuyor.");
      throw e;
    }
  }
  return { read, write };
}
export const blobRepo = createBlobRepo();
