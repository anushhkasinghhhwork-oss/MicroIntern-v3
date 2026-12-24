// ES6 auth, session, escaping, and navbar helpers
import { loginUserApi, registerUserApi } from './api.js';

const SESSION_KEY = 'microintern_session_user';

export const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const initials = (name) => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ''}`.toUpperCase();
};

export const payToNumber = (pay) => parseInt(String(pay).replace(/[^\d]/g, ''), 10) || 0;

export const getCurrentUser = () => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setCurrentUser = (user) => {
  try {
    if (!user) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors
  }
};

export const safeNext = (value) => {
  if (value && /^[A-Za-z0-9_\-]+\.html(\?[A-Za-z0-9_=&.\-%]*)?$/.test(value)) {
    return value;
  }
  return 'dashboard.html';
};

export const showToast = (message) => {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.classList.add('show'), 20);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 250);
  }, 2800);
};

export const renderNav = () => {
  const navbar = document.querySelector('.navbar');
  const toggle = document.querySelector('.nav-toggle');
  if (toggle && navbar) {
    toggle.addEventListener('click', () => navbar.classList.toggle('open'));
  }

  const footerBottom = document.querySelector('.footer-bottom');
  if (footerBottom && !document.getElementById('download-zip-btn')) {
    const wrap = document.createElement('div');
    wrap.style.marginTop = '0.65rem';
    wrap.innerHTML =
      '<button type="button" id="download-zip-btn" class="btn btn-ghost btn-small">Download Project ZIP</button>';
    footerBottom.appendChild(wrap);

    document.getElementById('download-zip-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Preparing ZIP…';
      try {
        const res = await fetch('/microintern-project.zip');
        if (!res.ok) throw new Error('Download unavailable');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'microintern-project.zip';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('Downloading microintern-project.zip');
      } catch {
        showToast('Use the Download button in the AI Studio toolbar');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Download Project ZIP';
      }
    });
  }

  const box = document.querySelector('.auth-buttons');
  const user = getCurrentUser();
  if (!box || !user) return;

  const firstName = esc(user.name.split(' ')[0]);
  box.innerHTML = `
    <a href="dashboard.html" class="nav-text-link">${firstName} · Dashboard</a>
    <button type="button" class="btn btn-primary" id="logout-btn">Log out</button>
  `;

  document.getElementById('logout-btn')?.addEventListener('click', () => {
    setCurrentUser(null);
    window.location.href = 'index.html';
  });
};

const saveStudentLocally = ({ id, name, email, college, skills, joined }) => {
  try {
    const list = JSON.parse(localStorage.getItem('microintern_students') || '[]');
    list.push({ id, name, email, college, skills, joined });
    localStorage.setItem('microintern_students', JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
};

export const initAuthForms = () => {
  const authForm = document.querySelector('.auth-form');
  if (!authForm) return;

  const params = new URLSearchParams(window.location.search);
  const next = safeNext(params.get('next'));
  const isRegister = Boolean(document.getElementById('name'));

  if (getCurrentUser()) {
    window.location.href = 'dashboard.html';
    return;
  }

  if (params.get('next')) {
    const card = document.querySelector('.auth-card');
    const notice = document.createElement('p');
    notice.className = 'form-error';
    notice.style.display = 'block';
    notice.style.background = 'rgba(255, 201, 60, 0.2)';
    notice.style.borderColor = 'var(--marker)';
    notice.style.color = 'var(--ink)';
    notice.textContent = 'Please log in or register to continue.';
    card?.insertBefore(notice, authForm);
  }

  const roleRadios = document.querySelectorAll('input[name="role"]');
  const updateRoleFields = () => {
    const checked = document.querySelector('input[name="role"]:checked');
    const studentFields = document.getElementById('student-fields');
    const businessFields = document.getElementById('business-fields');
    if (!checked || !studentFields || !businessFields) return;
    studentFields.hidden = checked.value !== 'student';
    businessFields.hidden = checked.value !== 'business';
  };
  roleRadios.forEach((radio) => radio.addEventListener('change', updateRoleFields));
  updateRoleFields();

  const showError = (message) => {
    let box = authForm.querySelector('.form-error');
    if (!box) {
      box = document.createElement('p');
      box.className = 'form-error';
      authForm.insertBefore(box, authForm.firstChild);
    }
    box.textContent = message;
    box.style.display = message ? 'block' : 'none';
  };

  // Quick demo buttons on login page
  document.querySelectorAll('[data-demo-email]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const email = btn.getAttribute('data-demo-email') || '';
      const pass = btn.getAttribute('data-demo-pass') || '';
      try {
        const { user } = await loginUserApi(email, pass);
        setCurrentUser(user);
        window.location.href = next;
      } catch (err) {
        showError(err instanceof Error ? err.message : 'Login failed.');
      }
    });
  });

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showError('');
    const btn = authForm.querySelector('button[type="submit"]');
    const original = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Please wait…';

    try {
      let response;
      if (isRegister) {
        const role = document.querySelector('input[name="role"]:checked')?.value || 'student';
        const skillsRaw = document.getElementById('skills')?.value || '';
        response = await registerUserApi({
          role,
          name: document.getElementById('name').value,
          email: document.getElementById('email').value,
          password: document.getElementById('password').value,
          college: document.getElementById('college')?.value || '',
          skills: skillsRaw.split(',').map((s) => s.trim()).filter(Boolean),
          bizName: document.getElementById('bizname')?.value || '',
        });
      } else {
        response = await loginUserApi(
          document.getElementById('email').value,
          document.getElementById('password').value,
        );
      }
      if (isRegister && response.user.role === 'student') saveStudentLocally(response.user);
      setCurrentUser(response.user);
      window.location.href = next;
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Authentication failed.');
      btn.disabled = false;
      btn.textContent = original;
    }
  });
};
