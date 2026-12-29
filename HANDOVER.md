# 天翼站（部活の記憶 / tinayi.com）交接文档

> 整理时间：2026-12-29
> 用途：项目关停打包，供在另一台 WorkBuddy / 新服务器（上海）上继续修改与重新部署。
> **本文档不写任何明文密码与密钥**，凭据清单见第 9 节。

---

## 1. 一句话概况

纯静态前端站点（HTML/CSS/JS，无构建步骤）+ Supabase 后端（账号、数据库、权限、头像存储）+ 一台阿里云香港轻量服务器（nginx 提供静态文件、`/sb/` 反代 Supabase、`/api/upload` 转发给本机 Python 上传服务）。域名 `tinayi.com`，页面 14 个，素材约 690 MB。

线上地址：`https://tinayi.com`
GitHub 仓库：`git@github.com:relifezc/tinayi-site.git`（分支 `main` 为代码，`backup` 为每周数据库快照）

## 2. 到期时间与关停排期

| 项目 | 到期时间 | 说明 |
|---|---|---|
| 域名 `tinayi.com` | **2027-10-30** | 阿里云万网，2026-10-30 注册；RDAP 实查确认 |
| HTTPS 证书（Let's Encrypt） | **2027-01-28** | certbot 剩余 30 天自动续期，`certbot.timer` 每天运行 |
| 香港轻量服务器 `43.103.55.5` | **登记值 2027-01-30**（用户口径为 2027 年 3 月） | 按 2026-10-30 起 3 个月推算；阿里云无公开 API，准确日期以控制台「轻量应用服务器 → 实例详情 → 到期时间」为准 |
| 站点关闭计划 | **2027 春节前** | 2027 年春节为 2 月 6 日，建议 2027-01-25 前完成通知与停服 |

`tools/expiry.json` 是到期登记表，`tools/expiry.py` 每天巡检（域名 RDAP、证书直连、服务器读登记值，≤15 天告警到 `1365047758@qq.com`）。

## 3. 目录结构

```
.
├── handover/site/              # 站点根（直接 rsync/nginx root 指向这里）
│   ├── *.html, *.js, *.css     # 14 个页面 + 前端逻辑（版本号查询串 ?v=N）
│   ├── travel-bodies/          # 游记长文数据（JS 模块）
│   ├── assets/                 # 约 690MB：photos 255M / bgm 228M / docs 50M / docs21 45M / travel 59M / media 22M / bili 16M / random 9.3M / bg 2.3M / companion 1M ...
│   ├── favicon.svg / favicon.ico / apple-touch-icon.png
│   └── uploads/                # 用户上传图片（仅服务器上有，不进 git）
├── sql/                        # 全部 Supabase 迁移脚本（按时间命名，v3 / v3a…v3p 为最新体系）
├── server/club-upload-app.py   # /api/upload 图片上传服务源码（线上 /opt/club-upload/app.py）
├── deploy/
│   ├── nginx-tinayi.conf       # 线上 nginx 站点配置的完整副本
│   ├── club-upload.service     # 上传服务 systemd 单元
│   ├── nginx-restart.conf      # nginx 失败自动重启 drop-in
│   ├── nginx-watch.cron        # 每 5 分钟巡检 nginx
│   └── site.tar.gz             # 历史整站快照
├── tools/                      # 部署、迁移、备份、Playwright 验证脚本（约 100 个）
├── backups/YYYY-MM-DD/         # 每周备份：db.json + site-code.tar.gz + meta.json
├── .github/workflows/deploy.yml
├── .gitignore                  # 排除 420MB 图片，仅保留 assets/random/ 彩蛋图库
└── HANDOVER.md                 # 本文档
```

`.gitignore` 的原则是「只把人的劳动放进 Git，机器产出的图片留在服务器」，所以 **GitHub 主分支不含 690MB 素材**；完整站点包另见 `release` 分支 / 分卷压缩包。

## 4. 运行架构（请求怎么走）

```
浏览器
  ├─ https://tinayi.com/*            → nginx 静态文件 /var/www/tinayi
  ├─ https://tinayi.com/sb/*         → nginx 反代 https://rslmvoocyvaufddstijy.supabase.co/*
  │                                    （国内直连 supabase.co 不稳定，必须走反代）
  │                                    Supabase: Auth / PostgREST / Storage(avatars)
  └─ https://tinayi.com/api/upload   → nginx 转发 127.0.0.1:8099
                                       → club-upload.service (Python) 验证 Supabase JWT 后写本机磁盘
```

前端入口：`handover/site/supabase-shim.js` 把 Supabase 包装成旧的 `window.WorkBuddyCloud` 接口，常量 `URL = 'https://tinayi.com/sb'`、`ANON = sb_publishable_...`、`UPLOAD_API = '/api/upload'`。
**迁移到新域名/新服务器时，第一件事就是把 `URL` 改成新的 `/sb` 地址**（同源反代即可，不需要改每个业务 JS）。

### 4.1 nginx 关键配置（详见 `deploy/nginx-tinayi.conf`）

- `/assets/`：`expires 7d`，**不要加 `immutable`**（历史坑：加 immutable 后同名换图浏览器永远不回源）。
- `~* \.(html?|js|css)$`：`Cache-Control: no-cache`，每次回源确认。
- `/sb/`：使用 `resolver 223.5.5.5 119.29.29.29 ipv6=off valid=60s;` + `set $supabase_host ...` + `rewrite ^/sb/(.*)$ /$1 break;` + `proxy_pass https://$supabase_host$uri$is_args$args;`。
  **绝对不要把域名写死在 `proxy_pass`**（2026-11-05 因此启动失败、全站宕机 14 小时）。
- `/api/upload`：`client_max_body_size 13m`，转发 `127.0.0.1:8099`。

### 4.2 自愈与保活

- `systemctl is-enabled nginx` = enabled；`deploy/nginx-restart.conf` 设置 `Restart=on-failure`、`StartLimitIntervalSec=0`、`RestartSec=5s`。
- `deploy/nginx-watch.cron`：`*/5 * * * * root systemctl is-active --quiet nginx || systemctl restart nginx`。
- `club-upload.service` = enabled；`tools/keepalive.py` 定时通过 SSH 中转请求 Supabase REST 保活（防止 Supabase 免费项目休眠）。
- 服务器 30G 盘，swap 1G（`/swapfile` 已写 fstab）。

## 5. 数据与权限（Supabase）

项目 Ref：`rslmvoocyvaufddstijy`，区域托管在 supabase.co。迁移脚本在 `sql/`，按文件名时间顺序执行；`supabase-migration-v3p.sql` 是当前最新一版（软删除 + 回收站）。

主要表：
`club_years`、`club_profiles`、`club_admins`、`club_entries`、`club_posts`、`club_replies`、`club_presence`、`club_revisions`、`club_takedowns`、`club_hidden`、`club_notices`、`club_favorites`、`club_friends`、`club_settings`、`club_album_titles`、`club_views`、`contact_messages`。
另有 `auth.users` / `auth.sessions`（Supabase 自带）与 `avatars` 公开存储桶。

关键 RPC（多数为 `security definer`）：
- `club_is_admin()` / `club_is_owner()`：权限判断；owner 由 `club_admins.role='owner'` 决定。
- `admin_accounts()`：仅 owner 可调用，返回全部注册用户邮箱/手机/资料/发帖统计（**发通知邮件时用它取邮箱**）。
- `club_entry_delete()` / `club_entry_restore()`：软删除与恢复，恢复时作者本人回到 `status_before`，他人删除恢复为 `pending`。
- `club_takedowns_admin()`：站长待办数，驱动侧栏红点。
- `club_stats()`：anon 可调用，返回 `registered / members / online / posts`（查注册人数用）。
- `club_guard_register()`：`auth.users` BEFORE INSERT 触发器，限制总注册数（见 `club_settings.register_limit`）。

权限样式：所有 `club_*` 函数统一 `revoke ... from public, anon` 再按需要 `grant to authenticated`；表权限精确区分 `p_entries_upd`(admin) / `p_entries_del`(owner)。

当前注册人数：**17**（2026-12-29 由 `club_stats()` 实查）。

## 6. 部署流程（在新服务器上）

1. 装 nginx + certbot + Python 3，把 `handover/site` 拷到站点根（含 `assets/`；用户上传的 `uploads/` 从旧服务器 `/var/www/tinayi/uploads/` 一并拷走）。
2. 配 `/etc/nginx/sites-available/tinayi`：以 `deploy/nginx-tinayi.conf` 为模板，改域名、`root`、`/sb/` 目标地址；`nginx -t` 通过后 `systemctl enable --now nginx`。
3. 装上传服务：`cp server/club-upload-app.py /opt/club-upload/app.py`，`cp deploy/club-upload.service /etc/systemd/system/`，`systemctl daemon-reload && systemctl enable --now club-upload`。
4. 装自愈：`deploy/nginx-restart.conf` → `/etc/systemd/system/nginx.service.d/`；`deploy/nginx-watch.cron` → `/etc/cron.d/nginx-watch`（chmod 644）。
5. HTTPS：`certbot --nginx -d 新域名`，并确认 `certbot.timer` 启用。
6. 前端改 `supabase-shim.js` 的 `URL` 为 `https://新域名/sb`；如果是国内新服务器且 Supabase 可直接连通，也可以省掉 `/sb/` 直连 `https://<ref>.supabase.co`。
7. 同步代码：本地 `python tools/deploy.py`（paramiko，按 `CODE_EXT` 上传 html/js/css/json/svg/ico/png + `travel-bodies`，md5 增量）。**改了静态文件后全站 `?v=N` 同步 +1** 清浏览器缓存。
8. 备份：`tools/backup-all.py`（需有效 Supabase Management PAT + SSH）；PAT 失效时 `tools/backup-local-only.py` 仅导出 public 表。
9. 验证：Playwright 脚本在 `tools/` 下（`check-site.js`、`smoke-v3.js`、`verify-v3-*.js` 等）。

## 7. 已知坑与历史教训

| 日期 | 坑 | 结论 |
|---|---|---|
| 2026-10-31 | `/assets/` 加了 `immutable` + 30 天缓存 | 同名换图永远不生效；改 `expires 7d`、去掉 immutable |
| 2026-11-02 | `main.js` 保存资料漏 `owner_id` | 撞 RLS；前端补 `owner_id` + 数据库触发器兜底 |
| 2026-11-03 | 旅行页一直发白 | `random-art.js` 恢复上次壁纸时漏判 `data-sakura`，盖了 82% 白纱；`init()` 开头拦截 sakura |
| 2026-11-05 | nginx 启动失败、全站宕机 14 小时 | `/sb/` `proxy_pass` 写死域名，DNS 抽风即启动失败；改变量 + resolver + 自动重启 |
| 2026-11-09 | SSH 密码大小写错 | 正确密码见本地 `tools/keepalive.py`（**大小写敏感**） |
| 2026-11-15 | Supabase Management PAT 401 失效 | 备份降级为 anon 导出；要恢复全量备份需换新的 PAT |
| 2026-11-05 | 登录报错显示英文 `Invalid login credentials` | `main.js` 已中文化（`main.js?v=29`） |

缓存版本号现状（2026-12-29）：`shell.css?v=47`、`main.js?v=29`、`shell.js?v=32`、`random-art.js?v=9`、`bgm.js?v=13`、`companion.js?v=6`。

## 8. 迁移到上海服务器的特别提示

- **Supabase 反代**：上海服务器直连 `*.supabase.co` 通常可行，可先测试 `curl -I https://rslmvoocyvaufddstijy.supabase.co/auth/v1/health`；若不稳定，沿用 `/sb/` 反代方案。
- **国内备案**：上海服务器放 `.com` 域名需完成 ICP 备案才能用 80/443；若暂不备案，可先用 WB 分享链接或海外中转验证。
- **用户上传**：`club-upload-app.py` 把图片写本机磁盘，迁移必须一并拷 `uploads/`；如果目标环境不保证磁盘持久，改成上传 Supabase Storage 或其他对象存储。
- **数据库**：`sql/` 里的迁移是幂等增量脚本，新库需从初始 schema 开始按顺序执行；已有库只需执行未跑过的脚本。
- **素材体积**：690MB 中 `photos` 255M + `bgm` 228M，传输前可先压缩或按需裁剪；`assets/bgm/manifest.json` 列了 50 首首页随机 BGM。

## 9. 凭据清单（换机时请重新提供，不要放进 Git）

以下凭据**刻意不写在本文件里**，需要时从原机或账号后台取：

1. 服务器 SSH：host `43.103.55.5`、user `root`、密码见 `tools/keepalive.py`（注意大小写）；**新服务器请换新密码**。
2. Supabase：anon publishable key（在 `handover/site/supabase-shim.js` 中，本来就是公开的）；owner 账号 `1365047758@qq.com` 的登录密码；如要全量备份，需新建 Management PAT。
3. 发信：Agent Mail 主别名 `ccdy8734@agent.qq.com`（每日 50 封、单封附件 ≤20MB）。
4. GitHub：SSH key 已配置在 `git@github.com:relifezc/tinayi-site.git`。
5. 域名/阿里云控制台账号：用于查服务器准确到期时间、续费与备案。
6. 注意：历史提交里曾出现过旧服务器密码与 PAT，**仓库如设为公开，建议尽快轮换这些凭据**。
