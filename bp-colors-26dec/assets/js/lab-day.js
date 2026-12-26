(() => {
  'use strict';
  const root = document.querySelector('[data-lab-day]');
  if (!root) return;

  // One fixed landscape across all lighting states. Keep the same treeline and ripples on reload.
  let seed = 59;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const whole = n => Math.round(n);
  const clamp = n => Math.max(0, Math.min(1, n));
  const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');

  function pine(n) {
    const right = [], left = [];
    for (let i = 1; i < 13; i++) {
      const y = i * 6.4, w = (4 + i * 1.26) * (.8 + rand() * .25);
      for (const [side, sign] of [[right, 1], [left, -1]]) {
        const x = w * sign * (.7 + rand() * .4);
        const h = y + rand() * 4;
        side.push(`L${whole(x)} ${whole(h + 3)}l${whole(-x * .35)} -1 1 3L${whole(x * .35)} ${whole(h)}`);
      }
    }
    return `<g id="bd-pine-${n}"><path d="M0 0${left.join('')}L0 73Z M0 0${right.join('')}L0 73Z M0 18L-2 100H2Z"/></g>`;
  }
  const fir = (x, y, h) => `<use href="#bd-pine-${whole(rand() * 2)}" transform="translate(${whole(x)} ${whole(y-h)}) scale(${(h/100).toFixed(2)})"/>`;

  function grove(start, end, count, line, height) {
    return repeat(count, i => {
      const x = start + (end - start) * (i + rand()) / count;
      return fir(x, line(x), height(x) * (.35 + rand() * .65));
    });
  }
  function stars(count, radius) {
    const points = repeat(count, () => {
      const x = whole(rand() * 1200), y = whole(rand() * 220);
      return `M${x} ${y}h.01`;
    });
    return `<path d="${points}" stroke="#fffbea" stroke-width="${radius}" stroke-linecap="round"/>`;
  }
  function glints(count, span, top, depth, width) {
    return repeat(count, i => {
      const t = i / count, x = whole((rand() - .5) * span * (.25 + t)), y = whole(top + depth*t);
      const w = whole((.05 + rand()) * width * (.3 + t));
      return `M${x} ${y}l${w} -1 ${whole(rand() * 6)} 1 -${w} 1Z`;
    });
  }
  const controls = [
    [12, 'День', '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>'],
    [19, 'Закат', '<path d="M2 16h20M6 20h12M7 16a5 5 0 0 1 10 0M12 3v4M2 7l3 3m14 0 3-3"/>'],
    [23, 'Ночь', '<path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11ZM17 3v5m-2.5-2.5h5"/>']
  ];

  root.innerHTML = `<div class="bp-day-view">
    <svg viewBox="0 0 1200 480" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Дом на берегу Байкала. Свет в небе, на воде и в окнах меняется вместе со временем суток.">
      <defs>
        ${repeat(3, pine)}
        <linearGradient id="bd-sky" x2="0" y2="1">
          <stop stop-color="var(--bd-zenith)"/><stop offset=".54" stop-color="var(--bd-middle)"/><stop offset="1" stop-color="var(--bd-air)"/>
        </linearGradient>
        <linearGradient id="bd-lake" x2="0" y2="1">
          <stop stop-color="var(--bd-air)"/><stop offset=".45" stop-color="var(--bd-water)"/><stop offset="1" stop-color="var(--bd-abyss)"/>
        </linearGradient>
        <linearGradient id="bd-slope" x2="0" y2="1">
          <stop stop-color="var(--bd-shadow)"/><stop offset=".96" stop-color="var(--bd-mist)"/>
        </linearGradient>
        <linearGradient id="bd-window" x2="0" y2="1">
          <stop stop-color="var(--bd-glass)"/><stop offset=".75" stop-color="var(--bd-room)"/><stop offset="1" stop-color="var(--bd-shade)"/>
        </linearGradient>
        <linearGradient id="bd-roof" x1="0" y1="0" x2="1" y2=".6">
          <stop stop-color="var(--bd-metal)"/><stop offset="1" stop-color="var(--bd-ink)"/>
        </linearGradient>
        <radialGradient id="bd-halo"><stop stop-color="#fff5a8"/><stop offset=".39" stop-color="#ffd075" stop-opacity=".65"/><stop offset="1" stop-color="#ffa756" stop-opacity="0"/></radialGradient>
        <radialGradient id="bd-haze"><stop stop-color="var(--bd-glow)" stop-opacity=".7"/><stop offset="1" stop-color="var(--bd-glow)" stop-opacity="0"/></radialGradient>
        <radialGradient id="bd-lamp"><stop stop-color="#ffe486"/><stop offset=".22" stop-color="#ff992d" stop-opacity=".64"/><stop offset="1" stop-color="#ff8428" stop-opacity="0"/></radialGradient>
      </defs>

      <rect width="1200" height="316" fill="url(#bd-sky)"/>
      <g opacity="var(--bd-night)">${stars(160,1)}${stars(68,1.7)}
        <path d="M596 58l1 5 5 1-5 1-1 5-1-5-5-1 5-1ZM262 78l1 5 5 1-5 1-1 5-1-5-5-1 5-1ZM814 88l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" fill="#ffffdd"/>
      </g>
      <g data-day-sun>
        <circle r="260" fill="url(#bd-halo)" opacity=".83"/>
        <circle r="47" fill="#fff5bb" opacity=".21"/><circle r="39" fill="#fffee5"/>
      </g>
      <g data-day-moon opacity="var(--bd-night)">
        <circle r="137" fill="url(#bd-haze)" opacity=".5"/>
        <path d="M8 -24A26 26 0 1 0 24 11A24 24 0 0 1 8 -24" fill="#f3fbff"/>
      </g>
      <g fill="var(--bd-cloud)" opacity=".66">
        <path d="M-25 92Q31 76 74 79L124 74Q161 66 204 75L336 95L255 93L276 98L137 91L74 96Z M526 141L587 135L668 124L700 126L747 118L896 120L709 133L718 134Z"/>
        <path d="M346 122L420 124L457 121L518 121L466 126L386 127Z M829 58Q926 41 975 50L1068 45L1220 26V58L1134 66L1061 59L957 69L993 60Z" opacity=".65"/>
        <path d="M290 179L370 173L469 177L399 177Z M441 160L471 160L508 156L574 157L503 161ZM747 88l82-6 55 2-82 5Z"/>
      </g>
      <g id="bd-distance">
        <path fill="var(--bd-far)" d="M0 217L247 170L340 195L380 208L408 202L447 217L482 212L552 186L568 190L621 175L650 184L726 177L835 196L1063 135L1200 192V316H0Z"/>
        <path fill="url(#bd-slope)" d="M0 116L29 98L57 125L90 133L131 112L143 97L170 82L213 125L248 132L293 165L314 154L326 158L346 179L369 181L412 223L455 242L544 232L607 216L670 175L697 168L744 134L782 124L816 91L834 97L842 91L891 121L932 94L980 140L998 132L1026 141L1055 127L1120 175L1200 142V316H0Z"/>
        <path fill="var(--bd-face)" d="M170 82L213 125L248 132L293 165L314 154L326 158L346 179L369 181L412 223L455 242L399 222L353 196L278 185L209 149L173 145L195 132ZM126 118L170 82L116 147L98 150L94 160L58 178Z M816 91L788 146L736 182L714 205L668 215L704 184L663 196L606 221L670 175L697 168L744 134L782 124Z M932 94L902 154L871 162L884 140L841 168L823 161L872 131L891 121Z"/>
        <path fill="var(--bd-snow)" d="M129 114L143 97L170 82L213 125L248 132L269 149L208 130L172 94L176 107L167 102L148 122L156 100ZM683 177L744 134L782 124L816 91L834 97L842 91L869 110L842 100L831 113L816 99L805 126L799 121L761 148L775 133L745 140L720 163L720 154ZM899 118L932 94L950 112L930 101L914 120L919 107Z"/>
        <path fill="var(--bd-mist)" d="M232 206L283 201L366 228L408 247L457 252L506 240L565 236L605 227L632 229L682 218L700 270L380 284Z"/>
        <path fill="var(--bd-ridge)" d="M0 168L120 155L180 182L243 193L283 208L316 214L362 238L411 250L486 276L509 283L580 270L630 253L674 232L732 220L771 191L811 186L889 150L977 174L1200 101V316H0Z"/>
        <ellipse data-day-wash cx="437" cy="219" rx="240" ry="180" fill="url(#bd-haze)"/>
        <path fill="var(--bd-forest)" d="M0 130L128 192L247 228L276 250L362 269L425 289L481 300L556 294L599 282L638 259L761 237L1200 179V316H0Z"/>
        <g fill="var(--bd-forest)">
          ${grove(0,431,72, x=>171 + .31*x, x=>50 - .095*x)}
          ${grove(590,1120,79,x=>287 - .2*(x-590),x=>11+.16*(x-590))}
        </g>
        <path fill="var(--bd-mist)" opacity=".5" d="M0 301L236 296L375 301L466 304L618 301L780 305V316H0Z"/>
        <path fill="var(--bd-forest)" d="M329 316Q351 309 361 311L375 306L397 309L428 316ZM495 316L505 313L543 312L600 304L610 316Z"/>
      </g>
      <path d="M521 129q7-2 11 4 4-6 12-6M554 112q5-1 8 3 2-5 8-4M556 148q4 0 6 3 2-4 6-4" stroke="var(--bd-forest)" fill="none" stroke-width="1.8" stroke-linecap="round" opacity="var(--bd-day)"/>
      <rect y="316" width="1200" height="164" fill="url(#bd-lake)"/>
      <use href="#bd-distance" transform="translate(0 508.76) scale(1 -.61)" opacity=".37"/>
      <g data-day-reflection>
        <ellipse cy="343" rx="139" ry="160" fill="url(#bd-haze)"/>
        <path fill="var(--bd-shine)" d="${glints(63,154,317,161,53)}" opacity=".67"/>
        <path fill="var(--bd-shine)" d="${glints(55,83,317,113,26)}"/>
      </g>
      <path fill="var(--bd-air)" d="M0 316h1200v1H0ZM271 322h113v1H271ZM501 327h129v1H501Z" opacity=".68"/>
      <g id="bd-left" fill="var(--bd-wood)">
        ${grove(-2,287,47,x=>305+.12*x,x=>149-.45*x)}
        <path d="M0 261L42 267L94 286L128 291L171 312L204 312L235 320L298 327L325 334H0Z"/>
        <path d="M0 306L130 320L174 318L202 328L277 335L257 338L300 340H0Z" fill="var(--bd-ink)"/>
      </g>
      <use href="#bd-left" transform="translate(0 547.4) scale(1 -.61)" opacity=".46"/>
      <g id="bd-shore">
        <g fill="var(--bd-wood)">${grove(574,1210,57,x=>335 - .09*(x-565),x=>29+.46*(x-565))}</g>
        <path fill="var(--bd-wood)" d="M560 349L614 310L710 310L860 233L1010 142L1152 198L1200 225V363H580Z"/>
        <g fill="var(--bd-ink)">
          ${grove(814,1208,23,()=>314,x=>150+.25*(x-810))}
          ${fir(627,342,112)}${fir(651,340,156)}${fir(608,346,75)}
          ${fir(895,340,255)}${fir(944,345,193)}
          <path d="M520 364L597 340L694 338L814 299L1011 282L1200 296V365Z"/>
        </g>
        <path d="M512 365L574 343L619 331L726 317L828 333L901 308L1011 291L1202 286V365Z" fill="var(--bd-ground)"/>
        <g>
          <path fill="var(--bd-ink)" d="M650 345V324L727 167L886 309V333L805 345Z"/>
          <path fill="url(#bd-roof)" d="M727 167L807 179L899 315L806 328Z"/>
          <path stroke="var(--bd-ink)" d="${repeat(11, i=>`M${729+i*7.7} ${167+i*1.1}L${808+i*8.6} ${326-i*1.2}`)}" stroke-width="1.8" opacity=".8"/>
          <path d="M808 179L774 173L732 170L721 187L727 165Z" fill="var(--bd-edge)"/>
          <path d="M796 212V164H808V221Z" fill="var(--bd-ink)"/>
          <path d="M796 210V165H799V212Z" fill="var(--bd-metal)"/>
          <path d="M793 162H811V166H793Z" fill="var(--bd-ink)"/>
          <path d="M645 331L727 167L810 331Z" fill="var(--bd-shade)" stroke="var(--bd-ink)" stroke-width="6"/>
          <path d="M659 326L727 188L795 326Z" fill="url(#bd-window)"/>
          <path d="M667 323L701 248L722 200L688 291L694 272L682 324ZM740 225L772 291L748 253Z" fill="var(--bd-air)" opacity=".37"/>
          <path d="M691 307H700V298H742V307H747V317H691ZM694 317H698V323H694ZM741 317H745V323H741ZM777 308L771 300L777 301V297L774 292L779 295L782 291L782 298L787 296L782 308Z M774 309H785L783 323H776Z" fill="var(--bd-shade)"/>
          <g fill="var(--bd-ink)">
            <path d="M706 242H710V326H706ZM725 179H729V326H725ZM744 242H748V326H744ZM682 272H774V278H682ZM686 270H690V326H686ZM763 270H767V326H763Z"/>
            <path d="M717 227H718V242H717ZM712 248L716 241H719L723 248ZM752 278H753V291H752ZM747 298L751 290H754L758 298Z"/>
          </g>
          <g opacity="var(--bd-lit)">
            <ellipse cx="728" cy="275" rx="100" ry="81" fill="url(#bd-lamp)" opacity=".43"/>
            <circle cx="718" cy="249" r="13" fill="url(#bd-lamp)"/><circle cx="753" cy="299" r="16" fill="url(#bd-lamp)"/>
            <path d="M715 249H721M750 299H756" stroke="#fff9cd" stroke-width="2.4"/>
          </g>
          <path d="M639 332L727 164L814 332" fill="none" stroke="var(--bd-ink)" stroke-width="10" stroke-linejoin="round"/>
          <path d="M636 331L726 159L816 330" fill="none" stroke="var(--bd-edge)" stroke-width="2"/>
          <path d="M632 324H814V332H632Z M649 333H790V337H649Z M673 338H747V342H673ZM669 343H751V347H669Z" fill="var(--bd-shade)"/>
          <path d="M632 324H811M641 330H805M648 334H791M675 339H746M669 344H751" stroke="var(--bd-edge)" stroke-width="1.5" opacity=".85"/>
          <path d="M639 324V306H673V324M776 324V306H810V324" stroke="var(--bd-ink)" stroke-width="3" fill="none"/>
          <path stroke="var(--bd-ink)" d="${repeat(6,i=>`M${642+i*6} 306v18M${779+i*6} 306v18`)}"/>
        </g>
        <path d="M550 352V301M965 242V315" stroke="var(--bd-ink)" stroke-width="4"/>
        <path d="M548 303V351" stroke="var(--bd-edge)" stroke-width="1"/>
        <path d="M727 166Q596 300 550 305M801 271Q871 322 967 241" fill="none" stroke="var(--bd-ink)" stroke-width="1.2"/>
        <g opacity="var(--bd-lit)">
          ${repeat(26,i=>{
            const t=(i%13+1)/14, u=1-t;
            const x=whole(i<13?727*u*u+1192*u*t+550*t*t:801*u*u+1742*u*t+967*t*t);
            const y=whole(i<13?166*u*u+600*u*t+305*t*t:271*u*u+644*u*t+241*t*t)+3;
            return `<circle cx="${x}" cy="${y}" r="11" fill="url(#bd-lamp)"/><circle cx="${x}" cy="${y}" r="1.7" fill="#ffffd5"/>`;
          })}
        </g>
        <path fill="var(--bd-ink)" d="M498 365L541 352L550 354L592 344L611 345L624 337L651 342L704 366L769 343L780 344L801 329L831 334L871 320L969 314L1200 331V366H498Z"/>
        <path fill="var(--bd-metal)" d="M508 362L537 354L546 356L519 357ZM557 352L596 343L608 345L584 346ZM611 346L629 337L645 341L627 340ZM798 338L812 329L857 328L813 333Z"/>
        <path fill="var(--bd-ink)" d="M847 334L927 276L969 256L1000 260L1200 222V366H807Z"/>
      </g>
      <use href="#bd-shore" transform="translate(0 581.94) scale(1 -.59)" opacity=".57"/>
      <g opacity="var(--bd-lit)" transform="translate(721 0)">
        <path d="${glints(37,118,374,73,25)}" fill="#ffb751" opacity=".47"/>
      </g>
      <g transform="translate(560 0)">
        <path fill="var(--bd-air)" opacity=".25" d="${glints(154,1330,316,174,79)}"/>
        <path fill="var(--bd-ink)" opacity=".38" d="${glints(98,1380,318,172,78)}"/>
      </g>
      <path d="M611 346H652L586 385H475Z" fill="var(--bd-shade)"/>
      <path d="M475 383H587L652 346H644L583 380H493L618 346H610ZM475 384H587V390H475Z" fill="var(--bd-ink)"/>
      <path d="${repeat(9,i=>`M${607-i*13.8} ${347+i*4}h${40+i*7.2}`)}" stroke="var(--bd-edge)" stroke-width="1.2" opacity=".72"/>
      <path d="M488 370H494V403H488ZM567 370H573V403H567ZM587 347H591V373H587ZM621 347H625V373H621Z" fill="var(--bd-ink)"/>
      <path d="M486 371h9m71 0h8M586 348h6m28 0h6" stroke="var(--bd-edge)" stroke-width="2"/>
      <path d="M475 405H569L637 371L591 374Z" fill="var(--bd-ink)" opacity=".35"/>
      <g fill="var(--bd-ink)">
        ${fir(7,438,458)}${fir(88,431,305)}${fir(154,446,179)}
        ${fir(1021,419,306)}${fir(1141,450,470)}${fir(1192,462,336)}
        <path d="M0 368L56 375L83 389L140 403L236 412L252 433L298 453L418 480H0ZM737 480L829 454L846 430L895 425L969 406L1012 373L1103 361L1200 369V480Z"/>
        <path d="M202 429L258 397L250 421L263 415L267 442ZM854 453L863 409L879 425L894 381L909 391L923 383L915 424Z"/>
      </g>
    </svg>
  </div>
  <div class="bp-day-panel">
    <div class="bp-day-display"><span>Байкал</span><output for="bd-time">19:00</output></div>
    <input id="bd-time" type="range" min="720" max="1380" step="5" value="1140" aria-label="Время суток" aria-valuetext="19:00">
    <div role="group" aria-label="Освещение" class="bp-day-select">
      ${controls.map(([time,label,icon])=>`<button type="button" data-hour="${time}" aria-pressed="${time===19}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>${label}</button>`).join('')}
    </div>
  </div>`;

  // Noon, golden hour, blue hour, night. RGB keyframes keep sun, water and windows in sync.
  const palette = {
    zenith: '4c9fcd 80538b 443467 08142e', middle: '8dcedd f79a71 a05e85 17375e',
    air: 'e0f3db ffdd89 ffaa70 4883a0', water: '4b9daa b47877 755a81 1b4163',
    abyss: '146579 344260 313653 071327', shadow: '4b8199 895074 573f70 1b3356',
    face: '8db8c0 e88a6e 935e85 335984', snow: 'fffce5 ffdbab ffad86 8badd0',
    mist: '95cacc f4a775 b76b74 31527b', far: 'a7d6d7 fabe7c b66d7a 315578',
    cloud: 'fffde7 ffd291 d4807e 254670', ridge: '599696 ac5c61 64436a 1c3455',
    forest: '346d75 6c425c 433654 11233d', wood: '215957 343145 282538 0b1c2b',
    ground: '576742 b07048 674746 1a2734', ink: '102f34 191f30 14192b 040e1c',
    metal: '518080 755365 593e55 274164', shade: '59382c 6b382e 502728 411e24',
    edge: 'f4ce98 ffbe69 ff9e5e a6663a', glass: '70acb6 ffb848 ff9e2f ff7916',
    room: 'd3dac3 ffe583 ffe37e ffde82', shine: 'fffef1 fff6a0 ffc176 a0daff',
    glow: 'fffbd6 ffb948 f55e47 539bdb'
  };
  const tracks = Object.entries(palette).map(([name, swatches]) => [
    '--bd-' + name, swatches.split(' ').map(code=>code.match(/../g).map(c=>parseInt(c,16)))
  ]);
  const slider = root.querySelector('input');
  const label = root.querySelector('output');
  const buttons = root.querySelectorAll('button[data-hour]');
  const svg = root.querySelector('.bp-day-view svg');
  const sun = svg.querySelector('[data-day-sun]');
  const moon = svg.querySelector('[data-day-moon]');
  const glow = svg.querySelector('[data-day-wash]');
  const reflection = svg.querySelector('[data-day-reflection]');
  const position = (node,x,y) => node.setAttribute('transform', `translate(${x} ${y})`);
  let frame, time = 19;
  function show(h) {
    time = h;
    const i = h < 19 ? 0 : h < 20.5 ? 1 : 2;
    const fraction = [clamp((h-12)/7),clamp((h-19)/1.5),clamp((h-20.5)/2.5)];
    const f = fraction[i];
    for (const [name, keys] of tracks) {
      const color = keys[i].map((c,k)=>whole(c+(keys[i+1][k]-c)*f));
      svg.style.setProperty(name, `rgb(${color.join(',')})`);
    }
    const sunset = clamp((h-19)/1.7);
    const night = clamp((h-20)/2);
    const sunX = whole(472-(h-12)*6);
    const moonX = whole(551-(h-20)*13);
    position(sun,sunX,whole(61+105*fraction[0]+187*sunset));
    sun.setAttribute('opacity',1 - sunset);
    position(moon,moonX,whole(218-134*night));
    glow.setAttribute('cx',sunX);
    glow.setAttribute('opacity',.24+fraction[0]*.76-night*.74);
    position(reflection,whole(sunX*(1-night)+moonX*night),0);
    reflection.setAttribute('opacity',.56+.44*fraction[0]-.75*sunset+.46*night);
    svg.style.setProperty('--bd-lit',clamp((h-17)/2.5));
    svg.style.setProperty('--bd-day',1-night);
    svg.style.setProperty('--bd-night',night);
    const minutes = 5*whole(h*12);
    const clock = Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0');
    slider.value = minutes;
    slider.setAttribute('aria-valuetext',clock);
    if (label.value !== clock) label.value = clock;
    const active = h<17 ? 12 : h<20.5 ? 19 : 23;
    buttons.forEach(b=>b.setAttribute('aria-pressed', Number(b.dataset.hour)===active));
  }
  slider.addEventListener('input',()=>{
    cancelAnimationFrame(frame);
    show(Number(slider.value)/60);
  });
  buttons.forEach(button=>button.addEventListener('click',()=>{
    cancelAnimationFrame(frame);
    const target = Number(button.dataset.hour);
    if (document.documentElement.dataset.motion==='less' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      show(target);
      return;
    }
    const initial = time, start = performance.now();
    const update = now => {
      const t = clamp((now-start)/820);
      show(initial+(target-initial)*t*t*(3-2*t));
      if (t<1) frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
  }));
  show(time);
})();
