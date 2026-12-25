// Search for every page. The menu on the left searches the page, the home page searches all courses.
// A result leads to the words themselves: it opens the answer they are in, marks them and scrolls to them.
const SMALL_WORDS = new Set('a an the of is are in on to for and or what how why which ka ke ki ko hai hain kya kaise mein'.split(' '));
const DASH = "[-‐‑–’']?";
// Words are matched from their beginning, so "ram" does not find "program". Safari before 16.4 cannot do this.
const START = (() => { try { return !!new RegExp('(?<!a)b'); } catch (e) { return false; } })();

const wordPattern = (word, start) => {
  const chars = [...word.toLowerCase()];
  let s = chars.map((c, i) => {
    if (/[-‐‑–]/.test(c) && chars.length > 1) return '[-‐‑–\\s]?';
    if (/[’']/.test(c)) return '';
    // "neurons" also finds "neuron".
    const one = c.replace(/[\\^$.*+?()[\]{}|/]/, '\\$&') + (c === 's' && i > 2 && i === chars.length - 1 && chars[i - 1] !== 's' ? '?' : '');
    return i && /[\p{L}\p{N}]/u.test(chars[i - 1]) && /[\p{L}\p{N}]/u.test(c) ? DASH + one : one;
  }).join('');
  // A letter may follow a number, as in the heading "6 Adam", where only the design makes the space.
  if (start && /^\p{L}/u.test(word)) s = '(?<!\\p{L})' + s;
  if (start && /^\p{N}/u.test(word)) s = '(?<![\\p{L}\\p{N}])' + s;
  // Very short words count only as whole words, and "week 1" is not "week 12".
  if (/^[\p{L}\p{N}]{1,2}$/u.test(word)) s += '(?![\\p{L}\\p{N}])';
  else if (/\d$/.test(word)) s += '(?!\\d)';
  return s;
};
const readQuery = (text, start = START) => {
  const all = text.trim().split(/\s+/).filter(Boolean), big = all.filter(w => !SMALL_WORDS.has(w.toLowerCase()));
  const phrase = all.map((w, i) => wordPattern(w, !i && start)).join('[^\\p{L}\\p{N}\\n]*'), words = (big.length ? big : all).map(w => wordPattern(w, start));
  const re = (s, flags = 'iu') => new RegExp(s, flags);
  return { text, phrase: re(phrase), exact: re(phrase + '(?![\\p{L}\\p{N}])'), words: words.map(w => re(w)), phraseAll: re(phrase + '\\p{L}*', 'giu'), wordsAll: words.map(w => re(w + '\\p{L}*', 'giu')) };
};

// A section is { names: [English, Hinglish], about: course and week, text }.
// How well a section fits: the name counts most, then the exact phrase, then all the words somewhere in the text.
const rank = (s, q) => {
  const names = s.names, near = 100 / (1 + names[0].length);
  if (names.some(n => q.exact.test(n))) return 900 + near;
  if (names.some(n => q.phrase.test(n))) return 800 + near;
  if (names.some(n => q.words.some(w => w.test(n)) && q.words.every(w => w.test(n) || w.test(s.about)))) return (q.phrase.test(s.text) ? 750 : 700) + near;
  if (q.phrase.test(s.text)) return (q.exact.test(s.text) ? 300 : 200) + Math.min(s.text.match(q.phraseAll).length, 50);
  return q.words.some(w => w.test(s.text)) && q.words.every(w => w.test(s.text) || w.test(s.about)) ? 100 + 90 / (1 + spotsIn(s, q)[0].width / 50) : 0;
};
const rankAll = (sections, q) => sections.map(s => ({ s, r: rank(s, q) })).filter(x => x.r).sort((a, b) => b.r - a.r).map(x => x.s);

// Sections with only some of the words. A word that few sections have counts more.
const rankSome = (sections, q) => {
  if (q.words.length < 2) return [];
  const has = q.words.map(w => sections.map(s => w.test(s.text) || s.names.some(n => w.test(n))));
  const worth = has.map(l => 1 / (1 + l.filter(Boolean).length));
  return sections.map((s, i) => ({ s, r: has.reduce((sum, l, k) => sum + (l[i] ? worth[k] + (q.words[k].test(s.names.join('\n')) ? worth[k] / 2 : 0) : 0), 0) }))
    .filter(x => x.r).sort((a, b) => b.r - a.r).slice(0, 12).map(x => x.s);
};

// The closest word that the notes really use, for a word with a typing mistake.
const distance = (a, b, most) => {
  if (Math.abs(a.length - b.length) > most) return 9;
  let before, last = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    [before, last] = [last, row];
  }
  return last[b.length];
};
const vocabulary = new WeakMap();
const correct = (sections, text) => {
  if (!vocabulary.has(sections)) {
    const count = new Map();
    for (const s of sections) for (const w of `${s.names.join(' ')} ${s.text}`.toLowerCase().match(/\p{L}{4,}/gu) || []) count.set(w, (count.get(w) || 0) + 1);
    vocabulary.set(sections, count);
  }
  const count = vocabulary.get(sections);
  let changed = false;
  const fixed = text.trim().split(/\s+/).map(w => {
    const low = w.toLowerCase(), most = low.length < 4 ? 0 : low.length < 8 ? 1 : 2;
    if (!most || SMALL_WORDS.has(low) || sections.some(s => readQuery(w).phrase.test(s.names.join('\n') + '\n' + s.text))) return w;
    let best, d = most + 1;
    for (const [v, n] of count) {
      const x = distance(low, v, most);
      if (x < d || (x === d && best && n > count.get(best))) { best = v; d = x; }
    }
    if (!best) return w;
    changed = true;
    return best;
  }).join(' ');
  return changed ? fixed : '';
};
// Tries the words as typed, then the other language, then the middle of words, then a corrected spelling.
const search = (text, shownText, otherText) => {
  const pools = [shownText, otherText].filter(p => p && p.length);
  for (const start of START ? [true, false] : [false])
    for (const pool of pools) {
      const q = readQuery(text, start), found = rankAll(pool, q);
      if (found.length > 2) return { q, found, pool };
      if (found.length) return { q, found: [...found, ...rankSome(pool, q).filter(s => !found.includes(s))], pool };
    }
  for (const pool of pools) {
    const fixed = correct(pool, text), q = fixed && readQuery(fixed), found = q ? rankAll(pool, q) : [];
    if (found.length) return { q, found, pool, fixed };
  }
  const q = readQuery(text), found = rankSome(pools[0] || [], q);
  return { q, found, pool: shownText, some: found.length > 0 };
};

// The places of the words in one section. Each place is a list of [start, end].
const spotsIn = (s, q) => {
  const all = re => [...s.text.matchAll(re)].map(m => [m.index, m.index + m[0].length]).filter(([a, b]) => b > a);
  const whole = all(q.phraseAll);
  if (whole.length) return whole.map(x => [x]);
  // A word that stands only in the name of the chapter has no place here.
  const each = q.wordsAll.map(all).filter(x => x.length);
  if (!each.length) return [];
  // Several words: take the place where they stand closest together.
  const rare = each.reduce((a, b) => b.length < a.length ? b : a);
  let best, width = Infinity;
  for (const x of rare) {
    const group = each.map(l => l.reduce((a, b) => Math.abs(b[0] - x[0]) < Math.abs(a[0] - x[0]) ? b : a));
    const w = Math.max(...group.map(g => g[1])) - Math.min(...group.map(g => g[0]));
    if (w < width) { width = w; best = group; }
  }
  best = best.sort((a, b) => a[0] - b[0]);
  best.width = width;
  return [best];
};

// One result: the name, where it is, and the line with the words in bold.
const resultLink = (s, q, href, where) => {
  const a = document.createElement('a'), b = document.createElement('b'), w = document.createElement('span'), line = document.createElement('span');
  a.href = href;
  b.textContent = T(s.names[0], s.names[1] || s.names[0]);
  w.textContent = where;
  line.className = 'line';
  // The line starts after the heading, and stops before an answer that is still closed.
  const heading = s.text.indexOf('\n'), nameEnd = heading > 0 && heading < 120 ? heading + 1 : 0;
  const spot = spotsIn(s, q).find(x => x[0][0] >= nameEnd) || [[nameEnd, nameEnd]];
  if (s.text.length > nameEnd) {
    let at = Math.max(nameEnd, spot[0][0] - 45);
    if (at > nameEnd) at = s.text.indexOf(' ', at) + 1 || at;
    if (at > spot[0][0]) at = spot[0][0];
    const answer = s.text.indexOf('\n\n', spot[0][0]), end = Math.min(s.text.length, at + 150, answer < 0 ? Infinity : answer);
    if (at > nameEnd) line.append('… ');
    for (const [x, y] of spot) {
      if (x < at || y > end || x === y) continue;
      const m = document.createElement('mark');
      m.textContent = s.text.slice(x, y);
      line.append(s.text.slice(at, x).replace(/\n/g, ' '), m);
      at = y;
    }
    line.append(s.text.slice(at, end).replace(/\n/g, ' '), end < s.text.length && end !== answer ? ' …' : '');
  }
  a.append(b, w, line);
  return a;
};

const menuSearch = $('#navq');
if (menuSearch) {
  const main = $('main'), none = $('#navnone'), topicGroups = [...nav.querySelectorAll('details')], state = $('#navstate'), list = $('#navfound');
  const places = new Map([...nav.querySelectorAll('li a')].map(a => [document.getElementById(decodeURIComponent(a.hash.slice(1))), a]).filter(([el]) => el));
  const INLINE = /^(a|b|i|em|strong|code|span|sub|sup|mark|small|label)$/i;
  const NOT_TEXT = 'script,style,select,footer,[hidden],.katex,.pager,.ask summary,.nth,.check,.asked,.right-is,.openall,.qno,.qtopic,.own';

  // The same element in the language that is not shown now. notes.js keeps the English in "saved" after the first switch.
  const otherText = el => {
    const hi = root.lang === HINGLISH && saved.has(el) ? saved.get(el).en : el.dataset.hi;
    const box = document.createElement('template');
    box.innerHTML = hi.replace(/\{\d+\}/g, ' ').replace(/<([\w-]+) \d+>/g, '<$1>').replace(/<i data-k="\d+"><\/i>/g, ' ');
    return box.content.textContent;
  };
  // The text of each section of the page, and the text node that each part of it comes from.
  // With other = true it is the text of the language that is not shown now.
  const readPage = other => {
    const out = [];
    let now, gap = '';
    const add = (data, node) => {
      if (!now) return;
      if (now.text) now.text += gap;
      gap = '';
      now.nodes.push([now.text.length, node]);
      now.text += data.replace(/\s/g, ' ');
    };
    const walk = el => {
      const a = places.get(el);
      if (a) {
        const about = a.closest('details').querySelector('summary').textContent, both = [a.textContent, a.dataset.hi ? otherText(a) : a.textContent];
        // The first link of a chapter carries the name of the chapter.
        now = { a, el, text: '', nodes: [], about, names: a.textContent === 'Chapter start' ? [about, about] : T(both, [both[1], both[0]]) };
        out.push(now);
      }
      if (other && el.dataset?.hi) {
        add(otherText(el), el);
        return;
      }
      for (const c of el.childNodes) {
        if (c.nodeType === 3) {
          if (c.data.trim()) add(c.data, c);
          else gap ||= ' ';
        } else if (c.nodeType === 1) {
          if (c.matches(NOT_TEXT) || (root.classList.contains('sitting') && c.matches('.ask details'))) { gap ||= ' '; continue; }
          const apart = !INLINE.test(c.tagName) || el.matches('.opts button,.why li');
          // An empty line stands before a closed answer.
          if (apart && gap !== '\n\n') gap = c.tagName === 'DETAILS' ? '\n\n' : '\n';
          walk(c);
          if (apart) gap = '\n';
        }
      }
    };
    walk(main);
    return out;
  };
  const isShown = s => !s.el.closest('.off');
  // The text is read once and kept until something in the page changes.
  let pages;
  new MutationObserver(() => { pages = undefined; }).observe(main, { childList: true, characterData: true, subtree: true });
  const searchPage = text => {
    pages ??= [readPage(false), readPage(true)];
    // Questions that a filter hides are searched only when the shown ones have nothing.
    const shownNow = pages.map(p => p.filter(isShown));
    const first = search(text, ...shownNow);
    return first.found.length && !first.fixed && !first.some || root.classList.contains('papers') ? first : search(text, ...pages);
  };

  // Marks for the found words. They do not change the page, so the language switch keeps working.
  const paint = (name, ranges) => { if (window.Highlight && CSS.highlights) ranges.length ? CSS.highlights.set(name, new Highlight(...ranges)) : CSS.highlights.delete(name); };
  const rangeOf = (s, [from, to]) => {
    const r = document.createRange(), at = x => s.nodes.findLast(([n]) => n <= x), a = at(from), b = at(to - 1);
    if (a[1].nodeType === 1) { r.selectNodeContents(a[1]); return r; }
    r.setStart(a[1], from - a[0]);
    r.setEnd(b[1], Math.min(to - b[0], b[1].data.length));
    return r;
  };

  // The bar with "2 of 14", Previous and Next.
  const bar = document.createElement('div');
  bar.className = 'finder';
  bar.hidden = true;
  bar.setAttribute('role', 'group');
  const label = document.createElement('span'), what = document.createElement('span'), count = document.createElement('span'), previous = document.createElement('button'), next = document.createElement('button'), close = document.createElement('button');
  label.setAttribute('role', 'status');
  what.className = 'what';
  label.append(what, ' ', count);
  for (const b of [previous, next, close]) b.type = 'button';
  bar.append(label, previous, next, close);
  document.body.append(bar);
  let spots = [], at = 0, asked = '';
  const labelBar = () => {
    bar.setAttribute('aria-label', T('Words found on this page', 'Is page par mile words'));
    what.textContent = `“${asked}”`;
    count.textContent = T(`${at + 1} of ${spots.length}`, `${spots.length} mein se ${at + 1}`);
    previous.textContent = T('Previous', 'Pichhla');
    next.textContent = T('Next', 'Agla');
    close.textContent = T('Close', 'Band karo');
    previous.disabled = next.disabled = spots.length < 2;
  };
  const paintAll = () => {
    paint('found', spots.flatMap(s => s.ranges));
    paint('here', spots[at] ? spots[at].ranges : []);
  };
  const stop = () => { bar.hidden = true; spots = []; paintAll(); };
  const goTo = i => {
    at = (i + spots.length) % spots.length;
    const { ranges: [r], section } = spots[at];
    const box = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    if (!isShown(section)) document.dispatchEvent(new CustomEvent('reveal', { detail: section.el }));
    for (let d = box.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    paintAll();
    labelBar();
    bar.hidden = false;
    // First into any box that scrolls sideways, then to a comfortable height.
    box.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const rect = r.getBoundingClientRect(), y = rect.height ? rect.top : section.el.getBoundingClientRect().top;
    scrollBy({ top: y - Math.max(parseFloat(getComputedStyle(root).scrollPaddingTop) + 20, innerHeight / 3), behavior: 'instant' });
  };
  previous.onclick = () => goTo(at - 1);
  next.onclick = () => goTo(at + 1);
  close.onclick = stop;
  addEventListener('keydown', e => { if (e.key === 'Escape' && !bar.hidden) stop(); });

  // Collect every place on the page, in the order of the page, and go to the one in the chosen section.
  const collect = ({ q, found }) => {
    const inOrder = [...found].sort((a, b) => a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1);
    asked = q.text.trim();
    spots = inOrder.flatMap(s => {
      const here = spotsIn(s, q);
      if (here.length) return here.map(x => ({ section: s, ranges: x.map(p => rangeOf(s, p)) }));
      // Only the name in the other language has the words: mark the heading.
      const r = document.createRange();
      r.selectNodeContents(/^H\d$/.test(s.el.tagName) ? s.el : s.el.querySelector('h1,h2,h3') || s.el);
      return [{ section: s, ranges: [r] }];
    });
  };
  const openSection = (result, el) => {
    collect(result);
    const own = spots.map((s, i) => i).filter(i => spots[i].section.el === el);
    if (!own.length) { stop(); return false; }
    // A place that can be seen without opening an answer comes first.
    const inside = i => !!spots[i].ranges[0].startContainer.parentElement.closest('details:not([open])');
    goTo(own.find(i => !inside(i)) ?? own[0]);
    return true;
  };

  let last;
  const showResults = () => {
    const text = menuSearch.value.trim(), on = text.length > 0;
    nav.classList.toggle('searching', on);
    list.replaceChildren();
    state.textContent = '';
    none.hidden = true;
    last = undefined;
    if (!on) return;
    last = searchPage(text);
    const { q, found, fixed, some } = last;
    none.hidden = found.length > 0;
    if (some) state.textContent = T('No topic has all these words. The closest ones:', 'Ye saare words ek saath kahin nahi mile. Sabse paas wale:');
    else if (found.length) state.textContent = (fixed ? T(`Nothing for “${text}”. Showing “${fixed}”. `, `“${text}” nahi mila. “${fixed}” dikha rahe hain. `) : '') + T(found.length === 1 ? 'Found in 1 place.' : `Found in ${found.length} topics.`, found.length === 1 ? '1 jagah mila.' : `${found.length} topics mein mila.`);
    found.slice(0, 40).forEach(s => {
      const li = document.createElement('li'), group = s.a.closest('details').querySelector('summary').textContent;
      li.append(resultLink(s, q, '#' + s.el.id, group));
      li.firstChild.onclick = e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (openSection(last, s.el)) { e.preventDefault(); history.replaceState(null, '', '#' + s.el.id); }
      };
      list.append(li);
    });
    const li = document.createElement('li'), a = document.createElement('a');
    a.className = 'everywhere';
    a.href = '../index.html?q=' + encodeURIComponent(text);
    a.textContent = T(`Search all courses for “${text}”`, `“${text}” saare courses mein dhoondo`);
    li.append(a);
    list.append(li);
  };
  let timer;
  menuSearch.oninput = () => { clearTimeout(timer); timer = setTimeout(showResults, 120); };
  menuSearch.onkeydown = e => {
    if (e.key !== 'Enter') return;
    clearTimeout(timer);
    showResults();
    list.querySelector('a:not(.everywhere)')?.click();
  };

  document.addEventListener('langchange', () => {
    if (menuSearch.value) showResults();
    if (bar.hidden) return;
    // The same words in the other language, without moving the page.
    const el = spots[at].section.el, result = searchPage(asked);
    collect(result);
    at = Math.max(0, spots.findIndex(s => s.section.el === el));
    if (spots.length) { paintAll(); labelBar(); } else stop();
  });

  // A result from the home page arrives as page.html?find=words#section.
  const words = new URLSearchParams(location.search).get('find');
  if (words) {
    const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    let moved = false;
    for (const type of ['wheel', 'touchstart', 'keydown', 'mousedown']) addEventListener(type, () => { moved = true; }, { once: true, passive: true });
    const arrive = () => {
      if (moved) return;
      const result = searchPage(words);
      openSection(result, el || result.found[0]?.el);
    };
    // Again when the fonts are in, because they can move the lines.
    addEventListener('DOMContentLoaded', arrive);
    addEventListener('load', () => document.fonts.ready.then(() => requestAnimationFrame(arrive)));
  }
}
