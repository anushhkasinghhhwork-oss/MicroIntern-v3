// ES6 task board, task detail, apply, and post task handlers
import { applyTaskApi, createTaskApi, fetchBootstrap } from './api.js';
import { esc, getCurrentUser, payToNumber, showToast } from './auth.js';

// Share of a task's skills that the logged-in student has
const matchInfo = (task) => {
  const user = getCurrentUser();
  if (!user || user.role !== 'student' || !user.skills?.length || !task.skills.length) return null;
  const mine = user.skills.map((s) => s.trim().toLowerCase()).filter(Boolean);
  const hits = task.skills.filter((skill) => {
    const need = skill.toLowerCase();
    return mine.some((m) => m === need || (m.length > 2 && need.length > 2 && (need.includes(m) || m.includes(need))));
  });
  return { percent: Math.round((hits.length / task.skills.length) * 100), hits };
};

const matchHTML = (task) => {
  const m = matchInfo(task);
  if (!m || !m.percent) return '';
  return `<p class="match-line">${m.percent}% skill match: ${m.hits.map(esc).join(', ')}</p>`;
};

const taskCardHTML = (task) => `
  <a class="task-card" data-category="${esc(task.category)}" href="task-detail.html?id=${encodeURIComponent(task.id)}">
    <div>
      <span class="meta-line">${esc(task.tag)} · ${esc(task.posted)}</span>
      <h3>${esc(task.title)}</h3>
      <div class="biz">${esc(task.biz)}</div>
      <p class="desc">${esc(task.shortDesc)}</p>
      <p class="skills-line">${task.skills.map(esc).join(' · ')}</p>
      ${matchHTML(task)}
    </div>
    <div class="meta">
      <span class="pay">${esc(task.pay)}</span>
      <span class="duration">${esc(task.duration)}</span>
    </div>
  </a>
`;

export const initTaskBoard = async () => {
  const board = document.getElementById('task-board');
  if (!board) return;

  const state = { category: 'all', query: '', sort: 'newest', tasks: [] };
  const buttons = document.querySelectorAll('.filter-bar button');
  const params = new URLSearchParams(window.location.search);
  const wanted = params.get('cat');

  if (wanted && document.querySelector(`.filter-bar button[data-category="${wanted}"]`)) {
    state.category = wanted;
    buttons.forEach((b) => b.classList.toggle('active', b.getAttribute('data-category') === wanted));
  }

  const render = () => {
    let list = state.tasks;
    if (state.category !== 'all') {
      list = list.filter((t) => t.category === state.category);
    }
    const q = state.query.trim().toLowerCase();
    if (q) {
      list = list.filter((t) =>
        [t.title, t.biz, t.tag, t.shortDesc, t.skills.join(' ')].join(' ').toLowerCase().includes(q),
      );
    }
    if (state.sort === 'match') {
      list = [...list].sort((a, b) => (matchInfo(b)?.percent || 0) - (matchInfo(a)?.percent || 0));
    } else if (state.sort === 'pay-high') {
      list = [...list].sort((a, b) => payToNumber(b.pay) - payToNumber(a.pay));
    } else if (state.sort === 'pay-low') {
      list = [...list].sort((a, b) => payToNumber(a.pay) - payToNumber(b.pay));
    }

    const countEl = document.getElementById('task-count');
    if (countEl) {
      countEl.textContent = `${list.length} ${list.length === 1 ? 'task' : 'tasks'}`;
    }

    board.innerHTML =
      list.map(taskCardHTML).join('') ||
      '<p class="form-note" style="grid-column:1/-1;">No tasks match right now — try another category or search.</p>';
  };

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.category = btn.getAttribute('data-category') || 'all';
      render();
    });
  });

  document.getElementById('task-search')?.addEventListener('input', (e) => {
    state.query = e.target.value;
    render();
  });

  document.getElementById('task-sort')?.addEventListener('change', (e) => {
    state.sort = e.target.value;
    render();
  });

  const sortBox = document.getElementById('task-sort');
  const me = getCurrentUser();
  if (sortBox && me?.role === 'student' && me.skills?.length) {
    sortBox.add(new Option('Best match for you', 'match'), 0);
    sortBox.value = state.sort = 'match';
  }

  try {
    const data = await fetchBootstrap();
    state.tasks = data.tasks;
    render();
  } catch {
    board.innerHTML = '<p class="form-note" style="grid-column:1/-1;">Unable to load tasks.</p>';
  }
};

export const initTaskDetail = async () => {
  const container = document.getElementById('task-detail');
  if (!container) return;

  const params = new URLSearchParams(window.location.search);
  const taskId = params.get('id');

  try {
    const { tasks, applications } = await fetchBootstrap();
    const task = tasks.find((t) => String(t.id) === String(taskId));

    if (!task) {
      container.innerHTML = `
        <div class="detail-card">
          <h1>Task not found</h1>
          <p style="margin:0.8rem 0 1.2rem;">This task may have been filled or removed.</p>
          <a href="tasks.html" class="btn btn-primary">Back to the board</a>
        </div>`;
      return;
    }

    document.title = `${task.title} — MicroIntern`;
    const applicantCount = applications.filter((a) => String(a.taskId) === String(task.id)).length;
    const deliverablesHTML = task.deliverables.map((d) => `<li>${esc(d)}</li>`).join('');
    const skillsText = task.skills.map(esc).join(' · ');

    container.innerHTML = `
      <div class="detail-card">
        <span class="meta-line">${esc(task.tag)} · ${esc(task.posted)}</span>
        <h1>${esc(task.title)}</h1>
        <div class="biz">${esc(task.biz)}</div>
        <div class="detail-stats">
          <div><strong>${esc(task.pay)}</strong><span>Pay</span></div>
          <div><strong>${esc(task.duration)}</strong><span>Timeline</span></div>
          <div><strong>${applicantCount}</strong><span>Applicants</span></div>
        </div>
        <h3>About this task</h3>
        <p>${esc(task.fullDesc)}</p>
        ${matchHTML(task)}
        ${deliverablesHTML ? `<h3>Deliverables</h3><ul class="detail-list">${deliverablesHTML}</ul>` : ''}
        ${skillsText ? `<h3>Skills</h3><p>${skillsText}</p>` : ''}
        <div class="detail-apply" id="apply-box"></div>
      </div>`;

    const renderApplyBox = (currentApps) => {
      const box = document.getElementById('apply-box');
      if (!box) return;
      const user = getCurrentUser();
      const here = `task-detail.html?id=${encodeURIComponent(task.id)}`;

      if (!user) {
        box.innerHTML = `
          <a class="btn btn-primary btn-block" href="login.html?next=${encodeURIComponent(here)}">Log in to apply</a>
          <p class="form-note" style="margin-top:0.6rem;">Don't have an account? <a href="register.html?next=${encodeURIComponent(here)}">Register as a student</a>.</p>`;
        return;
      }

      if (user.role === 'business') {
        if (task.ownerId === user.id) {
          const count = currentApps.filter((a) => String(a.taskId) === String(task.id)).length;
          box.innerHTML = `
            <a class="btn btn-dark btn-block" href="dashboard.html">View ${count} applicant${count === 1 ? '' : 's'}</a>
            <p class="form-note" style="margin-top:0.6rem;">This is your posted task.</p>`;
        } else {
          box.innerHTML = '<p class="form-note">You are logged in as a business. Use a student account to apply.</p>';
        }
        return;
      }

      const existing = currentApps.find(
        (a) => String(a.taskId) === String(task.id) && a.studentId === user.id,
      );
      if (existing) {
        box.innerHTML = `
          <div class="form-success" style="display:block;">
            <strong>Application sent · Status: ${esc(existing.status)}</strong>
            Track or withdraw this application on your <a href="dashboard.html">dashboard</a>.
          </div>`;
        return;
      }

      box.innerHTML = `
        <form id="apply-form" style="display:flex;flex-direction:column;gap:0.75rem;">
          <div>
            <label for="apply-note">Why are you a good fit? (a line or two)</label>
            <textarea id="apply-note" rows="3" maxlength="400" placeholder="e.g. I have designed Instagram posts for two college clubs..." required></textarea>
          </div>
          <p class="form-error" id="apply-error"></p>
          <button type="submit" class="btn btn-primary btn-block">Apply for this task</button>
        </form>`;

      document.getElementById('apply-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const note = document.getElementById('apply-note').value.trim();
        const errBox = document.getElementById('apply-error');
        if (note.length < 10) {
          errBox.textContent = 'Please write at least a short sentence (10+ characters).';
          errBox.style.display = 'block';
          return;
        }
        try {
          const { application } = await applyTaskApi({
            taskId: task.id,
            studentId: user.id,
            note,
          });
          showToast('Application sent!');
          renderApplyBox([application, ...currentApps]);
        } catch (err) {
          errBox.textContent = err instanceof Error ? err.message : 'Could not apply.';
          errBox.style.display = 'block';
        }
      });
    };

    renderApplyBox(applications);
  } catch {
    container.innerHTML = '<p class="form-note">Unable to load task details.</p>';
  }
};

export const initPostTaskForm = () => {
  const form = document.getElementById('post-task-form');
  if (!form) return;

  const user = getCurrentUser();
  if (!user) {
    window.location.href = 'login.html?next=post-task.html';
    return;
  }

  if (user.role !== 'business') {
    form.outerHTML = `
      <div class="empty-state">
        <h3>Business accounts only</h3>
        <p>You are logged in as a student. Log out and register as a business to post tasks.</p>
        <a href="tasks.html" class="btn btn-dark">Browse tasks instead</a>
      </div>`;
    return;
  }

  const bizInput = document.getElementById('biz');
  if (user.bizName && bizInput) bizInput.value = user.bizName;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Publishing…';

    const split = (id) =>
      document.getElementById(id).value.split(',').map((s) => s.trim()).filter(Boolean);

    try {
      const { task } = await createTaskApi({
        ownerId: user.id,
        category: document.getElementById('category').value,
        title: document.getElementById('title').value.trim(),
        biz: document.getElementById('biz').value.trim(),
        desc: document.getElementById('desc').value.trim(),
        deliverables: split('deliverables'),
        skills: split('skills'),
        pay: Number(document.getElementById('pay').value) || 0,
        duration: document.getElementById('duration').value.trim(),
      });
      window.location.href = `task-detail.html?id=${encodeURIComponent(task.id)}`;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not post task');
      btn.disabled = false;
      btn.textContent = 'Post Task';
    }
  });
};

document.addEventListener('DOMContentLoaded', () => {
  initTaskBoard();
  initTaskDetail();
  initPostTaskForm();
});
