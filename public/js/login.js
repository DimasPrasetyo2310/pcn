const CFG = window.APP_CONFIG || {};
const SUPABASE_URL = CFG.SUPABASE_URL;
const SUPABASE_KEY = CFG.SUPABASE_PUBLISHABLE_KEY;
const NEXT_ALLOWED = ['dashboard.html', 'monitoring.html', 'followup.html'];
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
const targetFor = (email) => (email || '').toLowerCase().endsWith(SALES_DOMAIN) ? 'followup.html' : DASHBOARD_URL;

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
let pwEmail = '', pwTarget = DASHBOARD_URL;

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
function showPwForm(email, target) {
  pwEmail = email || ''; pwTarget = target || DASHBOARD_URL;
  document.getElementById('pw-who').textContent = pwEmail;
  form.hidden = true; pwForm.hidden = false;
  const bl = document.getElementById('back-link'); if (bl) bl.hidden = true;
  document.querySelector('h1').textContent = 'Ganti Password';
  document.querySelector('.sub').hidden = true;
  pwPaint(); pwNew.focus();
}
const pwInput = () => { pwError.hidden = true; pwPaint(); };
pwNew.addEventListener('input', pwInput); pwNew2.addEventListener('input', pwInput);
document.getElementById('pw-logout').addEventListener('click', async (e) => {
  e.preventDefault(); try { await sb.auth.signOut(); } catch (err) {} window.location.replace('login.html');
});
pwForm.addEventListener('submit', async (e) => {
  e.preventDefault(); pwError.hidden = true;
  if (!pwPaint()) { pwError.textContent = 'Password baru belum memenuhi semua syarat di atas.'; pwError.hidden = false; return; }
  pwSubmit.disabled = true; pwSubmit.textContent = 'Menyimpan…';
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

// ---- Lupa password (akun tim): permintaan reset, disetujui admin ----
const fgForm = document.getElementById('fg-form');
document.getElementById('forgot-link').addEventListener('click', (e) => {
  e.preventDefault(); form.hidden = true; fgForm.hidden = false; document.getElementById('fg-msg').hidden = true;
  const em = emailInput.value.trim(); if (em.indexOf('@') > 0) document.getElementById('fg-email').value = em;
  document.getElementById('fg-email').focus();
});
document.getElementById('fg-back').addEventListener('click', (e) => { e.preventDefault(); fgForm.hidden = true; form.hidden = false; });
fgForm.addEventListener('submit', async (e) => {
  e.preventDefault(); if (!sb) return;
  const em = document.getElementById('fg-email').value.trim(), msg = document.getElementById('fg-msg'), btn = document.getElementById('fg-submit');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { msg.style.background = '#fdeae8'; msg.style.color = '#b4271c'; msg.textContent = 'Isi email akun dashboard Anda.'; msg.hidden = false; return; }
  btn.disabled = true;
  try {
    const { error } = await sb.rpc('pw_reset_request', { p_email: em });
    if (error) throw error;
    msg.style.background = ''; msg.style.color = '';
    msg.textContent = 'Permintaan tercatat. Kirim pesan ke admin lewat tombol WhatsApp di bawah supaya cepat diproses. Admin akan memberikan password sementara kepada Anda.';
    if (CFG.ADMIN_WA) {
      const t = new Date().toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      const text = 'Permintaan reset password dashboard\nEmail: ' + em + '\nWaktu: ' + t + '\n\nSetujui di dashboard: ' + (CFG.DASHBOARD_URL || '') + '#reset-akun';
      const a = document.createElement('a'); a.className = 'wa-btn'; a.target = '_blank'; a.rel = 'noopener';
      a.href = 'https://wa.me/' + CFG.ADMIN_WA + '?text=' + encodeURIComponent(text); a.textContent = '💬 Kirim ke admin via WhatsApp';
      msg.appendChild(a);
    }
  } catch (err) { msg.style.background = '#fdeae8'; msg.style.color = '#b4271c'; msg.textContent = friendlyError(err); }
  msg.hidden = false; btn.disabled = false;
});

// Jika sudah login: wajib ganti password dulu bila masih default, lalu ke dashboard.
if (sb) {
  sb.auth.getSession().then(async ({ data }) => {
    if (!(data && data.session)) return;
    const em = data.session.user.email, tg = targetFor(em);
    if (await mustChange()) { showPwForm(em, tg); return; }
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
