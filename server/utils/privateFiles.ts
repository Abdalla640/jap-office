// Private file storage for office-mail attachments (quarantine).
// Two backends, same storage_key namespace (e.g. tickets/<file_no>/<sha256>.pdf):
//  1) JAP_PRIVATE_FILES_DIR — a directory OUTSIDE the public web root on the
//     host (preferred on Hostinger: ../jap-private next to public_html).
//  2) Backblaze B2 (S3-compatible SigV4 PUT/GET) when B2_* env is set.
// Files are never served by URL: API handlers check the session first, then
// stream bytes through privateFileGet(). No hard deletes anywhere.
import { createHash, createHmac } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'

const KEY_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/
export function validStorageKey(key: string) {
  return KEY_RE.test(key) && !key.includes('..') && !key.includes('//')
}
function diskPath(key: string): string | null {
  const root = process.env.JAP_PRIVATE_FILES_DIR || ''
  if (!root || !validStorageKey(key)) return null
  const full = resolve(join(root, key))
  return full.startsWith(resolve(root) + sep) ? full : null
}
export function privateStorageConfigured() {
  return !!(process.env.JAP_PRIVATE_FILES_DIR ||
    (process.env.B2_ENDPOINT && process.env.B2_BUCKET && process.env.B2_KEY_ID && process.env.B2_APP_KEY))
}

const sha256 = (b: string | Buffer) => createHash('sha256').update(b).digest('hex')
const hmac = (k: string | Buffer, s: string) => createHmac('sha256', k).update(s).digest()
async function b2Request(method: 'GET' | 'PUT', key: string, body?: Buffer, mime?: string) {
  const ep = String(process.env.B2_ENDPOINT || '').replace(/\/+$/, '')
  const bucket = process.env.B2_BUCKET || '', id = process.env.B2_KEY_ID || '', secret = process.env.B2_APP_KEY || ''
  if (!ep || !bucket || !id || !secret || !validStorageKey(key)) return null
  const url = new URL(`${ep}/${bucket}/${key.split('/').map(encodeURIComponent).join('/')}`)
  const region = (url.host.match(/^s3[.-]([a-z0-9-]+)\./) || [])[1] || 'us-east-005'
  const amzdate = new Date().toISOString().replace(/[-:]|\.\d+/g, '').slice(0, 15) + 'Z'
  const datestamp = amzdate.slice(0, 8)
  const payloadHash = body ? sha256(body) : 'UNSIGNED-PAYLOAD'
  const headers: Record<string, string> = { host: url.host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzdate }
  if (method === 'PUT') headers['content-type'] = mime || 'application/octet-stream'
  const signed = Object.keys(headers).sort()
  const canonical = [method, url.pathname, '', signed.map(h => `${h}:${headers[h]}\n`).join(''), signed.join(';'), payloadHash].join('\n')
  const scope = `${datestamp}/${region}/s3/aws4_request`
  const toSign = ['AWS4-HMAC-SHA256', amzdate, scope, sha256(canonical)].join('\n')
  const kSigning = hmac(hmac(hmac(hmac(`AWS4${secret}`, datestamp), region), 's3'), 'aws4_request')
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${id}/${scope}, SignedHeaders=${signed.join(';')}, Signature=${createHmac('sha256', kSigning).update(toSign).digest('hex')}`
  try {
    const res = await fetch(url, { method, headers, body: body ? new Uint8Array(body) : undefined })
    if (!res.ok) return null
    return method === 'GET'
      ? { mime: res.headers.get('content-type') || 'application/octet-stream', data: Buffer.from(await res.arrayBuffer()) }
      : { mime: mime || 'application/octet-stream', data: Buffer.alloc(0) }
  } catch { return null }
}

export async function privateFilePut(key: string, data: Buffer, mime: string): Promise<boolean> {
  const path = diskPath(key)
  if (path) {
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, data)
    return true
  }
  return !!(await b2Request('PUT', key, data, mime))
}
export async function privateFileGet(key: string): Promise<{ mime: string, data: Buffer } | null> {
  const path = diskPath(key)
  if (path) {
    try { return { mime: 'application/octet-stream', data: await readFile(path) } } catch { return null }
  }
  return b2Request('GET', key)
}

// Magic-byte type sniffing: the real type wins over filename/mime claims.
export function sniffMime(data: Buffer): string {
  if (data.subarray(0, 4).toString('latin1') === '%PDF') return 'application/pdf'
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg'
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (data.subarray(0, 4).toString('latin1') === 'PK\x03\x04') return 'application/zip'
  return 'application/octet-stream'
}
export const EXT_FOR_MIME: Record<string, string> = {
  'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png', 'application/zip': '.zip',
}
