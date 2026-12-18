'use strict';
(() => {
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* Header: border on scroll, mobile menu */
const header = $('[data-header]');
if (header) {
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
  onScroll(); window.addEventListener('scroll', onScroll, {passive: true});
  const toggle = $('.menu-toggle', header);
  const nav = $('#site-nav');
  const setOpen = open => {
    toggle.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('nav-open', open);
    if (open) nav.querySelector('a')?.focus();
  };
  toggle?.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  nav?.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('nav-open')) { setOpen(false); toggle.focus(); } });
  window.matchMedia('(min-width: 901px)').addEventListener('change', e => { if (e.matches) setOpen(false); });
}

/* Reveal on scroll */
const revealables = $$('[data-reveal]');
if ('IntersectionObserver' in window && !motion.matches) {
  const io = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
  }), {rootMargin: '0px 0px -8% 0px', threshold: 0.08});
  revealables.forEach(el => io.observe(el));
} else revealables.forEach(el => el.classList.add('in'));

/* App Store badge fallback: plain text if Apple's badge image can't load */
$$('.store-badge img').forEach(img => {
  const fail = () => img.closest('.store-badge').classList.add('fallback');
  if (img.complete && img.naturalWidth === 0) fail(); else img.addEventListener('error', fail, {once: true});
});

/* Laser Pup video */
const video = $('#laser-pup');
const videoToggle = $('#video-toggle');
if (video && videoToggle) {
  let videoWanted = !motion.matches;
  const update = () => {
    videoToggle.textContent = video.paused ? '▶' : 'Ⅱ';
    videoToggle.setAttribute('aria-label', video.paused ? 'Play animation' : 'Pause animation');
    videoToggle.setAttribute('aria-pressed', String(!video.paused));
  };
  const play = async () => { try { video.preload = 'auto'; await video.play(); } catch { update(); } };
  video.addEventListener('play', update);
  video.addEventListener('pause', update);
  videoToggle.addEventListener('click', () => { videoWanted = video.paused; if (videoWanted) play(); else video.pause(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && videoWanted && !document.hidden) play(); else video.pause();
    }, {threshold: 0.1}).observe(video);
  } else if (videoWanted) play();
  document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); });
  motion.addEventListener('change', () => { if (motion.matches) { videoWanted = false; video.pause(); } });
}

/* Pointer tilt on art (fine pointers only) */
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  $$('.video-stage,.record-art').forEach(surface => {
    surface.addEventListener('pointermove', event => {
      if (motion.matches) return;
      const rect = surface.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      surface.style.transform = `perspective(1000px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg)`;
    });
    surface.addEventListener('pointerleave', () => { surface.style.transform = ''; });
  });
}

/* Ask Euterpe prompt machine (prompts written for this site) */
const prompts = [
  'Write a melody using only three notes. Make the silence do the rest.',
  'Take a familiar chord progression. Change just one note in every chord.',
  'Play a bright melody as slowly as you can. Find the melancholy hiding inside it.',
  'Write a call and response between your lowest note and your highest.',
  'Start with a rhythm you can tap on a table. Let the pitches arrive later.',
  'Make a four-bar phrase. Repeat it three times, changing only the ending.',
  'Turn a sentence from the nearest book into a rhythm. Build a melody around it.',
  'Play something gentle in an unusual meter. Keep it human.',
  'Write a tune that ends where you expected it to begin.',
  'Choose one open string as a drone. Find a small melody above it.'
];
const promptEl = $('#prompt');
const promptBtn = $('#new-prompt');
if (promptEl && promptBtn) {
  let promptIndex = 0;
  promptBtn.addEventListener('click', () => {
    promptIndex = (promptIndex + 1 + Math.floor(Math.random() * (prompts.length - 1))) % prompts.length;
    promptEl.classList.add('swap');
    setTimeout(() => { promptEl.textContent = prompts[promptIndex]; promptEl.classList.remove('swap'); }, motion.matches ? 0 : 180);
  });
}

/* Music previews (streamed from Apple, never autoplayed) */
const audio = $('#preview-audio');
const music = $('#music');
const status = $('#audio-status');
const playButtons = $$('.play-preview');
if (audio && music && status && playButtons.length) {
  let tracks, activeTrack = -1, requestId = 0;
  const tracksReady = fetch('assets/music.json').then(r => { if (!r.ok) throw new Error('unavailable'); return r.json(); })
    .then(data => { tracks = data; })
    .catch(() => { status.textContent = 'Previews are unavailable. You can still listen through the Apple Music links.'; playButtons.forEach(b => { b.disabled = true; }); });
  const sync = () => playButtons.forEach((button, index) => {
    const playing = index === activeTrack && !audio.paused;
    button.setAttribute('aria-pressed', String(playing));
    if (tracks) button.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${tracks[index].track} preview`);
  });
  playButtons.forEach((button, index) => button.addEventListener('click', async () => {
    const thisRequest = ++requestId;
    await tracksReady;
    if (!tracks || thisRequest !== requestId) return;
    if (activeTrack === index && !audio.paused) { audio.pause(); return; }
    if (activeTrack !== index) { audio.pause(); activeTrack = index; audio.src = tracks[index].preview; }
    status.textContent = `Loading ${tracks[index].track}…`;
    music.dataset.playing = tracks[index].slug;
    try {
      await audio.play();
      if (thisRequest === requestId) status.textContent = `Playing “${tracks[index].track}” · ${tracks[index].artist} · Apple Music preview`;
    } catch {
      if (thisRequest === requestId) status.textContent = 'This preview could not play. Use the Apple Music link to listen.';
    }
    sync();
  }));
  audio.addEventListener('play', sync);
  audio.addEventListener('pause', () => { sync(); if (tracks && activeTrack >= 0) status.textContent = `Paused · ${tracks[activeTrack].track}`; });
  audio.addEventListener('ended', () => { sync(); status.textContent = 'Preview finished. Hear the full track on Apple Music.'; });
  audio.addEventListener('error', () => { sync(); status.textContent = 'This preview is unavailable. Use the Apple Music link to listen.'; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause(); });
}

/* Rome sampler: ten questions written for this site */
const quizEl = $('[data-quiz]');
if (quizEl) {
  const ROME_URL = 'https://apps.apple.com/us/app/rome-the-eternal-legacy/id6761012792';
  const Q = [
    {era: 'Kingdom · 753 BC', q: 'By tradition, in what year was Rome founded?', a: ['753 BC', '509 BC', '264 BC', '44 BC'], c: 0,
     why: 'Roman writers dated the founding by Romulus to 753 BC. 509 BC is when the last king was expelled and the Republic began.'},
    {era: 'Republic · 218 BC', q: 'Which Carthaginian general crossed the Alps with war elephants?', a: ['Hamilcar Barca', 'Hasdrubal', 'Hannibal', 'Mago'], c: 2,
     why: 'Hannibal led his army over the Alps in 218 BC, early in the Second Punic War.'},
    {era: 'Republic · 49 BC', q: 'Who crossed the Rubicon in 49 BC, starting a civil war?', a: ['Pompey', 'Julius Caesar', 'Mark Antony', 'Crassus'], c: 1,
     why: 'Bringing his army across the Rubicon into Italy put Caesar at war with the Senate and Pompey.'},
    {era: 'Empire · 27 BC', q: 'Who became Rome’s first emperor?', a: ['Augustus', 'Julius Caesar', 'Tiberius', 'Nero'], c: 0,
     why: 'Octavian took the name Augustus in 27 BC. Caesar was dictator but never emperor.'},
    {era: 'Empire · AD 79', q: 'Which volcano buried Pompeii in AD 79?', a: ['Etna', 'Stromboli', 'Vesuvius', 'Vulcano'], c: 2,
     why: 'Vesuvius buried Pompeii and Herculaneum, preserving them for later excavation.'},
    {era: 'Empire · AD 80', q: 'True or false: the Colosseum was originally called the Flavian Amphitheatre.', a: ['True', 'False'], c: 0,
     why: 'True. It was built under the Flavian emperors Vespasian and Titus and opened in AD 80.'},
    {era: 'Empire · AD 117', q: 'Under which emperor did the empire reach its greatest size?', a: ['Hadrian', 'Trajan', 'Marcus Aurelius', 'Caligula'], c: 1,
     why: 'Trajan’s conquests, including Dacia and, briefly, Mesopotamia, took the empire to its peak around AD 117.'},
    {era: 'Late antiquity · AD 330', q: 'Which emperor refounded Byzantium as his new capital in AD 330?', a: ['Diocletian', 'Theodosius I', 'Justinian', 'Constantine'], c: 3,
     why: 'Constantine dedicated the city in 330. It took his name: Constantinople.'},
    {era: 'The West falls · AD 476', q: 'Who deposed Romulus Augustulus, the last emperor in the West, in 476?', a: ['Odoacer', 'Alaric', 'Attila', 'Theodoric'], c: 0,
     why: 'Odoacer deposed him in 476 and ruled Italy as king. Alaric sacked Rome in 410.'},
    {era: 'Byzantium · 1453', q: 'Which Ottoman sultan took Constantinople in 1453?', a: ['Suleiman the Magnificent', 'Osman I', 'Mehmed II', 'Selim I'], c: 2,
     why: 'Mehmed II’s siege ended the Eastern Roman Empire, almost 1,500 years after Augustus.'}
  ];
  const ranks = [[10, 'Emperor', 'A perfect run. The purple suits you.'], [8, 'Senator', 'Sharp work. The Curia would be glad to have you.'],
    [6, 'Centurion', 'Solid. A few more campaigns and you’ll be giving the orders.'], [4, 'Legionary', 'You held the line. There’s a lot more history to march through.'],
    [0, 'Plebeian', 'Every legend starts somewhere. The full game teaches as it goes.']];
  let i = 0, score = 0;
  const esc = s => s.replace(/[&<>"]/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch]));
  const render = () => {
    const item = Q[i];
    quizEl.innerHTML = `
      <div class="quiz-top"><span>Question ${i + 1} of ${Q.length}</span><span>Score ${score}</span></div>
      <div class="quiz-bar" aria-hidden="true"><i style="width:${(i / Q.length) * 100}%"></i></div>
      <p class="quiz-era">${esc(item.era)}</p>
      <h3 class="quiz-q" tabindex="-1">${esc(item.q)}</h3>
      <div class="quiz-options" role="group" aria-label="Answers">${item.a.map((opt, n) => `<button type="button" data-n="${n}"><b>${'ABCD'[n]}</b><span>${esc(opt)}</span></button>`).join('')}</div>
      <p class="quiz-feedback" aria-live="polite"></p>
      <div class="quiz-next"></div>`;
    requestAnimationFrame(() => { const bar = $('.quiz-bar i', quizEl); if (bar) bar.style.width = `${((i) / Q.length) * 100}%`; });
  };
  const answer = n => {
    const item = Q[i];
    const buttons = $$('.quiz-options button', quizEl);
    const right = n === item.c;
    if (right) score++;
    buttons.forEach((b, k) => { b.disabled = true; b.classList.add(k === item.c ? 'correct' : k === n ? 'wrong' : 'dim'); });
    $('.quiz-top span:last-child', quizEl).textContent = `Score ${score}`;
    $('.quiz-bar i', quizEl).style.width = `${((i + 1) / Q.length) * 100}%`;
    $('.quiz-feedback', quizEl).innerHTML = `<strong>${right ? 'Correct.' : `Not quite. It’s ${esc(item.a[item.c])}.`}</strong> ${esc(item.why)}`;
    const last = i === Q.length - 1;
    $('.quiz-next', quizEl).innerHTML = `<button class="button button-dark" type="button" data-next>${last ? 'See your rank' : 'Next question'} <span aria-hidden="true">→</span></button>`;
    $('[data-next]', quizEl).focus({preventScroll: true});
  };
  const finish = () => {
    const [, title, line] = ranks.find(r => score >= r[0]);
    quizEl.innerHTML = `
      <div class="quiz-result" tabindex="-1">
        <p class="quiz-rank">Your rank</p>
        <p class="quiz-score">${score}<span style="font-size:.4em;color:#6d624c">/${Q.length}</span></p>
        <p class="quiz-rank"><strong>${title}</strong></p>
        <p>${line} The full campaign has 2,000 questions across 20 chapters.</p>
        <div class="cta-row"><a class="button button-dark" href="${ROME_URL}" target="_blank" rel="noopener">Get the full game · $2.99 <span aria-hidden="true">↗</span></a><button class="text-link" type="button" data-restart>Play again</button></div>
      </div>`;
    $('.quiz-result', quizEl).focus({preventScroll: true});
  };
  quizEl.addEventListener('click', e => {
    const opt = e.target.closest('.quiz-options button');
    if (opt && !opt.disabled) return answer(Number(opt.dataset.n));
    if (e.target.closest('[data-next]')) {
      if (i === Q.length - 1) return finish();
      i++; render(); $('.quiz-q', quizEl).focus({preventScroll: true});
      return;
    }
    if (e.target.closest('[data-restart]')) { i = 0; score = 0; render(); $('.quiz-q', quizEl).focus({preventScroll: true}); }
  });
  render();
}
})();
