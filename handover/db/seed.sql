-- 部活の記憶 · club_years 当前数据（2026-10-30 导出）
-- 用法：在新的云数据库执行下面两条语句，即可还原首页按年份分组的合照。
DELETE FROM club_years;

INSERT INTO club_years (year, title, story, tags, photos, sort) VALUES
  (2019, '', '', '招新 · 第一次漫展 · 第一次上台', ARRAY['p01', 'p03', 'p05', 'p07', 'p08', 'p09', 'p12', 'p13', 'p14'], 1),
  (2020, '', '', '线上排练 · 小规模聚会 · 补作业式合宿', ARRAY['p18', 'p19', 'p21', 'p22', 'p23', 'p28', 'p29', 'p32', 'p34'], 2),
  (2021, '', '', '换届 · 复盘大会 · 把照片翻出来', ARRAY['p35', 'p36', 'p37', 'p38', 'p39', 'p40', 'p41', 'p42', 'p43'], 3);

-- 说明：
-- title / story 目前为空（03「这三年」版本留白，等人补写）。
-- photos 里是 assets/photos 下的文件名前缀，例如 'p01' 对应 p01.jpg / p01-t.jpg。
-- 其余表（club_profiles / club_revisions / contact_messages / club_admins）
-- 含个人资料与留言，未导出。
