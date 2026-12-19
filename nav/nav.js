/**
 * 望云川 · /nav 极简科技导航页交互脚本（零外部依赖）
 */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  /* ===== 1. 昼夜主题切换（与主站共用 heo-theme-mode） ===== */
  (function initTheme() {
    var STORAGE_KEY = 'heo-theme-mode';
    var DAY_START = 7;
    var NIGHT_START = 19;
    var button = document.getElementById('theme-toggle');
    var label = document.getElementById('theme-label');
    var meta = document.getElementById('theme-color');

    function autoTheme() {
      var h = new Date().getHours();
      return (h >= DAY_START && h < NIGHT_START) ? 'light' : 'dark';
    }

    function getPref() {
      try {
        var v = localStorage.getItem(STORAGE_KEY);
        return (v === 'light' || v === 'dark') ? v : 'auto';
      } catch (e) {
        return 'auto';
      }
    }

    function setPref(v) {
      try {
        if (v === 'auto') {
          localStorage.removeItem(STORAGE_KEY);
        } else {
          localStorage.setItem(STORAGE_KEY, v);
        }
      } catch (e) { }
    }

    function current() {
      var pref = getPref();
      return pref === 'auto' ? autoTheme() : pref;
    }

    function apply() {
      var theme = current();
      var isDark = theme === 'dark';
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.setAttribute('data-theme-mode', getPref());
      if (meta) meta.setAttribute('content', isDark ? '#060A13' : '#F3F6FB');
      if (label) label.textContent = isDark ? '夜' : '昼';
      if (button) {
        button.setAttribute('aria-label', isDark ? '切换为浅色模式（昼）' : '切换为深色模式（夜）');
        button.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      }
    }

    if (button) {
      button.addEventListener('click', function () {
        var next = current() === 'dark' ? 'light' : 'dark';
        setPref(next === autoTheme() ? 'auto' : next);
        apply();
      });
    }

    setInterval(apply, 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) apply();
    });
    apply();
  })();

  /* ===== 2. 实时数字时钟与问候 ===== */
  (function initClock() {
    var topDate = document.getElementById('clock-date');
    var heroTime = document.getElementById('hero-time');
    var heroSub = document.getElementById('hero-sub');
    var weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

    function pad(n) {
      return n < 10 ? '0' + n : '' + n;
    }

    function greeting(hour) {
      if (hour < 6) return 'LATE NIGHT · 静谧时刻';
      if (hour < 12) return 'GOOD MORNING · 开启高效一天';
      if (hour < 18) return 'GOOD AFTERNOON · 专注当下';
      return 'GOOD EVENING · 探索未知边界';
    }

    function update() {
      var now = new Date();
      var hhmm = pad(now.getHours()) + ':' + pad(now.getMinutes());
      var dateStr = (now.getMonth() + 1) + '月' + now.getDate() + '日 · ' + weekdays[now.getDay()];

      if (topDate) topDate.textContent = dateStr;
      if (heroTime) heroTime.textContent = hhmm;
      if (heroSub) heroSub.textContent = greeting(now.getHours());
    }

    update();
    setInterval(update, 1000);
  })();

  /* ===== 3. 搜索引擎路由（默认必应，可切换谷歌） ===== */
  (function initSearch() {
    var ENGINES = {
      bing: {
        name: '必应',
        action: 'https://www.bing.com/search',
        placeholder: '在 必应 中搜索任何内容...'
      },
      google: {
        name: '谷歌',
        action: 'https://www.google.com/search',
        placeholder: '在 谷歌 中搜索任何内容...'
      }
    };

    var currentEngine = 'bing';
    var form = document.getElementById('search-form');
    var input = document.getElementById('search-input');
    var clearBtn = document.getElementById('search-clear');
    var indicator = document.getElementById('engine-indicator');
    var buttons = Array.prototype.slice.call(document.querySelectorAll('.engine-btn[data-engine]'));

    function moveIndicator(activeBtn) {
      if (!indicator || !activeBtn) return;
      indicator.style.width = activeBtn.offsetWidth + 'px';
      indicator.style.transform = 'translateX(' + (activeBtn.offsetLeft - 4) + 'px)';
    }

    function setEngine(key, shouldFocus) {
      if (!ENGINES[key]) return;
      currentEngine = key;
      var config = ENGINES[key];

      if (form) form.setAttribute('action', config.action);
      if (input) input.setAttribute('placeholder', config.placeholder);

      var activeBtn = null;
      buttons.forEach(function (btn) {
        var isTarget = btn.getAttribute('data-engine') === key;
        btn.classList.toggle('is-active', isTarget);
        btn.setAttribute('aria-selected', isTarget ? 'true' : 'false');
        if (isTarget) activeBtn = btn;
      });

      moveIndicator(activeBtn);
      if (shouldFocus && input) input.focus();
    }

    function toggleEngine() {
      setEngine(currentEngine === 'bing' ? 'google' : 'bing', true);
    }

    function syncClearBtn() {
      if (!clearBtn || !input) return;
      clearBtn.hidden = input.value.length === 0;
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setEngine(btn.getAttribute('data-engine'), true);
      });
    });

    if (input) {
      input.addEventListener('input', syncClearBtn);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Tab') {
          e.preventDefault();
          toggleEngine();
        } else if (e.key === 'Escape') {
          if (input.value) {
            input.value = '';
            syncClearBtn();
          } else {
            input.blur();
          }
        }
      });
    }

    if (clearBtn && input) {
      clearBtn.addEventListener('click', function () {
        input.value = '';
        syncClearBtn();
        input.focus();
      });
    }

    if (form && input) {
      form.addEventListener('submit', function (e) {
        var q = input.value.trim();
        if (!q) {
          e.preventDefault();
          input.focus();
          return;
        }
        input.value = q;
      });
    }

    // 全局快捷键：按 / 聚焦搜索
    document.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === '/') {
        e.preventDefault();
        if (input) input.focus();
      }
    });

    // 初始化定位（默认必应）
    setEngine('bing', false);
    syncClearBtn();

    window.addEventListener('resize', function () {
      var activeBtn = document.querySelector('.engine-btn.is-active');
      moveIndicator(activeBtn);
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        var activeBtn = document.querySelector('.engine-btn.is-active');
        moveIndicator(activeBtn);
      });
    }
  })();

  /* ===== 4. 卡片光标高光追踪（Spotlight） ===== */
  (function initSpotlight() {
    if (reduceMotion || coarsePointer) return;
    var cards = Array.prototype.slice.call(document.querySelectorAll('.nav-card'));

    cards.forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
        card.style.setProperty('--my', (e.clientY - rect.top) + 'px');
      });
    });
  })();
})();
