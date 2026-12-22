// A small WebGL 2 renderer for drawings: four programs, solids with a position and a normal, and no light, texture or shadow map.
// The renderer of three is 380 KB of script. The scenes use none of what makes it large, so only the geometry and the math of
// three reach the visitor.
import { Matrix3, Matrix4, Object3D, Vector3 } from "three";

/** The axes of a drawing on the page: right, up, and the way to the eye. `centre` is its middle in view space. */
const pageAxes = /* glsl */ `
  mat3 pageAxes(vec3 centre) {
    vec3 near = normalize(-centre);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), near));
    return mat3(right, cross(near, right), near);
  }`;
const place = "gl_Position = projection * modelView * vec4(position, 1.0);";

const PROGRAMS = {
  // A plain colour and one darker tone on the side away from the light, with a clean edge between them. The light belongs to the
  // page, so a drawing has the same shade in each corner of the frame.
  paint: {
    uniforms: ["tone", "shade", "edge", "opacity"],
    vertex: `
      uniform mat3 normalMatrix;
      out vec3 vSide;
      ${pageAxes}
      void main() { vSide = (normalMatrix * normal) * pageAxes(modelView[3].xyz); ${place} }`,
    fragment: `
      uniform vec3 tone; uniform vec3 shade; uniform float edge; uniform float opacity;
      in vec3 vSide;
      void main() {
        vec3 side = normalize(vSide) * (gl_FrontFacing ? 1.0 : -1.0);
        float lit = dot(side, normalize(vec3(-0.46, 0.62, 0.64)));
        ink = vec4(mix(shade, tone, smoothstep(edge - 0.02, edge + 0.02, lit)), opacity);
      }`,
  },
  flat: {
    uniforms: ["tone"],
    vertex: `void main() { ${place} }`,
    fragment: "uniform vec3 tone; void main() { ink = vec4(tone, 1.0); }",
  },
  // A soft shadow under a thing that stands.
  ground: {
    uniforms: ["reach", "opacity"],
    vertex: `out vec2 vAt; void main() { vAt = position.xy; ${place} }`,
    fragment: `
      uniform vec2 reach; uniform float opacity;
      in vec2 vAt;
      void main() { ink = vec4(vec3(0.0), opacity * pow(max(0.0, 1.0 - length(vAt / reach)), 1.6)); }`,
  },
  // The tone that the ring of Orbit leaves on the planet: the ring again, a little lower, and only where the planet is.
  ringShade: {
    uniforms: ["planet", "shade"],
    vertex: `
      uniform mat4 view; uniform vec4 planet;
      out vec3 vSeen;
      ${pageAxes}
      void main() {
        vec4 seen = modelView * vec4(position, 1.0);
        seen.xyz += pageAxes((view * vec4(planet.xyz, 1.0)).xyz) * vec3(0.02, -0.13, -0.2) * planet.w;
        vSeen = seen.xyz;
        gl_Position = projection * seen;
      }`,
    fragment: `
      uniform mat4 view; uniform vec4 planet; uniform vec3 shade;
      in vec3 vSeen;
      void main() {
        vec3 centre = (view * vec4(planet.xyz, 1.0)).xyz;
        float along = dot(centre, normalize(vSeen));
        if (dot(centre, centre) - along * along > planet.w * planet.w) discard;
        ink = vec4(shade, 1.0);
      }`,
  },
};
const VERTEX_HEAD = `#version 300 es
  layout(location = 0) in vec3 position;
  layout(location = 1) in vec3 normal;
  uniform mat4 projection; uniform mat4 modelView;`;
const FRAGMENT_HEAD = `#version 300 es
  precision highp float;
  out vec4 ink;`;
const EVERY_PROGRAM = ["projection", "modelView", "normalMatrix", "view"];
const ATTRIBUTES = ["position", "normal"];

const made = new WeakMap();
/**
 * A geometry with one ink from paint.js. `geometry` can be a function that makes it: a scene has many solids, and `make` lets the
 * stage make them one at a time. Two solids with the same function have the same geometry.
 */
export class Solid extends Object3D {
  constructor(geometry, ink) {
    super();
    this.geometry = geometry;
    this.ink = ink;
  }

  make() {
    if (typeof this.geometry !== "function") return;
    if (!made.has(this.geometry)) made.set(this.geometry, this.geometry());
    this.geometry = made.get(this.geometry);
  }
}

const NEAR = 0.1;
const FAR = 200;
const UP = new Vector3(0, 1, 0);
const nearestFirst = (a, b) => a.order - b.order || a.depth - b.depth;
const farthestFirst = (a, b) => a.order - b.order || b.depth - a.depth;

export class Renderer {
  /** canvas: the one that has a WebGL 2 context. onLost and onBack tell when the browser takes the context and returns it. */
  constructor(canvas, { onLost, onBack }) {
    this.canvas = canvas;
    this.gl = canvas.getContext("webgl2");
    this.camera = new Matrix4();
    this.view = new Matrix4();
    this.projection = new Matrix4();
    this.modelView = new Matrix4();
    this.normalMatrix = new Matrix3();
    this.eye = new Vector3();
    this.target = new Vector3();
    this.canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      onLost();
    });
    this.canvas.addEventListener("webglcontextrestored", () => {
      this.start();
      onBack();
    });
    this.start();
  }

  get lost() {
    return this.gl.isContextLost();
  }

  /** Everything that lives in the context. The browser compiles the programs in the background until the first use. */
  start() {
    const { gl } = this;
    this.shapes = new WeakMap();
    this.background = gl.getExtension("KHR_parallel_shader_compile");
    this.programs = Object.fromEntries(
      Object.entries(PROGRAMS).map(([name, { vertex, fragment }]) => {
        const program = gl.createProgram();
        for (const [type, source] of [
          [gl.VERTEX_SHADER, VERTEX_HEAD + vertex],
          [gl.FRAGMENT_SHADER, FRAGMENT_HEAD + fragment],
        ]) {
          const shader = gl.createShader(type);
          gl.shaderSource(shader, source);
          gl.compileShader(shader);
          gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        return [name, { program, places: null }];
      }),
    );
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.SCISSOR_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** True when each program can run with no wait. */
  get ready() {
    return (
      !this.background ||
      Object.values(this.programs).every(({ program }) =>
        this.gl.getProgramParameter(program, this.background.COMPLETION_STATUS_KHR),
      )
    );
  }

  use(name) {
    const { gl } = this;
    const entry = this.programs[name];
    gl.useProgram(entry.program);
    entry.places ??= Object.fromEntries(
      [...EVERY_PROGRAM, ...PROGRAMS[name].uniforms].map((uniform) => [
        uniform,
        gl.getUniformLocation(entry.program, uniform),
      ]),
    );
    return entry.places;
  }

  /** The buffers of a geometry. A geometry that moves writes its new points here. */
  upload(geometry) {
    const { gl } = this;
    let shape = this.shapes.get(geometry);
    if (!shape) {
      shape = { array: gl.createVertexArray(), buffers: [], versions: [] };
      this.shapes.set(geometry, shape);
      gl.bindVertexArray(shape.array);
      ATTRIBUTES.forEach((name, i) => {
        const attribute = geometry.attributes[name];
        shape.buffers[i] = gl.createBuffer();
        shape.versions[i] = attribute.version;
        gl.bindBuffer(gl.ARRAY_BUFFER, shape.buffers[i]);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          attribute.array,
          attribute.version ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW,
        );
        gl.enableVertexAttribArray(i);
        const stride = attribute.itemSize * attribute.array.BYTES_PER_ELEMENT;
        gl.vertexAttribPointer(i, 3, this.type(attribute.array), attribute.normalized, stride, 0);
      });
      if (geometry.index) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.index.array, gl.STATIC_DRAW);
        shape.type = this.type(geometry.index.array);
      }
      shape.count = (geometry.index ?? geometry.attributes.position).count;
      return shape;
    }
    ATTRIBUTES.forEach((name, i) => {
      const attribute = geometry.attributes[name];
      if (shape.versions[i] === attribute.version) return;
      shape.versions[i] = attribute.version;
      gl.bindBuffer(gl.ARRAY_BUFFER, shape.buffers[i]);
      gl.bufferData(gl.ARRAY_BUFFER, attribute.array, gl.DYNAMIC_DRAW);
    });
    return shape;
  }

  type(array) {
    const { gl } = this;
    if (array instanceof Float32Array) return gl.FLOAT;
    if (array instanceof Int16Array) return gl.SHORT;
    if (array instanceof Int8Array) return gl.BYTE;
    return array instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  }

  /** Draws the scene in the bottom left corner of the canvas. lens: { fov, from, to }, with fov in degrees. */
  render(scene, { fov, from, to }, width, height) {
    const { gl, camera, view, projection, modelView, normalMatrix } = this;
    if (width > this.canvas.width) this.canvas.width = width;
    if (height > this.canvas.height) this.canvas.height = height;
    const top = NEAR * Math.tan((fov * Math.PI) / 360);
    const right = (top * width) / height;
    projection.makePerspective(-right, right, top, -top, NEAR, FAR);
    this.eye.set(...from);
    camera
      .identity()
      .lookAt(this.eye, this.target.set(...to), UP)
      .setPosition(this.eye);
    view.copy(camera).invert();

    const solid = [];
    const clear = [];
    scene.updateMatrixWorld();
    const collect = (thing) => {
      if (!thing.visible) return;
      if (thing.geometry) {
        this.eye.setFromMatrixPosition(thing.matrixWorld).applyMatrix4(view);
        const item = { thing, order: thing.renderOrder, depth: -this.eye.z };
        (thing.ink.clear ? clear : solid).push(item);
      }
      thing.children.forEach(collect);
    };
    collect(scene);
    solid.sort(nearestFirst);
    clear.sort(farthestFirst);

    gl.viewport(0, 0, width, height);
    gl.scissor(0, 0, width, height);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    let program = "";
    let places = null;
    for (const { thing } of [...solid, ...clear]) {
      const { geometry, ink } = thing;
      if (ink.program !== program) {
        program = ink.program;
        places = this.use(program);
        gl.uniformMatrix4fv(places.projection, false, projection.elements);
        if (places.view) gl.uniformMatrix4fv(places.view, false, view.elements);
      }
      modelView.multiplyMatrices(view, thing.matrixWorld);
      gl.uniformMatrix4fv(places.modelView, false, modelView.elements);
      if (places.normalMatrix)
        gl.uniformMatrix3fv(
          places.normalMatrix,
          false,
          normalMatrix.getNormalMatrix(modelView).elements,
        );
      for (const name of PROGRAMS[program].uniforms) {
        const value = ink[name];
        if (typeof value === "number") gl.uniform1f(places[name], value);
        else gl[`uniform${value.length}fv`](places[name], value);
      }
      this.toggle(gl.CULL_FACE, !ink.twoSided);
      this.toggle(gl.BLEND, ink.clear);
      gl.depthMask(!ink.clear);
      const shape = this.upload(geometry);
      gl.bindVertexArray(shape.array);
      if (shape.type) gl.drawElements(gl.TRIANGLES, shape.count, shape.type, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, shape.count);
    }
    gl.bindVertexArray(null);
  }

  toggle(state, on) {
    if (on) this.gl.enable(state);
    else this.gl.disable(state);
  }
}
