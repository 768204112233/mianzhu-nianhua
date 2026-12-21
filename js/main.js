/* =========================================================
   绵竹年画 · 交互脚本（原生 JS，无第三方库）
   1 汉堡菜单   2 回到顶部   3 作品灯箱
   4 预约表单   5 页脚年份
   ========================================================= */
(function () {
  "use strict";

  /* ---------- 1 汉堡菜单 ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".nav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    // 点击导航项后收起
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A" && window.innerWidth <= 768) {
        nav.classList.remove("open");
        toggle.classList.remove("open");
      }
    });
  }

  /* ---------- 2 回到顶部 ---------- */
  var toTop = document.querySelector(".to-top");

  if (toTop) {
    var onScroll = function () {
      if (window.pageYOffset > 480) {
        toTop.classList.add("on");
      } else {
        toTop.classList.remove("on");
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* ---------- 3 音频播放条（长廊看画配乐 + 工艺页作坊配乐） ---------- */
  var audioPlayers = [];
  var playerList = document.querySelectorAll("[data-bgm-player]");

  var clockText = function (t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60);
    var s = Math.floor(t % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  };

  var buildPlayer = function (box) {
    var audio = box.querySelector("audio");
    var btn = box.querySelector(".ca-btn");
    var bar = box.querySelector(".ca-bar");
    var fill = box.querySelector(".ca-fill");
    var time = box.querySelector(".ca-time");
    if (!audio || !btn) return null;

    var fadeTimer = null;
    var label = btn.getAttribute("aria-label") || "播放";
    var labelOn = label.replace("播放", "暂停");

    var paint = function () {
      var dur = audio.duration || 0;
      var cur = audio.currentTime || 0;
      if (fill) fill.style.width = (dur ? (cur / dur) * 100 : 0) + "%";
      if (time) time.textContent = clockText(cur) + " / " + clockText(dur);
      box.classList.toggle("playing", !audio.paused);
      btn.setAttribute("aria-label", audio.paused ? label : labelOn);
    };

    // fade 为真时从近乎无声淡入（打开大图用），否则直接按设定音量播
    var start = function (fade) {
      if (fadeTimer) {
        clearInterval(fadeTimer);
        fadeTimer = null;
      }

      if (fade) {
        audio.volume = 0.02;
      } else {
        // 长廊配乐当背景乐，手动播放也压低；工艺页按正常音量
        audio.volume = audio.id === "gallery-bgm" ? 0.35 : 0.8;
      }

      var playing = audio.play();
      if (playing && playing.catch) playing.catch(function () {});

      if (fade) {
        fadeTimer = setInterval(function () {
          if (audio.volume < 0.34) {
            audio.volume = Math.min(0.35, audio.volume + 0.03);
          } else {
            clearInterval(fadeTimer);
            fadeTimer = null;
          }
        }, 120);
      }

      paint();
    };

    var stop = function () {
      if (fadeTimer) {
        clearInterval(fadeTimer);
        fadeTimer = null;
      }
      audio.pause();
      paint();
    };

    btn.addEventListener("click", function () {
      if (audio.paused) start(false);
      else stop();
    });

    audio.addEventListener("timeupdate", paint);
    audio.addEventListener("loadedmetadata", paint);
    audio.addEventListener("play", paint);
    audio.addEventListener("pause", paint);

    if (bar) {
      bar.addEventListener("click", function (e) {
        if (!audio.duration) return;
        var rect = bar.getBoundingClientRect();
        var ratio = (e.clientX - rect.left) / rect.width;
        ratio = Math.max(0, Math.min(1, ratio));
        audio.currentTime = ratio * audio.duration;
        paint();
      });
    }

    paint();
    return { audio: audio, start: start, stop: stop, paint: paint };
  };

  Array.prototype.forEach.call(playerList, function (box) {
    var api = buildPlayer(box);
    if (api) audioPlayers.push(api);
  });

  var findPlayer = function (id) {
    for (var i = 0; i < audioPlayers.length; i++) {
      if (audioPlayers[i].audio.id === id) return audioPlayers[i];
    }
    return null;
  };

  /* ---------- 3.1 作品灯箱 ---------- */
  var works = document.querySelectorAll(".work");
  var lightbox = document.querySelector(".lightbox");

  if (works.length && lightbox) {
    var lbImg = lightbox.querySelector("img");
    var lbCap = lightbox.querySelector(".lightbox-cap");

    // 看画配乐改由 3.6 统一管：进长廊就响，离开长廊即停，灯箱开关不再插手

    works.forEach(function (work) {
      work.addEventListener("click", function () {
        var img = work.querySelector("img");
        var title = work.querySelector("h3");
        if (!img) return;
        lbImg.src = img.src;
        lbImg.alt = img.alt;
        lbCap.textContent = title ? title.textContent : "";
        lightbox.classList.add("on");
        document.body.style.overflow = "hidden";
      });
    });

    var closeBox = function () {
      lightbox.classList.remove("on");
      document.body.style.overflow = "";
    };

    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox || e.target.classList.contains("lightbox-close")) {
        closeBox();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeBox();
    });
  }

  /* ---------- 3.5 年画长廊：拖动 / 按钮 / 方向键 / 计数 ---------- */
  var track = document.querySelector("[data-track]");

  if (track) {
    var panes = track.querySelectorAll(".pane");
    var idxEl = document.querySelector("[data-idx]");
    var totalEl = document.querySelector("[data-total]");
    var prevBtn = document.querySelector(".cbtn.prev");
    var nextBtn = document.querySelector(".cbtn.next");
    var dragMoved = false;

    var pad = function (n) {
      return (n < 10 ? "0" : "") + n;
    };

    var step = function () {
      if (!panes.length) return 320;
      var gap = parseFloat(window.getComputedStyle(track).columnGap) || 26;
      return panes[0].getBoundingClientRect().width + gap;
    };

    var lockIdx = -1;      /* 末两幅滑不到最左时，用锁定值显示点进来的那一幅 */
    var lockLeft = -1;
    var userScrolled = false;

    var sync = function () {
      var max = track.scrollWidth - track.clientWidth;
      var i = Math.min(panes.length - 1, Math.max(0, Math.round(track.scrollLeft / step())));
      if (!userScrolled && lockIdx >= 0) {
        i = lockIdx;
      } else {
        lockIdx = -1;
      }
      if (idxEl) idxEl.textContent = pad(i + 1);
      if (prevBtn) prevBtn.disabled = track.scrollLeft <= 4;
      if (nextBtn) nextBtn.disabled = track.scrollLeft >= max - 4;
    };

    if (totalEl) totalEl.textContent = panes.length;

    /* 一屏正好三幅：按轨道真实可视宽精算卡宽，第四幅不再从右边露一条 */
    var fitPanes = function () {
      var cs = window.getComputedStyle(track);
      var padL = parseFloat(cs.paddingLeft) || 0;
      var padR = parseFloat(cs.paddingRight) || 0;
      var gap = parseFloat(cs.columnGap) || 26;
      var three = window.innerWidth > 960;
      /* 三张正好铺满一屏：右边不再预留内边距，第四张从屏幕外开始，不会露一条边 */
      var w = three ? (track.clientWidth - padL - gap * 2) / 3 : 0;
      if (three && w < 230) three = false;
      Array.prototype.forEach.call(panes, function (p) {
        p.style.width = three ? w.toFixed(2) + "px" : "";
      });
      track.style.scrollPaddingLeft = padL + "px";
    };

    fitPanes();
    window.addEventListener("resize", function () {
      fitPanes();
      sync();
    });

    // 从某一幅的详情页点「回到九个故事」回来时，停在那幅上；否则打开就停在第一幅
    var alignCorridor = function () {
      var sec = track.closest("section") || track;
      var top = sec.getBoundingClientRect().top + window.pageYOffset - 8;
      var html = document.documentElement;
      var old = html.style.scrollBehavior;
      /* 全站 html 是 scroll-behavior:smooth，这里必须瞬时跳，否则每次都从半路重来 */
      html.style.scrollBehavior = "auto";
      window.scrollTo(0, Math.max(0, top));
      html.style.scrollBehavior = old;
    };

    /* 图片陆续加载会让页面高度变化，短时间内反复把长廊顶对齐，用户一动就停手 */
    var holdScroll = function () {
      var until = Date.now() + 1600;
      var tick = function () {
        if (userScrolled || Date.now() > until) return;
        alignCorridor();
        window.setTimeout(tick, 80);
      };
      tick();
      Array.prototype.forEach.call(document.images, function (im) {
        if (!im.complete) {
          im.addEventListener("load", function () {
            if (!userScrolled) alignCorridor();
          }, { once: true });
        }
      });
    };

    var goToPane = function (i) {
      if (i < 0 || i > panes.length - 1) return false;
      var cs = window.getComputedStyle(track);
      var gap = parseFloat(cs.columnGap) || 26;
      var w = panes[0].getBoundingClientRect().width || 0;
      userScrolled = false;
      track.style.scrollBehavior = "auto";
      track.scrollLeft = Math.max(0, i * (w + gap));
      track.style.scrollBehavior = "";
      lockIdx = i;
      lockLeft = track.scrollLeft;
      sync();
      holdScroll();
      return true;
    };

    /* 详情页回来用 ?p=08 这种查询串，避开浏览器对 #pane-0X 的原生锚点滚动；旧链接仍兼容 */
    var wantedPane = function () {
      var m = /[?&]p=(\d{1,2})/.exec(window.location.search);
      if (m) return parseInt(m[1], 10) - 1;
      var hash = window.location.hash;
      if (hash && hash.indexOf("#pane-") === 0) {
        var hit = document.getElementById(hash.slice(1));
        if (hit) return Array.prototype.indexOf.call(panes, hit);
      }
      return -1;
    };

    ["wheel", "pointerdown", "touchstart", "keydown"].forEach(function (ev) {
      track.addEventListener(ev, function () {
        userScrolled = true;
      }, { passive: true });
      window.addEventListener(ev, function () {
        userScrolled = true;
      }, { passive: true });
    });

    track.scrollLeft = 0;
    window.addEventListener("load", function () {
      fitPanes();
      if (!goToPane(wantedPane())) {
        track.scrollLeft = 0;
        sync();
      }
    });

    sync();

    track.addEventListener("scroll", function () {
      window.requestAnimationFrame(sync);
    }, { passive: true });

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        track.scrollBy({ left: step(), behavior: "smooth" });
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        track.scrollBy({ left: -step(), behavior: "smooth" });
      });
    }

    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        track.scrollBy({ left: e.key === "ArrowRight" ? step() : -step(), behavior: "smooth" });
      }
    });

    // 鼠标拖动横向滚动
    var startX = 0;
    var startLeft = 0;
    var dragging = false;

    track.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "touch") return;
      dragging = true;
      dragMoved = false;
      startX = e.clientX;
      startLeft = track.scrollLeft;
      track.classList.add("dragging");
      track.setPointerCapture(e.pointerId);
    });

    track.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 6) dragMoved = true;
      track.scrollLeft = startLeft - dx;
    });

    var endDrag = function (e) {
      if (!dragging) return;
      dragging = false;
      track.classList.remove("dragging");
      if (track.hasPointerCapture && track.hasPointerCapture(e.pointerId)) {
        track.releasePointerCapture(e.pointerId);
      }
      // 拖动结束吸附到最近一幅
      var target = Math.round(track.scrollLeft / step());
      track.scrollTo({ left: target * step(), behavior: "smooth" });
      window.setTimeout(sync, 320);
    };

    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);

    // 拖动后不要误触发灯箱
    track.addEventListener("click", function (e) {
      if (dragMoved) {
        e.preventDefault();
        e.stopPropagation();
        dragMoved = false;
      }
    }, true);

    window.addEventListener("resize", sync);
  }

  /* ---------- 3.6 看画配乐：不显示播放器，进长廊自动响起，划走即停 ---------- */
  var bgmEl = document.getElementById("gallery-bgm");

  if (bgmEl) {
    var bgmSection = document.querySelector(".corridor");
    var bgmWanted = false;        // 当前位置该不该有音乐
    var bgmVolume = 0.35;

    var bgmPlay = function () {
      if (bgmEl.paused === false) return;
      bgmEl.volume = bgmVolume;
      var p = bgmEl.play();
      if (p && p.catch) p.catch(function () {});
    };

    var bgmPause = function () {
      if (bgmEl.paused) return;
      bgmEl.pause();
    };

    var bgmSync = function () {
      if (bgmWanted) bgmPlay();
      else bgmPause();
    };

    // 长廊这一屏露出来才响，往下滚到别的版块就停
    var bgmCheck = function () {
      if (!bgmSection) {
        bgmWanted = true;
      } else {
        var r = bgmSection.getBoundingClientRect();
        var vh = window.innerHeight || 800;
        var seen = Math.min(r.bottom, vh) - Math.max(r.top, 0);
        bgmWanted = seen > Math.min(vh * 0.4, 360);
      }
      bgmSync();
    };

    window.addEventListener("scroll", bgmCheck, { passive: true });
    window.addEventListener("resize", bgmCheck);
    window.addEventListener("load", bgmCheck);
    bgmCheck();

    // 浏览器拦自动播放时，用户第一次动手（点/按键/滚轮）后再补上
    var unlockBgm = function () {
      if (bgmWanted) bgmPlay();
    };
    document.addEventListener("pointerdown", unlockBgm);
    document.addEventListener("keydown", unlockBgm);
    document.addEventListener("wheel", unlockBgm, { passive: true });

    // 切到别的标签页就别在后台响
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) bgmPause();
      else bgmSync();
    });
  }

  /* ---------- 4 预约表单 ---------- */
  var form = document.querySelector("#booking");

  if (form) {
    var msg = form.querySelector(".form-msg");
    var btn = form.querySelector("button[type=submit]");
    var date = form.querySelector("#date");
    var tel = form.querySelector("#tel");

    // 到访日期不能选今天之前
    var today = new Date();
    var todayStr = today.getFullYear() + "-" +
      String(today.getMonth() + 1).padStart(2, "0") + "-" +
      String(today.getDate()).padStart(2, "0");
    date.min = todayStr;

    // 手机号只保留数字，最多 11 位
    tel.addEventListener("input", function () {
      tel.value = tel.value.replace(/\D/g, "").slice(0, 11);
    });

    var show = function (text, isErr) {
      msg.textContent = text;
      msg.classList.toggle("err", !!isErr);
      msg.classList.add("on");
    };

    var markInvalid = function (el) {
      el.classList.add("invalid");
      var clear = function () { el.classList.remove("invalid"); };
      el.addEventListener("input", clear);
      el.addEventListener("change", clear);
    };

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var name = form.querySelector("#name");
      var people = form.querySelector("#people");

      // 清掉上一次的错误标记
      [name, tel, date, people].forEach(function (el) { el.classList.remove("invalid"); });

      if (!name.value.trim()) {
        show("请填写联系人姓名。", true);
        markInvalid(name);
        name.focus();
        return;
      }

      if (!/^1[3-9]\d{9}$/.test(tel.value.trim())) {
        show("请填写 11 位手机号，方便我们回电确认。", true);
        markInvalid(tel);
        tel.focus();
        return;
      }

      if (!date.value) {
        show("请选择希望到访的日期。", true);
        markInvalid(date);
        date.focus();
        return;
      }

      if (!people.value) {
        show("请选择参加人数。", true);
        markInvalid(people);
        people.focus();
        return;
      }

      show("已收到，" + name.value.trim() + "。", false);
      btn.disabled = true;
      btn.textContent = "已提交";
      form.reset();
      setTimeout(function () {
        btn.disabled = false;
        btn.textContent = "提交预约";
      }, 2600);
    });
  }

  /* ---------- 5 首屏轮播 ---------- */
  var slider = document.querySelector("[data-slider]");

  if (slider) {
    var slides = slider.querySelectorAll("[data-slide]");
    var dots = slider.querySelectorAll("[data-sl-dots] button");
    var idx = 0;
    var timer = null;

    var go = function (n) {
      idx = (n + slides.length) % slides.length;
      slides.forEach(function (s, i) {
        s.classList.toggle("on", i === idx);
      });
      dots.forEach(function (d, i) {
        d.classList.toggle("on", i === idx);
      });
    };

    var stop = function () {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    var start = function () {
      stop();
      if (slides.length > 1) {
        timer = setInterval(function () {
          go(idx + 1);
        }, 6000);
      }
    };

    var prevBtn = slider.querySelector("[data-sl-prev]");
    var nextBtn = slider.querySelector("[data-sl-next]");

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        go(idx - 1);
        start();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        go(idx + 1);
        start();
      });
    }
    dots.forEach(function (d, i) {
      d.addEventListener("click", function () {
        go(i);
        start();
      });
    });

    // 鼠标移入暂停，移出继续
    slider.addEventListener("mouseenter", stop);
    slider.addEventListener("mouseleave", start);

    // 键盘左右键切换
    document.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") {
        go(idx - 1);
        start();
      } else if (e.key === "ArrowRight") {
        go(idx + 1);
        start();
      }
    });

    // 触摸滑动
    var touchX = 0;
    slider.addEventListener("touchstart", function (e) {
      touchX = e.touches[0].clientX;
      stop();
    }, { passive: true });

    slider.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 46) {
        go(dx > 0 ? idx - 1 : idx + 1);
      }
      start();
    });

    go(0);
    start();
  }

  /* ---------- 6 选项卡 ---------- */
  var tabs = document.querySelector("[data-tabs]");

  if (tabs) {
    var tabBtns = tabs.querySelectorAll("[data-tab]");
    var tabPanels = tabs.querySelectorAll(".tab-panel");

    tabBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-tab");

        tabBtns.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("on", on);
          b.setAttribute("aria-selected", on ? "true" : "false");
        });

        tabPanels.forEach(function (p) {
          p.classList.toggle("on", p.id === id);
        });
      });
    });
  }

  /* ---------- 7 登录 / 注册切换与校验 ---------- */
  var authTabs = document.querySelector("[data-auth-tabs]");

  if (authTabs) {
    var authBtns = authTabs.querySelectorAll("[data-auth]");

    var showAuth = function (which) {
      authBtns.forEach(function (b) {
        b.classList.toggle("on", b.getAttribute("data-auth") === which);
      });
      document.querySelectorAll(".auth-form").forEach(function (f) {
        f.classList.toggle("on", f.id === which);
      });
    };

    authBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        showAuth(b.getAttribute("data-auth"));
      });
    });

    document.querySelectorAll("[data-goto]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        showAuth(a.getAttribute("data-goto"));
      });
    });

    var mailRe = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
    var loginForm = document.querySelector("#login");
    var regForm = document.querySelector("#reg");

    if (loginForm) {
      loginForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var em = loginForm.querySelector("#login-email");
        var pw = loginForm.querySelector("#login-pass");

        if (!mailRe.test(em.value.trim())) {
          alert("请输入正确的邮箱地址。");
          em.focus();
          return;
        }
        if (pw.value.length < 6) {
          alert("密码至少 6 位。");
          pw.focus();
          return;
        }
        alert("登录成功。这是课程作业演示，未连接真实后台。");
      });
    }

    if (regForm) {
      regForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var nm = regForm.querySelector("#reg-name");
        var em = regForm.querySelector("#reg-email");
        var tel = regForm.querySelector("#reg-tel");
        var p1 = regForm.querySelector("#reg-pass");
        var p2 = regForm.querySelector("#reg-pass2");

        if (!nm.value.trim()) {
          alert("请填写昵称。");
          nm.focus();
          return;
        }
        if (!mailRe.test(em.value.trim())) {
          alert("请输入正确的邮箱地址。");
          em.focus();
          return;
        }
        if (!/^1[3-9]\d{9}$/.test(tel.value.trim())) {
          alert("请输入 11 位手机号。");
          tel.focus();
          return;
        }
        if (p1.value.length < 6) {
          alert("密码至少 6 位。");
          p1.focus();
          return;
        }
        if (p1.value !== p2.value) {
          alert("两次输入的密码不一致。");
          p2.focus();
          return;
        }
        alert("注册成功。这是课程作业演示，未连接真实后台。");
        showAuth("login");
      });
    }
  }

  /* ---------- 8 移动端下拉导航 ---------- */
  document.querySelectorAll(".nav-item > a").forEach(function (link) {
    link.addEventListener("click", function (e) {
      if (window.innerWidth > 768) return;

      var item = link.parentNode;
      if (!item.classList.contains("open")) {
        e.preventDefault();
        document.querySelectorAll(".nav-item.open").forEach(function (x) {
          x.classList.remove("open");
        });
        item.classList.add("open");
      }
    });
  });

  /* ---------- 10 音频只响一遍：播完归位暂停，要听再自己点 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll("audio[data-once]"), function (a) {
    a.removeAttribute("loop");
    a.addEventListener("ended", function () {
      a.currentTime = 0;
      a.pause();
    });
  });

  /* ---------- 11 从作品页「回到九个故事」回来：被点的那张卡亮一下 ---------- */
  var storyHit = /[?&]story=(\d{1,2})/.exec(window.location.search) || /^#story-(\d{1,2})$/.exec(window.location.hash);
  if (storyHit) {
    var hid = "story-" + (storyHit[1].length < 2 ? "0" + storyHit[1] : storyHit[1]);
    var hitCard = document.getElementById(hid);
    if (hitCard) {
      hitCard.classList.add("is-hit");
      var dropHit = function () {
        hitCard.classList.remove("is-hit");
      };
      /* 亮着直到用户自己动一下，免得回来之后找不到停在哪张 */
      window.addEventListener("wheel", dropHit, { once: true, passive: true });
      window.addEventListener("touchstart", dropHit, { once: true, passive: true });
      /* 页面图片加载完再把卡片拉到视口正中，避免原生锚点按加载前的布局停在偏上位置 */
      var land = function () {
        hitCard.scrollIntoView({ block: "center", behavior: "auto" });
      };
      if (document.readyState === "complete") {
        land();
      } else {
        window.addEventListener("load", land);
      }
    }
  }

  /* ---------- 9 页脚年份 ---------- */
  var year = document.querySelector("[data-year]");
  if (year) {
    year.textContent = new Date().getFullYear();
  }

  /* ---------- 10 视频占位：源缺失时显示占位提示 ---------- */
  document.querySelectorAll(".film-frame").forEach(function (frame) {
    var video = frame.querySelector("video");
    var ph = frame.querySelector(".film-placeholder");
    if (!video || !ph) return;
    var show = function () { video.style.display = "none"; ph.style.display = "flex"; };
    video.addEventListener("error", show);
    video.addEventListener("stalled", show);
    video.querySelectorAll("source").forEach(function (s) {
      s.addEventListener("error", show);
    });
    if (video.error && video.error.code) show();
  });
})();