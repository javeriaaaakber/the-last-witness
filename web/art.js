/* All drawings in the game. Colour sits a little off the ink line on purpose, like a quick watercolour. */
const INK = "#43243c";

const FILTERS = `
<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>
  <filter id="ink" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6"/>
  </filter>
  <filter id="wash" x="-15%" y="-15%" width="130%" height="130%">
    <feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="3" seed="11" result="edge"/>
    <feDisplacementMap in="SourceGraphic" in2="edge" scale="7" result="shape"/>
    <feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="4" seed="3" result="pools"/>
    <feColorMatrix in="pools" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.5 -.48" result="light"/>
    <feComposite in="light" in2="shape" operator="in" result="bloom"/>
    <feMerge><feMergeNode in="shape"/><feMergeNode in="bloom"/></feMerge>
  </filter>
</defs></svg>`;

const line = (d, w = 1.5, extra = "") => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const blot = (d, color, extra = "") => `<path d="${d}" fill="${color}" ${extra}/>`;

function face({ skin, blush, lips, brow = INK, eyes = INK }) {
  return {
    wash: blot("M50 66c0-19 9-26 21-26s21 7 21 26c0 21-9 37-21 37S50 87 50 66z", skin) +
      blot("M63 98h16l3 22-11 9-11-9z", skin) +
      `<circle cx="58" cy="80" r="6.500" fill="${blush}" opacity=".6"/><circle cx="85" cy="80" r="6.500" fill="${blush}" opacity=".6"/>`,
    ink: line("M50 62c-1 23 8 41 21 41s22-18 21-41") + line("M63 101l-1 15M80 101l1 15", 1.3) +
      `<path d="M55 63q6-4 11-1M77 62q6-3 11 1" fill="none" stroke="${brow}" stroke-width="2" stroke-linecap="round"/>` +
      line("M55 71q5-5 11 0M77 71q5-5 11 0", 1.7) + line("M55 71l-3-2M88 71l3-2", 1.3) +
      `<circle cx="61" cy="71.500" r="2.500" fill="${eyes}"/><circle cx="82" cy="71.500" r="2.500" fill="${eyes}"/>` +
      line("M72 73q-2 8-3 11 2 2 5 1", 1.1) +
      blot("M64 92q4-3 7-1 4-2 8 1-4 5-8 5t-7-5z", lips) + line("M64 92q7 2 15 0", 1),
  };
}

const flower = (x, y, size, petals, color, heart, missing = 0) => {
  let out = "";
  for (let i = missing; i < petals; i++) {
    out += `<ellipse cx="0" cy="${-size * 0.62}" rx="${size * 0.3}" ry="${size * 0.52}" fill="${color}" transform="rotate(${(360 / petals) * i})"/>`;
  }
  return `<g transform="translate(${x} ${y})">${out}<circle r="${size * 0.24}" fill="${heart}"/></g>`;
};

const PEOPLE = {
  mara() {
    const f = face({ skin: "#f0c3a6", blush: "#ee8f8f", lips: "#b3123f" });
    return { back: "#f6cdd6",
      wash: flower(24, 40, 21, 7, "#e2738f", "#f4d35e") + flower(121, 98, 15, 7, "#e2738f", "#f4d35e") +
        `<circle cx="71" cy="25" r="14" fill="#a5492f"/>` + blot("M46 66c-5-28 8-37 26-37s30 11 25 38c-3-12-11-19-25-21-14 2-22 8-26 20z", "#a5492f") +
        f.wash + blot("M18 162c1-29 19-38 41-44l12 15 13-15c22 6 40 15 41 44z", "#8f1d44"),
      ink: f.ink + line("M47 66c-5-26 7-37 25-37s30 11 25 37M71 46c-13 2-21 8-24 20M71 46c14 2 22 9 26 20") +
        line("M60 21c2-12 24-11 24 3 0 10-14 15-22 8M66 22q7-5 12 2") + line("M59 118l12 15 13-15M59 118c-22 6-39 14-41 42M84 118c22 6 40 14 41 42") +
        `<g fill="#fff" stroke="${INK}" stroke-width="1"><circle cx="49" cy="84" r="3"/><circle cx="93" cy="84" r="3"/></g>` };
  },
  theo() {
    const f = face({ skin: "#c98f68", blush: "#c96a58", lips: "#a5564a", brow: "#2b1a1c" });
    return { back: "#cfe0f3",
      wash: flower(118, 38, 20, 11, "#4f7ac7", "#2f3f7d") + flower(20, 104, 16, 11, "#4f7ac7", "#2f3f7d") + f.wash +
        blot("M46 62c-10-9-4-23 6-24 2-11 14-14 21-9 9-5 19 0 20 9 10 2 13 16 4 25-3-8-7-12-12-13-6 3-13 2-17-1-5 4-10 4-14 1-4 3-6 6-8 12z", "#38242a") +
        blot("M16 162c2-30 22-38 45-43l10 10 11-10c23 5 41 13 43 43z", "#6e93ad") + blot("M48 134h46v28H48z", "#e8dcc6"),
      ink: f.ink + line("M46 62c-10-9-4-23 6-24 2-11 14-14 21-9 9-5 19 0 20 9 10 2 13 16 4 25M55 44q4-6 9-1M70 38q6-5 9 2M84 46q5-3 7 3") +
        line("M61 119l10 10 11-10M61 119c-23 5-43 12-45 41M82 119c23 5 41 12 43 41M48 160v-26h46v26M56 134l-3-14M86 134l4-14") +
        line("M55 117c5 15 28 15 33 0", 2.4) + `<circle cx="71" cy="129" r="6" fill="#fff" stroke="${INK}" stroke-width="1.500"/><circle cx="71" cy="129" r="3" fill="#d6284a"/>` };
  },
  selene() {
    const f = face({ skin: "#f6dccb", blush: "#eaa5ae", lips: "#c2456a" });
    return { back: "#e3d6f0",
      wash: flower(22, 46, 22, 6, "#fff", "#f1c84b") + flower(120, 110, 17, 6, "#fff", "#f1c84b") +
        blot("M42 98c-6-44 5-66 29-66s36 22 30 66l-11 3V62H52v39z", "#2c2333") + f.wash + blot("M49 62c0-16 8-25 22-25s23 9 23 25z", "#2c2333") +
        blot("M22 162c0-27 16-34 37-40l1-14h23l1 14c21 6 37 13 37 40z", "#a58cc4"),
      ink: f.ink + line("M42 98c-6-44 5-66 29-66s36 22 30 66l-9 3M42 98l10 3M49 62h45") +
        line("M60 108h23M59 122c-21 6-37 12-37 38M84 122c21 6 37 12 37 38M60 108l-1 14q12 7 25 0l-1-14") +
        `<g fill="#ffffff55" stroke="${INK}" stroke-width="1.800"><circle cx="60" cy="72" r="9"/><circle cx="83" cy="72" r="9"/><path d="M69 71q3-2 5 0" fill="none"/></g>` };
  },
  hana() {
    const f = face({ skin: "#e3ac80", blush: "#e08263", lips: "#cc5f57" });
    return { back: "#f8e9ae",
      wash: flower(22, 98, 19, 10, "#fff", "#eda722") + flower(119, 40, 17, 10, "#fff", "#eda722") +
        blot("M45 70c-8 16-4 34 0 44 8-3 9-12 7-20zM97 70c8 16 4 34 0 44-8-3-9-12-7-20z", "#5a3324") + f.wash +
        blot("M46 60c-2-20 9-31 25-31s28 11 26 31c-14-11-37-11-51 0z", "#d6455b") + blot("M95 52l17-8-4 12 7 8-19-4z", "#d6455b") +
        blot("M16 162c2-30 22-38 45-43l10 9 11-9c23 5 41 13 43 43z", "#fff4ec") + blot("M46 162v-28h50v28zM50 134l3-15h7l-1 15zM84 134l-1-15h7l3 15z", "#5b82b5"),
      ink: f.ink + line("M46 60c-2-20 9-31 25-31s28 11 26 31c-14-11-37-11-51 0zM95 52l17-8-4 12 7 8-19-4") +
        `<g fill="#fff"><circle cx="58" cy="44" r="2"/><circle cx="70" cy="37" r="2"/><circle cx="83" cy="43" r="2"/><circle cx="69" cy="47" r="2"/><circle cx="104" cy="53" r="1.500"/></g>` +
        line("M45 70c-8 16-4 34 0 44 8-3 9-12 7-20M97 70c8 16 4 34 0 44-8-3-9-12-7-20M42 96q5 3 9 0M91 96q5 3 9 0") +
        line("M61 119c-23 5-43 12-45 41M82 119c23 5 41 12 43 41M46 160v-26h50v26M50 134l4-16M93 134l-4-16M62 144h18v10H62z") };
  },
};

function portrait(id) {
  const { back, wash, ink } = PEOPLE[id]();
  return `<svg viewBox="0 0 142 162" aria-hidden="true"><rect width="142" height="162" fill="#fffdf8"/>
    <g filter="url(#wash)"><path d="M8 14q62-12 126 0-6 70 2 140-66 8-130 0 6-70 2-140z" fill="${back}"/></g>
    <g filter="url(#wash)" transform="translate(1.500 1)">${wash}</g><g filter="url(#ink)">${ink}</g></svg>`;
}

/* One small object for each clue. */
const CLUES = {
  roof: [blot("M20 34a12 12 0 1 0 .1 0zm0 7a5 5 0 1 1-.1 0z", "#e0b040", 'fill-rule="evenodd"') + blot("M31 43h34v6h-4v8h-6v-8h-5v6h-5v-6H31z", "#e0b040") + blot("M20 34C8 30 4 18 10 14s12 8 10 20c2-14 8-26 14-20s-2 16-14 20z", "#e2738f"),
    line("M20 34a12 12 0 1 0 .1 0M20 41a5 5 0 1 0 .1 0M31 43h34v6h-4v8h-6v-8h-5v6h-5v-6H31M20 34C8 30 4 18 10 14s12 8 10 20c2-14 8-26 14-20s-2 16-14 20")],
  cuffs: [blot("M12 16h42l6 34H10z", "#dfeaf6") + blot("M10 44h50v10H10z", "#8fb6dc") + blot("M66 40c5 8 7 11 7 15a7 7 0 0 1-14 0c0-4 2-7 7-15z", "#6fa3d6"),
    line("M12 16h42l6 34H10zM35 16v34M17 22v22M12 44h46M66 40c5 8 7 11 7 15a7 7 0 0 1-14 0c0-4 2-7 7-15") + `<circle cx="42" cy="30" r="3.500" fill="#fff" stroke="${INK}" stroke-width="1.400"/>`],
  town: [blot("M12 8h56v56H12z", "#40508c") + blot("M14 62V46l8-7 8 7v-8l9-8 9 8v10l8-7 10 8v13z", "#8f7fb5") + blot("M18 50h5v5h-5zM36 42h6v6h-6zM36 53h6v5h-6zM54 50h5v5h-5z", "#ffd84d"),
    line("M12 8h56v56H12zM40 8v30M12 30h16M52 30h16M14 62V46l8-7 8 7v-8l9-8 9 8v10l8-7 10 8M6 66h68")],
  landing: [blot("M8 64V52h14V40h14V28h14V16h20v48z", "#e9c79c") + blot("M8 52h14v4H8zM22 40h14v4H22zM36 28h14v4H36zM50 16h20v4H50z", "#c2456a"), line("M8 64V52h14V40h14V28h14V16h20v48zM12 40V24M26 28V12M40 16V4M12 24L40 4")],
  breaker: [blot("M20 8h40v58H20z", "#fdf3df") + blot("M32 36h16v20H32z", "#d6455b"), line("M20 8h40v58H20zM30 20h20v38H30zM32 38h16M32 56h16") + `<circle cx="40" cy="13" r="1.800" fill="${INK}"/><circle cx="40" cy="62" r="1.800" fill="${INK}"/>` + line("M64 30v18M60 44l4 5 4-5", 1.3)],
  door: [blot("M18 8h36v58H18z", "#7fa08a") + blot("M24 14h24v20H24zM24 40h24v20H24z", "#a9c4a8"), line("M18 8h36v58H18zM24 14h24v20H24zM24 40h24v20H24zM10 66h54M62 24q6 5 0 12M68 19q11 11 0 23") + `<circle cx="49" cy="37" r="2.500" fill="#e0b040" stroke="${INK}"/>`],
  email: [blot("M8 18h64v42H8z", "#f9dfe4") + blot("M40 49c-12-8-11-17-5-17 3 0 5 3 5 5 0-2 2-5 5-5 6 0 7 9-5 17z", "#c2184b"), line("M8 18h64v42H8zM8 18l32 24 32-24M8 60l22-24M72 60L50 36") + line("M40 49c-12-8-11-17-5-17 3 0 5 3 5 5 0-2 2-5 5-5 6 0 7 9-5 17")],
  quarrel: [blot("M6 24h68v32H6z", "#58445f") + blot("M14 31h15v18H14zM33 31h15v18H33zM52 31h15v18H52z", "#bcd4ea") + blot("M14 44q8-5 15 0v5H14zM33 44q8-5 15 0v5H33zM52 44q8-5 15 0v5H52z", "#5f8fc0"),
    line("M6 24h68v32H6zM14 31h15v18H14zM33 31h15v18H33zM52 31h15v18H52z") + `<g fill="#fff"><path d="M9 26h3v2H9zM18 26h3v2h-3zM27 26h3v2h-3zM36 26h3v2h-3zM45 26h3v2h-3zM54 26h3v2h-3zM63 26h3v2h-3zM9 52h3v2H9zM18 52h3v2h-3zM27 52h3v2h-3zM36 52h3v2h-3zM45 52h3v2h-3zM54 52h3v2h-3zM63 52h3v2h-3z"/></g>`],
  insurance: [blot("M20 8h40v56H20z", "#fffaf0") + blot("M12 40h56v7H12z", "#7fa08a") + blot("M40 43c-14-12-20 4-1 1 19 3 15-13 1-1zM38 45l-8 14 9-6 3 8 2-9 8 5z", "#7fa08a"), line("M20 8h40v56H20zM27 17h26M27 24h26M27 31h16M40 43c-14-12-20 4-1 1 19 3 15-13 1-1M38 45l-8 14M43 45l9 12")],
  wages: [blot("M14 34c0-8 52-8 52 0 6 26 0 30-26 30s-32-4-26-30z", "#efa0b2") + blot("M22 33c2-14 34-14 36 0z", "#e0b040") + blot("M34 14a7 7 0 1 0 .1 0zM52 10a6 6 0 1 0 .1 0z", "#e0b040"), line("M14 34c0-8 52-8 52 0 6 26 0 30-26 30s-32-4-26-30zM14 34q26 8 52 0M22 31c3-14 33-14 36 0M34 14a7 7 0 1 0 .1 0M52 10a6 6 0 1 0 .1 0") + `<circle cx="40" cy="38" r="3" fill="#fff" stroke="${INK}" stroke-width="1.300"/>`],
};
const clue = (id) => `<svg viewBox="0 0 80 72" aria-hidden="true"><g filter="url(#wash)" transform="translate(1.500 1.500)">${CLUES[id][0]}</g><g filter="url(#ink)">${CLUES[id][1]}</g></svg>`;

/* The last picture: a sun print. Things that stood in the light stay white. */
const PLATE = `<svg viewBox="0 0 760 420" aria-hidden="true"><defs>
    <filter id="print" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="4" seed="8"/><feColorMatrix values="0 0 0 0 .75  0 0 0 0 .86  0 0 0 0 .95  0 0 0 1.1 -.42"/></filter>
    <filter id="soft"><feGaussianBlur stdDeviation="1.300"/></filter></defs>
  <rect width="760" height="420" fill="#1d3f7a"/><rect width="760" height="420" filter="url(#print)" opacity=".55"/>
  <g fill="#e9f1f8" filter="url(#soft)"><path d="M70 340V84h116v256h-14V98H84v242z" opacity=".8"/>
    <path d="M452 340V132h24v208zM408 128h116V96l-30-26h-56l-30 26zM392 340h152v14H392z" opacity=".85"/>
    <path d="M250 60h150v3H250zM262 60h36v52h-36zM322 60h36v52h-36z" opacity=".55"/><path d="M0 352h760v4H0z" opacity=".5"/>
    <path d="M660 352l-26-120M660 352l0-124M660 352l26-120" stroke="#e9f1f8" stroke-width="5" opacity=".7"/><path d="M626 176h68v52h-68zM694 190h22v24h-22z" opacity=".85"/></g>
  <path class="trail" pathLength="1" d="M124 216C164 150 214 262 268 196S360 128 404 176c26 28 46-22 30-40" fill="none" stroke="#ff4f7b" stroke-width="5" stroke-linecap="round"/>
  <g class="hand" fill="#f5f9fc" filter="url(#soft)"><path d="M300 342c30-40 52-62 84-76l48-30c8-5 14 3 7 10l-26 24 52-20c10-3 13 8 4 12l-44 20 42-6c10-1 11 10 2 12l-46 10 30 2c8 1 8 10 0 11l-56 4c-22 12-40 20-58 34z"/>
    <path d="M428 242l64-44 12 16-62 46z" fill="#16305e" stroke="#f5f9fc" stroke-width="3"/></g></svg>`;
