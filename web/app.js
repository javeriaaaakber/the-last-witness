const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((done) => setTimeout(done, calm ? 0 : ms));
const state = { game: null, story: null, who: null, logs: {}, cards: [], table: null, busy: false, pick: {} };

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

async function api(path, body) {
  const options = body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
  let reply;
  try {
    reply = await fetch(`/api${path}`, options);
  } catch {
    throw new Error("The line went dead. Check that the server is running.");
  }
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Try again.");
  return data;
}

/* Portraits are drawn here, lit from the left by a red lamp. */
const PEOPLE = {
  mara: `
    <path d="M22 160c2-30 20-38 38-41h20c18 3 36 11 38 41z" fill="url(#cloth)"/>
    <path d="M56 118l14 20 14-20-4-14H60z" fill="url(#skin)"/>
    <circle cx="72" cy="28" r="14" fill="url(#hair)"/>
    <path d="M43 74c-4-30 10-42 28-42s31 13 27 42l-6 6H49z" fill="url(#hair)"/>
    <path d="M49 66c0-18 8-23 21-23s21 6 21 23c0 22-9 41-21 41S49 88 49 66z" fill="url(#skin)"/>
    <path d="M47 62c10-3 17-9 20-18 5 8 14 13 25 15-1-16-8-24-22-24-15 0-23 9-23 27z" fill="url(#hair)"/>
    <circle cx="48" cy="87" r="3" fill="#ffc2ad"/><path d="M52 124q18 13 36 0" stroke="#ff9c80" stroke-width="2" stroke-dasharray="1 4" stroke-linecap="round" fill="none"/>`,
  theo: `
    <path d="M18 160c2-31 22-38 40-42h24c18 4 38 11 40 42z" fill="url(#cloth)"/>
    <path d="M57 118l13 12 13-12-3-16H60z" fill="url(#skin)"/>
    <path d="M48 66c0-18 8-24 22-24s22 7 22 24c0 23-10 42-22 42S48 89 48 66z" fill="url(#skin)"/>
    <path d="M45 64c-9-10-3-22 5-24 1-10 13-14 21-9 9-5 19 1 20 9 9 3 12 15 4 25-3-7-6-11-11-13-6 4-13 2-17-1-5 4-10 4-14 1-4 3-6 7-8 12z" fill="url(#hair)"/>
    <path d="M44 121c8 14 44 14 52 0" stroke="#180201" stroke-width="5" fill="none"/>
    <circle cx="70" cy="133" r="7" fill="#1d0302"/><circle cx="70" cy="133" r="4" fill="#ff4a30"/>`,
  selene: `
    <path d="M24 160c0-28 18-36 36-41h20c18 5 36 13 36 41z" fill="url(#cloth)"/>
    <path d="M50 122c4-9 8-10 10-20h20c2 10 6 11 10 20l-20 8z" fill="#250403"/>
    <path d="M39 96c-3-44 6-65 31-65s35 21 31 65l-13 3V60H52v39z" fill="url(#hair)"/>
    <path d="M49 66c0-17 8-22 21-22s21 5 21 22c0 23-10 41-21 41S49 89 49 66z" fill="url(#skin)"/>
    <path d="M47 59h46c0-17-8-25-23-25s-23 8-23 25z" fill="url(#hair)"/>
    <g fill="#1a020188" stroke="#ffb9a3" stroke-width="1.6"><circle cx="60" cy="73" r="8"/><circle cx="81" cy="73" r="8"/><path d="M68 72q2.500-2 5 0" fill="none"/></g>`,
  hana: `
    <path d="M14 160c2-32 24-39 44-43h24c20 4 42 11 44 43z" fill="url(#cloth)"/>
    <path d="M57 117l13 15 13-15-3-15H60z" fill="url(#skin)"/>
    <path d="M49 116l21 22-13 11-17-29zM91 116l-21 22 13 11 17-29z" fill="#5a0d06"/>
    <path d="M47 67c0-18 9-25 23-25s23 7 23 25c0 23-11 40-23 40S47 90 47 67z" fill="url(#skin)"/>
    <path d="M44 66c-4-22 8-35 26-35s30 13 26 35l-5 1c0-9-3-14-8-17-12 3-24 1-30-1-3 4-4 9-4 17z" fill="url(#hair)"/>
    <path d="M44 53q26-13 52 0l-1-9q-25-14-50 0z" fill="#8f1a0e"/>`,
};
const SHADOWS = `
  <g filter="url(#soft)" opacity=".78"><ellipse cx="60" cy="72" rx="7" ry="4" fill="#230302"/><ellipse cx="81" cy="72" rx="7" ry="4" fill="#120101"/>
  <path d="M72 70l7 20-9 1z" fill="#3a0604"/><path d="M76 44c18 6 18 48-4 64 24-6 26-50 4-64z" fill="#0d0101"/></g>
  <path d="M62 95q8 3 15 0" stroke="#2c0403" stroke-width="2" fill="none" stroke-linecap="round"/>`;
const portrait = (id) => {
  const glasses = id === "selene" ? PEOPLE.selene.slice(PEOPLE.selene.lastIndexOf("<g ")) : "";
  return `<svg viewBox="0 0 140 160" role="img" aria-label="Photograph"><g filter="url(#grain)"><rect width="140" height="160" fill="url(#wall)"/>${PEOPLE[id]}${SHADOWS}${glasses}</g></svg>`;
};

/* The last negative: a long exposure of the darkroom. */
const PLATE = `<svg viewBox="0 0 760 420"><defs><filter id="glow" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="7"/></filter></defs>
  <g filter="url(#grain)"><rect width="760" height="420" fill="#120201"/>
  <path d="M0 330h760v90H0z" fill="#220503"/><path d="M455 330V120h26v210z" fill="#3d0905"/><path d="M410 120h116v-34l-30-26h-56l-30 26z" fill="#4a0c06"/><path d="M396 330h144v14H396z" fill="#6d140a"/>
  <path d="M60 330V90h120v240z" fill="#1a0302"/><path d="M76 330V104h88v226z" fill="#090101"/>
  <path d="M240 64h130M252 64v52h34V64M306 64v52h34V64" stroke="#54100a" stroke-width="3" fill="none"/></g>
  ${["#ff2a14|16|glow|.8", "#ffd2c2|3||1"].map((s) => { const [c, w, f, o] = s.split("|"); return `<path class="trail" pathLength="1" d="M118 212C160 150 214 262 268 196S360 128 404 176c26 28 46-22 30-40" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${o}" ${f ? `filter="url(#${f})"` : ""}/>`; }).join("")}
  <g class="hand"><path d="M300 330c30-34 52-56 84-70l48-30c8-5 14 3 7 10l-26 24 52-20c10-3 13 8 4 12l-44 20 42-6c10-1 11 10 2 12l-46 10 30 2c8 1 8 10 0 11l-56 4c-22 12-40 20-58 34z" fill="#c8301b" filter="url(#grain)"/>
  <path d="M428 238l64-44 12 16-62 46z" fill="#0c0101" stroke="#ff9478" stroke-width="2"/></g></svg>`;

function select(id) {
  state.who = id;
  const person = state.story.suspects.find((s) => s.id === id);
  $("who").replaceChildren(person.name, " ", el("span", { textContent: person.role }));
  document.querySelectorAll(".photo").forEach((p) => p.setAttribute("aria-pressed", p.dataset.id === id));
  if (!state.logs[id]) {
    state.logs[id] = el("div");
    state.logs[id].append(el("p", { className: "a", textContent: person.greeting }));
  }
  $("log").replaceChildren(state.logs[id]);
  $("log").scrollTop = $("log").scrollHeight;
  $("question").placeholder = `Ask ${person.name.split(" ")[0]} a question`;
}

function putOnTable(card) {
  state.table = state.table?.id === card?.id ? null : card;
  $("table").hidden = !state.table;
  if (state.table) {
    const back = el("button", { type: "button", textContent: "Take it back", onclick: () => putOnTable(state.table) });
    $("table").replaceChildren(`On the table: ${state.table.title}.`, back);
    $("question").focus();
  }
  document.querySelectorAll(".card").forEach((c) => c.setAttribute("aria-pressed", c.dataset.id === state.table?.id));
}

function drawCount() {
  $("count").textContent = `${state.cards.length} of ${state.story.evidence_total}`;
  $("empty").hidden = state.cards.length > 0;
}

function addCard(card) {
  state.cards.push(card);
  const node = el("button", { type: "button", className: "card", onclick: () => putOnTable(card), title: "Put this on the table" },
    el("b", { textContent: card.title }), el("span", { textContent: card.text }));
  node.dataset.id = card.id;
  node.setAttribute("aria-pressed", "false");
  $("cards").prepend(node);
  drawCount();
}

async function type(node, text) {
  node.classList.remove("waiting");
  for (const word of text.split(" ")) {
    node.textContent += (node.textContent ? " " : "") + word;
    $("log").scrollTop = $("log").scrollHeight;
    await wait(/[.,?!]$/.test(word) ? 190 : 55);
  }
}

$("form").onsubmit = async (event) => {
  event.preventDefault();
  const question = $("question").value.trim();
  if (!question || state.busy) return;
  state.busy = true;
  const [log, card] = [state.logs[state.who], state.table];
  const asked = el("p", { className: "q", textContent: (card ? `(${card.title}) ` : "") + question });
  const answer = el("p", { className: "a waiting" });
  log.append(asked, answer);
  $("question").value = "";
  $("log").scrollTop = $("log").scrollHeight;
  try {
    const reply = await api(`/games/${state.game}/ask`, { suspect: state.who, question, evidence: card?.id ?? null });
    if (card) putOnTable(card);
    await type(answer, reply.answer);
    if (reply.sources.length) {
      const list = el("details", {}, el("summary", { textContent: "Where this came from" }));
      for (const s of reply.sources) list.append(el("p", {}, `${s.text} `, el("code", { textContent: `${s.file}, line ${s.line}` })));
      log.append(list);
    }
    for (const found of reply.new_evidence) { await wait(250); addCard(found); }
    $("left").textContent = `${reply.turns_left} questions left`;
  } catch (error) {
    asked.remove(); answer.remove();
    const note = el("p", { className: "note", textContent: error.message });
    log.append(note);
    setTimeout(() => note.remove(), 8000);
    if (!$("question").value) $("question").value = question;
  }
  $("log").scrollTop = $("log").scrollHeight;
  state.busy = false;
  $("question").focus();
};

function choices(box, items, key) {
  box.replaceChildren(...items.map((item) => {
    const button = el("button", { type: "button", textContent: item.name ?? item.text });
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", "false");
    button.onclick = () => {
      state.pick[key] = item.id;
      box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", b === button));
    };
    return button;
  }));
}

$("accuse-open").onclick = () => { $("accuse-note").textContent = ""; $("accuse").showModal(); };
$("accuse-go").onclick = async () => {
  const { suspect, accusation } = state.pick;
  if (!suspect || !accusation) { $("accuse-note").textContent = "Choose a person and a secret."; return; }
  $("accuse-go").disabled = true;
  try {
    const end = await api(`/games/${state.game}/accuse`, { suspect, accusation });
    if (end.closed) { $("accuse").close(); finish(end); } else $("accuse-note").textContent = end.message;
  } catch (error) { $("accuse-note").textContent = error.message; }
  $("accuse-go").disabled = false;
};

function finish(end) {
  $("plate").innerHTML = PLATE;
  $("verdict").textContent = end.solved ? "You were right." : "You were wrong. This is what happened.";
  $("story").replaceChildren(...end.ending.map((line) => el("p", { textContent: line })));
  const s = end.stats;
  $("stats").textContent = `${s.questions} questions, ${s.evidence} of ${s.evidence_total} pieces of evidence, ${s.minutes} min.`;
  $("replay-title").textContent = end.replay.length ? "Every lie you were told" : "You were never lied to, because you never asked the liar.";
  $("replay").replaceChildren(...end.replay.map((lie) => el("li", {},
    el("div", {}, el("q", { textContent: lie.answer }), el("small", { textContent: `Question ${lie.turn}. The lie: ${lie.lie}` })),
    el("div", {}, el("p", { textContent: lie.proof }), el("small", { textContent: lie.source })))));
  $("ending").hidden = false;
  document.body.style.overflow = "hidden";
}
$("again").onclick = () => location.reload();

async function intro() {
  let skipped = false;
  const open = () => { $("intro").classList.add("gone"); document.body.classList.remove("intro-open"); setTimeout(() => { $("intro").hidden = true; $("question").focus(); }, calm ? 0 : 1400); };
  $("skip").onclick = () => { skipped = true; open(); };
  $("enter").onclick = open;
  for (const line of state.story.intro) {
    if (skipped) return;
    $("lines").replaceChildren(el("p", { textContent: line }));
    await wait(1700 + line.length * 38);
  }
  $("enter").hidden = false;
  $("skip").hidden = true;
}

(async () => {
  try {
    state.story = await api("/case");
    state.game = (await api("/games", {})).id;
  } catch (error) {
    $("lines").replaceChildren(el("p", { textContent: error.message }));
    return;
  }
  const tilts = [-3, 2, -1.5, 3];
  $("string").replaceChildren(...state.story.suspects.map((s, i) => {
    const photo = el("button", { type: "button", className: "photo", innerHTML: portrait(s.id), onclick: () => { if (!state.busy) select(s.id); } });
    photo.append(el("b", { textContent: s.name }), el("small", { textContent: s.role }));
    photo.dataset.id = s.id;
    photo.style.setProperty("--tilt", `${tilts[i]}deg`);
    photo.style.setProperty("--wait", `${0.4 + i * 0.7}s`);
    return photo;
  }));
  choices($("pick-who"), state.story.suspects, "suspect");
  choices($("pick-what"), state.story.accusations, "accusation");
  $("left").textContent = `${state.story.max_turns} questions`;
  drawCount();
  select(state.story.suspects[0].id);
  intro();
})();
