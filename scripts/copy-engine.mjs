import { createRequire } from 'node:module'
import { cpSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
const enginePath = require('stockfish').findEngine('lite-single')
const sourceDir = path.dirname(enginePath)
const targetDir = path.join(process.cwd(), 'public', 'engine')
mkdirSync(targetDir, { recursive: true })

for (const file of [path.basename(enginePath), path.basename(enginePath).replace(/\.js$/, '.wasm')]) {
  cpSync(path.join(sourceDir, file), path.join(targetDir, file))
}

console.log(`Copied Stockfish lite single-threaded engine to ${targetDir}`)
