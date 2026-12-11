import * as T from './vendor/three.js'

// The painted surface follows the height of the wheel-thrown profile, including
// the rolled lip. Keep the centre clear for the hand-modelled bear.
function glazeMap(){
  const c=document.createElement('canvas')
  c.width=1536
  c.height=512
  const g=c.getContext('2d')
  let state=21897
  const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const ink=g.createLinearGradient(0,0,0,512)
  ink.addColorStop(0,'#e3f0ef')
  ink.addColorStop(.18,'#fff6e6')
  ink.addColorStop(.68,'#fff9ed')
  ink.addColorStop(1,'#bedada')
  g.fillStyle=ink
  g.fillRect(0,0,1536,512)
  function dot(x,y,r,color){
    g.fillStyle=color
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
  }
  function star(x,y,r,color){
    g.fillStyle=color
    g.beginPath()
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,d=i%2?r*.28:r
      g.lineTo(x+Math.sin(a)*d*.85,y+Math.cos(a)*d)
    }
    g.closePath();g.fill()
  }
  for(let i=0;i<3;i++){
    g.fillStyle=['#b8d5d3','#87b4b2','#477d82'][i]
    g.beginPath();g.moveTo(0,512)
    for(let x=0;x<=1536;x+=4){
      const a=x*Math.PI/768
      g.lineTo(x,394+i*26+Math.sin(4*a+i)*14+Math.cos(6*a-i)*7+rnd()*1.8)
    }
    g.lineTo(1536,512);g.fill()
  }
  for(let i=0;i<34;i++){
    const x=18+44*i+rnd()*12
    if(x<97||x>1439)continue
    const h=35+rnd()*95,y=411+22*rnd()
    g.fillStyle=['#14525c','#477b7d','#316269'][i%3]
    g.fillRect(x-1.6,y-h*.78,3.2,h*.85)
    for(let k=0;k<6;k++){
      const w=h*(.057+k*.027),tip=y-h+k*.145*h
      g.beginPath();g.moveTo(x,tip)
      g.lineTo(x-w,tip+h*.27)
      g.lineTo(x,tip+h*.22)
      g.lineTo(x+w,tip+h*.27)
      g.fill()
    }
  }
  for(let i=0;i<105;i++){
    const x=rnd()*1536,y=40+rnd()*316
    if((x<120||x>1416)&&y>67)continue
    if(i%3===0)star(x,y,6+7*rnd(),i%2?'#c48f45':'#3e7e85')
    else dot(x,y,1+rnd()*2.2,i%2?'#a56b3f':'#649397')
  }
  for(let i=0;i<9400;i++)dot(1536*rnd(),512*rnd(),.2+rnd()**6*1.35,'rgba(87,45,17,'+(.055+rnd()*.38)+')')
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

export function makeMug(root){
  const clay=(color,roughness=.29)=>new T.MeshStandardMaterial({color,roughness})
  const cream=clay(0xffefd7),teal=clay(0x39777a),gold=clay(0xe4ac51,.31)
  gold.metalness=.29
  const painted=clay(0xffffff,.25)
  painted.map=glazeMap()
  const caramel=clay(0xb66b40),oat=clay(0xf1bc81),cocoa=clay(0x693623)
  const dark=clay(0x2d1614,.19),berry=clay(0xa32d35),pink=clay(0xe39077)
  const geomBall=new T.SphereGeometry(1,28,18)
  function put(parent,geometry,mat,x=0,y=0,z=0){
    const m=new T.Mesh(geometry,mat)
    m.position.set(x,y,z)
    m.castShadow=m.receiveShadow=true
    parent.add(m)
    return m
  }
  function ball(parent,mat,x,y,z,rx,ry,rz){
    const m=put(parent,geomBall,mat,x,y,z)
    m.scale.set(rx,ry,rz)
    return m
  }
  function tube(parent,mat,points,r,n=28){
    return put(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),n,r,12,false),mat)
  }
  function wheel(profile,n=88){
    return new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n)
  }
  function ring(mat,radius,y,thickness){
    const m=put(root,new T.TorusGeometry(radius,thickness,10,88),mat,0,y,0)
    m.rotation.x=Math.PI/2
    return m
  }
  const wall=wheel([[0,.058],[.62,.058],[.684,.025],[.697,0],[.766,0],[.788,.027],
    [.799,.09],[.863,.126],[.916,.183],[.952,.255],[.965,.36],[.979,.55],[.991,.86],
    [.994,1.22],[.988,1.54],[.982,1.82],[.988,1.907],[.999,1.955],[.989,1.98],
    [.967,1.994],[.935,1.994],[.91,1.983],[.898,1.955],[.892,1.87],[.895,1.48],
    [.9,1.04],[.893,.66],[.875,.407],[.848,.335],[.798,.28],[.72,.252],[.62,.244],[0,.244]])
  const pos=wall.attributes.position,uv=wall.attributes.uv
  for(let i=0;i<pos.count;i++)uv.setY(i,Math.min(1,pos.getY(i)/2))
  put(root,wall,painted)
  ring(teal,.95,1.953,.052)
  ring(gold,.988,1.884,.0085)
  ring(teal,.778,.039,.018)
  tube(root,teal,[[.903,1.59,0],[1.2,1.685,0],[1.49,1.66,0],[1.68,1.48,0],
    [1.71,1.21,0],[1.61,.91,0],[1.365,.663,0],[1.09,.568,0],[.91,.558,0]],.12,52)
  for(const [x,y] of [[.958,1.616],[.957,.558]])ball(root,teal,x,y,0,.146,.152,.147)
  const bear=new T.Group()
  root.add(bear)
  bear.position.set(-.05,.935,.949)
  bear.rotation.y=-.05
  ball(bear,caramel,0,-.139,.023,.29,.327,.15)
  ball(bear,oat,0,-.17,.145,.186,.198,.047)
  for(const s of [-1,1]){
    ball(bear,caramel,s*.269,.578,.017,.135,.135,.098)
    ball(bear,cocoa,s*.27,.578,.097,.083,.086,.029)
    ball(bear,caramel,s*.28,-.091,.074,.099,.2,.092).rotation.z=s*.48
    ball(bear,caramel,s*.218,-.357,.101,.132,.157,.102).rotation.z=-s*.32
    ball(bear,oat,s*.218,-.362,.196,.08,.096,.028).rotation.z=-s*.32
  }
  ball(bear,caramel,0,.345,.038,.378,.327,.202)
  for(const s of [-1,1]){
    ball(bear,dark,s*.129,.376,.223,.03,.037,.023)
    ball(bear,cream,s*.129-.007,.389,.243,.008,.009,.006)
    ball(bear,pink,s*.223,.282,.196,.049,.024,.014)
  }
  ball(bear,oat,0,.256,.218,.153,.106,.045)
  ball(bear,dark,0,.293,.262,.048,.031,.023)
  tube(bear,dark,[[0,.289,.264],[0,.25,.268],[0,.234,.265]],.006,5)
  tube(bear,dark,[[-.064,.244,.261],[-.038,.226,.261],[0,.234,.265],[.038,.226,.261],[.064,.244,.261]],.006,12)
  for(const s of [-1,1]){
    ball(bear,berry,s*.106,.049,.182,.113,.07,.045).rotation.z=s*.19
    ball(bear,berry,s*.057,-.027,.179,.038,.101,.025).rotation.z=s*.49
  }
  ball(bear,gold,0,.04,.224,.056,.055,.034)
  const drink=new T.Group()
  root.add(drink)
  const pool=put(drink,wheel([[0,-.075],[.9,-.055],[.904,.013],[.896,.022],[.876,.005],[.818,0],[0,0]]),cocoa)
  pool.castShadow=false
  const sweet=wheel([[0,-.085],[.087,-.085],[.106,-.076],[.113,-.058],[.113,.065],[.107,.083],[.09,.092],[0,.092]],24)
  const marshmallows=[]
  const foam=clay(0xe9a46e,.37)
  const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,8,5),foam,38)
  const transform=new T.Object3D()
  for(let i=0;i<bubbles.count;i++){
    const a=2*Math.PI*i/38,r=.796+.037*Math.sin(i*31.95),size=.019+.011*Math.cos(i*17)
    transform.position.set(r*Math.cos(a),.002,r*Math.sin(a))
    transform.scale.set(size,.008,size)
    transform.updateMatrix()
    bubbles.setMatrixAt(i,transform.matrix)
  }
  bubbles.instanceMatrix.needsUpdate=true
  drink.add(bubbles)
  for(const [i,p] of [[-.35,-.3],[.08,-.42],[.43,-.075],[-.281,.17],[.17,.34],[.035,.051]].entries()){
    const m=put(drink,sweet,i===1||i===4?clay(0xffc7ba,.46):cream,p[0],.07,p[1])
    m.rotation.set(.16*Math.sin(i*4),i*1.4,.4*Math.cos(i*2))
    marshmallows.push(m)
  }
  const update=(amount,time)=>{
    drink.visible=amount>.01
    if(!drink.visible)return
    drink.position.y=.292+1.516*amount
    const radius=.941+.059*Math.min(1,amount*5)
    drink.scale.set(radius,1,radius)
    for(const [i,m] of marshmallows.entries()){
      m.position.y=.046+.018*Math.sin(time*1.6+i*1.9)
      m.rotation.z=.35*Math.cos(i*2)+.066*Math.sin(time*1.21+i)
      m.scale.setScalar(.001+.999*T.MathUtils.smoothstep(amount,.41+i*.04,.76+i*.04))
    }
  }
  update(0,0)
  return {update}
}
