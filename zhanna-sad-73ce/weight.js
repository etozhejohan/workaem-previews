import{b as I,e as C,f as L,g as R,i as A,k as D,m as _,n as G}from"./render.js?v=22b239f23e8f";function N(d){let e=document.createElement("canvas");e.width=e.height=512;let t=e.getContext("2d");if(t.translate(256,256),t.fillStyle=t.strokeStyle="#fff4d8",t.textAlign="center",t.textBaseline="middle",d==="latte"){for(let l=0;l<8;l++){let s=136-l*32,a=180-2.2*l*l;for(let f of[-1,1])t.save(),t.scale(f,1),t.beginPath(),t.moveTo(0,s+37),t.bezierCurveTo(a*.6,s+17,a,s-11,a,s-99),t.bezierCurveTo(a*.75,s-31,52,s-5,0,s-2),t.fill(),t.restore()}t.beginPath(),t.moveTo(0,212),t.lineTo(-9,-138),t.lineTo(9,-138),t.fill(),t.beginPath(),t.moveTo(0,-99),t.bezierCurveTo(-85,-171,-27,-198,0,-155),t.bezierCurveTo(37,-194,79,-154,0,-99),t.fill()}else if(d==="text")t.font="800 145px Manrope, Arial, sans-serif",t.fillText("\u042F\u0414\u0420\u041E",0,-12,438),t.font="700 43px Manrope, Arial, sans-serif",t.fillText("F I G H T   C L U B",0,91);else{for(let[l,s,a]of[[206,53,-.69],[121,51,.51]]){t.lineWidth=s;for(let f of[0,Math.PI])t.beginPath(),t.arc(0,0,l,a+f,a+f+2.67),t.stroke()}t.beginPath(),t.arc(0,0,53,0,2*Math.PI),t.fill()}let h=new A(e);return h.anisotropy=2,h}var X={shadow:[.08,.055,.067],ringRed:[1,.29,.06],piping:[.94,.91,.82],leatherBlack:[.064,.067,.086],leatherGrey:[.13,.14,.15],leatherRed:[1,.241,.046],wristRed:[1,.22,.039],wristDark:[.095,.096,.107],crystal:[1,.86,.81],berryCream:[1,.53,.63],foam:[1,.91,.81],berry:[.95,.035,.059],mint:[.28,.65,.14],ice:[.84,.94,1],barber:[1,.94,.86],espresso:[.27,.114,.069],onyx:[.138,.124,.122],ceramic:[1,.325,.059],milk:[1,.963,.854],latte:[.81,.475,.231],gold:[1,.6,.19],lemon:[1,.817,.227],citrus:[1,.81,.056],biscuit:[.914,.612,.261],coconut:[.97,.898,.793],cocoa:[.345,.146,.064]},Y=`
varying vec3 point, localPoint, norm;
uniform mat4 home;
void main(){
 norm=normalMatrix*normal;
 point=(home*vec4(position,1.)).xyz*1000.;
 localPoint=position*1000.;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`,Z=`
varying vec3 point,localPoint,norm;
uniform vec3 tint;
uniform sampler2D crest,letters,rosetta;
uniform float kind,chromatic,flow;
float random(vec3 inputP){
 vec3 p=fract(inputP*vec3(.1031,.103,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float dotLight(vec3 n,vec3 light,float s){return pow(max(dot(n,normalize(light)),0.),s);}
float stipple(vec3 pos,float scale){return random(floor(pos*scale));}
// Sample the print as ink coverage only, so the untouched glaze or fruit
// shows through the mark. No underlying plate, no rectangular UV branch.
vec4 imprint(vec2 uv){
 float radius=length(uv);
 float edge=clamp(fwidth(radius),.001,.024);
 float coverage=texture2D(crest,uv+.5).a*(1.-smoothstep(.47-edge,.47+edge,radius));
 return vec4(.105,.061,.052,coverage);
}
void main(){
 vec3 p=point;
 vec3 n=normalize(norm);
 vec3 albedo=tint;
 float gloss=.09, rough=27., noise=.018, opacity=1.;
 float graze=pow(clamp(1.-n.z,0.,1.),2.7);
 vec4 decal=vec4(0.);
 float angle=atan(p.x,p.z);
 float latteArt=0.;
 if(kind==1.||kind==2.){
   // Back of the glove and cuff. The print follows their cylindrical surface.
   float x=p.x-sign(p.x)*106.;
   float u=atan(x,p.z);
   vec2 uv=kind==1.?vec2(u/.99,(p.y-52.)/65.):vec2(u/1.8,(p.y+91.)/90.);
   if(max(abs(uv.x),abs(uv.y))<.5)decal=kind==1.?texture2D(crest,uv+.5):texture2D(letters,uv+.5);
   if(kind==2.&&abs(abs(p.y+91.)-28.)<.68&&cos(u*80.)>.0)albedo=mix(albedo,vec3(.88,.66,.41),.6);
   float pores=stipple(p,1.48);
   n=normalize(n+vec3(pores-.5,(stipple(p,1.71)-.5),0.)*.061);
   noise=.054;gloss=.315;rough=16.;
 }else if(kind==3.){
   float shimmer=sin(angle*9.+.45*flow);
   float freckles=stipple(p,1.04);
   if(freckles>.93)albedo=mix(albedo,vec3(.64,.14,.15),.43);
   albedo=mix(albedo,vec3(.995,.84,.76),smoothstep(-63.,62.,p.y+4.*shimmer+5.*flow)*.65);
   albedo*=.965+.035*sin(angle*14.+p.y*.012);
   vec2 uv=vec2(angle/1.31,(p.y+26.)/56.);
   decal=imprint(uv*.96);
   noise=.042;
 }else if(kind==4.){
   float strip=dotLight(n,vec3(.71,.12,.71),134.)+dotLight(n,vec3(-.68,.1,.72),80.);
   float facets=pow(abs(cos(angle*14.)),14.);
   opacity=clamp(.07+graze*.79+strip*.56+facets*.074+smoothstep(108.,116.,-p.y)*.4,.05,1.);
   gloss=.5;
 }else if(kind==5.){
   float theta=atan(localPoint.z,localPoint.x);
   vec2 st=vec2(theta*2.34+floor(localPoint.y/5.)*.5,localPoint.y/5.);
   vec2 seed=(fract(st)-.5)*vec2(1.,.8);
   float d=length(seed);
   albedo*=.88+.12*sin(localPoint.y*.17);
   albedo=mix(albedo,vec3(1.,.71,.28),1.-smoothstep(.10,.18,d));
   gloss=.28;rough=34.;
 }else if(kind==6.){
   albedo=mix(albedo,vec3(.98,.077,.145),smoothstep(-.09,.08,sin(.37*p.y+atan(p.x-34.-.305*(p.y-107.),p.z+8.)*2.)));
   gloss=.26;
 }else if(kind==7.){
   float rr=length(p.xz)/51.;
   vec2 uv=vec2(p.x,-p.z)/96.;
   if(rr<.92)latteArt=texture2D(rosetta,uv+.5).a;
   albedo+=vec3(.075,.14,.08)*sin(rr*39.+angle*.8)*.35+vec3(.14,.1,.05)*smoothstep(.79,.97,rr);
   albedo=mix(albedo,vec3(1.,.955,.824),latteArt*.97);
   noise=.063;gloss=.085;
 }else if(kind==8.){
   vec2 uv=vec2(angle/1.02,(p.y-3.)/45.);
   decal=imprint(uv*.96);
   gloss=.46;rough=39.;
 }else if(kind==9.){
   albedo*=.75+.45*stipple(p,1.21)+.25*stipple(p,.55);
   noise=.17;gloss=.042;
 }else if(kind==10.){
   vec3 slice=vec3(p.x+62.,p.y-19.,p.z+16.);
   vec2 plane=vec2(slice.x,.70*slice.y-.71*slice.z);
   float rr=length(plane);
   if(rr<26.&&(rr>23.7||rr<2.||abs(sin(atan(plane.y,plane.x)*5.))<.119))albedo=vec3(1.,.984,.77);
   noise=.092;
 }else if(kind==11.){
   albedo*=.6+.7*abs(n.z);
   gloss=.44;rough=28.;opacity=.84;
 }else if(kind==12.){
   albedo*=.82+.18*cos((p.y+p.x)*.36);
   gloss=.23;
 }else if(kind==13.){
   gloss=.36;rough=30.;
 }else if(kind==14.){
   albedo+=vec3(.08,.07,.04)*cos(angle*10.+p.y*.52);
   gloss=.09;
 }
 float key=max(dot(n,normalize(vec3(-.6,.94,.62))),0.);
 float kick=max(dot(n,normalize(vec3(.75,.39,.75))),0.);
 float top=dotLight(n,vec3(-.37,.81,.75),rough);
 float front=dotLight(n,vec3(.25,.18,.96),rough);
 float strip=dotLight(n,vec3(.86,.25,.56),rough+20.);
 vec3 fire=mix(vec3(1.,.42,.14),vec3(.54,.88,1.),chromatic);
 float edge=dotLight(n,vec3(.9,.48,.16),4.);
 albedo=mix(albedo,decal.rgb,decal.a);
 vec3 c=albedo*(.59+.5*key+.18*kick+.11*n.y+.06*n.z);
 c+=vec3(1.,.95,.89)*gloss*(.77*top+.19*front+.85*strip);
 c+=fire*(edge*.27+graze*.32)+vec3(.94,.95,1.)*graze*.25*key;
 if(kind==1.||kind==2.)c*=1.-.38*exp(-.115*abs(p.y+51.));
 if(kind==3.||kind==7.||kind==8.)c+=albedo*.043;
 if(kind==4.)c+=vec3(.4);
 c+=noise*(random(vec3(gl_FragCoord.xy,1.))-.5);
 gl_FragColor=vec4(c,opacity);
}`,V={leatherBlack:1,leatherRed:1,wristRed:2,wristDark:2,berryCream:3,crystal:4,berry:5,barber:6,latte:7,ceramic:8,biscuit:9,coconut:9,cocoa:9,citrus:10,ice:11,mint:12,espresso:13,onyx:13,lemon:13,gold:13,foam:14},B=new WeakMap;function H(d,e,t){B.has(e)||B.set(e,{});let h=B.get(e),l=a=>h[a]??(h[a]=N(a)),s={crest:{value:t==="snack"?null:l("crest")},letters:{value:t==="dojo"?l("text"):null},rosetta:{value:t==="latte"?l("latte"):null},flow:{value:0},chromatic:{value:0}};return d.updateMatrixWorld(!0),d.traverse(a=>{if(!a.isMesh)return;let f=a.material.name.replace(/_\d+$/,""),g=V[f]||0,y=X[f]||[1,.88,.77];a.material=new C({vertexShader:Y,fragmentShader:Z,uniforms:{...s,kind:{value:g},tint:{value:new I(...y)},home:{value:a.matrixWorld.clone()}},transparent:g===4||g===11,depthWrite:g!==4&&g!==11})}),s}var{sin:c,cos:F,PI:S}=Math;function O(d,e){return new _({canvas:d,context:e,alpha:!0,antialias:!0})}async function E(d,e,t,h){let l=(await new G().parseAsync(t,"")).scene,s=new R,a=new L,f=new D(-1,1,1,-1,.1,4);f.position.z=1.5,s.add(a),a.add(l);let g=H(l,e,h),y=new Map;l.traverse(o=>{o.name&&y.set(o.name,o)});let k=o=>y.get(o),w=new Map;for(let o of l.children)w.set(o,o.position.clone());let z={dojo:[.436,.411],shake:[.312,.339],latte:[.252,.226],snack:[.247,.211]}[h];function T(){let{clientWidth:o,clientHeight:i}=d;if(!o||!i)return;let n=Math.min(devicePixelRatio,1.85,1190/Math.max(o,i));(e.getPixelRatio()!==n||d.width!==Math.floor(o*n)||d.height!==Math.floor(i*n))&&e.setDrawingBufferSize(o,i,n);let v=Math.min(o/z[0],i/z[1]);f.left=-o/(2*v),f.right=-f.left,f.top=i/(2*v),f.bottom=-f.top,f.updateProjectionMatrix()}function W({t:o,yaw:i,pitch:n,show:v,action:m,ice:P}){let x=c(S*m),j=c(S*m*3)*x,M=m*2*S-c(m*2*S);if(g.chromatic.value=P?1:0,g.flow.value=c(o*1.36),a.scale.setScalar(1-v*.19),a.rotation.set(.1+n,i+v*1.14,0,"XZY"),a.position.y=.006*c(1.45*o),h==="dojo"){a.rotation.y+=.18*c(.84*o);let r=Math.exp(-((m-.4)**2)/.007);for(let p of[-1,1]){let u=k(p>0?"rightGlove":"leftGlove"),b=c(o*1.65+p*1.21);u.rotation.set(-.11+b*.07+v*.32,p*(.24+c(o*1.3)*.18),p*(.305+.081*b+.235*r),"ZYX"),u.position.x=p*(.11+.006*b-.01*r+.017*v+.014*j),u.position.z=p*.016,u.position.y=p*.016+.009*b+.014*r-.035*v}}else if(h==="shake"){a.rotation.y+=.24*c(o*.84)+M,a.rotation.x+=.115,a.rotation.z=.135+.085*c(.95*o)+.19*x*c(S*m*7),a.position.y-=.014;for(let r=1;r<=5;r++){let p=k(r<4?"fruit"+r:"cube"+(r-3)),u=w.get(p);p.position.y=u.y+.009*c(1.7*o+r*2)+x*.022*F(r),p.position.x=u.x*(1+x*.18)+.005*c(o+r),p.position.z=u.z+.029*c(.76*o+r*1.22),p.rotation.set(.35*F(o+r)+M,.58*o+r,.21*c(o+r))}}else if(h==="latte"){a.rotation.set(.51+.062*F(.9*o)+n,i+.19*c(o*.97)-.13+M+v*1.5,-.14+.064*c(o*.94),"ZXY"),a.position.y-=.009;for(let r=2;r<6;r++){let p=k("roast"+r),u=w.get(p);p.position.y=u.y+c(o*1.34+r)*.008+x*.014,p.rotation.set(.57*o+r,1.1*o+r*.5,.22*c(o))}}else{a.rotation.set(.55+.05*c(o)+n,i+.27*c(.69*o)+M+v*1.4,.07*c(o),"ZXY"),a.position.y+=.012;for(let[r,p]of["stack2","ball3","zest"].entries()){let u=k(p),b=w.get(u);u.position.y=b.y+.005*(1+c(1.66*o+r))+.026*x,u.rotation.y=.084*c(o+r)+x*.13}}e.render(s,f)}return{resize:T,draw:W}}function U(){let d=document.createElement("canvas");d.width=d.height=768;let e=d.getContext("2d");e.translate(384,384),e.textAlign="center",e.textBaseline="middle",e.scale(6,6),e.fillStyle="#f7f6ec",e.font="800 16px Manrope, Arial, sans-serif",e.fillText("\u042F\u0414\u0420\u041E",0,-42),e.font="800 14px Manrope, Arial, sans-serif",e.fillText("12.5 KG",0,42);for(let h of[1,-1]){e.save(),h===-1&&e.rotate(Math.PI);for(let l=-8;l<=8;l++)e.save(),e.rotate(l*.074),e.fillStyle=l%4===0?"#ff7022":"#cecbc3",e.fillRect(l%4===0?39:44,-.65,l%4===0?11:6,1.3),e.restore();e.strokeStyle="#19191c";for(let[l,s,a]of[[18.6,4.2,-.7],[11.2,4,.51]])e.beginPath(),e.arc(0,0,l,a,a+2.58),e.lineWidth=s,e.stroke();e.restore()}e.beginPath(),e.arc(0,0,5.1,0,2*Math.PI),e.fillStyle="#19191c",e.fill();let t=new A(d);return t.anisotropy=4,t}var K=`
varying vec3 vN, vP;
void main(){
  vN=normalMatrix*normal;
  vP=position*1000.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`,$=`
varying vec3 vN, vP;
uniform float surface, sweep, winter;
uniform sampler2D label;

float grain(vec2 a){
  vec3 p=fract(a.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z)-.5;
}
float lobe(vec3 n,vec3 light,float expn){
  return pow(max(0.,dot(n,normalize(light))),expn);
}
void main(){
  vec3 n=normalize(vN), p=vP;
  vec3 v=vec3(0.,0.,1.);
  vec3 r=reflect(-v,n);
  float f=pow(1.-max(n.z,0.),2.1);
  float a=atan(p.z,p.x);
  float z=abs(p.y);
  float radius=length(p.xz);
  float dust=grain(gl_FragCoord.xy);
  float key=lobe(n,vec3(-.54,.89,.54),1.35);
  float side=lobe(n,vec3(1.,.21,.33),4.);
  float flare=lobe(n,vec3(-.48,.74,.59),11.);
  float strip=lobe(n,vec3(-.56,.54,.76),46.);
  float rim=lobe(n,vec3(.35,.96,-.08),3.);
  float back=lobe(n,vec3(.8,-.5,.14),4.);
  float roll=sin(2.2*r.y-2.*r.x+r.z+.42*sweep);
  float box=smoothstep(.78,.99,roll);
  float soft=smoothstep(.25,.98,roll);
  float highlight=1.-smoothstep(.06,.43,abs(r.x*.65-r.y*.82+.42-.15*sweep));
  vec3 hot=mix(vec3(1.,.31,.056),vec3(.44,.82,1.),winter);
  vec3 ink=vec3(.065,.067,.079);
  vec3 metal=vec3(.88,.94,1.);
  vec3 col;
  if(surface<.5){
    // Moulded rubber, with a fine matt surface and rounded shoulders.
    col=ink*(.64+key*2.12+side*1.3)+metal*(flare*.19+strip*.12+highlight*.044);
    col*=1.-.37*exp(-abs(z-106.)*.19);
    col+=vec3(dust*.046);
  }else if(surface<1.5){
    col=vec3(.79,.19,.026)+vec3(.32,.24,.08)*(.34+key+side*.6);
    col+=vec3(.36,.52,.45)*(flare*.72+strip*.49+box*.28);
    col*=.76+.25*clamp(n.y+n.z+.5,0.,1.);
    col+=dust*.024;
  }else if(surface<2.5){
    col=ink+metal*(.055+key*.23+box*.115+highlight*.052+side*.075);
    col+=dust*.045;
    if(radius>60.)col+=metal*(.14*soft+.14*strip);
  }else{
    float brushed=grain(vec2(floor(p.y*8.),floor(a*52.)));
    col=metal*(.17+soft*.28+box*.56+strip*.35+highlight*.39+key*.29+brushed*.074);
    if(surface>3.5){
      // Cross-hatch printed on the existing curved handle.
      vec2 uv=vec2(a*16.+p.y*.93,a*16.-p.y*.93);
      float grid=(cos(uv.x*3.)+cos(uv.y*3.))*.5;
      float fade=1.-smoothstep(.45,2.,fwidth(uv.x)+fwidth(uv.y));
      col*=.86+grid*fade*.3+dust*.12;
    }
    if(surface<3.5&&radius<13.)col*=.62;
  }
  col+=hot*(side*.08+back*.19+rim*.35+f*(.27+.32*side));
  col+=metal*(.16*key+.08)*f;
  if(surface>.5&&surface<2.5&&radius<60.5&&z>=139.96){
    vec2 uv=vec2(p.x,-p.z*sign(p.y))/128.+.5;
    vec4 stamp=texture2D(label,uv);
    col=mix(col,stamp.rgb*(.91+.09*key),stamp.a);
  }
  gl_FragColor=vec4(col,1.);
}
`;async function ae(d,e,t){let h=await new G().parseAsync(t,""),l=new R,s=new D(-1,1,1,-1,.1,4);s.position.z=1.5;let a=new L,f=h.scene;a.add(f),l.add(a);let g={value:U()},y={value:0},k={value:0},w={urethane:0,tangerine:1,gunmetal:2,shaft:3,steel:3,knurl:4},z=new Map;f.traverse(i=>{if(!i.isMesh)return;let n=w[i.material.name]??0;z.has(n)||z.set(n,new C({uniforms:{surface:{value:n},sweep:y,label:g,winter:k},vertexShader:K,fragmentShader:$})),i.material=z.get(n)});let T=[];for(let i of[-1,1])for(let n=1;n<=4;n++){let v=f.getObjectByName((i>0?"right":"left")+n);T.push({joint:v,i:n,sign:i})}function W(){let{clientWidth:i,clientHeight:n}=d;if(!i||!n)return;let v=Math.min(devicePixelRatio,1.8,1230/Math.max(i,n));(e.getPixelRatio()!==v||d.width!==Math.floor(i*v)||d.height!==Math.floor(n*v))&&e.setDrawingBufferSize(i,n,v);let m=Math.min(i/.377,n/.359);s.left=-i/(2*m),s.right=-s.left,s.top=n/(2*m),s.bottom=-s.top,s.updateProjectionMatrix()}let o=[0,.013,.041,.067,.108];return{resize:W,draw({t:i,show:n,yaw:v,pitch:m,explode:P,ice:x}){let j=Math.sin(i*.62),M=-.56+.09*Math.sin(i*.8)+m;a.rotation.set(0,.93+.227*j+v+n*.53,M+n*.35,"ZYX"),a.position.y=.008*Math.sin(i*1.13),f.rotation.set(Math.PI/2,.51+.1*Math.sin(i*.7)+n*1.3,0,"XYZ"),a.scale.setScalar(1-.365*P);for(let{joint:r,i:p,sign:u}of T){let b=o[p];r.position.y=u*b*P,r.rotation.y=u*P*.17*(5-p)}y.value=Math.sin(i*.65),k.value=x?1:0,e.render(l,s)}}}export{E as initProduct,ae as initWeight,O as makeScreen};
