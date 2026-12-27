// Direcciones firmadas para R2 (la API de S3, SigV4 en la dirección). Pura: la usan la función y su prueba (src/lib/postImagesServer.test.ts).
export interface Store { endpoint: string; bucket: string; keyId: string; secret: string; region?: string }

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function mac(key: ArrayBuffer | Uint8Array, s: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey("raw", key as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, enc.encode(s));
}
/** encodeURIComponent, the way S3 wants it. */
const esc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());

/** A URL that lets whoever has it do ONE thing for `expires` seconds. `headers` go signed: the request must send exactly those. */
export async function presign(s: Store, o: { method: "GET" | "PUT" | "DELETE"; key: string; headers?: Record<string, string>; expires: number; now?: Date }): Promise<string> {
  const base = new URL(s.endpoint), region = s.region ?? "auto";
  const path = [...base.pathname.split("/"), s.bucket, ...o.key.split("/")].filter(Boolean).map(esc).join("/");
  const at = (o.now ?? new Date()).toISOString().replace(/[-:]|\.\d{3}/g, ""), day = at.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`;
  const heads = Object.entries({ ...o.headers, host: base.host }).map(([k, v]) => [k.toLowerCase(), v.trim()] as const).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const names = heads.map(h => h[0]).join(";");
  const query = Object.entries({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": `${s.keyId}/${scope}`, "X-Amz-Date": at, "X-Amz-Expires": String(o.expires), "X-Amz-SignedHeaders": names,
  }).map(([k, v]) => `${esc(k)}=${esc(v)}`).sort().join("&");
  const canonical = [o.method, `/${path}`, query, ...heads.map(([k, v]) => `${k}:${v}`), "", names, "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", at, scope, await sha(canonical)].join("\n");
  let k = await mac(enc.encode(`AWS4${s.secret}`), day);
  for (const part of [region, "s3", "aws4_request"]) k = await mac(k, part);
  return `${base.origin}/${path}?${query}&X-Amz-Signature=${hex(await mac(k, toSign))}`;
}
