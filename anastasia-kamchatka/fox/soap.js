import * as T from './vendor/three.js';

// Project one continuous slice through all six sides, as with a cut soap loaf.
// The narrow ivory seams trace the same folds as the larger coloured layers.
function marbling(palette, seed) {
  const c=document.createElement('canvas');
  const w=c.width=448, h=c.height=224;
  const ctx=c.getContext('2d'), pixels=ctx.createImageData(w,h);
  const rgb=palette.map(hex=>[hex>>16,(hex>>8)&255,hex&255]);
  const sin=Math.sin, cos=Math.cos;
  let k=0, random=seed*3777;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w*5.4+seed*3.67, v=y/h*3.2;
    const flow=sin(u*1.6+sin(v*2.7+seed))*.47+cos(u*.83+v*.9)*.35;
    const a=u+.32*sin(3*v+flow*2)+.18*cos(u*3.1-v*1.8);
    const b=v+flow+.09*sin(6.6*a+v*1.5)+.026*sin(14*a-4*v);
    const fold=3.12*b+.54*sin(3.14*a-2*b)+.16*sin(8*a+7*b);
    const cloud=.5+.3*sin(fold)+.13*sin(2.2*fold+a)+.07*sin(8*fold+a*.6);
    const seam=Math.abs(sin(fold*1.28+.5*cos(a*3.4+b)));
    const vein=Math.max(0,1-seam*9)*.65+Math.max(0,1-seam*2)*.24;
    const t=Math.max(0,Math.min(1,cloud));
    random=(Math.imul(random,1664525)+1013904223)>>>0;
    const grain=(random/4294967296-.5)*8;
    for(let i=0;i<3;i++){
      const base=rgb[0][i]+t*(rgb[1][i]-rgb[0][i]);
      pixels.data[k++]=base+(rgb[2][i]-base)*vein+grain;
    }
    pixels.data[k++]=255;
  }
  ctx.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function cutBar(seed) {
  const g=new T.BoxGeometry(2.48,.63,1.58,44,16,30);
  const {position:p,normal:n,uv}=g.attributes;
  const pt=new T.Vector3(), core=new T.Vector3(), dir=new T.Vector3();
  const radius=.106;
  const bounds=new T.Vector3(1.24-radius,.315-radius,.79-radius);
  const low=bounds.clone().multiplyScalar(-1);
  for(let i=0;i<p.count;i++){
    pt.fromBufferAttribute(p,i);
    core.copy(pt).clamp(low,bounds);
    dir.copy(pt).sub(core).normalize();
    const nick=.003*Math.sin(pt.x*13+pt.z*5+seed)*Math.cos(pt.y*10+pt.x*4+pt.z*9);
    pt.copy(core).addScaledVector(dir,radius+nick*(1-Math.abs(dir.y)));
    p.setXYZ(i,pt.x,pt.y,pt.z);
    n.setXYZ(i,dir.x,dir.y,dir.z);
    uv.setXY(i,.5+(pt.x+.32*pt.z)/3.08,.5+(pt.y+.39*pt.z+.047*pt.x)/1.44);
  }
  return g;
}

// A pressed sun above the waterline on the upper bar.
function stamp(bar) {
  const c=document.createElement('canvas');
  c.width=c.height=384;
  const ctx=c.getContext('2d');
  ctx.translate(192,192);
  ctx.lineCap=ctx.lineJoin='round';
  function draw(stroke,offset){
    ctx.save();ctx.translate(0,offset);
    ctx.strokeStyle=stroke;
    ctx.lineWidth=7;
    ctx.beginPath();
    ctx.arc(0,0,161,0,Math.PI*2);ctx.stroke();
    ctx.beginPath();
    ctx.arc(0,5,50,Math.PI,2*Math.PI);
    for(let j=0;j<=8;j++){
      const a=j*Math.PI/8;
      ctx.moveTo(67*Math.cos(a),5-67*Math.sin(a));
      const r=j%2 ? 92 : 113;
      ctx.lineTo(r*Math.cos(a),5-r*Math.sin(a));
    }
    for(let j=0;j<3;j++){
      const y=22+31*j,r=113-j*22;
      ctx.moveTo(-r,y);
      ctx.bezierCurveTo(-r*.36,y-29,r*.34,y+29,r,y);
    }
    ctx.stroke();ctx.restore();
  }
  draw('#f7ffffce',4);draw('#164851af',0);
  const mark=new T.CanvasTexture(c);
  mark.colorSpace=T.SRGBColorSpace;
  mark.anisotropy=4;
  const seal=new T.Mesh(new T.PlaneGeometry(1.22,1.22),new T.MeshStandardMaterial({
    map:mark,transparent:true,depthWrite:false,roughness:.72,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
  }));
  seal.rotation.x=-Math.PI*.5;
  seal.position.y=.316;
  seal.receiveShadow=true;
  bar.add(seal);
}

export function makeSoap(root) {
  const palettes=[
    [0x104741,0x68a386,0xf6ebbf],
    [0xd8a269,0xffefd0,0xfff9eb],
    [0x3089a7,0xbfe9e8,0xfffbea]
  ];
  const bars=palettes.map((palette,i)=>{
    const bar=new T.Mesh(cutBar(i+1),new T.MeshStandardMaterial({
      map:marbling(palette,i+1),roughness:.53,metalness:0
    }));
    bar.castShadow=bar.receiveShadow=true;
    root.add(bar);
    if(i===2)stamp(bar);
    return bar;
  });
  const yaw=[-.2,.17,-.11], shift=[.02,-.06,.035];
  function update(amount,time){
    for(let i=0;i<3;i++){
      const bar=bars[i];
      const bob=Math.sin(time*1.88+1.4*i);
      bar.position.set(shift[i]+amount*.06*Math.sin(i*2.7+time*.7),
        .315+i*.637+amount*(.07+i*.354+.026*bob),.035*(i-1));
      bar.rotation.set(amount*(i-1)*.055,yaw[i]+amount*((i===1 ? .26 : -.11)+.09*Math.sin(time*.74+i)),
        amount*.026*Math.sin(time*1.32+i));
    }
  }
  update(0,0);
  return {update};
}
