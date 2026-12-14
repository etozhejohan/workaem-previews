// Albany gate drive impeller, print3dirk/405. The published envelope is
// Ø140 × 28.5 mm. The sections and the slit widths are estimated from photos.
const {PI, sin, cos, asin, hypot, exp, abs, max} = Math;
const tau = 2 * PI, pitch = tau / 12;
const height = 80 * 28.5 / 140;

// Radial section of one vane. The rounded crown follows the photograph,
// with a straight reinforcing rib and a diagonal rise out of the web.
function vaneProfile() {
  const points = [];
  function point(r,y,dr,dy) {
    const len = hypot(dr,dy);
    points.push({r,y,nr:dy/len,ny:-dr/len});
  }
  function arc(b,h,c,k,n=5) {
    const {r:a,y:g}=points.at(-1);
    for (let i=1;i<=n;i++) {
      const t=i/n, s=1-t;
      point(a*s*s+2*b*s*t+c*t*t, g*s*s+2*h*s*t+k*t*t,
        (b-a)*s+(c-b)*t, (h-g)*s+(k-h)*t);
    }
  }
  point(7.1,3.54,1,0);
  point(27.5,3.54,1,0);
  arc(27.94,3.54,27.94,3.1);
  point(27.94,.39,0,-1);
  arc(27.94,.045,28.28,.045);
  point(28.73,.045,1,0);
  point(29.6,.045,1,0);
  point(39.69,.045,1,0);
  arc(40.099,.045,39.966,.46,7);
  for (let i=1;i<=36;i++) {
    const t=i/36, s=1-t;
    point(39.966*s*s*s+3*37.81*s*s*t+3*30.86*s*t*t+25.7*t*t*t,
      .46*s*s*s+3*9.12*s*s*t+height*t*t*(3-2*t),
      (37.81-39.966)*s*s+2*(30.86-37.81)*s*t+(25.7-30.86)*t*t,
      (9.12-.46)*s*s+2*(height-9.12)*s*t);
  }
  point(24.77,height,-1,0);
  arc(24.37,height,24.09,height-.28);
  point(14.86,6.83,-1,-1);
  arc(14.52,6.49,14.04,6.46);
  point(8.7,6.08,-1,-.071);
  point(7.63,6.005,-1,-.071);
  point(7.1,5.97,-1,-.071);
  arc(6.78,5.95,6.78,5.63);
  point(6.78,3.86,0,-1);
  arc(6.78,3.54,7.1,3.54);
  points.pop();
  return points;
}

export function createPiece(T,mat) {
  const pos=[], normals=[], colors=[], uv=[], indices=[];
  function vertex(x,y,z,nx,ny,nz,shade) {
    const i=pos.length/3, inv=1/hypot(nx,ny,nz);
    pos.push(x,y-height/2,z);
    normals.push(nx*inv,ny*inv,nz*inv);
    colors.push(shade,shade,shade);
    uv.push(x/80+.5,z/80+.5);
    return i;
  }
  function strip(a,b,closed=true) {
    for (let i=0;i<a.length-(closed?0:1);i++) {
      const j=(i+1)%a.length;
      indices.push(a[i],b[i],a[j],a[j],b[i],b[j]);
    }
  }
  function cap(triangles,list,positive) {
    for (const [a,b,c] of triangles)
      indices.push(list[a],list[positive?b:c],list[positive?c:b]);
  }

  // The annular web is open all the way through. Sample the contact shadows
  // at the actual rib positions rather than using a shadow map per blade.
  const web=[
    // radius, height, normal angle, occlusion
    [5.66,0,-90,1],[26.85,0,-90,1],[27.91,0,-90,1],[28.08,.04,-65,1],[28.22,.16,-35,1],
    [28.27,.33,0,1],[28.27,3.53,0,1],[28.23,3.71,30,1],
    [28.1,3.83,65,1],[27.94,3.86,89,1],[24,3.95,89,1],
    [18,4.08,89,.98],[13,4.19,89,.94],[10,4.25,89,.91],
    [8.35,4.29,89,.85],[7.65,4.31,89,.71],[7.12,4.32,89,.53],
    [5.35,4.36,90,.5],[5.25,4.27,180,.45],[5.25,2.1,180,.46],
    [5.25,.48,180,.7],[5.28,.33,205,.85],[5.55,.04,239,.99]
  ];
  const azimuth=Array.from({length:384},(_,i)=>{
    const t=tau*i/384;
    return [cos(t),sin(t),abs(sin(t%pitch-pitch/2))];
  });
  let first, previous;
  for (const [r,y,angle,light] of web) {
    const a=angle*PI/180, ca=cos(a), sa=sin(a);
    const row=azimuth.map(([x,z,distance])=>{
      const d=max(0,r*distance-.55);
      const shadow=(y>3.5 || r>27.9) ? .44*exp(-d*.95) : 0;
      return vertex(x*r,y,z*r,ca*x,sa,ca*z,light*(1-shadow));
    });
    if (previous) strip(previous,row);
    else first=row;
    previous=row;
  }
  strip(previous,first);

  // The collar has two full-height clamping slots and two shallow notches
  // at right angles to them. Keep slot faces parallel across the whole wall.
  const collar=[
    [5.31,3.91,-90,.47],[7.15,3.91,-90,.5],[7.15,4.32,0,.58],
    [7.15,4.8,0,.72],[7.15,6.0,0,.85],[7.15,7.7,0,.98],
    [7.15,13.07,0,1],[7.12,13.23,25,1],[6.99,13.37,63,1],
    [6.85,13.4,90,1],[5.58,13.4,90,1],[5.45,13.37,116,1],
    [5.34,13.25,154,.98],[5.31,13.12,180,.9],[5.31,12.3,180,.71],
    [5.31,9.3,180,.5],[5.31,6.5,180,.37],[5.31,4.36,180,.44]
  ];
  const samples=[0,.052,.061,.069,.076,.083,.09,.098,.107];
  for (let i=1;i<=48;i++) samples.push(.107+(PI/2-.107)*i/48);
  const angles=samples.slice(1).reverse().map(v=>-v).concat(samples);
  for (const side of [-1,1]) {
    previous=null;
    for (const [r,h,angle,ao] of collar) {
      const a=angle*PI/180;
      const row=angles.map(t=>{
        const q=t*(1-2*asin(.55/r)/PI);
        const x=side*cos(q), z=side*sin(q);
        const k=h>=12.3?Math.max(0,Math.min(1,(.098-abs(t))/.037)):0;
        const y=h-.68*k*k*(3-2*k);
        const slope=Math.sign(t)*.68*6*k*(1-k)/(.037*r);
        const tangent=-slope*sin(a);
        const shade=ao*(1-.28*k);
        return vertex(x*r,y,z*r,x*cos(a)-z*tangent,sin(a),z*cos(a)+x*tangent,shade);
      });
      if (previous) strip(previous,row,false);
      else first=row;
      previous=row;
    }
    strip(previous,first,false);
    for (const sign of [-1,1]) {
      const shape=[], list=[];
      for (const [r,h,,ao] of collar) {
        const z=Math.sqrt(r*r-.55*.55);
        shape.push(new T.Vector2(z,h));
        list.push(vertex(.55*side,h,z*side*sign,-side,0,0,ao*.94));
      }
      cap(T.ShapeUtils.triangulateShape(shape,[]),list,sign>0);
    }
  }

  // Bake a single set of fillets, cap triangles and ambient occlusion
  // samples, then copy them into the same indexed batch at each angle.
  const blade=vaneProfile(), bevel=.145;
  const insetShape=blade.map(p=>new T.Vector2(p.r-bevel*p.nr,p.y-bevel*p.ny));
  const triangles=T.ShapeUtils.triangulateShape(insetShape,[]);
  const sections=[];
  for (const side of [1,-1]) {
    for (let j=0;j<=4;j++) {
      const a=(side===1?4-j:-j)*PI/8;
      const inset=bevel*(1-cos(a)), depth=side*(.57-bevel)+bevel*sin(a);
      sections.push(blade.map(({r,y,nr,ny})=>{
        const d=r-inset*nr, h=y-inset*ny;
        const root=.24*exp(-max(0,d-7.15)*1.5);
        const base=.085*exp(-max(0,h-4)*.83-max(0,d-28.28)*1.6);
        return [d,h,depth,nr*cos(a),ny*cos(a),sin(a),(1-root)*(1-base)];
      }));
    }
  }
  for (let i=0;i<12;i++) {
    const t=(i+.5)*pitch, x=cos(t), z=sin(t);
    previous=null;
    for (let k=0;k<sections.length;k++) {
      const row=sections[k].map(([d,h,w,nr,ny,nw,ao])=>
        vertex(x*d-z*w,h,z*d+x*w,nr*x-z*nw,ny,nr*z+x*nw,ao));
      if (previous) strip(previous,row);
      if (k===0 || k===sections.length-1) cap(triangles,row,k===0);
      previous=row;
    }
  }

  const geometry=new T.BufferGeometry();
  for (const [key,array,width] of [['position',pos,3],['normal',normals,3],['color',colors,3],['uv',uv,2]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(array,width));
  geometry.setIndex(indices);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  mat.vertexColors=true;
  const mesh=new T.Mesh(geometry,mat);
  mesh.name='Крыльчатка привода Albany';
  mesh.castShadow=mesh.receiveShadow=true;
  const group=new T.Group();
  group.name='Albany • Ø140 × 28,5';
  group.add(mesh);
  return group;
}
