// Search topics from every course, in either language. TOPICS comes from assets/topics.js.
const input = $('#find'), hits = $('#hits'), note = $('#hitnote');
const index = TOPICS.map(([en, hi, course, week, link]) => ({ en, hi, course, week, link, name: `${en} | ${hi}`.toLowerCase(), all: `${en} ${hi} ${course} ${week}`.toLowerCase() }));
input.oninput = () => {
  const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  hits.replaceChildren();
  note.textContent = '';
  if (!words.length) return;
  const found = index.filter(t => words.every(w => t.all.includes(w)))
    .sort((a, b) => b.name.startsWith(words[0]) - a.name.startsWith(words[0]) || b.name.includes(words[0]) - a.name.includes(words[0]));
  found.slice(0, 8).forEach(t => {
    const li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('b'), s = document.createElement('span');
    a.href = t.link; b.textContent = T(t.en, t.hi); s.textContent = [t.course, t.week].filter(Boolean).join(', ');
    a.append(b, s); li.append(a); hits.append(li);
  });
  note.textContent = !found.length ? T('No topic with that name. Try a shorter word, such as "adam" or "scrum".', 'Is naam ka topic nahi mila. Chhota word try karo, jaise "adam" ya "scrum".')
    : found.length > 8 ? T(`${found.length} topics found, showing the first 8.`, `${found.length} topics mile, pehle 8 dikh rahe hain.`) : '';
};
document.addEventListener('langchange', () => input.oninput());
