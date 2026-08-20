const EMOJIS = ['📚', '💻', '👥', '📖', '🏋️', '📞', '📊', '☕', '🎯', '📝', '🧪', '🎵', '📌', '🚶'];
const TASK_EMOJIS = EMOJIS;
const AVATARS = ['🐢', '🌿', '🦊', '🐼', '🐰', '🐱', '🐧', '🌸'];

const state = {
  view: 'overview',
  dashboard: null,
  selectedDate: null,
  pomo: {
    mode: 'focus',
    remaining: 25 * 60,
    running: false,
    session: 1,
    timer: null,
  },
};

async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (res.status === 401) {
    window.location.href = '/';
    throw new Error('unauthorized');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Lỗi');
  return data;
}

function $(id) {
  return document.getElementById(id);
}

function fmt(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function durationFor(mode) {
  if (mode === 'short_break') return 5 * 60;
  if (mode === 'long_break') return 15 * 60;
  return 25 * 60;
}

function switchView(name) {
  state.view = name;
  document.querySelectorAll('.nav-btn, #mobileNav button').forEach((el) => {
    el.classList.toggle('active', el.dataset.view === name);
  });
  document.querySelectorAll('.view').forEach((el) => {
    el.classList.toggle('active', el.id === `view-${name}`);
  });
  render();
}

function openModal(html) {
  $('modalInner').innerHTML = html;
  $('modal').classList.add('open');
}

function closeModal() {
  $('modal').classList.remove('open');
}

$('modal').addEventListener('click', (e) => {
  if (e.target.id === 'modal') closeModal();
});

function taskItem(task, extra = '') {
  return `
    <div class="task ${task.done ? 'done' : ''}">
      <button class="check" data-toggle="${task.id}">${task.done ? '✓' : ''}</button>
      <div class="task-body">
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-time">${escapeHtml(task.time)}</div>
      </div>
      <div class="task-emoji">${task.emoji || ''}</div>
      ${extra}
    </div>`;
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function headerFromDash(d) {
  $('helloTitle').textContent = d.greeting;
  $('helloSub').textContent = d.subtitle;
  $('pointsChip').textContent = `🍑 ${d.points} điểm`;
  $('streakDays').textContent = `${d.streak} ngày`;
  const box = $('avatarBox');
  if (d.user.avatarUrl && !d.user.avatarEmoji) {
    box.innerHTML = `<img src="${escapeHtml(d.user.avatarUrl)}" alt="">`;
  } else {
    box.textContent = d.user.avatarEmoji || '🐢';
  }
}

function renderOverview() {
  const d = state.dashboard;
  if (!d) return;
  const tasks = d.todayTasks.map((t) => taskItem(t)).join('') || `<div class="empty">Chưa có việc hôm nay</div>`;
  const events = d.events
    .map(
      (ev) => `
      <div class="event">
        <div class="bar" style="background:${ev.color}"></div>
        <div>
          <h3>${escapeHtml(ev.title)}</h3>
          <p>${escapeHtml(ev.time)}</p>
        </div>
      </div>`
    )
    .join('') || `<div class="empty">Không có sự kiện tuần này</div>`;
  const notes =
    d.notes
      .slice(0, 3)
      .map((n) => `<div class="note"><span>${escapeHtml(n.text)}</span></div>`)
      .join('') || `<div class="empty">Chưa có ghi chú</div>`;
  const days = d.weekDays
    .map(
      (day) => `
      <button class="day ${day.isToday ? 'today' : ''}" data-date="${day.date}">
        <div class="lab">${day.label}</div>
        <div class="num">${day.num}</div>
        <div class="dot ${day.dotColor.includes('0.6') ? 'on' : ''}"></div>
      </button>`
    )
    .join('');
  const p = d.stats.percent;
  $('view-overview').innerHTML = `
    <div class="grid-2">
      <div class="card pomo">
        <h2>⏳ Tập trung Pomodoro</h2>
        <div class="ring"><div class="time" id="ovTime">${fmt(state.pomo.remaining)}</div></div>
        <div class="meta" id="ovMeta">Phiên ${state.pomo.session}/4 · ${state.pomo.mode === 'focus' ? 'Tập trung 25 phút' : 'Nghỉ ngơi'}</div>
        <div class="pomo-actions">
          <button class="btn btn-white" id="ovToggle">${state.pomo.running ? 'Tạm dừng' : 'Bắt đầu'}</button>
          <button class="btn btn-ghost" id="ovSkip">Bỏ qua</button>
        </div>
      </div>
      <div class="card panel">
        <div class="panel-head">
          <h2>✅ Việc cần làm hôm nay</h2>
          <div class="chip">${d.doneToday}/${d.totalToday} xong</div>
        </div>
        ${tasks}
        <button class="btn btn-soft" data-add="task">➕ Thêm việc</button>
      </div>
    </div>
    <div class="grid-3">
      <div class="card panel">
        <h2>🗓️ Tuần này</h2>
        <div class="week">${days}</div>
        <div class="hr"></div>
        ${events}
      </div>
      <div class="card panel donut-wrap">
        <h2>📈 Tiến độ tuần</h2>
        <div class="donut" style="background:conic-gradient(oklch(0.72 0.1 175) 0% ${p}%, oklch(0.93 0.02 175) ${p}% 100%)">
          <div class="donut-inner">
            <strong>${p}%</strong>
            <span>hoàn thành</span>
          </div>
        </div>
        <div class="stat-row">
          <div><strong class="mintc">${d.stats.doneWeek}</strong><span>đã xong</span></div>
          <div><strong class="peach">${d.stats.remainingWeek}</strong><span>còn lại</span></div>
        </div>
      </div>
      <div class="card panel notes">
        <h2>📝 Ghi chú nhanh</h2>
        ${notes}
        <form class="note-add" id="quickNote">
          <span>➕</span>
          <input name="text" placeholder="Thêm ghi chú..." maxlength="500">
        </form>
      </div>
    </div>`;
}

function renderTasks() {
  const d = state.dashboard;
  const date = state.selectedDate || d.today;
  const list = (state.dayTasks || d.todayTasks).map((t) =>
    taskItem(t, `<button class="icon-btn" data-del-task="${t.id}" title="Xóa">✕</button>`)
  ).join('') || `<div class="empty">Không có việc trong ngày này</div>`;
  $('view-tasks').innerHTML = `
    <div class="card panel">
      <div class="panel-head">
        <h2>✅ Công việc</h2>
        <div style="display:flex;gap:8px;align-items:center">
          <input type="date" id="taskDate" value="${date}">
          <button class="btn btn-mint" data-add="task">Thêm việc</button>
        </div>
      </div>
      ${list}
    </div>`;
}

function renderCalendar() {
  const d = state.dashboard;
  const days = d.weekDays
    .map(
      (day) => `
      <button class="day ${day.date === (state.selectedDate || d.today) ? 'today' : ''}" data-date="${day.date}">
        <div class="lab">${day.label}</div>
        <div class="num">${day.num}</div>
        <div class="dot ${day.dotColor.includes('0.6') ? 'on' : ''}"></div>
      </button>`
    )
    .join('');
  const events =
    d.events
      .map(
        (ev) => `
        <div class="event">
          <div class="bar" style="background:${ev.color}"></div>
          <div class="task-body">
            <h3>${escapeHtml(ev.title)}</h3>
            <p>${escapeHtml(ev.time)}</p>
          </div>
          <button class="icon-btn" data-del-event="${ev.id}">✕</button>
        </div>`
      )
      .join('') || `<div class="empty">Chưa có sự kiện</div>`;
  $('view-calendar').innerHTML = `
    <div class="card panel">
      <div class="panel-head">
        <h2>🗓️ Lịch tuần</h2>
        <button class="btn btn-mint" data-add="event">Thêm sự kiện</button>
      </div>
      <div class="week">${days}</div>
      <div class="hr"></div>
      ${events}
    </div>`;
}

function renderPomodoro() {
  const p = state.pomo;
  $('view-pomodoro').innerHTML = `
    <div class="card pomo pomo-full" style="padding:40px 24px">
      <h2>⏳ Tập trung Pomodoro</h2>
      <div class="mode-switch">
        <button class="btn btn-ghost ${p.mode === 'focus' ? 'on' : ''}" data-mode="focus">Tập trung 25'</button>
        <button class="btn btn-ghost ${p.mode === 'short_break' ? 'on' : ''}" data-mode="short_break">Nghỉ 5'</button>
        <button class="btn btn-ghost ${p.mode === 'long_break' ? 'on' : ''}" data-mode="long_break">Nghỉ dài 15'</button>
      </div>
      <div class="ring"><div class="time" id="fullTime">${fmt(p.remaining)}</div></div>
      <div class="meta">Phiên ${p.session}/4 · ${p.mode === 'focus' ? 'Làm việc sâu' : 'Thư giãn rồi quay lại nhé'}</div>
      <div class="pomo-actions">
        <button class="btn btn-white" id="fullToggle">${p.running ? 'Tạm dừng' : 'Bắt đầu'}</button>
        <button class="btn btn-ghost" id="fullSkip">Bỏ qua</button>
        <button class="btn btn-ghost" id="fullReset">Đặt lại</button>
      </div>
    </div>`;
}

function renderStats() {
  const d = state.dashboard;
  const s = state.stats || { week: { byDay: {}, focusSessions: d.stats.focusToday }, month: { done: 0, total: 0 } };
  const byDay = s.week?.byDay || {};
  const max = Math.max(1, ...Object.values(byDay).map((x) => x.total || 0));
  const bars = d.weekDays
    .map((day) => {
      const cell = byDay[day.date] || { total: 0, done: 0 };
      const h = Math.round(((cell.done || 0) / max) * 100);
      return `<div class="col"><div class="fill" style="height:${Math.max(8, h)}%"></div><span>${day.label}</span></div>`;
    })
    .join('');
  const p = d.stats.percent;
  $('view-stats').innerHTML = `
    <div class="grid-2">
      <div class="card panel donut-wrap">
        <h2>📈 Tuần này</h2>
        <div class="donut" style="background:conic-gradient(oklch(0.72 0.1 175) 0% ${p}%, oklch(0.93 0.02 175) ${p}% 100%)">
          <div class="donut-inner"><strong>${p}%</strong><span>hoàn thành</span></div>
        </div>
        <div class="stat-row">
          <div><strong class="mintc">${d.stats.doneWeek}</strong><span>đã xong</span></div>
          <div><strong class="peach">${d.stats.remainingWeek}</strong><span>còn lại</span></div>
          <div><strong class="mintc">${s.week?.focusSessions || 0}</strong><span>pomodoro</span></div>
        </div>
      </div>
      <div class="card panel">
        <h2>🔥 Chuỗi & điểm</h2>
        <div class="stat-row" style="justify-content:space-evenly;padding:20px 0">
          <div><strong class="mintc">${d.streak}</strong><span>ngày liên tiếp</span></div>
          <div><strong class="peach">${d.points}</strong><span>điểm thưởng</span></div>
          <div><strong class="mintc">${s.month?.done || 0}/${s.month?.total || 0}</strong><span>tháng này</span></div>
        </div>
        <div class="bars">${bars}</div>
      </div>
    </div>`;
}

function renderNotes() {
  const d = state.dashboard;
  const notes =
    d.notes
      .map(
        (n) => `
        <div class="note">
          <span>${escapeHtml(n.text)}</span>
          <button class="icon-btn" data-del-note="${n.id}">✕</button>
        </div>`
      )
      .join('') || `<div class="empty">Chưa có ghi chú</div>`;
  $('view-notes').innerHTML = `
    <div class="card panel notes">
      <h2>📝 Ghi chú</h2>
      ${notes}
      <form class="note-add" id="fullNote">
        <span>➕</span>
        <input name="text" placeholder="Thêm ghi chú..." maxlength="500">
      </form>
    </div>`;
}

function render() {
  if (!state.dashboard) return;
  headerFromDash(state.dashboard);
  const map = {
    overview: renderOverview,
    tasks: renderTasks,
    calendar: renderCalendar,
    pomodoro: renderPomodoro,
    stats: renderStats,
    notes: renderNotes,
  };
  map[state.view]();
  bindViewEvents();
}

function bindViewEvents() {
  document.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.onclick = () => toggleTask(Number(btn.dataset.toggle));
  });
  document.querySelectorAll('[data-del-task]').forEach((btn) => {
    btn.onclick = () => deleteItem('/api/tasks/' + btn.dataset.delTask);
  });
  document.querySelectorAll('[data-del-event]').forEach((btn) => {
    btn.onclick = () => deleteItem('/api/events/' + btn.dataset.delEvent);
  });
  document.querySelectorAll('[data-del-note]').forEach((btn) => {
    btn.onclick = () => deleteItem('/api/notes/' + btn.dataset.delNote);
  });
  document.querySelectorAll('[data-add="task"]').forEach((b) => (b.onclick = showTaskModal));
  document.querySelectorAll('[data-add="event"]').forEach((b) => (b.onclick = showEventModal));
  document.querySelectorAll('[data-date]').forEach((b) => {
    b.onclick = () => {
      state.selectedDate = b.dataset.date;
      loadDayTasks(state.selectedDate).then(() => {
        if (state.view === 'overview') switchView('tasks');
        else render();
      });
    };
  });
  const dateInput = $('taskDate');
  if (dateInput) {
    dateInput.onchange = () => {
      state.selectedDate = dateInput.value;
      loadDayTasks(dateInput.value).then(render);
    };
  }
  ['quickNote', 'fullNote'].forEach((id) => {
    const form = $(id);
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const text = form.text.value.trim();
        if (!text) return;
        await api('/api/notes', { method: 'POST', body: JSON.stringify({ text }) });
        await reload();
      };
    }
  });
  const ovToggle = $('ovToggle');
  const fullToggle = $('fullToggle');
  if (ovToggle) ovToggle.onclick = togglePomo;
  if (fullToggle) fullToggle.onclick = togglePomo;
  const ovSkip = $('ovSkip');
  const fullSkip = $('fullSkip');
  if (ovSkip) ovSkip.onclick = skipPomo;
  if (fullSkip) fullSkip.onclick = skipPomo;
  const fullReset = $('fullReset');
  if (fullReset) fullReset.onclick = resetPomo;
  document.querySelectorAll('[data-mode]').forEach((b) => {
    b.onclick = () => setMode(b.dataset.mode);
  });
}

function showTaskModal() {
  const date = state.selectedDate || state.dashboard.today;
  openModal(`
    <h3>Thêm việc cần làm</h3>
    <div class="form-row">
      <div class="field full"><label>Tiêu đề</label><input id="fTitle" placeholder="Ví dụ: Ôn bài giữa kỳ"></div>
      <div class="field"><label>Ngày</label><input id="fDate" type="date" value="${date}"></div>
      <div class="field"><label>Emoji</label><input id="fEmoji" value="📌"></div>
      <div class="field"><label>Bắt đầu</label><input id="fStart" type="time"></div>
      <div class="field"><label>Kết thúc</label><input id="fEnd" type="time"></div>
    </div>
    <div class="emoji-row" id="emojiPick">
      ${TASK_EMOJIS.map((e) => `<button type="button" data-emo="${e}">${e}</button>`).join('')}
    </div>
    <div class="modal-actions">
      <button class="btn btn-soft" id="cancelModal">Hủy</button>
      <button class="btn btn-mint" id="saveTask">Lưu</button>
    </div>`);
  $('emojiPick').onclick = (e) => {
    if (e.target.dataset.emo) $('fEmoji').value = e.target.dataset.emo;
  };
  $('cancelModal').onclick = closeModal;
  $('saveTask').onclick = async () => {
    await api('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: $('fTitle').value,
        date: $('fDate').value,
        emoji: $('fEmoji').value,
        startTime: $('fStart').value || null,
        endTime: $('fEnd').value || null,
      }),
    });
    closeModal();
    await reload();
  };
}

function showEventModal() {
  const date = state.selectedDate || state.dashboard.today;
  openModal(`
    <h3>Thêm sự kiện</h3>
    <div class="form-row">
      <div class="field full"><label>Tiêu đề</label><input id="eTitle" placeholder="Họp nhóm, kiểm tra..."></div>
      <div class="field"><label>Ngày</label><input id="eDate" type="date" value="${date}"></div>
      <div class="field"><label>Cả ngày</label><select id="eAll"><option value="0">Không</option><option value="1">Có</option></select></div>
      <div class="field"><label>Bắt đầu</label><input id="eStart" type="time"></div>
      <div class="field"><label>Kết thúc</label><input id="eEnd" type="time"></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-soft" id="cancelModal">Hủy</button>
      <button class="btn btn-mint" id="saveEvent">Lưu</button>
    </div>`);
  $('cancelModal').onclick = closeModal;
  $('saveEvent').onclick = async () => {
    await api('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        title: $('eTitle').value,
        date: $('eDate').value,
        allDay: $('eAll').value === '1',
        startTime: $('eStart').value || null,
        endTime: $('eEnd').value || null,
      }),
    });
    closeModal();
    await reload();
  };
}

async function toggleTask(id) {
  const all = [...(state.dashboard.todayTasks || []), ...(state.dayTasks || [])];
  const task = all.find((t) => t.id === id);
  if (!task) return;
  await api('/api/tasks/' + id, { method: 'PATCH', body: JSON.stringify({ done: !task.done }) });
  await reload();
}

async function deleteItem(url) {
  await api(url, { method: 'DELETE' });
  await reload();
}

async function loadDayTasks(date) {
  const data = await api('/api/tasks?date=' + date);
  state.dayTasks = data.tasks;
}

async function reload() {
  state.dashboard = await api('/api/dashboard');
  if (state.view === 'stats') {
    state.stats = await api('/api/stats');
  }
  if (state.selectedDate && state.selectedDate !== state.dashboard.today) {
    await loadDayTasks(state.selectedDate);
  } else {
    state.dayTasks = state.dashboard.todayTasks;
  }
  render();
}

function tickPomo() {
  if (!state.pomo.running) return;
  state.pomo.remaining -= 1;
  if (state.pomo.remaining <= 0) {
    completePomo();
    return;
  }
  const t = fmt(state.pomo.remaining);
  const ov = $('ovTime');
  const full = $('fullTime');
  if (ov) ov.textContent = t;
  if (full) full.textContent = t;
}

function togglePomo() {
  state.pomo.running = !state.pomo.running;
  render();
}

async function completePomo(skipped = false) {
  state.pomo.running = false;
  try {
    await api('/api/pomodoro', {
      method: 'POST',
      body: JSON.stringify({
        kind: state.pomo.mode,
        durationSeconds: durationFor(state.pomo.mode),
        completed: !skipped,
      }),
    });
  } catch (err) {
    console.warn(err);
  }
  if (state.pomo.mode === 'focus') {
    state.pomo.session = (state.pomo.session % 4) + 1;
    setMode(state.pomo.session === 1 ? 'long_break' : 'short_break', false);
  } else {
    setMode('focus', false);
  }
  await reload();
}

function skipPomo() {
  completePomo(true);
}

function resetPomo() {
  state.pomo.running = false;
  state.pomo.remaining = durationFor(state.pomo.mode);
  render();
}

function setMode(mode, stop = true) {
  state.pomo.mode = mode;
  state.pomo.remaining = durationFor(mode);
  if (stop) state.pomo.running = false;
  render();
}

document.querySelectorAll('.nav-btn, #mobileNav button').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

$('logoutBtn').addEventListener('click', async () => {
  await api('/auth/logout', { method: 'POST' });
  window.location.href = '/';
});

$('avatarBox').addEventListener('click', showProfile);

function showProfile() {
  const u = state.dashboard.user;
  openModal(`
    <h3>Hồ sơ</h3>
    <div class="form-row">
      <div class="field full"><label>Tên hiển thị</label><input id="pName" value="${escapeHtml(u.name)}"></div>
      <div class="field full"><label>Bạn là</label>
        <select id="pRole">
          <option value="student" ${u.role === 'student' ? 'selected' : ''}>Học sinh / sinh viên</option>
          <option value="worker" ${u.role === 'worker' ? 'selected' : ''}>Người đi làm</option>
        </select>
      </div>
    </div>
    <div class="emoji-row" id="avatarPick">
      ${AVATARS.map((e) => `<button type="button" data-emo="${e}" class="${u.avatarEmoji === e ? 'on' : ''}">${e}</button>`).join('')}
    </div>
    <div class="modal-actions">
      <button class="btn btn-soft" id="cancelModal">Đóng</button>
      <button class="btn btn-mint" id="saveProfile">Lưu</button>
    </div>`);
  let emoji = u.avatarEmoji || '🐢';
  $('avatarPick').onclick = (e) => {
    if (!e.target.dataset.emo) return;
    emoji = e.target.dataset.emo;
    $('avatarPick').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.emo === emoji));
  };
  $('cancelModal').onclick = closeModal;
  $('saveProfile').onclick = async () => {
    await api('/api/me', {
      method: 'PATCH',
      body: JSON.stringify({
        name: $('pName').value,
        role: $('pRole').value,
        avatarEmoji: emoji,
        onboarded: true,
      }),
    });
    closeModal();
    await reload();
  };
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

async function boot() {
  await reload();
  if (!state.pomo.timer) state.pomo.timer = setInterval(tickPomo, 1000);
  if (state.view === 'overview') {
    state.stats = await api('/api/stats').catch(() => null);
  }
  if (state.dashboard.user && !state.dashboard.user.onboarded) {
    showProfile();
  }
}

boot().catch((err) => {
  console.error(err);
  $('helloSub').textContent = 'Không tải được dữ liệu. Thử tải lại trang.';
});
