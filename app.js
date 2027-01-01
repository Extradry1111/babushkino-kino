'use strict';
const $ = s => document.querySelector(s), app = $('#app');
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem('kino_' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('kino_' + k, JSON.stringify(v)); } catch (e) {} } };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3800); }

/* ---------- Склонение имён ---------- */
function decl(name, g, cs) {
  const n = name.trim(), L = n.slice(-1).toLowerCase(), b = n.slice(0, -1);
  const E = (i) => b + i;
  if (cs === 'n' || !n) return n;
  const spec = { 'Павел': 'Павл', 'Лев': 'Льв', 'Пётр': 'Петр' }[n];
  if (L === 'а') { const h = /[гкхжшчщ]$/i.test(b), z = /[жшчщц]$/i.test(b); return E({ g: h ? 'и' : 'ы', d: 'е', a: 'у', i: z ? 'ей' : 'ой', p: 'е' }[cs]); }
  if (/ия$/i.test(n)) return E({ g: 'и', d: 'и', a: 'ю', i: 'ей', p: 'и' }[cs]);
  if (L === 'я') return E({ g: 'и', d: 'е', a: 'ю', i: /ь$/.test(b) || n === 'Илья' ? (n === 'Илья' ? 'ёй' : 'ей') : 'ей', p: 'е' }[cs]);
  if (g === 'f') return L === 'ь' ? (cs === 'a' ? n : cs === 'i' ? n + 'ю' : E('и')) : n;
  if (/ий$/i.test(n)) return E({ g: 'я', d: 'ю', a: 'я', i: 'ем', p: 'и' }[cs]);
  if (L === 'й' || L === 'ь') return E({ g: 'я', d: 'ю', a: 'я', i: 'ем', p: 'е' }[cs]);
  if (/[бвгджзклмнпрстфхцчшщ]/i.test(L)) return (spec || n) + { g: 'а', d: 'у', a: 'а', i: 'ом', p: 'е' }[cs];
  return n;
}
const fill = (t, f) => t.replace(/\{(h|m)(?:\.(\w))?\}/g, (_, w, c) => decl(w === 'h' ? f.her.name : f.him.name, w === 'h' ? 'f' : 'm', c || 'n'));

/* ---------- Гримёрка ---------- */
const HER = {
  age: [['Молодая', '25 year old'], ['В расцвете', '42 year old'], ['Мудрая', 'elderly 70 year old wrinkled']],
  hair: [['Русые', 'light brown wavy hair'], ['Тёмные', 'long dark hair'], ['Рыжие', 'long red wavy hair'], ['Светлые', 'blonde hair'], ['Серебряные', 'elegant silver hair']],
  look: [['Изумрудное платье', 'modest emerald green dress with long sleeves'], ['Красное пальто', 'red coat'], ['Белая блуза', 'white lace blouse'], ['Платок с цветами', 'floral headscarf and simple dress'], ['Чёрное с жемчугом', 'modest high-neck black dress with pearl necklace']],
  soul: [['Нежная', 'gentle tender look'], ['Гордая', 'proud confident look'], ['С тайной', 'mysterious look'], ['Весёлая', 'warm playful smile']],
  names: ['Вера', 'Марина', 'Анна', 'София', 'Лидия', 'Катерина'],
};
const HIM = {
  age: [['Молодой', '28 year old'], ['Зрелый', '45 year old'], ['Седой', 'elderly 70 year old wrinkled']],
  hair: [['Тёмные', 'dark hair'], ['Светлые', 'blond hair'], ['С проседью', 'salt and pepper hair'], ['Серебряные', 'silver hair']],
  face: [['Гладко выбрит', 'clean shaven'], ['С щетиной', 'light stubble'], ['С бородой', 'short beard'], ['С усами', 'moustache']],
  look: [['Костюм', 'elegant dark suit'], ['Морской бушлат', 'navy sailor peacoat'], ['Тёплый свитер', 'warm knitted sweater'], ['Длинное пальто', 'long wool coat'], ['Военная форма', 'vintage officer uniform']],
  soul: [['Добрый', 'kind eyes'], ['Загадочный', 'mysterious gaze'], ['Сильный', 'strong confident look'], ['Озорной', 'playful smile']],
  names: ['Андрей', 'Михаил', 'Алексей', 'Роман', 'Дмитрий', 'Сергей'],
};
const LABEL = { age: 'Возраст', hair: 'Волосы', face: 'Лицо', look: 'Наряд', soul: 'Характер' };
const desc = (p, set, who) => { const x = k => set[k][p[k]][1]; return who === 'h' ? `beautiful ${x('age')} woman with ${x('hair')} wearing ${x('look')}` : `handsome ${x('age')} man with ${x('hair')}, ${x('face')}, wearing ${x('look')}`; };
const STYLE = ', cinematic film still, romantic drama movie, soft dramatic light, detailed faces, 85mm';
const portraitP = (p, who) => `close-up portrait of a ${desc(p, who === 'h' ? HER : HIM, who)}, ${(who === 'h' ? HER : HIM).soul[p.soul][1]}, looking at camera, alone${STYLE}`;
const PLACES = { mansion: ['Старый особняк', 'grand old mansion'], village: ['Дом в деревне', 'cozy wooden village house with garden'], sea: ['Город у моря', 'old seaside town'], train: ['Вокзал', 'old foggy train station'] };
const WHO = { n: '', h: f => f.her.name, m: f => f.him.name, e: () => 'Элеонора', r: () => 'Инга', v: () => 'Виктор' };

/* ---------- Данные фильмов ---------- */
let films = LS.get('films', []), F = null, proj = null;
const save = () => { const i = films.findIndex(x => x.id === F.id); if (i < 0) films.unshift(F); else films[i] = F; LS.set('films', films); };
const director = () => LS.get('dir', '') || 'Режиссёр';
const story = f => STORIES.find(s => s.id === f.story);
const liveP = (f, k) => story(f).shots[k].replace('{H}', desc(f.her, HER, 'h')).replace('{M}', desc(f.him, HIM, 'm')).replace('{P}', PLACES[f.place][1]) + STYLE;

function imgOf(f, shot, kind) {
  // Картинка кадра. Пока живой кадр не готов, показываем портрет
  const H = () => Painter.got(portraitP(f.her, 'h'), f.her.seed) || lib('heroine');
  const M = () => Painter.got(portraitP(f.him, 'm'), f.him.seed) || lib('hero');
  if (shot === 'P') return () => lib(f.place);
  if (shot === 'H') return H; if (shot === 'M') return M;
  if (shot[0] === '*') { const k = shot.slice(1); return () => Painter.got(liveP(f, k), f.seed) || (kind === 'm' ? M() : H()); }
  if (shot[0] === '#') { const s = f.own[+shot.slice(1)]; return () => (s.p && Painter.got(s.p, s.seed)) || (s.who === 'm' ? M() : s.who === 'p' || s.who === 'free' ? lib(s.place) : H()); }
  return () => lib(shot);
}
// Сцены серии: развилка прошлой серии + общая часть
function rawScenes(f, ep) {
  if (f.own) return f.own.map((s, i) => ['#' + i, s.voiceOf, s.mood, s.text]);
  const E = story(f).ep, out = [];
  if (ep === 1) out.push(...E[0].opts[f.pick[0]].scenes);
  out.push(...E[ep].scenes);
  if (ep === 2) out.push(...E[1].opts[f.pick[1]].scenes);
  return out;
}
const sceneKey = (f, ep, i) => `${f.id}:${ep}:${ep === 1 ? f.pick?.[0] : ep === 2 ? f.pick?.[1] : 0}:${i}`;
const textOf = (f, ep, i, raw) => f.edit?.[sceneKey(f, ep, i)] ?? fill(raw[3], f);
async function buildScenes(f, ep) {
  const raw = rawScenes(f, ep), out = [], last = f.own || ep === 2;
  out.push({ kind: 'title', over: f.own ? director() + ' представляет' : ep === 0 ? director() + ' представляет' : f.title, text: f.own || ep === 0 ? f.title : story(f).ep[ep].name, under: f.own ? '' : ep === 0 ? 'Серия 1. ' + story(f).ep[0].name : 'Серия ' + (ep + 1), img: () => lib(f.own ? (f.own[0].place || 'sea') : story(f).cover), mood: 'l' });
  for (let i = 0; i < raw.length; i++) {
    const [shot, who, mood] = raw[i];
    out.push({ kind: 'scene', img: imgOf(f, shot, who), who, name: who === 'n' ? '' : WHO[who](f), mood, text: textOf(f, ep, i, raw[i]), voice: await DB.get('voice:' + sceneKey(f, ep, i)),
      rain: shot === 'mansion' || shot === 'road' || shot === '*run' || shot === '*save' || shot === '*door', hit: mood === 't' && (i % 3 === 0 || shot[0] === '*') });
  }
  if (last) out.push({ kind: 'credits', mood: 'h', img: imgOf(f, f.own ? '#' + (f.own.length - 1) : raw[raw.length - 1][0], 'n'), credits: [['Режиссёр и сценарист', director()], ['В ролях', f.her.name + ' и ' + f.him.name], ['Озвучка', director() + ' и диктор'], ['Спасибо за просмотр', 'Конец']] });
  return out;
}
function orderShots(f, ep, pr) { if (f.own) return f.own.forEach(s => s.p && Painter.want(s.p, s.seed, pr)); rawScenes(f, ep).forEach(r => r[0][0] === '*' && Painter.want(liveP(f, r[0].slice(1)), f.seed, pr)); }
function orderPeople(f, pr = 1) { Painter.want(portraitP(f.her, 'h'), f.her.seed, pr); Painter.want(portraitP(f.him, 'm'), f.him.seed, pr); }

/* ---------- Экраны ---------- */
let cleanup = null;
function screen(html) { if (cleanup) { cleanup(); cleanup = null; } app.innerHTML = html; scrollTo(0, 0); }
const on = (sel, fn) => app.querySelectorAll(sel).forEach(e => e.onclick = () => fn(e.dataset.v, e));
const top_ = (step) => `<div class="top"><button class="back" data-b>Назад</button>${step ? `<span class="step">${step}</span>` : ''}</div>`;

function home() {
  const d = LS.get('dir', '');
  if (!d) return hello();
  screen(`<h1>Бабушкино кино</h1><p class="lead">${esc(d)}, какое кино снимаем сегодня?</p>
  ${films.length ? `<h2>Ваши фильмы</h2><div class="posters">${films.map(f => `<button data-f="${f.id}"><img data-p="${f.id}" src="img/${f.own ? f.own[0].place : story(f).cover}.jpg" alt="">${esc(f.title)}</button>`).join('')}</div>` : ''}
  <h2>${films.length ? 'Новый фильм' : 'Выберите историю'}</h2>
  ${STORIES.map(s => `<button class="film" data-v="${s.id}"><img src="img/${s.cover}.jpg" alt=""><span><b>${s.title}</b><i>${s.about}</i></span></button>`).join('')}
  <div class="card"><h3>Придумать всё самой</h3><p>Вы решаете, кто в кадре, где он и что говорит. До восьми кадров.</p><button class="big" id="own">Снять своё кино</button></div>
  <div class="foot">Картинки рисует искусственный интеллект <a href="https://pollinations.ai" target="_blank" rel="noopener">Pollinations</a>. Не пишите в фильмах настоящие адреса и пароли.<br><button id="dir" style="text-decoration:underline;min-height:44px">Сменить имя режиссёра</button></div>`);
  on('.film', v => { F = { id: uid(), story: v, title: STORIES.find(s => s.id === v).title, seed: 100 + Math.floor(Math.random() * 9e5), pick: [], edit: {} }; place(); });
  on('[data-f]', (_, e) => { F = films.find(x => x.id === e.dataset.f); filmPage(); });
  $('#own').onclick = () => { F = { id: uid(), own: [], title: '', seed: 1, edit: {} }; who('h'); };
  $('#dir').onclick = hello;
  films.forEach(async f => { const b = await DB.get('poster:' + f.id), e = app.querySelector(`[data-p="${f.id}"]`); if (b && e) e.src = URL.createObjectURL(b); });
}
function hello() {
  screen(`<h1>Бабушкино кино</h1><p class="lead">Здесь вы режиссёр. Выбираете героев, решаете их судьбу, а компьютер рисует кадры и озвучивает.</p>
  <div class="card"><label class="lab" for="n">Как вас записать в титрах?</label><input id="n" maxlength="30" autocomplete="off" placeholder="Например, Валентина" value="${esc(LS.get('dir', ''))}"><button class="big" id="go">Открыть киностудию</button></div>`);
  $('#go').onclick = () => { LS.set('dir', $('#n').value.trim() || 'Бабушка'); home(); };
}
function place() {
  const opts = Object.keys(PLACES); F.place = F.place || opts[0];
  screen(`${top_('Шаг 1 из 3')}<h2>Где всё случится?</h2><div class="places">${opts.map(p => `<button class="place" data-v="${p}" aria-pressed="${p === F.place}"><img src="img/${p}.jpg" alt=""><span>${PLACES[p][0]}</span></button>`).join('')}</div><button class="big" id="go">Дальше, к героине</button>`);
  on('.place', (v, e) => { F.place = v; app.querySelectorAll('.place').forEach(x => x.setAttribute('aria-pressed', x === e)); });
  on('[data-b]', home); $('#go').onclick = () => who('h');
}
function who(w) {
  const set = w === 'h' ? HER : HIM, fld = w === 'h' ? 'her' : 'him';
  const p = F[fld] = F[fld] || { name: set.names[Math.floor(Math.random() * set.names.length)], age: 1, hair: 0, look: 0, soul: 0, ...(w === 'm' ? { face: 1 } : {}) };
  const keys = Object.keys(set).filter(k => k !== 'names'), st = F.own ? `Шаг ${w === 'h' ? 1 : 2} из 3` : `Шаг ${w === 'h' ? 2 : 3} из 3`;
  screen(`${top_(st)}<h2>${w === 'h' ? 'Какая у нас героиня?' : 'А какой герой?'}</h2><div class="card">
  <label class="lab" for="n">Имя</label><input id="n" maxlength="20" autocomplete="off" value="${esc(p.name)}"><div class="chips">${set.names.map(n => `<button class="chip nm" data-v="${n}" aria-pressed="${n === p.name}">${n}</button>`).join('')}</div>
  ${keys.map(k => `<div class="lab">${LABEL[k]}</div><div class="chips" data-k="${k}">${set[k].map((o, i) => `<button class="chip op" data-v="${i}" aria-pressed="${p[k] === i}">${o[0]}</button>`).join('')}</div>`).join('')}
  </div><button class="big" id="go">${w === 'h' ? 'Пригласить актрису' : 'Пригласить актёра'}</button>`);
  const nm = () => app.querySelectorAll('.nm').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === $('#n').value.trim()));
  $('#n').oninput = nm; on('.nm', v => { $('#n').value = v; nm(); });
  on('.op', (v, e) => { p[e.parentNode.dataset.k] = +v; e.parentNode.querySelectorAll('.op').forEach(x => x.setAttribute('aria-pressed', x === e)); });
  on('[data-b]', () => w === 'm' ? who('h') : F.own ? home() : place());
  $('#go').onclick = () => { let n = $('#n').value.trim() || set.names[0]; p.name = n[0].toUpperCase() + n.slice(1); p.seed = 1 + Math.floor(Math.random() * 9e5); casting(w); };
}
const secs = n => n % 10 === 1 && n % 100 !== 11 ? 'секунда' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'секунды' : 'секунд';
function casting(w) {
  const p = w === 'h' ? F.her : F.him, P = portraitP(p, w);
  const next = () => { if (w === 'h') return who('m'); if (F.own) return ownList(); save(); orderShots(F, 0, 3); studio(0); };
  screen(`${top_()}<h2>${esc(p.name)}</h2><div class="shot" id="sh"><div class="wait"><div class="reel"></div><div id="w">Гримируем и ставим свет</div></div></div><button class="big" id="go">${w === 'h' ? 'Берём! Теперь герой' : F.own ? 'Берём! К съёмке' : 'Берём! Начать съёмку'}</button><button class="second" id="re" hidden>Позвать другого человека</button><p class="lead" id="nt">Ждать необязательно. Можно идти дальше, портрет дорисуется сам.</p>`);
  const show = () => Painter.want(P, p.seed, 0).then(im => {
    const sh = $('#sh'); if (!sh || !sh.isConnected || P !== portraitP(p, w)) return;
    if (!im) { $('#w').textContent = 'Художник сейчас занят. Идите дальше, попробуем ещё раз позже.'; return; }
    sh.replaceChildren(Object.assign(new Image(), { src: im.src, alt: 'Портрет: ' + p.name })); $('#re').hidden = false; $('#nt').textContent = 'Нравится? Если нет, позовём другого.';
  });
  const tm = setInterval(() => { const e = $('#w'), n = Painter.eta(); if (e) e.textContent = Painter.now ? 'Рисуем портрет…' : n ? `Художник освободится через ${n} ${secs(n)}` : 'Гримируем и ставим свет'; }, 1000);
  cleanup = () => clearInterval(tm);
  show(); on('[data-b]', () => who(w)); $('#go').onclick = next;
  $('#re').onclick = () => { p.seed = 1 + Math.floor(Math.random() * 9e5); casting(w); };
}
function studio(ep) {
  // Съёмочная площадка: плёнка наполняется кадрами
  const raw = rawScenes(F, ep), live = [...new Set(raw.filter(r => 'HM'.includes(r[0]) || r[0][0] === '*' || r[0][0] === '#').map(r => r[0]))];
  orderPeople(F); orderShots(F, ep, 3);
  const get = s => s === 'H' ? Painter.got(portraitP(F.her, 'h'), F.her.seed) : s === 'M' ? Painter.got(portraitP(F.him, 'm'), F.him.seed) : s[0] === '#' ? (F.own[+s.slice(1)].p ? Painter.got(F.own[+s.slice(1)].p, F.own[+s.slice(1)].seed) : imgOf(F, s)()) : Painter.got(liveP(F, s.slice(1)), F.seed);
  screen(`${top_()}<h2>Идёт съёмка</h2><p class="lead">${esc(F.title)}${F.own ? '' : '. Серия ' + (ep + 1)}</p><div class="strip">${live.map((s, i) => `<div data-s="${s}">${i + 1}</div>`).join('')}</div><p class="lead" id="st"></p><button class="big" id="go">Смотреть фильм</button><button class="second" id="ed">Поменять слова или озвучить самой</button>`);
  const upd = () => {
    if (!$('#st')) return; let n = 0;
    live.forEach(s => { const im = get(s), e = app.querySelector(`[data-s="${s}"]`); if (im) { n++; if (!e.firstElementChild) e.replaceChildren(Object.assign(new Image(), { src: im.src, alt: '' })); } });
    const left = live.length - n, m = Math.ceil(left * 47 / 60);
    $('#st').textContent = left ? `Готово кадров: ${n} из ${live.length}. Остальные будут примерно через ${m} мин. Смотреть можно и сейчас: вместо них пока покажем портреты героев.` : 'Все кадры готовы. Тушите свет!';
  };
  upd(); const tm = setInterval(upd, 1000); cleanup = () => clearInterval(tm);
  on('[data-b]', () => F.own ? ownList() : filmPage()); $('#go').onclick = () => { Sound.init(); watch(ep); }; $('#ed').onclick = () => editor(ep);
}
async function watch(ep, rec) {
  // Голос на iPhone оживает только прямо в момент нажатия
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {}
  Sound.init();
  let lock; try { lock = await navigator.wakeLock?.request('screen'); } catch (e) {}
  try { await document.fonts.load('400 60px Oran', 'Кино'); await document.fonts.load('600 40px Golos', 'Кино'); } catch (e) {}
  const scenes = await buildScenes(F, ep), box = document.createElement('div'); box.className = 'play';
  box.innerHTML = `<canvas aria-label="Фильм"></canvas><div class="ctl"><button id="x">${rec ? 'Отменить' : 'Закрыть'}</button>${rec ? '<button disabled>Идёт запись…</button>' : '<button id="sk">Дальше</button>'}</div>`; document.body.append(box);
  const cv = box.querySelector('canvas'); let recorder, chunks = [], cancelled = false;
  const close = () => { if (proj) proj.stop(); proj = null; box.remove(); try { lock && lock.release(); } catch (e) {} };
  proj = new Projector(cv, scenes, { silent: !!rec, onEnd: () => { if (rec) { recorder.stop(); return; } poster(); F.seen = Math.max(F.seen ?? -1, ep); save(); after(ep, box, close); } });
  if (rec) {
    try {
      Sound.init(); const dest = Sound.ac.createMediaStreamDestination(); Sound.out.connect(dest);
      const st = cv.captureStream(30); dest.stream.getAudioTracks().forEach(t => st.addTrack(t));
      const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
      recorder = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 5e6 });
      recorder.ondataavailable = e => e.data.size && chunks.push(e.data);
      recorder.onstop = () => { Sound.out.disconnect(dest); close(); if (!cancelled) ready(new Blob(chunks, { type: type.split(';')[0] }), ep); };
      recorder.start(1000);
    } catch (e) { close(); toast('На этом телефоне сохранить видео не получится. Смотреть можно сколько угодно.'); return; }
  } else {
    cv.onclick = () => { if (!proj || proj.dead) return; proj.pause(!proj.paused); box.querySelector('.paused')?.remove(); if (proj.paused) box.insertAdjacentHTML('beforeend', '<div class="paused">Пауза. Нажмите, чтобы продолжить</div>'); };
    box.querySelector('#sk').onclick = () => { if (proj && !proj.dead) { if (proj.paused) { proj.pause(false); box.querySelector('.paused')?.remove(); } proj.swap = 0; proj.next(); } };
  }
  box.querySelector('#x').onclick = () => { cancelled = true; if (rec && recorder.state !== 'inactive') recorder.stop(); else { close(); filmPage(); } };
  if (!F.own && !rec && ep < 2) story(F).ep[ep + 1].scenes.forEach(r => r[0][0] === '*' && Painter.want(liveP(F, r[0].slice(1)), F.seed, 6)); // общие кадры следующей серии снимаем, пока идёт эта
  proj.play();
}
function after(ep, box, close) {
  const E = !F.own && story(F).ep[ep];
  box.querySelector('.ctl').innerHTML = '<button id="x2">Закрыть</button>'; box.querySelector('#x2').onclick = () => { close(); filmPage(); };
  const d = document.createElement('div'); d.className = 'ask';
  if (E && E.ask) {
    d.innerHTML = `<h2>${esc(fill(E.ask, F))}</h2>${E.opts.map((o, i) => `<button class="opt" data-o="${i}">${esc(fill(o.t, F))}</button>`).join('')}`; box.append(d);
    d.querySelectorAll('.opt').forEach(b => b.onclick = () => { F.pick[ep] = +b.dataset.o; F.pick.length = ep + 1; F.seen = ep; save(); close(); studio(ep + 1); });
  } else {
    d.innerHTML = `<h2>Браво, ${esc(director())}!</h2><button class="opt" id="pg">Открыть страницу фильма</button>${F.own ? '' : '<button class="opt" id="alt">Переснять концовку</button>'}<button class="opt" id="hm">Снять ещё одно кино</button>`; box.append(d);
    d.querySelector('#pg').onclick = () => { close(); filmPage(); }; d.querySelector('#hm').onclick = () => { close(); home(); };
    const a = d.querySelector('#alt'); if (a) a.onclick = () => { d.remove(); after(1, box, close); };
  }
}
function filmPage() {
  if (F.own && !F.own.length) return home();
  const eps = F.own ? [0] : [0, 1, 2].filter(e => e === 0 || F.pick[e - 1] != null);
  orderPeople(F, 4);
  screen(`${top_()}<h1>${esc(F.title)}</h1><p class="lead">Режиссёр: ${esc(director())}. В ролях: ${esc(F.her.name)} и ${esc(F.him.name)}</p>
  ${eps.map(e => `<div class="card"><h3>${F.own ? 'Весь фильм' : `Серия ${e + 1}. ${story(F).ep[e].name}`}</h3><button class="big go" data-v="${e}">Смотреть</button><div class="row"><button class="second ed" data-v="${e}">Слова и голос</button><button class="second sv" data-v="${e}">Сохранить видео</button></div></div>`).join('')}
  ${F.own ? '<button class="second" id="fr">Изменить кадры</button>' : ''}<button class="second" id="rm">Удалить фильм</button>`);
  on('[data-b]', home); on('.go', v => studio(+v)); on('.ed', v => editor(+v));
  on('.sv', v => saveIntro(+v)); if ($('#fr')) $('#fr').onclick = ownList;
  let sure = 0; $('#rm').onclick = e => { if (!sure++) { e.target.textContent = 'Точно удалить? Нажмите ещё раз'; return; } films = films.filter(x => x.id !== F.id); LS.set('films', films); DB.del('poster:' + F.id); home(); };
}
function saveIntro(ep) {
  screen(`${top_()}<h2>Сохранить видео</h2><div class="card"><p>Фильм проиграется один раз, и в это время запишется. Не закрывайте экран.</p><p>В видео попадут картинки, слова на экране, музыка и ваш голос, если вы озвучивали сами. Голос диктора телефон записать не даёт.</p><button class="big" id="go">Начать запись</button><button class="second" id="v">Сначала озвучить самой</button></div>`);
  on('[data-b]', filmPage); $('#v').onclick = () => editor(ep);
  $('#go').onclick = async () => {
    Sound.init(); const bad = (await buildScenes(F, ep)).some(s => s.img().tainted);
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream || bad) return toast('На этом телефоне сохранить видео не получится. Смотреть можно сколько угодно.');
    watch(ep, true);
  };
}
function ready(blob, ep) {
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm', name = F.title.replace(/[^\wа-яё -]/gi, '').trim() + (F.own ? '' : ' серия ' + (ep + 1)) + '.' + ext, url = URL.createObjectURL(blob), file = new File([blob], name, { type: blob.type });
  screen(`${top_()}<h2>Видео готово</h2><video src="${url}" controls playsinline style="width:100%;max-height:60dvh;border-radius:20px;background:#000"></video><button class="big" id="sh">Отправить или сохранить</button>`);
  on('[data-b]', filmPage);
  $('#sh').onclick = async () => { if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: F.title }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = url; a.download = name; a.click(); };
}
/* ---------- Слова и озвучка ---------- */
async function editor(ep) {
  const raw = rawScenes(F, ep), ks = raw.map((_, i) => sceneKey(F, ep, i)), has = await Promise.all(ks.map(k => DB.get('voice:' + k)));
  screen(`${top_()}<h2>Слова и голос</h2><p class="lead">Любую фразу можно переписать или наговорить самой.</p><div class="card">${raw.map((r, i) => `<div class="line" data-i="${i}"><div class="who">${i + 1}. ${r[1] === 'n' ? 'Рассказчик' : esc(WHO[r[1]](F))}</div><textarea aria-label="Слова, кадр ${i + 1}">${esc(textOf(F, ep, i, r))}</textarea><div class="row"><button class="second rc">${has[i] ? 'Записать заново' : 'Озвучить самой'}</button><button class="second pl" ${has[i] ? '' : 'hidden'}>Послушать</button></div></div>`).join('')}</div><button class="big" id="go">Готово</button>`);
  let R = null, stream = null; const stop = () => { try { R && R.state !== 'inactive' && R.stop(); } catch (e) {} };
  cleanup = () => { stop(); stream && stream.getTracks().forEach(t => t.stop()); };
  const back = () => studio(ep); on('[data-b]', back); $('#go').onclick = back;
  app.querySelectorAll('.line').forEach((l, i) => {
    l.querySelector('textarea').onchange = e => { const v = e.target.value.trim(); F.edit = F.edit || {}; if (F.own) F.own[i].text = v || F.own[i].text; else if (v) F.edit[ks[i]] = v; else delete F.edit[ks[i]]; save(); };
    const rc = l.querySelector('.rc'), pl = l.querySelector('.pl');
    rc.onclick = async () => {
      if (R && R.state === 'recording') { const mine = R.line === i; stop(); if (mine) return; }
      try { stream = stream || await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return toast('Разрешите микрофон в настройках телефона, и всё получится.'); }
      const ch = [], r = R = new MediaRecorder(stream); r.line = i; r.ondataavailable = e => e.data.size && ch.push(e.data);
      r.onstop = async () => { rc.classList.remove('rec'); rc.textContent = 'Записать заново'; pl.hidden = false; await DB.set('voice:' + ks[i], new Blob(ch, { type: r.mimeType })); toast('Записано. Голос прозвучит в фильме.'); };
      r.start(); rc.classList.add('rec'); rc.textContent = 'Говорите. Нажмите, чтобы закончить';
    };
    pl.onclick = async () => { const b = await DB.get('voice:' + ks[i]); if (b) new Audio(URL.createObjectURL(b)).play().catch(() => toast('Не получилось проиграть запись.')); };
  });
}
/* ---------- Своё кино ---------- */
const OWN = {
  who: { h: ['Героиня', 'H'], m: ['Герой', 'M'], hm: ['Вдвоём', 'HM'], p: ['Только место', ''], free: ['Опишу сама', ''] },
  act: [['Смотрит вдаль', 'looking into the distance, thoughtful'], ['Плачет', 'crying, tears'], ['Смеётся', 'laughing happily'], ['Читает письмо', 'reading an old letter'], ['Пьёт чай', 'drinking tea at a table'], ['Ссорится', 'arguing emotionally, dramatic gesture'], ['Обнимает', 'hugging tenderly'], ['Танцует', 'dancing'], ['Убегает', 'running away'], ['С котом', 'with a fluffy cat']],
  mood: { l: 'Про любовь', t: 'Тревожно', s: 'Грустно', h: 'Радостно' },
};
function ownList() {
  const n = F.own.length;
  screen(`${top_('Шаг 3 из 3')}<h2>Кадры вашего фильма</h2>${n ? `<div class="card">${F.own.map((s, i) => `<div class="line"><div class="who">Кадр ${i + 1}</div><div>${esc(s.text)}</div><div class="row"><button class="second ed" data-v="${i}">Изменить</button><button class="second rm" data-v="${i}">Убрать</button></div></div>`).join('')}</div>` : '<p class="lead">Начните с первого кадра: кто в нём, где он и что говорит.</p>'}
  ${n < 8 ? `<button class="${n < 2 ? 'big' : 'second'}" id="add">${n ? 'Добавить ещё кадр' : 'Снять первый кадр'}</button>` : ''}
  ${n > 1 ? `<div class="card"><label class="lab" for="t">Как назовём фильм?</label><input id="t" maxlength="40" value="${esc(F.title)}" placeholder="Например, Последний поезд"><button class="big" id="go">Собрать фильм</button></div>` : ''}`);
  on('[data-b]', () => n ? home() : who('m')); on('.ed', v => ownShot(+v)); on('.rm', v => { F.own.splice(+v, 1); ownList(); });
  if ($('#add')) $('#add').onclick = () => ownShot(n);
  if ($('#go')) $('#go').onclick = () => { F.title = $('#t').value.trim() || 'Фильм без названия'; save(); studio(0); };
}
function ownShot(i) {
  const s = { who: 'h', place: i ? F.own[i - 1]?.place || 'village' : 'village', act: 0, mood: 'l', voiceOf: 'n', text: '', free: '', ...(F.own[i] || {}) };
  const chips = (id, arr, cur) => `<div class="chips" data-k="${id}">${arr.map(([v, t]) => `<button class="chip" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div>`;
  const draw = () => {
    screen(`${top_('Кадр ' + (i + 1))}<div class="card"><div class="lab">Кто в кадре?</div>${chips('who', Object.entries(OWN.who).map(([k, v]) => [k, v[0]]), s.who)}
    ${s.who === 'free' ? `<label class="lab" for="fr">Что нарисовать?</label><textarea id="fr" maxlength="200" placeholder="Например, рыжий кот на крыше под звёздами">${esc(s.free)}</textarea>` : `<div class="lab">Где?</div><div class="places">${Object.keys(PLACES).map(p => `<button class="place" data-v="${p}" aria-pressed="${p === s.place}"><img src="img/${p}.jpg" alt=""><span>${PLACES[p][0]}</span></button>`).join('')}</div>${s.who === 'p' ? '' : `<div class="lab">Что происходит?</div>${chips('act', OWN.act.map((a, k) => [k, a[0]]), s.act)}`}`}
    <div class="lab">Кто говорит?</div>${chips('voiceOf', [['n', 'Рассказчик'], ['h', esc(F.her.name)], ['m', esc(F.him.name)]], s.voiceOf)}
    <label class="lab" for="tx">Какие слова?</label><textarea id="tx" maxlength="220" placeholder="Нажмите микрофон на клавиатуре, и можно наговорить">${esc(s.text)}</textarea><button class="second" id="idea">Подскажите фразу</button>
    <div class="lab">Какая музыка?</div>${chips('mood', Object.entries(OWN.mood), s.mood)}</div><button class="big" id="go">Кадр готов</button>`);
    const keep = () => { s.text = $('#tx').value; if ($('#fr')) s.free = $('#fr').value; };
    on('[data-b]', ownList);
    on('.chip', (v, e) => { const k = e.parentNode.dataset.k; keep(); s[k] = k === 'act' ? +v : v; if (k === 'who') { const y = scrollY; draw(); scrollTo(0, y); } else e.parentNode.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === e)); });
    on('.place', (v, e) => { s.place = v; app.querySelectorAll('.place').forEach(x => x.setAttribute('aria-pressed', x === e)); });
    $('#idea').onclick = () => { $('#tx').value = IDEAS[Math.floor(Math.random() * IDEAS.length)]; };
    $('#go').onclick = async e => {
      keep(); s.text = s.text.trim(); if (!s.text) { $('#tx').focus(); return toast('Напишите, что звучит в этом кадре.'); }
      if (s.who === 'free' && !s.free.trim()) { $('#fr').focus(); return toast('Опишите, что нарисовать.'); }
      const act = OWN.act[s.act][1], h = desc(F.her, HER, 'h'), m = desc(F.him, HIM, 'm'), pl = PLACES[s.place][1];
      if (s.who === 'p') s.p = null;
      else if (s.who === 'free') { e.target.disabled = true; e.target.textContent = 'Объясняем художнику…'; s.p = await toEnglish(s.free.trim()) + STYLE; }
      else s.p = (s.who === 'hm' ? `${h} and ${m} together, ${act}` : `${s.who === 'h' ? h : m}, ${act}`) + `, ${pl}` + STYLE;
      const old = F.own[i]; s.seed = old && old.p === s.p ? old.seed : s.who === 'h' ? F.her.seed : s.who === 'm' ? F.him.seed : 1 + Math.floor(Math.random() * 9e5);
      F.own[i] = s; if (s.p) Painter.want(s.p, s.seed, 3); if (F.title) save(); ownList();
    };
  };
  draw();
}
async function toEnglish(t) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch('https://text.pollinations.ai/' + encodeURIComponent('Translate this picture description into English. Reply with the translation only: ' + t) + '?model=openai', { signal: ctl.signal });
    const x = (await r.text()).trim(); if (r.ok && x && x.length < 500 && !/[<{]/.test(x) && /[a-z]{3}/i.test(x)) return x;
  } catch (e) {} finally { clearTimeout(tm); }
  return t;
}
/* ---------- Афиша ---------- */
function poster() {
  try {
    const c = document.createElement('canvas'); c.width = 400; c.height = 600; const x = c.getContext('2d');
    const im = F.own ? imgOf(F, '#0', 'n')() : imgOf(F, 'H', 'h')(); if (!im.naturalWidth) return;
    const k = Math.max(400 / im.naturalWidth, 600 / im.naturalHeight); x.drawImage(im, (400 - im.naturalWidth * k) / 2, 0, im.naturalWidth * k, im.naturalHeight * k);
    const g = x.createLinearGradient(0, 280, 0, 600); g.addColorStop(0, 'rgba(40,2,12,0)'); g.addColorStop(.75, 'rgba(40,2,12,.94)'); x.fillStyle = g; x.fillRect(0, 0, 400, 600);
    x.textAlign = 'center'; x.fillStyle = '#fff1d8'; x.font = '400 50px Oran,Georgia,serif'; const ls = []; let l = ''; F.title.split(' ').forEach(w => { const n = l ? l + ' ' + w : w; if (x.measureText(n).width > 360 && l) { ls.push(l); l = w; } else l = n; }); ls.push(l);
    ls.forEach((t, i) => x.fillText(t, 200, 545 - (ls.length - 1 - i) * 50)); x.fillStyle = '#f5b942'; x.font = '600 18px Golos,sans-serif'; x.fillText('Режиссёр ' + director(), 200, 580);
    const id = F.id; c.toBlob(b => b && DB.set('poster:' + id, b), 'image/jpeg', .85);
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.hidden && proj && !proj.dead && !proj.paused && !proj.silent) proj.canvas.click(); });
home();
