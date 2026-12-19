import{a as Be,c as we,d as De,f as Ee,g as Te,h as Fe,j as Xe,k as Ye,l as Ze,m as Ge,n as Ke}from"./render.js?v=22b239f23e8f";var gt=`
varying vec3 fruitPoint;
float h(vec3 p){
  p=fract(p*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float n(vec3 p){
  vec3 id=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 a=vec2(0.,1.);
  return mix(mix(mix(h(id),h(id+a.yxx),f.x),mix(h(id+a.xyx),h(id+a.yyx),f.x),f.y),
    mix(mix(h(id+a.xxy),h(id+a.yxy),f.x),mix(h(id+a.xyy),h(id+a.yyy),f.x),f.y),f.z);
}
`,xt=`
vec3 p=fruitPoint;
float grain=n(p*178.);
float broad=n(p*3.+vec3(3.2,0.,0.));
float stripes=n(p*vec3(34.,2.2,34.)+vec3(broad,.0,broad)*1.17);
float streaks=n(p*vec3(97.,5.,97.));
float warm=smoothstep(.33,1.3,.47*stripes+.184*streaks+.101*grain+.56*broad+.24*p.y);
vec3 skin=mix(vec3(.36,.0034,.012),vec3(.96,.022,.008),warm);
skin=mix(skin,vec3(1.,.268,.012),pow(warm,3.8)*.89);
float pores=smoothstep(.793,.961,n(p*77.));
skin=mix(skin,vec3(.99,.48,.125),pores*.81);
skin*=.79+.26*grain+.16*streaks;
diffuseColor.rgb=skin;
`,vt=`
vec3 p=fruitPoint;
float fleck=n(p*122.);
float stalk=atan(p.x,p.z);
float r=length(p.xz);
float core=1.-smoothstep(.2,.37,r+.067*cos(5.*stalk));
vec3 meat=mix(vec3(.84,.683,.39),vec3(.955,.832,.52),n(p*8.));
meat=mix(meat,vec3(.51,.265,.096),core*.53);
meat*=.8+fleck*.19+.10*n(p*57.);
meat*=1.-.3*exp(-r*r*2.);
diffuseColor.rgb=meat;
`,bt=`
vec3 p=fruitPoint;
float local=n(p*52.);
float grain=n(p*182.);
float speckle=smoothstep(.66,.86,local);
diffuseColor.rgb=mix(vec3(.92,.165,.003),vec3(1.,.51,.01),n(p*3.)*.8+.17)*(.82+.21*grain-.27*speckle+.065*local);
`,yt=`
vec3 p=fruitPoint;
float r=length(p.xz);
vec3 q=vec3(atan(p.z,p.x)*37.,r*14.,p.y*6.);
float jelly=n(q+vec3(n(p*15.)*.5));
float husk=n(q*3.1);
float fibre=n(p*228.);
float warm=.24+.37*jelly+.32*husk+.20*fibre;
vec3 juice=mix(vec3(.95,.113,.002),vec3(1.,.67,.054),smoothstep(.41,.97,warm));
diffuseColor.rgb=juice*(.73+.36*fibre+.091*jelly);
`,Mt=`
vec3 p=fruitPoint;
float hair=n(p*vec3(248.,106.,231.));
float pore=n(p*85.);
float v=clamp(.17*n(p*6.)+.26*pore+.42*hair+.08,0.,1.);
diffuseColor.rgb=mix(vec3(.085,.021,.005),vec3(.6,.336,.073),smoothstep(.19,.87,v));
`,wt=`
vec3 p=fruitPoint;
float r=length(p.xz*vec2(.91,1.05));
float fibre=n(vec3(atan(p.z,p.x)*36.,r*6.,p.y));
float veins=n(vec3(atan(p.z,p.x)*83.,r*22.,p.y));
float grain=n(p*141.);
float v=.28*grain+.5*fibre+.22*veins;
vec3 inside=mix(vec3(.619,.735,.048),vec3(.09,.318,.004),smoothstep(.18,.84,r+.044*v));
inside=mix(inside,vec3(.552,.816,.02),smoothstep(.42,.81,v));
diffuseColor.rgb=mix(inside,vec3(.924,.945,.479),1.-smoothstep(.18,.29,r-.076*v))*(.70+.48*v);
`,kt=`
vec3 p=fruitPoint;
float v=n(p*5.)*.46+n(p*19.)*.29+n(p*62.)*.25;
diffuseColor.rgb=mix(vec3(.013,.009,.05),vec3(.144,.177,.32),smoothstep(.21,.83,v));
`,Pt=`
vec3 p=fruitPoint;
float fleck=n(p*94.);
diffuseColor.rgb=mix(vec3(.44,.001,.02),vec3(.99,.026,.067),n(p*4.)+.27*fleck)*(.76+.3*fleck);
`,zt=`
vec3 p=fruitPoint;
float v=n(p*15.)*.3+n(p*3.)*.5+n(p*56.)*.2;
diffuseColor.rgb=mix(vec3(.034,.165,.012),vec3(.35,.76,.006),smoothstep(.15,.83,v));
`;function k(s,f){s.customProgramCacheKey=()=>s.name,s.onBeforeCompile=p=>{p.vertexShader=`varying vec3 fruitPoint;
`+p.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
fruitPoint=position;`),p.fragmentShader=gt+p.fragmentShader.replace("#include <color_fragment>",f),s.name==="water"&&(p.fragmentShader=p.fragmentShader.replace("#include <opaque_fragment>",`
      float rim=pow(1.-abs(normal.z),1.25);
      float glint=smoothstep(.72,1.,dot(normal,normalize(vec3(-.57,.58,.75))));
      float bounce=smoothstep(.51,1.,dot(normal,normalize(vec3(.32,-.87,.37))));
      outgoingLight=vec3(.77,.98,.71)*(.36+.77*rim+.58*bounce)+vec3(1.)*glint;
      diffuseColor.a=clamp(.05+.92*rim+.75*glint+.32*bounce,0.,.94);
      #include <opaque_fragment>
    `)),s.name==="peel"&&(p.fragmentShader=p.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
 roughnessFactor=.249+.107*grain+.06*streaks;`))}}function Ne(s){let f=new Set;s.traverse(p=>{let t=p.material;if(!(!t||f.has(t)))switch(f.add(t),t.name){case"peel":k(t,xt);break;case"flesh":k(t,vt),t.roughness=.53;break;case"leaf":case"mint":k(t,zt),t.roughness=.54;break;case"bilberry":k(t,kt),t.roughness=.46;break;case"calyx":t.color.setHex(1972278);break;case"ruby":k(t,Pt),t.roughness=.36;break;case"zest":k(t,bt),t.roughness=.41;break;case"pulp":k(t,yt),t.roughness=.31;break;case"pith":t.color.setHex(16770738);break;case"fuzz":k(t,Mt),t.roughness=.68;break;case"jade":k(t,wt),t.roughness=.32;break;case"ivory":t.color.setHex(16445886);break;case"speck":t.color.setHex(2299411);break;case"water":k(t,""),t.transparent=!0,t.depthWrite=!1,t.roughness=.12;break;case"veins":t.color.setHex(9092408);break;case"drops":t.color.setHex(11157002),t.roughness=.17,t.opacity=.64;break}})}var ke=s=>Math.max(0,Math.min(1,s)),Ve=s=>(s=ke(s),s*s*(3-2*s)),Ct=[.094,.073,-.077,-.19],St=[-.08,-.06,.105,-.145],Lt=[-.12,.136,-.17,.145];function jt(s){for(let f=1;f<s.length;f++){let p=s[f],t=p.position.z,y=f;for(;y&&s[y-1].position.z>t;)s[y]=s[y-1],y--;y!==f&&(s[y]=p)}}function It(s,f,p,t,y){let F=new Ge({canvas:s,context:f,alpha:!0,antialias:!0}),A=new Te,q=new Ye(-1,1,1,-1,.01,24);q.position.z=8;let Je=new Ke,le=["apple","orange","kiwi"],X=[],V=new Set,pe=[],Pe=new AbortController,{signal:m}=Pe,J=[],Q=[],ze=new we,Ce=f.getExtension("KHR_parallel_shader_compile"),O=new Set,Se=0,Le=0,Y=1,ue=0,Z=0,$=0,G=0,je=!0,ee,me,te=()=>!je||document.hidden;function he(){return ee||(ee=new Promise(e=>{me=e})),ee}function de(){$=ue=Z=G=0,!(te()&&!m.aborted)&&(me?.(),ee=me=null)}let Ae=typeof IntersectionObserver>"u"?null:new IntersectionObserver(e=>{je=e[e.length-1].isIntersecting,de()});Ae?.observe(s.closest("#orchard")||s),document.addEventListener("visibilitychange",de,{signal:m});let ge=Math.min(devicePixelRatio||1,1.65);function _e(){let e=devicePixelRatio||1,a=Math.min(e,1.65);matchMedia("(resolution: "+e+"dppx)").addEventListener("change",_e,{once:!0,signal:m}),a!==ge&&(ge=a,p())}_e();async function Ie(e){if(e.traverse(n=>{if(n.isMesh){if(O.add(n.geometry),Array.isArray(n.material))for(let i of n.material)O.add(i);else O.add(n.material);n.isInstancedMesh&&O.add(n)}}),te()&&await he(),m.aborted||f.isContextLost()||(F.compile(e,q,A),!Ce))return;let a=F.info.programs.slice();for(;!m.aborted&&!f.isContextLost();){if(te()){await he();continue}if(a.every(n=>f.getProgramParameter(n.program,Ce.COMPLETION_STATUS_KHR)))break;await new Promise(n=>setTimeout(n,10))}}async function He(e,a){let n=await a;if(!n){let i=await fetch("model/"+e+".glb",{signal:m});if(!i.ok)throw Error("Fruit unavailable");n=await i.arrayBuffer()}if(!m.aborted&&te()&&await he(),!m.aborted)return Je.parseAsync(n,"model/")}let _=1,We=!0,ne=(e,a,n,i,c)=>{let r=new Ze(e,a);return r.position.set(n,i,c),A.add(r),r};A.add(new Xe(16776937,7422517,1.22));let Qe=ne(16775404,2.13,-3,4,4);ne(16766618,2.29,3,2,-2),ne(16774901,.61,3,1,3),ne(16383942,1.66,-2,2,-4);function qe(e,a){let n=new Fe(e.geometry,e.material,a);return n.frustumCulled=!1,n.matrixAutoUpdate=!1,n.instanceMatrix.setUsage(Be),n}function $e(e,a){let n=new Map,i=[];for(let c of a)if(c.parent===e)for(let r of c.children)!r.isMesh||r.children.length||Array.isArray(r.material)||r.material.transparent||r.isSkinnedMesh||r.isInstancedMesh||r.morphTargetInfluences||r.matrix.determinant()<=0||(n.has(r.geometry)||n.set(r.geometry,[]),n.get(r.geometry).push(r));for(let c of n.values()){let r=c[0];if(c.length<3||c.some(h=>h.material!==r.material))continue;let o=qe(r,c.length),v=c.map(h=>({piece:h.parent.matrix,local:h.matrix}));for(let h of c)h.removeFromParent();e.add(o),i.push({mesh:o,poses:v})}return i}async function et(e,a){let n=await He(le[e],a);if(m.aborted)return;let i=n.scene,c=[0,1,2,3].map(o=>i.getObjectByName("piece"+o));if(c.some(o=>!o))throw Error("Missing layer");Ne(i),i.traverse(o=>{o!==i&&(o.updateMatrix(),o.matrixAutoUpdate=!1)});let r=$e(i,c);await Ie(i),!(m.aborted||f.isContextLost())&&(X[e]={frame:i,layers:c,slices:r},p(e))}let Oe=[["sprig",-.75,.65,.215,.5,1.23,0,-.58],["raspberry",.77,.54,.161,.1,2.15,.42,.3],["blueberry",.48,.76,.077,.3,.95,-.2,.27],["sprig",.8,-.29,.19,-.24,1.15,.08,.54],["blueberry",.69,-.67,.1,.41,1.03,-.35,.61],["blueberry",.84,-.61,.062,-.4,1.45,-.21,.26],["raspberry",-.76,-.38,.111,.14,2.25,.25,-.41],["sprig",-.55,-.77,.148,.3,1.13,-.41,.7],["blueberry",-.87,.16,.089,-.25,1.23,0,.4],["blueberry",-.79,.27,.055,.21,1.01,0,-.9]];async function tt(){let e=await He("garnish",y);if(m.aborted)return;let a=e.scene;Ne(a);for(let r=0;r<23;r++){let o=.56+.349*(.5+.5*Math.sin(r*41.7)),v=r*4.9;Oe.push(["bead",o*Math.cos(v),o*.93*Math.sin(v),.013+.022*(.5+.5*Math.cos(r*11)),.72,0,0,0])}let n=new Ee,i=new Map;for(let r of Oe){let[o,v,h,I,M,g,L,P]=r,R=new De,U=J.length*2.37;J.push({node:R,x:v,y0:h,scale:I,depth:M,rx:g,ry:L,rz:P,sinPhase:Math.sin(U),dir:Math.cos(U),burstScale:o==="bead"?1.48:.47}),i.has(o)||i.set(o,[]),i.get(o).push(R)}let c=new we;for(let[r,o]of i){let v,h=a.getObjectByName(r);if(!h)continue;h.updateWorldMatrix(!0,!0);let I=h.matrixWorld.clone().invert();h.traverse(M=>{if(!M.isMesh)return;let g=qe(M,o.length);n.add(g);let L=I.clone().multiply(M.matrixWorld),P=M.material.transparent;if(L.equals(c)){if(!P&&v){g.instanceMatrix=v;return}P||(v=g.instanceMatrix),Q.push({mesh:g,items:o,relative:null,transparent:P})}else Q.push({mesh:g,items:o,relative:L,transparent:P})})}await Ie(n),!(m.aborted||f.isContextLost())&&(A.add(n),p())}function re(e,a){m.aborted||!le[e]||X[e]||V.has(e)||pe[e]&&pe[e]>performance.now()||(V.add(e),et(e,a).catch(()=>{pe[e]=performance.now()+1e4}).finally(()=>V.delete(e)))}re(0,t),tt().catch(()=>{}),t=y=null;function ae({s:e,t:a,y:n,tilt:i,spin:c,pitch:r,id:o,was:v,progress:h,direction:I,impulse:M,entry:g,aim:L,scroll:P,paused:R,width:U,height:oe,now:Re,remaining:nt}){if(m.aborted||!oe||!U)return!1;if(!R&&nt<=3.5&&re((o+1)%le.length),!X[o])return re(o),!1;let se=Re-$;!R&&$&&se>0&&se<250&&(se>36&&Z++,se<22&&G++,++ue===30&&(Z>22?Y=Math.max(.59,Y*.81):G>=110&&(Y=Math.min(1,Y/.81)),(Z>3||G>=110)&&(G=0),Z=ue=0)),$=R?0:Re,_!==U/oe&&(_=U/oe,We=_<1.12,q.left=-_,q.right=_,q.updateProjectionMatrix());let ie=Math.max(1,Math.round(Math.min(1140,oe*ge)*Y)),xe=Math.max(1,Math.round(ie*_));(xe!==Se||ie!==Le)&&(F.setSize(xe,ie,!1),Se=xe,Le=ie),Qe.position.x=-3+.71*Math.sin(a*.83)+L;let ve=Ve(h),rt=ke(e),ce=Math.sin(Math.PI*ve);for(let l=0;l<X.length;l++){let w=X[l];if(!w)continue;let{frame:d,layers:H,slices:B}=w,b=l===o,W=b?1-ve:-ve,K=W*I,D=Math.abs(W);if(!b&&l!==v||D>.954){d.parent&&A.remove(d);continue}d.parent||A.add(d);let z=(1-g)*.26,j=(b?-.16:.18)*ce,Me=I*(b?1:-1)*.517*ce,E=1-Ve(D*1.04),fe=(l===2?.72:.69)-.185*rt;d.scale.setScalar(fe*E*(.65+g*.35)*(1+.029*M)),d.position.set(Me+L*.041,(l===2?0:-.095)+n*.42+z*.5+j,-1.62*D),d.rotation.set(.28+r+(l===2?.19:.115)*e+z,0,i-.51*K-z,"ZXY");let N=e*(l===0?.386:l===2?.402:.425);for(let u=0;u<4;u++){let C=H[u],x=u-1.5,T=K*(1.34+.16*x)+(1-g)*.58,S=.05*Math.sin(a*2.15+u*1.21),Ue=M*(u%2?.13:-.13);C.rotation.set(e*Ct[u]+Ue,c+e*.23*x+T*2,e*St[u]+.63*T+S*e,"ZXY"),C.position.set(e*(Lt[u]+S*1.64)+K*x*.19+Ue,x*N+e*S+.18*x*D,.076*e*Math.cos(a*1.56+u)),C.updateMatrix()}for(let{mesh:u,poses:C}of B){for(let x=0;x<C.length;x++){let{piece:T,local:S}=C[x];u.setMatrixAt(x,ze.multiplyMatrices(T,S))}u.instanceMatrix.needsUpdate=!0}}let be=.22*M+.19*ce,ye=(1-g)*.68,at=ke(g*1.2),ot=P*.42+ye*.67+.47*I*ce,st=Math.sin(a*1.11),it=Math.cos(a*1.11),ct=Math.sin(a*1.59),ft=Math.cos(a*1.59),lt=Math.sin(a*.96),pt=Math.cos(a*.96),ut=Math.sin(a*1.27),mt=Math.cos(a*1.27),ht=Math.sin(a*.87),dt=Math.cos(a*.87);for(let l=0;l<J.length;l++){let{node:w,x:d,y0:H,scale:B,depth:b,rx:W,ry:K,rz:D,sinPhase:z,dir:j,burstScale:Me}=J[l],E=b+.19*(z*it+j*st),fe=.059*(z*ft+j*ct),N=ot+.232*(z*pt+j*lt),u=.963+fe+.043*e+be*Me+.24*ye,C=d*u-H*N*.34+L*E*.078,x=H*u+d*N*.33-r*E*.36+fe*.56,T=Math.max(Math.abs(C)/_,Math.abs(x))*.95+B*1.1,S=Math.max(1,T*1.025);w.position.set(C*(We?.91:1)/S,x*.941/S,E),w.rotation.set(W+.41*(z*mt+j*ut)+1.2*be,K+.46*(j*dt-z*ht)+ye,D+j*N*1.9+c*.27+P*.95,"ZXY"),w.scale.setScalar(B*(.96+E*.17)*(.91+.14*e)*(1+.11*be)*at/S),w.updateMatrix()}for(let l=0;l<Q.length;l++){let{mesh:w,items:d,relative:H,transparent:B}=Q[l];B&&jt(d);for(let b=0;b<d.length;b++){let W=d[b].matrix;w.setMatrixAt(b,H?ze.multiplyMatrices(W,H):W)}w.instanceMatrix.needsUpdate=!0}return F.render(A,q),!0}return ae.prepare=e=>re(e),ae.pending=e=>V.has(e),ae.dispose=()=>{if(!m.aborted){if(Pe.abort(),Ae?.disconnect(),de(),!f.isContextLost())for(let e of O)e.dispose();O.clear(),F.dispose()}},ae}export{It as view};
