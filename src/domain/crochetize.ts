import { GraphBuilder } from './builder';
import { normalizeMeshes, scaleMeshes, type TriangleMesh } from './mesh';
import type { Graph } from './types';

export interface CrochetRound {
  partId: string;
  partName: string;
  round: number;
  count: number;
  color: string;
  line: string;
}

export interface CrochetPlan {
  rounds: CrochetRound[];
  graphs: { id: string; name: string; color: string; graph: Graph }[];
  pattern: string;
  lengthCm: number;
  teachGraph: Graph;
  teachColor: string;
}

export function crochetize(parts: TriangleMesh[], colors: Record<string, string>, sizeCm: number, yarnMm: number): CrochetPlan {
  const sized = scaleMeshes(normalizeMeshes(parts), sizeCm);
  const rowH = Math.max(0.24, (yarnMm / 10) * 0.95);
  const rounds: CrochetRound[] = [];
  const graphs: CrochetPlan['graphs'] = [];
  let previousColor = '';
  for (const part of sized) {
    if (part.role === 'highlight') continue;
    const color = colors[part.id] || '#c4624a';
    const counts = countsFor(part, rowH);
    let previous: number | null = null;
    counts.forEach((count, index) => {
      let line = describeRound(previous, count, index === 0);
      if (index === 0 && previousColor && previousColor !== color) line = `换色，从这一圈改用当前颜色。${line}`;
      rounds.push({ partId: part.id, partName: part.name, round: index + 1, count, color, line });
      previous = count;
    });
    previousColor = color;
    const graph = graphFor(part, counts, rowH);
    graphs.push({ id: part.id, name: part.name, color, graph });
  }
  const lengthCm = graphs.reduce((sum, item) => sum + item.graph.lengthCm, 0);
  const main = graphs.slice().sort((a, b) => b.graph.lengthCm - a.graph.lengthCm)[0];
  const pattern = writePattern(parts, rounds, sizeCm, yarnMm, lengthCm);
  return {
    rounds,
    graphs,
    pattern,
    lengthCm,
    teachGraph: main?.graph ?? graphs[0].graph,
    teachColor: main?.color ?? '#c4624a',
  };
}

function countsFor(part: TriangleMesh, rowH: number): number[] {
  const span = partSpan(part);
  if (part.role === 'strap' || part.role === 'loop' || part.role === 'scarf') return bandCounts(span, rowH);
  if (part.role === 'eye' || part.role === 'cheek') return [6, 6];
  if (part.role === 'accent' && span < 1.4) return [6];
  return sphereCounts(span, rowH);
}

function partSpan(part: TriangleMesh): number {
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 1; i < part.positions.length; i += 3) {
    minY = Math.min(minY, part.positions[i]);
    maxY = Math.max(maxY, part.positions[i]);
  }
  return Math.max(0.4, maxY - minY);
}

/** Closed pieces follow the usual 6, 12, 18… increase, a few plain rounds, then the same decrease. */
export function sphereCounts(span: number, rowH: number): number[] {
  const rounds = Math.max(7, Math.min(16, Math.round(span / rowH)));
  const rise = Math.max(1, Math.floor((rounds - 1) / 2));
  const max = 6 + rise * 6;
  const counts: number[] = [];
  for (let i = 0; i < rounds; i++) {
    if (i <= rise) counts.push(6 + i * 6);
    else counts.push(Math.max(6, max - (i - rise) * 6));
  }
  return counts;
}

function bandCounts(span: number, rowH: number): number[] {
  const rounds = Math.max(4, Math.min(12, Math.round(span / rowH)));
  const counts = [6, 12];
  while (counts.length < rounds) counts.push(12);
  return counts;
}

export function smoothCounts(raw: number[]): number[] {
  if (!raw.length) return [6];
  const out = [Math.max(6, Math.min(raw[0], 8))];
  for (let i = 1; i < raw.length; i++) {
    const prev = out[i - 1];
    const cap = Math.max(2, Math.round(prev * 0.34));
    const target = Math.max(6, raw[i]);
    const delta = Math.max(-cap, Math.min(cap, target - prev));
    out.push(Math.max(6, prev + delta));
  }
  return out;
}

export function describeRound(previous: number | null, count: number, first: boolean): string {
  if (first || previous == null) return `魔法环起 ${count} 针短针`;
  const delta = count - previous;
  if (delta === 0) return `${count} 短针，不加不减`;
  if (delta > 0 && previous % delta === 0) {
    const every = previous / delta;
    if (every === 1) return `每针加 1 针，共 ${count} 针`;
    return `(${every} 短针，加 1) 重复 ${delta} 次，共 ${count} 针`;
  }
  if (delta > 0) return `均匀加 ${delta} 针，共 ${count} 针`;
  if (previous % -delta === 0) {
    const every = previous / -delta;
    if (every === 2) return `每 2 针并 1 针，共 ${count} 针`;
    return `(${every - 1} 短针，两针并一针) 重复 ${-delta} 次，共 ${count} 针`;
  }
  return `均匀减 ${-delta} 针，共 ${count} 针`;
}

function graphFor(part: TriangleMesh, counts: number[], rowH: number): Graph {
  let minY = Infinity;
  for (let i = 1; i < part.positions.length; i += 3) minY = Math.min(minY, part.positions[i]);
  const builder = new GraphBuilder();
  counts.forEach((count, round) => {
    const cx = centroid(part, 0);
    const cz = centroid(part, 2);
    const y = minY + ((round + 0.5) / counts.length) * Math.max(partSpan(part), rowH);
    const radius = Math.max(0.16, radiusNear(part, y, cx, cz) * 0.94);
    const points: [number, number, number][] = [];
    const steps = count * 5;
    for (let s = 0; s <= steps; s++) {
      const angle = (s / steps) * Math.PI * 2;
      const stitch = Math.sin((s / 5) * Math.PI * 2);
      const puff = 1 + 0.07 * stitch;
      const lift = 0.03 * Math.max(0, stitch);
      points.push([cx + Math.cos(angle) * radius * puff, y + lift, cz + Math.sin(angle) * radius * puff]);
    }
    builder.stitch({
      kind: 'sc',
      round,
      parts: [{ beat: round === 0 ? 'insert' : 'loop', points }],
    });
  });
  return builder.finish(`yarn-${part.id}`);
}

function radiusNear(part: TriangleMesh, y: number, cx: number, cz: number): number {
  const band = Math.max(0.08, partSpan(part) / 12);
  let max = 0.16;
  for (let i = 0; i < part.positions.length; i += 3) {
    if (Math.abs(part.positions[i + 1] - y) > band) continue;
    max = Math.max(max, Math.hypot(part.positions[i] - cx, part.positions[i + 2] - cz));
  }
  return max;
}

function centroid(part: TriangleMesh, axis: 0 | 2): number {
  let sum = 0;
  let n = 0;
  for (let i = axis; i < part.positions.length; i += 3) {
    sum += part.positions[i];
    n += 1;
  }
  return n ? sum / n : 0;
}

function writePattern(parts: TriangleMesh[], rounds: CrochetRound[], sizeCm: number, yarnMm: number, lengthCm: number): string {
  const lines = [`成品约 ${sizeCm.toFixed(0)} cm 高，线径 ${yarnMm.toFixed(1)} mm。`, '短针圈织。加针和减针都均匀散开，不要堆在同一侧。', ''];
  let lastPart = '';
  for (const round of rounds) {
    if (round.partId !== lastPart) {
      lines.push(round.partName);
      lastPart = round.partId;
    }
    lines.push(`圈 ${round.round}  ${round.line}`);
  }
  lines.push('', '缝合');
  const names = parts.filter((part) => part.role !== 'highlight').map((part) => part.name);
  if (names.length > 1) lines.push(`组装顺序：先钩${names[0]}，再钩${names.slice(1).join('、')}。把它们缝到${names[0]}上，挂环缝在头顶，线头藏进织物。`);
  else lines.push('收针收口，线头藏进织物。');
  lines.push(`线长大约 ${Math.max(1, Math.round(lengthCm / 100))} 米，含少量线头。`);
  return lines.join('\n');
}
