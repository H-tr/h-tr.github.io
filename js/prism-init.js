/**
 * Prism.js code highlighting, loaded by js/blog.js (with css/prism-custom.css)
 * only on pages with <code class="language-*"> blocks.
 *
 * Loads Prism and the grammars the page uses from the CDN, highlights, then
 * attaches a copy button to each block. The button's icon comes from the
 * /media/icons.svg sprite and turns into a check (with the .copy-success
 * class) for a moment after copying.
 */
(function () {
  const PRISM_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0';
  const PRISM_SRI = {
    core: 'sha512-7Z9J3l1+EYfeaPKcGXu3MS/7T+w19WtKQY/n+xzmw4hZhJ9tyYmcUS+4QqAlzhicE5LAfMQSF3iFTK9bQdTxXg==',
    python: 'sha512-AKaNmg8COK0zEbjTdMHJAPJ0z6VeNqvRvH4/d5M4sHJbQQUToMBtodq4HaV4fa+WV2UTfoperElm66c9/8cKmQ==',
    bash: 'sha512-whYhDwtTmlC/NpZlCr6PSsAaLOrfjVg/iXAnC4H/dtiHawpShhT2SlIMbpIhT/IL/NrpdMm+Hq2C13+VKpHTYw==',
    yaml: 'sha512-6O/PZimM3TD1NN3yrazePA4AbZrPcwt1QCGJrVY7WoHDJROZFc9TlBvIKMe+QfqgcslW4lQeBzNJEJvIMC8WhA==',
    json: 'sha512-QXFMVAusM85vUYDaNgcYeU3rzSlc+bTV4JvkfJhjxSHlQEo+ig53BtnGkvFTiNJh8D+wv6uWAQ2vJaVmxe8d3w==',
    lisp: 'sha512-W461RnQzrhSCQQMfEGFKOHbK2DuJTVxrXs2PzctPaxV3A+qPB/TcnMgucSsBNkyccNK8VoENBsAnbf/SuBE71g==',
  };

  // Grammars on top of those in prism.min.js (markup, css, clike, javascript).
  // Only the ones a page uses are fetched, in parallel, so none of them may
  // depend on another (cpp, for one, would need c loaded first).
  const languages = ['python', 'bash', 'yaml', 'json', 'lisp'];

  // Copy and check icons from the /media/icons.svg sprite
  const ICON_VIEWBOX = { copy: '0 0 512 512', check: '0 0 448 512' };

  function setIcon(svg, id) {
    svg.setAttribute('viewBox', ICON_VIEWBOX[id]);
    svg.firstChild.setAttribute('href', '/media/icons.svg#' + id);
  }

  function spriteIcon(id) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.appendChild(document.createElementNS(ns, 'use'));
    setIcon(svg, id);
    return svg;
  }

  function loadScript(src, integrity) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true; // not queued behind KaTeX's ordered scripts (js/blog.js)
      if (integrity) {
        s.integrity = integrity;
        s.crossOrigin = 'anonymous';
        s.referrerPolicy = 'no-referrer';
      }
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  function attachCopyButtons() {
    document.querySelectorAll('pre > code[class*="language-"]').forEach(codeBlock => {
      const pre = codeBlock.parentElement;
      if (!pre.hasAttribute('tabindex')) pre.tabIndex = 0;
      if (pre.parentElement.classList.contains('code-toolbar')) return;

      const wrapper = document.createElement('div');
      wrapper.className = 'code-toolbar';

      const toolbar = document.createElement('div');
      toolbar.className = 'toolbar';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Copy code');
      const icon = spriteIcon('copy');
      btn.appendChild(icon);

      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(codeBlock.textContent);
          setIcon(icon, 'check');
          btn.classList.add('copy-success');
          clearTimeout(btn._resetTimer);
          btn._resetTimer = setTimeout(() => {
            setIcon(icon, 'copy');
            btn.classList.remove('copy-success');
          }, 1600);
        } catch (err) {
          console.error('Copy failed:', err);
        }
      });

      toolbar.appendChild(btn);
      pre.parentNode.insertBefore(wrapper, pre);
      wrapper.appendChild(pre);
      wrapper.appendChild(toolbar);
    });
  }

  // Read by Prism as it loads, so it waits for highlightAll below
  window.Prism = window.Prism || {};
  window.Prism.manual = true;

  const used = languages.filter(l => document.querySelector('.language-' + l));

  (async () => {
    try {
      await loadScript(`${PRISM_CDN}/prism.min.js`, PRISM_SRI.core);
      await Promise.all(used.map(l =>
        loadScript(`${PRISM_CDN}/components/prism-${l}.min.js`, PRISM_SRI[l]).catch(e => console.warn(e.message))
      ));
      Prism.highlightAll();
      attachCopyButtons();
    } catch (err) {
      console.error('Prism init failed:', err);
    }
  })();
})();
