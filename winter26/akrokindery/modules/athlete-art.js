// All geometry is in the rig's side-view coordinates. Position and timing belong to the stage.
const paint = {
  color: {
    edge: '#322722', face: '#f2b48a', faceLight: '#ffd0a2', faceShade: '#c98267',
    rearSkin: '#bf8164', hair: '#f3d48f', hairShade: '#c69a55', hairLight: '#fff0bd',
    jersey: '#ff6738', jerseyShade: '#b63e28', jerseyLight: '#ffab70', crest: '#fff0cf',
    rearJersey: '#bb452d', pants: '#47515a', rearPants: '#313b43', pantShadow: '#303a42',
    stripe: '#dce4d9', rearStripe: '#82928c', shoe: '#f1efdf', shoeBack: '#acb5ab',
    sole: '#d1d6c9', tread: '#39454b', brow: '#805e3b',
  },
  ghost: {
    edge: '#745346', face: '#bc8867', faceLight: '#cfa383', faceShade: '#9e7058',
    rearSkin: '#96715c', hair: '#d1b281', hairShade: '#ae8b63', hairLight: '#e1c79b',
    jersey: '#ad7356', jerseyShade: '#845741', jerseyLight: '#c18e6c', crest: '#d3ac83',
    rearJersey: '#976448', pants: '#816b5e', rearPants: '#716159', pantShadow: '#6f6159',
    stripe: '#bc9c7d', rearStripe: '#9d826e', shoe: '#bfa487', shoeBack: '#9d816c',
    sole: '#b89576', tread: '#785e53', brow: '#896a50',
  },
};

const paths = Object.fromEntries(Object.entries({
  torso: 'M-8.6 2.8 C-10.1-3.1-9.4-10.8-11.2-18.2 C-13.6-26.2-14.9-35.8-10.9-41 C-8.3-44.4-4.9-45.5-.7-46.1 C1.7-45.9 6.5-45.2 9.2-41.8 C13.1-36.5 13.9-31.2 12.4-25.3 C11.1-19.7 8.3-14.2 8.5-8 L9.5 1.9 Q1.6 4.1-8.6 2.8Z',
  sidePanel: 'M-10.3-39.5 Q-12.1-31.3-7.9-24 C-6.7-21.4-4.5-19-4.8-14.8 L-5.7-4.7 Q-5.9-.3-7.1 1.8 L-8.5 1.8 Q-9.7-8.9-11.6-17.8 Q-14.8-30.7-10.3-39.5Z',
  jerseyLight: 'M-7.9-41.9 Q-3.9-45.4.4-44.6 Q5.6-43.9 7.6-41.2 Q2.2-43.6-1.6-42.6 L-7.9-40.5Z',
  jerseyFold: 'M-5.4-6.5 Q-.4-7.2 3.9-11.5 Q1.5-7.6-2.8-5.9Z M3.1-2 L7.8-4.2 L5.3-2.1Z',
  collar: 'M-2.9-44.9 Q.7-43.7 3.8-43.8 Q5.2-44 5.7-44.6',
  crest: 'M7-35.6 L10.4-36.4 L9.4-34.8 L6.2-34.1Z',
  waist: 'M-8.2-.8 Q.4.9 9.2-.6 L9.6 3.4 Q4.7 6.8-2 6.1 Q-6.6 6.1-8.8 4.1Z',
  face: 'M-7-8.6 C-4.9-12.3 1.1-12.9 5-10.3 Q8.1-8.3 8-4.2 Q7.8-2.4 8.7-.8 L10.6 2.4 Q10.8 3.1 9.7 3.6 L8.3 3.9 L8.4 5.1 L7.9 6.1 Q8.5 7.6 7.4 9.1 Q6.5 10.9 4.7 11 L.1 9.8 Q-1.9 9-3.5 7.3 L-6.8 5 Q-9.5 3.8-9.6.1 Q-10-4.9-7-8.6Z',
  jaw: 'M-4.8 3.6 Q-2.6 6.1.1 7.9 Q4.2 10.3 7.7 8.4 Q6.5 11 4.6 11 L.1 9.8 Q-3.3 8.1-5.3 5.7Z',
  temple: 'M3.3-8.6 Q6.7-7.5 6.9-4.7 L4.9-5.1Z',
  hair: 'M-8.9 3.4 Q-10.3 1.1-10.3-2.9 Q-10.5-5.6-10.3-7 L-11.3-6.2 Q-10.9-9.1-8.7-10.4 Q-7.5-12-5.7-12.5 L-7.6-13.4 Q-4.8-14.9-1.4-14.4 Q1.7-15.6 4.7-14.5 Q8.9-13.5 11-10.8 L9-10.5 Q10.5-8.7 9.9-7.5 Q7.7-8.5 6.8-8.4 Q4.3-8.1 2.4-8.6 L3-7.5 Q.6-7.3-1.8-8 Q-2-5.3-4.3-3.8 L-4.9.4 L-6.4 1.7 L-6.9 3.4 L-7.3 5.2Z',
  hairShade: 'M-9.7-6.5 Q-8.3-8.2-6.3-9.4 Q-3.8-10.3-.1-9.9 Q2.2-9.3 4.3-10.1 Q3.3-8.6 1.8-8.3 L2.9-7.6 Q.7-7.4-1.8-8 Q-2-5.3-4.4-3.6 L-5 .5 L-6.7 2 L-7.3 4.7 Q-9.6 2.3-9.8-.5 Q-7.8-3.3-7.8-5.1Z',
  hairLight: 'M-8.1-10.3 Q-4.9-13.3-.7-13.3 Q3-13.8 6.8-12 Q3.1-12.7 0-12 Q-4.1-11.8-6.8-9.4Z M1.9-11.3 Q5.3-12.2 8.3-10.1 Q5.5-10.9 2.8-10.4Z',
  ear: 'M-3.2-.1 Q-4-2.6-5.7-1.6 Q-7-1-6.2 1.2 Q-5.3 3.7-3.8 2.8',
  earLine: 'M-5.2-.2 Q-3.8-.9-4.3 1.5',
  brow: 'M3.2-3.8 Q5-4.6 7.3-3.7 L7.1-3 Q5.1-3.6 3.4-3.1Z',
  eye: 'M4.6-1.9 Q5.8-2.4 7.3-1.8 M7.2 6.1 L8.1 5.9',
  pupil: 'M6.5-2.1 Q7-1.9 6.8-1 Q6.5-.55 6.2-1.1 Q5.9-1.6 6.2-2Z',
  hand: 'M-1.3-1.9 Q1.4-2.7 3.6-2 L6.9-1 Q8.3-.3 7.5.5 L3.6.4 Q5.5 2.3 4.1 2.6 L.3 1.6 L-1.3 1.7Z',
  shoe: 'M-4.3-.3 Q-3.4-2.6-1.2-2.3 L2.1-1.5 L3.7-2.8 Q5.3-3 6.6-.9 L10.4 1.3 Q11.9 2.2 14.8 2.5 Q16.9 3 17.2 4.9 Q15.4 6.4 11.6 6.3 L-4.6 6 Q-5.7 4.1-5.2 2.4Z',
  shoePanel: 'M-4.5 1 Q-2.4-.2-.3 1.1 L2 2.9 L5.7.6 L7.7 1.7 L1.6 4.5 L-2.4 1.9 L-4.9 3.4Z',
  sole: 'M-4.8 4.7 Q4.1 5.7 9.6 5 Q14.5 5.3 17.1 4.2 L17.3 5.7 Q14.4 6.8 10.4 6.55 L-4.9 6.3Z',
}).map(([name, path]) => [name, new Path2D(path)]));

function shape(ctx, key, fill, outline, weight = .62) {
  ctx.fillStyle = fill;
  ctx.fill(paths[key]);
  if (outline) line(ctx, paths[key], outline, weight);
}

function line(ctx, path, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

function vector(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const distance = Math.hypot(dx, dy) || 1;
  return [dx / distance, dy / distance];
}

function along(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function offset(p, axis, distance) {
  return [p[0] - axis[1] * distance, p[1] + axis[0] * distance];
}

// Draw a single flowing outline over both bones; the joint lies inside the fabric or skin.
function limb(ctx, start, bend, end, widths, fill, outline) {
  const upper = vector(start, bend), lower = vector(bend, end);
  const middle = vector([0, 0], [upper[0] + lower[0], upper[1] + lower[1]]);
  const [base, muscle, joint, bulge, tip] = widths;
  const path = new Path2D();
  path.moveTo(...offset(start, upper, base));
  path.bezierCurveTo(...offset(along(start,bend,.28),upper,muscle),
    ...offset(along(start,bend,.77),upper,joint+.75), ...offset(bend,middle,joint));
  path.bezierCurveTo(...offset(along(bend,end,.21),lower,bulge),
    ...offset(along(bend,end,.73),lower,tip+.85), ...offset(end,lower,tip));
  path.quadraticCurveTo(end[0]+lower[0]*2,end[1]+lower[1]*2,...offset(end,lower,-tip));
  path.bezierCurveTo(...offset(along(bend,end,.72),lower,-tip-.7),
    ...offset(along(bend,end,.25),lower,-bulge*.85), ...offset(bend,middle,-joint));
  path.bezierCurveTo(...offset(along(start,bend,.76),upper,-joint),
    ...offset(along(start,bend,.25),upper,-muscle*.92), ...offset(start,upper,-base));
  path.quadraticCurveTo(start[0]-upper[0]*base*.8,start[1]-upper[1]*base*.8,...offset(start,upper,base));
  path.closePath();
  ctx.fillStyle=fill; ctx.fill(path); line(ctx,path,outline,.72);
}

function leg(ctx, side, colors, rear) {
  const {hip,knee,ankle,toe}=side;
  limb(ctx,hip,knee,ankle,[7.1,10.6,4.9,6.6,3],rear ? colors.rearPants : colors.pants,colors.edge);
  const upper=vector(hip,knee), lower=vector(knee,ankle);
  const stripe=new Path2D();
  stripe.moveTo(...offset(along(hip,knee,.16),upper,5.6));
  stripe.quadraticCurveTo(...offset(along(hip,knee,.5),upper,5.1),...offset(along(hip,knee,.78),upper,2.5));
  line(ctx,stripe,rear ? colors.rearStripe : colors.stripe,1.8);
  const seam=new Path2D();
  seam.moveTo(...offset(along(knee,ankle,.17),lower,3.8));
  seam.quadraticCurveTo(...offset(along(knee,ankle,.58),lower,3.6),...offset(along(knee,ankle,.83),lower,2.1));
  line(ctx,seam,colors.pantShadow,1.2);
  const dx=toe[0]-ankle[0],dy=toe[1]-ankle[1];
  ctx.save();
  ctx.translate(...ankle);
  ctx.rotate(Math.atan2(dy,dx)-Math.atan2(6.3,17.1));
  const size=Math.hypot(dx,dy)/18.22;
  ctx.scale(size,size);
  shape(ctx,'shoe',rear ? colors.shoeBack : colors.shoe,colors.edge);
  shape(ctx,'shoePanel',rear ? colors.tread : colors.jerseyShade);
  shape(ctx,'sole',colors.sole,colors.tread,.4);
  ctx.restore();
}

function arm(ctx, side, colors, rear) {
  const {shoulder,elbow,wrist}=side;
  const cuff=along(shoulder,elbow,.43);
  const axis=vector(shoulder,elbow);
  limb(ctx,cuff,elbow,wrist,[4.1,4.4,2.85,4.2,2.05],rear ? colors.rearSkin : colors.face,colors.edge);
  const sleeve=new Path2D();
  sleeve.moveTo(...offset(shoulder,axis,5.9));
  sleeve.quadraticCurveTo(...offset(along(shoulder,cuff,.48),axis,7.1),...offset(cuff,axis,5.4));
  sleeve.quadraticCurveTo(cuff[0]+axis[0]*1.7,cuff[1]+axis[1]*1.7,...offset(cuff,axis,-4.9));
  sleeve.quadraticCurveTo(...offset(along(shoulder,cuff,.36),axis,-6.8),...offset(shoulder,axis,-6.1));
  sleeve.quadraticCurveTo(shoulder[0]-axis[0]*9.7,shoulder[1]-axis[1]*9.7,...offset(shoulder,axis,5.9));
  ctx.fillStyle=rear ? colors.rearJersey : colors.jersey;ctx.fill(sleeve);line(ctx,sleeve,colors.edge,.7);
  const hem=new Path2D();
  hem.moveTo(...offset(along(shoulder,cuff,.83),axis,4));
  hem.lineTo(...offset(along(shoulder,cuff,.91),axis,-3.9));
  line(ctx,hem,colors.jerseyLight,1);
  ctx.save();
  ctx.translate(...wrist);
  ctx.rotate(Math.atan2(wrist[1]-elbow[1],wrist[0]-elbow[0]));
  shape(ctx,'hand',rear ? colors.rearSkin : colors.faceLight,colors.edge,.56);
  ctx.restore();
}

function torso(ctx, pose, colors) {
  const {hip, shoulder, head, headAngle}=pose;
  const dx=shoulder[0]-hip[0],dy=shoulder[1]-hip[1];
  const chinBase=[head[0]-Math.sin(headAngle)*5, head[1]+Math.cos(headAngle)*5];
  ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(...shoulder);ctx.lineTo(...chinBase);
  ctx.strokeStyle=colors.faceShade;ctx.lineWidth=8.5;ctx.stroke();
  ctx.save();ctx.translate(...hip);ctx.rotate(Math.atan2(dx,-dy));ctx.scale(1,Math.hypot(dx,dy)/43);
  shape(ctx,'waist',colors.pantShadow,colors.edge);
  shape(ctx,'torso',colors.jersey,colors.edge,.8);
  shape(ctx,'sidePanel',colors.jerseyShade);
  shape(ctx,'jerseyLight',colors.jerseyLight);
  shape(ctx,'jerseyFold',colors.jerseyShade);
  shape(ctx,'crest',colors.crest);
  line(ctx,paths.collar,colors.jerseyShade,1.6);
  ctx.restore();
  ctx.save();ctx.translate(...head);ctx.rotate(headAngle);
  shape(ctx,'face',colors.face,colors.edge,.64);
  shape(ctx,'jaw',colors.faceShade);
  shape(ctx,'temple',colors.faceLight);
  shape(ctx,'hair',colors.hair,colors.edge,.65);
  shape(ctx,'hairShade',colors.hairShade);
  shape(ctx,'hairLight',colors.hairLight);
  shape(ctx,'ear',colors.face,colors.faceShade,.58);
  line(ctx,paths.earLine,colors.faceShade,.58);
  shape(ctx,'brow',colors.brow);
  line(ctx,paths.eye,colors.edge,.58);
  shape(ctx,'pupil',colors.edge);
  ctx.restore();
}

export function drawAthlete(ctx, pose, theme = 'color') {
  const colors=theme === 'ghost' ? paint.ghost : paint.color;
  ctx.save();
  ctx.lineJoin='round';
  ctx.lineCap='round';
  arm(ctx,pose.far,colors,true);
  leg(ctx,pose.far,colors,true);
  torso(ctx,pose,colors);
  leg(ctx,pose.near,colors,false);
  arm(ctx,pose.near,colors,false);
  ctx.restore();
}
