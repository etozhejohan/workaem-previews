import * as T from './vendor/three.js';

const PI=Math.PI, turn=2*PI;
function material(color,opts={}) {return new T.MeshStandardMaterial({color,roughness:.55,...opts})}
function mesh(root,shape,finish,x=0,y=0,z=0){
  const item=new T.Mesh(shape,finish);
  item.position.set(x,y,z);
  item.castShadow=item.receiveShadow=true;
  root.add(item);
  return item;
}
function revolve(root,points,finish,segments=96){
  return mesh(root,new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),segments),finish);
}
function texture(w,h,paint){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  let k=4198;
  const rnd=()=>((k=(Math.imul(1664525,k)+1013904223)>>>0)/4294967296);
  paint(c.getContext('2d'),rnd);
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}
function pumpkin(root){
  const wax=texture(768,384,(ctx,rand)=>{
    const g=ctx.createLinearGradient(0,0,0,384);
    g.addColorStop(0,'#ffd583');g.addColorStop(.22,'#f99e47');
    g.addColorStop(.58,'#dc6726');g.addColorStop(.87,'#a84115');g.addColorStop(1,'#763314');
    ctx.fillStyle=g;ctx.fillRect(0,0,768,384);
    for(let i=0;i<32000;i++){
      ctx.fillStyle=rand()>.5?'#fcda991a':'#69270014';
      ctx.fillRect(rand()*768,rand()*384,.7+rand(),.5+rand());
    }
  });
  const shell=new T.SphereGeometry(1,192,60);
  const position=shell.attributes.position;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),cy=position.getY(i);
    const theta=Math.atan2(z,x),r=Math.hypot(x,z);
    const rib=Math.pow((Math.cos(12*theta+.2*cy)+1)*.5,2);
    const radius=1.475*Math.pow(r,.75)*(1-.107*rib+.019*Math.sin(theta*3)*r);
    const sy=.925+.986*cy-(cy>0?.31*Math.exp(-r*r*5.25):-.087*Math.exp(-r*r*7))-.069*rib*r*cy;
    position.setXYZ(i,radius*Math.cos(theta),Math.max(.006,sy),radius*Math.sin(theta));
  }
  shell.computeVertexNormals();
  mesh(root,shell,material(0xffffff,{map:wax,roughness:.38}));
  const twine=material(0xc2863b);
  for(let i=0;i<2;i++){
    const path=new T.CatmullRomCurve3(Array.from({length:61},(_,j)=>{
      const a=turn*j/60, r=.14+.015*Math.cos(a*8);
      return new T.Vector3(r*Math.cos(a),1.656+i*.035+.009*Math.sin(a),r*Math.sin(a));
    }));
    mesh(root,new T.TubeGeometry(path,64,.017,7,false),twine);
  }
  const wick=new T.CatmullRomCurve3([new T.Vector3(0,1.52,0),new T.Vector3(-.013,1.7,0),new T.Vector3(.012,1.82,.012)]);
  mesh(root,new T.TubeGeometry(wick,12,.025,9,false),material(0x302319));
  return 1.8;
}

function woodBowl(root){
  const woodMap=texture(1024,512,(ctx,rnd)=>{
    const pixels=ctx.createImageData(1024,512);
    for(let y=0;y<512;y++)for(let x=0;x<1024;x++){
      const a=x*turn/1024, d=y+15*Math.sin(a*2)+7*Math.sin(6*a-.001*y)+6*Math.sin(a*4+.022*y);
      const grain=.09*Math.sin(.124*d)+.035*Math.cos(1.7*d)+.055*Math.cos(.58*d+4*Math.sin(a*3));
      const knot=Math.sin(.21*d+Math.cos(2*a)*5+.9*Math.cos(.03*d));
      const shade=.96+grain+.04*Math.sin(a*8)-.115*Math.max(0,knot)**10+.106*(rnd()-.5);
      const i=4*(y*1024+x);
      pixels.data[i]=171*shade;pixels.data[i+1]=101*shade;pixels.data[i+2]=52*shade;pixels.data[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
  });
  const wood=material(0xffffff,{map:woodMap,roughness:.44});
  revolve(root,[[0,.01],[.82,.01],[.88,.02],[.93,.055],[.95,.104],[.99,.148],[1.15,.22],[1.28,.315],[1.41,.46],[1.5,.65],[1.55,.873],[1.56,1.02],[1.55,1.058],[1.514,1.08],[1.465,1.083],[1.42,1.06],[1.405,1.003],[1.375,.84],[1.28,.62],[1.15,.46],[0,.46]],wood,144);
  const brass=material(0xffc971,{metalness:.37,roughness:.29});
  for(const [r,h] of [[1.544,.815],[1.551,.855],[.915,.049]]){
    const band=mesh(root,new T.TorusGeometry(r,.008,6,128),brass,0,h);
    band.rotation.x=PI/2;
  }
  const wax=material(0xffebc6,{roughness:.46});
  revolve(root,[[1.395,.88],[1.394,.95],[1.37,.949],[1.325,.934],[.32,.933],[.18,.926],[0,.918]],wax);
  const wick=mesh(root,new T.BoxGeometry(.196,.196,.03),material(0x472611),0,1.016);
  wick.rotation.y=.27;
  // Real radial sections of the dried orange, with a thin pith and rind.
  const mandarin=texture(384,384,(ctx,rnd)=>{
    ctx.translate(192,192);
    ctx.fillStyle='#bd5512';ctx.fillRect(-192,-192,384,384);
    const disc=(r,col)=>{ctx.beginPath();ctx.arc(0,0,r,0,turn);ctx.fillStyle=col;ctx.fill()};
    disc(174,'#ffe5a2');disc(162,'#cd6e17');
    for(let i=0;i<9;i++){
      ctx.rotate(turn/9);
      ctx.beginPath();ctx.moveTo(12,1);ctx.lineTo(162,1);
      ctx.lineWidth=5;ctx.strokeStyle='#ffe2a1';ctx.stroke();
      for(let j=0;j<68;j++){
        const a=.032+rnd()*(turn/9-.064),start=20+rnd()*116;
        ctx.beginPath();ctx.moveTo(start*Math.cos(a),start*Math.sin(a));
        const end=Math.min(157,start+18+rnd()*39);
        ctx.lineTo(end*Math.cos(a+.009),end*Math.sin(a+.009));
        ctx.lineWidth=2+rnd()*3;ctx.strokeStyle=rnd()>.45?'#ffba43c9':'#a6380c8b';ctx.stroke();
      }
    }
    disc(17,'#ffe5a2');
  });
  const fruit=[material(0xc76110),material(0xffffff,{map:mandarin}),material(0xcf751f)];
  for(const [x,z,r,a] of [[-.76,.44,.407,-.1],[-1.004,.012,.303,-.13]]){
    const orange=mesh(root,new T.CylinderGeometry(r,r,.045,48),fruit,x,.978,z);
    orange.rotation.set(a,.42,.089);
  }
  const green=material(0x526232), dark=material(0x36472a),berry=material(0xaa2a1a,{roughness:.3});
  const foliage=new T.SphereGeometry(1,8,6);
  for(const [start,count] of [[.45,12],[3.62,13]]){
    for(let i=0;i<count;i++){
      const a=start+i*.079;
      for(const sign of [-1,1]){
        const r=.967+.081*sign;
        const leaf=mesh(root,foliage,i%3?green:dark,r*Math.cos(a),.966,r*Math.sin(a));
        leaf.scale.set(.146,.022,.037);
        leaf.rotation.set(.02,-a-PI/2+sign*.65,.2*sign);
      }
    }
    const a=start+.41;
    for(let i=0;i<4;i++){
      const r=1.06;
      const item=mesh(root,new T.SphereGeometry(.082,13,9),berry,r*Math.cos(a)+.11*Math.cos(i*1.72),1.003+(i===3?.066:0),r*Math.sin(a)+.11*Math.sin(i*1.72));
      item.scale.y=.94;
    }
  }
  for(const [x,z] of [[.83,-.5],[-.65,-.65]]){
    const anis=material(0x793312);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      const petal=mesh(root,foliage,anis,x+.104*Math.cos(a),.974,z+.104*Math.sin(a));
      petal.scale.set(.114,.036,.047);
      petal.rotation.y=-a;
    }
  }
  return 1.12;
}

export function makeCandle(root,key){
  const y=key==='anastasia'?pumpkin(root):woodBowl(root);
  const light=new T.PointLight(0xff9421,0,3.8,1.45);
  light.position.y=y+.185;root.add(light);
  const halo=texture(96,96,ctx=>{
    const g=ctx.createRadialGradient(48,48,0,48,48,47);
    g.addColorStop(0,'#ffec92f8');g.addColorStop(.26,'#ffae46b0');g.addColorStop(.7,'#ff811321');g.addColorStop(1,'#ff951600');
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  });
  const blur=new T.Sprite(new T.SpriteMaterial({map:halo,transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending}));
  root.add(blur);blur.position.y=y+.19;blur.scale.setScalar(1.46);
  const flame=new T.Group();flame.position.y=y-.025;root.add(flame);
  for(let i=0;i<2;i++){
    const shape=new T.SphereGeometry(1,24,28);
    const coords=shape.attributes.position;
    for(let j=0;j<coords.count;j++){
      const s=(1+coords.getY(j))/2, r=(i ? .15 : .19)*(1-.91*s)**1.37;
      coords.setXYZ(j,coords.getX(j)*r+.03*s*s,s*(i ? .337 : .565),coords.getZ(j)*r);
    }
    const item=mesh(flame,shape,new T.MeshBasicMaterial({color:i?0xfffee6:0xff9a0a,transparent:true,depthWrite:false,opacity:i ? .98 : .75}));
    item.castShadow=item.receiveShadow=false;
    item.renderOrder=i?3:2;
  }
  return {update(amount,t){
    const pulse=.956+.07*Math.sin(9*t)+.041*Math.sin(16.37*t);
    const k=1-amount;
    flame.visible=blur.visible=k>.01;
    flame.scale.set(k,k*pulse,k);
    flame.rotation.z=.125*Math.sin(t*5)+.055*Math.cos(t*9);
    light.intensity=k*pulse*2.35;
    blur.material.opacity=.67*k*pulse;
  }};
}
