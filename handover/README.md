# 部活の記憶 · 项目交接包

天翼动漫社 2019—2021 复盘站。纯静态页面 + WorkBuddy 云服务（数据库 / 登录 / 文件存储）。

线上地址：https://personal-site-67792.app.workbuddy.host/?sharecode=YUIZM47VRB

---

## 一、目录结构

```
site/
  index.html          主页（七个区块 + 弹窗）
  styles.css          全部样式
  main.js             交互、云服务调用、审核流程
  photos.js           照片清单（group / solo / art / logo）+ 原始宽高
  docs.js             10 份历史文档的正文摘录与下载路径
  CREDITS.md          素材来源说明
  assets/photos/      照片：pNN.jpg 原图 1500px，pNN-t.jpg 缩略图 620px
  assets/docs/        d01–d10.doc 原始文档（页面上的下载按钮指向这里）
  assets/identity/    社团设计形象：小天使、初代、立绘、社旗、两个标志
db/seed.sql           数据库初始化脚本（年份 + 照片归组）
```

## 二、本地看效果

```bash
cd site
python -m http.server 8000
# 浏览器打开 http://localhost:8000
```

**注意**：登录（手机验证码 / 微信）和所有写库操作，必须在**已发布的域名**下才能通过平台的
Origin 校验。本地 8000 端口只能看静态排版和图片，点登录会失败，这是平台限制，不是代码问题。

## 三、云端配置

已经写死在 `site/main.js` 顶部，不需要重新填：

- 应用 ID：`wbapp_mfXmld2I1diq7XnctWksXc`
- endpoint：`https://personal-site-67792.app.workbuddy.host`
- 另有 `publishableKey`、`oauthRelayBaseUrl`

`publishableKey` 只标识"是哪个应用"，本身没有权限，可以放在前端；真正的权限由数据库
RLS 和域名校验控制。

## 四、数据结构

| 表 | 用途 |
| --- | --- |
| `club_years` | 年份、故事、关键词、照片 key 数组 —— 01 合照 / 03 三年 的数据源 |
| `club_profiles` | 每人一条：昵称、头像存储路径（头像存在云存储，这里只存路径） |
| `club_revisions` | 审核队列，两种类型见下 |
| `contact_messages` | 留言板 + 建议入口（建议正文带 `【建议·版块】` 前缀） |
| `club_admins` | 管理员名单，**第一个登录的账号自动写入** |

`club_revisions` 的 `kind` 字段区分两类提交：

- `kind = 'years'`：整份年份快照（JSON），通过后**整表替换** `club_years`
- `kind = 'block'`：某个版块的补充内容，通过后追加显示在该版块下方

数据库函数：

- `claim_admin()` —— 认领管理员（首个登录者）
- `apply_revision(id, force)` —— 把某一版年份快照应用上去
- `apply_expired_revisions()` —— 把满 24 小时未处理的提交自动通过（任何访客打开页面时触发）

## 五、审核规则

1. 登录用户在「新增内容 / 编辑」里提交 → 写入 `club_revisions`，状态 `pending`
2. 管理员导航栏出现「审核」，可逐条通过或拒绝
3. 通过即生效；拒绝即丢弃
4. 超过 24 小时没人处理 → 自动通过

## 六、在另一台电脑继续

1. 安装 WorkBuddy，**用同一个账号登录**（云服务和应用都绑在这个账号下）
2. 解压 `site/` 到任意目录，在 WorkBuddy 里打开这个目录继续改
3. 发布时仍然发布这个目录，应用会自动对回 `wbapp_mfXmld2I1diq7XnctWksXc`，链接不变
4. 换账号的情况：需要重新开通云服务、重新建表建策略，再用 `db/seed.sql` 导入年份数据

## 七、几个已知的坑

- **管理员是"先登录者得"**：新环境首次部署后，自己要先登录一次，否则别人先登录就会成为管理员
- **文档正文每段最多 200 字**：读取 .doc 的接口有长度上限，超长段落已在句末收口并加「…」
- **`.doc` 不是 `.docx`**：本地编辑器不允许另存为 docx（会报格式不一致），要转格式得用 Word/WPS
- **个人照片是软门槛**：`assets/photos` 里的文件本身是静态资源，登录只是隐藏入口，知道链接仍能直接打开
- 旧版遗留的 `v-*.jpg`、`work-*.jpg`（个人主页时期的插图）已从本包剔除，页面不再引用

## 八、待办

- 时间范围：页面写 2019—2021，实际材料只有 2021 年
- 03「这三年」的故事为空，占位保留
- 文档下载目前公开，可改为登录后可见
- 「去霓虹的照片 + 圣地巡礼」独立页面还没做
