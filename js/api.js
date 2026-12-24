// ES6 API client with automatic localStorage fallback for VS Code Live Server / static hosting
import {
  CATEGORY_LABELS,
  createSeedDatabase,
  hashPasswordClient,
} from './seed-data.js';

const LOCAL_DB_KEY = 'microintern_es6_store_v1';
const jsonHeaders = { 'Content-Type': 'application/json' };

const makeId = (prefix) =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const getLocalDb = async () => {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.tasks) && Array.isArray(parsed.works)) {
        return parsed;
      }
    }
  } catch {
    // Ignore parse error and re-seed
  }
  const seed = await createSeedDatabase();
  saveLocalDb(seed);
  return seed;
};

const saveLocalDb = (db) => {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
  } catch {
    // Ignore quota errors
  }
};

// Calls Express server API when running under Node (`npm run dev`),
// and automatically falls back to localStorage when opened via VS Code Live Server.
const tryServer = async (url, options = {}) => {
  try {
    const response = await fetch(url, {
      headers: { ...jsonHeaders, ...(options.headers ?? {}) },
      ...options,
    });
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { serverAvailable: false };
    }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { serverAvailable: true, error: payload.error || `Request failed (${response.status})` };
    }
    return { serverAvailable: true, data: payload };
  } catch {
    return { serverAvailable: false };
  }
};

export const fetchBootstrap = async () => {
  const remote = await tryServer('/api/bootstrap');
  if (remote.serverAvailable) {
    if (remote.error) throw new Error(remote.error);
    return remote.data;
  }
  const db = await getLocalDb();
  return {
    tasks: db.tasks,
    students: db.students,
    works: db.works,
    applications: db.applications,
    contactMessages: db.contactMessages,
  };
};

export const loginUserApi = async (email, password) => {
  const remote = await tryServer('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (remote.serverAvailable) {
    if (remote.error) throw new Error(remote.error);
    return remote.data;
  }

  const db = await getLocalDb();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const hash = await hashPasswordClient(password);
  const user = db.users.find((u) => u.email === cleanEmail && u.passHash === hash);
  if (!user) throw new Error('Email or password is incorrect.');
  const { passHash: _ignored, ...safeUser } = user;
  return { user: safeUser };
};

export const registerUserApi = async (userData) => {
  const remote = await tryServer('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(userData),
  });
  if (remote.serverAvailable) {
    if (remote.error) throw new Error(remote.error);
    return remote.data;
  }

  const db = await getLocalDb();
  const cleanEmail = String(userData.email || '').trim().toLowerCase();
  if (db.users.some((u) => u.email === cleanEmail)) {
    throw new Error('An account with this email already exists. Try logging in.');
  }
  if (String(userData.password || '').length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const userId = makeId('u_');
  const newUser = {
    id: userId,
    role: userData.role === 'business' ? 'business' : 'student',
    name: String(userData.name || '').trim(),
    email: cleanEmail,
    passHash: await hashPasswordClient(userData.password),
    college: String(userData.college || '').trim(),
    city: 'India',
    bio: '',
    skills: Array.isArray(userData.skills) ? userData.skills : [],
    bizName: String(userData.bizName || '').trim(),
    joined: new Date().toISOString().slice(0, 10),
  };

  db.users.push(newUser);
  if (newUser.role === 'student') {
    const accents = ['moss', 'coral', 'marker'];
    db.students.unshift({
      id: userId,
      name: newUser.name,
      school: newUser.college || 'MicroIntern Member',
      city: 'India',
      bio: 'Student on MicroIntern building practical portfolio projects.',
      skills: newUser.skills.length ? newUser.skills : ['Eager to learn'],
      done: 0,
      rating: 'New',
      availability: 'Available now',
      accent: accents[db.students.length % 3],
    });
  }
  saveLocalDb(db);
  const { passHash: _ignored, ...safeUser } = newUser;
  return { user: safeUser };
};

export const createTaskApi = async (taskData) => {
  const remote = await tryServer('/api/tasks', {
    method: 'POST',
    body: JSON.stringify(taskData),
  });
  if (remote.serverAvailable) {
    if (remote.error) throw new Error(remote.error);
    return remote.data;
  }

  const db = await getLocalDb();
  const cat = taskData.category in CATEGORY_LABELS ? taskData.category : 'design';
  const desc = String(taskData.desc || '').trim();
  const newTask = {
    id: `custom-${Date.now().toString(36)}`,
    ownerId: taskData.ownerId,
    category: cat,
    tag: CATEGORY_LABELS[cat],
    title: String(taskData.title || '').trim(),
    biz: String(taskData.biz || '').trim(),
    shortDesc: desc.length > 140 ? `${desc.slice(0, 137)}...` : desc,
    fullDesc: desc,
    deliverables: taskData.deliverables || [],
    skills: taskData.skills || [],
    pay: `₹${(Number(taskData.pay) || 0).toLocaleString('en-IN')}`,
    duration: String(taskData.duration || '').toLowerCase().startsWith('due')
      ? taskData.duration
      : `Due in ${taskData.duration}`,
    posted: 'Posted just now',
    isCustom: true,
  };
  db.tasks.unshift(newTask);
  saveLocalDb(db);
  return { task: newTask };
};

export const deleteTaskApi = async (taskId) => {
  const remote = await tryServer(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: 'DELETE',
  });
  if (remote.serverAvailable) {
    if (remote.error) throw new Error(remote.error);
    return remote.data;
  }

  const db = await getLocalDb();
  db.tasks = db.tasks.filter((t) => String(t.id) !== String(taskId));
  db.applications = db.applications.filter((a) => String(a.taskId) !== String(taskId));
  saveLocalDb(db);
  return { ok: true };
};

export const applyTaskApi = async (applicationData) => {
  const remote = await tryServer('/api/applications', {
    method: 'POST',
    body: JSON.stringify(applicationData),
  });
  if (remote.serverAvailable) {
    if (remote.error) throw new Error(remote.error);
    return remote.data;
  }

  const db = await getLocalDb();
  const task = db.tasks.find((t) => String(t.id) === String(applicationData.taskId));
  const user = db.users.find((u) => u.id === applicationData.studentId);
  if (!task || !user) throw new Error('Task or student account not found.');

  const appItem = {
    id: makeId('a_'),
    taskId: task.id,
    taskTitle: task.title,
    taskBiz: task.biz,
    studentId: user.id,
    studentName: user.name,
    studentEmail: user.email,
    studentCollege: user.college || '',
    studentSkills: user.skills || [],
    note: applicationData.note,
    status: 'Pending',
    date: new Date().toISOString(),
  };
  db.applications.unshift(appItem);
  saveLocalDb(db);
  return { application: appItem };
};

export const updateApplicationStatusApi = async (id, status) => {
  const remote = await tryServer(`/api/applications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  if (remote.serverAvailable) {
    if (remote.error) throw new Error(remote.error);
    return remote.data;
  }

  const db = await getLocalDb();
  const target = db.applications.find((a) => a.id === id);
  if (!target) throw new Error('Application not found.');
  target.status = status;
  saveLocalDb(db);
  return { application: target };
};

export const withdrawApplicationApi = async (id) => {
  const remote = await tryServer(`/api/applications/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (remote.serverAvailable) {
    if (remote.error) throw new Error(remote.error);
    return remote.data;
  }

  const db = await getLocalDb();
  db.applications = db.applications.filter((a) => a.id !== id);
  saveLocalDb(db);
  return { ok: true };
};

export const publishWorkApi = async (workData) => {
  const remote = await tryServer('/api/works', {
    method: 'POST',
    body: JSON.stringify(workData),
  });
  if (remote.serverAvailable) {
    if (remote.error) throw new Error(remote.error);
    return remote.data;
  }

  const db = await getLocalDb();
  const cat = workData.category in CATEGORY_LABELS ? workData.category : 'design';
  const studentId = workData.studentId || makeId('stu_');
  const newWork = {
    id: makeId('work_'),
    studentId,
    studentName: workData.studentName,
    studentSchool: workData.studentSchool || 'MicroIntern Student',
    category: cat,
    tag: CATEGORY_LABELS[cat],
    title: workData.title,
    client: workData.client,
    summary: workData.summary,
    deliverables: workData.deliverables?.length
      ? workData.deliverables
      : ['Completed project deliverable'],
    tools: workData.tools || [],
    pay: workData.pay || '₹1,200',
    turnaround: workData.turnaround || '2 days',
    completedDate: new Date().toISOString().slice(0, 10),
    previewType: workData.previewType === 'code' ? 'code' : 'copy',
    copyExcerpt: workData.copyExcerpt,
    codeSnippet: workData.codeSnippet,
    clientFeedback:
      workData.clientFeedback ||
      'Submitted on schedule with clear documentation and clean execution.',
    appreciations: 1,
  };
  db.works.unshift(newWork);

  const existingStudent = db.students.find(
    (s) =>
      s.id === studentId || s.name.toLowerCase() === newWork.studentName.toLowerCase(),
  );
  if (existingStudent) {
    existingStudent.done += 1;
  } else {
    const accents = ['moss', 'coral', 'marker'];
    db.students.unshift({
      id: studentId,
      name: newWork.studentName,
      school: newWork.studentSchool,
      city: 'India',
      bio: `Completed ${newWork.title} for ${newWork.client}.`,
      skills: newWork.tools.length ? newWork.tools : [newWork.tag],
      done: 1,
      rating: '5.0',
      availability: 'Available for tasks',
      accent: accents[db.students.length % 3],
    });
  }
  saveLocalDb(db);
  return { work: newWork, students: db.students };
};

export const endorseWorkApi = async (workId) => {
  const remote = await tryServer(`/api/works/${encodeURIComponent(workId)}/endorse`, {
    method: 'POST',
  });
  if (remote.serverAvailable) {
    if (remote.error) throw new Error(remote.error);
    return remote.data;
  }

  const db = await getLocalDb();
  const target = db.works.find((w) => w.id === workId);
  if (!target) throw new Error('Work item not found.');
  target.appreciations += 1;
  saveLocalDb(db);
  return { work: target };
};

export const sendContactApi = async (contactData) => {
  const remote = await tryServer('/api/contact', {
    method: 'POST',
    body: JSON.stringify(contactData),
  });
  if (remote.serverAvailable) {
    if (remote.error) throw new Error(remote.error);
    return remote.data;
  }

  const db = await getLocalDb();
  const seq = 1043 + db.contactMessages.length;
  const entry = {
    id: makeId('m_'),
    referenceId: `MI-2026-${seq}`,
    role: contactData.role || 'Student',
    name: contactData.name,
    email: contactData.email,
    subject:
      contactData.subject ||
      `New ${contactData.role || 'General'} inquiry from ${contactData.name}`,
    message: contactData.message,
    recipient: 'hello@microintern.example',
    status: 'Mail Sent',
    sentAt: new Date().toISOString(),
  };
  db.contactMessages.unshift(entry);
  saveLocalDb(db);
  return { mailSent: true, receipt: entry, contactMessages: db.contactMessages };
};
