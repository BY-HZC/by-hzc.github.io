(function () {
  var article = document.querySelector('.post-article');
  var content = article ? article.querySelector('.post-content') : null;
  var aside = document.getElementById('post-toc-aside');
  var nav = document.getElementById('post-toc-nav');
  if (!article || !content || !aside || !nav) return;

  var rawHeadings = Array.prototype.slice.call(content.querySelectorAll('h2, h3, h4'));
  var headings = rawHeadings.filter(function (h) {
    return h.textContent && h.textContent.trim().length > 0;
  });
  if (headings.length < 1) return;

  var usedIds = new Set();
  document.querySelectorAll('[id]').forEach(function (el) {
    if (el.id) usedIds.add(el.id);
  });

  var minLevel = 4;
  headings.forEach(function (h) {
    var level = parseInt(h.tagName.charAt(1), 10);
    if (level < minLevel) minLevel = level;
  });

  var fragment = document.createDocumentFragment();
  var items = [];
  var seenHeadingIds = new Set();

  headings.forEach(function (h, idx) {
    var id = h.id ? h.id.trim() : '';
    if (!id || seenHeadingIds.has(id)) {
      var candidate = 'toc-heading-' + idx;
      var suffix = 1;
      while (usedIds.has(candidate)) {
        candidate = 'toc-heading-' + idx + '-' + suffix++;
      }
      id = candidate;
      h.id = id;
    }
    seenHeadingIds.add(id);
    usedIds.add(id);

    var level = parseInt(h.tagName.charAt(1), 10);
    var depth = Math.max(0, Math.min(2, level - minLevel));

    var link = document.createElement('a');
    link.href = '#' + id;
    link.textContent = h.textContent.trim();
    link.className = 'post-toc-link toc-h' + level + ' toc-level-' + depth;
    link.dataset.targetId = id;

    var item = { link: link, target: h };
    link.addEventListener('click', function (e) {
      e.preventDefault();
      lockTarget = item;
      clearLockTimers();
      lockMaxTimer = setTimeout(releaseLock, 1600);
      lockIdleTimer = setTimeout(releaseLock, 260);

      setActive(item, false);
      var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      h.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      if (window.history && window.history.replaceState) {
        try {
          window.history.replaceState(null, '', '#' + encodeURIComponent(id));
        } catch (_) {}
      }
    });

    fragment.appendChild(link);
    items.push(item);
  });

  nav.textContent = '';
  nav.appendChild(fragment);
  aside.hidden = false;
  article.classList.add('has-side-toc');

  var container = article.closest('.post-container');
  if (container) container.classList.add('has-side-toc-container');

  var activeItem = null;
  var lockTarget = null;
  var lockIdleTimer = null;
  var lockMaxTimer = null;
  var ticking = false;

  function clearLockTimers() {
    if (lockIdleTimer) {
      clearTimeout(lockIdleTimer);
      lockIdleTimer = null;
    }
    if (lockMaxTimer) {
      clearTimeout(lockMaxTimer);
      lockMaxTimer = null;
    }
  }

  function releaseLock() {
    clearLockTimers();
    if (lockTarget) {
      lockTarget = null;
      updateActive();
    }
  }

  function keepLinkVisible(linkEl) {
    if (!nav || nav.scrollHeight <= nav.clientHeight) return;
    var navRect = nav.getBoundingClientRect();
    if (navRect.height <= 0) return;
    var linkRect = linkEl.getBoundingClientRect();
    var relTop = linkRect.top - navRect.top;
    var relBottom = linkRect.bottom - navRect.top;
    var margin = 28;
    if (relTop < margin || relBottom > navRect.height - margin) {
      var targetScrollTop = nav.scrollTop + relTop - navRect.height / 2 + linkRect.height / 2;
      var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      nav.scrollTo({
        top: Math.max(0, targetScrollTop),
        behavior: reducedMotion ? 'auto' : 'smooth'
      });
    }
  }

  function setActive(nextItem, autoScrollNav) {
    if (!nextItem || nextItem === activeItem) return;
    if (activeItem) {
      activeItem.link.classList.remove('is-active');
      activeItem.link.removeAttribute('aria-current');
    }
    activeItem = nextItem;
    activeItem.link.classList.add('is-active');
    activeItem.link.setAttribute('aria-current', 'location');
    if (autoScrollNav !== false) {
      keepLinkVisible(activeItem.link);
    }
  }

  function updateActive() {
    ticking = false;
    if (lockTarget) {
      setActive(lockTarget, false);
      return;
    }

    var docHeight = document.documentElement.scrollHeight;
    var viewportBottom = window.scrollY + window.innerHeight;
    if (docHeight > window.innerHeight + 80 && viewportBottom >= docHeight - 24) {
      setActive(items[items.length - 1], true);
      return;
    }

    var threshold = 120;
    var current = items[0];
    for (var i = 0; i < items.length; i++) {
      if (items[i].target.getBoundingClientRect().top <= threshold) {
        current = items[i];
      } else {
        break;
      }
    }
    setActive(current, true);
  }

  function onScroll() {
    if (lockTarget) {
      if (lockIdleTimer) clearTimeout(lockIdleTimer);
      lockIdleTimer = setTimeout(releaseLock, 160);
    }
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateActive);
    }
  }

  function cancelLockOnUserInput() {
    if (lockTarget) {
      clearLockTimers();
      lockTarget = null;
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('scrollend', releaseLock, { passive: true });
  window.addEventListener('wheel', cancelLockOnUserInput, { passive: true });
  window.addEventListener('touchstart', cancelLockOnUserInput, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  window.addEventListener('load', onScroll, { passive: true });
  updateActive();
})();
