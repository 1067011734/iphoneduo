(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const links = Array.from(document.querySelectorAll('[data-chapter-link]'));
  const chapters = Array.from(document.querySelectorAll('.chapter'), (section) => ({
    section,
    art: section.querySelector('.chapter-art'),
    gif: section.querySelector('.chapter-gif'),
  }));

  let activeChapter;
  let scrollFrame = 0;
  let artworkDelay = 0;
  const copyDuration = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--text-reveal')
  ) || 560;

  function loadArtwork(chapter) {
    if (reducedMotion.matches || chapter.art.classList.contains('is-visible') || chapter.gif.hasAttribute('src')) {
      return;
    }

    function showPoster() {
      chapter.art.classList.add('is-visible');
    }

    const fallback = window.setTimeout(() => {
      chapter.gif.removeAttribute('src');
      showPoster();
    }, 4500);

    chapter.gif.addEventListener('load', () => {
      window.clearTimeout(fallback);
      chapter.art.classList.add('is-playing', 'is-visible');
    }, { once: true });

    chapter.gif.addEventListener('error', () => {
      window.clearTimeout(fallback);
      showPoster();
    }, { once: true });

    chapter.gif.src = chapter.art.dataset.gif;
  }

  function revealChapter(chapter) {
    window.clearTimeout(artworkDelay);
    if (reducedMotion.matches) return;

    chapter.section.classList.add('has-copy');
    artworkDelay = window.setTimeout(() => loadArtwork(chapter), copyDuration + 70);
  }

  function syncChapter() {
    scrollFrame = 0;
    const midpoint = window.innerHeight * 0.54;
    const chapter = chapters.find(({ section }) => section.getBoundingClientRect().bottom > midpoint)
      || chapters[chapters.length - 1];

    if (!chapter || chapter === activeChapter) return;
    activeChapter = chapter;

    for (const link of links) {
      if (link.hash === '#' + chapter.section.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    revealChapter(chapter);
  }

  function requestSync() {
    if (!scrollFrame) scrollFrame = window.requestAnimationFrame(syncChapter);
  }

  function updateMotionPreference() {
    document.documentElement.classList.toggle('has-motion', !reducedMotion.matches);
    activeChapter = undefined;
    requestSync();
  }

  window.addEventListener('scroll', requestSync, { passive: true });
  window.addEventListener('resize', requestSync);
  window.addEventListener('pageshow', requestSync);
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', updateMotionPreference);
  else if (reducedMotion.addListener) reducedMotion.addListener(updateMotionPreference);

  updateMotionPreference();
})();
