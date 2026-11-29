import { randomUUID } from "node:crypto"
import { supabaseAdminHeaders, supabaseUrl } from "./supabase-admin.js"

const bucket = process.env.SUPABASE_PHOTOS_BUCKET ?? "fotos-perfil"
const maxBytes = 5 * 1024 * 1024
const signedUrlSeconds = 24 * 60 * 60
const allowedTypes = ["image/jpeg", "image/png", "image/webp"] as const

type ImageType = (typeof allowedTypes)[number]

export class InvalidPhotoError extends Error {}

function decodePhoto(dataUrl: string): { bytes: Buffer; contentType: ImageType; extension: string } {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl)
  if (!match) throw new InvalidPhotoError("Foto inválida. Envie uma imagem JPEG, PNG ou WebP.")
  const contentType = match[1] as ImageType
  const bytes = Buffer.from(match[2], "base64")
  if (!bytes.length || bytes.length > maxBytes) throw new InvalidPhotoError("A foto deve ter no máximo 5 MB.")

  const isJpeg = contentType === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const isPng = contentType === "image/png" && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  const isWebp = contentType === "image/webp" && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP"
  if (!(isJpeg || isPng || isWebp)) throw new InvalidPhotoError("O conteúdo do arquivo não corresponde a uma imagem permitida.")

  const extension = contentType === "image/jpeg" ? "jpg" : contentType === "image/png" ? "png" : "webp"
  return { bytes, contentType, extension }
}

function objectUrl(path: string): string {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/")
  return `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`
}

export async function ensurePrivateProfilePhotoBucket(): Promise<void> {
  const bucketUrl = `${supabaseUrl}/storage/v1/bucket/${encodeURIComponent(bucket)}`
  const existing = await fetch(bucketUrl, { headers: supabaseAdminHeaders() })
  if (existing.ok) {
    const config = await existing.json() as { public?: boolean }
    if (config.public !== false) throw new Error("O bucket de fotos existente precisa ser privado.")
    return
  }
  const existingError = await existing.json().catch(() => null) as { message?: string; error?: string } | null
  const bucketMissing = existing.status === 404 ||
    (existing.status === 400 && (existingError?.message === "Bucket not found" || existingError?.error === "Bucket not found"))
  if (!bucketMissing) throw new Error("Não foi possível verificar o bucket privado de fotos.")

  const created = await fetch(`${supabaseUrl}/storage/v1/bucket`, {
    method: "POST",
    headers: supabaseAdminHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      id: bucket,
      name: bucket,
      public: false,
      file_size_limit: maxBytes,
      allowed_mime_types: [...allowedTypes],
    }),
  })
  if (created.ok) return
  if (created.status === 409) {
    const confirmed = await fetch(bucketUrl, { headers: supabaseAdminHeaders() })
    if (confirmed.ok && (await confirmed.json() as { public?: boolean }).public === false) return
  }
  throw new Error("Não foi possível criar o bucket privado de fotos.")
}

export async function uploadProfilePhoto(userId: string, dataUrl: string): Promise<string> {
  const image = decodePhoto(dataUrl)
  await ensurePrivateProfilePhotoBucket()
  const path = `${userId}/${randomUUID()}.${image.extension}`
  const body = new ArrayBuffer(image.bytes.length)
  new Uint8Array(body).set(image.bytes)
  const uploaded = await fetch(objectUrl(path), {
    method: "POST",
    headers: supabaseAdminHeaders({ "Content-Type": image.contentType, "x-upsert": "false" }),
    body,
  })
  if (!uploaded.ok) throw new Error("Não foi possível armazenar a foto com segurança.")
  return path
}

export async function signedPhotoUrl(photo: string | null | undefined): Promise<string | undefined> {
  if (!photo) return undefined
  // Compatibilidade temporária com fotos antigas gravadas como data URL ou URL remota.
  if (photo.startsWith("data:") || /^https:\/\//i.test(photo)) return photo

  const path = photo.replace(/^\/+/, "")
  if (path.includes("..") || path.includes("\\")) throw new Error("Caminho de foto inválido.")
  const encodedPath = path.split("/").map(encodeURIComponent).join("/")
  const response = await fetch(`${supabaseUrl}/storage/v1/object/sign/${encodeURIComponent(bucket)}/${encodedPath}`, {
    method: "POST",
    headers: supabaseAdminHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ expiresIn: signedUrlSeconds }),
  })
  if (!response.ok) throw new Error("Não foi possível gerar o acesso temporário à foto.")
  const result = await response.json() as { signedURL?: string; signedUrl?: string }
  const signed = result.signedURL ?? result.signedUrl
  if (!signed) throw new Error("O Storage não retornou o link temporário da foto.")
  return signed.startsWith("http") ? signed : `${supabaseUrl}${signed.startsWith("/") ? "" : "/"}${signed}`
}
