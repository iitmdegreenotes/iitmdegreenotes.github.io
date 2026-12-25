// Practice pages. Three views, chosen by the address:
// practice.html = week by week, practice.html?papers = the list of papers, practice.html?paper=ID = one paper in its real order.
// In <head>, the class "papers" is set for the last two, so the page never shows the wrong view first.
const asks = $$('.ask'), tabs = $$('.pick button'), paperLinks = $$('#papers a[data-paper]');
const orderOf = Object.fromEntries(paperLinks.map(a => [a.dataset.paper, +a.dataset.order]));
const examOf = Object.fromEntries(paperLinks.map(a => [a.dataset.paper, a.dataset.exam]));
const params = new URLSearchParams(location.search), sheet = $('#sheet');
const sourcesOf = a => a.dataset.papers.split(' ').map(x => x.split(':'));
const menuItem = a => $(`nav a[href="#${a.querySelector('h2').id}"]`).parentNode;
const optionsOf = a => [...a.querySelectorAll('.opts button')];

// Marks on the options: which are right, and which wrong one was chosen.
const verdict = (b, ok) => {
  b.classList.add(ok ? 'right' : 'wrong');
  const em = document.createElement('em');
  em.dataset.ok = ok ? 'yes' : '';
  em.textContent = ok ? T('Correct', 'Sahi') : T('Not this one', 'Ye nahi');
  b.append(em);
};
const mark = ask => {
  const all = optionsOf(ask);
  all.forEach(b => { b.classList.remove('right', 'wrong'); b.querySelector('em')?.remove(); });
  all.forEach(b => {
    const ok = b.hasAttribute('data-ok');
    if (ok) verdict(b, true);
    else if (b.getAttribute('aria-pressed') === 'true') verdict(b, false);
  });
};
document.addEventListener('langchange', () => {
  $$('.opts em').forEach(em => { em.textContent = em.dataset.ok ? T('Correct', 'Sahi') : T('Not this one', 'Ye nahi'); });
});

// The usual way to practise: choose an option, or press Check when several are right, and the answer opens.
const practise = ask => {
  const many = ask.querySelector('.check'), details = ask.querySelector('details');
  const reveal = () => { mark(ask); details.open = true; };
  optionsOf(ask).forEach(b => {
    b.onclick = () => {
      if (many) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); return; }
      optionsOf(ask).forEach(x => x.setAttribute('aria-pressed', x === b));
      reveal();
    };
  });
  if (many) many.onclick = reveal;
};

const byWeek = () => {
  let exam = 'all';
  const show = () => {
    let n = 0, real = 0;
    asks.forEach(a => {
      const from = sourcesOf(a).filter(([p]) => exam === 'all' || examOf[p] === exam);
      // Papers are listed oldest first, so the first one left decides the place.
      if (from.length) a.place = orderOf[from[0][0]] * 1000 + +from[0][1];
      a.classList.toggle('off', !from.length);
      if (from.length) { n++; real += from.length; }
      menuItem(a).classList.toggle('off', !from.length);
    });
    $$('.weekset').forEach(w => {
      const group = $(`nav details[data-week="${w.id}"]`);
      const shown = asks.filter(a => a.parentNode === w && !a.classList.contains('off'));
      // Questions of one set stay together, at the place of the oldest one.
      const place = a => Math.min(...shown.filter(b => b === a || (a.dataset.set && b.dataset.set === a.dataset.set)).map(b => b.place));
      shown.sort((a, b) => place(a) - place(b)).forEach(a => {
        w.append(a);
        group.querySelector('ol').append(menuItem(a));
      });
      w.classList.toggle('off', !shown.length);
      group.classList.toggle('off', !shown.length);
    });
    tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.exam === exam));
    $('#none').hidden = n > 0;
    $('#count').hidden = !n;
    $('#count').textContent = T(`${n} practice questions, covering ${real} questions from the real papers.`, `${n} practice questions, jo asli papers ke ${real} questions cover karte hain.`);
  };
  tabs.forEach(b => b.onclick = () => {
    exam = b.dataset.exam;
    show();
    // Start the new list from its beginning.
    if (scrollY > $('#count').offsetTop) $('#count').parentNode.querySelector('.pick').scrollIntoView({ behavior: 'instant' });
  });
  asks.forEach(practise);
  document.addEventListener('langchange', show);
  // A link such as practice.html?exam=q2 opens that section. A link to one question always shows it.
  if (tabs.some(b => b.dataset.exam === params.get('exam'))) exam = params.get('exam');
  show();
  const showAll = () => { exam = 'all'; show(); };
  document.addEventListener('reveal', showAll);
  const follow = () => {
    const el = location.hash && document.getElementById(location.hash.slice(1));
    if (el && el.closest('.off')) { showAll(); el.scrollIntoView(); }
  };
  follow();
  addEventListener('hashchange', follow);
};

// A paper that is checked at the end: what the student answered is kept in this browser only.
// { a: { number: answer }, ok: { number: true }, done }.
const read = id => { try { return { a: {}, ok: {}, ...JSON.parse(localStorage['paper' + id] || '{}') }; } catch (e) { return { a: {}, ok: {} }; } };
const questionsOf = id => asks.map(ask => ({ ask, no: sourcesOf(ask).find(([p]) => p === id)?.[1] })).filter(q => q.no).sort((a, b) => a.no - b.no);
const numberOf = s => /^[-−+]?[\d,]*\.?\d+$/.test(s = s.replace(/\s/g, '')) ? parseFloat(s.replace('−', '-').replace(/,/g, '')) : NaN;
const isRight = ({ ask, no }, saved) => {
  const given = saved.a[no], all = optionsOf(ask);
  if (!all.length && ask.dataset.answer === undefined) return !!saved.ok[no];
  if (!given) return false;
  if (all.length) return given === all.filter(b => b.hasAttribute('data-ok')).map(b => b.querySelector('b').textContent).join('');
  // A number may differ by one in its last decimal place, because of rounding on the way.
  const right = ask.dataset.answer, places = (right.split('.')[1] || '').length;
  return Math.abs(numberOf(given) - numberOf(right)) <= (places ? 1.001 * 10 ** -places : 0);
};
const score = (id, saved) => questionsOf(id).filter(q => isRight(q, saved)).length;

const paperList = () => {
  const label = () => paperLinks.forEach(a => {
    const id = a.dataset.paper, n = questionsOf(id).length, saved = read(id), given = Object.values(saved.a).filter(Boolean).length;
    a.querySelector('span').textContent = saved.done ? T(`${score(id, saved)} of ${n} right`, `${n} mein se ${score(id, saved)} sahi`)
      : given ? T(`${given} of ${n} answered`, `${n} mein se ${given} ke jawab diye`) : T(`${n} questions`, `${n} questions`);
    a.classList.toggle('begun', !!given || !!saved.done);
  });
  root.classList.add('listing');
  label();
  document.addEventListener('langchange', label);
  $('#papers').hidden = false;
};

// One paper in its real order. It works like the usual practice, or it is checked at the end, as in the exam.
const onePaper = id => {
  const link = paperLinks.find(a => a.dataset.paper === id), questions = questionsOf(id), n = questions.length;
  const name = link.dataset.name, state = $('#sheetstate'), check = $('#checkpaper'), result = $('#result'), group = $('nav details[data-week="sheet"]');
  let saved = read(id), atEnd = false;
  try { atEnd = localStorage.paperAnswers === 'end'; } catch (e) {}
  const save = () => { try { localStorage['paper' + id] = JSON.stringify(saved); } catch (e) {} };
  document.title = `${name} | ${document.title}`;
  $('#sheetname').textContent = group.querySelector('summary').textContent = name;
  group.classList.remove('off');

  questions.forEach((q, i) => {
    const { ask, no } = q, number = document.createElement('p'), all = optionsOf(ask), many = ask.querySelector('.check'), details = ask.querySelector('details');
    q.week = ask.closest('.weekset');
    number.className = 'qno';
    // A paper has no week headings, so each question names its week, with the link to the notes.
    const topic = document.createElement('p'), notes = document.createElement('a');
    topic.className = 'qtopic';
    notes.href = q.week.querySelector('.toweek a').getAttribute('href');
    notes.textContent = $(`nav details[data-week="${q.week.id}"] summary`).textContent;
    topic.append(notes);
    ask.prepend(number, topic);
    q.number = number;
    group.querySelector('ol').append(menuItem(ask));
    $('#sheetquestions').append(ask);
    const answered = v => {
      if (v) saved.a[no] = v; else delete saved.a[no];
      save();
    };
    q.sit = () => all.forEach(b => b.onclick = () => {
      if (saved.done) return;
      const on = b.getAttribute('aria-pressed') !== 'true';
      if (!many) all.forEach(x => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', on);
      answered(all.filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.querySelector('b').textContent).join(''));
      show();
    });
    if (!all.length) {
      const label = document.createElement('label'), text = document.createElement('span'), number = ask.dataset.answer !== undefined;
      const field = document.createElement(number ? 'input' : 'textarea');
      label.className = 'own';
      if (number) { field.type = 'text'; field.inputMode = 'text'; field.autocomplete = 'off'; } else field.rows = 5;
      field.value = saved.a[no] || '';
      field.oninput = () => { answered(field.value.trim()); show(); };
      label.append(text, field);
      details.before(label);
      q.text = text;
      q.field = field;
      if (!number) {
        q.count = document.createElement('button');
        q.count.type = 'button';
        q.count.className = 'countit';
        q.count.onclick = () => { saved.ok[no] = !saved.ok[no]; save(); show(); };
        details.after(q.count);
      }
    }
  });

  const show = () => {
    root.classList.toggle('sitting', atEnd && !saved.done);
    root.classList.toggle('atend', atEnd);
    $$('#when button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.when === 'end') === atEnd));
    if (!atEnd) {
      questions.forEach((q, i) => { q.number.className = 'qno'; q.number.textContent = T(`Question ${i + 1} of ${n}`, `Question ${i + 1}, kul ${n}`); });
      return;
    }
    const given = questions.filter(q => saved.a[q.no]).length, right = score(id, saved);
    questions.forEach((q, i) => {
      const letters = saved.a[q.no] || '', open = !!saved.done, ok = isRight(q, saved), words = !optionsOf(q.ask).length && !q.ask.dataset.answer;
      optionsOf(q.ask).forEach(b => {
        b.setAttribute('aria-pressed', letters.includes(b.querySelector('b').textContent));
        if (!open) { b.classList.remove('right', 'wrong'); b.querySelector('em')?.remove(); }
      });
      if (open) mark(q.ask);
      q.outcome = !open ? '' : words && !ok && letters ? 'self' : ok ? 'right' : letters ? 'wrong' : 'empty';
      q.number.className = 'qno ' + q.outcome;
      q.number.textContent = T(`Question ${i + 1} of ${n}`, `Question ${i + 1}, kul ${n}`) + { '': '', self: T(': compare with the model answer', ': model answer se compare karo'), right: T(': right', ': sahi'), wrong: T(': not right', ': sahi nahi'), empty: T(': not answered', ': jawab nahi diya') }[q.outcome];
      if (q.field) {
        q.field.readOnly = !!saved.done;
        q.text.textContent = q.count ? T('Your answer', 'Aapka jawab') : T('Your answer (a number)', 'Aapka jawab (number)');
      }
      if (q.count) {
        q.count.hidden = !saved.done;
        q.count.setAttribute('aria-pressed', !!saved.ok[q.no]);
        q.count.textContent = saved.ok[q.no] ? T('Counted as right', 'Sahi gina gaya') : T('My answer fits, count it as right', 'Mera jawab theek hai, sahi gino');
      }
    });
    state.textContent = saved.done ? T(`${right} of ${n} right`, `${n} mein se ${right} sahi`) : T(`${given} of ${n} answered`, `${n} mein se ${given} ke jawab diye`);
    check.textContent = saved.done ? T('Start again', 'Phir se shuru karo') : T('Check my paper', 'Mera paper check karo');
    $('#checkend').textContent = check.textContent;
    $('#checkend').hidden = !!saved.done;
    result.hidden = !saved.done;
    if (!saved.done) return;
    const count = k => questions.filter(q => q.outcome === k).length;
    $('#resultline').textContent = T(`${right} of ${n} right`, `${n} mein se ${right} sahi`);
    $('#resultmore').textContent = [
      count('wrong') && T(`${count('wrong')} not right.`, `${count('wrong')} sahi nahi.`),
      count('empty') && T(`${count('empty')} not answered.`, `${count('empty')} ke jawab nahi diye.`),
      count('self') && T(`${count('self')} in words: compare yours with the model answer and count it yourself.`, `${count('self')} words wale: apna jawab model answer se compare karo aur khud gino.`)
    ].filter(Boolean).join(' ');
    $('#resultlist').replaceChildren(...questions.map((q, i) => {
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = '#' + q.ask.querySelector('h2').id;
      a.textContent = i + 1;
      a.className = q.outcome;
      a.setAttribute('aria-label', q.number.textContent);
      li.append(a);
      return li;
    }));
    // The weeks with the most questions that were not right, with a link to their notes.
    const weeks = new Map();
    questions.filter(q => q.outcome === 'wrong' || q.outcome === 'empty').forEach(q => weeks.set(q.week, (weeks.get(q.week) || 0) + 1));
    const again = [...weeks].sort((a, b) => b[1] - a[1]).slice(0, 4);
    $('#readagain').hidden = !again.length;
    $('#readagain ul').replaceChildren(...again.map(([w, k]) => {
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = w.querySelector('.toweek a').getAttribute('href');
      a.textContent = $(`nav details[data-week="${w.id}"] summary`).textContent;
      li.append(a, T(` (${k} to look at)`, ` (${k} dekhne hain)`));
      return li;
    }));
  };
  const finish = () => {
    if (saved.done) {
      saved = { a: {}, ok: {} };
      questions.forEach(q => { q.ask.querySelector('details').open = false; if (q.field) q.field.value = ''; });
    } else {
      const left = n - questions.filter(q => saved.a[q.no]).length;
      if (left && !confirm(T(left === 1 ? 'One question has no answer yet. Check the paper now?' : `${left} questions have no answer yet. Check the paper now?`, `${left} questions ke jawab abhi nahi diye. Paper abhi check karein?`))) return;
      saved.done = true;
      questions.forEach(q => { q.ask.querySelector('details').open = false; });
    }
    save();
    show();
    sheet.scrollIntoView({ behavior: 'instant' });
  };
  check.onclick = $('#checkend').onclick = finish;
  $$('#when button').forEach(b => b.onclick = () => {
    atEnd = b.dataset.when === 'end';
    try { localStorage.paperAnswers = b.dataset.when; } catch (e) {}
    begin();
  });
  // Every change of the way to practise starts with clean questions. The answers of the checked paper stay saved.
  const begin = () => {
    questions.forEach(q => {
      q.ask.querySelector('details').open = false;
      optionsOf(q.ask).forEach(b => { b.setAttribute('aria-pressed', 'false'); b.classList.remove('right', 'wrong'); b.querySelector('em')?.remove(); });
      if (atEnd) q.sit(); else practise(q.ask);
    });
    show();
  };
  document.addEventListener('langchange', show);
  sheet.hidden = false;
  begin();
};

const paperMode = root.classList.contains('papers');
$$('.modes a').forEach(a => { if ((a.dataset.mode === 'papers') === paperMode) a.setAttribute('aria-current', 'page'); });
if (!paperMode) byWeek();
else {
  // Everything that is not in the paper is out of sight, and out of the search.
  $$('.weekset, nav details[data-week]').forEach(e => e.classList.add('off'));
  if (orderOf[params.get('paper')] === undefined) paperList(); else onePaper(params.get('paper'));
}
