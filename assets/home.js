// Search all courses, in either language. TOPICS (assets/topics.js) has the names of the topics.
// The full text comes from assets/search-en.js or search-hi.js, loaded when the search is first used.
const input = $('#find'), note = $('#hitnote'), results = $('#results');
const nameOnly = TOPICS.map(([en, hi, course, week, link]) => ({ names: [en, hi], about: `${course} ${week}`, text: '', course, week, link }));
const LANGS = { en: 'en', [HINGLISH]: 'hi' }, full = {}, waiting = {};
const loadText = lang => waiting[lang] ??= new Promise(done => {
  const s = document.createElement('script');
  s.src = `assets/search-${lang}.js`;
  s.onload = () => {
    full[lang] = SEARCH[lang].flatMap(([page, course, list]) => list.map(([id, en, hi, week, text]) => ({ names: [en, hi], about: `${course} ${week}`, text, course, week, link: `${page}#${id}`, practice: page.endsWith('practice.html') })));
    done(true);
  };
  s.onerror = () => { delete waiting[lang]; done(false); };
  document.head.append(s);
});

const showGroup = (title, found, q) => {
  if (!found.length) return;
  const h = document.createElement('h2'), ul = document.createElement('ul'), more = document.createElement('button');
  h.textContent = `${title} (${found.length})`;
  const add = n => {
    found.slice(ul.children.length, ul.children.length + n).forEach(s => {
      const li = document.createElement('li'), [page, id] = s.link.split('#');
      li.append(resultLink(s, q, `${page}?find=${encodeURIComponent(q.text.trim())}#${id}`, [s.course, s.week].filter(Boolean).join(', ')));
      ul.append(li);
    });
    more.hidden = ul.children.length >= found.length;
  };
  more.type = 'button';
  more.textContent = T('Show more', 'Aur dikhao');
  more.onclick = () => add(20);
  add(6);
  results.append(h, ul, more);
};
const run = () => {
  const text = input.value.trim(), lang = LANGS[root.lang], other = lang === 'en' ? 'hi' : 'en';
  results.replaceChildren();
  note.textContent = '';
  if (!text) return;
  if (!full[lang]) loadText(lang).then(ok => { if (ok) run(); });
  const { q, found, fixed, some } = search(text, full[lang] || nameOnly, full[other]);
  // Before giving up or correcting the spelling, look into the other language too.
  if (full[lang] && !full[other] && (!found.length || fixed || some)) loadText(other).then(ok => { if (ok) run(); });
  if (fixed) note.textContent = T(`Nothing for “${text}”. Showing “${fixed}”.`, `“${text}” nahi mila. “${fixed}” dikha rahe hain.`);
  else if (some && full[lang]) note.textContent = T('No topic has all these words. The closest ones:', 'Ye saare words ek saath kahin nahi mile. Sabse paas wale:');
  else if (!found.length) note.textContent = full[lang] || !waiting[lang] ? T('Nothing found. Try a shorter word, such as "adam" or "scrum".', 'Kuch nahi mila. Chhota word try karo, jaise "adam" ya "scrum".') : T('Searching…', 'Dhoond rahe hain…');
  showGroup(T('In the notes', 'Notes mein'), found.filter(s => !s.practice), q);
  showGroup(T('Practice questions', 'Practice questions'), found.filter(s => s.practice), q);
};
let timer;
input.oninput = () => { clearTimeout(timer); timer = setTimeout(run, 120); };
input.onfocus = () => loadText(LANGS[root.lang]);
input.onkeydown = e => { if (e.key === 'Enter') { clearTimeout(timer); run(); results.querySelector('a')?.click(); } };
document.addEventListener('langchange', run);
// The search in the menu of a page can hand its words over: index.html?q=words
input.value ||= new URLSearchParams(location.search).get('q') || '';
addEventListener('DOMContentLoaded', run);
