// Demonstration pieces use relative units. These meshes are only for display.
const tau = Math.PI * 2;
const { cos, sin } = Math;
const up = [0, 0, 1];
const down = [0, 0, -1];

function createMesh() {
  const positions = [], normals = [], colors = [];
  function point(p, n, c) {
    positions.push(...p);
    normals.push(...n);
    colors.push(...c);
  }
  function quad(a, b, c, d, color, na, nb = na, nc = na, nd = na) {
    point(a, na, color); point(b, nb, color); point(c, nc, color);
    point(a, na, color); point(c, nc, color); point(d, nd, color);
  }

  // Revolve the cross-section, retaining hard edges at changes in slope.
  function turn(x, y, profile, color, count = 72) {
    for (let k = 1; k < profile.length; k++) {
      const [r, z] = profile[k - 1], [radius, height] = profile[k];
      const length = Math.hypot(radius - r, height - z);
      const normal = angle => [(height - z) * cos(angle) / length,
        (height - z) * sin(angle) / length, (r - radius) / length];
      const at = (a, size, h) => [x + size * cos(a), y + size * sin(a), h];
      for (let i = 0; i < count; i++) {
        const a = i * tau / count, b = (i + 1) * tau / count;
        const n = normal(a), m = normal(b);
        quad(at(a, r, z), at(b, r, z), at(b, radius, height), at(a, radius, height), color, n, m, m, n);
      }
    }
  }
  function block(x, y, z, width, height, depth, color) {
    const x0 = x - width / 2, x1 = x + width / 2;
    const y0 = y - height / 2, y1 = y + height / 2;
    const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const low = corners.map(p => [...p, z]), high = corners.map(p => [...p, z + depth]);
    // Break up wide faces so the depth-sorted canvas fallback can draw parts on the plate.
    function face(a, b, c, d, n) {
      const count = (p, q) => Math.ceil(Math.hypot(...p.map((v, i) => v - q[i])) / .11);
      const cols = count(a, b), rows = count(a, d);
      if (cols === 1 && rows === 1) return quad(a, b, c, d, color, n);
      const at = (col, row) => a.map((v, k) =>
        v + (b[k] - v) * col / cols + (d[k] - v) * row / rows);
      for (let col = 0; col < cols; col++) {
        for (let row = 0; row < rows; row++) {
          quad(at(col, row), at(col + 1, row), at(col + 1, row + 1), at(col, row + 1), color, n);
        }
      }
    }
    face(...low, down);
    face(...high, up);
    const sides = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(low[i], low[j], high[j], high[i], sides[i]);
    }
  }
  function oval(x, y, z, rx, ry, rz, color, segments = 16) {
    const sample = (a, b) => {
      const u = cos(a) * cos(b), v = sin(b), w = sin(a) * cos(b);
      const size = Math.hypot(u / rx, v / ry, w / rz);
      return {
        p: [x + u * rx, y + v * ry, z + w * rz],
        n: [u / rx / size, v / ry / size, w / rz / size],
      };
    };
    const row = i => Array.from({ length: segments + 1 }, (_, j) =>
      sample(j * tau / segments, i * tau / segments - Math.PI / 2));
    let a = row(0);
    for (let i = 1; i <= segments / 2; i++) {
      const b = row(i);
      for (let j = 0; j < segments; j++) {
        const points = [a[j], a[j + 1], b[j + 1], b[j]];
        quad(...points.map(v => v.p), color, ...points.map(v => v.n));
      }
      a = b;
    }
  }
  function finish() {
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), colors: new Float32Array(colors) };
  }
  return { quad, turn, block, oval, finish };
}

function flange({ quad, turn }) {
  const blue = [.045, .325, .92];
  const dark = [.025, .17, .58];
  const edge = [.07, .42, .98];
  const outside = .8, inside = .365, hole = .087;
  const top = -.025, bottom = -.203;
  // Each sector is a continuous strip from its outer boundary to one through-hole.
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6, lo = a - tau / 12, hi = a + tau / 12;
    const x = .593 * cos(a), y = .593 * sin(a);
    const border = [];
    for (let j = 0; j < 16; j++) border.push([outside, lo + (hi - lo) * j / 16]);
    for (let j = 0; j < 8; j++) border.push([outside + (inside - outside) * j / 8, hi]);
    for (let j = 0; j < 16; j++) border.push([inside, hi - (hi - lo) * j / 16]);
    for (let j = 0; j < 8; j++) border.push([inside + (outside - inside) * j / 8, lo]);
    const span = border.map(([r, angle]) => {
      const u = r * cos(angle), v = r * sin(angle);
      const theta = Math.atan2(v - y, u - x);
      return {
        boundary: z => [u, v, z],
        bore: (radius, z) => [x + radius * cos(theta), y + radius * sin(theta), z],
        normal: [-cos(theta), -sin(theta), 0],
      };
    });
    for (let j = 0; j < span.length; j++) {
      const p = span[j], q = span[(j + 1) % span.length];
      quad(p.boundary(top), q.boundary(top), q.bore(hole + .014, top), p.bore(hole + .014, top), blue, up);
      quad(p.boundary(bottom), q.boundary(bottom), q.bore(hole, bottom), p.bore(hole, bottom), blue, down);
      quad(p.bore(hole + .014, top), q.bore(hole + .014, top), q.bore(hole, top - .015), p.bore(hole, top - .015), edge, up, up, q.normal, p.normal);
      quad(p.bore(hole, bottom), q.bore(hole, bottom), q.bore(hole, top - .015), p.bore(hole, top - .015), dark, p.normal, q.normal, q.normal, p.normal);
    }
  }
  turn(0, 0, [[outside, bottom], [.818, -.183], [.818, -.045], [outside, top]], blue, 96);
  turn(0, 0, [[inside, top], [.337, .01], [.337, .29], [.319, .312], [.244, .312], [.226, .294]], blue, 96);
  turn(0, 0, [[.226, .294], [.226, -.186], [.246, bottom], [inside, bottom]], dark, 96);
  turn(0, 0, [[.337, .197], [.343, .204], [.343, .224], [.337, .231]], edge);
  turn(0, 0, [[.818, -.145], [.819, -.14], [.819, -.131], [.818, -.128]], dark, 96);
}

function adapter({ turn, block }) {
  const body = [.18, .19, .225], inset = [.095, .107, .135], lip = [.27, .29, .32];
  turn(0, 0, [[.41, -.225], [.553, -.225], [.571, -.208], [.571, -.105], [.664, -.105],
    [.683, -.09], [.683, .005], [.664, .024], [.555, .024], [.529, .203], [.51, .22], [.41, .22]], body);
  turn(0, 0, [[.41, .22], [.388, .192], [.388, -.191], [.41, -.225]], inset);
  turn(0, 0, [[.536, .155], [.55, .158], [.55, .176], [.533, .18]], lip);
  turn(0, 0, [[.64, .024], [.64, .033], [.616, .033], [.616, .024]], lip);
  for (let i = 0; i < 4; i++) {
    const a = i * tau / 4;
    const x = .806 * cos(a), y = .806 * sin(a);
    block(.665 * cos(a), .665 * sin(a), -.085, i % 2 ? .218 : .143, i % 2 ? .143 : .218, .103, body);
    turn(x, y, [[.058, -.085], [.121, -.085], [.136, -.07], [.136, .002],
      [.121, .018], [.072, .018], [.058, 0], [.058, -.085]], body, 32);
    turn(x, y, [[.098, .018], [.092, .029], [.07, .029], [.065, .018]], lip, 32);
    block(.46 * cos(a), .46 * sin(a), -.267, i % 2 ? .16 : .078, i % 2 ? .078 : .16, .05, inset);
  }
}

function series({ turn, block }) {
  const bed = [.175, .203, .218], line = [.34, .375, .385];
  const shell = [.055, .575, .39], rim = [.32, .91, .55];
  block(0, 0, -.2, 1.91, 1.36, .088, bed);
  block(0, 0, -.112, 1.84, 1.29, .012, [.27, .30, .315]);
  for (let i = -4; i <= 4; i++) block(i * .21, 0, -.1, .003, 1.25, .002, line);
  for (let i = -3; i <= 3; i++) block(0, i * .2, -.1, 1.8, .003, .002, line);
  block(0, -.67, -.145, .52, .085, .041, bed);
  block(0, -.688, -.104, .28, .01, .005, [.97, .68, .18]);
  for (const x of [-.64, -.21, .21, .64]) {
    for (const y of [-.39, 0, .39]) {
      turn(x, y, [[.065, -.1], [.153, -.1], [.165, -.088], [.165, -.045], [.155, -.035],
        [.111, -.035], [.111, .126], [.1, .138], [.065, .138]], shell, 24);
      turn(x, y, [[.065, .138], [.065, -.1]], [.025, .24, .18], 24);
      turn(x, y, [[.111, .082], [.116, .085], [.116, .097], [.111, .101]], rim, 24);
    }
  }
}

function bear({ oval }) {
  const fur = [.78, .396, .165], pale = [1, .778, .494], inner = [.55, .23, .115];
  const dark = [.133, .075, .075], mint = [.035, .56, .49];
  oval(0, -.245, 0, .4, .45, .343, fur, 30);
  oval(0, -.28, .238, .294, .333, .137, pale, 24);
  oval(0, -.48, -.313, .13, .13, .13, pale);
  for (const side of [-1, 1]) {
    oval(side * .38, -.241, .048, .154, .26, .176, fur, 20);
    oval(side * .268, -.569, .172, .214, .216, .217, fur, 22);
    oval(side * .268, -.586, .355, .134, .137, .053, pale);
    oval(side * .356, .578, -.025, .191, .199, .147, fur, 22);
    oval(side * .356, .578, .065, .134, .137, .073, inner);
  }
  oval(0, .317, 0, .505, .411, .411, fur, 36);
  oval(0, .173, .35, .218, .15, .108, pale, 24);
  oval(0, .214, .455, .083, .056, .038, dark);
  for (const side of [-1, 1]) {
    oval(side * .191, .355, .378, .047, .057, .044, dark);
    oval(side * .191 - .013, .376, .41, .014, .014, .014, [1, 1, 1], 10);
    oval(side * .281, .231, .326, .052, .034, .019, [.9, .335, .23]);
  }
  for (let i = -6; i <= 6; i++) {
    const t = i / 6;
    oval(t * .089, .108 + t * t * .026, .448 - t * t * .006, .012, .011, .011, dark, 8);
  }
  oval(0, -.044, .014, .408, .093, .358, mint, 26);
  oval(.235, -.185, .313, .09, .191, .059, mint, 18);
  oval(.235, -.29, .316, .09, .028, .06, pale, 16);
}

const builders = { olscraft: flange, setiboy: adapter, 'studio-additive': series, bondars: bear };
export function buildStudy(slug) {
  const mesh = createMesh();
  builders[slug](mesh);
  const data = mesh.finish();
  // The plate lies flat. Leave the other samples upright to show their front faces.
  if (slug === 'studio-additive') {
    for (const array of [data.positions, data.normals]) {
      for (let i = 1; i < array.length; i += 3) {
        const y = array[i];
        array[i] = array[i + 1];
        array[i + 1] = -y;
      }
    }
  }
  return data;
}
