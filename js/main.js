/**
 * 望云川 · 667667.xyz
 * 667667 3D 悬浮铭牌光影交互与全站昼夜主题系统（零外部依赖）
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

  /* ===== 2. 纯 3D 浮空文字 667667.xyz（弹簧阻尼 3D 倾斜 + 动态金属流光 + 点击复制） ===== */
  (function initFloatingWordmark() {
    var hero = document.getElementById('hero');
    var wm = document.getElementById('wordmark-3d');
    var toast = document.getElementById('wm-toast');
    if (!hero || !wm) return;

    var REST_RX = 10;
    var REST_RY = -14;
    var targetRx = REST_RX, targetRy = REST_RY;
    var currentRx = REST_RX, currentRy = REST_RY;
    var targetBpX = 42, targetBpY = 50;
    var currentBpX = 42, currentBpY = 50;
    var running = false;

    function tick() {
      currentRx += (targetRx - currentRx) * 0.095;
      currentRy += (targetRy - currentRy) * 0.095;
      currentBpX += (targetBpX - currentBpX) * 0.1;
      currentBpY += (targetBpY - currentBpY) * 0.1;

      wm.style.setProperty('--rx', currentRx.toFixed(2) + 'deg');
      wm.style.setProperty('--ry', currentRy.toFixed(2) + 'deg');
      wm.style.setProperty('--bp-x', currentBpX.toFixed(1) + '%');
      wm.style.setProperty('--bp-y', currentBpY.toFixed(1) + '%');
      wm.style.setProperty('--sx', (-currentRy * 0.95).toFixed(1) + 'px');

      var moving =
        Math.abs(targetRx - currentRx) > 0.02 ||
        Math.abs(targetRy - currentRy) > 0.02 ||
        Math.abs(targetBpX - currentBpX) > 0.1;

      if (moving) {
        window.requestAnimationFrame(tick);
      } else {
        running = false;
      }
    }

    function kick() {
      if (reduceMotion || !isDesktopPointerDevice()) return;
      if (!running) {
        running = true;
        window.requestAnimationFrame(tick);
      }
    }

    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || !isDesktopPointerDevice()) return;
      var rect = wm.getBoundingClientRect();
      if (!rect.width) return;
      var cx = rect.left + rect.width * 0.5;
      var cy = rect.top + rect.height * 0.5;
      var nx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width * 1.15)));
      var ny = Math.max(-1, Math.min(1, (e.clientY - cy) / (rect.height * 2.2)));

      targetRy = nx * 24;
      targetRx = -ny * 18;
      targetBpX = 50 - nx * 45;
      targetBpY = 50 - ny * 35;
      kick();
    }, { passive: true });

    hero.addEventListener('pointerleave', function () {
      targetRx = REST_RX;
      targetRy = REST_RY;
      targetBpX = 42;
      targetBpY = 50;
      kick();
    });

    var toastTimer = null;
    function copyDomain() {
      var text = 'https://667667.xyz';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function () { });
      }
      if (toast) {
        toast.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
          toast.classList.remove('is-visible');
        }, 1800);
      }
    }

    wm.addEventListener('click', copyDomain);
    wm.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        copyDomain();
      }
    });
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

  /* ===== 4. 悬浮胶囊导航滑动指示器 + 滚动进度光轨（缓存几何，杜绝滚动重排） ===== */
  var navHovered = false;
  var sectionPositions = [];
  var scrollableHeight = 1;

  function cacheLayoutMetrics() {
    scrollableHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    sectionPositions = navLinks.map(function (link) {
      var target = document.getElementById(link.getAttribute('data-section'));
      return {
        link: link,
        top: target ? target.offsetTop : Infinity
      };
    });
  }

  function moveNavPill(item) {
    if (!navPill || !navCenter || window.innerWidth <= 720) return;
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
    for (var i = 0; i < sectionPositions.length; i++) {
      if (sectionPositions[i].top <= scrollLine) {
        active = sectionPositions[i].link;
      }
    }
    return active;
  }

  var lastActiveLink = null;
  function syncNav() {
    var y = window.pageYOffset;
    if (siteNav) {
      siteNav.classList.toggle('is-scrolled', y > 24);
    }
    if (navProgress) {
      var ratio = Math.min(1, Math.max(0, y / scrollableHeight));
      navProgress.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }
    if (navHovered || window.innerWidth <= 720) return;
    var active = currentSectionLink();
    if (active !== lastActiveLink) {
      lastActiveLink = active;
      setActiveLink(active);
      moveNavPill(active);
    }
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

  document.querySelectorAll('[data-scroll-to]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      scrollToSection(link.getAttribute('data-scroll-to'));
    });
  });

  if (brandTop) {
    brandTop.addEventListener('click', function (e) {
      e.preventDefault();
      setMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ===== 6. 滚动渐显（移动端直接全显零延迟，桌面端提前 140px 预触发） ===== */
  var revealItems = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if (!isDesktopPointerDevice() || reduceMotion || !('IntersectionObserver' in window)) {
    revealItems.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.01, rootMargin: '0px 0px 140px 0px' });

    revealItems.forEach(function (el, idx) {
      if (el.closest('.hero')) {
        el.style.transitionDelay = Math.min(idx * 45, 180) + 'ms';
      }
      observer.observe(el);
    });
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
    cacheLayoutMetrics();
    lastActiveLink = null;
    if (!navHovered) syncNav();
  });

  window.addEventListener('load', function () {
    cacheLayoutMetrics();
    lastActiveLink = null;
    syncNav();
  });
  cacheLayoutMetrics();
  syncNav();
})();
