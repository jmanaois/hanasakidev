// Private request list for the store. Data comes from /api/admin/* (store/worker.js),
// which checks the token against the ADMIN_TOKEN secret. The token stays in this tab only.
const tokenKey = 'hanasaki-store-admin';
const login = document.querySelector('#admin-login');
const loginMessage = document.querySelector('#login-message');
const panel = document.querySelector('#admin-panel');
const rows = document.querySelector('#admin-rows');
const filters = document.querySelector('#admin-filters');
const summary = document.querySelector('#admin-summary');
const count = document.querySelector('#admin-count');
let data = null;
let filter = 'all';

const getToken = () => { try { return sessionStorage.getItem(tokenKey); } catch { return null; } };
const setToken = value => { try { value ? sessionStorage.setItem(tokenKey, value) : sessionStorage.removeItem(tokenKey); } catch {} };
const when = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { ...options.headers, Authorization: `Bearer ${getToken()}` } });
  const body = await response.json().catch(() => ({}));
  if (response.status === 401) { signOut('that token was not accepted.'); throw new Error('unauthorized'); }
  if (!response.ok) throw new Error(body.error || 'request failed.');
  return body;
}

function cell(text, className) {
  const td = document.createElement('td');
  if (className) td.className = className;
  td.textContent = text ?? '';
  return td;
}

const profileUrls = { twitter: handle => `https://x.com/${encodeURIComponent(handle)}`, instagram: handle => `https://www.instagram.com/${encodeURIComponent(handle)}/` };

function contactCell(request) {
  const td = document.createElement('td');
  td.className = 'admin-keep-case';
  const method = request.contact_method || 'email';
  if (method === 'email' || !request.contact_handle) { td.textContent = method; return td; }
  td.append(`${method}: `);
  const url = profileUrls[method]?.(request.contact_handle);
  if (url) {
    const link = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener noreferrer', textContent: request.contact_handle });
    td.append(link);
  } else td.append(request.contact_handle);
  return td;
}

const itemName = id => data.items.find(item => item.id === id)?.name ?? id;
const visible = () => data.requests.filter(request => filter === 'all' || request.item_id === filter);

function render() {
  filters.replaceChildren(...['all', ...data.items.map(item => item.id)].map(id => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = id === 'all' ? 'all' : itemName(id);
    button.setAttribute('aria-pressed', String(filter === id));
    button.addEventListener('click', () => { filter = id; render(); });
    return button;
  }));

  summary.replaceChildren(...data.items.map(item => {
    const active = data.requests.filter(request => request.item_id === item.id && request.status !== 'cancelled');
    const wrap = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = item.name;
    dd.textContent = `${active.reduce((sum, request) => sum + request.quantity, 0)} units · ${active.length} requests · ${active.filter(request => request.status === 'paid' || request.status === 'shipped').length} paid`;
    wrap.append(dt, dd);
    return wrap;
  }));

  const list = visible();
  rows.replaceChildren(...list.map(request => {
    const tr = document.createElement('tr');
    if (request.status === 'cancelled') tr.className = 'is-cancelled';
    const email = document.createElement('td');
    const link = document.createElement('a');
    link.href = `mailto:${request.email}?subject=${encodeURIComponent(`your ${itemName(request.item_id)} request`)}`;
    link.textContent = request.email;
    email.append(link);
    const status = document.createElement('td');
    const select = document.createElement('select');
    select.setAttribute('aria-label', `status for ${request.name}`);
    select.append(...data.statuses.map(value => new Option(value, value)));
    select.value = request.status;
    select.addEventListener('change', async () => {
      select.disabled = true;
      try { await api(`/api/admin/requests/${request.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: select.value }) }); request.status = select.value; render(); }
      catch (error) { if (error.message !== 'unauthorized') { alert(error.message); select.value = request.status; select.disabled = false; } }
    });
    status.append(select);
    tr.append(
      cell(when.format(new Date(request.created_at))),
      cell(request.option ? `${itemName(request.item_id)} — ${request.option}` : itemName(request.item_id)),
      cell(String(request.quantity)),
      cell(request.name, 'admin-keep-case'),
      email,
      contactCell(request),
      cell(request.region),
      cell(request.note, 'admin-keep-case admin-note'),
      status,
    );
    return tr;
  }));
  count.textContent = `${list.length} request${list.length === 1 ? '' : 's'}`;
}

async function load() {
  try {
    data = await api('/api/admin/requests');
    login.hidden = true;
    panel.hidden = false;
    render();
  } catch (error) {
    if (error.message !== 'unauthorized') loginMessage.textContent = error.message;
  }
}

function signOut(reason = '') {
  setToken(null);
  data = null;
  panel.hidden = true;
  login.hidden = false;
  login.reset();
  loginMessage.textContent = reason;
}

const csvField = value => {
  const text = String(value ?? '');
  // Prefix formula-looking values so spreadsheets don't evaluate them.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

document.querySelector('#admin-export').addEventListener('click', () => {
  const header = ['id', 'created_at', 'item', 'option', 'quantity', 'name', 'email', 'contact_method', 'contact_handle', 'region', 'note', 'status'];
  const lines = visible().map(request => [request.id, request.created_at, itemName(request.item_id), request.option, request.quantity, request.name, request.email, request.contact_method, request.contact_handle, request.region, request.note, request.status].map(csvField).join(','));
  const url = URL.createObjectURL(new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `store-requests-${new Date().toISOString().slice(0, 10)}.csv` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

login.addEventListener('submit', event => {
  event.preventDefault();
  loginMessage.textContent = '';
  setToken(login.token.value.trim());
  load();
});
document.querySelector('#admin-signout').addEventListener('click', () => signOut());
if (getToken()) load();
