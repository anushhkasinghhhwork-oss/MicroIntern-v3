// ES6 Contact Us page: sends email to server, shows Mail Sent receipt, and persists inquiries
import { fetchBootstrap, sendContactApi } from './api.js';
import { esc, getCurrentUser, showToast } from './auth.js';

const formatTime = (iso) => {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

const renderInquiries = (messages) => {
  const listEl = document.getElementById('inquiries-list');
  const countEl = document.getElementById('inquiries-count');
  if (countEl) {
    countEl.textContent = `${messages.length} stored ${messages.length === 1 ? 'message' : 'messages'}`;
  }
  if (!listEl) return;

  listEl.innerHTML = messages
    .map(
      (m) => `
      <div class="inquiry-card">
        <div class="inquiry-top">
          <span>${esc(m.status)} · ${esc(m.referenceId)}</span>
          <span class="tabular">${esc(formatTime(m.sentAt))}</span>
        </div>
        <h4>${esc(m.subject)}</h4>
        <p>${esc(m.message)}</p>
        <div class="inquiry-meta">From ${esc(m.name)} (${esc(m.role)}) · ${esc(m.email)}</div>
      </div>`,
    )
    .join('');
};

const initContactPage = async () => {
  const form = document.querySelector('.contact-form');
  if (!form) return;

  const user = getCurrentUser();
  if (user) {
    document.getElementById('name').value = user.name;
    document.getElementById('email').value = user.email;
    document.getElementById('role').value = user.role === 'business' ? 'Business' : 'Student';
  }

  try {
    const { contactMessages } = await fetchBootstrap();
    renderInquiries(contactMessages);
  } catch {
    // Ignore initial load failure
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const successBox = document.getElementById('mail-success');
    const errorBox = document.getElementById('mail-error');
    const submitBtn = form.querySelector('button[type="submit"]');
    errorBox.style.display = 'none';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending mail…';

    try {
      const { receipt, contactMessages } = await sendContactApi({
        role: document.getElementById('role').value,
        name: document.getElementById('name').value.trim(),
        email: document.getElementById('email').value.trim(),
        subject: document.getElementById('subject').value.trim(),
        message: document.getElementById('message').value.trim(),
      });

      successBox.innerHTML = `
        <strong>Mail sent to ${esc(receipt.recipient)}</strong>
        Your message from <b>${esc(receipt.email)}</b> has been sent and stored in the database.<br />
        <span class="tabular" style="font-size:0.8rem;">Ref: ${esc(receipt.referenceId)} · Sent ${esc(formatTime(receipt.sentAt))}</span>
      `;
      successBox.style.display = 'block';
      form.reset();
      if (user) {
        document.getElementById('name').value = user.name;
        document.getElementById('email').value = user.email;
        document.getElementById('role').value = user.role === 'business' ? 'Business' : 'Student';
      }
      renderInquiries(contactMessages);
      showToast('Mail sent!');
      successBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      errorBox.textContent = err instanceof Error ? err.message : 'Could not send mail.';
      errorBox.style.display = 'block';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send Mail';
    }
  });
};

document.addEventListener('DOMContentLoaded', initContactPage);
