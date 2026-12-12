/**
 * 望云川 · 667667.xyz
 * 精修版真 3D 悬浮戴森球（深度排序 + 桌面端 360° 惯性拖拽 + 移动端防卡顿休眠）与全站交互
 */
(function () {
  'use strict';

  var body = document.body;
  var siteNav = document.getElementById('site-nav');
  var navCenter = document.getElementById('nav-center');
  var navPill = document.getElementById('nav-pill');
  var navProgress = document.getElementById('nav-progress');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-link[data-section]'));
  var menuButton = document.getElementById('nav-menu');
  var mobileDrawer = document.getElementById('menu-list');
  var brandTop = document.getElementById('brand-top');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarsePointerQuery = window.matchMedia ? window.matchMedia('(pointer: coarse)') : null;

  function isDesktopPointerDevice() {
    return window.innerWidth > 920 && !(coarsePointerQuery && coarsePointerQuery.matches);
  }

  /* ===== 1. 昼夜主题自动切换 ===== */
  var themeController = (function () {
    var STORAGE_KEY = 'heo-theme-mode';
    var DAY_START_HOUR = 7;
    var NIGHT_START_HOUR = 19;
    var CHECK_INTERVAL = 60 * 1000;
    var button = document.getElementById('theme-toggle');
    var label = document.getElementById('theme-label');
    var meta = document.getElementById('theme-color');

    function autoTheme() {
      var hour = new Date().getHours();
      return (hour >= DAY_START_HOUR && hour < NIGHT_START_HOUR) ? 'light' : 'dark';
    }

    function getPref() {
      try {
        var value = localStorage.getItem(STORAGE_KEY);
        return (value === 'light' || value === 'dark') ? value : 'auto';
      } catch (e) {
        return 'auto';
      }
    }

    function setPref(value) {
      try {
        if (value === 'auto') {
          localStorage.removeItem(STORAGE_KEY);
        } else {
          localStorage.setItem(STORAGE_KEY, value);
        }
      } catch (e) { }
    }

    function current() {
      var pref = getPref();
      return pref === 'auto' ? autoTheme() : pref;
    }

    function render(theme) {
      var isDark = theme === 'dark';
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.setAttribute('data-theme-mode', getPref());
      if (meta) {
        meta.setAttribute('content', isDark ? '#070B14' : '#F3F6FB');
      }
      if (label) {
        label.textContent = isDark ? '夜' : '昼';
      }
      if (button) {
        button.setAttribute('aria-label', isDark ? '切换为浅色模式（昼）' : '切换为深色模式（夜）');
        button.setAttribute('aria-pressed', isDark ? 'true' : 'false');
        button.setAttribute(
          'title',
          (isDark ? '深色科技 · 夜' : '浅色极简 · 昼') +
          (getPref() === 'auto' ? ' · 跟随时间自动切换' : ' · 已手动切换') +
          '，点击切换'
        );
      }
    }

    function apply() {
      render(current());
    }

    function toggle() {
      var next = current() === 'dark' ? 'light' : 'dark';
      setPref(next === autoTheme() ? 'auto' : next);
      apply();
    }

    function tick() {
      var pref = getPref();
      if (pref !== 'auto' && pref === autoTheme()) {
        setPref('auto');
      }
      apply();
    }

    if (button) {
      button.addEventListener('click', toggle);
    }
    setInterval(tick, CHECK_INTERVAL);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) tick();
    });
    apply();

    return {
      toggle: toggle,
      set: function (mode) {
        setPref(mode === 'light' || mode === 'dark' ? mode : 'auto');
        apply();
      },
      get: current
    };
  })();

  window.heoTheme = themeController;

  /* ===== 2. 精修版真 3D 悬浮戴森球实时渲染引擎 ===== */
  (function initDysonSphere() {
    var hero = document.getElementById('hero');
    var canvas = document.getElementById('dyson-canvas');
    var stage = document.getElementById('dyson-stage');
    if (!canvas || !stage) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var size = 500;
    var dpr = 1;
    var fov = 780;
    var isHeroVisible = true;
    var isDesktopActive = isDesktopPointerDevice();
    var rafId = null;

    // 全局观察旋转与惯性状态
    var viewRotX = 0.34;
    var viewRotY = -0.42;
    var velX = 0;
    var velY = 0;
    var hoverTiltX = 0;
    var hoverTiltY = 0;
    var targetHoverX = 0;
    var targetHoverY = 0;
    var isDragging = false;
    var isHovering = false;
    var lastX = 0;
    var lastY = 0;
    var time = 0;

    function norm(v) {
      var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    }

    // 3D 方向光源（左上前侧微光，赋予金属面板精致高光过渡）
    var lightDir = norm([-0.38, -0.52, -0.76]);

    function rotX(p, a) {
      var c = Math.cos(a), s = Math.sin(a);
      return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
    }

    function rotY(p, a) {
      var c = Math.cos(a), s = Math.sin(a);
      return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
    }

    function rotZ(p, a) {
      var c = Math.cos(a), s = Math.sin(a);
      return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
    }

    // 生成 2 阶细分二十面体（测地线戴森球壳：42 顶点 / 80 面）
    function buildGeodesicShell() {
      var t = (1 + Math.sqrt(5)) / 2;
      var rawVerts = [
        [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
        [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
        [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]
      ].map(norm);

      var baseFaces = [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
        [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
        [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
      ];

      var verts = rawVerts.slice();
      var midCache = {};
      function midpoint(i1, i2) {
        var key = i1 < i2 ? i1 + '_' + i2 : i2 + '_' + i1;
        if (midCache[key] !== undefined) return midCache[key];
        var v1 = verts[i1], v2 = verts[i2];
        var m = norm([(v1[0] + v2[0]) * 0.5, (v1[1] + v2[1]) * 0.5, (v1[2] + v2[2]) * 0.5]);
        var idx = verts.length;
        verts.push(m);
        midCache[key] = idx;
        return idx;
      }

      var faces = [];
      baseFaces.forEach(function (f) {
        var a = midpoint(f[0], f[1]);
        var b = midpoint(f[1], f[2]);
        var c = midpoint(f[2], f[0]);
        faces.push([f[0], a, c], [f[1], b, a], [f[2], c, b], [a, b, c]);
      });

      // 精调采集板排布：极冠 + 斜向节奏采集带，赤道留出优雅敞口让恒星通透闪耀
      var panels = faces.map(function (f, idx) {
        var v0 = verts[f[0]], v1 = verts[f[1]], v2 = verts[f[2]];
        var cx = (v0[0] + v1[0] + v2[0]) / 3;
        var cy = (v0[1] + v1[1] + v2[1]) / 3;
        var cz = (v0[2] + v1[2] + v2[2]) / 3;
        var lat = Math.abs(cy);
        var lon = Math.atan2(cz, cx);
        var bandWave = Math.sin(lon * 3 + cy * 3.8);
        var filled = (lat > 0.70) || (lat > 0.24 && lat < 0.56 && bandWave > 0.18) || (lat <= 0.22 && bandWave > 0.62);
        var accent = filled && (idx % 4 === 0);
        return {
          indices: f,
          filled: filled,
          accent: accent
        };
      });

      return { verts: verts, panels: panels };
    }

    var shell = buildGeodesicShell();

    // 生成戴森云微卫星群（仅桌面端渲染 136 颗）
    var swarm = [];
    function buildSwarm() {
      var count = 136;
      swarm = [];
      for (var s = 0; s < count; s++) {
        var band = s % 4;
        var tiltX = band === 0 ? 0.24 : band === 1 ? 1.04 : band === 2 ? -0.82 : 1.46;
        var tiltZ = band === 0 ? 0.14 : band === 1 ? 0.54 : band === 2 ? -0.66 : 0.90;
        swarm.push({
          angle: (s / count) * Math.PI * 2 * 3 + Math.random() * 0.4,
          speed: (0.0042 + Math.random() * 0.0058) * (band % 2 === 0 ? 1 : -1),
          radius: 0.67 + Math.random() * 0.41,
          tiltX: tiltX + (Math.random() - 0.5) * 0.24,
          tiltZ: tiltZ + (Math.random() - 0.5) * 0.24,
          size: 1.0 + Math.random() * 1.55,
          kind: s % 4 === 0 ? 'gold' : 'cyan',
          twinkle: Math.random() * Math.PI * 2
        });
      }
    }

    // 三组反向旋转的精密陀螺戴森环
    var gyroRings = [
      { radius: 0.89, tiltX: 0.95, tiltZ: 0.34, speed: 0.0052, segs: 56, width: 1.9, style: 'cyan', nodes: 6, pulseSpeed: 0.024 },
      { radius: 0.99, tiltX: -0.74, tiltZ: -0.48, speed: -0.0040, segs: 64, width: 1.35, style: 'indigo', nodes: 8, pulseSpeed: -0.019 },
      { radius: 0.74, tiltX: 1.44, tiltZ: 0.22, speed: 0.0076, segs: 44, width: 1.2, style: 'gold', nodes: 4, pulseSpeed: 0.030 }
    ];

    function stopLoop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function startLoop() {
      if (!isDesktopActive) return;
      if (reduceMotion) {
        renderFrame();
        return;
      }
      if (rafId === null) {
        rafId = window.requestAnimationFrame(animate);
      }
    }

    function resize() {
      isDesktopActive = isDesktopPointerDevice();
      if (!isDesktopActive) {
        stopLoop();
        if (isDragging) {
          isDragging = false;
          canvas.classList.remove('is-dragging');
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      var rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      size = Math.max(250, Math.floor(Math.min(rect.width, rect.height)));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (swarm.length === 0) {
        buildSwarm();
      }
      startLoop();
    }

    function applyCamera(p) {
      var rx = viewRotX + hoverTiltX;
      var ry = viewRotY + hoverTiltY;
      var q = rotY(p, ry);
      q = rotX(q, rx);
      return q;
    }

    function project(p, cx, cy) {
      var scale = fov / (fov + p[2]);
      return {
        x: cx + p[0] * scale,
        y: cy + p[1] * scale,
        z: p[2],
        s: scale
      };
    }

    function drawStarCore(cx, cy, R, isDark, pulse) {
      var starR = R * 0.275;
      var haloR = R * (0.74 + pulse * 0.045);

      // 1. 外层星冕光晕
      var outer = ctx.createRadialGradient(cx, cy, starR * 0.14, cx, cy, haloR);
      if (isDark) {
        outer.addColorStop(0, 'rgba(255, 252, 238, 0.96)');
        outer.addColorStop(0.22, 'rgba(251, 191, 36, 0.56)');
        outer.addColorStop(0.48, 'rgba(56, 189, 248, 0.25)');
        outer.addColorStop(0.76, 'rgba(99, 102, 241, 0.08)');
        outer.addColorStop(1, 'rgba(7, 11, 20, 0)');
      } else {
        outer.addColorStop(0, 'rgba(255, 253, 242, 0.98)');
        outer.addColorStop(0.25, 'rgba(245, 158, 11, 0.46)');
        outer.addColorStop(0.52, 'rgba(37, 99, 235, 0.20)');
        outer.addColorStop(0.80, 'rgba(99, 102, 241, 0.06)');
        outer.addColorStop(1, 'rgba(243, 246, 251, 0)');
      }
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // 2. 恒星光球内核
      var coreR = starR * (1 + pulse * 0.032);
      var core = ctx.createRadialGradient(cx - coreR * 0.16, cy - coreR * 0.16, coreR * 0.05, cx, cy, coreR);
      if (isDark) {
        core.addColorStop(0, '#FFFFFF');
        core.addColorStop(0.42, '#FEF3C7');
        core.addColorStop(0.80, '#F59E0B');
        core.addColorStop(1, 'rgba(56, 189, 248, 0.22)');
      } else {
        core.addColorStop(0, '#FFFFFF');
        core.addColorStop(0.42, '#FEF08A');
        core.addColorStop(0.78, '#F59E0B');
        core.addColorStop(1, 'rgba(37, 99, 235, 0.24)');
      }
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      // 3. 精致十字光学星芒
      var flareLen = starR * (2.0 + pulse * 0.22);
      ctx.save();
      ctx.globalAlpha = isDark ? 0.46 : 0.36;
      var hGrad = ctx.createLinearGradient(cx - flareLen, cy, cx + flareLen, cy);
      hGrad.addColorStop(0, 'rgba(255,255,255,0)');
      hGrad.addColorStop(0.5, '#FFFFFF');
      hGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = hGrad;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - flareLen, cy);
      ctx.lineTo(cx + flareLen, cy);
      ctx.stroke();

      var vGrad = ctx.createLinearGradient(cx, cy - flareLen * 0.7, cx, cy + flareLen * 0.7);
      vGrad.addColorStop(0, 'rgba(255,255,255,0)');
      vGrad.addColorStop(0.5, '#FFFFFF');
      vGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = vGrad;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(cx, cy - flareLen * 0.7);
      ctx.lineTo(cx, cy + flareLen * 0.7);
      ctx.stroke();
      ctx.restore();
    }

    function renderFrame() {
      ctx.clearRect(0, 0, size, size);
      var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      var cx = size * 0.5;
      var cy = size * 0.5;
      var R = size * 0.415;
      var pulse = Math.sin(time * 0.045) * 0.5 + 0.5;

      var drawQueue = [];

      // 中心恒星（z = 0）
      drawQueue.push({
        z: 0,
        draw: function () { drawStarCore(cx, cy, R, isDark, pulse); }
      });

      // A. 测地线戴森球壳（带 3D 方向光高光 + 精巧交点微光节点）
      var shellSpin = time * 0.0030;
      var shellR = R * 0.585;
      var projectedVerts = shell.verts.map(function (v) {
        var sp = rotY([v[0] * shellR, v[1] * shellR, v[2] * shellR], shellSpin);
        var cam = applyCamera(sp);
        return { cam: cam, pr: project(cam, cx, cy) };
      });

      // 顶点微光节点（仅在正面半球闪烁微光，提升工程精细度）
      projectedVerts.forEach(function (vObj) {
        if (vObj.cam[2] > R * 0.15) return;
        var va = Math.max(0.25, Math.min(0.9, 0.72 - vObj.cam[2] / (R * 1.4)));
        drawQueue.push({
          z: vObj.cam[2] - 1.5,
          draw: function () {
            ctx.beginPath();
            ctx.arc(vObj.pr.x, vObj.pr.y, 1.55 * vObj.pr.s, 0, Math.PI * 2);
            ctx.fillStyle = isDark
              ? 'rgba(186, 230, 253, ' + (va * 0.78).toFixed(3) + ')'
              : 'rgba(37, 99, 235, ' + (va * 0.65).toFixed(3) + ')';
            ctx.fill();
          }
        });
      });

      shell.panels.forEach(function (panel) {
        var a = projectedVerts[panel.indices[0]];
        var b = projectedVerts[panel.indices[1]];
        var c = projectedVerts[panel.indices[2]];
        var avgZ = (a.cam[2] + b.cam[2] + c.cam[2]) / 3;

        // 表面法向与 3D 方向光点积
        var ux = b.cam[0] - a.cam[0], uy = b.cam[1] - a.cam[1], uz = b.cam[2] - a.cam[2];
        var vx = c.cam[0] - a.cam[0], vy = c.cam[1] - a.cam[1], vz = c.cam[2] - a.cam[2];
        var nx = uy * vz - uz * vy;
        var ny = uz * vx - ux * vz;
        var nz = ux * vy - uy * vx;
        var nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        var facing = Math.abs(nz);
        var lightDot = Math.abs(nx * lightDir[0] + ny * lightDir[1] + nz * lightDir[2]);
        var spec = lightDot * lightDot * lightDot;
        var depthFade = Math.max(0.18, Math.min(1, 0.62 - avgZ / (R * 1.55)));

        drawQueue.push({
          z: avgZ,
          draw: function () {
            ctx.beginPath();
            ctx.moveTo(a.pr.x, a.pr.y);
            ctx.lineTo(b.pr.x, b.pr.y);
            ctx.lineTo(c.pr.x, c.pr.y);
            ctx.closePath();

            if (panel.filled) {
              if (isDark) {
                if (panel.accent) {
                  ctx.fillStyle = 'rgba(56, 189, 248, ' + ((0.16 + facing * 0.18 + spec * 0.16) * depthFade).toFixed(3) + ')';
                } else {
                  ctx.fillStyle = 'rgba(15, 28, 54, ' + ((0.38 + facing * 0.30 + spec * 0.14) * depthFade).toFixed(3) + ')';
                }
                ctx.strokeStyle = 'rgba(125, 211, 252, ' + ((0.26 + facing * 0.38 + spec * 0.22) * depthFade).toFixed(3) + ')';
              } else {
                if (panel.accent) {
                  ctx.fillStyle = 'rgba(37, 99, 235, ' + ((0.14 + facing * 0.18 + spec * 0.12) * depthFade).toFixed(3) + ')';
                } else {
                  ctx.fillStyle = 'rgba(22, 46, 92, ' + ((0.18 + facing * 0.24 + spec * 0.10) * depthFade).toFixed(3) + ')';
                }
                ctx.strokeStyle = 'rgba(37, 99, 235, ' + ((0.24 + facing * 0.38 + spec * 0.18) * depthFade).toFixed(3) + ')';
              }
              ctx.fill();
              ctx.lineWidth = 0.85 * a.pr.s;
              ctx.stroke();
            } else {
              ctx.strokeStyle = isDark
                ? 'rgba(148, 163, 184, ' + (0.14 * depthFade).toFixed(3) + ')'
                : 'rgba(37, 99, 235, ' + (0.13 * depthFade).toFixed(3) + ')';
              ctx.lineWidth = 0.65 * a.pr.s;
              ctx.stroke();
            }
          }
        });
      });

      // B. 24 片立体赤道能量采集巨环 + 能量汲取光丝
      var eqSegs = 24;
      var eqInner = R * 0.725;
      var eqOuter = R * 0.825;
      var eqSpin = -time * 0.0064;
      for (var i = 0; i < eqSegs; i++) {
        if (i % 6 === 5) continue;
        var a0 = (i / eqSegs) * Math.PI * 2 + eqSpin;
        var a1 = ((i + 0.78) / eqSegs) * Math.PI * 2 + eqSpin;

        var pts = [
          [Math.cos(a0) * eqInner, 0, Math.sin(a0) * eqInner],
          [Math.cos(a1) * eqInner, 0, Math.sin(a1) * eqInner],
          [Math.cos(a1) * eqOuter, 0, Math.sin(a1) * eqOuter],
          [Math.cos(a0) * eqOuter, 0, Math.sin(a0) * eqOuter]
        ].map(function (pt) {
          pt = rotX(pt, 0.22);
          pt = rotZ(pt, -0.18);
          var cam = applyCamera(pt);
          return { cam: cam, pr: project(cam, cx, cy) };
        });

        var segZ = (pts[0].cam[2] + pts[1].cam[2] + pts[2].cam[2] + pts[3].cam[2]) * 0.25;
        var segDepth = Math.max(0.24, Math.min(1, 0.68 - segZ / (R * 1.6)));
        var isRelay = (i % 6 === 2);

        (function (pList, dFactor, relay) {
          drawQueue.push({
            z: segZ,
            draw: function () {
              ctx.beginPath();
              ctx.moveTo(pList[0].pr.x, pList[0].pr.y);
              ctx.lineTo(pList[1].pr.x, pList[1].pr.y);
              ctx.lineTo(pList[2].pr.x, pList[2].pr.y);
              ctx.lineTo(pList[3].pr.x, pList[3].pr.y);
              ctx.closePath();

              if (isDark) {
                ctx.fillStyle = relay
                  ? 'rgba(251, 191, 36, ' + (0.36 * dFactor).toFixed(3) + ')'
                  : 'rgba(20, 36, 66, ' + (0.72 * dFactor).toFixed(3) + ')';
                ctx.strokeStyle = relay
                  ? 'rgba(253, 224, 71, ' + (0.88 * dFactor).toFixed(3) + ')'
                  : 'rgba(56, 189, 248, ' + (0.60 * dFactor).toFixed(3) + ')';
              } else {
                ctx.fillStyle = relay
                  ? 'rgba(245, 158, 11, ' + (0.38 * dFactor).toFixed(3) + ')'
                  : 'rgba(28, 56, 108, ' + (0.44 * dFactor).toFixed(3) + ')';
                ctx.strokeStyle = relay
                  ? 'rgba(217, 119, 6, ' + (0.86 * dFactor).toFixed(3) + ')'
                  : 'rgba(37, 99, 235, ' + (0.62 * dFactor).toFixed(3) + ')';
              }
              ctx.fill();
              ctx.lineWidth = 1.05;
              ctx.stroke();

              // 朝向恒星的内缘能量发光边
              ctx.beginPath();
              ctx.moveTo(pList[0].pr.x, pList[0].pr.y);
              ctx.lineTo(pList[1].pr.x, pList[1].pr.y);
              ctx.strokeStyle = isDark
                ? 'rgba(253, 224, 71, ' + (0.76 * dFactor).toFixed(3) + ')'
                : 'rgba(245, 158, 11, ' + (0.70 * dFactor).toFixed(3) + ')';
              ctx.lineWidth = 1.65;
              ctx.stroke();

              // 中继节点向恒星延伸的脉冲能量光丝
              if (relay && dFactor > 0.52) {
                var mx = (pList[0].pr.x + pList[1].pr.x) * 0.5;
                var my = (pList[0].pr.y + pList[1].pr.y) * 0.5;
                var beamGrad = ctx.createLinearGradient(mx, my, cx, cy);
                beamGrad.addColorStop(0, isDark ? 'rgba(56, 189, 248, 0.58)' : 'rgba(37, 99, 235, 0.44)');
                beamGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
                ctx.beginPath();
                ctx.moveTo(mx, my);
                ctx.lineTo(cx, cy);
                ctx.strokeStyle = beamGrad;
                ctx.lineWidth = 1.15;
                ctx.stroke();
              }
            }
          });
        })(pts, segDepth, isRelay);
      }

      // C. 三组反向陀螺戴森环 + 轨道能量脉冲弧
      gyroRings.forEach(function (ring) {
        var r = R * ring.radius;
        var spin = time * ring.speed;
        var segCount = ring.segs;
        var prev = null;

        for (var k = 0; k <= segCount; k++) {
          var ang = (k / segCount) * Math.PI * 2 + spin;
          var pt = [Math.cos(ang) * r, 0, Math.sin(ang) * r];
          pt = rotX(pt, ring.tiltX);
          pt = rotZ(pt, ring.tiltZ);
          var cam = applyCamera(pt);
          var pr = project(cam, cx, cy);

          if (prev) {
            var midZ = (prev.cam[2] + cam[2]) * 0.5;
            var alpha = Math.max(0.14, Math.min(0.95, 0.62 - midZ / (R * 1.55)));
            var isDashGap = (ring.style === 'indigo' && k % 4 === 0);

            if (!isDashGap) {
              (function (p0, p1, aVal, w, st) {
                drawQueue.push({
                  z: midZ,
                  draw: function () {
                    ctx.beginPath();
                    ctx.moveTo(p0.pr.x, p0.pr.y);
                    ctx.lineTo(p1.pr.x, p1.pr.y);
                    if (st === 'cyan') {
                      ctx.strokeStyle = isDark
                        ? 'rgba(56, 189, 248, ' + (aVal * 0.86).toFixed(3) + ')'
                        : 'rgba(37, 99, 235, ' + (aVal * 0.74).toFixed(3) + ')';
                    } else if (st === 'indigo') {
                      ctx.strokeStyle = isDark
                        ? 'rgba(129, 140, 248, ' + (aVal * 0.76).toFixed(3) + ')'
                        : 'rgba(79, 70, 229, ' + (aVal * 0.64).toFixed(3) + ')';
                    } else {
                      ctx.strokeStyle = isDark
                        ? 'rgba(251, 191, 36, ' + (aVal * 0.74).toFixed(3) + ')'
                        : 'rgba(217, 119, 6, ' + (aVal * 0.66).toFixed(3) + ')';
                    }
                    ctx.lineWidth = w * p1.pr.s;
                    ctx.stroke();
                  }
                });
              })(prev, { cam: cam, pr: pr }, alpha, ring.width, ring.style);
            }
          }

          if (k < segCount && k % Math.max(1, Math.floor(segCount / ring.nodes)) === 0) {
            var nodeAlpha = Math.max(0.26, Math.min(1, 0.74 - cam[2] / (R * 1.5)));
            (function (np, na, st) {
              drawQueue.push({
                z: np.cam[2] - 2,
                draw: function () {
                  ctx.beginPath();
                  ctx.arc(np.pr.x, np.pr.y, 2.55 * np.pr.s, 0, Math.PI * 2);
                  ctx.fillStyle = st === 'gold'
                    ? (isDark ? 'rgba(253, 224, 71, ' + na.toFixed(3) + ')' : 'rgba(217, 119, 6, ' + na.toFixed(3) + ')')
                    : (isDark ? 'rgba(186, 230, 253, ' + na.toFixed(3) + ')' : 'rgba(37, 99, 235, ' + na.toFixed(3) + ')');
                  ctx.fill();
                }
              });
            })({ cam: cam, pr: pr }, nodeAlpha, ring.style);
          }

          prev = { cam: cam, pr: pr };
        }

        // 沿环高速掠过的能量脉冲微光点
        var pAng = time * ring.pulseSpeed;
        var pHead = applyCamera(rotZ(rotX([Math.cos(pAng) * r, 0, Math.sin(pAng) * r], ring.tiltX), ring.tiltZ));
        var pTail = applyCamera(rotZ(rotX([Math.cos(pAng - 0.16 * Math.sign(ring.pulseSpeed)) * r, 0, Math.sin(pAng - 0.16 * Math.sign(ring.pulseSpeed)) * r], ring.tiltX), ring.tiltZ));
        var hp = project(pHead, cx, cy);
        var tp = project(pTail, cx, cy);
        drawQueue.push({
          z: pHead[2] - 3,
          draw: function () {
            var g = ctx.createLinearGradient(hp.x, hp.y, tp.x, tp.y);
            var headColor = ring.style === 'gold'
              ? (isDark ? 'rgba(254, 240, 138, 0.96)' : 'rgba(245, 158, 11, 0.92)')
              : (isDark ? 'rgba(224, 242, 254, 0.96)' : 'rgba(37, 99, 235, 0.90)');
            g.addColorStop(0, headColor);
            g.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.beginPath();
            ctx.moveTo(hp.x, hp.y);
            ctx.lineTo(tp.x, tp.y);
            ctx.strokeStyle = g;
            ctx.lineWidth = 2.4 * hp.s;
            ctx.lineCap = 'round';
            ctx.stroke();
          }
        });
      });

      // D. 戴森云微卫星群（真正的前后深度遮挡）
      var speedBoost = isHovering ? 1.55 : 1.0;
      for (var si = 0; si < swarm.length; si++) {
        var sat = swarm[si];
        if (!reduceMotion) {
          sat.angle += sat.speed * speedBoost;
        }
        var sr = R * sat.radius;
        var pt = [Math.cos(sat.angle) * sr, 0, Math.sin(sat.angle) * sr];
        pt = rotX(pt, sat.tiltX);
        pt = rotZ(pt, sat.tiltZ);
        var cam = applyCamera(pt);
        var pr = project(cam, cx, cy);

        var twinkle = 0.65 + 0.35 * Math.sin(time * 0.08 + sat.twinkle);
        var alpha = Math.max(0.16, Math.min(0.98, (0.66 - cam[2] / (R * 1.6)) * twinkle));

        (function (p, sz, al, kind) {
          drawQueue.push({
            z: p.z,
            draw: function () {
              ctx.beginPath();
              ctx.arc(p.x, p.y, sz * p.s, 0, Math.PI * 2);
              if (kind === 'gold') {
                ctx.fillStyle = isDark
                  ? 'rgba(253, 224, 71, ' + al.toFixed(3) + ')'
                  : 'rgba(217, 119, 6, ' + (al * 0.92).toFixed(3) + ')';
              } else {
                ctx.fillStyle = isDark
                  ? 'rgba(125, 211, 252, ' + al.toFixed(3) + ')'
                  : 'rgba(37, 99, 235, ' + (al * 0.86).toFixed(3) + ')';
              }
              ctx.fill();
            }
          });
        })(pr, sat.size, alpha, sat.kind);
      }

      // 严格按相机空间 Z 从远到近绘制
      drawQueue.sort(function (a, b) {
        return b.z - a.z;
      });
      for (var d = 0; d < drawQueue.length; d++) {
        drawQueue[d].draw();
      }
    }

    function animate() {
      rafId = null;
      if (!isDesktopActive) return;
      if (!document.hidden && isHeroVisible) {
        if (!reduceMotion) {
          time += 1;
          if (!isDragging) {
            viewRotY += 0.0024 + velY;
            viewRotX += velX;
            velX *= 0.94;
            velY *= 0.94;
            viewRotX = Math.max(-1.25, Math.min(1.25, viewRotX));
          }
          hoverTiltX += (targetHoverX - hoverTiltX) * 0.07;
          hoverTiltY += (targetHoverY - hoverTiltY) * 0.07;
        }
        renderFrame();
      }
      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(animate);
      }
    }

    // 首屏滑出视口时自动休眠渲染
    if ('IntersectionObserver' in window && hero) {
      var heroVisObserver = new IntersectionObserver(function (entries) {
        isHeroVisible = entries[0].isIntersecting;
      }, { threshold: 0.01 });
      heroVisObserver.observe(hero);
    }

    // 仅桌面鼠标设备支持 360° 手动拖拽与悬停响应
    canvas.addEventListener('pointerdown', function (e) {
      if (!isDesktopActive || e.pointerType !== 'mouse') return;
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      velX = 0;
      velY = 0;
      canvas.classList.add('is-dragging');
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
      }
    });

    window.addEventListener('pointermove', function (e) {
      if (!isDragging || !isDesktopActive || e.pointerType !== 'mouse') return;
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      viewRotY += dx * 0.0075;
      viewRotX += dy * 0.0065;
      velY = dx * 0.0018;
      velX = dy * 0.0014;
    }, { passive: true });

    function endDrag() {
      if (!isDragging) return;
      isDragging = false;
      canvas.classList.remove('is-dragging');
    }

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    stage.addEventListener('pointerenter', function (e) {
      if (!isDesktopActive || e.pointerType !== 'mouse') return;
      isHovering = true;
    });

    stage.addEventListener('pointermove', function (e) {
      if (isDragging || !isDesktopActive || e.pointerType !== 'mouse') return;
      var rect = stage.getBoundingClientRect();
      var nx = (e.clientX - rect.left) / rect.width - 0.5;
      var ny = (e.clientY - rect.top) / rect.height - 0.5;
      targetHoverY = nx * 0.30;
      targetHoverX = -ny * 0.24;
    }, { passive: true });

    stage.addEventListener('pointerleave', function () {
      isHovering = false;
      targetHoverX = 0;
      targetHoverY = 0;
    });

    window.addEventListener('resize', resize);
    resize();
  })();

  /* ===== 3. 卡片光晕追踪 + 3D 微倾斜（仅桌面端） ===== */
  document.querySelectorAll('.tilt-card').forEach(function (card) {
    var isLarge = card.classList.contains('showcase-hero-card') || card.classList.contains('gallery-card');
    var maxTilt = isLarge ? 1.8 : 3.4;

    card.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || !isDesktopPointerDevice()) return;
      var rect = card.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      card.style.setProperty('--mx', x + 'px');
      card.style.setProperty('--my', y + 'px');

      if (!reduceMotion) {
        var rx = -((y / rect.height) - 0.5) * maxTilt * 2;
        var ry = ((x / rect.width) - 0.5) * maxTilt * 2;
        card.style.setProperty('--tx', rx.toFixed(2) + 'deg');
        card.style.setProperty('--ty', ry.toFixed(2) + 'deg');
      }
    });

    card.addEventListener('pointerleave', function () {
      card.style.setProperty('--tx', '0deg');
      card.style.setProperty('--ty', '0deg');
    });
  });

  /* ===== 4. 悬浮胶囊导航滑动指示器 + 滚动进度光轨 ===== */
  var navHovered = false;

  function moveNavPill(item) {
    if (!navPill || !navCenter) return;
    if (!item) {
      navPill.style.opacity = '0';
      return;
    }
    var centerRect = navCenter.getBoundingClientRect();
    var rect = item.getBoundingClientRect();
    navPill.style.left = (rect.left - centerRect.left) + 'px';
    navPill.style.width = rect.width + 'px';
    navPill.style.opacity = '1';
  }

  function setActiveLink(activeItem) {
    navLinks.forEach(function (link) {
      link.classList.toggle('active', link === activeItem);
    });
  }

  function currentSectionLink() {
    var scrollLine = window.pageYOffset + 190;
    var active = null;
    navLinks.forEach(function (link) {
      var target = document.getElementById(link.getAttribute('data-section'));
      if (target && target.offsetTop <= scrollLine) {
        active = link;
      }
    });
    return active;
  }

  function syncNav() {
    if (siteNav) {
      siteNav.classList.toggle('is-scrolled', window.pageYOffset > 24);
    }
    if (navProgress) {
      var scrollable = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.pageYOffset / scrollable)) : 0;
      navProgress.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }
    if (navHovered) return;
    var active = currentSectionLink();
    setActiveLink(active);
    moveNavPill(active);
  }

  if (navCenter) {
    navCenter.addEventListener('mouseenter', function () { navHovered = true; });
    navCenter.addEventListener('mouseleave', function () {
      navHovered = false;
      syncNav();
    });
    navLinks.forEach(function (link) {
      link.addEventListener('mouseenter', function () { moveNavPill(link); });
    });
  }

  /* ===== 5. 平滑滚动与移动端抽屉菜单 ===== */
  function scrollToSection(id) {
    var target = document.getElementById(id);
    if (!target) return;
    var top = target.getBoundingClientRect().top + window.pageYOffset - 72;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  function setMenuOpen(open) {
    body.classList.toggle('show-menu', open);
    if (menuButton) menuButton.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (mobileDrawer) mobileDrawer.setAttribute('aria-hidden', open ? 'false' : 'true');
  }

  if (menuButton) {
    menuButton.addEventListener('click', function (e) {
      e.stopPropagation();
      setMenuOpen(!body.classList.contains('show-menu'));
    });
  }

  document.addEventListener('click', function (e) {
    if (!body.classList.contains('show-menu')) return;
    if (mobileDrawer && mobileDrawer.contains(e.target)) return;
    if (menuButton && menuButton.contains(e.target)) return;
    setMenuOpen(false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && body.classList.contains('show-menu')) {
      setMenuOpen(false);
    }
  });

  navLinks.forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      scrollToSection(link.getAttribute('data-section'));
    });
  });

  document.querySelectorAll('[data-drawer-scroll]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      setMenuOpen(false);
      scrollToSection(link.getAttribute('data-drawer-scroll'));
    });
  });

  if (brandTop) {
    brandTop.addEventListener('click', function (e) {
      e.preventDefault();
      setMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ===== 6. 滚动渐显 ===== */
  var revealItems = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -28px 0px' });

    revealItems.forEach(function (el, idx) {
      if (el.closest('.hero')) {
        el.style.transitionDelay = Math.min(idx * 65, 280) + 'ms';
      }
      observer.observe(el);
    });
  } else {
    revealItems.forEach(function (el) { el.classList.add('is-visible'); });
  }

  var scrollTicking = false;
  window.addEventListener('scroll', function () {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(function () {
      syncNav();
      scrollTicking = false;
    });
  }, { passive: true });

  window.addEventListener('resize', function () {
    if (window.innerWidth > 720 && body.classList.contains('show-menu')) {
      setMenuOpen(false);
    }
    if (!navHovered) syncNav();
  });

  window.addEventListener('load', syncNav);
  syncNav();
})();
