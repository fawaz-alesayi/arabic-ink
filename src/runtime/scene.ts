import type { InkColor, InkController, InkRect } from "../types";
import type { InkAsset } from "./asset";
import { validateProgram } from "./asset";
import {
  clampProgress,
  makeController,
  validColor,
  validRect,
  type Instance,
} from "./controller";
import { scheduler } from "./scheduler";

export interface SceneOptions {
  renderer?: "auto" | "webgl" | "canvas";
  pixelRatio?: number;
}
export interface InstanceOptions {
  rect?: InkRect;
  color?: InkColor;
  progress?: number;
}
export interface InkScene {
  readonly backend: "webgl2" | "canvas2d";
  readonly stats: {
    instances: number;
    drawCalls: number;
    textureBytes: number;
    backend: "webgl2" | "canvas2d";
  };
  add(asset: InkAsset, options?: InstanceOptions): InkController;
  resize(width: number, height: number, pixelRatio?: number): void;
  render(): void;
  destroy(): void;
}
type Group = {
  asset: InkAsset;
  instances: Map<Instance, InkController>;
  texture?: WebGLTexture;
  buffer?: Float32Array;
  software?: HTMLCanvasElement;
  image?: ImageData;
  previous?: string;
};
const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 rect;
layout(location=1) in float progress;
layout(location=2) in vec4 color;
uniform vec2 viewport;
out vec2 uv; out float phase; out vec4 ink;
void main(){vec2 corners[6]=vec2[6](vec2(0,0),vec2(1,0),vec2(0,1),vec2(0,1),vec2(1,0),vec2(1,1));uv=corners[gl_VertexID];vec2 p=rect.xy+uv*rect.zw;gl_Position=vec4(p.x/viewport.x*2.0-1.0,1.0-p.y/viewport.y*2.0,0,1);phase=progress;ink=color;}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D atlas;
in vec2 uv; in float phase; in vec4 ink; out vec4 pixel;
void main(){vec4 data=texture(atlas,uv);float at=(floor(data.r*255.0+0.5)*256.0+floor(data.g*255.0+0.5))/65535.0;float alpha=data.b*step(at,phase)*ink.a;pixel=vec4(ink.rgb*alpha,alpha);}`;
/** One shared WebGL2 canvas batches concurrent instances. Prefer this to hundreds of DOM canvases. */
export function createInkScene(
  canvas: HTMLCanvasElement,
  options: SceneOptions = {},
): InkScene {
  const gl =
    options.renderer === "canvas"
      ? null
      : canvas.getContext("webgl2", {
          alpha: true,
          antialias: false,
          premultipliedAlpha: true,
          preserveDrawingBuffer: false,
        });
  if (options.renderer === "webgl" && !gl)
    throw new Error("WebGL2 is unavailable");
  const ctx = gl ? null : canvas.getContext("2d");
  if (!gl && !ctx) throw new Error("Canvas rendering is unavailable");
  const backend: InkScene["backend"] = gl ? "webgl2" : "canvas2d",
    groups = new Map<InkAsset, Group>();
  let width = Math.max(1, canvas.clientWidth || canvas.width),
    height = Math.max(1, canvas.clientHeight || canvas.height),
    ratio = options.pixelRatio ?? Math.min(globalThis.devicePixelRatio || 1, 2);
  let alive = true,
    lost = false,
    drawCalls = 0,
    program: WebGLProgram | undefined,
    buffer: WebGLBuffer | undefined,
    vao: WebGLVertexArrayObject | undefined;
  const assertAlive = () => {
    if (!alive) throw new Error("Ink scene has been destroyed");
  };
  const createTexture = (group: Group) => {
    if (!gl) return;
    const texture = gl.createTexture();
    if (!texture) throw new Error("Could not allocate ink texture");
    group.texture = texture;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      group.asset.program.width,
      group.asset.program.height,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      group.asset.pixels,
    );
  };
  const initializeGL = () => {
    if (!gl) return;
    const compile = (kind: number, source: string) => {
      const shader = gl.createShader(kind);
      if (!shader) throw new Error("Could not allocate shader");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(`Ink shader failed: ${message}`);
      }
      return shader;
    };
    const vs = compile(gl.VERTEX_SHADER, vertex),
      fs = compile(gl.FRAGMENT_SHADER, fragment);
    program = gl.createProgram() ?? undefined;
    if (!program) throw new Error("Could not allocate program");
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error("Could not link ink shaders");
    vao = gl.createVertexArray() ?? undefined;
    buffer = gl.createBuffer() ?? undefined;
    if (!vao || !buffer) throw new Error("Could not allocate ink buffers");
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [location, size, offset] of [
      [0, 4, 0],
      [1, 1, 16],
      [2, 4, 20],
    ] as const) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 36, offset);
      gl.vertexAttribDivisor(location, 1);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    for (const group of groups.values()) createTexture(group);
  };
  const visible = (i: Instance) =>
    i.rect.width > 0 &&
    i.rect.height > 0 &&
    i.rect.x < width &&
    i.rect.y < height &&
    i.rect.x + i.rect.width > 0 &&
    i.rect.y + i.rect.height > 0 &&
    i.progress > 0 &&
    i.color[3] > 0;
  const render = () => {
    if (!alive || lost) return;
    drawCalls = 0;
    if (gl && program && buffer && vao) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.uniform2f(gl.getUniformLocation(program, "viewport"), width, height);
      gl.uniform1i(gl.getUniformLocation(program, "atlas"), 0);
      gl.activeTexture(gl.TEXTURE0);
      for (const group of groups.values()) {
        if (!group.buffer || group.buffer.length < group.instances.size * 9)
          group.buffer = new Float32Array(group.instances.size * 9);
        let count = 0;
        for (const i of group.instances.keys())
          if (visible(i)) {
            const at = count++ * 9;
            const data = group.buffer;
            data[at] = i.rect.x;
            data[at + 1] = i.rect.y;
            data[at + 2] = i.rect.width;
            data[at + 3] = i.rect.height;
            data[at + 4] = i.progress;
            data[at + 5] = i.color[0];
            data[at + 6] = i.color[1];
            data[at + 7] = i.color[2];
            data[at + 8] = i.color[3];
          }
        if (!count) continue;
        gl.bindTexture(gl.TEXTURE_2D, group.texture!);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          group.buffer.subarray(0, count * 9),
          gl.DYNAMIC_DRAW,
        );
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
        drawCalls++;
      }
    } else if (ctx) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      for (const group of groups.values())
        for (const i of group.instances.keys())
          if (visible(i)) {
            const { program: asset, pixels } = group.asset,
              key = `${Math.round(i.progress * 65535)}:${i.color.join(",")}`;
            if (!group.software) {
              group.software = document.createElement("canvas");
              group.software.width = asset.width;
              group.software.height = asset.height;
              group.image = new ImageData(asset.width, asset.height);
            }
            if (key !== group.previous) {
              const image = group.image!,
                threshold = i.progress * 65535;
              for (let p = 0; p < pixels.length; p += 4) {
                image.data[p] = i.color[0] * 255;
                image.data[p + 1] = i.color[1] * 255;
                image.data[p + 2] = i.color[2] * 255;
                image.data[p + 3] =
                  pixels[p]! * 256 + pixels[p + 1]! <= threshold
                    ? pixels[p + 2]! * i.color[3]
                    : 0;
              }
              group.software.getContext("2d")!.putImageData(image, 0, 0);
              group.previous = key;
            }
            ctx.drawImage(
              group.software,
              i.rect.x,
              i.rect.y,
              i.rect.width,
              i.rect.height,
            );
            drawCalls++;
          }
    }
  };
  const dirty = () => scheduler.draw(render);
  const contextLost = (event: Event) => {
    event.preventDefault();
    lost = true;
  };
  const contextRestored = () => {
    lost = false;
    initializeGL();
    dirty();
  };
  if (gl) {
    initializeGL();
    canvas.addEventListener("webglcontextlost", contextLost);
    canvas.addEventListener("webglcontextrestored", contextRestored);
  }
  const resize = (w: number, h: number, dpr = ratio) => {
    assertAlive();
    if (
      ![w, h, dpr].every((v) => Number.isFinite(v) && v > 0) ||
      w * dpr > 16384 ||
      h * dpr > 16384 ||
      w * h * dpr * dpr > 67_108_864
    )
      throw new TypeError("Invalid scene dimensions");
    width = w;
    height = h;
    ratio = dpr;
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    dirty();
  };
  resize(width, height);
  return {
    backend,
    get stats() {
      return {
        instances: [...groups.values()].reduce(
          (n, g) => n + g.instances.size,
          0,
        ),
        drawCalls,
        textureBytes: [...groups.keys()].reduce(
          (n, a) => n + a.pixels.byteLength,
          0,
        ),
        backend,
      };
    },
    add(asset, settings = {}) {
      assertAlive();
      validateProgram(asset.program);
      if (
        asset.pixels.length !==
        asset.program.width * asset.program.height * 4
      )
        throw new Error("Ink pixel length does not match its dimensions");
      if (
        gl &&
        Math.max(asset.program.width, asset.program.height) >
          gl.getParameter(gl.MAX_TEXTURE_SIZE)
      )
        throw new Error(
          "Ink asset exceeds this GPU’s maximum texture size; compile smaller assets",
        );
      const instance: Instance = {
        progress: clampProgress(settings.progress ?? 1),
        rect: validRect(settings.rect ?? { x: 0, y: 0, width, height }),
        color: validColor(settings.color ?? [0.09, 0.09, 0.09, 1]),
      };
      let group = groups.get(asset);
      if (!group) {
        group = { asset, instances: new Map() };
        groups.set(asset, group);
        createTexture(group);
      }
      const controller = makeController(
        instance,
        asset.program.duration,
        dirty,
        () => {
          group!.instances.delete(instance);
          if (!group!.instances.size) {
            if (gl && group!.texture) gl.deleteTexture(group!.texture);
            groups.delete(asset);
          }
          if (alive) dirty();
        },
      );
      group.instances.set(instance, controller);
      dirty();
      return controller;
    },
    resize,
    render,
    destroy() {
      if (!alive) return;
      alive = false;
      scheduler.cancelDraw(render);
      for (const group of [...groups.values()])
        for (const controller of [...group.instances.values()])
          controller.destroy();
      if (gl) {
        if (buffer) gl.deleteBuffer(buffer);
        if (vao) gl.deleteVertexArray(vao);
        if (program) gl.deleteProgram(program);
        canvas.removeEventListener("webglcontextlost", contextLost);
        canvas.removeEventListener("webglcontextrestored", contextRestored);
        gl.clear(gl.COLOR_BUFFER_BIT);
      } else ctx!.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
