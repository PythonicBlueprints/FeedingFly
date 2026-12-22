(function () {
  const F = window.Feeding;
  const STORE = 'feedingfly';
  const $ = (id) => document.getElementById(id);
  const today = () => F.toKey(new Date());
  const show = (key, opts) => F.fromKey(key).toLocaleDateString('en', opts);
  const LONG = { day: 'numeric', month: 'long', year: 'numeric' };

  function normalise(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    return {
      days: F.cleanDays(r.days, today()),
      time: F.isTime(r.time) ? r.time : '08:00',
      notify: r.notify === true,
      notifiedOn: F.isKey(r.notifiedOn) ? r.notifiedOn : null,
    };
  }
  function load() {
    try { return normalise(JSON.parse(localStorage.getItem(STORE))); }
    catch { return normalise(null); }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); }
    catch { $('data-msg').textContent = 'This browser is blocking storage, so your log will be lost when you close the page.'; }
  }

  let state = load();
  let month = today().slice(0, 7);
  let shownDay = today();

  // 108 grains in three staggered rows, like bajra packed on the ear.
  const grains = Array.from({ length: F.GOAL }, (_, i) => {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    g.setAttribute('cx', 180);
    g.setAttribute('cy', 14 + (i % 3) * 17);
    g.setAttribute('rx', 7);
    g.setAttribute('ry', 10);
    g.setAttribute('transform', `rotate(${(i * 360) / F.GOAL} 180 180)`);
    $('ring').append(g);
    return g;
  });

  function render() {
    const now = today();
    const s = F.stats(state.days, now);
    $('fed').textContent = s.fed;
    $('left').textContent = s.left;
    $('streak').textContent = s.streak;
    $('missed').textContent = s.missed;
    grains.forEach((g, i) => g.classList.toggle('on', i < s.fed));

    const time = new Date().toTimeString().slice(0, 5);
    if (!s.left) $('status').textContent = `All 108 days done. You finished on ${show(s.finish, LONG)}.`;
    else if (s.fedToday) $('status').textContent = `Fed today. Feed every day and you finish on ${show(s.finish, LONG)}.`;
    else if (time >= state.time) $('status').textContent = 'The birds are waiting for today’s bajra.';
    else if (!s.fed) $('status').textContent = 'Log your first day once you have fed the birds.';
    else $('status').textContent = `Not fed yet today. Feed every day and you finish on ${show(s.finish, LONG)}.`;

    $('feed').disabled = s.fedToday || !s.left;
    $('feed').textContent = !s.left ? '108 days complete' : s.fedToday ? 'Fed today ✓' : 'I fed the birds today';
    $('undo').hidden = !s.fedToday;
    $('time').value = state.time;
    $('notify').checked = state.notify && 'Notification' in window && Notification.permission === 'granted';
    $('calendar').hidden = !s.left;
    if (s.left) {
      $('gcal').href = F.googleCalendarUrl(state.days, state.time, new Date(),
        Intl.DateTimeFormat().resolvedOptions().timeZone);
    }
    renderMonth(now);
  }

  function renderMonth(now) {
    const first = `${month}-01`;
    $('month').textContent = show(first, { month: 'long', year: 'numeric' });
    $('next').disabled = month >= now.slice(0, 7);
    const focused = document.activeElement && document.activeElement.dataset.key;
    const cells = [];
    for (let key = first; key.startsWith(month); key = F.addDays(key, 1)) {
      const b = document.createElement('button');
      const fed = state.days.includes(key);
      b.type = 'button';
      b.dataset.key = key;
      b.textContent = Number(key.slice(8));
      b.className = `${fed ? 'fed' : ''} ${key === now ? 'now' : ''}`;
      b.disabled = key > now || (!fed && state.days.length >= F.GOAL);
      b.setAttribute('aria-pressed', fed);
      b.setAttribute('aria-label', `${show(key, LONG)}, ${fed ? 'fed' : 'not fed'}`);
      cells.push(b);
    }
    cells[0].style.gridColumnStart = ((F.fromKey(first).getDay() + 6) % 7) + 1;
    $('days').replaceChildren(...cells);
    if (focused) cells.find((c) => c.dataset.key === focused)?.focus();
  }

  function setDay(key, fed) {
    const rest = state.days.filter((k) => k !== key);
    state.days = F.cleanDays(fed ? [...rest, key] : rest, today());
    save();
    render();
  }

  function moveMonth(n) {
    const [y, m] = month.split('-').map(Number);
    month = F.toKey(new Date(y, m - 1 + n, 1, 12)).slice(0, 7);
    render();
  }

  function download(name, type, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  async function notifyIfDue() {
    const now = today();
    if (!state.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    if (state.notifiedOn === now || state.days.includes(now) || state.days.length >= F.GOAL) return;
    if (new Date().toTimeString().slice(0, 5) < state.time) return;
    state.notifiedOn = now;
    save();
    const opts = { body: `${F.GOAL - state.days.length} days to go.`, icon: 'icons/icon-192.png', tag: 'feed' };
    try {
      // Phones only allow notifications sent through the service worker.
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.showNotification('Time to feed the birds bajra', opts);
      else new Notification('Time to feed the birds bajra', opts);
    } catch (e) { console.warn('Could not show notification', e); }
  }

  $('feed').onclick = () => { month = today().slice(0, 7); setDay(today(), true); };
  $('undo').onclick = () => { setDay(today(), false); $('feed').focus(); };
  $('prev').onclick = () => moveMonth(-1);
  $('next').onclick = () => moveMonth(1);
  $('days').onclick = (e) => {
    const key = e.target.dataset.key;
    if (key) setDay(key, !state.days.includes(key));
  };

  $('time').onchange = (e) => {
    if (F.isTime(e.target.value)) {
      state.time = e.target.value;
      state.notifiedOn = null;
      save();
    }
    render();
    notifyIfDue();
  };
  $('ics').onclick = () =>
    download('feed-the-birds.ics', 'text/calendar', F.buildIcs(state.days, state.time, new Date()));
  $('notify').onchange = async (e) => {
    const msg = $('notify-msg');
    msg.textContent = '';
    state.notify = e.target.checked;
    if (state.notify) {
      const answer = 'Notification' in window ? await Notification.requestPermission() : 'unsupported';
      if (answer !== 'granted') {
        state.notify = false;
        msg.textContent = answer === 'unsupported'
          ? 'This browser can’t show notifications here. On iPhone, add the app to your Home Screen first, or use the calendar reminder.'
          : 'Notifications are blocked. Allow them in your browser’s site settings, or use the calendar reminder.';
      }
    }
    save();
    render();
    notifyIfDue();
  };

  $('export').onclick = () => {
    download(`feedingfly-${today()}.json`, 'application/json',
      JSON.stringify({ days: state.days, time: state.time }, null, 2));
    $('data-msg').textContent = `Backup of ${state.days.length} days saved to your downloads.`;
  };
  $('import').onclick = () => $('file').click();
  $('file').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let raw;
    try { raw = JSON.parse(await file.text()); } catch { /* reported below */ }
    if (!raw || !Array.isArray(raw.days)) {
      $('data-msg').textContent = 'That file isn’t a FeedingFly backup. Your log is unchanged.';
      return;
    }
    const next = normalise({ ...raw, notify: state.notify });
    if (state.days.length && !confirm(`Replace your current ${state.days.length} days with ${next.days.length} from the backup?`)) return;
    state = next;
    save();
    render();
    $('data-msg').textContent = `Restored ${state.days.length} days.`;
  };
  $('reset').onclick = () => {
    if (!confirm(`Erase all ${state.days.length} logged days and start again from 0?`)) return;
    state.days = [];
    save();
    render();
    $('data-msg').textContent = 'Log cleared.';
  };

  function tick() {
    if (shownDay !== today()) {
      if (month === shownDay.slice(0, 7)) month = today().slice(0, 7);
      shownDay = today();
    }
    render();
    notifyIfDue();
  }
  setInterval(tick, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  // Keep a second open tab from overwriting newer entries.
  window.addEventListener('storage', () => { state = load(); render(); });

  tick();
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Offline mode unavailable', e));
  }
})();
