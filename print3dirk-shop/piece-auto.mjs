// Small cast SUV key fob. All dimensions in millimetres. +X is the nose.
// Bake the parametric parts once, batching by finish, including the chain.
export function createPiece(T,mat) {
  const car = new T.Group();
  car.name = 'Внедорожник · брелок';
  const PI = Math.PI, tau = PI * 2;
  const {sin, cos, sqrt, abs, max, min} = Math;
  const mix = (a,b,t)=>a+(b-a)*t;
  const smooth = t => (t=min(1,max(0,t)), t*t*(3-2*t));
  const V = (x,y,z)=>new T.Vector3(x,y,z);
  const finishes=[];
  function finish(label, value, roughness, metalness, tint) {
    const m=mat.clone();
    m.name=label;
    m.color.multiplyScalar(value);
    if(tint) m.color.lerp(new T.Color(tint),.82);
    m.metalness=metalness; m.roughness=roughness;
    m.side=T.DoubleSide;
    finishes.push({m,p:[],n:[],i:[]});
    return finishes.length-1;
  }
  const gold=finish('Латунь',1,.32,.72);
  const edge=finish('Полировка',1.22,.21,.78);
  const glass=finish('Тонированное стекло',.36,.20,.63);
  const joint=finish('Рельеф',.107,.50,.53);
  const rubber=finish('Тёмная бронза',.235,.54,.48);
  const lens=finish('Фары',1.2,.22,.59,0xffdfa0);
  const steel=finish('Сталь',.88,.20,.84,0xbec5ce);
  const copper=finish('Фонари',.79,.25,.63,0xbd511c);
  function bake(g,f) {
    if(!g.attributes.normal) g.computeVertexNormals();
    const part=finishes[f], start=part.p.length/3, p=g.attributes.position.array, n=g.attributes.normal.array;
    for(let i=0;i<p.length;i++){part.p.push(p[i]);part.n.push(n[i]);}
    if(g.index) for(const j of g.index.array) part.i.push(j+start);
    else for(let j=0;j<p.length/3;j++) part.i.push(j+start);
    g.dispose();
  }
  function surface(f,nu,nv,fn) {
    const a=[], ii=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      a.push(...fn(i/nu,j/nv,i,j));
      if(i&&j){const q=j*(nu+1)+i;ii.push(q-nu-2,q-nu-1,q, q-nu-2,q,q-1);}
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(a,3));
    g.setIndex(ii); bake(g,f);
  }
  function place(g,f,xyz,rot) {
    if(rot) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
    g.translate(...xyz);bake(g,f);
  }
  function ball(f,p,s,r) {place(new T.SphereGeometry(1,14,9).scale(...s),f,p,r);}
  function block(f,p,s,r){place(new T.BoxGeometry(...s),f,p,r);}
  function disc(f,p,r,d,seg=36){place(new T.CylinderGeometry(r,r,d,seg).rotateX(PI/2),f,p);}
  function hoop(f,p,r,t,rot,seg=40,n=7){place(new T.TorusGeometry(r,t,n,seg),f,p,rot);}
  function strip(f,pts,rad,steps=pts.length*2,closed=false,sides=5) {
    const path=new T.CatmullRomCurve3(pts.map(p=>V(...p)),closed,'centripetal');
    bake(new T.TubeGeometry(path,steps,rad,sides,closed),f);
  }
  function line(f,pts,r,sides=6){strip(f,pts,r,pts.length===2?1:pts.length*2,false,sides);}
  function samples(n,fn){return Array.from({length:n+1},(_,i)=>fn(i/n));}
  function pad(f,p,size,r,rot) {
    let [x,y,z]=size;
    r=min(x/2-.002,y/2-.002,r);
    const w=x/2,h=y/2,b=min(z*.23,r*.33);
    const sh=new T.Shape();
    sh.moveTo(-w+r,-h);sh.lineTo(w-r,-h);sh.quadraticCurveTo(w,-h,w,-h+r);
    sh.lineTo(w,h-r);sh.quadraticCurveTo(w,h,w-r,h);sh.lineTo(-w+r,h);
    sh.quadraticCurveTo(-w,h,-w,h-r);sh.lineTo(-w,-h+r);sh.quadraticCurveTo(-w,-h,-w+r,-h);
    const g=new T.ExtrudeGeometry(sh,{depth:z-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:2});
    place(g.translate(0,0,-z/2+b),f,p,rot);
  }
  // Project a rounded inset and its raised, fine moulding onto a curved panel.
  function inset(f,fn,r=.09,trim=edge,thick=.084,nu=12,nv=6) {
    const border=v=>{const t=max(0,r-min(v,1-v));return r-sqrt(max(0,r*r-t*t));};
    const uv=(u,v)=>fn(mix(border(v)*.52,1-border(v)*.52,u),v);
    surface(f,nu,nv,uv);
    if(trim===null)return;
    const ring=[];
    for(let i=0;i<nu;i++)ring.push(uv(i/nu,0));
    for(let i=0;i<nv;i++)ring.push(uv(1,i/nv));
    for(let i=0;i<nu;i++)ring.push(uv(1-i/nu,1));
    for(let i=0;i<nv;i++)ring.push(uv(0,1-i/nv));
    strip(trim,ring,thick,ring.length+8,true);
  }

  const wheelX=17.68, wheelY=4.94, arch=5.94, halfSpan=11.57;
  const deck=x=>13.3-1.11*smooth((x-11.2)/16)-1.4*smooth((x-25.8)/3.2)-.5*smooth((-x-26.9)/2.1);
  const crown=t=>.48*(1-t*t)+.29*(1-t**12);
  const width=x=>halfSpan-1.53*smooth((x-24.6)/4.3)-.97*smooth((-x-25.6)/3.4);
  const dxWheel=x=>abs(abs(x)-wheelX);
  function bottom(x){
    const dx=dxWheel(x);
    return dx<=arch?wheelY+sqrt(max(0,arch*arch-dx*dx)):mix(4.96,3.8,smooth((dx-arch)/.95))+.43*smooth((abs(x)-23)/6);
  }
  function cut(d){return sqrt(max(0,1-d*d));}
  function flank(x,y){
    const a=(deck(x)-y), rd=Math.hypot(dxWheel(x),y-wheelY);
    return width(x)+.40*sin(min(1,max(0,a/8))*PI)
      +.22*Math.exp(-((a-1.52)**2)/.36)-.3*smooth((5.4-y)/1.9)
      +.65*(1-smooth((rd-arch)/1.45));
  }
  const xs=[];
  for(let i=0;i<=84;i++)xs.push(mix(-29,29,i/84));
  for(let s of [-1,1])for(let i=0;i<=32;i++)xs.push(s*wheelX-arch*cos(PI*i/32));
  xs.sort((a,b)=>a-b);
  for(const s of [-1,1]) {
    surface(gold,xs.length-1,13,(u,v,i)=>{
      const x=xs[i],y=mix(bottom(x),deck(x),v);
      return [x,y,s*flank(x,y)];
    });
    surface(joint,xs.length-1,2,(u,v,i)=>{
      const x=xs[i],y=bottom(x);
      return [x,y-.025,s*mix(7,flank(x,y),v)];
    });
    surface(rubber,xs.length-1,2,(u,v,i)=>[xs[i],mix(4,bottom(xs[i]),v),s*7.04]);
  }
  surface(gold,70,26,(u,v)=>{
    const x=mix(-29,29,u),t=v*2-1;
    return [x,deck(x)+crown(t),t*width(x)];
  });
  for(const s of [-1,1]) {
    surface(gold,30,12,(u,v)=>{
      const x=s*29,t=u*2-1,y=mix(bottom(x),deck(x),v);
      return [x+s*.37*(1-t*t)*sin(PI*v),y+v*crown(t),t*flank(x,y)];
    });
  }
  // Underside and running gear. The wheel arches remain open beyond the chassis.
  pad(rubber,[0,4.45,0],[54.5,14.18,1.9],2,[PI/2,0,0]);
  for(let s of [-1,1]){
    pad(joint,[0,3.46,s*5.2],[48,1.05,.68],.32);
    disc(joint,[wheelX*s,4.85,0],.68,20);
    ball(rubber,[wheelX*s,4.27,0],[1.55,1.45,2.1]);
    for(let j=0;j<3;j++)pad(rubber,[s*(7+j*3.2),3.4,0],[1.5,10,.4],.35,[PI/2,0,0]);
  }
  pad(joint,[0,3.05,0],[32.6,1.13,1.16],.35);
  for(const s of [-1,1]) {
    const x0=s*wheelX;
    for(const zsign of [-1,1]){
      const rimPoint=(t,r,d)=>{
        const a=mix(-.11,PI+.11,t),x=x0+r*cos(a),y=wheelY+r*sin(a);
        return [x,y,zsign*(flank(x,y)+d)];
      };
      surface(gold,32,5,(u,v)=>rimPoint(u,arch+.90*v,.05+.25*sin(PI*v)));
      strip(edge,samples(30,t=>rimPoint(t,arch+.04,.08)),.125,32);
      strip(joint,samples(30,t=>rimPoint(t,arch+.96,-.007)),.065,33);
    }
  }
  // Glazed cabin. Each edge shares the same curved parametric coordinates.
  const rear=h=>-26.9+2.42*h+1.05*h**4;
  const fore=h=>11.2-6.49*h-.74*h**4;
  const cw=h=>halfSpan-1.42*h-.46*h**6;
  const cy=(h,t)=>13.3+7.86*h+crown(t)*(1-.16*h);
  const cx=(s,h,t)=>(s>0?fore(h):rear(h))+s*(s>0?.67:.44)*(1-t*t);
  const cabin=(x,h,s,off=0)=>[x,cy(h,1),s*(cw(h)+off)];
  const endCap=(s,h,t,off=0)=>[cx(s,h,t)+s*off,cy(h,t),t*cw(h)];
  const roof=(x,t,off=0)=>[x,cy(1,t)+.27*sin((x-rear(1))/(fore(1)-rear(1))*PI)+off,t*cw(1)];
  surface(gold,22,18,(u,v)=>{
    const t=2*v-1;
    return roof(mix(cx(-1,1,t),cx(1,1,t),u),t);
  });
  for(const s of [-1,1]){
    surface(gold,10,12,(u,v)=>cabin(mix(rear(v),fore(v),u),v,s));
    surface(gold,24,12,(u,v)=>endCap(s,v,2*u-1));
    const pane=(u,v,d)=>endCap(s,mix(.068,.92,v),mix(-.911,.911,u),d);
    inset(glass,(u,v)=>pane(u,v,.072),.115,joint,.115,22,10);
    for(const [a,b,c,d] of [[-25.30,-16.2,-22.85,-15.52],[-15.46,-4.75,-14.77,-5.05],[-3.77,9.43,-4.08,4.18]]) {
      const door=(u,v,off)=>{const h=mix(.098,.86,v);return cabin(mix(mix(a,c,v),mix(b,d,v),u),h,s,off);};
      inset(glass,(u,v)=>door(u,v,.068),.17,joint,.111,10,8);
      strip(edge,samples(5,t=>door(t,.015,.15)),.063,8);
    }
    line(edge,samples(12,t=>cabin(mix(-26.1,10.9,t),.009,s,.07)),.13);
    const rail=t=>roof(mix(-22.8,3.6,t),s*.8,.58+.21*sin(PI*t));
    strip(edge,samples(12,rail),.225,20,false,8);
    for (const t of [.035,.49,.965]){
      const [x,y,z]=rail(t);
      pad(gold,[x,y-.35,z],[1.65,.85,.58],.29);
    }
    // Side protection strip, sill steps, door shut lines and recessed pulls.
    pad(gold,[0,3.69,s*11.68],[22.7,2.65,.66],.57,[PI/2,0,0]);
    for(const off of [11.77,12.25,12.73])line(edge,[[-10.74,4.08,s*off],[10.74,4.08,s*off]],.082);
    const skin=(x,y,d=.052)=>[x,y,s*(flank(x,y)+d)];
    strip(edge,samples(17,t=>skin(mix(-10.7,10.7,t),6.17+.28*t)),.153,26);
    strip(joint,samples(17,t=>skin(mix(-10.6,10.6,t),6.43+.28*t,.02)),.060,23);
    for(const points of [[[10.59,13.3],[10.19,11.67],[9.90,7.15],[9.35,4.85],[-3.4,4.77],[-9.25,4.81],[-10.9,6.41],[-11.8,9.24],[-14.99,12.1],[-15.51,13.3]],[[-4.3,13.32],[-4.21,10.1],[-4.17,7.05],[-4.02,4.77]],[[-25.05,13.3],[-25.98,10],[-26.31,7.21]]]){
      const path=points.map(([x,y])=>skin(x,y,.031));
      strip(joint,path,.068,points.length*5);
    }
    for(const x of [-12.37,-1.69]){
      const z=flank(x,12.10);
      ball(joint,[x,12.10,s*(z+.05)],[1.54,.35,.15]);
      pad(edge,[x-.02,12.19,s*(z+.266)],[2.43,.30,.34],.12);
    }
    line(gold,[[8.58,13.88,s*11.47],[8.95,14.16,s*12.95]],.32);
    ball(edge,[8.76,14.56,s*13.53],[.97,.78,1.30],[0,s*.14,0]);
    ball(glass,[8.06,14.53,s*13.67],[.29,.54,1.03],[0,s*.24,0]);
    // Headlamp return and rear lamp return on the quarter panels.
    inset(lens,(u,v)=>skin(mix(24.68+.98*v,28.96,u),mix(8.42,10.62+.51*(1-u),v),.07),.13,edge,.10);
    inset(copper,(u,v)=>skin(mix(-28.98,-26.43-.57*v,u),mix(8.5,12.60,v),.06),.12,gold,.095);
    const hoodRidge=t=>{
      const x=mix(11.9,27.42,t), q=.74-.147*t;
      return [x,deck(x)+crown(q)+.038,s*q*width(x)];
    };
    strip(edge,samples(13,hoodRidge),.119,22);
    const wiper=t=>endCap(1,.105+.076*t,mix(s*.84,s*.19,t),.182);
    strip(joint,samples(7,wiper),.087,11);
    line(joint,[wiper(.8),endCap(1,.043,s*.60,.16)],.069);
  }
  inset(glass,(u,v)=>roof(mix(-6.14,2.39,u),mix(-.59,.59,v),.09),.12,edge,.094);
  for(let i=0;i<4;i++)strip(edge,samples(12,t=>roof(-19+i*3.38,(t*2-1)*.65,.025)),.092,16);

  // Nose, bumper, brushed grille ribs and recessed fog lamps.
  for(const s of [-1,1]) {
    pad(gold,[s*28.44,6.15,0],[21.98,4.11,2.16],1.22,[0,PI/2,0]);
    pad(edge,[s*28.56,4.72,0],[22.17,.82,2.32],.39,[0,PI/2,0]);
    pad(rubber,[s*29.57,6.37,0],[19.1,1.67,.51],.58,[0,PI/2,0]);
    pad(gold,[s*29.89,6.37,0],[8.10,1.93,.36],.30,[0,PI/2,0]);
    pad(glass,[s*30.09,6.39,0],[7.34,1.33,.16],.19,[0,PI/2,0]);
    for(const side of [-1,1]){
      pad(edge,[s*29.87,6.30,side*7.74],[2.65,.91,.26],.4,[0,PI/2,0]);
      ball(s>0?lens:copper,[s*30.01,6.31,side*7.74],[.15,.307,.919]);
    }
  }
  inset(joint,(u,v)=>[29.55+.10*(1-(u*2-1)**2),mix(8.03,11.40,v),mix(-1,1,u)*mix(5.32,6.15,v)],.17,edge,.232,16,8);
  for(let i=-4;i<=4;i++)line(edge,[[29.88,8.19,i*1.12],[29.92,9.42,i*1.21],[29.79,11.20,i*1.31]],.234,8);
  for(let s of [-1,1]){
    inset(lens,(u,v)=>[29.42-.27*u,8.44+v*(2.53-.31*u),s*(mix(5.76+.74*v,10.08,u))],.175,gold,.136,11,7);
    for(const z of [7.28,8.95]){
      ball(edge,[29.49,9.61,z*s],[.141,.674,.731]);
      ball(lens,[29.55,9.6,z*s],[.125,.495,.541]);
    }
    inset(copper,(u,v)=>[-29.36+.2*u,mix(8.4,12.32,v),s*mix(8.29,10.55,u)],.17,gold,.114);
    line(lens,[[-29.43,10.16,8.5*s],[-29.24,10.20,10.42*s]],.18);
  }
  pad(edge,[-29.52,11.54,0],[14.2,.59,.63],.21,[0,PI/2,0]);
  pad(glass,[-29.38,9.58,0],[7.58,2.41,.4],.24,[0,PI/2,0]);
  strip(joint,samples(9,t=>endCap(-1,.117+.157*t,mix(0,.72,t),.17)),.091,13);

  // Turned tyre profiles, shoulder tread blocks, diamond-cut six-spoke rims.
  for(const s of [-1,1]) for(const dir of [-1,1]){
    const x=wheelX*dir, y=wheelY;
    const profile=[[2.45,8.48],[3.52,8.48],[4.30,8.55],[4.71,8.87],[4.85,9.24],[4.88,10.48],[4.84,11.86],[4.73,12.12],[4.29,12.45],[3.59,12.57],[3.04,12.46],[2.78,12.28],[2.63,11.87],[2.45,8.48]];
    surface(rubber,48,profile.length-1,(u,v,i,j)=>{
      const [radius,z]=profile[j];return [x+radius*cos(u*tau),y+radius*sin(u*tau),s*z];
    });
    for(const z of [9.80,10.92,11.50])hoop(joint,[x,y,s*z],4.852,.044,null,44,4);
    for(let i=0;i<32;i++){
      const a=i/32*tau;
      for(const q of [-1,1]){
        const b=a+q*.029;
        block(rubber,[x+4.868*cos(b),y+4.868*sin(b),s*(10.54+q*.94)],[.124,.52,1.66],[0,0,b]);
      }
    }
    hoop(joint,[x,y,s*12.515],3.64,.049,null,42,5);
    hoop(edge,[x,y,s*12.40],2.96,.167,null,42,7);
    hoop(gold,[x,y,s*12.26],2.695,.116,null,42,5);
    disc(joint,[x,y,s*10.08],2.93,3.98);
    disc(glass,[x,y,s*12.099],2.33,.102,28);
    disc(edge,[x,y,s*12.44],1.007,.52,18);
    disc(rubber,[x,y,s*12.70],.67,.161,16);
    disc(edge,[x,y,s*12.82],.422,.14,16);
    for(let i=0;i<6;i++) {
      const a=i*tau/6;
      for(const q of [-1,1]){
        const b=a+q*.100;
        block(edge,[x+1.846*cos(b),y+1.846*sin(b),s*12.409],[2.14,.284,.38],[0,0,a+q*.24]);
      }
      disc(gold,[x+.768*cos(a),y+.768*sin(a),s*12.79],.112,.21,6);
    }
  }

  // The key ring lies behind the car, with alternately oriented oval links.
  function link(f,x,y,z,rx,rz,r,angle,tilt,segments) {
    const pts=[];
    for(let i=0;i<segments;i++){
      const a=i*tau/segments;
      const dx=rx*cos(a),dz=rz*sin(a);
      pts.push([x+dx*cos(angle)*cos(tilt)-dz*sin(angle),
                y+dx*sin(tilt),z+dx*sin(angle)*cos(tilt)+dz*cos(angle)]);
    }
    strip(f,pts,r,segments,true,8);
  }
  pad(gold,[-22.28,21.61,-8.17],[1.68,1.48,1.50],.54);
  link(gold,-22,21.68,-9.18,1.36,1.58,.48,.42,1.32,22);
  for(let i=0;i<8;i++) {
    const d=2.62+3.21*i;
    link(steel,-22+.41*d,21.68-.164*d,-9.18-.912*d,1.45,2.14,.399,.422,i%2?1.33:.06,24);
  }
  const split=[];
  for(let i=0;i<=120;i++){
    const a=PI*.13+i*tau/67;
    const u=8.64*cos(a),v=8.64*sin(a),h=.98*(i/67-1);
    split.push([-7.72+.736*u+.405*v+.54*h,15.98-.56*u-.162*v+.813*h,-40.93+.422*u-.90*v+.107*h]);
  }
  strip(steel,split,.514,120,false,9);
  for(const {m,p,n,i} of finishes) {
    if(!i.length){m.dispose();continue;}
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setIndex(i);
    // Include both raised licence plates in the 60 mm overall length.
    const scale=30/30.17;
    g.scale(scale,scale,scale);
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,m);mesh.name=m.name;
    mesh.castShadow=mesh.receiveShadow=true;
    car.add(mesh);
  }
  return car;
}
