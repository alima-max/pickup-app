import { REFRACTION } from '@/lib/product-image-reveal';

// GLSL ES 3 translation of the supplied "Pattern refraction" WGSL main.ts.
// Fixed specialization: pattern=0, wrap=0, frost=0, center=50/50.
// Source/provenance and intentional omissions: docs/product-image-reveal.md.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform vec2 dims;
uniform float renderScale, amount, dispersion, angle, size, smoothness;
in vec2 uv;
out vec4 color;
const float PI = 3.14159265358979323846;
float heightAt(vec2 p, mat2 rotation) {
  vec2 pos = rotation * (p - dims * 0.5) / size;
  vec2 gridPos = fract(pos) * 2.0 - 1.0;
  float h = clamp(pow(sin((gridPos.x * 0.5 + 0.5) * PI), 0.7), 0.0, 1.0);
  return h * pow(h, smoothness);
}
vec3 normalAt(vec2 p, mat2 rotation) {
  float h = heightAt(p, rotation);
  float h1 = heightAt(p + vec2(0.125, 0.0), rotation);
  float v1 = heightAt(p + vec2(0.0, 0.125), rotation);
  return normalize(vec3(h - vec2(h1, v1), 0.0125));
}
vec4 sampleZero(vec2 p) {
  vec2 q = p / dims;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return vec4(0.0);
  return textureLod(source, clamp(q, 0.0, 1.0), 0.0);
}
void main() {
  vec2 localPos = uv * dims;
  float c = cos(angle), s = sin(angle);
  mat2 rotation = mat2(c, s, -s, c);
  vec4 accum = vec4(0.0);
  for (int i = 0; i < 6; i++) {
    for (int j = 0; j < 6; j++) {
      vec2 offset = vec2(float(i), float(j)) / 6.0 - 5.0 / 6.0 * 0.5;
      vec3 nor = normalAt(localPos + offset / renderScale, rotation);
      vec3 ray = vec3(0.0, 0.0, -1.0);
      vec4 r = sampleZero(localPos + refract(ray, nor, 1.333 + dispersion).xy * amount);
      vec4 g = sampleZero(localPos + refract(ray, nor, 1.333).xy * amount);
      vec4 b = sampleZero(localPos + refract(ray, nor, 1.333 - dispersion).xy * amount);
      accum += vec4(r.r, g.g, b.b, g.a);
    }
  }
  color = accum / 36.0;
}`;

export function createProductRefraction(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: true, premultipliedAlpha: false, antialias: false,
    depth: false, stencil: false, preserveDrawingBuffer: false,
  });
  if (!gl) throw new Error('WebGL2 unavailable');
  const shaders: WebGLShader[] = [];
  let program: WebGLProgram | null = null;
  let texture: WebGLTexture | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let disposed = false;
  let width = 0;
  let height = 0;
  let scale = 1;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    gl.useProgram(null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
    gl.deleteTexture(texture);
    gl.deleteVertexArray(vao);
    gl.deleteProgram(program);
    shaders.forEach(shader => gl.deleteShader(shader));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
  try {
    for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('Shader allocation failed');
      shaders.push(shader);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'Shader compile failed');
    }
    program = gl.createProgram();
    if (!program) throw new Error('Program allocation failed');
    shaders.forEach(shader => gl.attachShader(program!, shader));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Shader link failed');
    texture = gl.createTexture();
    vao = gl.createVertexArray();
    if (!texture || !vao) throw new Error('GPU allocation failed');
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const uniform = (name: string) => gl.getUniformLocation(program!, name);
    const uniforms = Object.fromEntries(['dims', 'renderScale', 'amount', 'dispersion', 'angle', 'size', 'smoothness'].map(name => [name, uniform(name)]));
    gl.uniform1i(uniform('source'), 0);
    gl.uniform1f(uniforms.angle, REFRACTION.angle);
    gl.uniform1f(uniforms.size, REFRACTION.size);
    gl.uniform1f(uniforms.smoothness, REFRACTION.seamlessness);
    return {
      prepare(image: HTMLImageElement, backgroundColor: string) {
        if (disposed) throw new Error('Renderer disposed');
        const box = canvas.getBoundingClientRect();
        const imageBox = image.getBoundingClientRect();
        width = box.width;
        height = box.height;
        scale = window.devicePixelRatio || 1;
        if (!width || !height || !image.naturalWidth) throw new Error('Image has no size');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        if (Math.max(canvas.width, canvas.height) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw new Error('Texture too large');
        const snapshot = document.createElement('canvas');
        snapshot.width = canvas.width;
        snapshot.height = canvas.height;
        const ctx = snapshot.getContext('2d');
        if (!ctx) throw new Error('Canvas2D unavailable');
        ctx.scale(snapshot.width / width, snapshot.height / height);
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, width, height);
        const css = getComputedStyle(image);
        const left = parseFloat(css.paddingLeft) + parseFloat(css.borderLeftWidth);
        const top = parseFloat(css.paddingTop) + parseFloat(css.borderTopWidth);
        const w = imageBox.width - left - parseFloat(css.paddingRight) - parseFloat(css.borderRightWidth);
        const h = imageBox.height - top - parseFloat(css.paddingBottom) - parseFloat(css.borderBottomWidth);
        const fit = css.objectFit;
        let ratio = fit === 'cover' ? Math.max(w / image.naturalWidth, h / image.naturalHeight) : Math.min(w / image.naturalWidth, h / image.naturalHeight);
        if (fit === 'none') ratio = 1;
        if (fit === 'scale-down') ratio = Math.min(1, ratio);
        const dw = fit === 'fill' ? w : image.naturalWidth * ratio;
        const dh = fit === 'fill' ? h : image.naturalHeight * ratio;
        const position = css.objectPosition.split(' ');
        const offset = (value: string, remaining: number) => {
          if (/^-?[\d.]+%$/.test(value)) return parseFloat(value) / 100 * remaining;
          if (/^-?[\d.]+px$/.test(value)) return parseFloat(value);
          throw new Error('Unsupported object-position');
        };
        if (position.length !== 2 || w <= 0 || h <= 0) throw new Error('Unsupported image geometry');
        const x = imageBox.left - box.left + left;
        const y = imageBox.top - box.top + top;
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        ctx.drawImage(image, x + offset(position[0], w - dw), y + offset(position[1], h - dh), dw, dh);
        // A tainted snapshot throws here; never change image URLs or crossOrigin.
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, snapshot);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uniforms.dims, width, height);
        gl.uniform1f(uniforms.renderScale, scale);
        if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw new Error('Texture upload failed');
      },
      render(amount: number, dispersion: number) {
        if (disposed || gl.isContextLost()) throw new Error('Renderer unavailable');
        gl.uniform1f(uniforms.amount, amount);
        gl.uniform1f(uniforms.dispersion, dispersion);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (gl.getError() !== gl.NO_ERROR) throw new Error('GPU draw failed');
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
