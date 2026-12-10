// A standing back tuck viewed from the athlete's right. The floor is y = 0.
export const flipTiming = { takeoff: .295, landing: .659, showcase: .45, durationMs: 2750 };
const { takeoff, landing } = flipTiming;
const radians = Math.PI / 180;
const turn = Math.PI * 2;
const mix = (a,b,u) => a + (b-a)*u;
const limit = u => Math.max(0,Math.min(1,u));
const smooth = u => u*u*(3-2*u);

// Time, hip x, hip height, spine pitch, head pitch, upper arm, forearm,
// shoe pitch, leg tuck and hand-to-shin contact. Angles are in degrees.
const keys = [
  [0,      -2,72,  6,  0,  96, 73,  0,  0,   0],
  [.065,   -2,72,  6,  0,  96, 73,  0,  0,   0],
  [.146,   -8,57, 19,  3, 134,139,  0,  0,   0],
  [.198,  -13,44, 32,  6, 155,164,  0,  0,   0],
  [.220,  -12,45, 28,  5, 135,148,  2,  0,   0],
  [.253,   -5,57, 16,  0,  50, 45, 12,  0,   0],
  [takeoff, 2,79, -3, -5, -63,-70, 37,  0,   0],
  [.308,  2.5,79.7,-3,-5, -72,-77, 40,.002,  0],
  [.323,    2,79, -3, -4, -73,-77, 42, .05,  0],
  [.374,    1,79, 10,  8, -24,-32, 44, .53,.08],
  [.425,    0,78, 23, 24,  30, 93, 28, .98,.94],
  [.455,   -1,78, 25, 30,  45,112, 22,  1,   1],
  [.520,   -3,78, 25, 30,  45,112, 22,  1,   1],
  [.555,   -4,78, 21, 21,  36, 74, 20, .87,.65],
  [.605,   -6,78,  9,  3,  14,-13, 17, .27,.05],
  [.642,   -7,76,  4, -3,  -6,-22, 16,  0,   0],
  [landing,-7,75,  5, -4,  -5,-21, 15,  0,   0],
  [.682,   -9,61, 18,  2,  10,-12,  4,  0,   0],
  [.724,  -13,46, 32,  7,  24, -2,  0,  0,   0],
  [.772,  -11,50, 26,  5,  32,  8,  0,  0,   0],
  [.846,   -6,64, 13,  2,  62, 42,  0,  0,   0],
  [.951,   -2,72,  6,  0,  96, 73,  0,  0,   0],
  [1,      -2,72,  6,  0,  96, 73,  0,  0,   0],
];

// Monotone cubic interpolation lets a limb travel through a key pose with
// continuous velocity and prevents overshoot at the deepest crouch and tuck.
function makeCurve(rows, hipVelocities = []) {
  const tangents = rows.map((row,i) => row.map((_,j) => {
    if (!j || !i || i===rows.length-1) return 0;
    const prev=rows[i-1], next=rows[i+1];
    const h0=row[0]-prev[0], h1=next[0]-row[0];
    const a=(row[j]-prev[j])/h0, b=(next[j]-row[j])/h1;
    if (a*b<=0) return 0;
    const w0=2*h1+h0, w1=h1+2*h0;
    return (w0+w1)/(w0/a+w1/b);
  }));
  // Match the root velocity of the ballistic section when feet leave and
  // regain the floor. A zero tangent here creates an artificial midair push.
  for (const [time,dx,dh] of hipVelocities) {
    const tangent=tangents[rows.findIndex(row=>row[0]===time)];
    tangent[1]=dx; tangent[2]=dh;
  }
  return t => {
    let i=0;
    while (i<rows.length-2 && t>rows[i+1][0]) i++;
    const a=rows[i], b=rows[i+1], h=b[0]-a[0];
    const u=limit((t-a[0])/h), s=u*u, c=s*u;
    return a.slice(1).map((value,k) => (2*c-3*s+1)*value + (c-2*s+u)*h*tangents[i][k+1]
      + (3*s-2*c)*b[k+1] + (c-s)*h*tangents[i+1][k+1]);
  };
}
const sampleForm=makeCurve(keys,[[takeoff,302,1278],[landing,-341,-1351]]);
const sampleTurn=makeCurve([
  [0,0],[.08,.015],[.2,.069],[.32,.174],[.42,.321],[.54,.561],
  [.68,.804],[.82,.938],[.93,.984],[1,1],
]);
function offset(p,x,y) { return [p[0]+x,p[1]+y]; }
function tip(p,a,length) { return offset(p,length*Math.cos(a),length*Math.sin(a)); }
function direction(a,b) { return Math.atan2(b[1]-a[1],b[0]-a[0]); }
function towards(from,to,u) {
  return from + u*Math.atan2(Math.sin(to-from),Math.cos(to-from));
}

// Choose the forward-bending knee/elbow solution while keeping bone lengths.
function bentJoint(root,end,upper,lower) {
  const dx=end[0]-root[0], dy=end[1]-root[1];
  const d=Math.hypot(dx,dy), along=(upper*upper-lower*lower+d*d)/(2*d);
  const normal=Math.sqrt(Math.max(0,upper*upper-along*along));
  return offset(root,(along*dx+normal*dy)/d,(along*dy-normal*dx)/d);
}
function makeSide(hip,shoulder,upper,fore,shoe,tuck,grab,far) {
  hip=offset(hip,far?-2.8:1.5,far?-.5:0);
  shoulder=offset(shoulder,far?-3:1.6,far?.5:0);
  const toeAnchor=[far?7:13,0];
  const shoeAngle=shoe+Math.atan2(6,13);
  const shoeLength=Math.hypot(6,13);
  const planted=tip(toeAnchor,shoeAngle+Math.PI,shoeLength);
  const stanceKnee=bentJoint(hip,planted,36,35);
  const thigh=towards(direction(hip,stanceKnee),(far?-52:-59)*radians,tuck);
  const calf=towards(direction(stanceKnee,planted),(far?85:98)*radians,tuck);
  const knee=tip(hip,thigh,36);
  // Keep the sole exactly in place in both supporting phases.
  const ankle=tuck ? tip(knee,calf,35) : planted;
  const toe=tuck ? tip(ankle,shoeAngle,shoeLength) : toeAnchor;

  const wristTarget=[mix(knee[0],ankle[0],.37)+3,mix(knee[1],ankle[1],.37)-1.5];
  const grabElbow=bentJoint(shoulder,wristTarget,24,22);
  const upperAngle=towards(upper+(far?-4:0)*radians,direction(shoulder,grabElbow),grab);
  const lowerAngle=towards(fore+(far?-5:0)*radians,direction(grabElbow,wristTarget),grab);
  const elbow=tip(shoulder,upperAngle,24), wrist=tip(elbow,lowerAngle,22);
  return {hip,knee,ankle,toe,shoulder,elbow,wrist};
}

function bodyAt(t) {
  const [hipX,height,pitch,gaze,upper,fore,shoe,tuck,grab]=sampleForm(t);
  const hip=[hipX,-height];
  const shoulder=tip(hip,pitch*radians-Math.PI/2,47);
  const headAngle=gaze*radians;
  const neck=tip(shoulder,pitch*radians-Math.PI/2,4.6);
  const head=tip(neck,headAngle-Math.PI/2,11.8);
  const near=makeSide(hip,shoulder,upper*radians,fore*radians,shoe*radians,tuck,grab,false);
  const far=makeSide(hip,shoulder,upper*radians,fore*radians,shoe*radians,tuck,grab,true);
  // Approximate segment mass fractions. Recentering per pose avoids a hollow
  // rotation around the hips as legs and arms fold into the body.
  const center=[0,0];
  function mass(a,b,fraction,weight) {
    center[0]+=mix(a[0],b[0],fraction)*weight;
    center[1]+=mix(a[1],b[1],fraction)*weight;
  }
  mass(hip,shoulder,.52,.49); mass(head,head,0,.08);
  for (const side of [near,far]) {
    mass(side.hip,side.knee,.44,.105); mass(side.knee,side.ankle,.44,.047);
    mass(side.ankle,side.toe,.45,.013); mass(side.shoulder,side.elbow,.45,.027);
    mass(side.elbow,side.wrist,.51,.023);
  }
  return {center,pose:{hip,shoulder,head,headAngle,near,far}};
}
const launchCenter=bodyAt(takeoff).center;
const landingCenter=bodyAt(landing).center;

export function sampleFlip(time) {
  const t=limit(time);
  const {center,pose}=bodyAt(t);
  for (const point of [pose.hip,pose.shoulder,pose.head,...Object.values(pose.near),...Object.values(pose.far)]) {
    point[0]-=center[0]; point[1]-=center[1];
  }
  const u=limit((t-takeoff)/(landing-takeoff));
  const airborne=t>takeoff && t<landing;
  const air=4*u*(1-u);
  const x=airborne ? mix(launchCenter[0],landingCenter[0],u) : center[0];
  const y=airborne ? mix(launchCenter[1],landingCenter[1],u)-102*air : center[1];
  const impact=t<landing || t>landing+.11 ? 0
    : smooth(limit((t-landing)/.017))*(1-smooth(limit((t-landing-.017)/.093)));
  return {pose,x,y,angle:-turn*sampleTurn(u)[0],air,impact};
}
