const fs = require('fs');
const path = require('path');
const file = path.resolve(__dirname, '../handover/site/main.js');
let s = fs.readFileSync(file, 'utf8');
const before = s.length;

/* ---------- 1) 新增 DOM 引用 ---------- */
const anchor1 = `  const authArea = $('#authArea');`;
const refs = `${anchor1}

  const pwdForm = $('#pwdForm');
  const pwdEmail = $('#pwdEmail');
  const pwdPassword = $('#pwdPassword');
  const pwdCode = $('#pwdCode');
  const pwdSendBtn = $('#pwdSendBtn');
  const pwdSubmit = $('#pwdSubmit');
  const pwdStatusEl = $('#pwdStatus');
  const pwdCodeField = $('#pwdCodeField');
  const pwdModeBtn = $('#pwdModeBtn');
  const pwdEmailError = $('#pwdEmailError');
  const loginSub = $('#loginSub');

  let pwdMode = 'login';
  let pendingEmailOtp = null;
  let pwdTimer = null;`;

if (!s.includes(anchor1)) { console.log('✗ 找不到 authArea'); process.exit(1); }
s = s.replace(anchor1, refs);

/* ---------- 2) 密码登录相关函数 ---------- */
const anchor2 = `  async function wechatLogin() {`;
const funcs = `  /* ===== 账号 / 密码 ===== */

  function setPwdStatus(text, type) {
    if (!pwdStatusEl) return;
    pwdStatusEl.textContent = text || '';
    pwdStatusEl.className = 'modal-status' + (type ? \` is-\${type}\` : '');
  }

  function setPwdEmailError(text) {
    if (!pwdEmailError) return;
    pwdEmailError.textContent = text || '';
    if (pwdEmail) pwdEmail.closest('.field').classList.toggle('has-error', Boolean(text));
  }

  function switchAuthTab(tab) {
    $$('.auth-tab').forEach((btn) => {
      const on = btn.dataset.authTab === tab;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.auth-pane').forEach((pane) => {
      pane.classList.toggle('is-hidden', pane.dataset.pane !== tab);
    });
    if (loginSub) {
      loginSub.textContent = tab === 'pwd'
        ? '用邮箱和密码登录；第一次来，先用邮箱收个验证码注册。'
        : '手机号收一条验证码就行，没账号会自动注册。';
    }
    if (tab === 'pwd') setTimeout(() => pwdEmail && pwdEmail.focus(), 120);
  }

  function setPwdMode(mode) {
    pwdMode = mode;
    const isSignup = mode === 'signup';
    if (pwdCodeField) pwdCodeField.classList.toggle('is-hidden', !isSignup);
    if (pwdModeBtn) pwdModeBtn.textContent = isSignup ? '已有账号？直接登录' : '还没有账号？用邮箱注册';
    if (pwdSubmit) {
      const t = pwdSubmit.querySelector('.btn-text');
      if (t) t.textContent = isSignup ? '注册' : '登录';
    }
    if (pwdPassword) pwdPassword.setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
    setPwdStatus('');
  }

  function startPwdCountdown(seconds) {
    if (!pwdSendBtn) return;
    let left = seconds;
    pwdSendBtn.disabled = true;
    pwdSendBtn.textContent = \`\${left}s 后重发\`;
    clearInterval(pwdTimer);
    pwdTimer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(pwdTimer);
        pwdSendBtn.disabled = false;
        pwdSendBtn.textContent = '重新获取';
        return;
      }
      pwdSendBtn.textContent = \`\${left}s 后重发\`;
    }, 1000);
  }

  const EMAIL_RE = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;

  async function sendPwdCode() {
    const email = (pwdEmail && pwdEmail.value || '').trim();
    if (!EMAIL_RE.test(email)) { setPwdEmailError('请输入正确的邮箱'); return; }
    setPwdEmailError('');
    if (!cloud) { setPwdStatus('云服务没有加载成功，请检查网络后刷新页面。'); return; }
    if (typeof cloud.auth.sendOtp !== 'function') { setPwdStatus('当前 SDK 不支持邮箱验证码。'); return; }

    pwdSendBtn.disabled = true;
    setPwdStatus('');
    const sent = await cloud.auth.sendOtp({ email });
    if (sent.error) {
      pwdSendBtn.disabled = false;
      setPwdStatus(sent.error.message || '验证码发送失败，请稍后再试。');
      return;
    }
    pendingEmailOtp = {
      email,
      verificationId: sent.data && sent.data.verificationId,
      isExistingUser: Boolean(sent.data && sent.data.isExistingUser)
    };
    setPwdStatus('验证码已发到邮箱。', 'ok');
    startPwdCountdown(60);
    if (pwdCode) pwdCode.focus();
  }

  function finishPwdAuth(result, fallback) {
    if (pwdSubmit) {
      pwdSubmit.disabled = false;
      pwdSubmit.classList.remove('is-loading');
    }
    if (result && result.error) {
      setPwdStatus(result.error.message || fallback || '操作失败，请稍后再试。');
      return;
    }
    const data = (result && result.data) || {};
    const user = data.user || (data.session && data.session.user) || null;
    pendingEmailOtp = null;
    setPwdStatus('好了。', 'ok');
    applySession(user);
    close();
    if (afterLogin) { const fn = afterLogin; afterLogin = null; fn(); }
  }

  async function submitPwd(event) {
    event.preventDefault();

    const email = (pwdEmail && pwdEmail.value || '').trim();
    const password = (pwdPassword && pwdPassword.value) || '';

    if (!EMAIL_RE.test(email)) { setPwdEmailError('请输入正确的邮箱'); return; }
    if (password.length < 8) { setPwdStatus('密码至少 8 位。'); return; }
    if (!cloud) { setPwdStatus('云服务没有加载成功，请刷新页面。'); return; }

    pwdSubmit.disabled = true;
    pwdSubmit.classList.add('is-loading');
    setPwdStatus('');

    if (pwdMode === 'login') {
      if (typeof cloud.auth.signInWithPassword !== 'function') {
        finishPwdAuth({ error: { message: '当前 SDK 版本不支持密码登录，请改用手机验证码。' } });
        return;
      }
      const res = await cloud.auth.signInWithPassword({ email, password });
      finishPwdAuth(res, '邮箱或密码不对。');
      return;
    }

    /* 注册：邮箱验证码 + 密码 */
    const code = (pwdCode && pwdCode.value || '').trim();
    if (!pendingEmailOtp || pendingEmailOtp.email !== email) {
      finishPwdAuth({ error: { message: '请先给这个邮箱获取验证码。' } });
      return;
    }
    if (!code) {
      finishPwdAuth({ error: { message: '请输入邮箱收到的验证码。' } });
      return;
    }
    if (pendingEmailOtp.isExistingUser) {
      setPwdMode('login');
      finishPwdAuth({ error: { message: '这个邮箱已经有账号了，切到登录再试一次。' } });
      return;
    }

    const res = await cloud.auth.verifyOtp({
      email,
      verificationId: pendingEmailOtp.verificationId,
      isExistingUser: pendingEmailOtp.isExistingUser,
      token: code,
      password
    });
    finishPwdAuth(res, '注册失败，请稍后再试。');
  }

  async function wechatLogin() {`;

if (!s.includes(anchor2)) { console.log('✗ 找不到 wechatLogin'); process.exit(1); }
s = s.replace(anchor2, funcs);

/* ---------- 3) init 里挂事件 ---------- */
const anchor3 = `    wechatBtn.addEventListener('click', wechatLogin);`;
const bind = `${anchor3}

    $$('.auth-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab));
    });
    if (pwdSendBtn) pwdSendBtn.addEventListener('click', sendPwdCode);
    if (pwdForm) pwdForm.addEventListener('submit', submitPwd);
    if (pwdModeBtn) pwdModeBtn.addEventListener('click', () => setPwdMode(pwdMode === 'login' ? 'signup' : 'login'));
    if (pwdEmail) pwdEmail.addEventListener('input', () => setPwdEmailError(''));`;

if (!s.includes(anchor3)) { console.log('✗ 找不到 wechatBtn 绑定'); process.exit(1); }
s = s.replace(anchor3, bind);

fs.writeFileSync(file, s, 'utf8');
console.log(`✓ main.js ${before} → ${s.length}`);
