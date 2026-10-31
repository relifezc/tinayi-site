# 数据库迁移

数据库结构就是站点的地基。这些文件按**编号顺序**执行一次即可，是重建一个全新 Supabase 项目的唯一依据。

## 执行顺序

| 顺序 | 文件 | 做了什么 |
|---|---|---|
| 01 | `migration-2026-10-30-member.sql` | 最初的会员体系（资料、社团、年份） |
| 02 | `supabase-migration-v2.sql` | 讨论版审核状态 / 置顶 / 精华 |
| 03 | `supabase-migration-v2b.sql` | 收紧写入：新帖新回复一律待审核 |
| 04 | `supabase-migration-v3.sql` | 好友关系 `club_friends` |
| 05 | `supabase-migration-v3b.sql` | 堵住「谁都能改站点布局」的口子 |
| 06 | `supabase-migration-v3c.sql` | 收回 `TRUNCATE` / `REFERENCES` / `TRIGGER`（`TRUNCATE` 不受 RLS 约束，等于谁都能清表） |
| 07 | `supabase-migration-v3d.sql` | 修正 v3b 误伤管理员审核的问题 |
| 08 | `supabase-migration-v3e.sql` | 用户可以编辑自己的投稿（改完自动回待审核） |
| 09 | `supabase-migration-v3f.sql` | 注册人数上限（软闸门） |
| 10 | `supabase-migration-v3g.sql` | 注册闸门的「放行一次」开关，供站长手工加人 |
| 11 | `supabase-migration-v3h.sql` | 投稿追加图片 `club_entry_add_images` |
| 12 | `supabase-migration-v3i.sql` | 黄赌毒关键词自动拦截（触发器挂在 entries / posts / replies 上） |

## 怎么跑

```bash
node tools/supabase-run.js <个人访问令牌> <项目ref> sql/supabase-migration-v3i.sql
```

脚本走的是 `https://api.supabase.com/v1/projects/{ref}/database/query`，**这条域名在国内能直连**，不需要代理（`*.supabase.co` 才需要）。

## 规矩

- 迁移文件只增不改。已经跑过的文件不要回头编辑，否则线上和仓库对不上。
- 新增结构写新编号（`v3j`、`v4`…），先在本机跑通再提交。
- 涉及权限的改动（`grant` / `revoke` / RLS 策略）务必写清楚原因，这类改动最容易把站点改挂。
