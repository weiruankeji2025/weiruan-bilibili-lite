// ==UserScript==
// @name         威软·B站轻增强
// @namespace    https://weiruan.org
// @version      1.0.0
// @description  B站视频页：封面原图下载、字幕下载(SRT)、倍速记忆([ ]微调)、评论导出CSV。威软科技 weiruan.org
// @author       威软科技
// @match        *://www.bilibili.com/video/*
// @match        *://www.bilibili.com/list/*
// @grant        GM_download
// @grant        GM_getValue
// @grant        GM_setValue
// @license      GPL-3.0-or-later
// @run-at       document-idle
// ==/UserScript==
/* 只使用页面与公开接口已提供的数据（封面/字幕/评论），不解密、不绕过付费/会员/地区限制。 */
(function () {
  'use strict';
  if (document.getElementById('wr-bili-btn')) return;

  var SPEED_KEY = 'wr-bili-speed';
  function clampSpeed(v) {
    var n = Number(v);
    if (!isFinite(n)) return 1;
    return Math.min(4, Math.max(0.25, Math.round(n * 4) / 4));
  }
  function loadSpeed() {
    try {
      if (typeof GM_getValue === 'function') return GM_getValue(SPEED_KEY, null);
    } catch (e) { /* ignore */ }
    return localStorage.getItem(SPEED_KEY);
  }
  function saveSpeed(v) {
    try {
      if (typeof GM_setValue === 'function') { GM_setValue(SPEED_KEY, v); return; }
    } catch (e) { /* ignore */ }
    localStorage.setItem(SPEED_KEY, String(v));
  }

  /* ---------- 倍速记忆 ---------- */
  function applySpeed(video) {
    var saved = loadSpeed();
    if (saved != null && clampSpeed(saved) !== 1 && video.playbackRate !== clampSpeed(saved)) {
      video.playbackRate = clampSpeed(saved);
    }
  }
  function watchVideo() {
    var video = document.querySelector('video');
    if (!video) return;
    if (!video.dataset.wrBili) {
      video.dataset.wrBili = '1';
      applySpeed(video);
      video.addEventListener('ratechange', function () { saveSpeed(clampSpeed(video.playbackRate)); });
      video.addEventListener('loadedmetadata', function () { applySpeed(video); });
    }
  }
  watchVideo();
  new MutationObserver(watchVideo).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key !== '[' && e.key !== ']') return;
    var video = document.querySelector('video');
    if (!video) return;
    video.playbackRate = clampSpeed(video.playbackRate + (e.key === ']' ? 0.25 : -0.25));
    toast('倍速 ' + video.playbackRate + 'x（已记住）');
  });

  function toast(msg) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:99999;' +
      'background:rgba(0,0,0,.82);color:#fff;padding:8px 16px;border-radius:999px;font:14px sans-serif';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 1800);
  }

  /* ---------- 数据获取 ---------- */
  function videoInfo() {
    var m = location.pathname.match(/BV[0-9A-Za-z]{10}/);
    var st = window.__INITIAL_STATE__ || {};
    var vd = st.videoData || {};
    return {
      bvid: m ? m[0] : (vd.bvid || ''),
      aid: vd.aid || 0,
      cid: vd.cid || (vd.pages && vd.pages[0] && vd.pages[0].cid) || 0,
      title: vd.title || document.title.replace(/_哔哩哔哩.*$/, ''),
      cover: (vd.pic || (document.querySelector('meta[property="og:image"]') || {}).content || '')
        .replace(/^\/\//, 'https://').replace(/(@[^/?#\s]+)([?#].*)?$/, '')
    };
  }
  function apiJson(url) {
    return fetch(url, { credentials: 'include' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function ensureIds(info) {
    if (info.aid && info.cid) return Promise.resolve(info);
    if (!info.bvid) return Promise.reject(new Error('没识别到 BV 号'));
    return apiJson('https://api.bilibili.com/x/web-interface/view?bvid=' + info.bvid)
      .then(function (d) {
        if (!d || !d.data) throw new Error('视频信息接口无数据');
        info.aid = d.data.aid; info.cid = d.data.cid;
        info.title = info.title || d.data.title;
        info.cover = info.cover || String(d.data.pic || '').replace(/(@[^/?#\s]+)([?#].*)?$/, '');
        return info;
      });
  }
  function downloadText(name, text, mime) {
    var blob = new Blob([text], { type: (mime || 'text/plain') + ';charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function safeName(s) {
    return String(s || 'bilibili').replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 80) || 'bilibili';
  }
  function pad(n, w) { return String(n).padStart(w || 2, '0'); }
  function srtTime(sec) {
    var ms = Math.max(0, Math.round(Number(sec || 0) * 1000));
    return pad(Math.floor(ms / 3600000)) + ':' + pad(Math.floor(ms % 3600000 / 60000)) + ':' +
      pad(Math.floor(ms % 60000 / 1000)) + ',' + pad(ms % 1000, 3);
  }

  function downloadCover() {
    ensureIds(videoInfo()).then(function (info) {
      if (!info.cover) throw new Error('没找到封面地址');
      if (typeof GM_download === 'function') {
        GM_download({ url: info.cover, name: safeName(info.title) + '-封面.jpg',
          onerror: function () { window.open(info.cover, '_blank'); } });
      } else window.open(info.cover, '_blank');
      toast('封面原图下载中');
    }).catch(function (e) { toast('封面获取失败：' + e.message); });
  }

  function downloadSubtitle() {
    ensureIds(videoInfo()).then(function (info) {
      return apiJson('https://api.bilibili.com/x/player/v2?cid=' + info.cid + '&bvid=' + info.bvid)
        .then(function (d) {
          var subs = d && d.data && d.data.subtitle && d.data.subtitle.subtitles;
          if (!subs || !subs.length) throw new Error('该视频没有公开字幕轨');
          var track = subs.filter(function (s) { return /zh|cn/i.test(s.lan || ''); })[0] || subs[0];
          var url = String(track.subtitle_url || '').replace(/^\/\//, 'https://');
          return fetch(url).then(function (r) { return r.json(); }).then(function (sub) {
            var body = (sub && sub.body) || [];
            if (!body.length) throw new Error('字幕内容为空');
            var srt = body.filter(function (it) { return it.content && it.to > it.from; })
              .map(function (it, i) {
                return (i + 1) + '\n' + srtTime(it.from) + ' --> ' + srtTime(it.to) + '\n' + it.content;
              }).join('\n\n') + '\n';
            downloadText(safeName(info.title) + '.' + (track.lan || 'zh') + '.srt', srt);
            toast('字幕已下载（' + (track.lan_doc || track.lan) + '）');
          });
        });
    }).catch(function (e) { toast('字幕获取失败：' + e.message); });
  }

  function exportComments() {
    ensureIds(videoInfo()).then(function (info) {
      var all = [], next = 0, pages = 0;
      function step() {
        return apiJson('https://api.bilibili.com/x/v2/reply/main?oid=' + info.aid +
          '&type=1&mode=3&next=' + next).then(function (d) {
          var replies = (d && d.data && d.data.replies) || [];
          all = all.concat(replies);
          pages++;
          var cursor = d && d.data && d.data.cursor;
          if (cursor && !cursor.is_end && cursor.next != null && pages < 5) {
            next = cursor.next; return step();
          }
        });
      }
      return step().then(function () {
        if (!all.length) throw new Error('没抓到评论（可能已关评论或接口风控）');
        function cell(v) {
          var s = String(v == null ? '' : v);
          return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        }
        var lines = [['rpid', '用户', 'UID', '内容', '点赞', '时间', 'IP属地', '回复数'].join(',')];
        var seen = {};
        all.forEach(function (r) {
          if (!r || (r.rpid && seen[r.rpid])) return;
          seen[r.rpid] = 1;
          var d = new Date((r.ctime || 0) * 1000);
          lines.push([r.rpid, r.member && r.member.uname, r.mid,
            r.content && r.content.message, r.like || 0,
            r.ctime ? d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
              ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : '',
            String((r.reply_control && r.reply_control.location) || '').replace(/^IP属地：?/, ''),
            r.rcount || 0].map(cell).join(','));
        });
        downloadText(safeName(info.title) + '-评论.csv', '\uFEFF' + lines.join('\r\n') + '\r\n', 'text/csv');
        toast('评论已导出 ' + (lines.length - 1) + ' 条');
      });
    }).catch(function (e) { toast('评论导出失败：' + e.message); });
  }

  /* ---------- 面板 ---------- */
  var btn = document.createElement('button');
  btn.id = 'wr-bili-btn';
  btn.textContent = '📺 威软增强';
  btn.style.cssText = 'position:fixed;right:16px;bottom:88px;z-index:99999;background:#fb7299;color:#fff;' +
    'border:0;border-radius:999px;padding:10px 16px;font-size:14px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.35)';
  document.body.appendChild(btn);
  var panel = null;
  btn.addEventListener('click', function () {
    if (panel) { panel.remove(); panel = null; return; }
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;right:16px;bottom:140px;z-index:99999;width:230px;' +
      'background:#161b22;color:#e6edf3;border:1px solid #30363d;border-radius:12px;padding:14px;font:14px/1.6 sans-serif';
    var saved = loadSpeed();
    panel.innerHTML = '<strong>威软·B站轻增强</strong>' +
      '<div style="display:grid;gap:8px;margin-top:10px">' +
      '<button id="wr-cover">🖼️ 下载封面原图</button>' +
      '<button id="wr-sub">💬 下载字幕 SRT</button>' +
      '<button id="wr-comments">📝 导出评论 CSV</button>' +
      '<div>⏩ 倍速记忆：<span id="wr-speed">' + (saved ? clampSpeed(saved) + 'x' : '未记忆') + '</span><br>' +
      '<span style="color:#8b949e;font-size:12px">播放中按 [ ] 微调，自动记住</span></div></div>';
    document.body.appendChild(panel);
    panel.querySelector('#wr-cover').addEventListener('click', downloadCover);
    panel.querySelector('#wr-sub').addEventListener('click', downloadSubtitle);
    panel.querySelector('#wr-comments').addEventListener('click', exportComments);
  });
})();
