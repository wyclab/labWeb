/**
 * 望云川 · 667667.xyz
 * 《戴森球计划》风真 3D 悬浮戴森球实时渲染引擎 + 全站交互与昼夜主题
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

  /* ===== 2. 《戴森球计划》风格 3D 戴森球实时渲染引擎 ===== */
  (function initDysonSphereProgram() {
    var hero = document.getElementById('hero');
    var stage = document.getElementById('dyson-stage');
    var canvas = document.getElementById('dyson-canvas');
    if (!hero || !stage || !canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var width = 1200;
    var height = 760;
    var dpr = 1;
    var sphereCx = 860;
    var sphereCy = 380;
    var sphereR = 215;
    var fov = 920;

    // 观察视角与拖拽惯性（默认复刻参考图的经典斜切视角：双轨从左下向右上斜穿球体）
    var viewRotX = 0.26;
    var viewRotY = -0.38;
    var viewRollZ = -0.34;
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

    // 3D 旋转工具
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

    function applyCamera(p) {
      var q = rotY(p, viewRotY + hoverTiltY);
      q = rotX(q, viewRotX + hoverTiltX);
      q = rotZ(q, viewRollZ);
      return q;
    }

    function project(cam) {
      var scale = fov / (fov + cam[2]);
      return {
        x: sphereCx + cam[0] * scale,
        y: sphereCy + cam[1] * scale,
        z: cam[2],
        s: scale
      };
    }

    function spherePoint(lat, lon, r) {
      var cl = Math.cos(lat);
      return [r * cl * Math.cos(lon), r * Math.sin(lat), r * cl * Math.sin(lon)];
    }

    // 预生成六边形蜂窝图案（用于正面背光侧戴森壳胞）
    var hexPatternDark = null;
    var hexPatternLight = null;
    function createHexPattern(isDark) {
      var tile = document.createElement('canvas');
      tile.width = 24;
      tile.height = 20.78;
      var tctx = tile.getContext('2d');
      var r = 8;
      var h = r * Math.sqrt(3) * 0.5;
      tctx.strokeStyle = isDark ? 'rgba(110, 196, 255, 0.55)' : 'rgba(147, 210, 255, 0.65)';
      tctx.lineWidth = 1.05;

      function drawHex(cx, cy) {
        tctx.beginPath();
        for (var i = 0; i < 6; i++) {
          var a = (Math.PI / 3) * i;
          var x = cx + r * Math.cos(a);
          var y = cy + r * Math.sin(a);
          if (i === 0) tctx.moveTo(x, y);
          else tctx.lineTo(x, y);
        }
        tctx.closePath();
        tctx.stroke();
      }
      drawHex(0, 0);
      drawHex(24, 0);
      drawHex(12, h);
      drawHex(0, h * 2);
      drawHex(24, h * 2);
      return ctx.createPattern(tile, 'repeat');
    }

    // 背景深空星尘
    var bgStars = [];
    function initBgStars() {
      bgStars = [];
      var count = width < 720 ? 55 : 135;
      for (var i = 0; i < count; i++) {
        bgStars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 0.55 + Math.random() * 1.15,
          alpha: 0.16 + Math.random() * 0.52,
          warm: Math.random() > 0.45,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    // 构建《戴森球计划》经纬节点壳体（16 条经线 × 6 层纬带 + 南北极扇叶极冠）
    var LON_STEPS = 16;
    var LAT_ANGLES = [-1.24, -0.84, -0.44, 0.0, 0.44, 0.84, 1.24];
    var shellCells = [];

    function hash(a, b) {
      var v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return v - Math.floor(v);
    }

    for (var li = 0; li < LAT_ANGLES.length - 1; li++) {
      for (var lj = 0; lj < LON_STEPS; lj++) {
        var h = hash(li + 1, lj + 3);
        var state = 'empty';
        // 复刻参考图：赤道中心留出大片通透视野让恒星炽热闪耀，下方与高纬错落铺设蜂窝板与建造中缺口
        if (li === 4 && (lj === 1 || lj === 2 || lj === 3 || lj === 7 || lj === 8 || lj === 12 || lj === 13)) {
          state = 'complete';
        } else if (li === 4 && (lj === 4 || lj === 9 || lj === 14)) {
          state = 'building';
        } else if (li === 1 && (lj === 2 || lj === 3 || lj === 8 || lj === 9 || lj === 13)) {
          state = 'complete';
        } else if (li === 1 && (lj === 4 || lj === 10)) {
          state = 'building';
        } else if (li === 3 && (lj === 5 || lj === 11)) {
          state = 'building';
        } else if (li === 2 && (lj === 6 || lj === 14)) {
          state = 'building';
        } else if (li === 5 && (lj === 2 || lj === 7 || lj === 11)) {
          state = 'complete';
        } else if (li === 0 && (lj === 1 || lj === 6 || lj === 12)) {
          state = 'complete';
        }

        shellCells.push({
          lat0: LAT_ANGLES[li],
          lat1: LAT_ANGLES[li + 1],
          lon0: (lj / LON_STEPS) * Math.PI * 2,
          lon1: ((lj + 1) / LON_STEPS) * Math.PI * 2,
          state: state,
          progress: 0.46 + h * 0.44,
          arcSeed: h * Math.PI * 2
        });
      }
    }

    // 致密璀璨太阳帆星带（780 颗高密度金白微光太阳帆沿 2 条主星带 + 1 条外环奔流）
    var sailOrbits = [
      { radius: 1.12, tiltX: 1.42, tiltZ: 0.22, speed: 0.0054, spread: 0.011, count: 340, glow: true },
      { radius: 1.48, tiltX: 0.16, tiltZ: -0.05, speed: -0.0042, spread: 0.012, count: 280, glow: true },
      { radius: 1.28, tiltX: -0.78, tiltZ: 0.56, speed: 0.0034, spread: 0.018, count: 160, glow: false }
    ];
    var solarSails = [];
    sailOrbits.forEach(function (orb, oi) {
      for (var k = 0; k < orb.count; k++) {
        solarSails.push({
          orbit: oi,
          angle: (k / orb.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08,
          rOffset: (Math.random() - 0.5) * orb.spread * 2,
          yOffset: (Math.random() - 0.5) * orb.spread * 1.4,
          size: 0.85 + Math.random() * 1.35,
          bright: Math.random() > 0.25,
          twinkle: Math.random() * Math.PI * 2
        });
      }
    });

    // 青蓝色「正在吸收太阳帆」粒子流（向建造中节点汇聚）
    var absorbParticles = [];
    for (var ap = 0; ap < 46; ap++) {
      absorbParticles.push({
        lat: (Math.random() - 0.5) * 2.1,
        lon: Math.random() * Math.PI * 2,
        t: Math.random(),
        speed: 0.008 + Math.random() * 0.012
      });
    }

    function measureLayout() {
      var heroRect = hero.getBoundingClientRect();
      var stageRect = stage.getBoundingClientRect();

      width = Math.max(320, Math.floor(heroRect.width));
      height = Math.max(480, Math.floor(heroRect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 戴森球中心精准对齐右侧 #dyson-stage，向外自由无裁切延展
      sphereCx = (stageRect.left - heroRect.left) + stageRect.width * 0.52;
      sphereCy = (stageRect.top - heroRect.top) + stageRect.height * 0.47;
      var baseDim = Math.min(stageRect.width, stageRect.height);
      sphereR = width <= 720
        ? Math.max(122, baseDim * 0.41)
        : Math.max(175, Math.min(248, baseDim * 0.45));

      hexPatternDark = createHexPattern(true);
      hexPatternLight = createHexPattern(false);
      initBgStars();
    }

    // 绘制《戴森球计划》标志性炽热恒星核 + 水平电影级光晕
    function drawStar(isDark, pulse) {
      var starR = sphereR * 0.145;
      var glowR = sphereR * (0.48 + pulse * 0.03);

      // 1. 电影级水平星芒（Anamorphic Flare）
      var flareW = sphereR * 2.85;
      var flareGrad = ctx.createLinearGradient(sphereCx - flareW, sphereCy, sphereCx + flareW, sphereCy);
      if (isDark) {
        flareGrad.addColorStop(0, 'rgba(255, 190, 60, 0)');
        flareGrad.addColorStop(0.32, 'rgba(255, 196, 70, 0.08)');
        flareGrad.addColorStop(0.5, 'rgba(255, 240, 180, 0.44)');
        flareGrad.addColorStop(0.68, 'rgba(255, 196, 70, 0.08)');
        flareGrad.addColorStop(1, 'rgba(255, 190, 60, 0)');
      } else {
        flareGrad.addColorStop(0, 'rgba(245, 158, 11, 0)');
        flareGrad.addColorStop(0.35, 'rgba(245, 158, 11, 0.07)');
        flareGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.34)');
        flareGrad.addColorStop(0.65, 'rgba(245, 158, 11, 0.07)');
        flareGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      }
      ctx.fillStyle = flareGrad;
      ctx.fillRect(sphereCx - flareW, sphereCy - 2.2, flareW * 2, 4.4);

      // 2. 外层暖金星冕
      var halo = ctx.createRadialGradient(sphereCx, sphereCy, starR * 0.35, sphereCx, sphereCy, glowR);
      if (isDark) {
        halo.addColorStop(0, 'rgba(255, 250, 215, 0.96)');
        halo.addColorStop(0.24, 'rgba(255, 210, 64, 0.66)');
        halo.addColorStop(0.52, 'rgba(245, 140, 20, 0.20)');
        halo.addColorStop(1, 'rgba(245, 120, 10, 0)');
      } else {
        halo.addColorStop(0, 'rgba(255, 252, 224, 0.98)');
        halo.addColorStop(0.26, 'rgba(251, 191, 36, 0.56)');
        halo.addColorStop(0.56, 'rgba(245, 158, 11, 0.16)');
        halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sphereCx, sphereCy, glowR, 0, Math.PI * 2);
      ctx.fill();

      // 3. 紧凑炽白金黄恒星本体
      var core = ctx.createRadialGradient(sphereCx, sphereCy, 0, sphereCx, sphereCy, starR * (1 + pulse * 0.035));
      core.addColorStop(0, '#FFFFFF');
      core.addColorStop(0.45, '#FFF5AD');
      core.addColorStop(0.84, '#FFC824');
      core.addColorStop(1, 'rgba(245, 158, 11, 0.12)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(sphereCx, sphereCy, starR * (1 + pulse * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }

    function renderFrame() {
      ctx.clearRect(0, 0, width, height);
      var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      var pulse = Math.sin(time * 0.05) * 0.5 + 0.5;
      var bobY = reduceMotion ? 0 : Math.sin(time * 0.018) * 6;
      var savedCy = sphereCy;
      sphereCy = savedCy + bobY;

      // 0. 深空微尘星海
      for (var bs = 0; bs < bgStars.length; bs++) {
        var st = bgStars[bs];
        var tw = 0.65 + 0.35 * Math.sin(time * 0.035 + st.phase);
        var a = st.alpha * tw * (isDark ? 0.85 : 0.22);
        ctx.fillStyle = st.warm
          ? (isDark ? 'rgba(255, 224, 172, ' + a.toFixed(3) + ')' : 'rgba(180, 120, 30, ' + a.toFixed(3) + ')')
          : (isDark ? 'rgba(196, 224, 255, ' + a.toFixed(3) + ')' : 'rgba(37, 99, 235, ' + a.toFixed(3) + ')');
        ctx.fillRect(st.x, st.y, st.r, st.r);
      }

      var queue = [];
      var shellSpin = time * 0.0022;

      // 中心恒星入队
      queue.push({
        z: 0,
        draw: function () { drawStar(isDark, pulse); }
      });

      // 1. 戴森壳双面弧形壳胞（弧面细分，背面炽金发光，正面暗钢蓝六边形蜂窝 + 建造中青蓝电弧）
      shellCells.forEach(function (cell) {
        if (cell.state === 'empty') return;
        var l0 = cell.lon0 + shellSpin;
        var l1 = cell.lon1 + shellSpin;
        var actualLon1 = cell.state === 'building' ? l0 + (l1 - l0) * cell.progress : l1;
        var lMid = (l0 + actualLon1) * 0.5;
        var latMid = (cell.lat0 + cell.lat1) * 0.5;

        // 8 点曲面多边形，紧密贴合球面弧度
        var rawPts = [
          spherePoint(cell.lat0, l0, sphereR),
          spherePoint(cell.lat0, lMid, sphereR),
          spherePoint(cell.lat0, actualLon1, sphereR),
          spherePoint(latMid, actualLon1, sphereR),
          spherePoint(cell.lat1, actualLon1, sphereR),
          spherePoint(cell.lat1, lMid, sphereR),
          spherePoint(cell.lat1, l0, sphereR),
          spherePoint(latMid, l0, sphereR)
        ];
        var camPts = rawPts.map(applyCamera);
        var prPts = camPts.map(project);

        var centerCam = applyCamera(spherePoint(latMid, lMid, sphereR));
        var avgZ = centerCam[2];
        var len3 = Math.sqrt(centerCam[0] * centerCam[0] + centerCam[1] * centerCam[1] + centerCam[2] * centerCam[2]) || 1;
        var outNz = centerCam[2] / len3;
        var isInnerLit = outNz > 0.04;

        queue.push({
          z: avgZ,
          draw: function () {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(prPts[0].x, prPts[0].y);
            for (var pi = 1; pi < prPts.length; pi++) {
              ctx.lineTo(prPts[pi].x, prPts[pi].y);
            }
            ctx.closePath();

            if (isInnerLit) {
              // 背面迎光壳胞：炽热金白发光面板 + 暖金微辉光
              var intensity = Math.min(1, 0.65 + outNz * 0.5);
              if (isDark) {
                ctx.shadowColor = 'rgba(255, 224, 130, 0.55)';
                ctx.shadowBlur = 12;
              }
              ctx.fillStyle = isDark
                ? 'rgba(255, 244, 198, ' + (intensity * (cell.state === 'building' ? 0.78 : 0.94)).toFixed(3) + ')'
                : 'rgba(255, 214, 92, ' + (intensity * (cell.state === 'building' ? 0.66 : 0.84)).toFixed(3) + ')';
              ctx.fill();
              ctx.shadowBlur = 0;
              ctx.strokeStyle = isDark
                ? 'rgba(255, 252, 232, 0.92)'
                : 'rgba(217, 119, 6, 0.68)';
              ctx.lineWidth = 0.9;
              ctx.stroke();
            } else {
              // 正面背光壳胞：暗钢蓝太阳能板 + 精密六边形蜂窝网格
              var frontFacing = Math.min(1, 0.55 + Math.abs(outNz) * 0.45);
              ctx.fillStyle = isDark
                ? 'rgba(18, 36, 58, ' + (0.86 * frontFacing).toFixed(3) + ')'
                : 'rgba(25, 52, 92, ' + (0.78 * frontFacing).toFixed(3) + ')';
              ctx.fill();

              ctx.clip();
              if (isDark ? hexPatternDark : hexPatternLight) {
                ctx.fillStyle = isDark ? hexPatternDark : hexPatternLight;
                ctx.fill();
              }
              ctx.restore();

              ctx.beginPath();
              ctx.moveTo(prPts[0].x, prPts[0].y);
              for (var qi = 1; qi < prPts.length; qi++) {
                ctx.lineTo(prPts[qi].x, prPts[qi].y);
              }
              ctx.closePath();
              ctx.strokeStyle = isDark ? 'rgba(220, 182, 108, 0.68)' : 'rgba(166, 118, 36, 0.74)';
              ctx.lineWidth = 1.05;
              ctx.stroke();

              // 建造中边缘：青蓝色太阳帆吸收电弧
              if (cell.state === 'building') {
                var pTop = prPts[2];
                var pMid = prPts[3];
                var pBot = prPts[4];
                var arcPulse = 0.5 + 0.5 * Math.sin(time * 0.14 + cell.arcSeed);
                ctx.beginPath();
                ctx.moveTo(pTop.x, pTop.y);
                ctx.quadraticCurveTo(
                  pMid.x + Math.cos(time * 0.08 + cell.arcSeed) * 16,
                  pMid.y + Math.sin(time * 0.08 + cell.arcSeed) * 16,
                  pBot.x,
                  pBot.y
                );
                ctx.strokeStyle = 'rgba(56, 189, 248, ' + (0.55 + arcPulse * 0.45).toFixed(3) + ')';
                ctx.lineWidth = 1.5;
                ctx.stroke();
              }
              return;
            }
            ctx.restore();
          }
        });
      });

      // 2. 南北极标志性发光扇叶极冠（Polar Clover Crown）
      [-1, 1].forEach(function (poleSign) {
        var poleLat = poleSign * 1.24;
        var capInner = poleSign * 1.46;
        for (var blade = 0; blade < 3; blade++) {
          var b0 = (blade / 3) * Math.PI * 2 + shellSpin * 1.1;
          var b1 = b0 + 1.15;
          var poly = [
            spherePoint(capInner, b0, sphereR),
            spherePoint(poleLat, b0, sphereR),
            spherePoint(poleLat, (b0 + b1) * 0.5, sphereR),
            spherePoint(poleLat, b1, sphereR),
            spherePoint(capInner, b1, sphereR)
          ];
          var cPoly = poly.map(applyCamera);
          var pPoly = cPoly.map(project);
          var pZ = (cPoly[0][2] + cPoly[2][2]) * 0.5;
          queue.push({
            z: pZ,
            draw: function () {
              ctx.beginPath();
              ctx.moveTo(pPoly[0].x, pPoly[0].y);
              for (var idx = 1; idx < pPoly.length; idx++) {
                ctx.lineTo(pPoly[idx].x, pPoly[idx].y);
              }
              ctx.closePath();
              ctx.fillStyle = isDark ? 'rgba(255, 244, 198, 0.88)' : 'rgba(245, 184, 52, 0.78)';
              ctx.fill();
            }
          });
        }
      });

      // 3. 经纬金铜色桁架骨架 + 交点戴森节点环
      // 纬线
      LAT_ANGLES.forEach(function (lat) {
        var segs = LON_STEPS * 2;
        var prev = null;
        for (var j = 0; j <= segs; j++) {
          var lon = (j / segs) * Math.PI * 2 + shellSpin;
          var cam = applyCamera(spherePoint(lat, lon, sphereR));
          var pr = project(cam);
          if (prev) {
            var mz = (prev.cam[2] + cam[2]) * 0.5;
            var alpha = Math.max(0.18, Math.min(0.88, 0.60 - mz / (sphereR * 2.1)));
            (function (a, b, al) {
              queue.push({
                z: mz,
                draw: function () {
                  ctx.beginPath();
                  ctx.moveTo(a.pr.x, a.pr.y);
                  ctx.lineTo(b.pr.x, b.pr.y);
                  ctx.strokeStyle = isDark
                    ? 'rgba(224, 186, 114, ' + al.toFixed(3) + ')'
                    : 'rgba(164, 114, 34, ' + (al * 0.78).toFixed(3) + ')';
                  ctx.lineWidth = 1.15 * b.pr.s;
                  ctx.stroke();
                }
              });
            })(prev, { cam: cam, pr: pr }, alpha);
          }
          // 偶数交点绘制戴森节点小圆环
          if (j < segs && j % 2 === 0) {
            var na = Math.max(0.24, Math.min(0.95, 0.66 - cam[2] / (sphereR * 1.9)));
            (function (np, al) {
              queue.push({
                z: np.cam[2] - 1,
                draw: function () {
                  ctx.beginPath();
                  ctx.arc(np.pr.x, np.pr.y, 2.2 * np.pr.s, 0, Math.PI * 2);
                  ctx.strokeStyle = isDark
                    ? 'rgba(255, 224, 152, ' + al.toFixed(3) + ')'
                    : 'rgba(180, 122, 28, ' + al.toFixed(3) + ')';
                  ctx.lineWidth = 1.0;
                  ctx.stroke();
                }
              });
            })({ cam: cam, pr: pr }, na);
          }
          prev = { cam: cam, pr: pr };
        }
      });

      // 经线
      for (var mj = 0; mj < LON_STEPS; mj++) {
        var mlon = (mj / LON_STEPS) * Math.PI * 2 + shellSpin;
        var prevM = null;
        for (var mi = 0; mi < LAT_ANGLES.length; mi++) {
          var camM = applyCamera(spherePoint(LAT_ANGLES[mi], mlon, sphereR));
          var prM = project(camM);
          if (prevM) {
            var mmz = (prevM.cam[2] + camM[2]) * 0.5;
            var mal = Math.max(0.16, Math.min(0.84, 0.56 - mmz / (sphereR * 2.1)));
            (function (a, b, al) {
              queue.push({
                z: mmz,
                draw: function () {
                  ctx.beginPath();
                  ctx.moveTo(a.pr.x, a.pr.y);
                  ctx.lineTo(b.pr.x, b.pr.y);
                  ctx.strokeStyle = isDark
                    ? 'rgba(218, 178, 108, ' + al.toFixed(3) + ')'
                    : 'rgba(156, 108, 32, ' + (al * 0.72).toFixed(3) + ')';
                  ctx.lineWidth = 1.05 * b.pr.s;
                  ctx.stroke();
                }
              });
            })(prevM, { cam: camM, pr: prM }, mal);
          }
          prevM = { cam: camM, pr: prM };
        }
      }

      // 4. 工业双轨阶梯式赤道桁架巨环（斜穿戴森球正面，向太空两侧延展！）
      var trackR = sphereR * 2.15;
      var trackGap = sphereR * 0.044;
      var trackSegs = 88;
      var trackSpin = -time * 0.0022;
      var prevUp = null;
      var prevDn = null;

      for (var tk = 0; tk <= trackSegs; tk++) {
        var ta = (tk / trackSegs) * Math.PI * 2 + trackSpin;
        var pUp = rotX([Math.cos(ta) * trackR, -trackGap, Math.sin(ta) * trackR], 0.04);
        var pDn = rotX([Math.cos(ta) * trackR, trackGap, Math.sin(ta) * trackR], 0.04);
        var cUp = applyCamera(pUp);
        var cDn = applyCamera(pDn);
        var prUp = project(cUp);
        var prDn = project(cDn);

        if (prevUp && prevDn) {
          var tz = (prevUp.cam[2] + cUp[2]) * 0.5;
          var tAlpha = Math.max(0.12, Math.min(0.95, 0.64 - tz / (sphereR * 2.6)));
          var hasGate = (tk % 6 === 0);

          (function (u0, u1, d0, d1, al, gate) {
            queue.push({
              z: tz,
              draw: function () {
                var railColor = isDark
                  ? 'rgba(238, 198, 126, ' + al.toFixed(3) + ')'
                  : 'rgba(164, 114, 34, ' + (al * 0.82).toFixed(3) + ')';
                // 上下双轨
                ctx.beginPath();
                ctx.moveTo(u0.pr.x, u0.pr.y);
                ctx.lineTo(u1.pr.x, u1.pr.y);
                ctx.moveTo(d0.pr.x, d0.pr.y);
                ctx.lineTo(d1.pr.x, d1.pr.y);
                ctx.strokeStyle = railColor;
                ctx.lineWidth = 1.65 * u1.pr.s;
                ctx.stroke();

                // 阶梯横撑
                ctx.beginPath();
                ctx.moveTo(u1.pr.x, u1.pr.y);
                ctx.lineTo(d1.pr.x, d1.pr.y);
                ctx.strokeStyle = isDark
                  ? 'rgba(210, 170, 102, ' + (al * 0.72).toFixed(3) + ')'
                  : 'rgba(148, 104, 34, ' + (al * 0.65).toFixed(3) + ')';
                ctx.lineWidth = 1.05 * u1.pr.s;
                ctx.stroke();

                // 周期性工业圆形环门节点
                if (gate) {
                  var gx = (u1.pr.x + d1.pr.x) * 0.5;
                  var gy = (u1.pr.y + d1.pr.y) * 0.5;
                  var gr = Math.max(3, Math.hypot(u1.pr.x - d1.pr.x, u1.pr.y - d1.pr.y) * 0.62);
                  ctx.beginPath();
                  ctx.arc(gx, gy, gr, 0, Math.PI * 2);
                  ctx.strokeStyle = railColor;
                  ctx.lineWidth = 1.45;
                  ctx.stroke();
                }
              }
            });
          })(prevUp, { cam: cUp, pr: prUp }, prevDn, { cam: cDn, pr: prDn }, tAlpha, hasGate);
        }
        prevUp = { cam: cUp, pr: prUp };
        prevDn = { cam: cDn, pr: prDn };
      }

      // 轨道上的青蓝能量枢纽站（复刻参考图左侧蓝色发光四翼枢纽）
      var hubAngle = -2.28 + trackSpin;
      var hubCam = applyCamera(rotX([Math.cos(hubAngle) * trackR, 0, Math.sin(hubAngle) * trackR], 0.04));
      var hubPr = project(hubCam);
      queue.push({
        z: hubCam[2] - 4,
        draw: function () {
          var r = 11 * hubPr.s;
          var hGlow = ctx.createRadialGradient(hubPr.x, hubPr.y, r * 0.2, hubPr.x, hubPr.y, r * 2.4);
          hGlow.addColorStop(0, 'rgba(56, 189, 248, 0.95)');
          hGlow.addColorStop(0.4, 'rgba(14, 165, 233, 0.42)');
          hGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
          ctx.fillStyle = hGlow;
          ctx.beginPath();
          ctx.arc(hubPr.x, hubPr.y, r * 2.4, 0, Math.PI * 2);
          ctx.fill();

          // 4 根工业辐射翼片
          ctx.strokeStyle = isDark ? 'rgba(148, 197, 248, 0.85)' : 'rgba(30, 64, 128, 0.85)';
          ctx.lineWidth = 2.0 * hubPr.s;
          for (var f = 0; f < 4; f++) {
            var fa = (f * Math.PI) / 2 + Math.PI / 4;
            ctx.beginPath();
            ctx.moveTo(hubPr.x + Math.cos(fa) * r * 0.7, hubPr.y + Math.sin(fa) * r * 0.7);
            ctx.lineTo(hubPr.x + Math.cos(fa) * r * 1.75, hubPr.y + Math.sin(fa) * r * 1.75);
            ctx.stroke();
          }

          ctx.beginPath();
          ctx.arc(hubPr.x, hubPr.y, r * 0.78, 0, Math.PI * 2);
          ctx.fillStyle = '#0C192C';
          ctx.fill();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(hubPr.x, hubPr.y, r * 0.42, 0, Math.PI * 2);
          ctx.fillStyle = '#E0F2FE';
          ctx.fill();
        }
      });

      // 伊卡洛斯风蓝色高速跃迁尾迹（沿轨道穿梭）
      var shipAng = (time * 0.014) % (Math.PI * 2);
      var shipHead = applyCamera(rotX([Math.cos(shipAng) * (sphereR * 1.12), 0, Math.sin(shipAng) * (sphereR * 1.12)], 0.14));
      var shipTail = applyCamera(rotX([Math.cos(shipAng - 0.18) * (sphereR * 1.12), 0, Math.sin(shipAng - 0.18) * (sphereR * 1.12)], 0.14));
      var sHeadPr = project(shipHead);
      var sTailPr = project(shipTail);
      queue.push({
        z: shipHead[2] - 2,
        draw: function () {
          var sg = ctx.createLinearGradient(sHeadPr.x, sHeadPr.y, sTailPr.x, sTailPr.y);
          sg.addColorStop(0, 'rgba(224, 242, 254, 0.96)');
          sg.addColorStop(0.35, 'rgba(56, 189, 248, 0.85)');
          sg.addColorStop(1, 'rgba(99, 102, 241, 0)');
          ctx.beginPath();
          ctx.moveTo(sHeadPr.x, sHeadPr.y);
          ctx.lineTo(sTailPr.x, sTailPr.y);
          ctx.strokeStyle = sg;
          ctx.lineWidth = 2.8 * sHeadPr.s;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      });

      // 5A. 主太阳帆星带柔和发光底带（还原参考图里璀璨的太阳帆光河质感）
      sailOrbits.forEach(function (orb) {
        if (!orb.glow) return;
        var segs = 64;
        var r = sphereR * orb.radius;
        var prevS = null;
        for (var k = 0; k <= segs; k++) {
          var ang = (k / segs) * Math.PI * 2;
          var pt = [Math.cos(ang) * r, 0, Math.sin(ang) * r];
          pt = rotX(pt, orb.tiltX);
          pt = rotZ(pt, orb.tiltZ);
          var cam = applyCamera(pt);
          var pr = project(cam);
          if (prevS) {
            var mz = (prevS.cam[2] + cam[2]) * 0.5;
            var al = Math.max(0.10, Math.min(0.55, 0.36 - mz / (sphereR * 2.5)));
            (function (a, b, alpha) {
              queue.push({
                z: mz + 1,
                draw: function () {
                  ctx.beginPath();
                  ctx.moveTo(a.pr.x, a.pr.y);
                  ctx.lineTo(b.pr.x, b.pr.y);
                  ctx.strokeStyle = isDark
                    ? 'rgba(255, 224, 150, ' + alpha.toFixed(3) + ')'
                    : 'rgba(217, 138, 22, ' + (alpha * 0.72).toFixed(3) + ')';
                  ctx.lineWidth = 3.2 * b.pr.s;
                  ctx.stroke();
                }
              });
            })(prevS, { cam: cam, pr: pr }, al);
          }
          prevS = { cam: cam, pr: pr };
        }
      });

      // 5B. 780 颗璀璨太阳帆轨道流（致密金白微光星带）
      var speedBoost = isHovering ? 1.55 : 1.0;
      for (var si = 0; si < solarSails.length; si++) {
        var sail = solarSails[si];
        var orb = sailOrbits[sail.orbit];
        if (!reduceMotion) {
          sail.angle += orb.speed * speedBoost;
        }
        var sr = sphereR * (orb.radius + sail.rOffset);
        var sp = [Math.cos(sail.angle) * sr, sail.yOffset * sphereR, Math.sin(sail.angle) * sr];
        sp = rotX(sp, orb.tiltX);
        sp = rotZ(sp, orb.tiltZ);
        var scam = applyCamera(sp);
        var spr = project(scam);
        var twk = 0.65 + 0.35 * Math.sin(time * 0.12 + sail.twinkle);
        var sal = Math.max(0.24, Math.min(1, (0.82 - scam[2] / (sphereR * 2.3)) * twk));

        (function (p, sz, al, bright) {
          queue.push({
            z: p.z,
            draw: function () {
              var s = sz * p.s * 1.18;
              if (bright) {
                ctx.fillStyle = isDark
                  ? 'rgba(255, 250, 224, ' + al.toFixed(3) + ')'
                  : 'rgba(217, 119, 6, ' + (al * 0.92).toFixed(3) + ')';
              } else {
                ctx.fillStyle = isDark
                  ? 'rgba(255, 212, 112, ' + (al * 0.88).toFixed(3) + ')'
                  : 'rgba(180, 108, 22, ' + (al * 0.80).toFixed(3) + ')';
              }
              ctx.fillRect(p.x - s * 0.5, p.y - s * 0.5, s, s);
            }
          });
        })(spr, sail.size, sal, sail.bright);
      }

      // 6. 青蓝色太阳帆吸收粒子流（向球壳汇集）
      for (var ai = 0; ai < absorbParticles.length; ai++) {
        var ap = absorbParticles[ai];
        if (!reduceMotion) {
          ap.t += ap.speed;
          if (ap.t >= 1) ap.t = 0;
        }
        var ar = sphereR * (1.26 - ap.t * 0.26);
        var acam = applyCamera(spherePoint(ap.lat, ap.lon + shellSpin + ap.t * 0.22, ar));
        var apr = project(acam);
        var aal = Math.sin(ap.t * Math.PI) * Math.max(0.2, Math.min(0.95, 0.72 - acam[2] / (sphereR * 2.0)));
        (function (p, al) {
          queue.push({
            z: p.z,
            draw: function () {
              ctx.beginPath();
              ctx.arc(p.x, p.y, 1.45 * p.s, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(56, 189, 248, ' + al.toFixed(3) + ')';
              ctx.fill();
            }
          });
        })(apr, aal);
      }

      // 严格由远到近深度排序渲染（Painter's Algorithm）
      queue.sort(function (a, b) {
        return b.z - a.z;
      });
      for (var q = 0; q < queue.length; q++) {
        queue[q].draw();
      }

      sphereCy = savedCy;
    }

    function animate() {
      if (!document.hidden) {
        if (!reduceMotion) {
          time += 1;
          if (!isDragging) {
            viewRotY += 0.0018 + velY;
            viewRotX += velX;
            velX *= 0.94;
            velY *= 0.94;
            viewRotX = Math.max(-1.15, Math.min(1.15, viewRotX));
          }
          hoverTiltX += (targetHoverX - hoverTiltX) * 0.07;
          hoverTiltY += (targetHoverY - hoverTiltY) * 0.07;
        }
        renderFrame();
      }
      if (!reduceMotion) {
        window.requestAnimationFrame(animate);
      }
    }

    // 在右侧开放舞台支持 360° 拖拽与惯性旋转
    stage.addEventListener('pointerdown', function (e) {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      velX = 0;
      velY = 0;
      stage.classList.add('is-dragging');
      if (stage.setPointerCapture) {
        try { stage.setPointerCapture(e.pointerId); } catch (err) { }
      }
    });

    window.addEventListener('pointermove', function (e) {
      if (isDragging) {
        var dx = e.clientX - lastX;
        var dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        viewRotY += dx * 0.007;
        viewRotX += dy * 0.006;
        velY = dx * 0.0018;
        velX = dy * 0.0014;
      }
    }, { passive: true });

    function endDrag() {
      if (!isDragging) return;
      isDragging = false;
      stage.classList.remove('is-dragging');
    }

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    stage.addEventListener('pointerenter', function () { isHovering = true; });
    stage.addEventListener('pointermove', function (e) {
      if (isDragging || e.pointerType !== 'mouse') return;
      var rect = stage.getBoundingClientRect();
      var nx = (e.clientX - rect.left) / rect.width - 0.5;
      var ny = (e.clientY - rect.top) / rect.height - 0.5;
      targetHoverY = nx * 0.28;
      targetHoverX = -ny * 0.22;
    }, { passive: true });

    stage.addEventListener('pointerleave', function () {
      isHovering = false;
      targetHoverX = 0;
      targetHoverY = 0;
    });

    window.addEventListener('resize', measureLayout);
    window.addEventListener('load', measureLayout);
    measureLayout();

    if (reduceMotion) {
      renderFrame();
    } else {
      animate();
    }
  })();

  /* ===== 3. 卡片光晕追踪 + 3D 微倾斜 ===== */
  document.querySelectorAll('.tilt-card').forEach(function (card) {
    var isLarge = card.classList.contains('showcase-hero-card') || card.classList.contains('gallery-card');
    var maxTilt = isLarge ? 1.8 : 3.4;

    card.addEventListener('pointermove', function (e) {
      var rect = card.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      card.style.setProperty('--mx', x + 'px');
      card.style.setProperty('--my', y + 'px');

      if (!reduceMotion && e.pointerType === 'mouse' && window.innerWidth > 920) {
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
