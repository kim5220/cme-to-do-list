(() => {
  'use strict';

  const STORAGE_KEY = 'dailyTaskManager.tasks';

  const TRASH_ICON = `
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
         stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="3 6 5 6 21 6"></polyline>
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
      <path d="M10 11v6M14 11v6"></path>
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
    </svg>`;

  // DOM references
  const el = {
    date: document.getElementById('today-date'),
    form: document.getElementById('task-form'),
    input: document.getElementById('task-input'),
    list: document.getElementById('task-list'),
    empty: document.getElementById('empty-state'),
    total: document.getElementById('total-count'),
    completed: document.getElementById('completed-count'),
    pending: document.getElementById('pending-count'),
    progress: document.getElementById('progress-fill'),
    modal: document.getElementById('modal'),
    cancelBtn: document.getElementById('cancel-delete'),
    confirmBtn: document.getElementById('confirm-delete'),
    toasts: document.getElementById('toast-container'),
  };

  // App state
  let tasks = [];
  let pendingDeleteId = null;
  let lastAddedId = null;

  /* ---------- Storage ---------- */

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(t => t && typeof t.id === 'string' && typeof t.text === 'string')
        .map(t => ({ id: t.id, text: t.text, completed: Boolean(t.completed) }));
    } catch (err) {
      console.warn('Could not load saved tasks:', err);
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (err) {
      console.warn('Could not save tasks:', err);
      showToast('Could not save your tasks on this device.', 'error');
    }
  }

  /* ---------- Helpers ---------- */

  function createId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function findItem(id) {
    return Array.from(el.list.children).find(li => li.dataset.id === id);
  }

  function showToday() {
    el.date.textContent = new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
  }

  function shake(node) {
    node.classList.remove('shake');
    void node.offsetWidth; // restart the animation
    node.classList.add('shake');
    setTimeout(() => node.classList.remove('shake'), 400);
  }

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icon = document.createElement('span');
    icon.className = 'toast-icon';
    icon.textContent = type === 'error' ? '!' : '✓';

    const text = document.createElement('span');
    text.textContent = message;

    toast.append(icon, text);
    el.toasts.appendChild(toast);

    // Keep at most three toasts visible
    while (el.toasts.children.length > 3) {
      el.toasts.firstElementChild.remove();
    }

    requestAnimationFrame(() => toast.classList.add('show'));

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 400);
    }, 2500);
  }

  /* ---------- Stats ---------- */

  function updateStats() {
    const total = tasks.length;
    const done = tasks.filter(t => t.completed).length;
    const pending = total - done;
    const percent = total ? Math.round((done / total) * 100) : 0;

    el.total.textContent = total;
    el.completed.textContent = done;
    el.pending.textContent = pending;
    el.progress.style.width = `${percent}%`;
    el.empty.classList.toggle('hidden', total > 0);
  }

  /* ---------- Rendering ---------- */

  function createTaskElement(task) {
    const li = document.createElement('li');
    li.className = 'task-item';
    li.dataset.id = task.id;
    if (task.completed) li.classList.add('completed');
    if (task.id === lastAddedId) li.classList.add('enter');

    // Checkbox
    const label = document.createElement('label');
    label.className = 'task-check';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'check-input';
    checkbox.checked = task.completed;
    checkbox.setAttribute('aria-label', 'Mark task as completed');

    const visual = document.createElement('span');
    visual.className = 'check-visual';
    visual.setAttribute('aria-hidden', 'true');

    label.append(checkbox, visual);

    // Title
    const text = document.createElement('span');
    text.className = 'task-text';
    text.textContent = task.text;
    text.addEventListener('click', () => checkbox.click());

    // Delete button
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'delete-btn';
    del.title = 'Delete task';
    del.setAttribute('aria-label', 'Delete task');
    del.innerHTML = TRASH_ICON;

    checkbox.addEventListener('change', () => toggleTask(task.id, checkbox.checked));
    del.addEventListener('click', () => openDeleteModal(task.id));

    li.append(label, text, del);
    return li;
  }

  function renderTasks() {
    el.list.innerHTML = '';
    const fragment = document.createDocumentFragment();
    tasks.forEach(task => fragment.appendChild(createTaskElement(task)));
    el.list.appendChild(fragment);
    lastAddedId = null; // the entrance animation plays only once
    updateStats();
  }

  /* ---------- Task actions ---------- */

  function addTask(event) {
    event.preventDefault();

    const text = el.input.value.trim();
    if (!text) {
      shake(el.input);
      showToast('Please enter a task first.', 'error');
      el.input.focus();
      return;
    }

    const task = { id: createId(), text, completed: false };
    tasks.unshift(task); // newest tasks appear at the top
    lastAddedId = task.id;

    saveTasks();
    renderTasks();

    el.input.value = '';
    el.input.focus();
    showToast('Task added successfully!', 'success');
  }

  function toggleTask(id, completed) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    task.completed = completed;
    saveTasks();

    const li = findItem(id);
    if (li) li.classList.toggle('completed', completed);

    updateStats();
  }

  function openDeleteModal(id) {
    pendingDeleteId = id;
    el.modal.classList.add('open');
    el.modal.setAttribute('aria-hidden', 'false');
    el.confirmBtn.focus();
  }

  function closeDeleteModal() {
    pendingDeleteId = null;
    el.modal.classList.remove('open');
    el.modal.setAttribute('aria-hidden', 'true');
  }

  function confirmDelete() {
    const id = pendingDeleteId;
    closeDeleteModal();
    if (!id) return;

    const li = findItem(id);
    if (li) li.classList.add('removing');

    // Remove the task after the exit animation finishes
    setTimeout(() => removeTask(id), 300);
  }

  function removeTask(id) {
    const li = findItem(id);
    if (li) li.remove();

    tasks = tasks.filter(t => t.id !== id);
    saveTasks();
    updateStats();
  }

  /* ---------- Event wiring ---------- */

  function bindEvents() {
    el.form.addEventListener('submit', addTask);

    el.cancelBtn.addEventListener('click', closeDeleteModal);
    el.confirmBtn.addEventListener('click', confirmDelete);

    // Clicking the dark backdrop closes the popup
    el.modal.addEventListener('click', event => {
      if (event.target === el.modal) closeDeleteModal();
    });

    // Escape closes the popup
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && el.modal.classList.contains('open')) {
        closeDeleteModal();
      }
    });
  }

  /* ---------- Start ---------- */

  function init() {
    showToday();
    tasks = loadTasks();
    bindEvents();
    renderTasks();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
