// ES6 Student Work Showcase, Student Directory, Inspect Modal & Publish Work Modal
import { endorseWorkApi, fetchBootstrap, publishWorkApi } from './api.js';
import { esc, getCurrentUser, initials, showToast } from './auth.js';

const AVATAR_COLORS = ['c-moss', 'c-coral', 'c-marker'];

const workThumbMarkup = (work) => {
  if (work.imageUrl) {
    return `<img src="${esc(work.imageUrl)}" alt="${esc(work.title)} by ${esc(work.studentName)}" referrerpolicy="no-referrer" />`;
  }
  if (work.tablePreview) {
    const headers = work.tablePreview.headers.slice(0, 3).map((h) => `<th>${esc(h)}</th>`).join('');
    const rows = work.tablePreview.rows
      .slice(0, 3)
      .map((r) => `<tr>${r.slice(0, 3).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
      .join('');
    return `
      <div class="work-thumb-box work-thumb-table">
        <span class="meta-line">${esc(work.tag)} · ${esc(work.completedDate)}</span>
        <table><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table>
        <span class="form-note">Click to inspect full table</span>
      </div>`;
  }
  if (work.codeSnippet) {
    return `
      <div class="work-thumb-box work-thumb-code">
        <span class="meta-line" style="color:var(--marker);">${esc(work.tag)} · implementation sample</span>
        <pre>${esc(work.codeSnippet)}</pre>
      </div>`;
  }
  return `
    <div class="work-thumb-box work-thumb-copy">
      <span class="meta-line">${esc(work.tag)} · copy excerpt</span>
      <blockquote>${esc(work.copyExcerpt || work.summary)}</blockquote>
    </div>`;
};

const workCardHTML = (w) => `
  <article class="work-card">
    <div>
      <button type="button" class="work-thumb" data-inspect-work="${esc(w.id)}">
        ${workThumbMarkup(w)}
      </button>
      <div class="work-body">
        <span class="meta-line">${esc(w.tag)} · ${esc(w.turnaround)} · ${esc(w.pay)}</span>
        <h3><button type="button" data-inspect-work="${esc(w.id)}">${esc(w.title)}</button></h3>
        <p class="work-byline">By <strong>${esc(w.studentName)}</strong> (${esc(w.studentSchool)}) for ${esc(w.client)}</p>
        <p class="work-summary">${esc(w.summary)}</p>
        <p class="work-tools">${w.tools.map(esc).join(' · ')}</p>
      </div>
    </div>
    <div class="work-foot">
      <button type="button" class="like-btn" data-endorse-id="${esc(w.id)}">♥ <span>${w.appreciations}</span></button>
      <button type="button" class="inspect-link" data-inspect-work="${esc(w.id)}">Inspect work →</button>
    </div>
  </article>
`;

const studentCardHTML = (student, index, works) => {
  const color = student.accent ? `c-${student.accent}` : AVATAR_COLORS[index % 3];
  const count = works.filter(
    (w) => w.studentId === student.id || w.studentName.toLowerCase() === student.name.toLowerCase(),
  ).length;
  return `
    <article class="badge-card">
      <div>
        <div class="badge-head">
          <div class="avatar ${color}">${esc(initials(student.name))}</div>
          <div>
            <h3>${esc(student.name)}</h3>
            <div class="school">${esc(student.school)} · ${esc(student.city || 'India')}</div>
          </div>
        </div>
        <p class="badge-bio" style="margin-top:0.9rem;">${esc(student.bio)}</p>
        <p class="badge-skills" style="margin-top:0.75rem;">${student.skills.map(esc).join(' · ')}</p>
      </div>
      <div class="badge-foot">
        <span><strong>${student.done}</strong> tasks · <strong>${count}</strong> works · Rating <strong>${esc(student.rating)}</strong></span>
        <button type="button" class="inspect-link" data-inspect-student="${esc(student.id)}">Portfolio →</button>
      </div>
    </article>`;
};

export const initProfilesPage = async () => {
  const workGrid = document.getElementById('work-grid');
  const studentGrid = document.getElementById('profile-grid');
  if (!workGrid || !studentGrid) return;

  const state = {
    tab: 'work',
    category: 'all',
    query: '',
    works: [],
    students: [],
  };

  const tabWorkBtn = document.getElementById('tab-work');
  const tabDirBtn = document.getElementById('tab-directory');
  const catBar = document.getElementById('work-category-bar');
  const searchInput = document.getElementById('profile-search');

  const workModal = document.getElementById('work-modal');
  const workModalBody = document.getElementById('work-modal-body');
  const studentModal = document.getElementById('student-modal');
  const studentModalBody = document.getElementById('student-modal-body');
  const publishModal = document.getElementById('publish-modal');
  const publishForm = document.getElementById('publish-work-form');

  const openModal = (el) => el?.classList.add('open');
  const closeModal = (el) => el?.classList.remove('open');

  const render = () => {
    const q = state.query.trim().toLowerCase();

    if (tabWorkBtn && tabDirBtn) {
      tabWorkBtn.classList.toggle('active', state.tab === 'work');
      tabDirBtn.classList.toggle('active', state.tab === 'directory');
      tabWorkBtn.textContent = `Student Work Gallery (${state.works.length})`;
      tabDirBtn.textContent = `Student Directory (${state.students.length})`;
    }

    if (catBar) catBar.hidden = state.tab !== 'work';
    workGrid.hidden = state.tab !== 'work';
    studentGrid.hidden = state.tab !== 'directory';

    if (state.tab === 'work') {
      const filteredWorks = state.works.filter((w) => {
        const catOk = state.category === 'all' || w.category === state.category;
        const textOk =
          !q ||
          [w.title, w.studentName, w.studentSchool, w.client, w.summary, w.tools.join(' ')]
            .join(' ')
            .toLowerCase()
            .includes(q);
        return catOk && textOk;
      });
      workGrid.innerHTML =
        filteredWorks.map(workCardHTML).join('') ||
        '<p class="form-note" style="grid-column:1/-1;">No student work matches that search.</p>';
    } else {
      const filteredStudents = state.students.filter((s) => {
        return (
          !q ||
          [s.name, s.school, s.city, s.bio, s.skills.join(' ')].join(' ').toLowerCase().includes(q)
        );
      });
      studentGrid.innerHTML =
        filteredStudents.map((s, idx) => studentCardHTML(s, idx, state.works)).join('') ||
        '<p class="form-note" style="grid-column:1/-1;">No students match that search.</p>';
    }
  };

  const inspectWorkById = (workId) => {
    const w = state.works.find((item) => item.id === workId);
    if (!w || !workModalBody) return;

    let previewHTML = '';
    if (w.imageUrl) {
      previewHTML = `<img class="modal-img" src="${esc(w.imageUrl)}" alt="${esc(w.title)}" referrerpolicy="no-referrer" />`;
    }
    if (w.tablePreview) {
      const headers = w.tablePreview.headers.map((h) => `<th>${esc(h)}</th>`).join('');
      const rows = w.tablePreview.rows
        .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
        .join('');
      previewHTML += `<div class="modal-table-wrap"><table><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table></div>`;
    }
    if (w.copyExcerpt) {
      previewHTML += `<div class="modal-excerpt"><strong>Deliverable excerpt</strong><div style="margin-top:0.4rem;">${esc(w.copyExcerpt)}</div></div>`;
    }
    if (w.codeSnippet) {
      previewHTML += `<pre class="modal-code">${esc(w.codeSnippet)}</pre>`;
    }

    workModalBody.innerHTML = `
      <div>
        <span class="meta-line">${esc(w.tag)} · Completed ${esc(w.completedDate)} · ${esc(w.turnaround)}</span>
        <h2 style="font-size:1.55rem;margin-top:0.35rem;">${esc(w.title)}</h2>
        <p class="work-byline" style="margin-top:0.35rem;">
          Delivered by <strong>${esc(w.studentName)}</strong> · ${esc(w.studentSchool)} · Client: ${esc(w.client)}
        </p>
      </div>
      ${previewHTML}
      <div>
        <h3 style="font-size:1rem;margin-bottom:0.35rem;">Project summary</h3>
        <p class="form-note" style="font-size:0.92rem;">${esc(w.summary)}</p>
      </div>
      <div class="row-2" style="border-top:1px solid var(--line);padding-top:1rem;">
        <div>
          <h4 style="font-size:0.9rem;margin-bottom:0.4rem;">Deliverables</h4>
          <ul class="detail-list">${w.deliverables.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
        </div>
        <div>
          <h4 style="font-size:0.9rem;margin-bottom:0.4rem;">Client feedback & payout</h4>
          <p class="form-note" style="font-style:italic;">“${esc(w.clientFeedback)}”</p>
          <p class="form-note" style="margin-top:0.4rem;">Payout ${esc(w.pay)} · Tools: ${w.tools.map(esc).join(' · ')}</p>
        </div>
      </div>
      <div class="modal-footer">
        <span class="form-note tabular">${w.appreciations} appreciations from visitors</span>
        <button type="button" class="btn btn-moss btn-small" id="modal-endorse-btn" data-id="${esc(w.id)}">♥ Appreciate work</button>
      </div>`;

    document.getElementById('modal-endorse-btn')?.addEventListener('click', async () => {
      try {
        const { work } = await endorseWorkApi(w.id);
        state.works = state.works.map((item) => (item.id === w.id ? work : item));
        render();
        inspectWorkById(w.id);
        showToast('Work appreciated');
      } catch {
        showToast('Could not save appreciation');
      }
    });

    openModal(workModal);
  };

  const inspectStudentById = (studentId) => {
    const s = state.students.find((item) => item.id === studentId);
    if (!s || !studentModalBody) return;
    const studentWorks = state.works.filter(
      (w) => w.studentId === s.id || w.studentName.toLowerCase() === s.name.toLowerCase(),
    );

    studentModalBody.innerHTML = `
      <div class="badge-head">
        <div class="avatar c-${esc(s.accent || 'moss')}">${esc(initials(s.name))}</div>
        <div>
          <h2 style="font-size:1.5rem;">${esc(s.name)}</h2>
          <p class="school">${esc(s.school)} · ${esc(s.city || 'India')} · ${esc(s.availability || 'Available')}</p>
        </div>
      </div>
      <p class="form-note" style="font-size:0.92rem;">${esc(s.bio)}</p>
      <div class="detail-stats">
        <div><strong>${s.done}</strong><span>Tasks done</span></div>
        <div><strong>${esc(s.rating)}</strong><span>Client rating</span></div>
        <div><strong>${studentWorks.length}</strong><span>Published works</span></div>
      </div>
      <div>
        <h4 style="font-size:0.9rem;margin-bottom:0.25rem;">Skills</h4>
        <p class="form-note">${s.skills.map(esc).join(' · ')}</p>
      </div>
      <div>
        <h3 style="font-size:1.05rem;margin-bottom:0.65rem;">Published portfolio work</h3>
        ${
          studentWorks.length
            ? studentWorks
                .map(
                  (w) => `
              <div class="dash-card" style="display:flex;justify-content:space-between;align-items:center;gap:1rem;">
                <div>
                  <span class="meta-line">${esc(w.tag)} · ${esc(w.client)} · ${esc(w.pay)}</span>
                  <h4 style="margin-top:0.25rem;">${esc(w.title)}</h4>
                  <p class="form-note">${esc(w.summary)}</p>
                </div>
                <button type="button" class="btn btn-dark btn-small" data-open-work="${esc(w.id)}">Inspect</button>
              </div>`,
                )
                .join('')
            : '<p class="form-note">No published work samples yet.</p>'
        }
      </div>`;

    studentModalBody.querySelectorAll('[data-open-work]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeModal(studentModal);
        inspectWorkById(btn.getAttribute('data-open-work'));
      });
    });

    openModal(studentModal);
  };

  // Tab & Filter handlers
  tabWorkBtn?.addEventListener('click', () => {
    state.tab = 'work';
    render();
  });
  tabDirBtn?.addEventListener('click', () => {
    state.tab = 'directory';
    render();
  });

  catBar?.querySelectorAll('button[data-category]').forEach((btn) => {
    btn.addEventListener('click', () => {
      catBar.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.category = btn.getAttribute('data-category') || 'all';
      render();
    });
  });

  searchInput?.addEventListener('input', (e) => {
    state.query = e.target.value;
    render();
  });

  // Grid delegation for inspect & endorse
  document.addEventListener('click', async (e) => {
    const inspectWorkBtn = e.target.closest('[data-inspect-work]');
    if (inspectWorkBtn) {
      inspectWorkById(inspectWorkBtn.getAttribute('data-inspect-work'));
      return;
    }

    const inspectStudentBtn = e.target.closest('[data-inspect-student]');
    if (inspectStudentBtn) {
      inspectStudentById(inspectStudentBtn.getAttribute('data-inspect-student'));
      return;
    }

    const endorseBtn = e.target.closest('.work-grid button[data-endorse-id]');
    if (endorseBtn) {
      const id = endorseBtn.getAttribute('data-endorse-id');
      try {
        const { work } = await endorseWorkApi(id);
        state.works = state.works.map((w) => (w.id === id ? work : w));
        render();
        showToast('Work appreciated');
      } catch {
        showToast('Could not save appreciation');
      }
    }
  });

  // Publish modal open/close
  document.getElementById('open-publish-work')?.addEventListener('click', () => {
    const user = getCurrentUser();
    if (user?.role === 'student') {
      const nameInput = document.getElementById('pw-name');
      const schoolInput = document.getElementById('pw-school');
      if (nameInput && !nameInput.value) nameInput.value = user.name;
      if (schoolInput && !schoolInput.value) schoolInput.value = user.college || '';
    }
    openModal(publishModal);
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeModal(btn.closest('.modal-backdrop'));
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop.open').forEach(closeModal);
    }
  });

  publishForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('pw-error');
    const submitBtn = publishForm.querySelector('button[type="submit"]');
    errBox.style.display = 'none';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Publishing…';

    const user = getCurrentUser();
    const split = (id) =>
      document.getElementById(id).value.split(',').map((v) => v.trim()).filter(Boolean);
    const previewType = document.getElementById('pw-ptype').value;
    const sample = document.getElementById('pw-sample').value.trim();

    try {
      const { work, students } = await publishWorkApi({
        studentId: user?.role === 'student' ? user.id : undefined,
        studentName: document.getElementById('pw-name').value.trim(),
        studentSchool: document.getElementById('pw-school').value.trim() || 'MicroIntern Student',
        category: document.getElementById('pw-category').value,
        title: document.getElementById('pw-title').value.trim(),
        client: document.getElementById('pw-client').value.trim(),
        summary: document.getElementById('pw-summary').value.trim(),
        deliverables: split('pw-deliverables'),
        tools: split('pw-tools'),
        pay: document.getElementById('pw-pay').value.trim(),
        turnaround: document.getElementById('pw-turnaround').value.trim(),
        previewType,
        copyExcerpt: previewType === 'copy' ? sample : undefined,
        codeSnippet: previewType === 'code' ? sample : undefined,
        clientFeedback: document.getElementById('pw-feedback').value.trim() || undefined,
      });

      state.works = [work, ...state.works];
      state.students = students;
      state.tab = 'work';
      publishForm.reset();
      closeModal(publishModal);
      render();
      showToast('Student work published and saved!');
    } catch (err) {
      errBox.textContent = err instanceof Error ? err.message : 'Could not publish work.';
      errBox.style.display = 'block';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Publish to Gallery';
    }
  });

  try {
    const data = await fetchBootstrap();
    state.works = data.works;
    state.students = data.students;
    render();

    const params = new URLSearchParams(window.location.search);
    const workParam = params.get('work');
    if (workParam) inspectWorkById(workParam);
  } catch {
    workGrid.innerHTML = '<p class="form-note" style="grid-column:1/-1;">Unable to load student data.</p>';
  }
};

document.addEventListener('DOMContentLoaded', () => {
  initProfilesPage();
});
