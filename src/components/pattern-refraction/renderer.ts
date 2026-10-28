/// <reference types="@webgpu/types" />
/**
 * Standalone WebGPU host for Figma's "Pattern refraction" shader (published
 * tool 1650660515974921293, version 7050). `setup` and `render` are ported
 * from the supplied main.ts; the WGSL in pattern-refraction.wgsl is verbatim.
 * Only the Figma host plumbing (frame.input/output/state) is replaced.
 */
import shader from "./pattern-refraction.wgsl?raw";

export type PatternRefractionParams = {
  patternType: number;
  amount: number;
  seamlessness: number;
  frost: number;
  iorDispersion: number;
  pixelWrapMode: number;
  centerHandle: { x: number; y: number; radius: number; angle: number };
};

/** The instance on the product image in the Figma file. */
export const PRODUCT_REVEAL_PARAMS: PatternRefractionParams = {
  patternType: 0, // Lenticular
  amount: -22,
  seamlessness: 0,
  frost: 0,
  iorDispersion: 4,
  pixelWrapMode: 0, // Zero: transparent outside the image
  centerHandle: { x: 50, y: 50, radius: 8.15999984741211, angle: 45 },
};

export type PatternRefraction = {
  draw: (params: PatternRefractionParams) => void;
  dispose: () => void;
};

export function supportsWebGPU() {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

/**
 * Uploads `source` (already sized to the canvas's physical pixels) and
 * returns a renderer for that canvas. `onLost` fires if the device is lost
 * before `dispose`. Throws when WebGPU cannot be initialized, or when
 * `signal` aborts before the canvas is touched.
 */
export async function createPatternRefraction(
  canvas: HTMLCanvasElement,
  source: ImageBitmap,
  renderScale: number,
  { signal, onLost }: { signal: AbortSignal; onLost: () => void },
): Promise<PatternRefraction> {
  const { width, height } = source;
  const adapter = await navigator.gpu.requestAdapter();
  signal.throwIfAborted();
  if (!adapter) throw new Error("No WebGPU adapter");
  const device = await adapter.requestDevice();
  if (signal.aborted) {
    device.destroy();
    signal.throwIfAborted();
  }
  let disposed = false;
  device.lost.then(() => {
    if (!disposed) onLost();
  });

  const context = canvas.getContext("webgpu");
  if (!context) {
    device.destroy();
    throw new Error("No WebGPU canvas context");
  }
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: "premultiplied" });

  // Premultiplied in, premultiplied out, so transparent cutout edges average
  // the same way the native <img> composites them.
  const input = device.createTexture({
    size: [width, height],
    format: "rgba8unorm",
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  device.queue.copyExternalImageToTexture(
    { source },
    { texture: input, premultipliedAlpha: true },
    [width, height],
  );

  // --- setup(), from main.ts ---
  const shaderModule = device.createShaderModule({ code: shader });

  const uniformBuf = device.createBuffer({
    size: 48,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  const sampler = device.createSampler({
    addressModeU: "repeat",
    addressModeV: "repeat",
    magFilter: "linear",
    minFilter: "linear",
  });

  const samplerClamp = device.createSampler({
    addressModeU: "clamp-to-edge",
    addressModeV: "clamp-to-edge",
    magFilter: "linear",
    minFilter: "linear",
  });

  const quad = device.createBuffer({
    size: 6 * 4 * 4,
    usage: GPUBufferUsage.VERTEX,
    mappedAtCreation: true,
  });
  new Float32Array(quad.getMappedRange()).set([
    -1, -1, 0, 1,
    1, -1, 1, 1,
    -1, 1, 0, 0,
    -1, 1, 0, 0,
    1, -1, 1, 1,
    1, 1, 1, 0,
  ]);
  quad.unmap();

  const pipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: {
      module: shaderModule,
      entryPoint: "vs_main",
      buffers: [
        {
          arrayStride: 16,
          attributes: [
            { shaderLocation: 0, format: "float32x2", offset: 0 },
            { shaderLocation: 1, format: "float32x2", offset: 8 },
          ],
        },
      ],
    },
    fragment: {
      module: shaderModule,
      entryPoint: "fs_main",
      targets: [{ format }],
    },
    primitive: { topology: "triangle-list" },
  });

  // The input never changes during a reveal, so one bind group serves every frame.
  const bindGroup = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: uniformBuf } },
      { binding: 1, resource: sampler },
      { binding: 2, resource: input.createView() },
      { binding: 3, resource: samplerClamp },
    ],
  });

  // --- render(), from main.ts ---
  function draw(p: PatternRefractionParams) {
    const scale = Math.max(Number(renderScale) || 1, 0.000001);
    const w = width / scale;
    const h = height / scale;
    const centerX = (p.centerHandle.x / 100.0) * w;
    const centerY = (p.centerHandle.y / 100.0) * h;
    const angle = -p.centerHandle.angle * (Math.PI / 180.0);
    // radius 0–100% maps to size 20–1000px
    const size = 20.0 + (p.centerHandle.radius / 100.0) * 980.0;
    // amount slider is [-100,100] mapped to [-1000,1000] px
    const amount = p.amount * 10.0;
    let seamlessness = p.seamlessness / 100.0;
    // clamp to avoid pow(0)
    if (seamlessness < 0.001) seamlessness = 0.001;
    const frost = (p.frost / 100.0) * 0.1;
    const iorDispersion = (p.iorDispersion / 100.0) * 0.25;

    // Uniforms layout (48 bytes = 3 vec4f):
    // [0] centerPos.x, centerPos.y, angle, size
    // [1] amount, seamlessness, frost, iorDispersion
    // [2] patternType(u32), pixelWrapMode(u32), renderScale, pad
    const udata = new Float32Array(12);
    udata[0] = centerX;
    udata[1] = centerY;
    udata[2] = angle;
    udata[3] = size;
    udata[4] = amount;
    udata[5] = seamlessness;
    udata[6] = frost;
    udata[7] = iorDispersion;
    const dv = new DataView(udata.buffer);
    dv.setUint32(8 * 4, p.patternType, true);
    dv.setUint32(9 * 4, p.pixelWrapMode, true);
    udata[10] = scale;

    device.queue.writeBuffer(uniformBuf, 0, udata);

    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: context!.getCurrentTexture().createView(),
          loadOp: "clear",
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
          storeOp: "store",
        },
      ],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.setVertexBuffer(0, quad);
    pass.draw(6);
    pass.end();
    device.queue.submit([encoder.finish()]);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    context!.unconfigure();
    input.destroy();
    uniformBuf.destroy();
    quad.destroy();
    device.destroy();
  }

  return { draw, dispose };
}
