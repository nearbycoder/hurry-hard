// Unpacks models.bin.gz into meshes with room for instances.
export async function loadModels(ctx, url, progress) {
  const res = await fetch(url)
  if (!res.ok) throw new Error('models: ' + res.status)
  // Some hosts unpack .gz on the way; look at the first bytes to tell.
  let buf = await res.arrayBuffer()
  const b = new Uint8Array(buf)
  if (b[0] === 0x1f && b[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const n = new DataView(buf).getUint32(0, true), heads = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = n + 4
  const out = {}, pad = c => Math.ceil(c / 4) * 4
  for (const h of heads) {
    let at = base + h.at
    const take = (T, count) => { const a = new T(buf, at, count); at += pad(count * T.BYTES_PER_ELEMENT); return a }
    const pos = take(Int16Array, h.n * 3), uv = take(Int16Array, h.n * 2), nrm = take(Int8Array, h.n * 3), col = take(Uint8Array, h.n * 4), mat = take(Uint8Array, h.n * 2)
    const attributes = { 0: [pos, 3, true], 1: [nrm, 3, true], 2: [col, 4, true], 3: [mat, 2, false, true], 4: [uv, 2, true] }
    const skin = h.rigged
    if (skin) { attributes[5] = [take(Uint8Array, h.n * 4), 4, false, true]; attributes[6] = [take(Uint8Array, h.n * 4), 4, true] }
    const index = take(h.wide ? Uint32Array : Uint16Array, h.tris * 3)
    out[h.name] = { head: h, skin, quant: h.quant, mesh: ctx.mesh({ attributes, index, instances: { 8: 4, 9: 4, 10: 4, 11: 4 } }), list: new Float32Array(16 * 8), n: 0 }
  }
  return out
}
