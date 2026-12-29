# 天翼社团站 · tinayi.com

> **项目关停交接（2026-12-29）**：香港服务器即将到期，站点计划 2027 春节前关闭。
> 完整交接文档见 [HANDOVER.md](HANDOVER.md)（架构、到期日、Supabase 表与函数、迁移到上海服务器的步骤、凭据清单）。

毕业纪念站。纯静态页面 + Supabase 做账号和数据库，跑在阿里云香港轻量服务器上。

- 线上：<https://tinayi.com>
- 服务器：`43.103.55.5`，站点根 `/var/www/tinayi`，Nginx
- 数据库：Supabase 项目 `rslmvoocyvaufddstijy`
- 相册：462 张社团照 + 59MB 游记插图 + 50MB 资料，共 420MB

## 目录

```
handover/site/        整站前端（html / js / css），assets 不进 Git
  ├─ main.js          核心：登录、投稿、审核、站长后台
  ├─ supabase-shim.js 数据库封装，URL 指向本站 /sb/ 反代
  ├─ shell.js/.css    全站外壳、导航、投稿弹窗
  ├─ travel*.js/.html 旅行日记（含正文数据 travel-bodies/）
  ├─ social-pages.js  好友 / 申请进度（站长的删除申请处理在这里）
  └─ assets/          图片，420MB，不进 Git ← 靠每周备份
sql/                  数据库迁移，按编号顺序执行，重建数据库的唯一依据
tools/                部署 / 备份 / 抓取 / 构建脚本
deploy/               Nginx 配置
.github/workflows/    推送 main 自动上线
```

## 日常怎么干活

**改代码**：改完记得把引用处的 `?v=N` 加一（`shell.css?v=21` → `v=22`），否则老用户拿到的是缓存。然后：

```bat
ship.bat "改了首页文案"
```

它会依次提交 → 推送 → 部署，最后打印首页 HTTP 状态。

**只加图片**（不动代码）：

```bat
python tools/deploy.py travel      :: 只传 assets/travel
python tools/deploy.py docs photos
python tools/deploy.py --all       :: 全部 420MB，慢
python tools/deploy.py --dry       :: 只看清单
```

**体检**：`python tools/health.py` —— 13 个页面 + 反代 + 上传接口 + 磁盘内存 + 快照新鲜度。有异常退出码为 1，可以挂进定时任务报警。

**改数据库结构**：在 `sql/` 里新开一个编号更大的文件，先在本机跑通再提交。

```bash
node tools/supabase-run.js <令牌> rslmvoocyvaufddstijy sql/新文件.sql
```

**备份**：`python tools/backup-all.py`，四步——数据库导出、代码打包、服务器整站快照、异地副本。产出在 `backups/<日期>/`，外加一个 `site-backup-<日期>.zip`（可直接当邮件附件）。

异地副本推到本仓库的 **`backup` 分支**（每周一份 `latest/db.json`，旧版本在分支历史里）。这个分支由脚本用 Git 底层命令写入，不碰工作区，所以在 `main` 上开发不会被它干扰：

```bash
git log origin/backup -- latest/db.json          # 看有哪些周的快照
git show <提交>:latest/db.json > 上周.json        # 取出某一周
```

## 四条必须守的规矩

1. **不要在服务器上直接改文件。** 一旦线上被手改，下次推送就会冲突。应急改了也要补回本地仓库。
2. **图片不要提交进 Git。** 420MB 会撑爆仓库配额，而且图片已经有备份链路了。
3. **迁移文件只增不改。** 跑过的 SQL 不要回头编辑，线上和仓库就对不上账了。
4. **换图必须换文件名。** `/assets/` 缓存 7 天（以前是 30 天 + `immutable`，老访客怎么刷都看不到新图）。同一个文件名替换，自己看着是新的、别人还是旧的。做法：`bg03.jpg` → 复制成 `bg03b.jpg`，再改引用。页面和脚本走 `no-cache`，改完刷新就生效，不必再手动加 `?v=`（加了也无妨）。

## 几个环境特性（踩过的坑）

- `*.supabase.co` 在国内被墙。线上走 Nginx `location /sb/` 反代到 Supabase，前端 `URL = 'https://tinayi.com/sb'`；`api.supabase.com` 和 `rest/v1` 的 API 调用能直连。
- `main.js` 里 `state` / `cloud` / `Auth` 都是顶层 `const`，**不在 window 上**。要在别的脚本里访问，先 `typeof cloud !== 'undefined'` 再轮询等待，别直接判断 `window.cloud`。
- 用户上传的图片存在服务器磁盘（`/opt/club-upload/app.py`，systemd 服务 `club-upload`，Nginx `location /api/upload`），路径 `/uploads/<uid>/<文件名>`，不走 Supabase Storage。
- 上传统一过 `window.ClubImage.shrink()`：长边 1600、质量 0.75，超 800KB 降到 0.66，超 900KB 退到 1280。
