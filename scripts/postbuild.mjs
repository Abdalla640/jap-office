// Post-build packaging: Nitro bundles tesseract.js-core's JS but not its .wasm files.
// The assistant's on-device OCR needs them next to the bundled package.
import fs from 'node:fs'
import path from 'node:path'
const src = 'node_modules/tesseract.js-core'
const dst = '.output/server/node_modules/tesseract.js-core'
if (fs.existsSync(src) && fs.existsSync(dst)) {
  let n = 0
  for (const f of fs.readdirSync(src)) if (f.endsWith('.wasm')) { fs.copyFileSync(path.join(src, f), path.join(dst, f)); n++ }
  console.log(`postbuild: copied ${n} wasm files`)
}
