const PHOTO_COUNT = 12;

// Replace these filenames with your real photos, keeping the same names or updating the paths.
const photos = Array.from({ length: PHOTO_COUNT }, (_, index) => {
  const number = String(index + 1).padStart(2, '0');
  return {
    src: `./images/memory-${number}.jpg`,
    title: [
      'A beautiful beginning', 'Little things, big feelings', 'A day to remember',
      'The warmth of being together', 'Our favourite moments', 'A little happiness',
      'Under the same sky', 'The moments between', 'A story in one frame',
      'A reason to smile', 'December memories', 'Our little forever'
    ][index],
    description: 'A little moment I want to keep forever.'
  };
});

const byId = (id) => document.getElementById(id);

export function initGallery({
  onOpen = () => {},
  onClose = () => {},
  onPhoto = () => {},
  onViewerClose = () => {}
} = {}) {
  const openButton = byId('open-gallery');
  const overlay = byId('gallery-overlay');
  const grid = byId('gallery-grid');
  const closeButton = byId('gallery-close');
  const viewer = byId('photo-viewer');
  const viewerWrap = byId('viewer-image-wrap');
  const viewerImage = byId('viewer-image');
  const viewerTitle = byId('viewer-title');
  const viewerDescription = byId('viewer-description');
  const viewerCounter = byId('viewer-counter');
  const viewerClose = byId('viewer-close');
  const previousButton = byId('viewer-prev');
  const nextButton = byId('viewer-next');

  const required = [openButton, overlay, grid, closeButton, viewer, viewerWrap, viewerImage,
    viewerTitle, viewerDescription, viewerCounter, viewerClose, previousButton, nextButton];
  if (required.some((element) => !element)) {
    console.error('Gallery initialization failed: one or more required HTML elements are missing.');
    if (openButton) openButton.hidden = true;
    return { open() {}, close() {}, destroy() {} };
  }

  let activeIndex = 0;
  let lastTrigger = null;
  let touchStartX = null;
  let isOpen = false;
  let isViewerOpen = false;

  function renderGrid() {
    const fragment = document.createDocumentFragment();
    photos.forEach((photo, index) => {
      const button = document.createElement('button');
      button.className = `gallery-item gallery-item-${(index % 5) + 1}`;
      button.type = 'button';
      button.dataset.index = String(index);
      button.style.setProperty('--item-index', String(index));
      button.setAttribute('aria-label', `Mở ảnh ${index + 1}: ${photo.title}`);

      const image = document.createElement('img');
      image.src = photo.src;
      image.alt = photo.title;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => button.classList.add('image-error'), { once: true });

      const shade = document.createElement('span');
      shade.className = 'gallery-item-shade';
      const caption = document.createElement('span');
      caption.className = 'gallery-item-caption';
      const number = document.createElement('span');
      number.className = 'gallery-item-number';
      number.textContent = String(index + 1).padStart(2, '0');
      const title = document.createElement('span');
      title.className = 'gallery-item-title';
      title.textContent = photo.title;
      caption.append(number, title);
      button.append(image, shade, caption);
      button.addEventListener('click', () => openViewer(index, button));
      fragment.append(button);
    });
    grid.replaceChildren(fragment);
  }

  function setViewerImage(index) {
    activeIndex = (index + photos.length) % photos.length;
    const photo = photos[activeIndex];
    viewerWrap.classList.remove('is-loaded', 'is-error');
    viewerImage.onload = () => viewerWrap.classList.add('is-loaded');
    viewerImage.onerror = () => viewerWrap.classList.add('is-error');
    viewerImage.src = photo.src;
    viewerImage.alt = photo.title;
    viewerTitle.textContent = photo.title;
    viewerDescription.textContent = photo.description;
    viewerCounter.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}`;
    if (viewerImage.complete && viewerImage.naturalWidth > 0) viewerWrap.classList.add('is-loaded');
    onPhoto(photo, activeIndex);
  }

  function openViewer(index, trigger = null) {
    lastTrigger = trigger || grid.querySelector(`[data-index="${index}"]`);
    setViewerImage(index);
    isViewerOpen = true;
    viewer.classList.add('active');
    viewer.setAttribute('aria-hidden', 'false');
    viewerClose.focus({ preventScroll: true });
  }
function openPhoto(index) {
  if (index < 0 || index >= photos.length) return;

  // If the viewer is already open, switch directly to another photo.
  lastTrigger = null;

  setViewerImage(index);

  isViewerOpen = true;

  viewer.classList.add('active');
  viewer.setAttribute('aria-hidden', 'false');

  viewerClose.focus({ preventScroll: true });
}
function closeViewer({ restoreFocus = true } = {}) {
  if (!isViewerOpen) return;

  isViewerOpen = false;

  viewer.classList.remove('active');
  viewer.setAttribute('aria-hidden', 'true');

  viewerImage.removeAttribute('src');

  viewerWrap.classList.remove('is-loaded', 'is-error');

  if (restoreFocus && lastTrigger?.isConnected) {
    lastTrigger.focus({ preventScroll: true });
  }

  onViewerClose();
}

  function open() {
    if (isOpen) return;
    isOpen = true;
    openButton.classList.add('visible');
    overlay.classList.add('active');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('gallery-active');
    onOpen();
    closeButton.focus({ preventScroll: true });
  }

  function close() {
    if (!isOpen) return;
    closeViewer({ restoreFocus: false });
    isOpen = false;
    overlay.classList.remove('active');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('gallery-active');
    onClose();
    openButton.focus({ preventScroll: true });
  }

  function showPrevious() { setViewerImage(activeIndex - 1); }
  function showNext() { setViewerImage(activeIndex + 1); }

  function handleKeydown(event) {
if (!isOpen && !isViewerOpen) return;    if (event.key === 'Tab') {
      const scope = isViewerOpen ? viewer : overlay;
      const focusable = [...scope.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (isViewerOpen) closeViewer();
      else close();
      return;
    }
    if (!isViewerOpen) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); showPrevious(); }
    if (event.key === 'ArrowRight') { event.preventDefault(); showNext(); }
  }

  function handleTouchStart(event) {
    if (!isViewerOpen || event.touches.length !== 1) return;
    touchStartX = event.touches[0].clientX;
  }

  function handleTouchEnd(event) {
    if (!isViewerOpen || touchStartX === null || !event.changedTouches.length) return;
    const delta = event.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (Math.abs(delta) < 48) return;
    if (delta > 0) showPrevious(); else showNext();
  }

  openButton.addEventListener('click', open);
  closeButton.addEventListener('click', close);
  viewerClose.addEventListener('click', () => closeViewer());
  previousButton.addEventListener('click', showPrevious);
  nextButton.addEventListener('click', showNext);
  overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
  viewer.addEventListener('click', (event) => { if (event.target === viewer) closeViewer(); });
  viewer.addEventListener('touchstart', handleTouchStart, { passive: true });
  viewer.addEventListener('touchend', handleTouchEnd, { passive: true });
  document.addEventListener('keydown', handleKeydown);

  renderGrid();

return {
  open,
  close,
  openPhoto,

  destroy() {
      close();
      document.removeEventListener('keydown', handleKeydown);
      openButton.removeEventListener('click', open);
      closeButton.removeEventListener('click', close);
    }
  };
}
