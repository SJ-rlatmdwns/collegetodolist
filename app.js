// ── State ──────────────────────────────────────────────────────────────────
let todos = JSON.parse(localStorage.getItem('uniTodos') || '[]');
let currentFilter = '전체';

// ── Init ──────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Set default date to today
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('dateInput').value = today;

  // Filter buttons
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.cat;
      render();
    });
  });

  // Add button
  document.getElementById('addBtn').addEventListener('click', addTodo);
  document.getElementById('titleInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') addTodo();
  });

  // Clear done
  document.getElementById('clearDoneBtn').addEventListener('click', () => {
    const count = todos.filter(t => t.done).length;
    if (count === 0) { showToast('완료된 항목이 없어요'); return; }
    if (!confirm(`완료된 항목 ${count}개를 삭제할까요?`)) return;
    todos = todos.filter(t => !t.done);
    save();
    render();
    showToast(`🗑️ ${count}개 삭제됐어요`);
  });

  render();
});

// ── Add ───────────────────────────────────────────────────────────────────
function addTodo() {
  const title = document.getElementById('titleInput').value.trim();
  const cat   = document.getElementById('catSelect').value;
  const pri   = document.getElementById('prioritySelect').value;
  const date  = document.getElementById('dateInput').value;
  const time  = document.getElementById('timeInput').value;
  const errEl = document.getElementById('errorMsg');

  errEl.textContent = '';

  if (!title) { errEl.textContent = '⚠️ 제목을 입력해주세요'; return; }
  if (date) {
    const deadline = new Date(`${date}T${time || '23:59'}`);
    if (deadline < new Date()) { errEl.textContent = '⚠️ 마감일이 이미 지났어요'; return; }
  }

  const todo = {
    id: Date.now(),
    title,
    cat,
    priority: pri,
    deadline: date ? `${date}T${time || '23:59'}` : null,
    done: false,
    createdAt: new Date().toISOString()
  };

  todos.unshift(todo);
  save();
  render();

  // Reset form
  document.getElementById('titleInput').value = '';
  document.getElementById('prioritySelect').value = '보통';
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('dateInput').value = today;
  document.getElementById('timeInput').value = '23:59';
  document.getElementById('titleInput').focus();
  showToast('✅ 추가됐어요!');
}

// ── Render ────────────────────────────────────────────────────────────────
function render() {
  const list = document.getElementById('todoList');
  const empty = document.getElementById('emptyState');

  const filtered = currentFilter === '전체'
    ? todos
    : todos.filter(t => t.cat === currentFilter);

  // Sort: not-done first, then by deadline
  const sorted = [...filtered].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (!a.deadline && !b.deadline) return 0;
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return new Date(a.deadline) - new Date(b.deadline);
  });

  list.innerHTML = '';

  if (sorted.length === 0) {
    empty.classList.add('show');
  } else {
    empty.classList.remove('show');
    sorted.forEach(t => list.appendChild(createCard(t)));
  }

  updateStats();
}

function createCard(todo) {
  const now = new Date();
  const deadline = todo.deadline ? new Date(todo.deadline) : null;
  const isUrgent = deadline && !todo.done && (deadline - now) <= 24 * 60 * 60 * 1000 && deadline > now;

  const card = document.createElement('div');
  card.className = `todo-card${isUrgent ? ' urgent' : ''}${todo.done ? ' done' : ''}`;
  card.dataset.id = todo.id;

  // Deadline label
  let deadlineText = '';
  if (deadline) {
    const diff = deadline - now;
    if (todo.done) {
      deadlineText = `마감: ${formatDate(deadline)}`;
    } else if (diff < 0) {
      deadlineText = `⛔ 마감 지남 (${formatDate(deadline)})`;
    } else if (diff <= 24 * 60 * 60 * 1000) {
      const hrs = Math.floor(diff / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      deadlineText = `⏰ ${hrs}시간 ${mins}분 남음`;
    } else {
      deadlineText = `📅 ${formatDate(deadline)}`;
    }
  }

  card.innerHTML = `
    <div class="todo-check" onclick="toggleDone(${todo.id})">${todo.done ? '✓' : ''}</div>
    <div class="todo-content">
      <div class="todo-top">
        <span class="todo-title">${escHtml(todo.title)}</span>
        <span class="badge badge-${todo.cat}">${todo.cat}</span>
        <span class="badge badge-${todo.priority}">${todo.priority}</span>
        ${isUrgent ? '<span class="badge badge-urgent">마감 임박!</span>' : ''}
      </div>
      ${deadlineText ? `<div class="todo-deadline">${deadlineText}</div>` : ''}
    </div>
    <button class="btn-delete" onclick="deleteTodo(${todo.id})" title="삭제">✕</button>`;

  return card;
}

// ── Actions ───────────────────────────────────────────────────────────────
function toggleDone(id) {
  const t = todos.find(t => t.id === id);
  if (!t) return;
  t.done = !t.done;
  save();
  render();
  showToast(t.done ? '✅ 완료!' : '↩️ 되돌렸어요');
}

function deleteTodo(id) {
  if (!confirm('정말 삭제할까요?')) return;
  todos = todos.filter(t => t.id !== id);
  save();
  render();
  showToast('🗑️ 삭제됐어요');
}

// ── Stats ─────────────────────────────────────────────────────────────────
function updateStats() {
  const active = todos.filter(t => !t.done).length;
  const urgent = todos.filter(t => {
    if (t.done || !t.deadline) return false;
    const diff = new Date(t.deadline) - new Date();
    return diff > 0 && diff <= 24 * 60 * 60 * 1000;
  }).length;

  document.getElementById('statTotal').textContent = `전체 ${todos.length}개 (미완료 ${active}개)`;
  document.getElementById('statUrgent').textContent = urgent > 0 ? `🔴 마감 임박 ${urgent}개` : '';
}

// ── Utils ─────────────────────────────────────────────────────────────────
function save() {
  localStorage.setItem('uniTodos', JSON.stringify(todos));
}

function formatDate(d) {
  return d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 2000);
}
