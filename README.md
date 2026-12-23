<div align="center">

# 📺 B站轻增强

**封面原图下载 · 字幕下载（SRT/VTT/TXT）· 倍速记忆 · 评论导出（CSV/Markdown）**

[![License](https://img.shields.io/badge/License-GPL--3.0-blue?style=for-the-badge)](LICENSE)

</div>

> 只使用页面与公开接口已提供的数据，不解密、不绕过付费、会员与地区限制。接口触发风控时部分功能可能受限，属平台策略。

## ✨ 功能

| 功能 | 前端页 | 油猴脚本（视频页内） |
|---|---|---|
| 🖼️ 封面原图 | 粘贴 BV 链接查封面，或粘贴封面链接去 `@672w` 缩放后缀升级原图 | 一键下载当前视频封面原图 |
| 💬 字幕下载 | 粘贴/载入字幕 JSON，转 SRT / VTT / 纯文本 | 自动取字幕轨（优先中文）下载 SRT |
| ⏩ 倍速记忆 | 选倍速保存（与脚本同口径） | 每个视频自动恢复上次倍速，播放中 `[` `]` 微调并记住 |
| 📝 评论导出 | 按 aid 抓取（最多 3 页）或粘贴评论 JSON，导出 CSV / Markdown，可按时间/点赞排序 | 一键导出当前视频评论 CSV（最多 5 页） |

## 🚀 使用方法

### 前端页面
浏览器打开 `index.html`（或部署到 GitHub Pages / 自己的站点）即可。查封面/抓评论走 B站公开接口；若浏览器跨域或接口风控拦截，页面会给出提示，可改用粘贴链接/JSON 的离线方式，或用油猴脚本在视频页内操作。

### 油猴脚本
1. 安装 [Tampermonkey](https://www.tampermonkey.net/) 扩展。
2. 把 `weiruan-bilibili-lite.user.js` 拖进 Tampermonkey 安装（发布到 GitHub 后可换成一键安装链接）。
3. 打开 B站视频页，点右下角「📺 威软增强」：下载封面 / 字幕 / 导出评论；倍速自动记忆，`[` `]` 微调。

## 🔧 原理

```
BV号 ──▶ x/web-interface/view ──▶ 标题/封面(去@后缀=原图)/aid/cid
cid+bvid ──▶ x/player/v2 ──▶ 字幕轨 subtitle_url ──▶ body[{from,to,content}] ──▶ SRT/VTT/TXT
aid ──▶ x/v2/reply/main（分页）──▶ 评论归一化/去重 ──▶ CSV(带BOM)/Markdown
倍速 ──▶ GM 存储/localStorage 记忆 ──▶ 新视频 loadedmetadata 自动恢复
```

## 📁 结构

```
index.html                       前端工具页
app.js                           前端逻辑
core.js                          纯逻辑（BV识别/封面升级/字幕转换/倍速/评论导出），Node 可单测
weiruan-bilibili-lite.user.js    油猴脚本（视频页内增强）
test.js                          单元测试
LICENSE                          GPL-3.0
```

## 🧪 开发与测试

```bash
node --check core.js && node --check app.js && node --check weiruan-bilibili-lite.user.js
node test.js
```

## ⚠️ 已知限制

- 没有公开字幕轨的视频无法下载字幕（AI 字幕是否公开由 UP 主/平台决定）。
- 评论抓取受接口分页与风控影响，导出的是抓取到的部分，不是全量评论。
- 前端页直连 B站接口可能被跨域/风控拦截，此时请用油猴脚本或离线粘贴方式。

---

<div align="center">

**[威软科技 weiruan.org](https://weiruan.org)** · GPL-3.0 开源

</div>
