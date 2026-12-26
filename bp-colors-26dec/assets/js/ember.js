/*
 * BlackPromt — фон «тление» и искры.
 * Один фрагментный шейдер на WebGL2 в половинном разрешении. Тепло тянется за курсором,
 * вспыхивает быстро и остывает медленно. Вне экрана и в скрытой вкладке не рисуется.
 */
(function () {
  'use strict';

  var VERT = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    '#version 300 es',
    'precision highp float;',
    'out vec4 o;',
    'uniform vec2 uRes; uniform float uT; uniform float uHeat; uniform float uScroll; uniform float uPx; uniform int uMode;',
    'uniform vec3 uBg; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;',
    'uniform vec3 uTrail[8];', // x, y, сила
    'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float trail(vec2 q,float asp,float r){float s=0.;for(int i=0;i<8;i++){vec3 k=uTrail[i];s+=k.z*smoothstep(r,0.,distance(q,vec2(k.x*asp,k.y)));}return s;}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/uRes; float asp=uRes.x/uRes.y; vec2 q=vec2(uv.x*asp,uv.y);',
    ' vec3 c=uBg; float fade=1.-uScroll*.6;',
    ' if(uMode==1){',                       // «Шёлк»: тонкие светящиеся ленты
    '  float t=uT*.10; float tr=trail(q,asp,.5); vec3 col=vec3(0.);',
    '  for(int i=0;i<6;i++){ float f=float(i); float x=q.x*(.85+f*.11);',
    '   float y=.44+.17*sin(x*1.2+t*(1.+f*.19)+f*1.9)+.06*sin(x*3.0-t*1.6+f*.8)+(f-2.5)*.075+tr*.035*sin(f*2.1+t*4.);',
    '   float d=abs(uv.y-y);',
    '   float core=.0022/(d+.0022); float halo=.045/(d+.10);',
    '   float w=.5+.5*sin(x*.8+t*1.3+f*1.1);',
    '   vec3 lc=mix(uC3,uC1,.5+.5*sin(f*1.4+x*.6+t*.6));',
    '   col+=lc*(core*.62+halo*.11)*(.35+.65*w);',
    '  }',
    '  float m=smoothstep(-.15,.8,uv.x)*(1.-.25*uv.y);',
    '  c+=col*m*(.62+uHeat*.7+tr*.55)*fade;',
    '  c+=uC2*smoothstep(1.1,0.,distance(q,vec2(asp*.82,.30)))*.10*fade;',
    ' } else if(uMode==2){',                // «Сетка»: точки, которые нагреваются волнами и под курсором
    '  float cell=30.*uPx; vec2 g=gl_FragCoord.xy/cell; vec2 id=floor(g); vec2 f=fract(g)-.5;',
    '  vec2 cq=(id+.5)*cell/uRes; vec2 ca=vec2(cq.x*asp,cq.y); float t=uT*.22;',
    '  float wave=.5+.5*sin(ca.x*3.0+ca.y*2.2-t*1.5+n(id*.31+t*.25)*3.2);',
    '  float pool=smoothstep(1.25,0.,distance(ca,vec2(asp*.76,.44)));',
    '  float tr=trail(ca,asp,.36);',
    '  float heat=clamp(wave*wave*pool*1.05+tr*.75+uHeat*.4*wave,0.,1.);',
    '  float tw=step(.985,n(id*1.7+floor(uT*1.4)))*.6;',
    '  heat=clamp(heat+tw*pool,0.,1.);',
    '  float r=mix(.05,.25,heat); float d=length(f);',
    '  float dotm=smoothstep(r,r-.07,d);',
    '  vec3 dc=mix(uC3*.5,mix(uC2,uC1,.45),heat);',
    '  float lm=mix(.3,1.,smoothstep(.18,.62,uv.x));',
    '  c=mix(c,dc,dotm*(.13+.87*heat)*lm*fade);',
    '  c+=uC2*pool*.06*fade;',
    ' } else if(uMode==4){',                // «Горизонт»: светящийся горизонт, бегущая сетка-пол и поднимающиеся искры
    '  float hor=.245; vec2 sc=vec2(asp*.72,hor); float sd=distance(q,sc); float tr=trail(q,asp,.4); vec3 col=vec3(0.);',
    '  col+=mix(uC3,uC2,exp(-sd*2.4))*exp(-sd*1.9)*.50;',
    '  col+=uC1*exp(-sd*7.)*.45;',
    '  col+=mix(uC2,uC1,.5)*exp(-abs(uv.y-hor)*90.)*.55*smoothstep(1.5,0.,abs(q.x-sc.x));',
    '  if(uv.y<hor){ float z=hor-uv.y; float dp=.16/z; float x=(q.x-sc.x)*dp*1.35; float yy=dp+uT*.42;',
    '   float gx=abs(fract(x)-.5), gy=abs(fract(yy)-.5); float w=.02+dp*.014;',
    '   float l=1.-smoothstep(0.,w,min(gx,gy)); float ff=exp(-dp*.20)*smoothstep(0.,.03,z);',
    '   float pulse=.6+.4*sin(yy*.9-uT*1.2);',
    '   col+=mix(uC3,uC2,.35+.65*exp(-abs(q.x-sc.x)*1.2))*l*ff*(.85+tr*.9+uHeat*.6)*pulse;',
    '   col+=uC3*exp(-dp*.5)*.05;',
    '  } else {',
    '   for(int i=0;i<3;i++){ float fi=float(i); float scl=9.+fi*8.; vec2 g=q*scl+vec2(fi*3.7,-uT*(.06+fi*.05)*scl*.35);',
    '    vec2 id=floor(g); vec2 f=fract(g)-.5; float rn=h(id+fi*17.); vec2 off=(vec2(h(id+3.1),h(id+7.7))-.5)*.7;',
    '    float d=length(f-off); float star=smoothstep(.05-fi*.012,0.,d)*step(.90,rn)*(.45+.55*sin(uT*(1.2+rn*2.)+rn*40.));',
    '    col+=mix(uC1,vec3(1.),.35)*star*(.55-fi*.14); }',
    '   float aur=n(vec2(q.x*1.4+uT*.05,uT*.07))*smoothstep(hor,hor+.5,uv.y)*smoothstep(1.,.55,uv.y);',
    '   col+=uC3*aur*.10+uC2*tr*.10;',
    '  }',
    '  c+=col*fade;',
    ' } else {',                             // «Круги»: тёплое ядро и расходящиеся кольца
    '  vec2 cen=vec2(asp*.76,.42); float d=distance(q,cen); float t=uT*.16; float tr=trail(q,asp,.42);',
    '  float orb=exp(-d*2.4);',
    '  float wob=n(q*3.+vec2(t,-t))*.08;',
    '  float ph=(d+wob)*8.-t*2.2; float rr=abs(fract(ph)-.5);',
    '  float rings=smoothstep(.055,0.,rr)*exp(-d*1.55);',
    '  float fine=smoothstep(.02,0.,abs(fract(ph*4.)-.5))*exp(-d*3.2)*.35;',
    '  vec3 col=mix(uC3,uC1,clamp(orb*1.4,0.,1.));',
    '  c+=col*(orb*.5+rings*.42+fine+tr*.16+uHeat*orb*.5)*fade;',
    ' }',
    ' float e=0.;',
    ' c+=uC1*e*fade;',
    ' o=vec4(c,1.);',
    '}'
  ].join('\n');

  function hexToRgb(hex) {
    hex = String(hex || '').trim().replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(hex, 16);
    if (isNaN(n)) return [0.04, 0.05, 0.07];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function Ember(canvas, opts) {
    this.canvas = canvas; this.opts = opts || {};
    this.gl = null; this.running = false; this.visible = true; this.t0 = performance.now(); this.last = 0;
    this.heat = 0; this.scroll = 0; this.hold = false;
    this.trail = []; for (var i = 0; i < 8; i++) this.trail.push([0.8, 0.2, 0]);
    this.head = 0; this.pointer = null; this.lastDrop = 0;
    this.fpsCap = this.opts.fps || 60; this.scale = this.opts.scale || 0.5; this.mode = this.opts.mode || 1;
    this._frame = this.frame.bind(this);
  }

  Ember.prototype.init = function () {
    var gl;
    try { gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' }); } catch (e) { gl = null; }
    if (!gl) return false;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return false;
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.gl = gl; this.u = {};
    ['uRes', 'uT', 'uHeat', 'uScroll', 'uPx', 'uMode', 'uBg', 'uC1', 'uC2', 'uC3', 'uTrail'].forEach(function (n) { this.u[n] = gl.getUniformLocation(pr, n); }, this);
    var self = this;
    this.canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.running = false; });
    this.colors(); this.resize();
    return true;
  };

  Ember.prototype.colors = function () {
    if (!this.gl) return;
    var cs = getComputedStyle(document.documentElement), gl = this.gl, u = this.u;
    function set(loc, name) { var c = hexToRgb(cs.getPropertyValue(name)); gl.uniform3f(loc, c[0], c[1], c[2]); }
    set(u.uBg, '--bg0'); set(u.uC1, '--g1'); set(u.uC2, '--g2'); set(u.uC3, '--g3');
    if (!this.running) this.draw(performance.now());
  };

  Ember.prototype.resize = function () {
    if (!this.gl) return;
    var r = this.canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2) * (this.mode === 2 ? Math.max(this.scale, 0.8) : this.scale);
    var w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
    // ограничиваем число пикселей: стоимость шейдера растёт вместе с ним
    var max = (this.opts.maxPixels || 520000) * (this.mode === 2 ? 3 : 1), k = Math.min(1, Math.sqrt(max / (w * h)));
    w = Math.round(w * k); h = Math.round(h * k);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.gl.viewport(0, 0, w, h); this.gl.uniform2f(this.u.uRes, w, h);
    this.gl.uniform1f(this.u.uPx, w / Math.max(1, r.width)); this.gl.uniform1i(this.u.uMode, this.mode);
    this.rect = r;
    if (!this.running) this.draw(performance.now());
  };

  Ember.prototype.point = function (clientX, clientY) {
    var r = this.rect || this.canvas.getBoundingClientRect();
    this.pointer = [(clientX - r.left) / r.width, 1 - (clientY - r.top) / r.height];
  };

  Ember.prototype.draw = function (now) {
    var gl = this.gl; if (!gl) return;
    var flat = new Float32Array(24);
    for (var i = 0; i < 8; i++) { flat[i * 3] = this.trail[i][0]; flat[i * 3 + 1] = this.trail[i][1]; flat[i * 3 + 2] = this.trail[i][2]; }
    gl.uniform3fv(this.u.uTrail, flat);
    gl.uniform1f(this.u.uT, (now - this.t0) / 1000);
    gl.uniform1f(this.u.uHeat, this.heat);
    gl.uniform1f(this.u.uScroll, this.scroll);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  Ember.prototype.frame = function (now) {
    if (!this.running) return;
    requestAnimationFrame(this._frame);
    if (!this.visible) return;
    var dt = now - this.last; if (dt < 1000 / this.fpsCap - 1) return;
    this.last = now; var s = Math.min(dt, 80) / 1000;
    // остывание: медленное
    for (var i = 0; i < 8; i++) this.trail[i][2] *= Math.pow(0.42, s);
    this.heat += ((this.hold ? 1 : 0) - this.heat) * (this.hold ? 1 - Math.pow(0.02, s) : 1 - Math.pow(0.55, s));
    // нагрев: быстрый
    if (this.pointer && now - this.lastDrop > 70) {
      var cur = this.trail[this.head], p = this.pointer;
      var moved = Math.hypot(p[0] - cur[0], p[1] - cur[1]);
      if (moved > 0.035 || this.hold) { this.head = (this.head + 1) % 8; this.trail[this.head] = [p[0], p[1], this.hold ? 1 : 0.62]; }
      else cur[2] = Math.min(1, cur[2] + 0.5 * s);
      this.lastDrop = now;
    }
    this.draw(now);
  };

  Ember.prototype.setMode = function (m) { this.mode = m; this.resize(); if (!this.running) this.draw(performance.now()); };
  Ember.prototype.start = function () { if (this.running || !this.gl) return; this.running = true; this.last = 0; requestAnimationFrame(this._frame); };
  Ember.prototype.stop = function () { this.running = false; if (this.gl) this.draw(performance.now()); };

  /* Искры на обычном 2D-канвасе: летят вверх, пока зажата кнопка мыши или палец. */
  function Sparks(canvas) { this.c = canvas; this.x = canvas.getContext('2d'); this.items = []; this.running = false; this.color = '#F6B24D'; this.color2 = '#F8DFA4'; this._f = this.frame.bind(this); }
  Sparks.prototype.resize = function () {
    var r = this.c.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    this.c.width = Math.round(r.width * d); this.c.height = Math.round(r.height * d); this.d = d; this.rect = r;
  };
  Sparks.prototype.emit = function (cx, cy, n) {
    var r = this.rect || this.c.getBoundingClientRect();
    for (var i = 0; i < n && this.items.length < 260; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5, sp = 60 + Math.random() * 240;
      this.items.push({ x: cx - r.left, y: cy - r.top, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.7 + Math.random() * 1.3, s: 0.8 + Math.random() * 2 });
    }
    if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(this._f); }
  };
  Sparks.prototype.frame = function (now) {
    var x = this.x, d = this.d || 1, dt = Math.min(now - this.last, 50) / 1000; this.last = now;
    x.clearRect(0, 0, this.c.width, this.c.height);
    x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    for (var i = this.items.length - 1; i >= 0; i--) {
      var p = this.items[i]; p.life += dt; if (p.life > p.max) { this.items.splice(i, 1); continue; }
      p.vy -= 60 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt;
      var k = 1 - p.life / p.max;   // тонкий штрих вместо кружка: выглядит как искра от металла, а не блёстка
      x.globalAlpha = Math.min(1, k * 1.3); x.strokeStyle = k > 0.55 ? this.color2 : this.color; x.lineWidth = Math.max(0.6, p.s * 0.55 * k) * d;
      x.beginPath(); x.moveTo(p.x * d, p.y * d); x.lineTo((p.x - p.vx * 0.04) * d, (p.y - p.vy * 0.04) * d); x.stroke();
    }
    x.globalAlpha = 1;
    if (this.items.length) requestAnimationFrame(this._f); else { this.running = false; x.clearRect(0, 0, this.c.width, this.c.height); }
  };

  window.BPEmber = { Ember: Ember, Sparks: Sparks };
})();
