// Fetch an object from the private Backblaze B2 bucket (S3-compatible, SigV4 signed GET).
// Env: B2_KEY_ID, B2_APP_KEY, B2_BUCKET, B2_ENDPOINT (e.g. https://s3.us-east-005.backblazeb2.com)
// Returns null when B2 is not configured or the object cannot be fetched.
import crypto from 'node:crypto'

const sha256 = (b: crypto.BinaryLike) => crypto.createHash('sha256').update(b).digest('hex')
const hmac = (k: crypto.BinaryLike, s: string) => crypto.createHmac('sha256', k).update(s).digest()

export async function b2Get(key: string): Promise<{ mime: string, data: Buffer } | null> {
  const ep = String(process.env.B2_ENDPOINT || '').replace(/\/+$/, '')
  const bucket = process.env.B2_BUCKET || ''
  const id = process.env.B2_KEY_ID || ''
  const secret = process.env.B2_APP_KEY || ''
  if (!ep || !bucket || !id || !secret || !key) return null
  const url = new URL(`${ep}/${bucket}/${key.split('/').map(encodeURIComponent).join('/')}`)
  const host = url.host
  const region = (host.match(/^s3[.-]([a-z0-9-]+)\./) || [])[1] || 'us-east-005'
  const amzdate = new Date().toISOString().replace(/[-:]|\.\d+/g, '').slice(0, 15) + 'Z'
  const datestamp = amzdate.slice(0, 8)
  const headers: Record<string, string> = { host, 'x-amz-content-sha256': 'UNSIGNED-PAYLOAD', 'x-amz-date': amzdate }
  const signedHeaders = Object.keys(headers).sort().join(';')
  const canonicalHeaders = Object.keys(headers).sort().map(h => `${h}:${headers[h]}\n`).join('')
  const canonicalRequest = ['GET', url.pathname, '', canonicalHeaders, signedHeaders, 'UNSIGNED-PAYLOAD'].join('\n')
  const scope = `${datestamp}/${region}/s3/aws4_request`
  const stringToSign = ['AWS4-HMAC-SHA256', amzdate, scope, sha256(canonicalRequest)].join('\n')
  const kDate = hmac(`AWS4${secret}`, datestamp)
  const kRegion = hmac(kDate, region)
  const kService = hmac(kRegion, 's3')
  const kSigning = hmac(kService, 'aws4_request')
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex')
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${id}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  try {
    const res = await fetch(url, { headers })
    if (!res.ok) return null
    const mime = res.headers.get('content-type') || 'application/octet-stream'
    return { mime, data: Buffer.from(await res.arrayBuffer()) }
  } catch { return null }
}
