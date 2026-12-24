// ES6 home showcase & shared page bootstrap
import { endorseWorkApi, fetchBootstrap } from './api.js';
import { esc, initAuthForms, renderNav, showToast } from './auth.js';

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
        <span class="form-note">Inspect full table in Student Work</span>
      </div>`;
  }
  if (work.codeSnippet) {
    return `
      <div class="work-thumb-box work-thumb-code">
        <span class="meta-line" style="color:var(--marker);">${esc(work.tag)} · sample</span>
        <pre>${esc(work.codeSnippet)}</pre>
      </div>`;
  }
  return `
    <div class="work-thumb-box work-thumb-copy">
      <span class="meta-line">${esc(work.tag)} · excerpt</span>
      <blockquote>${esc(work.copyExcerpt || work.summary)}</blockquote>
    </div>`;
};

const initHomePage = async () => {
  const kpiContainer = document.getElementById('home-kpis');
  const showcaseContainer = document.getElementById('home-featured-works');
  if (!kpiContainer && !showcaseContainer) return;

  try {
    const { tasks, students, works } = await fetchBootstrap();

    if (kpiContainer) {
      kpiContainer.innerHTML = `
        <div><strong class="gold">${tasks.length}</strong><span>Open board tasks</span></div>
        <div><strong>${works.length}</strong><span>Published student works</span></div>
        <div><strong>${students.length}</strong><span>Active student contributors</span></div>
        <div><strong>2–3 days</strong><span>Typical task turnaround</span></div>
      `;
    }

    if (showcaseContainer) {
      const featured = works.slice(0, 3);
      showcaseContainer.innerHTML = featured
        .map(
          (w) => `
          <article class="work-card">
            <div>
              <a class="work-thumb" href="profiles.html?work=${encodeURIComponent(w.id)}">
                ${workThumbMarkup(w)}
              </a>
              <div class="work-body">
                <span class="meta-line">${esc(w.tag)} · ${esc(w.studentName)} · ${esc(w.studentSchool)}</span>
                <h3><a href="profiles.html?work=${encodeURIComponent(w.id)}" style="text-decoration:none;">${esc(w.title)}</a></h3>
                <p class="work-summary">${esc(w.summary)}</p>
              </div>
            </div>
            <div class="work-foot">
              <button type="button" class="like-btn" data-endorse-id="${esc(w.id)}">♥ <span>${w.appreciations}</span></button>
              <a href="profiles.html?work=${encodeURIComponent(w.id)}" class="inspect-link" style="text-decoration:none;">Inspect work →</a>
            </div>
          </article>`,
        )
        .join('');

      showcaseContainer.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-endorse-id]');
        if (!btn) return;
        const id = btn.getAttribute('data-endorse-id');
        try {
          const { work } = await endorseWorkApi(id);
          const span = btn.querySelector('span');
          if (span) span.textContent = String(work.appreciations);
          showToast('Work appreciated');
        } catch {
          showToast('Could not save appreciation');
        }
      });
    }
  } catch {
    if (showcaseContainer) {
      showcaseContainer.innerHTML = '<p class="form-note">Unable to load student showcase right now.</p>';
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  initAuthForms();
  initHomePage();
});
