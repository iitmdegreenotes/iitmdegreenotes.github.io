// Practice pages: choose an exam or a paper, and try the options before reading the answer.
const asks = $$('.ask'), tabs = $$('.pick button'), paper = $('#paper');
const orderOf = Object.fromEntries([...paper.options].filter(o => o.value).map(o => [o.value, +o.dataset.order]));
const examOf = Object.fromEntries([...paper.options].filter(o => o.value).map(o => [o.value, o.dataset.exam]));
let exam = 'all';

const show = () => {
  let n = 0, real = 0;
  asks.forEach(a => {
    const from = a.dataset.papers.split(' ').map(x => x.split(':')).filter(([p]) => paper.value ? p === paper.value : exam === 'all' || examOf[p] === exam);
    // Papers are listed oldest first, so the first one left decides the place.
    if (from.length) a.place = orderOf[from[0][0]] * 1000 + +from[0][1];
    a.classList.toggle('off', !from.length);
    if (from.length) { n++; real += from.length; }
    $(`nav a[href="#${a.firstElementChild.id}"]`).parentNode.classList.toggle('off', !from.length);
  });
  $$('.weekset').forEach(w => {
    const list = $(`nav details[data-week="${w.id}"] ol`);
    const shown = asks.filter(a => a.parentNode === w && !a.classList.contains('off'));
    // Questions of one set stay together, at the place of the oldest one.
    const place = a => Math.min(...shown.filter(b => b === a || (a.dataset.set && b.dataset.set === a.dataset.set)).map(b => b.place));
    shown.sort((a, b) => place(a) - place(b)).forEach(a => {
      w.append(a);
      list.append($(`nav a[href="#${a.firstElementChild.id}"]`).parentNode);
    });
    const any = !!w.querySelector('.ask:not(.off)');
    w.classList.toggle('off', !any);
    $(`nav details[data-week="${w.id}"]`).classList.toggle('off', !any);
  });
  tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.exam === exam));
  $('#none').hidden = n > 0;
  $('#count').hidden = !n;
  $('#count').textContent = T(`${n} practice questions, covering ${real} questions from the real papers.`, `${n} practice questions, jo asli papers ke ${real} questions cover karte hain.`);
};
tabs.forEach(b => b.onclick = () => {
  exam = b.dataset.exam;
  paper.value = '';
  show();
  // Start the new list from its beginning.
  if (scrollY > paper.parentNode.offsetTop) paper.parentNode.scrollIntoView({ behavior: 'instant' });
});
paper.onchange = () => { exam = paper.value ? examOf[paper.value] : exam; show(); };

const verdict = (b, ok) => {
  b.classList.add(ok ? 'right' : 'wrong');
  const em = document.createElement('em');
  em.dataset.ok = ok ? 'yes' : '';
  em.textContent = ok ? T('Correct', 'Sahi') : T('Not this one', 'Ye nahi');
  b.append(em);
};
const mark = ask => {
  const all = [...ask.querySelectorAll('.opts button')];
  all.forEach(b => { b.classList.remove('right', 'wrong'); b.querySelector('em')?.remove(); });
  all.forEach(b => {
    const ok = b.hasAttribute('data-ok');
    if (ok) verdict(b, true);
    else if (b.getAttribute('aria-pressed') === 'true') verdict(b, false);
  });
  ask.querySelector('details').open = true;
};
asks.forEach(ask => {
  const many = ask.querySelector('.check');
  ask.querySelectorAll('.opts button').forEach(b => {
    b.onclick = () => {
      if (many) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); return; }
      ask.querySelectorAll('.opts button').forEach(x => x.setAttribute('aria-pressed', x === b));
      mark(ask);
    };
  });
  if (many) many.onclick = () => mark(ask);
});

document.addEventListener('langchange', () => {
  show();
  $$('.opts em').forEach(em => { em.textContent = em.dataset.ok ? T('Correct', 'Sahi') : T('Not this one', 'Ye nahi'); });
});
// A link such as practice.html?exam=q2 opens that section. A link to one question always shows it.
const asked = new URLSearchParams(location.search).get('exam');
if (tabs.some(b => b.dataset.exam === asked)) exam = asked;
const reveal = () => {
  const el = location.hash && document.getElementById(location.hash.slice(1));
  if (el && el.closest('.off')) { exam = 'all'; paper.value = ''; show(); el.scrollIntoView(); }
};
show();
reveal();
addEventListener('hashchange', reveal);
