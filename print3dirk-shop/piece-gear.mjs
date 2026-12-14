// Moulinex HV1, print3dirk/78. The published dimensions are Ø64 × 28.5 mm,
// 30 / 10 teeth. The bore, recess and edge profiles are visual estimates.
const {PI, sin, cos, tan, acos, hypot} = Math;
const tau = PI * 2;
const involute = a => tan(a) - a;

// Trace the working flank of a module-2 spur tooth from its land to its root.
// The small pinion needs clearance below the base circle.
function profile(count, phase) {
  const pitch = tau / count, small = count === 10;
  const tip = count + 2, base = count * cos(PI / 9), root = count - 2.5;
  const half = pitch / 4 + involute(PI / 9);
  const flank = r => half - involute(acos(base / r));
  const trace = [];
  const add = (a, r) => trace.push([a, r]);
  const end = flank(tip), corner = .19, below = tip - .135;
  add(0, tip);
  add((end - corner / tip) / 2, tip);
  add(end - corner / tip, tip);
  for (let i = 1; i <= 4; i++) {
    const t = i / 4, u = 1 - t;
    add(end - u*u * corner / tip + t*t * (flank(below) - end), tip - .135*t*t);
  }
  const alpha = acos(base / below);
  for (let i = 1; i <= 11; i++) {
    const a = alpha * (1 - i / 11);
    add(half - involute(a), base / cos(a));
  }
  // Tangency at both ends of the root fillet prevents a sharp radial crease.
  const neck = small ? -.27 : 0, reach = small ? .43 : .39;
  for (let i = 1; i <= 9; i++) {
    const t = i / 9, u = 1 - t;
    const x = 3*u*t*t*neck + t*t*t*reach;
    const r = root + (base - root) * (u*u*u + 1.26*u*u*t);
    add(half + x / root, r);
  }
  add((half + reach/root + pitch/2)/2, root);
  add(pitch/2, root);
  const mirrored = trace.slice(1).reverse().map(([a,r]) => [-a,r]);
  const tooth = mirrored.concat(trace.slice(0,-1));
  const points = [];
  for (let k = 0; k < count; k++) {
    for (const [a,r] of tooth) {
      const t = phase + k*pitch + a;
      points.push({x:r*cos(t), z:r*sin(t), r});
    }
  }
  // Unit outward normals in the XZ plane provide parallel inset contours.
  for (let i = 0; i < points.length; i++) {
    const p = points[i], a = points[(i+points.length-1)%points.length], b = points[(i+1)%points.length];
    const da = hypot(p.x-a.x,p.z-a.z), db = hypot(b.x-p.x,b.z-p.z);
    const nx = (p.z-a.z)/da + (b.z-p.z)/db;
    const nz = (a.x-p.x)/da + (p.x-b.x)/db;
    const len = hypot(nx,nz);
    p.nx = nx/len;
    p.nz = nz/len;
    p.cavity = Math.min(1, (p.r-root)/2);
  }
  return points;
}

export function createPiece(T, mat) {
  const pos = [], norm = [], color = [], uv = [], idx = [];
  const group = new T.Group();
  group.name = 'Moulinex HV1 • 30 / 10';
  function vertex(x,y,z,nx,ny,nz,ao) {
    const i = pos.length / 3;
    pos.push(x,y-14.25,z);
    norm.push(nx,ny,nz);
    color.push(ao,ao,ao);
    uv.push(x/64+.5,z/64+.5);
    return i;
  }
  function connect(a,b) {
    for (let i = 0; i < a.length; i++) {
      const j = (i+1)%a.length;
      idx.push(a[i],b[i],a[j],a[j],b[i],b[j]);
    }
  }
  function face(outer,inner,sign) {
    const shape = ring => ring.map(i => new T.Vector2(pos[3*i],pos[3*i+2]));
    const contour = shape(outer), hole = shape(inner), list = outer.concat(inner);
    const triangles = T.ShapeUtils.triangulateShape(contour,[hole]);
    for (const f of triangles) {
      const a=list[f[0]], b=list[f[1]], c=list[f[2]];
      const s=(pos[3*b]-pos[3*a])*(pos[3*c+2]-pos[3*a+2])
            -(pos[3*b+2]-pos[3*a+2])*(pos[3*c]-pos[3*a]);
      if (s * sign < 0) idx.push(a,b,c);
      else idx.push(a,c,b);
    }
  }
  // The axis is vertical. Each circular path follows the surface inward
  // across a shoulder, then down into a recess or the through-bore.
  function circular(path) {
    let first, last;
    for (const [r,y,angle,ao] of path) {
      const a = angle * PI / 180;
      const row = Array.from({length:192}, (_,i) => {
        const t = i*tau/192, x=cos(t), z=sin(t);
        return vertex(r*x,y,r*z,cos(a)*x,sin(a),cos(a)*z,ao);
      });
      if (last) connect(last,row);
      else first=row;
      last=row;
    }
    return [first,last];
  }
  function wheel(count, phase, y0, y1) {
    const points = profile(count, phase), small = count===10;
    let first, last;
    function loop(y,offset,angle,light=1) {
      const ca=cos(angle), sa=sin(angle);
      const row=points.map(({x,z,nx,nz,cavity})=>{
        const shade=light*(1-(1-cavity)*(.04+.29*ca));
        return vertex(x+offset*nx,y,z+offset*nz,nx*ca,sa,nz*ca,shade);
      });
      if (last) connect(last,row);
      else first=row;
      last=row;
    }
    const foot = small ? .17 : .135, bevel = .135;
    for (let i=0;i<=3;i++) {
      const a=(1-i/3)*PI/2;
      loop(y0+foot*(1-sin(a)), (small?1:-1)*foot*(1-cos(a)), (small?1:-1)*a, small?.66:.99);
    }
    if (small) {
      loop(y0+.52,0,0,.81);
      loop(y0+1.9,0,0,.97);
    }
    for (let i=0;i<=3;i++) {
      const a=i/3*PI/2;
      loop(y1-bevel*(1-sin(a)), -bevel*(1-cos(a)), a);
    }
    return [first,last];
  }
  const [sole,tips] = wheel(30,0,0,12.5);
  const [land,bed] = circular([
    [25.27,12.5,90,1], [25.14,12.47,118,1], [25.04,12.37,150,.99],
    [25,12.24,180,.96], [25,9.3,180,.84], [25,8.65,180,.7],
    [24.966,8.476,157.5,.67], [24.868,8.332,135,.67],
    [24.722,8.234,112.5,.69], [24.55,8.2,90,.73],
    [23.9,8.2,90,.87], [22.8,8.2,90,.96], [15,8.2,90,.98], [12.6,8.2,90,.92]
  ]);
  const [base,crown] = wheel(10,PI*.13,8.2,28.5);
  const [entrance,exit] = circular([
    [4.52,28.5,90,1], [4.42,28.47,128,1], [4.19,28.24,144,.98],
    [4.15,28.13,180,.91], [4.15,27.2,180,.74], [4.15,24.5,180,.49],
    [4.15,15,180,.24], [4.15,4,180,.43], [4.15,1.3,180,.68],
    [4.15,.37,180,.91], [4.19,.26,216,.98], [4.42,.03,232,1], [4.52,0,270,1]
  ]);
  face(tips,land,1);
  face(bed,base,1);
  face(crown,entrance,1);
  face(sole,exit,-1);

  const geo = new T.BufferGeometry();
  for (const [key,array,width] of [['position',pos,3],['normal',norm,3],['color',color,3],['uv',uv,2]]) {
    geo.setAttribute(key,new T.Float32BufferAttribute(array,width));
  }
  geo.setIndex(idx);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  mat.vertexColors = true;
  const gear = new T.Mesh(geo,mat);
  gear.name = 'Шестерня Moulinex HV1';
  gear.castShadow = gear.receiveShadow = true;
  group.add(gear);
  return group;
}
