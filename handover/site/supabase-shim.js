/* =========================================================
   supabase-shim.js —— 把 Supabase 包装成主站原来的 cloud 接口
   ---------------------------------------------------------
   主站 main.js / member.js 原本面向 WorkBuddy 云服务 SDK，
   这里用 Supabase 提供同样形状的 cloud 对象，接口尽量不变。
   ========================================================= */

(function () {
  'use strict';

  /* 国内直连 *.supabase.co 会被断，统一走本站反代（nginx /sb/ → supabase） */
  const URL = 'https://tinayi.com/sb';
  const ANON = 'sb_publishable_gKtwk_GgLG5P8sZ5FaxO_g_7tdMFJha';
  const BUCKET = 'avatars';
  const UPLOAD_API = '/api/upload';

  function buildCloud() {
    if (!window.supabase || typeof window.supabase.createClient !== 'function') return null;
    const sb = window.supabase.createClient(URL, ANON, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });

    const auth = {
      /* 邮箱验证码 / 手机验证码在新后端不再走验证码，返回友好提示 */
      sendOtp: async function (opts) {
        if (opts && opts.phone) {
          return { error: { message: '手机验证码暂未开通，请改用邮箱登录。' } };
        }
        return { error: { message: '请直接用「注册」按钮，无需验证码。' } };
      },
      verifyOtp: async function () {
        return { error: { message: '请改用邮箱注册。' } };
      },

      signUp: async function (opts) {
        const { data, error } = await sb.auth.signUp({
          email: opts.email,
          password: opts.password,
          options: { emailRedirectTo: location.origin + '/' }
        });
        if (error) return { error };
        const user = data && data.user;
        if (!user) return { error: { message: '注册失败，请稍后再试。' } };
        if (data.session) {
          return { data: { user, session: data.session } };
        }
        return { data: { user, needsConfirmation: true } };
      },

      signInWithPassword: async function (opts) {
        const { data, error } = await sb.auth.signInWithPassword({
          email: opts.email,
          password: opts.password
        });
        if (error) return { error };
        return { data: { user: data.user, session: data.session } };
      },

      signInWithOAuth: async function (opts) {
        const { data, error } = await sb.auth.signInWithOAuth({
          provider: opts.provider,
          options: { redirectTo: opts.redirectTo || (location.origin + '/') }
        });
        if (error) return { error };
        return { data: { url: data.url } };
      },

      signOut: async function () {
        const { error } = await sb.auth.signOut();
        return { error };
      },

      getSession: async function () {
        const { data, error } = await sb.auth.getSession();
        return { data: (data && data.session) || null, error };
      },

      onAuthStateChange: function (cb) {
        const r = sb.auth.onAuthStateChange(function (event) {
          if (typeof cb === 'function') cb(event);
        });
        return r.data;
      }
    };

    const storage = {
      sharedPath: function (uid, path) { return `${uid}/${path}`; },
      publicUrl: function (path) {
        if (!path) return '';
        const p = String(path).replace(/^\/+/, '');
        if (/^https?:/i.test(p)) return p;
        /* 传到本站磁盘的图，直接用同源路径 */
        if (/^uploads\//.test(p)) return '/' + p;
        return `${URL}/storage/v1/object/public/${BUCKET}/${p}`;
      },
      /* 先试本站磁盘（不占 Supabase 额度），失败再退回 Supabase Storage */
      upload: async function (path, blob, opts) {
        try {
          const sess = await sb.auth.getSession();
          const tk = sess && sess.data && sess.data.session && sess.data.session.access_token;
          if (tk) {
            const fd = new FormData();
            fd.append('file', blob, 'image.jpg');
            const res = await fetch(UPLOAD_API, {
              method: 'POST',
              headers: { Authorization: 'Bearer ' + tk },
              body: fd
            });
            if (res.ok) {
              const j = await res.json();
              return { data: { path: j.path, url: j.url }, error: null };
            }
            const txt = await res.text();
            console.warn('本站上传失败，改走云存储', res.status, (txt || '').slice(0, 120));
          }
        } catch (e) {
          console.warn('本站上传异常，改走云存储', e && e.message);
        }
        const { data, error } = await sb.storage.from(BUCKET).upload(path, blob, {
          contentType: (opts && opts.contentType) || 'image/jpeg',
          upsert: Boolean(opts && opts.upsert)
        });
        return { data, error };
      },
      createSignedUrl: async function (path, ttl) {
        /* 走 publicUrl 统一判断：本站磁盘的图返回 /uploads/…，
           云存储的图返回 Supabase 地址。不要直接调 getPublicUrl，
           否则 uploads/ 开头的路径会被拼成 Supabase 地址而 404。 */
        const u = storage.publicUrl(path);
        return { data: u || null, error: null };
      }
    };

    const cloud = {
      database: {
        from: function (table) { return sb.from(table); },
        rpc: function (fn, args) { return sb.rpc(fn, args || {}); }
      },
      storage: storage,
      auth: auth
    };
    return cloud;
  }

  /* 主站 main.js 用 window.WorkBuddyCloud.createWorkBuddyCloud(...) 初始化 cloud */
  window.WorkBuddyCloud = {
    createWorkBuddyCloud: function () { return buildCloud(); }
  };
})();
