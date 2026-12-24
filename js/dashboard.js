// ES6 dashboard for students (applications + published work) and businesses (posted tasks + applicants)
import {
  deleteTaskApi,
  fetchBootstrap,
  updateApplicationStatusApi,
  withdrawApplicationApi,
} from './api.js';
import { esc, getCurrentUser, showToast } from './auth.js';

const fmtDate = (iso) => {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
};

const STEPS = ['Pending', 'Accepted', 'Submitted', 'Completed'];
const LABELS = ['Applied', 'Accepted', 'Submitted', 'Completed'];
const tracker = (status) => {
  if (status === 'Rejected') return '<p class="form-note">Not selected for this task.</p>';
  const at = STEPS.indexOf(status);
  return `<ol class="tracker">${LABELS.map((l, i) => `<li class="${i <= at ? 'done' : ''}"${i === at ? ' aria-current="step"' : ''}>${l}</li>`).join('')}</ol>`;
};

const statBox = (num, label) =>
  `<div class="stat"><strong>${num}</strong><span>${esc(label)}</span></div>`;

const renderStudentDashboard = (user, data, root) => {
  const apps = data.applications.filter((a) => a.studentId === user.id);
  const pending = apps.filter((a) => a.status === 'Pending').length;
  const accepted = apps.filter((a) => a.status === 'Accepted').length;
  const myWorks = data.works.filter(
    (w) => w.studentId === user.id || w.studentName.toLowerCase() === user.name.toLowerCase(),
  );

  let html = `
    <div class="stat-row">
      ${statBox(apps.length, 'Applications')}
      ${statBox(pending, 'Pending')}
      ${statBox(accepted, 'Accepted')}
      ${statBox(myWorks.length, 'Published works')}
    </div>`;

  html += '<div class="dash-section-head"><h2>My applications</h2><a href="tasks.html" class="btn btn-dark btn-small">Find tasks</a></div>';
  if (!apps.length) {
    html += `
      <div class="empty-state">
        <h3>No applications yet</h3>
        <p>Browse the board and apply to your first task.</p>
        <a href="tasks.html" class="btn btn-primary">Find tasks</a>
      </div>`;
  } else {
    html += apps
      .map(
        (a) => `
      <div class="dash-card">
        <div class="dash-card-top">
          <div>
            <h3><a href="task-detail.html?id=${encodeURIComponent(a.taskId)}">${esc(a.taskTitle)}</a></h3>
            <div class="biz">${esc(a.taskBiz)} · applied ${fmtDate(a.date)}</div>
          </div>
          </div>
        ${tracker(a.status)}
        <p class="note">“${esc(a.note)}”</p>
        ${a.status === 'Accepted' ? `<button class="btn btn-moss btn-small" data-action="submit" data-id="${esc(a.id)}">Mark work as submitted</button>` : ''}
        ${
          a.status === 'Pending'
            ? `<button class="btn btn-outline btn-small" data-action="withdraw" data-id="${esc(a.id)}">Withdraw</button>`
            : ''
        }
      </div>`,
      )
      .join('');
  }

  html += '<div class="dash-section-head"><h2>My published portfolio work</h2><a href="profiles.html" class="btn btn-moss btn-small">Open Student Work gallery</a></div>';
  if (!myWorks.length) {
    html += `
      <div class="empty-state">
        <h3>No published work yet</h3>
        <p>Visit the Student Work page to add a completed project for businesses to inspect.</p>
        <a href="profiles.html" class="btn btn-primary">Add Student Work</a>
      </div>`;
  } else {
    html += myWorks
      .map(
        (w) => `
      <div class="dash-card">
        <div class="dash-card-top">
          <div>
            <span class="meta-line">${esc(w.tag)} · ${esc(w.client)} · ${esc(w.pay)}</span>
            <h3 style="margin-top:0.25rem;"><a href="profiles.html?work=${encodeURIComponent(w.id)}">${esc(w.title)}</a></h3>
          </div>
          <span class="form-note tabular">${w.appreciations} appreciations</span>
        </div>
        <p class="form-note">${esc(w.summary)}</p>
      </div>`,
      )
      .join('');
  }

  root.innerHTML = html;
};

const renderBusinessDashboard = (user, data, root) => {
  const tasks = data.tasks.filter((t) => t.ownerId === user.id);
  const mine = data.applications.filter((a) => tasks.some((t) => String(t.id) === String(a.taskId)));
  const accepted = mine.filter((a) => ['Accepted', 'Submitted', 'Completed'].includes(a.status)).length;

  let html = `
    <div class="stat-row" style="grid-template-columns:repeat(3,1fr);">
      ${statBox(tasks.length, 'Tasks posted')}
      ${statBox(mine.length, 'Applicants')}
      ${statBox(accepted, 'Accepted')}
    </div>
    <div class="dash-section-head">
      <h2>My tasks</h2>
      <a href="post-task.html" class="btn btn-primary btn-small">+ Post a task</a>
    </div>`;

  if (!tasks.length) {
    html += `
      <div class="empty-state">
        <h3>You haven't posted a task yet</h3>
        <p>Describe a small job and students will apply.</p>
        <a href="post-task.html" class="btn btn-primary">Post a task</a>
      </div>`;
  } else {
    html += tasks
      .map((t) => {
        const apps = data.applications.filter((a) => String(a.taskId) === String(t.id));
        return `
        <div class="dash-card">
          <div class="dash-card-top">
            <div>
              <h3><a href="task-detail.html?id=${encodeURIComponent(t.id)}">${esc(t.title)}</a></h3>
              <div class="biz">${esc(t.pay)} · ${esc(t.duration)} · ${apps.length} applicant${apps.length === 1 ? '' : 's'}</div>
            </div>
            ${
              t.isCustom
                ? `<button class="btn btn-outline btn-small" data-action="delete-task" data-id="${esc(t.id)}">Delete task</button>`
                : ''
            }
          </div>
          ${
            !apps.length
              ? '<p class="note">No applicants yet.</p>'
              : apps
                  .map(
                    (a) => `
                <div class="applicant">
                  <div>
                    <strong>${esc(a.studentName)}</strong> · <span class="meta-line">${esc(a.status)}</span>
                    <div class="biz">${esc(a.studentEmail)}${a.studentCollege ? ` · ${esc(a.studentCollege)}` : ''}</div>
                    ${a.studentSkills.length ? `<p class="form-note">${a.studentSkills.map(esc).join(' · ')}</p>` : ''}
                    <p class="note">“${esc(a.note)}”</p>
                    ${tracker(a.status)}
                  </div>
                  <div class="applicant-actions">
                    ${['Pending', 'Rejected'].includes(a.status) ? `<button class="btn btn-dark btn-small" data-action="accept" data-id="${esc(a.id)}">Accept</button>` : ''}
                    ${a.status === 'Submitted' ? `<button class="btn btn-moss btn-small" data-action="complete" data-id="${esc(a.id)}">Mark completed</button>` : ''}
                    ${['Pending', 'Accepted'].includes(a.status) ? `<button class="btn btn-outline btn-small" data-action="reject" data-id="${esc(a.id)}">Reject</button>` : ''}
                  </div>
                </div>`,
                  )
                  .join('')
          }
        </div>`;
      })
      .join('');
  }

  root.innerHTML = html;
};

const initDashboard = async () => {
  const root = document.getElementById('dash-root');
  if (!root) return;

  const user = getCurrentUser();
  if (!user) {
    window.location.href = 'login.html?next=dashboard.html';
    return;
  }

  document.getElementById('dash-title').textContent = `Welcome, ${user.name.split(' ')[0]}`;
  document.getElementById('dash-sub').textContent =
    user.role === 'business'
      ? 'Manage your tasks and review who applied.'
      : 'Track the tasks you applied for and review your published portfolio work.';

  let data = await fetchBootstrap();

  const render = () => {
    if (user.role === 'business') renderBusinessDashboard(user, data, root);
    else renderStudentDashboard(user, data, root);
  };
  render();

  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-id');

    try {
      if (action === 'withdraw') {
        await withdrawApplicationApi(id);
        data.applications = data.applications.filter((a) => a.id !== id);
        showToast('Application withdrawn');
      } else if (action === 'accept' || action === 'reject') {
        const nextStatus = action === 'accept' ? 'Accepted' : 'Rejected';
        const { application } = await updateApplicationStatusApi(id, nextStatus);
        data.applications = data.applications.map((a) => (a.id === id ? application : a));
        showToast(action === 'accept' ? 'Applicant accepted' : 'Applicant rejected');
      } else if (action === 'submit' || action === 'complete') {
        const nextStatus = action === 'submit' ? 'Submitted' : 'Completed';
        const { application } = await updateApplicationStatusApi(id, nextStatus);
        data.applications = data.applications.map((a) => (a.id === id ? application : a));
        showToast(action === 'submit' ? 'Marked as submitted' : 'Task completed');
      } else if (action === 'delete-task') {
        await deleteTaskApi(id);
        data.tasks = data.tasks.filter((t) => t.id !== id);
        data.applications = data.applications.filter((a) => a.taskId !== id);
        showToast('Task deleted');
      }
      render();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    }
  });
};

document.addEventListener('DOMContentLoaded', initDashboard);
