# 数据库周备份

这个分支由 `tools/backup-all.py` 每周自动写入，不属于站点代码。

- `latest/db.json` — 最新一份全量数据库快照（16 张表 + 账号清单）
- `latest/meta.json` — 这份快照的时间与对应的代码提交

想看更早的版本：`git log origin/backup -- latest/db.json`，然后 `git show <提交>:latest/db.json > 旧快照.json`。

还原方式：照 `sql/` 里的迁移建表，再把 db.json 按表导回。
