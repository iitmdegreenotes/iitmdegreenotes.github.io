// Shared by every page: language, theme, topic menu, topic search, answers, printing.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const root = document.documentElement;

// Theme. The saved choice is applied in <head>, before the page paints.
const themeButton = $('#theme');
const labelTheme = () => {
  const dark = root.dataset.theme === 'dark';
  themeButton.textContent = dark ? 'Light' : 'Dark';
  themeButton.setAttribute('aria-label', dark ? 'Light mode' : 'Dark mode');
};
themeButton.onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.notesTheme = root.dataset.theme; } catch (e) {}
  labelTheme();
};
labelTheme();

// Language. The page holds English; the Hinglish for the same element is in its data-hi attribute.
// In data-hi, {1} stands for the first formula, code or input of the English text, and <a 2> for its second tag, and so on.
// <head> sets the lang of <html> from the saved choice, and the text is swapped once the page has loaded.
const HINGLISH = 'hi-Latn', langButton = $('#lang');
const T = (en, hi) => root.lang === HINGLISH ? hi : en;
const whole = e => /^(code|input|output)$/i.test(e.tagName) || /^katex/.test(e.getAttribute('class'));
const plain = e => /^(b|strong|i|em|sub|sup|br)$/i.test(e.tagName) && !e.attributes.length;
const parts = (el, list = []) => {
  for (const c of el.children) {
    if (!plain(c)) list.push(c);
    if (!whole(c)) parts(c, list);
  }
  return list;
};
const saved = new WeakMap();
const templates = el => {
  if (saved.has(el)) return saved.get(el);
  const copy = el.cloneNode(true);
  parts(copy).forEach((p, i) => {
    if (!whole(p)) { p.setAttribute('data-k', i); return; }
    const mark = document.createElement('i');
    mark.dataset.k = i;
    p.replaceWith(mark);
  });
  const hi = el.dataset.hi.replace(/\{(\d+)\}/g, (m, n) => `<i data-k="${n - 1}"></i>`).replace(/<([\w-]+) (\d+)>/g, (m, tag, n) => `<${tag} data-k="${n - 1}">`);
  const both = { parts: parts(el), en: copy.innerHTML, hi };
  saved.set(el, both);
  return both;
};
const swapText = el => {
  if (el.tagName === 'PRE') { [el.innerHTML, el.dataset.hi] = [el.dataset.hi, el.innerHTML]; return; }
  // Put the page's own formulas, inputs and links back into the new sentence.
  const t = templates(el);
  el.innerHTML = T(t.en, t.hi);
  el.querySelectorAll('[data-k]').forEach(mark => {
    const part = t.parts[mark.dataset.k];
    if (!whole(part)) part.replaceChildren(...mark.childNodes);
    mark.replaceWith(part);
  });
};
let shown = 'en';
const showLanguage = () => {
  langButton.textContent = T('Hinglish', 'English');
  langButton.setAttribute('aria-label', T('Hinglish mein padho', 'Read in English'));
  if (root.lang !== shown) {
    shown = root.lang;
    $$('[data-hi]').forEach(swapText);
    for (const name of ['aria-label', 'placeholder', 'alt', 'title', 'content']) {
      const other = 'data-hi-' + name;
      $$(`[${other}]`).forEach(el => {
        const now = el.getAttribute(name);
        el.setAttribute(name, el.getAttribute(other));
        el.setAttribute(other, now);
      });
    }
    document.dispatchEvent(new Event('langchange'));
  }
  root.classList.remove('wait');
};
let spot = {};
langButton.onclick = () => {
  // Keep the line being read at the same height on the screen.
  const bar = $('.top').offsetHeight, seen = $$('main [data-hi]').filter(e => {
    const r = e.getBoundingClientRect();
    return r.height && r.bottom > bar && r.top < innerHeight && (!e.checkVisibility || e.checkVisibility());
  });
  const line = scrollY > 0 && (spot.y === scrollY ? spot.line : seen.find(e => e.getBoundingClientRect().top >= bar) || seen[0]);
  const before = line && line.getBoundingClientRect().top;
  root.style.overflowAnchor = 'none';
  root.lang = T(HINGLISH, 'en');
  try { localStorage.notesLang = root.lang; } catch (e) {}
  showLanguage();
  if (line) scrollBy({ top: line.getBoundingClientRect().top - before, behavior: 'instant' });
  spot = { line, y: scrollY };
  requestAnimationFrame(() => { root.style.overflowAnchor = ''; });
};
addEventListener('DOMContentLoaded', showLanguage);
// The browser's Back button can bring back a page that was left in the other language.
addEventListener('pageshow', e => {
  if (!e.persisted) return;
  try { root.lang = localStorage.notesLang || root.lang; } catch (e) {}
  showLanguage();
});

const nav = $('#nav');
if (nav) {
  const menu = $('#menu'), where = $('#where'), groups = [...nav.querySelectorAll('details')];
  const search = $('#navq'), none = $('#navnone');

  const showMenu = open => { nav.classList.toggle('show', open); menu.setAttribute('aria-expanded', open); };
  menu.onclick = () => showMenu(!nav.classList.contains('show'));
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('show')) { showMenu(false); menu.focus(); } });
  nav.addEventListener('click', e => { if (e.target.closest('a')) showMenu(false); });

  // Each topic link, the heading it points to, and the text under that heading.
  const topics = [...nav.querySelectorAll('li a')].map(a => ({
    a, group: a.closest('details'), el: document.getElementById(decodeURIComponent(a.hash.slice(1)))
  })).filter(t => t.el);
  const textUnder = t => {
    let s = t.a.textContent;
    if (/^H[23]$/.test(t.el.tagName))
      for (let n = t.el.nextElementSibling; n && !/^H[23]$/.test(n.tagName); n = n.nextElementSibling) s += ' ' + n.textContent;
    return s.toLowerCase();
  };
  search.oninput = () => {
    const q = search.value.trim().toLowerCase();
    let hits = 0;
    topics.forEach(t => {
      t.text ??= textUnder(t);
      const hit = !q || t.text.includes(q);
      t.a.parentNode.hidden = !hit;
      hits += hit;
    });
    groups.forEach(g => {
      const any = [...g.querySelectorAll('li')].some(li => !li.hidden);
      g.hidden = !any;
      g.open = q ? any : g === current?.group;
    });
    none.hidden = hits > 0;
  };

  // Highlight the topic being read and name it in the top bar.
  let current;
  const reading = parseFloat(getComputedStyle(root).scrollPaddingTop) + 46;
  const nameTopic = () => {
    if (!current) { where.textContent = T(where.dataset.en, where.dataset.hinglish); return; }
    const title = current.group.querySelector('summary').textContent;
    const week = title.match(/^Week \d+( Part \d)?/);
    where.textContent = week && /^H/.test(current.el.tagName) ? week[0] + ': ' + current.a.textContent : title;
  };
  const spy = () => {
    let best, nearest = -Infinity;
    for (const t of topics) {
      const { top, height } = t.el.getBoundingClientRect();
      if (height && top < reading && top >= nearest) { best = t; nearest = top; }
    }
    if (best === current) return;
    current?.a.classList.remove('on');
    current = best;
    nameTopic();
    if (!best) return;
    best.a.classList.add('on');
    if (!search.value) groups.forEach(g => { g.open = g === best.group; });
    if (innerWidth > 900) {
      const r = best.a.getBoundingClientRect();
      if (r.bottom > innerHeight || r.top < 60) nav.scrollTop += r.top - innerHeight / 2;
    }
  };
  let waiting = false;
  addEventListener('scroll', () => {
    if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; spy(); }); }
  }, { passive: true });
  spy();

  // Open or close every answer: on the whole page, or in one practice set.
  const answerButtons = $$('#allanswers, .openall');
  const answers = b => b.id ? $$('main details') : [...b.parentNode.querySelectorAll('details')];
  const labelAnswers = b => {
    b.textContent = b.dataset.open ? T('Close all answers', 'Saare answers band karo') : T('Open all answers', 'Saare answers kholo');
  };
  answerButtons.forEach(b => {
    b.onclick = () => {
      const open = !answers(b).every(d => d.open);
      answers(b).forEach(d => { d.open = open; });
      b.dataset.open = open ? 'yes' : '';
      labelAnswers(b);
    };
  });

  document.addEventListener('langchange', () => {
    topics.forEach(t => { t.text = undefined; });
    if (search.value) search.oninput();
    nameTopic();
    answerButtons.forEach(labelAnswers);
  });
}

// Print in light colours with every answer open, then put things back.
let closed = [], themeBefore;
addEventListener('beforeprint', () => {
  closed = $$('main details:not([open])');
  closed.forEach(d => { d.open = true; });
  themeBefore = root.dataset.theme;
  root.dataset.theme = 'light';
});
addEventListener('afterprint', () => {
  closed.forEach(d => { d.open = false; });
  root.dataset.theme = themeBefore;
});
