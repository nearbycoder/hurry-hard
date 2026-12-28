// A small WebGL2 toolkit: programs with cached uniforms, targets, meshes.
import { SAFE } from './safe.js'

export class GL {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false })
    if (!gl) throw new Error('WebGL2 is not available')
    this.gl = gl
    this.canvas = canvas
    this.float = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float')
    gl.getExtension('OES_texture_float_linear')
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic')
    this.blocks = new Map()
    this.quad = gl.createVertexArray()
    this.calls = 0
  }

  program(vs, fs, defines = '') {
    const gl = this.gl
    const make = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler2DShadow;\n${defines}\n${SAFE}\n${src}`)
      gl.compileShader(s)
      return s
    }
    const p = gl.createProgram()
    const a = make(gl.VERTEX_SHADER, vs), b = make(gl.FRAGMENT_SHADER, fs)
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p)
    return new Program(this, p, a, b)
  }

  uniformBlock(name, floats) {
    const gl = this.gl, buffer = gl.createBuffer(), slot = this.blocks.size
    gl.bindBuffer(gl.UNIFORM_BUFFER, buffer)
    gl.bufferData(gl.UNIFORM_BUFFER, floats * 4, gl.DYNAMIC_DRAW)
    gl.bindBufferBase(gl.UNIFORM_BUFFER, slot, buffer)
    this.blocks.set(name, slot)
    return { data: new Float32Array(floats), upload() { gl.bindBuffer(gl.UNIFORM_BUFFER, buffer); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, this.data) } }
  }

  texture({ w, h, format = 'rgba8', data = null, filter = 'linear', wrap = 'clamp', wrapX = wrap, wrapY = wrap, mips = false, aniso = 0 }) {
    const gl = this.gl, t = gl.createTexture()
    const f = this.format(format)
    gl.bindTexture(gl.TEXTURE_2D, t)
    const levels = mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1
    gl.texStorage2D(gl.TEXTURE_2D, levels, f[0], w, h)
    const mode = { clamp: gl.CLAMP_TO_EDGE, repeat: gl.REPEAT, mirror: gl.MIRRORED_REPEAT }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mode[wrapX])
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, mode[wrapY])
    const lin = filter === 'linear'
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : lin ? gl.LINEAR : gl.NEAREST)
    if (aniso && this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, aniso)
    const tex = { t, w, h, f, mips, gl,
      write(d, x = 0, y = 0, ww = w, hh = h) { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, ww, hh, f[1], f[2], d) },
      image(img) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, f[1], f[2], img); if (mips) gl.generateMipmap(gl.TEXTURE_2D) },
      mip() { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D) },
      free() { gl.deleteTexture(t) } }
    if (data) tex.write(data)
    if (data && mips) tex.mip()
    return tex
  }

  format(name) {
    const gl = this.gl
    return {
      rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], srgb8: [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE], r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE],
      rgba16f: this.float ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
      r11f: this.float ? [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
      rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT], rg16f: [gl.RG16F, gl.RG, gl.HALF_FLOAT],
      depth: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT],
    }[name]
  }

  /** A framebuffer. `samples` adds a multisampled twin that `resolve` copies down. */
  target({ w, h, color = ['rgba16f'], depth = false, samples = 0, mips = false, compare = false, filter = 'linear', wrapX = 'clamp' }) {
    const gl = this.gl, fbo = gl.createFramebuffer()
    const tex = color.map(format => this.texture({ w, h, format, mips, filter, wrapX }))
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.t, 0))
    if (color.length) gl.drawBuffers(color.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE) }
    let depthTex = null
    if (depth) {
      depthTex = this.texture({ w, h, format: 'depth', filter: compare ? 'linear' : 'nearest' })
      if (compare) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex.t, 0)
    }
    const out = { fbo, w, h, tex, depth: depthTex, draw: fbo, samples: 0 }
    const extra = []
    if (samples > 1) {
      const ms = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms)
      color.forEach((f, i) => {
        const rb = gl.createRenderbuffer(); extra.push(rb)
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb)
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, this.format(f)[0], w, h)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.RENDERBUFFER, rb)
      })
      if (depth) {
        const rb = gl.createRenderbuffer(); extra.push(rb)
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb)
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb)
      }
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { out.draw = ms; out.samples = samples }
      else { extra.forEach(r => gl.deleteRenderbuffer(r)); extra.length = 0; gl.deleteFramebuffer(ms) }
    }
    out.resolve = () => {
      if (out.draw === fbo) return
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, out.draw)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo)
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
      if (depth) gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST)
    }
    out.free = () => {
      tex.forEach(t => t.free()); depthTex?.free(); extra.forEach(r => gl.deleteRenderbuffer(r))
      gl.deleteFramebuffer(fbo); if (out.draw !== fbo) gl.deleteFramebuffer(out.draw)
    }
    return out
  }

  bind(target) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.draw : null)
    gl.viewport(0, 0, target ? target.w : this.canvas.width, target ? target.h : this.canvas.height)
  }

  /**
   * attributes: { location: [data, size, type, normalized, integer] }, one buffer each.
   * instances: same shape, stepped per instance, dynamic.
   */
  mesh({ attributes, index, instances = null, mode }) {
    const gl = this.gl, vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    const types = new Map([[Float32Array, gl.FLOAT], [Uint8Array, gl.UNSIGNED_BYTE], [Int8Array, gl.BYTE], [Int16Array, gl.SHORT], [Uint16Array, gl.UNSIGNED_SHORT]])
    let count = 0
    for (const [loc, [data, size, normal = false, integer = false]] of Object.entries(attributes)) {
      const b = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, b)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      gl.enableVertexAttribArray(loc)
      if (integer) gl.vertexAttribIPointer(loc, size, types.get(data.constructor), 0, 0)
      else gl.vertexAttribPointer(loc, size, types.get(data.constructor), normal, 0, 0)
      count = data.length / size
    }
    const m = { vao, count, n: 1, mode: mode ?? gl.TRIANGLES, index: null }
    if (index) {
      m.index = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT
      m.count = index.length
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW)
    }
    if (instances) {
      const stride = Object.values(instances).reduce((a, b) => a + b, 0)
      const buf = gl.createBuffer()
      let cap = 0, off = 0
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      for (const [loc, size] of Object.entries(instances)) {
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4)
        gl.vertexAttribDivisor(loc, 1)
        off += size
      }
      m.stride = stride
      m.instances = (data, n) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf)
        if (n > cap) { cap = Math.max(n, cap * 2, 16); gl.bufferData(gl.ARRAY_BUFFER, cap * stride * 4, gl.DYNAMIC_DRAW) }
        if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * stride)
        m.n = n
      }
      m.n = 0
      m.instanced = true
    }
    gl.bindVertexArray(null)
    return m
  }

  draw(m) {
    const gl = this.gl
    if (!m.n) return
    gl.bindVertexArray(m.vao)
    this.calls++
    if (m.instanced) m.index ? gl.drawElementsInstanced(m.mode, m.count, m.index, 0, m.n) : gl.drawArraysInstanced(m.mode, 0, m.count, m.n)
    else m.index ? gl.drawElements(m.mode, m.count, m.index, 0) : gl.drawArrays(m.mode, 0, m.count)
  }

  screen(program, target, uniforms) {
    const gl = this.gl
    if (target !== undefined) this.bind(target)
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    program.use(uniforms)
    gl.bindVertexArray(this.quad)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
}

class Program {
  constructor(ctx, p, a, b) { Object.assign(this, { ctx, p, a, b, at: null }) }
  /** Compilation runs in parallel; the first use waits for it and reports errors. */
  link() {
    const gl = this.ctx.gl
    if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) {
      const log = [this.a, this.b].map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(this.p)
      const bad = [this.a, this.b].find(s => !gl.getShaderParameter(s, gl.COMPILE_STATUS))
      const line = Number(log.match(/ERROR: \d+:(\d+)/)?.[1])
      const text = bad && line ? gl.getShaderSource(bad).split('\n').slice(Math.max(0, line - 4), line + 2).join('\n') : ''
      throw new Error('Shader failed: ' + log + '\n' + text)
    }
    this.at = {}
    let unit = 0
    const n = gl.getProgramParameter(this.p, gl.ACTIVE_UNIFORMS)
    gl.useProgram(this.p)
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(this.p, i)
      const loc = gl.getUniformLocation(this.p, info.name)
      if (!loc) continue
      const name = info.name.replace('[0]', '')
      const sampler = info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_2D_SHADOW
      this.at[name] = { loc, type: info.type, unit: sampler ? unit++ : -1 }
      if (sampler) gl.uniform1i(loc, this.at[name].unit)
    }
    for (const [name, slot] of this.ctx.blocks) {
      const i = gl.getUniformBlockIndex(this.p, name)
      if (i !== gl.INVALID_INDEX) gl.uniformBlockBinding(this.p, i, slot)
    }
  }
  use(uniforms = {}) {
    const gl = this.ctx.gl
    if (!this.at) this.link()
    gl.useProgram(this.p)
    for (const k in uniforms) {
      const u = this.at[k]
      if (!u) continue
      const v = uniforms[k]
      if (u.unit >= 0) { gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, v.t); continue }
      switch (u.type) {
        case gl.FLOAT: v.length ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v); break
        case gl.INT: gl.uniform1i(u.loc, v); break
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break
      }
    }
  }
}
