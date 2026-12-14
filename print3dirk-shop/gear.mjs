// A parametric herringbone study. Millimetre dimensions are illustrative.
const TAU=Math.PI*2, {cos,sin,max,min,sqrt,hypot}=Math;

const unit=(x,y,z)=>{const s=1/(hypot(x,y,z)||1);return [x*s,y*s,z*s]};
const rotX=t=>[1,0,0,0,cos(t),sin(t),0,-sin(t),cos(t)];
const rotY=t=>[cos(t),0,-sin(t),0,1,0,sin(t),0,cos(t)];
const rotZ=t=>[cos(t),sin(t),0,-sin(t),cos(t),0,0,0,1];
const mul=(a,b)=>a.map((_,i)=>{const c=i-i%3,r=i%3;return a[r]*b[c]+a[3+r]*b[c+1]+a[6+r]*b[c+2]});
const light=unit(-.52,.83,.76);
const right=unit(light[2],0,-light[0]);
const up=unit(-right[0]*light[1],right[0]*light[2]-right[2]*light[0],right[2]*light[1]);
const basis=[right[0],up[0],light[0],right[1],up[1],light[1],right[2],up[2],light[2]];

function machine(){
  const verts=[],tri=[],lines=[],quickTri=[],quickLines=[];
  // Surface patches use separate analytic normals to keep bevels continuous.
  function ring(n,make){
    const row=[];
    for(let i=0;i<n;i++){
      const v=make(i*TAU/n,i);
      row.push(verts.length/7);verts.push(...v);
    }
    return row;
  }
  // Keep the same vertices and bevel normals for a second, cheaper set of
  // indices. Slow GPUs can skip intermediate rings while the part is moving.
  function strip(a,b,density=0,edge=false,shortcut=a){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      tri.push(a[i],a[j],b[i],b[i],a[j],b[j]);
      if(edge)lines.push(a[i],a[j]);
      if(density && !(i%density))lines.push(a[i],b[i]);
    }
    if(!shortcut)return;
    const stride=a.length===260 ? 4 : a.length===114 ? 3 : 2;
    for(let i=0;i<a.length;){
      // The last eight keyway vertices describe sharp corners.
      const step=a.length===168&&i>=160 ? 1 : stride,j=(i+step)%a.length;
      quickTri.push(shortcut[i],shortcut[j],b[i],b[i],shortcut[j],b[j]);
      if(edge)quickLines.push(shortcut[i],shortcut[j]);
      if(density&&!(i%density))quickLines.push(shortcut[i],b[i]);
      i+=step;
    }
  }
  // A row consists of radius, height, radial normal, axial normal, cavity factor.
  function lathe(profile,s,n=260){
    let prev,shortcut;
    for(const [r,z,nr,nz,ao,wire] of profile){
      const rr=ring(n,t=>[r*cos(t),r*sin(t),s*z,...unit(nr*cos(t),nr*sin(t),s*nz),ao]);
      const keep=!prev||wire||z<=.224||z===.311||z===.308||z===.314||z===.240||z===.332;
      if(prev)strip(prev,rr,10,wire,keep?shortcut:null);
      if(keep)shortcut=rr;
      prev=rr;
    }
  }
  const count=26,pitch=TAU/count;
  // Rounded roots, flanks and tooth lands. The chevrons meet at the centre.
  const half=[[0,1,1],[.098,1,1],[.129,.999,1],[.151,.994,1],
    [.174,.982,1],[.211,.957,.985],[.241,.930,.96],[.270,.900,.88],
    [.305,.875,.79],[.336,.864,.68],[.381,.858,.61],[.435,.856,.59],[.5,.856,.59]];
  const profile=[...half.slice(1).reverse().map(([u,r,ao])=>[-u,r,ao]),...half.slice(0,-1)];
  const steps=profile.length,N=steps*count;
  function tooth(i){
    const p=i%steps,[u,r,ao]=profile[p];
    const [u0,r0]=profile[(p+steps-1)%steps],[u1,r1]=profile[(p+1)%steps];
    const d0=(r-r0)/(pitch*((u-u0+1)%1)),d1=(r1-r)/(pitch*((u1-u+1)%1));
    const dr=r*Math.tan((Math.atan(d0/r)+Math.atan(d1/r))*.5);
    return [(Math.floor(i/steps)+u)*pitch,r,dr,ao];
  }
  for(const s of [-1,1]){
    let prev,shortcut;
    function teeth(z,inset,bend,rim=false){
      const rr=ring(N,(_,i)=>{
        const [u,r,d,ao]=tooth(i),t=(u+.77*z),c=cos(t),sn=sin(t);
        const radius=rim ? .825 : r-inset;
        const radial=unit(r*c+d*sn,r*sn-d*c,d*r*.77*s);
        const b=sin(bend),a=cos(bend);
        const norm=unit(a*radial[0],a*radial[1],a*radial[2]+s*b);
        return [radius*c,radius*sn,s*z,...norm,rim?1:ao+(1-ao)*(b*.90+.08)];
      });
      const keep=!prev||rim||z===.240||z<=.23&&Math.round(z/.23*12)%4===0;
      if(prev)strip(prev,rr,rim?steps:steps/4,z===0||z===.240||z===.115||rim,keep?shortcut:null);
      if(keep)shortcut=rr;
      prev=rr;
    }
    for(let i=0;i<=12;i++)teeth(i/12*.23,0,0);
    teeth(.234,.001,.34);teeth(.238,.004,.8);teeth(.240,.009,Math.PI*.5);
    teeth(.240,.01,Math.PI*.5,true);
    lathe([
      [.839,.240,0,1,1],[.795,.240,0,1,1,1],[.790,.239,-.4,1,.97],
      [.787,.236,-1,1,.89],[.785,.235,0,1,.84],[.781,.236,1,1,.90],
      [.777,.239,.45,1,.97],[.772,.240,0,1,1],[.755,.240,0,1,1,1],
      [.748,.238,-.35,1,1],[.739,.231,-1,1,.98],[.735,.223,-1,.3,.96,1],
      [.734,.218,-1,0,.92],[.734,.153,-1,0,.75],[.732,.143,-1,.2,.70],
      [.724,.13,-1,1,.65],[.710,.116,-1,1,.62],[.697,.110,-.24,1,.67],
      [.687,.1082,0,1,.78,1],[.686,.103,0,1,.8]
    ],s);
    lathe([
      [.203,.332,0,1,1],[.220,.332,0,1,1,1],[.224,.331,1,1,.93],
      [.227,.329,.2,1,.88],[.231,.329,-.3,1,.88],[.234,.331,-1,1,.94],
      [.238,.332,0,1,1],[.271,.332,0,1,1,1],[.281,.330,.4,1,1],
      [.298,.314,1,1,1,1],[.301,.308,1,.2,.99],[.301,.184,1,0,.82],
      [.302,.172,1,.2,.74],[.307,.158,1,.52,.67],[.338,.121,1,1,.63,1],
      [.348,.112,.44,1,.69],[.36,.1086,.15,1,.78],[.37,.108,0,1,.86,1],
      [.37,.103,0,1,.80]
    ],s);

    // Keyed through-bore. Independent face corners avoid smoothing over the slot.
    let shaft;
    const arc=160;
    for(const [z,d,nz,ao,edge] of [[0,0,0,.34],[.195,0,0,.50],[.295,0,0,.67],[.316,0,0,.78,1],
      [.321,.002,.25,.9],[.331,.012,.78,.99,1],[.332,.016,1,1],[.332,.02,1,1,1]]){
      const radius=.145+d,w=.044+d,yTop=.187+d,root=sqrt(radius*radius-w*w);
      const start=Math.PI*.5+Math.asin(w/radius),end=TAU+Math.PI*.5-Math.asin(w/radius);
      const row=ring(arc+8,(t,i)=>{
        let x,y,nx,ny;const phi=start+(end-start)*i/arc;
        if(i<=arc){x=radius*cos(phi);y=radius*sin(phi);nx=-cos(phi);ny=-sin(phi)}
        else{
          [x,y,nx,ny]=[[w,root,-1,0],[w,yTop,-1,0],[w,yTop,0,-1],[0,yTop,0,-1],[-w,yTop,0,-1],[-w,yTop,1,0],[-w,root,1,0]][i-arc-1];
        }
        const q=sqrt(max(0,1-nz*nz));return [x,y,s*z,nx*q,ny*q,s*nz,ao];
      });
      if(shaft)strip(shaft,row,8,edge);
      shaft=row;
    }
    const boreRim=ring(arc+8,(_,i)=>{
      const j=shaft[i]*7,t=Math.atan2(verts[j+1],verts[j]);
      return [.216*cos(t),.216*sin(t),s*.332,0,0,s,1];
    });
    strip(shaft,boreRim,8,true);
  }
  // Seven independently swept windows in the web, with rounded lips on both faces.
  const holes=7,C=.528,R=.132;
  const outer=.718,inside=.338,angle=Math.PI/holes;
  const bounds=[];
  function add(t,r){const x=r*cos(t),y=r*sin(t); bounds.push([x,y,Math.atan2(y,x-C)])}
  for(let i=0;i<38;i++)add(angle*(i/19-1),outer);
  for(let i=0;i<24;i++)add(angle,outer-(outer-inside)*i/24);
  for(let i=0;i<28;i++)add(angle*(1-i/14),inside);
  for(let i=0;i<24;i++)add(-angle,inside+(outer-inside)*i/24);
  for(let k=0;k<holes;k++){
    const a=TAU*k/holes,ca=cos(a),sa=sin(a);
    const rot=(x,y)=>[x*ca-y*sa,x*sa+y*ca];
    for(const s of [-1,1]){
      let prev,shortcut;
      for(const [z,r,angle,ao,edge] of [[0,R,0,.43],[.06,R,0,.59],[.087,R,0,.74],[.095,R,.1,.79,1],
        [.099,R+.001,.39,.87],[.106,R+.008,1.10,.97,1],[.108,R+.014,Math.PI*.5,1],
        [.108,R+.018,Math.PI*.5,1,1]]){
        const row=ring(bounds.length,(_,i)=>{
          const phi=bounds[i][2],dx=cos(phi),dy=sin(phi);
          const [x,y]=rot(C+r*dx,r*dy),[nx,ny]=rot(-dx,-dy);
          const d=min(hypot(x,y)-.337,.727-hypot(x,y));
          return [x,y,z*s,nx*cos(angle),ny*cos(angle),s*sin(angle),ao*min(1,.70+max(0,d)*4.1)];
        });
        const keep=!prev||z===.095||z===.106||z===.108;
        if(prev)strip(prev,row,6,edge,keep?shortcut:null);
        if(keep)shortcut=row;
        prev=row;
      }
      for(const f of [.15,.45,.75,1]){
        const row=ring(bounds.length,(_,i)=>{
          const [bx,by,phi]=bounds[i],r=R+.018;
          const [x,y]=rot((1-f)*(C+r*cos(phi))+f*bx,(1-f)*r*sin(phi)+f*by);
          const d=min(hypot(x,y)-.337,.727-hypot(x,y));
          return [x,y,s*.108,0,0,s,min(1,.70+max(0,d)*4.1)];
        });strip(prev,row,0,false,f===1?shortcut:null);prev=row;
      }
    }
  }
  const Index=verts.length/7<65536?Uint16Array:Uint32Array;
  return {v:new Float32Array(verts),t:new Index(tri),l:new Index(lines),quickT:new Index(quickTri),quickL:new Index(quickLines)};
}

const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in float occlusion;
uniform mat3 turn, sun;
uniform vec2 size;
uniform highp int mode;
out vec3 localPos, worldPos, worldN, mapCoord;
out float ao;
void main(){
 localPos=point;
 worldN=turn*normal;
 worldPos=turn*point;
 ao=occlusion;
 vec3 proj=sun*worldPos;
 mapCoord=vec3(proj.xy,-proj.z)*.46+.5;
 if(mode==0)gl_Position=vec4((mapCoord*2.-1.),1.);
 else{
   float w=1.-worldPos.z*.195;
   gl_Position=vec4(worldPos.xy*size,-worldPos.z*.40,w);
   if(mode==3)gl_Position.z-=.00135;
 }
}`;

const fragment=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 localPos, worldPos, worldN, mapCoord;
in float ao;
uniform vec3 pigment;
uniform vec4 buildPlane;
uniform mat3 turn, sun;
uniform highp int mode;
uniform sampler2DShadow depthMap;
out vec4 outColor;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float visibility(float nl){
 if(nl<=.0)return 0.;
 float bias=clamp(0.00052+.0017*(1.-nl)/max(.15,nl),.0005,.005);
 vec3 coord=mapCoord-vec3(0.,0.,bias);
 vec2 dx=dFdx(mapCoord.xy),dy=dFdy(mapCoord.xy);
 float zx=dFdx(mapCoord.z),zy=dFdy(mapCoord.z);
 float det=dx.x*dy.y-dx.y*dy.x;
 vec2 grad=clamp(vec2(zx*dy.y-zy*dx.y,zy*dx.x-zx*dy.x)/(det+(det<0.?-1.:1.)*.00000001),vec2(-3.),vec2(3.));
 float result=0.;
 vec2 offset=vec2(.0078,0.);
 for(int i=0;i<12;i++){
   vec2 d=offset*sqrt((float(i)+.5)/12.);
   result+=texture(depthMap,coord+vec3(d,dot(grad,d)));
   offset=mat2(-.73737,.67549,-.67549,-.73737)*offset;
 }
 return result/12.;
}
float glint(vec3 r,vec3 source,float power){
 return pow(max(0.,dot(r,normalize(source))),power);
}
void main(){
 if(mode==2){outColor=vec4(vec3(.052,.067,.081)+.048*ao+pigment*.037,1.);return;}
 vec3 N=normalize(worldN),L=vec3(sun[0].z,sun[1].z,sun[2].z);
 vec3 eye=vec3(0.,0.,1./.195);
 vec3 V=normalize(eye-worldPos);
 bool printing=buildPlane.w>-2.;
 float cut=dot(buildPlane.xyz,localPos)-buildPlane.w;
 float halo=0.,hot=0.;
 const vec3 ember=vec3(1.,.43,.04),fire=vec3(1.,.984,.73);
 if(printing){
   if(mode==3||mode==5){
     if(cut<=0.)discard;
     float rim=1.-clamp(dot(N,V),0.,1.);
     if(mode==5&&dot(N,V)<0.)discard;
     float alpha=mode==3 ? .23 : .048+.2*rim*rim+.019*cos(cut*205.);
     float glow=exp(-22.*cut);
     vec3 tone=mix(vec3(.66,.83,.97),ember,min(1.,glow*2.7));
     tone=mix(tone,fire,1.-smoothstep(.0,.014,cut));
     alpha=mix(alpha,.98,glow);
     outColor=vec4(tone*alpha,alpha);
     return;
   }
   if(cut>0.)discard;
   halo=exp(cut*26.);
   hot=1.-smoothstep(.002,.012,-cut);
   // The nearest exposed inner face marks a solid section of the part.
   // Reproject it onto the actual clipping plane for stable infill under drag.
   float towards=dot(turn*buildPlane.xyz,V);
   if(dot(N,V)<0.&&towards>.001){
     vec3 p=localPos-(transpose(turn)*V)*(cut/towards);
     vec3 axis=buildPlane.xyz;
     vec3 u=normalize(cross(axis,abs(axis.z)<.92 ? vec3(0.,0.,1.) : vec3(1.,0.,0.)));
     vec2 q=vec2(dot(p,u),dot(p,cross(axis,u)));
     vec2 grid=(q.xx+vec2(q.y,-q.y))*10.;
     vec2 bar=abs(fract(grid)-.5);
     float cell=min(bar.x,bar.y);
     float trail=1.-smoothstep(.03,.15,cell);
     vec3 tone=mix(pigment*.53,ember*.9,trail);
     tone=mix(tone,fire,hot*.8+trail*.22);
     tone+=ember*(.22+.32*halo);
     outColor=vec4(tone,1.);
     return;
   }
 }else if(mode==3){outColor=vec4(pigment*.81+vec3(.16,.18,.18),1.);return;}
 vec3 objN=transpose(turn)*N;
 float radius=length(localPos.xy);
 float upward=abs(objN.z);
 float planar=smoothstep(.86,.99,upward);
 float z=localPos.z*158.;
 float pattern=dot(localPos.xy,vec2(.775,.632))*116.;
 if(abs(localPos.z)>.30||radius>.73)pattern=radius*119.;
 float line=mix(z,pattern,planar);
 float fw=fwidth(line);
 float factor=1.-smoothstep(.23,.86,fw);
 float layer=sin(line*6.283185)*factor;
 vec3 bump=turn*mix(vec3(0,0,1),vec3(.775,.632,0),planar);
 N=normalize(N+bump*(.082-.029*planar)*layer);
 float nl=dot(N,L);
 float shadow=mode==4 ? 1. : visibility(nl);
 vec3 refl=reflect(-V,N);
 float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
 float key=max(0.,nl)*shadow;
 float soft=dot(N,normalize(vec3(.5,.4,.7)))*.5+.5;
 float bounce=dot(N,normalize(vec3(-.2,-.9,.2)))*.5+.5;
 float kick=glint(N,vec3(.55,.41,-.78),3.);
 float grain=(hash(gl_FragCoord.xy)-.5)*.042;
 vec3 illum=vec3(.158,.133,.122)+vec3(1.13,1.04,.98)*key+vec3(.25,.255,.3)*soft*soft+
   vec3(.115,.073,.043)*bounce+kick*vec3(.88,.7,.56);
 vec3 spec=vec3(.18,.15,.13)*glint(refl,vec3(-.5,.87,.9),8.)*shadow+
   vec3(.23,.18,.14)*glint(refl,vec3(-.16,.63,1.),22.)*shadow+
   vec3(.135,.15,.19)*glint(refl,vec3(.82,.48,-.41),13.)+
   vec3(.16,.12,.08)*glint(refl,vec3(-.9,-.03,-.35),12.)+
   vec3(.28,.28,.3)*edge*(.23+soft*.64);
 float textureFactor=1.+(.11-.032*planar)*layer+grain;
 vec3 linearPigment=pow(pigment,vec3(2.2));
 vec3 rgb=(linearPigment*illum+spec*.47)*pow(ao,1.96)*textureFactor;
  float spot=clamp(.65+worldPos.y*.37-worldPos.x*.28,0.,1.);
 vec3 softbox=pow(max(0.,dot(N,normalize(vec3(-.48,.46,.88)))),14.)*vec3(.152,.136,.11);
 float warm=(.47+.58*spot);
 rgb=rgb*warm+softbox*spot*shadow*pow(ao,2.);
 rgb=pow(max(rgb,vec3(0.)),vec3(.49));
 rgb=rgb*1.10-.041+grain*.58;
 rgb=rgb-min(vec3(.23),max(vec3(0.),rgb-.84))*.25;
 if(printing)rgb=mix(rgb+ember*halo*.91,fire,hot);
 outColor=vec4(rgb,1.);
}`;
function makeProgram(gl,vs,fs){
  const p=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const obj=gl.createShader(type);
    gl.shaderSource(obj,src);gl.compileShader(obj);
    if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(obj));
    gl.attachShader(p,obj);gl.deleteShader(obj);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return p;
}
function parseColor(c){
  if(!/^#[\da-f]{6}$/i.test(c))return null;
  return c.slice(1).match(/../g).map(x=>parseInt(x,16)/255);
}
export async function mountGear(host){
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)throw Error('Для интерактивного просмотра требуется WebGL 2');
  const model=machine();
  const programs=[makeProgram(gl,vertex,'#version 300 es\nprecision highp float;void main(){}'),makeProgram(gl,vertex,fragment)];
  const uniforms=programs.map(p=>Object.fromEntries(['size','mode','turn','sun','pigment','depthMap','buildPlane'].map(name=>[name,gl.getUniformLocation(p,name)])));
  const upload=(target,arr)=>{const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,arr,gl.STATIC_DRAW);return b};
  const vbo=upload(gl.ARRAY_BUFFER,model.v),indices=upload(gl.ELEMENT_ARRAY_BUFFER,model.t),wire=upload(gl.ELEMENT_ARRAY_BUFFER,model.l);
  const quickIndices=upload(gl.ELEMENT_ARRAY_BUFFER,model.quickT),quickWire=upload(gl.ELEMENT_ARRAY_BUFFER,model.quickL);
  const indexType=model.t.BYTES_PER_ELEMENT===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;
  for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?1:3,gl.FLOAT,false,28,i*12)}
  const mapSize=1024, depth=gl.createTexture(), framebuffer=gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,depth);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,mapSize,mapSize);
  const textureP=(name,x)=>gl.texParameteri(gl.TEXTURE_2D,name,x);
  textureP(gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  textureP(gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  textureP(gl.TEXTURE_MIN_FILTER,gl.LINEAR);textureP(gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  textureP(gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);textureP(gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Не удалось создать карту глубины');
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
  canvas.setAttribute('aria-label','Объёмная шестерня. Проведите в сторону или нажмите клавиши со стрелками для поворота. Клавиша Home вернёт исходный вид.');
  canvas.setAttribute('role','group');canvas.tabIndex=0;
  canvas.style.cssText='display:block;width:100%;height:100%;touch-action:pan-y pinch-zoom;cursor:grab;user-select:none;-webkit-user-select:none';
  const events=new AbortController(),signal=events.signal;
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let live=true,visible=true,frame=0,last=0,spin=0,drag=null,stopped=false,pitch=0,yaw=0;
  let pigment=parseColor('#ff661f'),wires=false;
  let sx=1,sy=1,slowFrames=0,limited=false,coarse=false;
  let progress=null,plane=null,shadowPose=null,layerTime=0,layerDelays=0;
  const slicing=()=>progress!==null&&progress<1;
  const poseMatrix=()=>mul(rotY(yaw),mul(rotX(pitch),mul(rotZ(.19),mul(rotY(-.64),mul(rotX(-.56),rotZ(-.28+spin))))));
  // Lock the build direction to the part, including when a visitor rotates it.
  function makePlane(){
    const m=poseMatrix();
    const axis=unit(m[1]+m[2]*.32,m[4]+m[5]*.32,m[7]+m[8]*.32);
    let bottom=Infinity,top=-Infinity;
    for(let i=0,v=model.v;i<v.length;i+=7){
      const h=axis[0]*v[i]+axis[1]*v[i+1]+axis[2]*v[i+2];
      bottom=min(bottom,h);top=max(top,h);
    }
    return {axis,bottom,range:top-bottom};
  }
  function draw(){
    if(!live||gl.isContextLost())return;
    const pose=poseMatrix(),printing=slicing(),outline=wires&&!printing;
    const fast=coarse||(printing&&limited);
    const count=fast?model.quickT.length:model.t.length;
    function bind(i,mode){
      gl.useProgram(programs[i]);const loc=uniforms[i];
      gl.uniform1i(loc.mode,mode);gl.uniformMatrix3fv(loc.turn,false,pose);gl.uniformMatrix3fv(loc.sun,false,basis);gl.uniform2f(loc.size,sx,sy);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,fast?quickIndices:indices);
    if(!outline&&!fast&&(!shadowPose||shadowPose.some((x,i)=>x!==pose[i]))){
      gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
      gl.viewport(0,0,mapSize,mapSize);gl.clear(gl.DEPTH_BUFFER_BIT);bind(0,0);
      gl.drawElements(gl.TRIANGLES,count,indexType,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      shadowPose=pose;
    }
    gl.bindTexture(gl.TEXTURE_2D,depth);
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    bind(1,outline?2:fast?4:1);gl.uniform3fv(uniforms[1].pigment,pigment);gl.uniform1i(uniforms[1].depthMap,0);
    if(printing)gl.uniform4f(uniforms[1].buildPlane,...plane.axis,plane.bottom+plane.range*progress);
    else gl.uniform4f(uniforms[1].buildPlane,0,0,0,-3);
    gl.drawElements(gl.TRIANGLES,count,indexType,0);
    if(printing){
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(uniforms[1].mode,5);
      gl.drawElements(gl.TRIANGLES,count,indexType,0);
    }
    if(outline||printing){
      gl.uniform1i(uniforms[1].mode,3);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,fast?quickWire:wire);
      gl.drawElements(gl.LINES,fast?model.quickL.length:model.l.length,indexType,0);
    }
    if(printing)gl.disable(gl.BLEND);
  }
  function animate(now){
    frame=0;
    if(!live||document.hidden||!visible||reduced.matches||stopped||limited||slicing())return;
    const delta=now-last;
    if(delta>=32){
      // On very slow GPUs keep the high-detail still frame available without
      // competing with page scrolling, snowfall or the model calculator.
      slowFrames=delta>77?slowFrames+1:max(0,slowFrames-1);
      if(slowFrames>=4){limited=true;return}
      spin+=min(delta,55)*.000108;last=now;draw();
    }
    frame=requestAnimationFrame(animate);
  }
  function resume(){
    cancelAnimationFrame(frame);frame=0;
    if(!limited&&!stopped&&!reduced.matches&&visible&&live&&!document.hidden&&!slicing()){
      last=performance.now();frame=requestAnimationFrame(animate);
    }
  }
  function fit(force=false){
    if(!live)return;
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const dpr=coarse||limited&&slicing()?min(1,580/max(w,h)):min(window.devicePixelRatio||1,2,1280/max(w,h));
    const width=Math.round(w*dpr),height=Math.round(h*dpr);
    if(!force&&canvas.width===width&&canvas.height===height)return;
    canvas.width=width;canvas.height=height;
    const f=.909*min(w,h);sx=f/w;sy=f/h;draw();
  }
  function reset(){
    if(!live)return;
    spin=yaw=pitch=0;drag=null;stopped=coarse=false;canvas.style.cursor='grab';
    if(slicing())plane=makePlane();
    fit(true);resume();
  }
  function setLayer(value){
    if(!live)return;
    const next=value==null||!Number.isFinite(+value)?null:max(0,min(1,+value));
    if(next===progress)return;
    const wasPrinting=slicing();
    progress=next;
    if(slicing()!==wasPrinting){
      plane=slicing()?makePlane():null;
      layerTime=performance.now();layerDelays=0;
      resume();
      if(limited){fit(true);return}
    }else if(slicing()&&!limited&&!reduced.matches){
      const now=performance.now(),delta=now-layerTime;
      layerTime=now;layerDelays=delta>77&&delta<1200?layerDelays+1:0;
      if(layerDelays>=3){limited=true;fit(true);return}
    }
    redraw();
  }
  function stop(){stopped=true;cancelAnimationFrame(frame);frame=0}
  on(canvas,'pointerdown',e=>{
    if(drag||!e.isPrimary||e.button!==0)return;
    stop();drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
    canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
  });
  let userFrame=0;
  function redraw(){
    if(!userFrame)userFrame=requestAnimationFrame(()=>{userFrame=0;draw()});
  }
  on(canvas,'pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const factor=4.4/max(240,min(host.clientWidth,host.clientHeight));
    yaw=drag.yaw+(e.clientX-drag.x)*factor;
    pitch=drag.pitch+(e.clientY-drag.y)*factor;
    if(limited&&!coarse){coarse=true;fit(true)}else redraw();
  });
  const release=e=>{
    if(drag?.id!==e.pointerId)return;
    drag=null;canvas.style.cursor='grab';
    if(coarse){coarse=false;cancelAnimationFrame(userFrame);userFrame=0;fit(true)}
  };
  for(const key of ['pointerup','pointercancel','lostpointercapture'])on(canvas,key,release);
  on(canvas,'keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='Home'){e.preventDefault();reset();return}
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();stop();
    yaw+=e.key==='ArrowLeft' ? -.13 : e.key==='ArrowRight' ? .13 : 0;
    pitch+=e.key==='ArrowUp' ? -.13 : e.key==='ArrowDown' ? .13 : 0;
    redraw();
  });
  on(reduced,'change',resume);on(document,'visibilitychange',resume);
  const resize=new ResizeObserver(()=>fit());
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;resume()});
  function destroy(){
    if(!live)return;
    live=false;stop();cancelAnimationFrame(userFrame);events.abort();observer.disconnect();resize.disconnect();
    canvas.remove();
    gl.deleteTexture(depth);gl.deleteFramebuffer(framebuffer);
    for(const b of [vbo,indices,wire,quickIndices,quickWire])gl.deleteBuffer(b);
    for(const p of programs)gl.deleteProgram(p);
  }
  on(canvas,'webglcontextlost',()=>{destroy();host.dispatchEvent(new CustomEvent('gear-unavailable',{bubbles:true}))});
  host.append(canvas);fit(true);resize.observe(host);observer.observe(host);resume();
  return {reset,destroy,setLayer,setWireframe(value){wires=!!value;draw()},setColor(hex){const rgb=parseColor(hex);if(rgb){pigment=rgb;draw()}}};
}



