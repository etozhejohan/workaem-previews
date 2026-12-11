// Read just the package relationships and model parts. Thumbnails, gcode and
// slicer settings never need to be inflated to estimate mesh geometry.
const inputLimit = 16 * 1024 * 1024
const decodedLimit = 48 * 1024 * 1024
const corrupt = () => { throw new Error('Повреждён ZIP-контейнер 3MF. Экспортируйте файл ещё раз.') }
const oversized = () => { throw new Error('Распакованная модель 3MF слишком велика. Упростите её или загрузите детали отдельно.') }
const crcTable = Uint32Array.from({length:256}, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0)
  return value >>> 0
})

function checksum(bytes) {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255]
  return (crc ^ 0xffffffff) >>> 0
}

async function inflate(source, expectedSize) {
  let decompress
  try { decompress = new DecompressionStream('deflate-raw') }
  catch { throw new Error('Обновите браузер для чтения сжатого 3MF или экспортируйте модель в STL.') }
  // The compressed member is already in memory. Pass its view directly so
  // WebKit can decode it even when the page disallows blob URL requests.
  const compressed = new ReadableStream({
    start(controller) { controller.enqueue(source); controller.close() },
  })
  const reader = compressed.pipeThrough(decompress).getReader()
  const output = new Uint8Array(expectedSize)
  let offset = 0
  try {
    while (true) {
      const {done, value} = await reader.read()
      if (done) break
      if (offset + value.length > expectedSize) {
        await reader.cancel()
        corrupt()
      }
      output.set(value, offset)
      offset += value.length
    }
  } catch { corrupt() }
  finally { reader.releaseLock() }
  if (offset !== expectedSize) corrupt()
  return output
}

export function modelArchive(buffer) {
  const bytes = new Uint8Array(buffer)
  if (bytes.length > inputLimit) throw new Error('Выберите файл 3MF размером до 16 МБ.')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const u16 = at => view.getUint16(at, true)
  const u32 = at => view.getUint32(at, true)
  const decoder = new TextDecoder()
  let end = bytes.length - 22
  const earliest = Math.max(0, end - 65535)
  for (; end >= earliest; end--) {
    if (u32(end) === 0x06054b50 && end + 22 + u16(end+20) === bytes.length) break
  }
  if (end < earliest || u16(end+4) || u16(end+6)) corrupt()
  const count = u16(end+10)
  const directory = u32(end+16)
  if (!count || count > 8192 || u16(end+8) !== count || directory + u32(end+12) !== end) corrupt()
  const entries = new Map()
  let cursor = directory
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || u32(cursor) !== 0x02014b50) corrupt()
    const nameEnd = cursor + 46 + u16(cursor+28)
    const next = nameEnd + u16(cursor+30) + u16(cursor+32)
    if (next > end || u16(cursor+34)) corrupt()
    const name = decoder.decode(bytes.subarray(cursor+46,nameEnd)).replace(/^\.\//,'').toLowerCase()
    if (entries.has(name)) corrupt()
    entries.set(name, {flags:u16(cursor+8), method:u16(cursor+10), crc:u32(cursor+16),
      compressed:u32(cursor+20), size:u32(cursor+24), local:u32(cursor+42)})
    cursor = next
  }
  if (cursor !== end) corrupt()
  let total = 0
  return {
    has: name => entries.has(name.toLowerCase()),
    async read(name) {
      const item = entries.get(name.toLowerCase())
      if (!item) throw new Error('В архиве 3MF отсутствует указанная часть сборки.')
      if (item.flags & 1 || ![0,8].includes(item.method)) {
        throw new Error('Эта часть 3MF зашифрована или использует неподдерживаемое сжатие.')
      }
      total += item.size
      if (total > decodedLimit) oversized()
      const {local} = item
      if (local + 30 > directory || u32(local) !== 0x04034b50 || u16(local+8) !== item.method) corrupt()
      const start = local + 30 + u16(local+26) + u16(local+28)
      if (start + item.compressed > directory || (!item.method && item.size !== item.compressed)) corrupt()
      const source = bytes.subarray(start, start+item.compressed)
      const result = item.method ? await inflate(source,item.size) : source
      if (checksum(result) !== item.crc) corrupt()
      const encoding = result[0] === 255 && result[1] === 254 ? 'utf-16le'
        : result[0] === 254 && result[1] === 255 ? 'utf-16be' : 'utf-8'
      try { return new TextDecoder(encoding,{fatal:true}).decode(result) }
      catch { throw new Error('Не удалось прочитать кодировку XML в файле 3MF.') }
    },
  }
}
