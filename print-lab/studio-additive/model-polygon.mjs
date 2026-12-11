const MAX_SIDES = 1024;
const ROUND_OFF = 16 * Number.EPSILON;

function invalid() {
  throw new Error('В OBJ есть вырожденная или пересекающаяся грань. Исправьте контур либо экспортируйте треугольную сетку.');
}

function project(mesh, ids) {
  const origin = mesh.points[ids[0]];
  let scale = 0;
  const local = ids.map(id => {
    const point = mesh.points[id].map((x, axis) => x - origin[axis]);
    scale = Math.max(scale, ...point.map(Math.abs));
    return point;
  });
  if (!(scale > 0) || !Number.isFinite(scale)) invalid();
  for (const point of local) for (let k = 0; k < 3; k++) point[k] /= scale;
  const normal = [0, 0, 0];
  for (let i = 1; i < local.length - 1; i++) {
    const a = local[i], b = local[i + 1];
    normal[0] += a[1] * b[2] - a[2] * b[1];
    normal[1] += a[2] * b[0] - a[0] * b[2];
    normal[2] += a[0] * b[1] - a[1] * b[0];
  }
  const length = Math.hypot(...normal);
  if (!length || !Number.isFinite(length)) invalid();
  const magnitude = normal.map(Math.abs);
  const axis = magnitude.indexOf(Math.max(...magnitude));
  const offset = Math.max(...origin.map(Math.abs));
  const planeTolerance = Math.max(1e-8, Math.min(1e-5, 6 * Number.EPSILON * offset / scale));
  const u = (axis + 1) % 3, v = (axis + 2) % 3;
  const pts = local.map(p => {
    if (Math.abs(p[0]*normal[0] + p[1]*normal[1] + p[2]*normal[2]) > length * planeTolerance) {
      throw new Error('Грань OBJ не лежит в одной плоскости. Экспортируйте треугольную сетку из редактора.');
    }
    return [p[u], p[v]];
  });
  return {pts, sign:Math.sign(normal[axis])};
}

function turn(a, b, c) {
  const left = (b[0]-a[0]) * (c[1]-a[1]);
  const right = (b[1]-a[1]) * (c[0]-a[0]);
  const difference = left - right;
  return Math.abs(difference) <= ROUND_OFF * (Math.abs(left) + Math.abs(right)) ? 0 : Math.sign(difference);
}

function bounds(a, b, c = a) {
  return [Math.min(a[0],b[0],c[0]), Math.min(a[1],b[1],c[1]), Math.max(a[0],b[0],c[0]), Math.max(a[1],b[1],c[1])];
}
function overlaps(a, b) {
  return a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
}
function between(a, b, p) {
  return p[0] >= Math.min(a[0],b[0]) && p[0] <= Math.max(a[0],b[0]) &&
    p[1] >= Math.min(a[1],b[1]) && p[1] <= Math.max(a[1],b[1]);
}
function intersects(a, b, c, d) {
  const ca = turn(a,b,c), da = turn(a,b,d), ac = turn(c,d,a), bc = turn(c,d,b);
  return (ca*da < 0 && ac*bc < 0) || (!ca && between(a,b,c)) || (!da && between(a,b,d)) ||
    (!ac && between(c,d,a)) || (!bc && between(c,d,b));
}

// Two immutable spatial indexes discard distant segments and vertices. Every
// query shares a linear work allowance, including unsuccessful ear attempts.
function makeIndex(boxes) {
  function build(ids) {
    const box = [Infinity,Infinity,-Infinity,-Infinity];
    for (const id of ids) {
      const b = boxes[id];
      box[0] = Math.min(box[0],b[0]); box[1] = Math.min(box[1],b[1]);
      box[2] = Math.max(box[2],b[2]); box[3] = Math.max(box[3],b[3]);
    }
    if (ids.length <= 8) return {box,ids};
    const axis = box[2]-box[0] >= box[3]-box[1] ? 0 : 1;
    ids.sort((i,j) => (boxes[i][axis]+boxes[i][axis+2]) - (boxes[j][axis]+boxes[j][axis+2]));
    const mid = ids.length >> 1;
    return {box,left:build(ids.slice(0,mid)),right:build(ids.slice(mid))};
  }
  const root = build(boxes.map((_,i) => i));
  return (range, match, spend) => {
    function visit(node) {
      spend();
      if (!overlaps(range,node.box)) return false;
      if (node.ids) return node.ids.some(i => overlaps(range,boxes[i]) && match(i));
      return visit(node.left) || visit(node.right);
    }
    return visit(root);
  };
}

export function addPolygon(mesh, ids) {
  const n = ids.length;
  if (n < 3 || n > MAX_SIDES) throw new Error('Грань OBJ должна иметь от 3 до 1024 вершин. Экспортируйте треугольную сетку.');
  if (n === 3) { mesh.triangle(ids[0],ids[1],ids[2]); return; }
  const {pts,sign} = project(mesh,ids);
  if (n === 4) {
    // Both triangles must have the same winding and lie on opposite sides
    // of their diagonal. A crossed quadrilateral satisfies neither split.
    for (let a = 0; a < 2; a++) {
      const b = a+1, c = a+2, d = (a+3)%4;
      if (turn(pts[a],pts[b],pts[c]) === sign && turn(pts[a],pts[c],pts[d]) === sign) {
        mesh.triangle(ids[a],ids[b],ids[c]);
        mesh.triangle(ids[a],ids[c],ids[d]);
        return;
      }
    }
    invalid();
  }
  if (new Set(pts.map(p => p.join(','))).size !== n) invalid();
  let convex = true, winding = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[(i+n-1)%n], b = pts[i], c = pts[(i+1)%n];
    const corner = turn(a,b,c);
    if (!corner && (b[0]-a[0])*(c[0]-b[0]) + (b[1]-a[1])*(c[1]-b[1]) <= 0) invalid();
    if (corner !== sign) convex = false;
    // Winding of the edge directions around zero. A regular star turns twice
    // even though every local corner has the same sign.
    const before = b[1]-a[1], after = c[1]-b[1];
    if (before <= 0 && after > 0 && corner > 0) winding++;
    if (before > 0 && after <= 0 && corner < 0) winding--;
  }
  if (winding !== sign) invalid();
  if (convex) {
    for (let i = 1; i < n-1; i++) mesh.triangle(ids[0],ids[i],ids[i+1]);
    return;
  }

  let allowance = Math.max(2048, n * 180);
  function spend() {
    if (--allowance < 0) throw new Error('Контур OBJ слишком сложен для быстрого расчёта. Разбейте грань на треугольники при экспорте.');
  }
  const edges = pts.map((p,i) => bounds(p,pts[(i+1)%n]));
  const queryEdges = makeIndex(edges);
  for (let i = 0; i < n; i++) {
    const next = (i+1)%n;
    if (queryEdges(edges[i], j => j > i+1 && (j+1)%n !== i &&
      intersects(pts[i],pts[next],pts[j],pts[(j+1)%n]), spend)) invalid();
  }

  const queryPoints = makeIndex(pts.map(p => bounds(p,p)));
  const prev = ids.map((_,i) => (i+n-1)%n);
  const next = ids.map((_,i) => (i+1)%n);
  const triangles = [];
  let b = 0, remaining = n, skipped = 0;
  while (remaining > 3) {
    spend();
    const a = prev[b], c = next[b];
    const pa = pts[a], pb = pts[b], pc = pts[c];
    const ear = turn(pa,pb,pc) === sign &&
      !queryPoints(bounds(pa,pb,pc), i => i !== a && i !== b && i !== c && next[i] >= 0 &&
        sign*turn(pa,pb,pts[i]) >= 0 && sign*turn(pb,pc,pts[i]) >= 0 && sign*turn(pc,pa,pts[i]) >= 0, spend);
    if (!ear) {
      if (++skipped >= remaining) invalid();
      b = c;
      continue;
    }
    triangles.push([ids[a],ids[b],ids[c]]);
    next[a] = c; prev[c] = a; next[b] = -1;
    b = c;
    remaining--;
    skipped = 0;
  }
  const a = prev[b], c = next[b];
  if (turn(pts[a],pts[b],pts[c]) !== sign) invalid();
  triangles.push([ids[a],ids[b],ids[c]]);
  for (const triangle of triangles) mesh.triangle(...triangle);
}
