/**
 * Posts and surveys: the table of contents, plus what a page needs only
 * sometimes. Prism comes in for code blocks, KaTeX for math, lazy videos
 * play near the screen, and every article loads the GoatCounter page count.
 * The saved light or dark theme is applied earlier by js/theme.js in <head>.
 */

// Registered first so the TOC is built before math renders (KaTeX then
// renders math in the TOC entries too).
const onDomReady = () => {
  initSpeculationRules();
  initTextTOC();
  initLazyVideos();
  initClips();
  initToggles();
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', onDomReady);
} else {
  onDomReady();
}

function initSpeculationRules() {
  if (!HTMLScriptElement.supports || !HTMLScriptElement.supports('speculationrules')) return;
  if (document.querySelector('script[type="speculationrules"]')) return;
  const script = document.createElement('script');
  script.type = 'speculationrules';
  script.textContent = JSON.stringify({
    prefetch: [{
      where: {
        and: [
          { href_matches: '/*' },
          { not: { href_matches: '/media/*' } },
          { not: { selector_matches: '[download], [data-clip], [target="_blank"]' } },
        ],
      },
      eagerness: 'moderate',
    }],
  });
  document.head.appendChild(script);
}

(() => {
  const KATEX_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.15.3';
  const KATEX_SRI = {
    css: 'sha512-07YhC3P4/vS5HdgGuNAAeIxb5ee//efgRNo5AGdMtqFBUPYOdQG/sDK0Nl5qNq94kdEk/Pvu8pmN4GYUeucUkw==',
    js: 'sha512-aMDiFsrEV3KzAn9EHwyBRS7y1APjZWt/Z/73ukLN2Ca2KcGGzlOQFQSnfOdnEcehpwMaQ8edlDB/0cMX2GsHbg==',
    autoRender: 'sha512-ZA/RPrAo88DlwRnnoNVqKINnQNcWERzRK03PDaA4GIJiVZvGFIWQbdWCsUebMZfkWohnfngsDjXzU6PokO4jGw==',
  };

  // Auto-render takes the first entry whose left delimiter matches, so
  // $...$ renders as display math. Kept as is to match the published posts.
  const MATH_DELIMITERS = [
    { left: '$', right: '$', display: true },
    { left: '\\[', right: '\\]', display: true },
    { left: '\\(', right: '\\)', display: false },
    { left: '$', right: '$', display: false },
  ];
  // Text that auto-render would turn into math, and the elements it skips
  const MATH_TEXT = /\$[^$]*\$|\\\(|\\\[/;
  const NO_MATH = 'script, noscript, style, textarea, pre, code, option';

  // Ordered scripts run in insertion order (auto-render needs katex.min.js)
  function loadScript(src, ordered, integrity) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = !ordered;
      if (integrity) {
        script.integrity = integrity;
        script.crossOrigin = 'anonymous';
        script.referrerPolicy = 'no-referrer';
      }
      script.onload = resolve;
      script.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(script);
    });
  }

  // Placed before the site stylesheets so their rules win (blog.css sizes
  // .katex and sets the code block font)
  function loadCss(href, integrity) {
    return new Promise(resolve => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      if (integrity) {
        link.integrity = integrity;
        link.crossOrigin = 'anonymous';
        link.referrerPolicy = 'no-referrer';
      }
      link.onload = link.onerror = resolve;
      document.head.insertBefore(link, document.head.querySelector('link[rel="stylesheet"]'));
    });
  }

  function hasMath() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (MATH_TEXT.test(node.data) && !node.parentElement.closest(NO_MATH)) return true;
    }
    return false;
  }

  // Math renders once the page has been parsed and the TOC built
  if (hasMath()) {
    const domReady = document.readyState === 'loading'
      ? new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve))
      : Promise.resolve();
    Promise.all([
      loadCss(KATEX_CDN + '/katex.min.css', KATEX_SRI.css),
      loadScript(KATEX_CDN + '/katex.min.js', true, KATEX_SRI.js),
      loadScript(KATEX_CDN + '/contrib/auto-render.min.js', true, KATEX_SRI.autoRender),
      domReady,
    ])
      .then(() => renderMathInElement(document.body, { delimiters: MATH_DELIMITERS, throwOnError: false }))
      .catch(err => console.warn('Math not rendered:', err.message));
  }

  // Code blocks get Prism (js/prism-init.js) and its styles, both requested
  // here to save a round trip. Inserted last, the stylesheet lands first in
  // <head>, ahead of KaTeX's, as before.
  if (document.querySelector('code[class*="language-"], [class*="language-"] code')) {
    loadCss('/css/prism-custom.css');
    loadScript('/js/prism-init.js').catch(err => console.warn(err.message));
  }

  // Page views. GoatCounter itself ignores localhost.
  if (!document.querySelector('script[data-goatcounter]')) {
    const counter = document.createElement('script');
    counter.async = true;
    counter.fetchPriority = 'low';
    counter.src = 'https://gc.zgo.at/count.js';
    counter.dataset.goatcounter = 'https://h-tr.goatcounter.com/count';
    document.head.appendChild(counter);
  }
})();

/**
 * Links marked data-clip play their video in the page's .blog-clip-dock
 * instead of opening it. A clip downloads only when its link is clicked;
 * clicking the same link again, the close button, or Escape stops it.
 */
function initClips() {
  const dock = document.querySelector('.blog-clip-dock');
  const links = document.querySelectorAll('a[data-clip]');
  if (!dock || !links.length) return;
  const video = dock.querySelector('video');
  const title = dock.querySelector('.blog-clip-title');
  let current = null;

  const close = () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    dock.hidden = true;
    if (current) current.removeAttribute('aria-current');
    current = null;
  };

  links.forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    if (link === current) return close();
    if (current) current.removeAttribute('aria-current');
    current = link;
    link.setAttribute('aria-current', 'true');
    title.textContent = `${link.dataset.clip} · ${link.textContent}`;
    video.src = link.href;
    dock.hidden = false;
    video.play().catch(() => {});
  }));

  dock.querySelector('.blog-clip-close').addEventListener('click', close);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !dock.hidden) close();
  });
}

/**
 * Looping videos marked data-lazy (preload="none", no autoplay) play only
 * while near the screen, so they download when the reader gets there.
 * The section pages do the same in js/site.js.
 */
function initLazyVideos() {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const autoVideos = document.querySelectorAll('video[autoplay]');
  const videos = document.querySelectorAll('video[data-lazy]');
  const syncReducedMotion = reduced => {
    if (!reduced) return;
    autoVideos.forEach(video => {
      video.removeAttribute('autoplay');
      if (!video.paused) video.pause();
    });
    videos.forEach(video => {
      if (!video.paused) video.pause();
    });
  };

  syncReducedMotion(reducedMotionQuery.matches);
  reducedMotionQuery.addEventListener('change', event => syncReducedMotion(event.matches));

  if (!videos.length) return;
  const play = video => {
    if (!reducedMotionQuery.matches) video.play().catch(() => {});
  };

  if (!('IntersectionObserver' in window)) {
    videos.forEach(play);
    return;
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ target: video, isIntersecting }) => {
      if (isIntersecting) play(video);
      else if (!video.paused) video.pause();
    });
  }, { rootMargin: '200px 0px' });

  videos.forEach(video => observer.observe(video));
}

/**
 * A button with data-toggle="<id>" shows or hides that element (class
 * .visible) and swaps Show and Hide in its label, as for the vae-dynamics gist.
 */
function initToggles() {
  document.querySelectorAll('button[data-toggle]').forEach(button => {
    const target = document.getElementById(button.dataset.toggle);
    if (!target) return;
    button.addEventListener('click', () => {
      const shown = target.classList.toggle('visible');
      button.textContent = button.textContent.replace(shown ? 'Show' : 'Hide', shown ? 'Hide' : 'Show');
    });
  });
}

/**
 * Text-based TOC with progressive disclosure.
 * Uses CSS scroll-target-group / :target-current where supported (zero scroll
 * listeners), falling back to IntersectionObserver in other browsers.
 */
function initTextTOC() {
  const content = document.querySelector('.blog-post-content');
  if (!content) return;

  const headings = Array.from(content.querySelectorAll('h2, h3'))
    .filter(h => !h.classList.contains('citation-header') && !h.classList.contains('references-header'));
  if (headings.length < 3) return;

  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Create TOC
  const toc = document.createElement('nav');
  toc.className = 'toc';
  toc.setAttribute('aria-label', 'Table of contents');

  const title = document.createElement('div');
  title.className = 'toc-title';
  title.textContent = 'Contents';
  toc.appendChild(title);

  const list = document.createElement('ul');
  list.className = 'toc-list';

  const sections = [];
  const h2Sections = [];
  let currentH2Data = null;

  headings.forEach(function(heading, i) {
    if (!heading.id) heading.id = 'sec-' + i;
    if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;

    const text = heading.textContent.trim();

    const link = document.createElement('a');
    link.href = '#' + heading.id;
    link.className = 'toc-link';
    link.textContent = text;

    const li = document.createElement('li');
    li.appendChild(link);

    if (heading.tagName === 'H2') {
      link.classList.add('toc-h2');
      list.appendChild(li);
      currentH2Data = { li: li, sublist: null, el: heading };
      h2Sections.push(currentH2Data);
    } else {
      link.classList.add('toc-h3');

      if (currentH2Data) {
        if (!currentH2Data.sublist) {
          currentH2Data.sublist = document.createElement('ul');
          currentH2Data.sublist.className = 'toc-sublist';
          currentH2Data.li.appendChild(currentH2Data.sublist);
        }
        currentH2Data.sublist.appendChild(li);
      }
    }

    sections.push({ el: heading, link: link, h2: currentH2Data });

    link.addEventListener('click', function(e) {
      e.preventDefault();
      heading.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', '#' + heading.id);
    });
  });

  toc.appendChild(list);
  document.body.appendChild(toc);

  // Native CSS scrollspy (Chrome 140+, Edge 140+): mirror aria-current on scrollend
  if (typeof CSS !== 'undefined' && CSS.supports('scroll-target-group: auto')) {
    const tocLinks = toc.querySelectorAll('.toc-link');
    const syncAriaCurrent = () => {
      const currentLink = toc.querySelector('.toc-link:target-current');
      tocLinks.forEach(link => {
        if (link === currentLink) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    };
    // Wait for Blink's post-layout :target-current update (one full frame) before mirroring aria-current.
    const scheduleSync = () => requestAnimationFrame(() => requestAnimationFrame(syncAriaCurrent));
    scheduleSync();
    document.addEventListener('scrollend', scheduleSync, { passive: true });
    return;
  }

  // Fallback for Firefox/Safari: IntersectionObserver (no scroll-event reflows)
  const setActive = activeSection => {
    sections.forEach(s => {
      const isActive = s === activeSection;
      s.link.classList.toggle('active', isActive);
      if (isActive) s.link.setAttribute('aria-current', 'true');
      else s.link.removeAttribute('aria-current');
    });
    const activeH2 = activeSection ? activeSection.h2 : null;
    h2Sections.forEach(h2 => {
      if (h2.sublist) h2.sublist.classList.toggle('expanded', h2 === activeH2);
    });
  };

  if ('IntersectionObserver' in window) {
    const byEl = new Map(sections.map((s, idx) => [s.el, idx]));
    const passed = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const idx = byEl.get(entry.target);
        if (idx === undefined) continue;
        if (entry.isIntersecting || entry.boundingClientRect.top <= 150) {
          passed.add(idx);
        } else {
          passed.delete(idx);
        }
      }
      const activeIdx = passed.size ? Math.max(...passed) : 0;
      setActive(sections[activeIdx]);
    }, { rootMargin: '-150px 0px -65% 0px', threshold: 0 });

    sections.forEach(s => observer.observe(s.el));
    setActive(sections[0]);
  } else {
    setActive(sections[0]);
  }
}
