// Lamp #1. The profiles are traced by hand from the front of the studio's #473.
// The shell is cut while building its latitude strips, without runtime booleans.
const {sin,cos,PI,asin,exp,abs,hypot,min,max}=Math
const tau=2*PI

function outlines() {
  const left=[[-21.45,7.85],[-20.2,8.35],[-18.4,8.55],[-14.5,8.08],
    [-9,7.12],[-5.65,6.65],[-4.82,6.97],[-4.05,8.25],[-3.9,7.83],
    [-4.08,6.64],[-4.76,5.84],[-5.56,5.65]]
  for(let i=0;i<=31;i++){
    const a=.43-i*4.04/31
    left.push([-12.55+7.86*cos(a),1.8+7.68*sin(a)])
  }
  left.push([-18.64,8.08],[-20.1,7.96])
  const right=Array.from({length:42},(_,i)=>{
    const a=tau*i/42+.028
    return [10.84+8.77*cos(a)+.38*sin(a),6.12+8.5*sin(a)]
  })
  const nostrilA=[[-.42,-3.04],[-.08,-3.68],[.14,-5.65],[-.04,-6.69],
    [-.48,-7.12],[-.95,-6.86],[-1.19,-5.78],[-.95,-4.24]]
  const nostrilB=[[1.66,-3.05],[2.67,-3.57],[3.86,-4.91],[4.32,-5.89],
    [4.23,-6.7],[3.72,-6.86],[2.91,-6.24],[2.21,-4.82]]
  // Left corner is higher than the right. Stitches share the cut's boundary.
  const smile=[[-26.65,-4.1],[-25.93,-4.77],[-24.83,-7.4],[-23.05,-9.41],
    [-22.35,-7.39],[-21.97,-7.67],[-22.19,-10.51],[-20.5,-12.49],
    [-19.49,-13.1],[-19.58,-11.2],[-19.01,-11.61],[-18.39,-14.11],
    [-15.95,-16.03],[-15.98,-14.39],[-15.29,-14.77],[-14.86,-16.52],
    [-12.6,-18.04],[-11.47,-18.35],[-10.86,-16.87],[-10.38,-17.07],
    [-10.54,-18.87],[-7.6,-19.76],[-4.72,-19.79],[-4.99,-17.79],
    [-4.55,-17.2],[-4.06,-17.66],[-3.71,-19.56],[-.03,-18.82],
    [3.51,-19.4],[4.15,-17.42],[4.56,-17.71],[4.48,-19.61],
    [7.85,-19.77],[8.95,-18.01],[9.4,-18.28],[9.19,-19.69],
    [12.87,-19.39],[15.81,-18.53],[15.47,-16.67],[16.21,-15.99],
    [16.69,-16.64],[16.66,-18.22],[19.63,-16.79],[20.76,-15.88],
    [20.51,-14.27],[21.03,-13.99],[21.47,-15.04],[24.52,-12.14],
    [24.36,-13.26],[21.56,-16.2],[21.69,-17.75],[21.33,-17.62],
    [20.8,-16.98],[16.79,-19.42],[16.94,-20.56],[16.35,-20.19],
    [16.06,-19.68],[12.72,-20.96],[9.11,-21.57],[9.57,-22.92],
    [9.18,-23.32],[8.46,-22.57],[8.11,-21.6],[3.77,-21.96],
    [3.22,-23.44],[2.86,-23.32],[2.76,-22.01],[-.17,-22.31],
    [-3.61,-22.05],[-4.01,-23.37],[-4.48,-23.21],[-4.56,-21.94],
    [-8.65,-21.3],[-11.14,-20.34],[-12.02,-21.66],[-12.33,-21.12],
    [-12.28,-19.79],[-15.26,-17.83],[-15.43,-19.17],[-16.11,-18.83],
    [-16.23,-17.24],[-19.15,-15.15],[-19.73,-15.95],[-19.92,-15.54],
    [-19.94,-14.37],[-22.84,-11.4],[-23.59,-12.27],[-23.76,-11.5],
    [-23.65,-10.32],[-25.68,-7.48]]
  return [left,right,nostrilA,nostrilB,smile]
}

// Ten broad lobes, with shallow grooves that converge in a dimple at each end.
function skin(u,v,body){
  const c=cos(v),t=sin(v),a=5*(u+.009*t),b=sin(a)
  const base=.024+b*b,curve=base**.33,s=1.35*(1.008-curve)
  const radius=37.5+2.35*t*t-3.85*s,dimple=6.55*exp(-13.5*c*c)
  const height=32.55-dimple-2.35*s*c
  const r=c*radius,x=sin(u),z=cos(u),p=[r*x,height*t,r*z]
  if(!body)return p
  // Analytic derivatives keep highlights smooth on narrow strips beside cuts.
  const su=-4.455*b*cos(a)*curve/base,sv=.009*c*su
  const ru=-3.85*c*su,rv=-t*radius+c*(4.7*t*c-3.85*sv)
  const yu=-2.35*t*c*su,yv=c*height-t*(27*dimple*c*t+2.35*(sv*c-s*t))
  const radial=r*yv,tangent=yu*rv-ru*yv,vertical=-r*rv
  const length=hypot(radial,tangent,vertical)
  const n=abs(c)<1e-6?[0,Math.sign(t),0]:
    [(radial*x+tangent*z)/length,vertical/length,(radial*z-tangent*x)/length]
  const shade=(1-.31*s*s)*(1-.56*exp(-r*r/45))
  return body.vertex(p,shade,shade*(1-.18*s),shade,n)
}
function buffer(T){
  const points=[],indices=[],normals=[],colors=[]
  function vertex(p,r,g,b,n){
    points.push(p[0],p[1],p[2])
    colors.push(r,g,b)
    if(n)normals.push(n[0],n[1],n[2])
    return colors.length/3-1
  }
  function build(material,name){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(indices)
    if(normals.length)geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    else if(!material.isMeshBasicMaterial)geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,material)
    mesh.name=name
    mesh.position.y=-4.15
    return mesh
  }
  return {vertex,indices,build}
}

function shell(T,mat,group) {
  const body=buffer(T),walls=buffer(T)
  const levels=new Set(Array.from({length:85},(_,i)=>PI*(i/84-.5)))
  const edges=[]
  for(const path of outlines()){
    const nodes=path.map(([x,y])=>{
      const v=asin(y/32.55)
      const u=asin(x/(cos(v)*(36.59+2.35*sin(v)**2)))
      levels.add(v)
      return {u,v}
    })
    nodes.forEach((start,i)=>{
      const end=nodes[(i+1)%nodes.length]
      if(start.v===end.v)return
      const [a,b]=start.v<end.v?[start,end]:[end,start]
      edges.push({a,b,at:v=>v===a.v?a.u:v===b.v?b.u:a.u+(b.u-a.u)*(v-a.v)/(b.v-a.v)})
    })
  }
  const rows=[...levels].sort((a,b)=>a-b)
  const count=10*Math.floor(3160/rows.length)
  const longitudes=Array.from({length:count+1},(_,i)=>{
    const a=tau*(i/count-.5)
    return a-.028*sin(10*a)
  })
  const ring=v=>{
    const cuts=edges.filter(e=>e.a.v<=v&&e.b.v>=v).map(e=>e.at(v))
    const angles=[...new Set(longitudes.concat(cuts))].sort((a,b)=>a-b)
    return angles.map(u=>({idx:skin(u,v,body),u}))
  }
  // Each pair of rings has a consistent order of cuts. Include tangencies in
  // both rings so the two sides of each cusp meet at the very same vertex.
  const bridge=(low,high)=>{
    let i=0,j=0
    while(i+1<low.length||j+1<high.length){
      const a=low[i],b=high[j]
      if(j+1===high.length || i+1<low.length && low[i+1].u-b.u<high[j+1].u-a.u){
        body.indices.push(a.idx,low[++i].idx,b.idx)
      }else body.indices.push(a.idx,high[++j].idx,b.idx)
    }
  }
  // Warm inner edges taper to a darker outer lip. The inside of the lantern is
  // self-lit so it also reads correctly in viewers without a point light.
  function reveal(a,b){
    const first=walls.vertex(a,.28,.022,.001)
    walls.vertex(b,.28,.022,.001)
    for(const scale of [.987,.924,.887]){
      for(const p of [a,b]){
        const k=max(0,min(1,.41-p[1]/45))
        const c=scale===.987?[.67,.092,.003]:scale===.924?[1,.21+.21*k,.014]:[1,.49+.24*k,.065]
        walls.vertex([p[0]*scale,p[1]*scale,p[2]*scale],...c)
      }
    }
    for(let i=first;i<first+6;i+=2)walls.indices.push(i,i+1,i+2,i+1,i+3,i+2)
  }
  let low=ring(rows[0])
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],mid=(a+b)/2,high=ring(b)
    const cut=edges.filter(e=>e.a.v<mid&&e.b.v>mid).sort((x,y)=>x.at(mid)-y.at(mid))
    let lo=-PI,hi=-PI
    for(let j=0;j<=cut.length;j+=2){
      const left=cut[j],right=cut[j+1]
      const endL=left?left.at(a):PI,endH=left?left.at(b):PI
      bridge(low.filter(p=>p.u>=lo&&p.u<=endL),high.filter(p=>p.u>=hi&&p.u<=endH))
      if(!left)break
      lo=right.at(a);hi=right.at(b)
      reveal(skin(endH,b),skin(endL,a))
      reveal(skin(lo,a),skin(hi,b))
    }
    low=high
  }
  const enamel=mat.clone()
  enamel.vertexColors=true
  enamel.roughness=.42
  enamel.metalness=.035
  group.add(body.build(enamel,'Плафон с резными прорезями'))
  glow(walls)
  group.add(walls.build(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),'Срезы плафона и тёплый свет мини-лампы'))
}

function glow(bowl){
  const nx=100,ny=43
  for(let j=0;j<=ny;j++){
    const v=PI*(j/ny-.5),y=sin(v)
    for(let i=0;i<=nx;i++){
      const u=tau*i/nx,x=sin(u)*cos(v),z=cos(u)*cos(v)
      const light=exp(-3.4*((y+.63)**2+.43*x*x+.063*(1+z)))
      const k=bowl.vertex(skin(u,v).map(x=>.946*x),1,.096+.77*light+.07*(1-y),.005+.28*light**2)
      if(i&&j)bowl.indices.push(k-nx-2,k-1,k,k-nx-2,k,k-nx-1)
    }
  }
}

function stem(T){
  const stalk=buffer(T),n=80
  const rings=[
    [23,7.1],[25.4,6.95],[26.1,6.18],[26.71,5.42],[27.73,4.95],[30.4,4.76],
    [34.5,4.59],[37.16,4.54],[37.53,4.41],[37.67,4.12],[37.67,3.55],[37.53,2],[37.5,0]
  ]
  rings.forEach(([h,r],j)=>{
    const t=(h-23)/14.66
    for(let i=0;i<n;i++){
      const u=tau*i/n,b=cos(8*u+.22*t)
      const f=r*(1+.064*b+.019*sin(5*u))
      const p=[f*sin(u)+.85*t*t,h-.041*f*sin(u)+.027*b*r,f*cos(u)-.45*t]
      const l=(.92+.135*b)*(j>=9?1.58:1)*(.35+.65*min(1,(h-23)/6))
      const k=stalk.vertex(p,.029*l,.118*l,.023*l)
      if(j){
        const m=i?k-1:k+n-1
        stalk.indices.push(m-n,k-n,m,k-n,k,m)
      }
    }
  })
  return stalk.build(new T.MeshStandardMaterial({vertexColors:true,roughness:.52}),'Рифлёная плодоножка')
}

export function createPiece(T,mat){
  const lamp=new T.Group()
  lamp.name='Светильник-тыква №1'
  shell(T,mat,lamp)
  lamp.add(stem(T))
  return lamp
}
