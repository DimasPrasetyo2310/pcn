const CFG = window.APP_CONFIG || {};
const SUPABASE_URL = CFG.SUPABASE_URL;
const SUPABASE_KEY = CFG.SUPABASE_PUBLISHABLE_KEY;
const NEXT_ALLOWED = CFG.NEXT_ALLOWED || ['dashboard.html', 'monitoring.html', 'ytd.html'];
let nextParam = new URLSearchParams(window.location.search).get('next');
try { if (!nextParam) nextParam = sessionStorage.getItem('mitra10_next'); } catch (e) {}
const DASHBOARD_URL = NEXT_ALLOWED.indexOf(nextParam) >= 0 ? nextParam : 'dashboard.html';
const SALES_DOMAIN = '@sales.mitra10pcn.id';
// ID Salesperson -> email akun: "699", "0000000699", atau "S10005-0000000699"
function toLoginEmail(v) {
  v = (v || '').trim();
  if (!v || v.indexOf('@') >= 0) return v;
  let m = v.toUpperCase().replace(/\s+/g, '');
  if (/^\d{1,10}$/.test(m)) m = 'S10005-' + m.padStart(10, '0');
  else if (/^S\d+-?\d+$/.test(m) && m.indexOf('-') < 0) m = m.slice(0, 6) + '-' + m.slice(6);
  return m.toLowerCase() + SALES_DOMAIN;
}
const targetFor = () => DASHBOARD_URL;

const form = document.getElementById('login-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const emailError = document.getElementById('email-error');
const passwordError = document.getElementById('password-error');
const formError = document.getElementById('form-error');
const submitBtn = document.getElementById('submit');

const sb = window.supabase && SUPABASE_URL && SUPABASE_KEY && !/YOUR-/.test(SUPABASE_URL) ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

function showFormError(message) {
  formError.textContent = message;
  formError.hidden = !message;
}

function setFieldError(input, errorEl, message) {
  errorEl.textContent = message;
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function validate(email, password) {
  let ok = true;
  if (!email) {
    setFieldError(emailInput, emailError, 'Email atau ID Salesperson wajib diisi.');
    ok = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toLoginEmail(email))) {
    setFieldError(emailInput, emailError, 'Format email tidak valid.');
    ok = false;
  } else {
    setFieldError(emailInput, emailError, '');
  }

  if (!password) {
    setFieldError(passwordInput, passwordError, 'Password / PIN wajib diisi.');
    ok = false;
  } else if (password.length < 6) {
    setFieldError(passwordInput, passwordError, 'Password / PIN minimal 6 karakter.');
    ok = false;
  } else {
    setFieldError(passwordInput, passwordError, '');
  }
  return ok;
}

function friendlyError(error) {
  const msg = (error && error.message) || '';
  if (/invalid login credentials/i.test(msg)) return 'Email/ID atau password/PIN salah.';
  if (/banned/i.test(msg)) return 'Akun ini sudah dinonaktifkan. Hubungi admin jika ini keliru.';
  if (/email not confirmed/i.test(msg)) return 'Email belum dikonfirmasi. Cek kotak masuk Anda.';
  if (/failed to fetch|network/i.test(msg)) return 'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.';
  return msg || 'Login gagal. Coba lagi.';
}

// ---- Wajib ganti password (akun yang masih memakai password default) ----
const pwForm = document.getElementById('pw-form');
const pwNew = document.getElementById('pw-new');
const pwNew2 = document.getElementById('pw-new2');
const pwError = document.getElementById('pw-error');
const pwSubmit = document.getElementById('pw-submit');
let pwEmail = '', pwTarget = DASHBOARD_URL, pwMode = 'change';
// Permintaan lupa password yang tersimpan di perangkat ini: {email, token}
const RKEY = CFG.RESET_KEY || 'mitra10_pwreset';
const rsGet = () => { try { return JSON.parse(localStorage.getItem(RKEY) || 'null'); } catch (e) { return null; } };
const rsSet = (v) => { try { if (v) localStorage.setItem(RKEY, JSON.stringify(v)); else localStorage.removeItem(RKEY); } catch (e) {} };

async function mustChange() {
  try { const { data, error } = await sb.rpc('pw_must_change'); return !error && data === true; }
  catch (e) { return false; }
}
function pwChecks() {
  const a = pwNew.value, b = pwNew2.value, local = (pwEmail.split('@')[0] || '').toLowerCase();
  const parts = local.split(/[._-]+/).filter(x => x.length >= 3);
  return {
    len: a.length >= 8,
    mix: /[a-z]/i.test(a) && /\d/.test(a),
    def: !!a && !/mitra10/i.test(a) && !parts.some(x => a.toLowerCase().includes(x)),
    same: !!a && a === b
  };
}
function pwPaint() {
  const c = pwChecks();
  document.querySelectorAll('#pw-rules li').forEach(li => li.classList.toggle('ok', !!c[li.dataset.r]));
  return c.len && c.mix && c.def && c.same;
}
function showPwForm(email, target, mode) {
  pwEmail = email || ''; pwTarget = target || DASHBOARD_URL; pwMode = mode || 'change';
  document.getElementById('pw-who').textContent = pwEmail;
  const note = pwForm.querySelector('.pw-note');
  if (pwMode === 'reset') note.innerHTML = '<b>Buat password baru</b>Permintaan reset untuk <span id="pw-who"></span> sudah <b>disetujui admin</b>. Buat password baru Anda sekarang (berlaku 24 jam sejak disetujui).';
  if (pwMode === 'reset') document.getElementById('pw-who').textContent = pwEmail;
  const lo = document.getElementById('pw-logout'); if (lo) lo.textContent = pwMode === 'change' ? 'Keluar' : 'Batal';
  form.hidden = true; fgForm.hidden = true; pwForm.hidden = false;
  const bl = document.getElementById('back-link'); if (bl) bl.hidden = true;
  document.querySelector('h1').textContent = 'Ganti Password';
  document.querySelector('.sub').hidden = true;
  pwPaint(); pwNew.focus();
}
const pwInput = () => { pwError.hidden = true; pwPaint(); };
pwNew.addEventListener('input', pwInput); pwNew2.addEventListener('input', pwInput);
document.getElementById('pw-logout').addEventListener('click', async (e) => {
  e.preventDefault(); if (pwMode === 'reset') { window.location.replace('login.html'); return; } if (pwMode === 'ganti') { window.location.replace(pwTarget); return; } try { await sb.auth.signOut(); } catch (err) {} window.location.replace('login.html');
});
pwForm.addEventListener('submit', async (e) => {
  e.preventDefault(); pwError.hidden = true;
  if (!pwPaint()) { pwError.textContent = 'Password baru belum memenuhi semua syarat di atas.'; pwError.hidden = false; return; }
  pwSubmit.disabled = true; pwSubmit.textContent = 'Menyimpan…';
  if (pwMode === 'reset') {
    const rs = rsGet(); let d = null;
    try { d = (await sb.rpc('pw_reset_complete', { p_email: pwEmail, p_token: rs && rs.token, p_new: pwNew.value })).data; } catch (err) {}
    if (d && d.ok) {
      rsSet(null); pwForm.hidden = true; form.hidden = false; emailInput.value = pwEmail; passwordInput.value = '';
      document.querySelector('h1').textContent = 'Masuk Dashboard';
      showFormError(''); formError.hidden = false; formError.style.background = '#e7f6ee'; formError.style.color = '#0b6b3f';
      formError.textContent = 'Password baru tersimpan. Silakan masuk dengan password baru Anda.'; passwordInput.focus();
    } else {
      const m = { weak: 'Password belum memenuhi syarat.', expired: 'Persetujuan sudah lewat 24 jam. Kirim permintaan baru.', done: 'Permintaan ini sudah dipakai.', rejected: 'Permintaan ditolak admin.', pending: 'Permintaan belum disetujui admin.' };
      pwError.textContent = (d && m[d.err]) || 'Gagal menyimpan, coba lagi.'; pwError.hidden = false;
      if (d && /expired|done|rejected|none/.test(d.err || '')) rsSet(null);
    }
    pwSubmit.disabled = false; pwSubmit.textContent = 'Simpan password baru'; return;
  }
  try {
    const { error } = await sb.auth.updateUser({ password: pwNew.value });
    if (error) throw error;
    const { data, error: e2 } = await sb.rpc('pw_changed');
    if (e2) throw e2;
    if (!data || !data.ok) throw new Error(data && data.err === 'default' ? 'Password baru tidak boleh sama dengan password default.' : 'Password belum tersimpan, coba lagi.');
    window.location.replace(pwTarget); return;
  } catch (err) {
    const m = (err && err.message) || '';
    pwError.textContent = /different from the old|same.*password/i.test(m) ? 'Password baru harus berbeda dari password lama.'
      : /weak|short|least/i.test(m) ? 'Password terlalu lemah. Gunakan minimal 8 karakter berisi huruf dan angka.'
      : friendlyError(err);
    pwError.hidden = false;
  }
  pwSubmit.disabled = false; pwSubmit.textContent = 'Simpan password baru';
});

// ---- Lupa password (akun tim): permintaan reset -> disetujui admin -> user membuat password baru sendiri ----
const fgForm = document.getElementById('fg-form');
const fgMsg = document.getElementById('fg-msg');
function waLink(em) {
  if (!CFG.ADMIN_WA) return null;
  const t = new Date().toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const text = 'Permintaan reset password dashboard\nEmail: ' + em + '\nWaktu: ' + t + '\n\nSetujui di dashboard: ' + (CFG.DASHBOARD_URL || '') + '#reset-akun';
  const a = document.createElement('a'); a.className = 'wa-btn'; a.target = '_blank'; a.rel = 'noopener';
  a.href = 'https://wa.me/' + CFG.ADMIN_WA + '?text=' + encodeURIComponent(text); a.textContent = '💬 Kirim ke admin via WhatsApp';
  return a;
}
function fgShow(text, tone, extra) {
  fgMsg.style.background = tone === 'err' ? '#fdeae8' : tone === 'wait' ? '#fff7e0' : ''; fgMsg.style.color = tone === 'err' ? '#b4271c' : tone === 'wait' ? '#6b4a00' : '';
  fgMsg.textContent = text; (extra || []).forEach(x => x && fgMsg.appendChild(x)); fgMsg.hidden = false;
}
// Selama layar menunggu terbuka, cek status tiap 5 detik; begitu disetujui, form password baru langsung muncul
let fgPoll = null;
function fgWatch() {
  clearInterval(fgPoll);
  fgPoll = setInterval(async () => {
    if (document.hidden || fgForm.hidden) return;
    const rs = rsGet(); if (!rs) { clearInterval(fgPoll); return; }
    let d = null; try { d = (await sb.rpc('pw_reset_status', { p_email: rs.email, p_token: rs.token })).data; } catch (e) { return; }
    if (d && d.status !== 'pending') { clearInterval(fgPoll); fgCheck(); }
  }, 5000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && rsGet() && !fgForm.hidden) fgCheck(); });
// Cek permintaan yang tersimpan di perangkat ini; true bila menampilkan sesuatu
async function fgCheck() {
  const rs = rsGet(); if (!rs || !rs.email || !sb) return false;
  let d = null; try { d = (await sb.rpc('pw_reset_status', { p_email: rs.email, p_token: rs.token })).data; } catch (e) {}
  const st = d && d.status;
  if (st === 'approved') { clearInterval(fgPoll); showPwForm(rs.email, DASHBOARD_URL, 'reset'); return true; }
  if (st === 'pending') {
    form.hidden = true; pwForm.hidden = true; fgForm.hidden = false; document.getElementById('fg-email').value = rs.email;
    const chk = document.createElement('button'); chk.type = 'button'; chk.textContent = 'Cek status persetujuan'; chk.style.marginTop = '10px';
    chk.addEventListener('click', async () => { chk.disabled = true; if (!(await fgCheck())) chk.disabled = false; });
    const cancel = document.createElement('a'); cancel.href = '#'; cancel.textContent = 'Batalkan permintaan di perangkat ini'; cancel.style.cssText = 'display:block;margin-top:10px;font-size:12.5px;color:#2563c9;text-align:center';
    cancel.addEventListener('click', (e) => { e.preventDefault(); rsSet(null); fgMsg.hidden = true; });
    fgShow('⏳ Menunggu persetujuan admin untuk ' + rs.email + '. Biarkan halaman ini terbuka: begitu admin menyetujui, form password baru muncul otomatis. Jika halaman tertutup, buka lagi halaman login di perangkat ini.', 'wait', [waLink(rs.email), chk, cancel]);
    fgWatch(); return true;
  }
  if (st === 'rejected') { rsSet(null); fgShow('Permintaan reset password ditolak admin. Hubungi admin bila perlu.', 'err'); return false; }
  if (st === 'expired') { rsSet(null); fgShow('Persetujuan sudah lewat 24 jam. Silakan kirim permintaan baru.', 'err'); return false; }
  if (st === 'done' || st === 'none') rsSet(null);
  return false;
}
document.getElementById('forgot-link').addEventListener('click', async (e) => {
  e.preventDefault(); form.hidden = true; fgForm.hidden = false; fgMsg.hidden = true;
  const em = emailInput.value.trim(); if (em.indexOf('@') > 0) document.getElementById('fg-email').value = em;
  if (!(await fgCheck())) document.getElementById('fg-email').focus();
});
document.getElementById('fg-back').addEventListener('click', (e) => { e.preventDefault(); fgForm.hidden = true; form.hidden = false; });
fgForm.addEventListener('submit', async (e) => {
  e.preventDefault(); if (!sb) return;
  const em = document.getElementById('fg-email').value.trim(), btn = document.getElementById('fg-submit');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { fgShow('Isi email akun dashboard Anda.', 'err'); return; }
  btn.disabled = true;
  try {
    const { data, error } = await sb.rpc('pw_reset_request', { p_email: em });
    if (error) throw error;
    rsSet({ email: em, token: data && data.token, at: Date.now() });
    if (!(await fgCheck())) fgShow('Jika email ini terdaftar sebagai akun tim, permintaan sudah diteruskan ke admin.', '', [waLink(em)]);
  } catch (err) { fgShow(friendlyError(err), 'err'); }
  btn.disabled = false;
});

// Jika sudah login: wajib ganti password dulu bila masih default, lalu ke dashboard.
if (sb) {
  sb.auth.getSession().then(async ({ data }) => {
    if (!(data && data.session)) { if (rsGet()) fgCheck(); return; }
    const em = data.session.user.email, tg = targetFor(em);
    if (await mustChange()) { showPwForm(em, tg); return; }
    // Tombol "Ganti password" di dashboard: login.html?ganti=<halaman asal>
    const back = new URLSearchParams(location.search).get('ganti');
    if (back !== null) { showPwForm(em, /^(monitoring|dashboard|ytd)\.html$/.test(back) ? back : tg, 'ganti'); return; }
    window.location.replace(tg);
  });
} else {
  showFormError('Konfigurasi belum lengkap: isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di public/config.js.');
  submitBtn.disabled = true;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  showFormError('');
  if (!sb) return;

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!validate(email, password)) return;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Memproses…';
  try {
    const loginEmail = toLoginEmail(email);
    const { error } = await sb.auth.signInWithPassword({ email: loginEmail, password });
    if (error) {
      showFormError(friendlyError(error));
    } else if (await mustChange()) {
      showPwForm(loginEmail, targetFor(loginEmail));
      submitBtn.disabled = false; submitBtn.textContent = 'Masuk';
      return;
    } else {
      window.location.href = targetFor(loginEmail);
      return;
    }
  } catch (err) {
    showFormError(friendlyError(err));
  }
  submitBtn.disabled = false;
  submitBtn.textContent = 'Masuk';
});
