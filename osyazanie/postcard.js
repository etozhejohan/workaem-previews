// Only the blank landscapes are shared. Each greeting is drawn on its own canvas.
const backgrounds = new Map();
const serif = '"Cormorant Garamond", Georgia, serif';
const sans = '"Manrope", sans-serif';
const sample = 'Подарок Мастерская Аа Bb';

function paper() {
  const canvas = document.createElement('canvas');
  canvas.width = 1500;
  canvas.height = 1000;
  return canvas;
}

function noise(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function star(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    ctx.quadraticCurveTo(x, y, x + dx * radius, y + dy * radius);
  }
  ctx.fill();
}

function postmark(ctx) {
  ctx.save();
  ctx.translate(1275, 831);
  ctx.rotate(-.16);
  ctx.beginPath();
  ctx.arc(0, 0, 136, 0, Math.PI * 2);
  ctx.fillStyle = '#fbf5e6';
  ctx.fill();
  const gold = ctx.createLinearGradient(-105, -106, 90, 90);
  gold.addColorStop(0, '#9e712e');
  gold.addColorStop(.34, '#d6a84f');
  gold.addColorStop(.56, '#986d2d');
  gold.addColorStop(.81, '#c39243');
  gold.addColorStop(1, '#906427');
  ctx.strokeStyle = ctx.fillStyle = gold;
  ctx.lineCap = ctx.lineJoin = 'round';
  const ring = (radius, weight) => {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 2 * Math.PI);
    ctx.lineWidth = weight;
    ctx.stroke();
  };
  ring(130, 4);
  ring(121, 1.5);
  ring(81, 2);
  function inscription(text, radius, step, sign) {
    ctx.font = '700 21px ' + sans;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    Array.from(text).forEach((letter, i) => {
      ctx.save();
      ctx.rotate((i - (text.length - 1) / 2) * step * sign);
      ctx.fillText(letter, 0, -radius * sign);
      ctx.restore();
    });
  }
  inscription('САРАТОВ', 102, .29, 1);
  inscription('РОССИЯ', 101, .31, -1);
  star(ctx, -102, 3, 12);
  star(ctx, 102, 3, 12);
  ctx.lineWidth = 3.5;
  ctx.save();ctx.translate(-66,-35);ctx.scale(1.6,1.6);ctx.lineWidth=2;ctx.stroke(new Path2D('M16 16Q35 13 55 16L53 29Q52 36 43 37H29Q19 37 18 30Z M55 19C69 12 71 32 54 31 M11 39Q32 44 62 39 M31 12C26 8 36 6 30 2 M40 12C35 8 45 6 39 2 M36 32C34 30 26 25 30 22Q32 20 36 24Q40 20 42 22C46 25 38 30 36 32Z M67 3V13M62 8H72 M10 8V14M7 11H13'));ctx.restore();
  ctx.lineWidth = 2.5;
  for (let k = -1; k <= 1; k++) {
    const y = k * 15;
    ctx.beginPath();
    ctx.moveTo(-384, y);
    for (let x = -384; x < -150; x += 78) {
      ctx.bezierCurveTo(x + 32, y - 25, x + 47, y + 25, x + 78, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function texture(ctx, winter) {
  const rnd = noise(8245);
  ctx.fillStyle = winter ? '#f5f5ec' : '#f9f2df';
  ctx.fillRect(0, 0, 1500, 1000);
  // A small tile keeps paper grain consistent across previews and downloads.
  const tile = document.createElement('canvas');
  tile.width = tile.height = 160;
  const ink = tile.getContext('2d');
  for (let i = 0; i < 8500; i++) {
    ink.fillStyle = rnd() > .65 ? '#fff9' : '#93693012';
    ink.fillRect(rnd() * 160, rnd() * 160, rnd() * 2.2, rnd() * 1.5);
  }
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(0, 0, 1500, 1000);
}

function snow(ctx) {
  const random = noise(858);
  const haze = ctx.createLinearGradient(0, 30, 0, 740);
  haze.addColorStop(0, 'rgba(25,70,114,.72)');
  haze.addColorStop(.58, 'rgba(67,121,161,.15)');
  haze.addColorStop(1, 'rgba(74,114,141,.30)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, 1500, 760);
  for (let i = 0; i < 360; i++) {
    const x = random() * 1500, y = random() * 750;
    if (x < 755 && y > 115 && y < 650) continue;
    const r = 1 + random() ** 3 * 5;
    ctx.fillStyle = `rgba(244,251,255,${.2 + random() * .65})`;
    if (i % 19 === 0) star(ctx, x, y, 10 + r);
    else {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
}

async function landscape(winter) {
  const image = new Image();
  image.src = new URL('./assets/hero.webp', import.meta.url).href;
  await image.decode();
  const blank = paper();
  const ctx = blank.getContext('2d');
  texture(ctx, winter);
  ctx.save();
  // Clip the picture with a torn lower edge, keeping the cream frame intact.
  ctx.beginPath();
  ctx.moveTo(32, 32);
  ctx.lineTo(1468, 32);
  const rnd = noise(208);
  for (let x = 1468; x > 32; x -= 1 + rnd() * 5) {
    ctx.lineTo(x, 731 + 10 * Math.sin(x / 151) + 5 * Math.sin(x / 37) + rnd() * 8);
  }
  ctx.lineTo(32, 741);
  ctx.closePath();
  ctx.clip();
  const w = 736 * image.naturalWidth / image.naturalHeight;
  ctx.drawImage(image, 1500 - w, 32, w, 736);
  const shade = ctx.createLinearGradient(32, 0, 987, 0);
  shade.addColorStop(0, 'rgba(3,27,34,.48)');
  shade.addColorStop(.52, 'rgba(3,30,35,.54)');
  shade.addColorStop(1, 'rgba(3,27,34,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1500, 760);
  if (winter) snow(ctx);
  ctx.restore();

  ctx.fillStyle = winter ? '#d3effc' : '#ffe3ad';
  star(ctx, 130, 118, 24);
  star(ctx, 151, 101, 9);
  ctx.font = '700 23px ' + sans;
  ctx.letterSpacing = '5px';
  ctx.fillText('САРАТОВ', 182, 127);
  ctx.letterSpacing = '0px';
  postmark(ctx);
  return blank;
}

function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  // Keep short Russian prepositions and conjunctions attached to the next word.
  const grouped = text.replace(/(^| )([авикосуя]) (?=\S)/giu, '$1$2\u00a0');
  for (const word of grouped.split(' ')) {
    const joined = line ? line + ' ' + word : word;
    if (ctx.measureText(joined).width <= maxWidth) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    if (ctx.measureText(word).width <= maxWidth) continue;
    // Break an unusually long word only between whole graphemes.
    const parts = typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter('ru').segment(word), part => part.segment)
      : Array.from(word);
    line = '';
    for (const char of parts) {
      if (line && ctx.measureText(line + char).width > maxWidth) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function fit(ctx, text, width, height, max, style) {
  for (let size = max; size >= 20; size -= 2) {
    const font = `${style} ${size}px ${serif}`;
    ctx.font = font;
    const lines = wrap(ctx, text, width);
    const leading = Math.ceil(size * 1.08);
    if (leading * lines.length <= height || size === 20) {
      return { font, lines, leading, height: leading * lines.length };
    }
  }
}

const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();

export async function makePostcard({ message, recipient, theme, brand }) {
  const winter = theme === 'winter';
  await Promise.all(['600 60px ' + serif, 'italic 600 60px ' + serif, '700 23px ' + sans]
    .map(font => document.fonts.load(font, sample)));
  if (!backgrounds.has(winter)) {
    backgrounds.set(winter, landscape(winter).catch(error => {
      backgrounds.delete(winter);
      throw error;
    }));
  }
  const canvas = paper();
  const ctx = canvas.getContext('2d');
  ctx.drawImage(await backgrounds.get(winter), 0, 0);
  const name = fit(ctx, clean(recipient), 635, 151, 88, 'italic 600');
  const gap = name.lines.length ? 18 : 0;
  const wish = fit(ctx, clean(message), 644, 469 - name.height - gap, 80, '600');
  let y = 410 - (name.height + gap + wish.height) / 2;
  function write(block, color) {
    ctx.font = block.font;
    ctx.fillStyle = color;
    for (const line of block.lines) {
      ctx.fillText(line, 107, y + .8 * block.leading);
      y += block.leading;
    }
  }
  ctx.shadowColor = '#00151b70';
  ctx.shadowBlur = 7;
  write(name, winter ? '#bce6fa' : '#ffd28f');
  y += gap;
  write(wish, '#fffaf0');
  ctx.shadowBlur = 0;
  ctx.fillStyle = winter ? '#193957' : '#173e3f';
  ctx.font = 'italic 600 46px ' + serif;
  ctx.fillText('С теплом от', 106, 841);
  ctx.font = '600 78px ' + serif;
  ctx.fillText(clean(brand) || 'Мастерская', 106, 926, 735);
  return canvas;
}
