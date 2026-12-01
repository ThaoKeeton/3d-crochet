import { normalizeMeshes, place, toMesh, uvCone, uvSphere, uvTorus, type PartRole, type TriangleMesh } from './mesh';

export interface Palette {
  id: string;
  name: string;
  note: string;
  colors: Record<string, string>;
}

export interface SculptModel {
  name: string;
  prompt: string;
  parts: TriangleMesh[];
  palettes: Palette[];
  spoken: boolean;
}

const COLOR_WORDS: [string, string][] = [
  ['薄荷绿', '#7ec8bc'],
  ['奶绿', '#c5e2cf'],
  ['奶白', '#f7f3ea'],
  ['奶油', '#e4c094'],
  ['火星红', '#c44536'],
  ['海盐', '#d7e6ee'],
  ['雾蓝', '#8eabbe'],
  ['暖杏', '#e8c4a4'],
  ['亚麻', '#e6d3bc'],
  ['赤陶', '#c4624a'],
  ['橘', '#e08a4f'],
  ['橙', '#e08a4f'],
  ['红', '#c23b3b'],
  ['黑', '#1c1a19'],
  ['白', '#f7f4ee'],
  ['金', '#c6a15b'],
  ['粉', '#e7b7ae'],
  ['蓝', '#6f8fbf'],
  ['绿', '#6e8f62'],
  ['黄', '#e0b03a'],
  ['紫', '#8f3d55'],
  ['棕', '#8a5a3c'],
  ['灰', '#8d8680'],
];

type Subject = 'bear' | 'rabbit' | 'cat' | 'bag' | 'planet';

export function sculptFromPrompt(prompt: string): SculptModel {
  const text = prompt.trim() || '一只小熊挂件';
  const spoken = mentionedColors(text);
  const subject = detectSubject(text);
  const parts = normalizeMeshes(buildSubject(subject, text));
  const palettes = spoken.length ? spokenPalettes(parts, spoken) : themePalettes(parts, text, subject);
  return { name: titleFrom(text, subject), prompt: text, parts, palettes, spoken: spoken.length > 0 };
}

export function colorsOf(palette: Palette): Record<string, string> {
  return { ...palette.colors };
}

function titleFrom(prompt: string, subject: Subject): string {
  const cleaned = prompt.replace(/\s+/g, '');
  if (cleaned.length <= 18) return cleaned;
  const names: Record<Subject, string> = { bear: '小熊', rabbit: '兔子', cat: '小猫', bag: '圆包', planet: '星球挂件' };
  return names[subject];
}

function detectSubject(prompt: string): Subject {
  if (prompt.includes('包')) return 'bag';
  if (prompt.includes('兔')) return 'rabbit';
  if (prompt.includes('猫')) return 'cat';
  if (prompt.includes('星球') || prompt.includes('行星') || prompt.includes('火星')) {
    if (prompt.includes('熊') || prompt.includes('兔') || prompt.includes('猫') || prompt.includes('包')) {
      return prompt.includes('包') ? 'bag' : prompt.includes('兔') ? 'rabbit' : prompt.includes('猫') ? 'cat' : 'bear';
    }
    return 'planet';
  }
  if (prompt.includes('熊') || prompt.includes('公仔') || prompt.includes('挂件')) return 'bear';
  return 'bear';
}

function buildSubject(subject: Subject, prompt: string): TriangleMesh[] {
  const charm = /挂件|挂环|吊坠/.test(prompt);
  const hat = prompt.includes('帽');
  const scarf = prompt.includes('围巾');
  const flame = /火焰|火苗/.test(prompt);
  const planetBit = prompt.includes('星球') || prompt.includes('行星');
  if (subject === 'bag') return bagParts(prompt.includes('耳') || prompt.includes('兔'), charm);
  if (subject === 'rabbit') return animalParts('rabbit', charm, hat, scarf, flame, planetBit && subject !== 'rabbit');
  if (subject === 'cat') return animalParts('cat', charm, hat, scarf, flame, false);
  if (subject === 'planet') return planetParts(flame, charm);
  return animalParts('bear', charm, hat, scarf, flame, planetBit);
}

type Raw = { positions: number[]; indices: number[]; normals?: number[] };

function animalParts(kind: 'bear' | 'rabbit' | 'cat', charm: boolean, hat: boolean, scarf: boolean, flame: boolean, moon: boolean): TriangleMesh[] {
  const blob = plushHalves();
  const parts: TriangleMesh[] = [
    meshWithNormals('body', '身体', 'body', blob.body),
    meshWithNormals('head', '头', 'head', blob.head),
  ];
  const shell = HEAD;
  if (kind === 'rabbit') {
    parts.push(...seatedPetal('ear-l', '左耳', 'ear', shell, [-0.34, 0.92, 0.02], 0.4, 1.15, 0.15, 0.16, { id: 'inner-l', name: '左耳心' }));
    parts.push(...seatedPetal('ear-r', '右耳', 'ear', shell, [0.34, 0.92, 0.02], 0.4, 1.15, 0.15, 0.16, { id: 'inner-r', name: '右耳心' }));
  } else if (kind === 'cat') {
    parts.push(...seatedPetal('ear-l', '左耳', 'ear', shell, [-0.78, 0.78, 0.04], 0.46, 0.62, 0.16, 0.1, { id: 'inner-l', name: '左耳心' }));
    parts.push(...seatedPetal('ear-r', '右耳', 'ear', shell, [0.78, 0.78, 0.04], 0.46, 0.62, 0.16, 0.1, { id: 'inner-r', name: '右耳心' }));
    parts.push(toMesh('tail', '尾巴', 'tail', bentTail()));
  } else {
    parts.push(seatedDome('ear-l', '左耳', shell, [-0.92, 0.72, -0.02], 0.4, 0.3, 0.12));
    parts.push(seatedDome('ear-r', '右耳', shell, [0.92, 0.72, -0.02], 0.4, 0.3, 0.12));
  }
  parts.push(toMesh('snout', '鼻子', 'snout', place(mapRaw(uvSphere(14, 18), (x, y, z) => [y, x, z]), [0.2, 0.13, 0.12], [0, 1.5, 1.22])));
  parts.push(toMesh('mouth', '嘴', 'accent', place(uvSphere(8, 10), [0.05, 0.028, 0.03], [0, 1.3, 1.16])));
  parts.push(cheek('cheek-l', '左腮红', [-0.55, 1.52, 1.1]));
  parts.push(cheek('cheek-r', '右腮红', [0.55, 1.52, 1.1]));
  const eyeL: [number, number, number] = [-0.36, 1.96, 1.26];
  const eyeR: [number, number, number] = [0.36, 1.96, 1.26];
  parts.push(eyePair('eye-l', '左眼', eyeL));
  parts.push(eyePair('eye-r', '右眼', eyeR));
  parts.push(glint('glint-l', eyeL));
  parts.push(glint('glint-r', eyeR));
  if (hat) parts.push(toMesh('hat', '帽子', 'hat', place(uvCone(1, 0.7, 16), [0.74, 0.36, 0.74], [0, 2.7, 0.08])));
  if (scarf) parts.push(scarfMesh());
  if (flame) parts.push(toMesh('flame', '火焰', 'flame', place(uvCone(1, 0.45, 12), [0.28, 0.5, 0.28], [1.05, 1.35, 0.15])));
  if (moon) parts.push(toMesh('moon', '星球', 'planet', place(uvSphere(12, 16), [0.24, 0.24, 0.24], [1.2, 2.2, 0.2])));
  if (charm) parts.push(charmLoop([0, 2.84, 0.04]));
  return parts;
}

function meshWithNormals(id: string, name: string, role: 'body' | 'head', raw: Raw): TriangleMesh {
  const mesh = toMesh(id, name, role, raw);
  if (raw.normals) mesh.normals = Float32Array.from(raw.normals);
  return mesh;
}

function eyePair(id: string, name: string, at: [number, number, number]): TriangleMesh {
  return toMesh(id, name, 'eye', place(uvSphere(10, 12), [0.055, 0.068, 0.04], at));
}

function glint(id: string, at: [number, number, number]): TriangleMesh {
  return toMesh(id, '高光', 'highlight', place(uvSphere(6, 8), [0.018, 0.018, 0.012], [at[0] + 0.018, at[1] + 0.022, at[2] + 0.03]));
}

function cheek(id: string, name: string, at: [number, number, number]): TriangleMesh {
  return toMesh(id, name, 'cheek', place(uvSphere(10, 12), [0.2, 0.12, 0.07], at));
}

function seatedDome(
  id: string,
  name: string,
  shell: { c: [number, number, number]; s: [number, number, number] },
  dir: [number, number, number],
  radius: number,
  height: number,
  sink: number,
  role: 'ear' | 'accent' = 'ear',
): TriangleMesh {
  const { at, normal } = shellPoint(shell, dir);
  const origin: [number, number, number] = [at[0] - normal[0] * sink, at[1] - normal[1] * sink, at[2] - normal[2] * sink];
  return toMesh(id, name, role, aimY(softDome(radius, height), normal, origin));
}

function seatedPetal(
  id: string,
  name: string,
  role: 'ear' | 'accent',
  shell: { c: [number, number, number]; s: [number, number, number] },
  dir: [number, number, number],
  width: number,
  height: number,
  depth: number,
  sink: number,
  inset?: { id: string; name: string },
): TriangleMesh[] {
  const { at, normal } = shellPoint(shell, dir);
  const lifted: [number, number, number] = [normal[0] * 0.35, normal[1] * 0.35 + 0.9, normal[2] * 0.35];
  const len = Math.hypot(lifted[0], lifted[1], lifted[2]) || 1;
  const axis: [number, number, number] = [lifted[0] / len, lifted[1] / len, lifted[2] / len];
  const origin: [number, number, number] = [at[0] - axis[0] * sink, at[1] - axis[1] * sink, at[2] - axis[2] * sink];
  const outer = aimY(petal(width, height, depth), axis, origin);
  const meshes = [toMesh(id, name, role, outer)];
  if (inset) meshes.push(insetEar(outer, inset.id, inset.name));
  return meshes;
}

function insetEar(outer: Raw, id: string, name: string): TriangleMesh {
  let cx = 0;
  let cy = 0;
  let cz = 0;
  const count = outer.positions.length / 3;
  for (let i = 0; i < outer.positions.length; i += 3) {
    cx += outer.positions[i];
    cy += outer.positions[i + 1];
    cz += outer.positions[i + 2];
  }
  cx /= count;
  cy /= count;
  cz /= count;
  const front: [number, number, number] = [0, 0.08, 1];
  const fl = Math.hypot(front[0], front[1], front[2]);
  const positions: number[] = [];
  for (let i = 0; i < outer.positions.length; i += 3) {
    positions.push(
      cx + (outer.positions[i] - cx) * 0.5 + (front[0] / fl) * 0.018,
      cy + (outer.positions[i + 1] - cy) * 0.5 + (front[1] / fl) * 0.018,
      cz + (outer.positions[i + 2] - cz) * 0.5 + (front[2] / fl) * 0.018,
    );
  }
  return toMesh(id, name, 'accent', { positions, indices: outer.indices.slice() });
}

function shellPoint(shell: { c: [number, number, number]; s: [number, number, number] }, dir: [number, number, number]) {
  const e = [dir[0] / shell.s[0], dir[1] / shell.s[1], dir[2] / shell.s[2]];
  const el = Math.hypot(e[0], e[1], e[2]) || 1;
  const u = [e[0] / el, e[1] / el, e[2] / el];
  const at: [number, number, number] = [shell.c[0] + shell.s[0] * u[0], shell.c[1] + shell.s[1] * u[1], shell.c[2] + shell.s[2] * u[2]];
  const g = [u[0] / shell.s[0], u[1] / shell.s[1], u[2] / shell.s[2]];
  const gl = Math.hypot(g[0], g[1], g[2]) || 1;
  const normal: [number, number, number] = [g[0] / gl, g[1] / gl, g[2] / gl];
  return { at, normal };
}

function aimY(raw: Raw, normal: [number, number, number], at: [number, number, number]): Raw {
  const y: [number, number, number] = [0, 1, 0];
  const axis: [number, number, number] = [y[1] * normal[2] - y[2] * normal[1], y[2] * normal[0] - y[0] * normal[2], y[0] * normal[1] - y[1] * normal[0]];
  const al = Math.hypot(axis[0], axis[1], axis[2]);
  const cos = y[0] * normal[0] + y[1] * normal[1] + y[2] * normal[2];
  let turned = raw;
  if (al < 1e-5) {
    if (cos < 0) turned = mapRaw(raw, (x, py, z) => [x, -py, -z]);
  } else {
    const ax = [axis[0] / al, axis[1] / al, axis[2] / al];
    turned = mapRaw(raw, (x, py, z) => {
      const kxv: [number, number, number] = [ax[1] * z - ax[2] * py, ax[2] * x - ax[0] * z, ax[0] * py - ax[1] * x];
      const kdv = ax[0] * x + ax[1] * py + ax[2] * z;
      return [x * cos + kxv[0] * al + ax[0] * kdv * (1 - cos), py * cos + kxv[1] * al + ax[1] * kdv * (1 - cos), z * cos + kxv[2] * al + ax[2] * kdv * (1 - cos)];
    });
  }
  return place(turned, [1, 1, 1], at);
}

function softDome(radius: number, height: number): Raw {
  const stacks = 8;
  const slices = 18;
  const positions: number[] = [];
  const indices: number[] = [];
  const row = slices + 1;
  for (let i = 0; i <= stacks; i++) {
    const t = i / stacks;
    const rad = radius * Math.cos(t * Math.PI * 0.5);
    for (let x = 0; x <= slices; x++) {
      const a = (x / slices) * Math.PI * 2;
      positions.push(Math.cos(a) * rad, Math.sin(t * Math.PI * 0.5) * height, Math.sin(a) * rad);
    }
  }
  for (let i = 0; i < stacks; i++) {
    for (let x = 0; x < slices; x++) {
      const a = i * row + x;
      const b = a + row;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const base = positions.length / 3;
  positions.push(0, height * 0.04, 0);
  for (let x = 0; x < slices; x++) indices.push(base, x + 1, x);
  return { positions, indices };
}

function charmLoop(at: [number, number, number]): TriangleMesh {
  return toMesh('loop', '挂环', 'loop', place(arch(0.15, 0.038), [1, 1, 1], at));
}

/** Half ring opening downward, so the crown stays closed underneath. */
function arch(radius: number, tube: number): Raw {
  const segments = 16;
  const sides = 10;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = (i / segments) * Math.PI;
    const cx = Math.cos(u) * radius;
    const cy = Math.sin(u) * radius;
    for (let j = 0; j <= sides; j++) {
      const v = (j / sides) * Math.PI * 2;
      positions.push(cx + Math.cos(v) * Math.cos(u) * tube, cy + Math.cos(v) * Math.sin(u) * tube, Math.sin(v) * tube);
    }
  }
  const row = sides + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * row + j;
      const b = a + row;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { positions, indices };
}

const BODY = { c: [0, 0.78, -0.08] as [number, number, number], s: [1.16, 1.02, 1.08] as [number, number, number] };
const HEAD = { c: [0, 1.82, 0.16] as [number, number, number], s: [1.2, 1.08, 1.1] as [number, number, number] };

function plushHalves(): { body: Raw; head: Raw } {
  const stacks = 28;
  const slices = 32;
  const origin: [number, number, number] = [0, 1.22, 0.02];
  const points: [number, number, number][] = [];
  for (let y = 0; y <= stacks; y++) {
    const phi = (y / stacks) * Math.PI;
    for (let x = 0; x < slices; x++) {
      const theta = (x / slices) * Math.PI * 2;
      const dir: [number, number, number] = [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)];
      points.push(marchSurface(origin, dir));
    }
  }
  let row = 0;
  for (let y = 1; y < stacks; y++) {
    let sum = 0;
    for (let x = 0; x < slices; x++) sum += points[y * slices + x][1];
    if (sum / slices < 1.32) {
      row = y;
      break;
    }
  }
  const normals = points.map((point) => plushNormal(point));
  const body = gridMesh(points, normals, slices, row, stacks, origin, false, true);
  const head = gridMesh(points, normals, slices, 0, row, origin, true, false);
  return { body, head };
}

function gridMesh(
  points: [number, number, number][],
  normals: [number, number, number][],
  slices: number,
  from: number,
  to: number,
  origin: [number, number, number],
  capNorth: boolean,
  capSouth: boolean,
): Raw {
  const positions: number[] = [];
  const normalValues: number[] = [];
  const indexOf = new Map<number, number>();
  const take = (row: number, col: number) => {
    const key = row * slices + (col % slices);
    const found = indexOf.get(key);
    if (found !== undefined) return found;
    const next = positions.length / 3;
    indexOf.set(key, next);
    positions.push(...points[key]);
    normalValues.push(...normals[key]);
    return next;
  };
  const ring: number[][] = [];
  const indices: number[] = [];
  for (let y = from; y < to; y++) {
    for (let x = 0; x < slices; x++) {
      const a = take(y, x);
      const b = take(y, x + 1);
      const c = take(y + 1, x);
      const d = take(y + 1, x + 1);
      if (!ring[y]) ring[y] = [];
      if (!ring[y + 1]) ring[y + 1] = [];
      ring[y][x] = a;
      ring[y][(x + 1) % slices] = b;
      ring[y + 1][x] = c;
      ring[y + 1][(x + 1) % slices] = d;
      indices.push(a, b, c, b, d, c);
    }
  }
  const cap = (dir: [number, number, number], row: number, flip: boolean) => {
    const center = marchSurface(origin, dir);
    const index = positions.length / 3;
    positions.push(...center);
    normalValues.push(...plushNormal(center));
    for (let x = 0; x < slices; x++) {
      const left = ring[row][x];
      const right = ring[row][(x + 1) % slices];
      indices.push(index, ...(flip ? [left, right] : [right, left]));
    }
  };
  if (capNorth) cap([0, 1, 0], from, false);
  if (capSouth) cap([0, -1, 0], to, true);
  return { positions, indices, normals: normalValues };
}

function plushNormal(point: [number, number, number]): [number, number, number] {
  const e = 0.015;
  const dx = plushField([point[0] + e, point[1], point[2]]) - plushField([point[0] - e, point[1], point[2]]);
  const dy = plushField([point[0], point[1] + e, point[2]]) - plushField([point[0], point[1] - e, point[2]]);
  const dz = plushField([point[0], point[1], point[2] + e]) - plushField([point[0], point[1], point[2] - e]);
  const length = Math.hypot(dx, dy, dz) || 1;
  return [dx / length, dy / length, dz / length];
}

function marchSurface(origin: [number, number, number], dir: [number, number, number]): [number, number, number] {
  let t = 0.2;
  let point: [number, number, number] = origin;
  for (let i = 0; i < 18; i++) {
    point = [origin[0] + dir[0] * t, origin[1] + dir[1] * t, origin[2] + dir[2] * t];
    const distance = plushField(point);
    if (distance > -0.006 && distance < 0.01) break;
    t += distance < 0 ? Math.max(0.015, -distance * 0.85) : -Math.min(0.08, distance);
    if (t < 0.04) t = 0.04;
  }
  return point;
}

function plushField(point: [number, number, number]): number {
  return smoothMin(sdEllipsoid(point, BODY), sdEllipsoid(point, HEAD), 0.55);
}

function sdEllipsoid(point: [number, number, number], shell: { c: [number, number, number]; s: [number, number, number] }): number {
  const qx = (point[0] - shell.c[0]) / shell.s[0];
  const qy = (point[1] - shell.c[1]) / shell.s[1];
  const qz = (point[2] - shell.c[2]) / shell.s[2];
  return (Math.hypot(qx, qy, qz) - 1) * Math.min(shell.s[0], shell.s[1], shell.s[2]);
}

function smoothMin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Wide base, soft tip. The base is meant to sit inside the head. */
function petal(width: number, height: number, depth: number): Raw {
  const stacks = 14;
  const slices = 16;
  const positions: number[] = [];
  const indices: number[] = [];
  const row = slices + 1;
  for (let y = 0; y <= stacks; y++) {
    const t = y / stacks;
    const belly = Math.sin(Math.PI * Math.pow(t, 0.7));
    const radius = width * Math.pow(1 - t, 0.62) * (0.64 + 0.36 * belly);
    for (let x = 0; x <= slices; x++) {
      const theta = (x / slices) * Math.PI * 2;
      positions.push(Math.cos(theta) * radius, t * height, Math.sin(theta) * radius * (depth / Math.max(width, 0.001)));
    }
  }
  for (let y = 0; y < stacks; y++) {
    for (let x = 0; x < slices; x++) {
      const a = y * row + x;
      const b = a + row;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const tip = positions.length / 3;
  positions.push(0, height, 0);
  const last = stacks * row;
  for (let x = 0; x < slices; x++) indices.push(last + x, tip, last + x + 1);
  const base = positions.length / 3;
  positions.push(0, 0, 0);
  for (let x = 0; x < slices; x++) indices.push(base, x + 1, x);
  return { positions, indices };
}

function mapRaw(raw: Raw, fn: (x: number, y: number, z: number) => [number, number, number]): Raw {
  const positions: number[] = [];
  for (let i = 0; i < raw.positions.length; i += 3) {
    positions.push(...fn(raw.positions[i], raw.positions[i + 1], raw.positions[i + 2]));
  }
  return { positions, indices: raw.indices.slice() };
}

function bentTail(): Raw {
  const positions: number[] = [];
  const indices: number[] = [];
  const steps = 16;
  const sides = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lift = Math.sin(t * Math.PI);
    const cx = 0.55 + t * 0.85;
    const cy = 0.72 + lift * 0.28;
    const cz = -0.15 - t * 0.22;
    const rad = 0.24 * (1 - t * 0.28);
    for (let j = 0; j <= sides; j++) {
      const v = (j / sides) * Math.PI * 2;
      positions.push(cx + Math.cos(v) * rad, cy + Math.sin(v) * rad * 0.82, cz);
    }
  }
  const row = sides + 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * row + j;
      const b = a + row;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { positions, indices };
}

function strapBand() {
  const positions: number[] = [];
  const indices: number[] = [];
  const steps = 28;
  const sides = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = Math.PI * t;
    const cx = Math.cos(ang) * 0.72;
    const cy = 0.92 + Math.sin(ang) * 1.58;
    const cz = -0.22;
    const rad = 0.11;
    for (let j = 0; j <= sides; j++) {
      const v = (j / sides) * Math.PI * 2;
      positions.push(cx + Math.cos(v) * rad, cy + Math.sin(v) * rad, cz + Math.sin(v) * rad * 0.55);
    }
  }
  const row = sides + 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * row + j;
      const b = a + row;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { positions, indices };
}

function scarfMesh(): TriangleMesh {
  const positions: number[] = [];
  const indices: number[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = -0.9 + t * 1.8;
    const x = Math.sin(a) * 0.85;
    const y = 1.72 + Math.cos(a) * 0.08;
    const z = 0.35 + (t - 0.5) * 0.1;
    positions.push(x, y, z, x, y - 0.22, z + 0.08);
  }
  for (let i = 0; i < steps; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  return toMesh('scarf', '围巾', 'scarf', { positions, indices });
}

function bagParts(ears: boolean, charm: boolean): TriangleMesh[] {
  const sphere = uvSphere(16, 22);
  const parts: TriangleMesh[] = [
    toMesh('body', '包身', 'body', place(sphere, [1.28, 1.16, 0.9], [0, 1.02, 0])),
    toMesh('strap', '包带', 'strap', strapBand()),
  ];
  if (ears) {
    const shell = { c: [0, 1.02, 0] as [number, number, number], s: [1.28, 1.16, 0.9] as [number, number, number] };
    parts.push(...seatedPetal('ear-l', '左耳', 'ear', shell, [-0.42, 0.92, 0.18], 0.52, 0.92, 0.16, 0.14, { id: 'inner-l', name: '左耳心' }));
    parts.push(...seatedPetal('ear-r', '右耳', 'ear', shell, [0.42, 0.92, 0.18], 0.52, 0.92, 0.16, 0.14, { id: 'inner-r', name: '右耳心' }));
  }
  if (charm) parts.push(charmLoop([0, 2.12, 0]));
  return parts;
}

function planetParts(flame: boolean, charm: boolean): TriangleMesh[] {
  const sphere = uvSphere(12, 16);
  const parts: TriangleMesh[] = [
    toMesh('body', '星球', 'body', place(sphere, [1, 1, 1], [0, 1.2, 0])),
    toMesh('ring', '星环', 'planet', place(uvTorus(1.45, 0.06, 24, 6), [1, 0.35, 1], [0, 1.2, 0])),
  ];
  if (flame) parts.push(toMesh('flame', '火焰', 'flame', place(uvCone(1, 0.5, 12), [0.45, 0.8, 0.45], [0, 2.15, 0])));
  if (charm) parts.push(toMesh('loop', '挂环', 'loop', place(uvTorus(0.24, 0.06, 14, 8), [1, 1, 1], [0, 2.45, 0])));
  return parts;
}

function mentionedColors(prompt: string): { label: string; hex: string }[] {
  const found: { label: string; hex: string }[] = [];
  let index = 0;
  while (index < prompt.length) {
    const hit = COLOR_WORDS.find(([word]) => prompt.startsWith(word, index));
    if (hit) {
      found.push({ label: hit[0], hex: hit[1] });
      index += hit[0].length;
    } else index += 1;
  }
  return found;
}

const PRIMARY: PartRole[] = ['body', 'head', 'base'];
const SECONDARY: PartRole[] = ['ear', 'limb', 'tail', 'hat', 'scarf', 'flame', 'planet', 'strap', 'accent', 'top'];

function paint(parts: TriangleMesh[], primary: string, secondary: string, snout: string): Record<string, string> {
  const colors: Record<string, string> = {};
  for (const part of parts) {
    if (part.role === 'highlight') colors[part.id] = '#fffaf6';
    else if (part.id.startsWith('inner')) colors[part.id] = '#f0dcc4';
    else if (part.role === 'cheek') colors[part.id] = '#f3b7ae';
    else if (part.role === 'eye') colors[part.id] = '#5c4038';
    else if (part.role === 'accent') colors[part.id] = '#c45d52';
    else if (part.role === 'loop') colors[part.id] = primary;
    else if (part.role === 'snout') colors[part.id] = snout;
    else if (PRIMARY.includes(part.role)) colors[part.id] = primary;
    else if (SECONDARY.includes(part.role)) colors[part.id] = secondary;
    else colors[part.id] = primary;
  }
  return colors;
}

function spokenPalettes(parts: TriangleMesh[], spoken: { label: string; hex: string }[]): Palette[] {
  const primary = spoken[0].hex;
  const secondary = spoken[1]?.hex ?? shade(primary, -0.28);
  const snout = spoken[2]?.hex ?? '#f7f3ea';
  const labels = spoken.map((item) => item.label).join('');
  const base = paint(parts, primary, secondary, snout);
  const swapped = paint(parts, secondary, primary, snout);
  return [
    { id: 'spoken', name: `按你说的 · ${labels}`, note: '提示词里的颜色，直接铺到对应部件。', colors: base },
    { id: 'deep', name: '深一号', note: '同一组颜色压深，适合想要更沉的成品。', colors: mapColors(base, (hex) => shade(hex, -0.2)) },
    { id: 'soft', name: '浅一号', note: '同一组颜色提亮，线会更柔软。', colors: mapColors(base, (hex) => shade(hex, 0.24)) },
    { id: 'contrast', name: '撞色', note: '主色和配色对调。', colors: swapped },
  ];
}

function themePalettes(parts: TriangleMesh[], prompt: string, subject: Subject): Palette[] {
  const mars = /华晨宇|火星|应援/.test(prompt);
  if (mars) {
    return [
      pack(parts, 'mars', '火星红黑', '应援里最常见的红与黑。', '#c44536', '#1c1a19', '#f3e2c4'),
      pack(parts, 'gold', '黑金火焰', '黑底上用一点金。', '#1c1a19', '#c6a15b', '#f7f3ea'),
      pack(parts, 'space', '深空暗红', '红再沉一点，像夜场的光。', '#8d2e28', '#241816', '#e7b7ae'),
      pack(parts, 'pale', '浅焰奶杏', '把火星色洗淡，留一点暖。', '#e7a090', '#c4b4ae', '#f7f3ea'),
    ];
  }
  if (subject === 'cat' || prompt.includes('橘')) {
    return [
      pack(parts, 'orange', '橘猫奶油', '橘色身体，奶油鼻子和内耳。', '#e08a4f', '#f4e3c8', '#f7f3ea'),
      pack(parts, 'terra', '赤陶墨点', '橙再暖一点，耳朵用墨。', '#c4624a', '#2c2825', '#f7f3ea'),
      pack(parts, 'blush', '雾粉燕麦', '不那么橘，更像家养的浅色。', '#e7b7ae', '#e4c59a', '#f7f3ea'),
    ];
  }
  if (subject === 'rabbit' || subject === 'bag') {
    return [
      pack(parts, 'cream', '奶油雾粉', '包身或身体用奶油，耳朵用雾粉。', '#f4e3c8', '#e7b7ae', '#f7f3ea'),
      pack(parts, 'salt', '海盐奶白', '冷一点的白和海盐蓝。', '#f7f3ea', '#8eabbe', '#d7e6ee'),
      pack(parts, 'linen', '暖杏赤陶', '亚麻底上一点赤陶。', '#e8c4a4', '#c4624a', '#f7f3ea'),
    ];
  }
  if (subject === 'planet') {
    return [
      pack(parts, 'ink', '墨金星环', '星球用墨，环用金。', '#2c2825', '#c6a15b', '#f7f3ea'),
      pack(parts, 'sea', '海盐雾蓝', '冷色星球。', '#8eabbe', '#d7e6ee', '#f7f3ea'),
      pack(parts, 'mars', '火星赤陶', '暖色星球。', '#c44536', '#e8c4a4', '#f4e3c8'),
    ];
  }
  return [
    pack(parts, 'honey', '暖蜜可可', '小熊最稳的一套：蜜色身体，可可耳朵。', '#e0b03a', '#8a5a3c', '#f7f3ea'),
    pack(parts, 'terra', '赤陶燕麦', '身体赤陶，耳朵燕麦。', '#c4624a', '#e4c59a', '#f7f3ea'),
    pack(parts, 'linen', '雾蓝亚麻', '冷一点，仍是毛线的颜色。', '#8eabbe', '#e6d3bc', '#f7f3ea'),
    pack(parts, 'ink', '墨色点金', '深色身体，金耳朵。', '#2c2825', '#c6a15b', '#f4e3c8'),
  ];
}

function pack(parts: TriangleMesh[], id: string, name: string, note: string, primary: string, secondary: string, snout: string): Palette {
  return { id, name, note, colors: paint(parts, primary, secondary, snout) };
}

function mapColors(colors: Record<string, string>, fn: (hex: string) => string): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [id, hex] of Object.entries(colors)) next[id] = fn(hex);
  return next;
}

export function shade(hex: string, amount: number): string {
  const rgb = hexRgb(hex);
  const target = amount >= 0 ? [255, 255, 255] : [20, 16, 14];
  const t = Math.min(1, Math.abs(amount));
  const mixed = rgb.map((channel, index) => Math.round(channel + (target[index] - channel) * t));
  return rgbHex(mixed[0], mixed[1], mixed[2]);
}

function hexRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

function rgbHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

export interface BlueprintPart {
  id: string;
  name: string;
  role: PartRole;
}

export interface Blueprint {
  name?: string;
  subject?: Subject;
  accessories?: string[];
  palettes: { id?: string; name: string; note?: string; colors: Record<string, string> }[];
}

export function modelFromBlueprint(prompt: string, blueprint: Blueprint): SculptModel {
  const subject = blueprint.subject ?? detectSubject(prompt);
  const extra = `${prompt} ${(blueprint.accessories ?? []).join('')}`;
  const parts = normalizeMeshes(buildSubject(subject, extra));
  const palettes = blueprint.palettes
    .map((palette, index) => ({
      id: palette.id || `remote-${index}`,
      name: palette.name || `方案 ${index + 1}`,
      note: palette.note || '来自你配置的模型。',
      colors: resolvePalette(parts, palette.colors),
    }))
    .filter((palette) => Object.keys(palette.colors).length > 0);
  const spoken = mentionedColors(prompt);
  const fallback = spoken.length ? spokenPalettes(parts, spoken) : themePalettes(parts, prompt, subject);
  return {
    name: blueprint.name || titleFrom(prompt, subject),
    prompt,
    parts,
    palettes: palettes.length >= 2 ? palettes : fallback,
    spoken: spoken.length > 0,
  };
}

function resolvePalette(parts: TriangleMesh[], colors: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of parts) {
    out[part.id] = colors[part.id] || colors[part.role] || colors.body || colors.head || '#c4624a';
  }
  return out;
}
