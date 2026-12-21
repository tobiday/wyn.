import { createWorld } from './js/world.js';
import { ChristmasAudio } from './js/audio.js';
import { initGallery } from './js/gallery.js';

const $ = (selector) => document.querySelector(selector);
const byId = (id) => document.getElementById(id);

const sceneElement = byId('scene');
const intro = byId('intro');
const enterButton = byId('enter');
const letterOverlay = byId('letter-overlay');
const finaleMessage = byId('finale-message');
const openLetterButton = byId('open-letter');
const soundButton = byId('sound-toggle');
const volumeSlider = byId('volume-slider');
const toastElement = byId('gift-toast');
const appError = byId('app-error');

// ======================================
// CHRISTMAS MP3 PLAYER
// ======================================

const backgroundMusic = new Audio(new URL('./christmas.mp3', import.meta.url).href);

backgroundMusic.loop = true;
backgroundMusic.preload = 'auto';
backgroundMusic.volume = Math.max(0, Math.min(1, Number(volumeSlider.value) / 100));

// Khởi tạo hệ thống hiệu ứng âm thanh
const audio = new ChristmasAudio();


let world = null;
let letterOpen = false;
let experienceEntered = false;
let revealTimer = 0;
let musicErrorReported = false;

function showToast(title, message) {
  byId('toast-title').textContent = title;
  byId('toast-text').textContent = message;
  toastElement.classList.add('show');
}

function hideToast() {
  toastElement.classList.remove('show');
}

function setSoundState(playing) {
  soundButton.textContent = playing ? '♫' : '♪';
  soundButton.setAttribute('aria-label', playing ? 'Tắt nhạc nền' : 'Bật nhạc nền');
  soundButton.classList.toggle('is-on', playing);
  soundButton.setAttribute('aria-pressed', String(playing));
}

function getMusicErrorMessage(error = null) {
  if (error?.name === 'NotAllowedError') {
    return 'Trình duyệt đã chặn phát nhạc. Hãy nhấn nút âm thanh để thử lại.';
  }

  const mediaError = backgroundMusic.error;
  if (mediaError) {
    switch (mediaError.code) {
      case MediaError.MEDIA_ERR_ABORTED:
        return 'Việc tải nhạc đã bị gián đoạn. Hãy nhấn nút âm thanh để thử lại.';
      case MediaError.MEDIA_ERR_NETWORK:
        return 'Không tải được file nhạc. Hãy kiểm tra kết nối và file christmas.mp3 ở thư mục gốc.';
      case MediaError.MEDIA_ERR_DECODE:
        return 'File MP3 tải được nhưng trình duyệt không giải mã được.';
      case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
        return 'Không tìm thấy hoặc không hỗ trợ file christmas.mp3. Hãy kiểm tra tên file và định dạng MP3.';
      default:
        return 'Không thể tải hoặc phát nhạc. Hãy kiểm tra file christmas.mp3.';
    }
  }

  if (error?.name === 'NotSupportedError') {
    return 'Trình duyệt không hỗ trợ file nhạc này. Hãy kiểm tra định dạng MP3.';
  }

  return 'Không thể phát nhạc. Hãy kiểm tra file christmas.mp3 rồi thử lại.';
}

function reportMusicError(error = null) {
  if (musicErrorReported) return;
  musicErrorReported = true;
  setSoundState(false);
  console.warn('Không thể tải hoặc phát nhạc nền:', error || backgroundMusic.error);
  showToast('Chưa thể phát nhạc', getMusicErrorMessage(error));
}

async function playBackgroundMusic() {
  musicErrorReported = false;
  try {
    await backgroundMusic.play();
    setSoundState(true);
    return true;
  } catch (error) {
    reportMusicError(error);
    return false;
  }
}

backgroundMusic.addEventListener('playing', () => {
  musicErrorReported = false;
  setSoundState(true);
});
backgroundMusic.addEventListener('pause', () => setSoundState(false));
backgroundMusic.addEventListener('ended', () => setSoundState(false));
backgroundMusic.addEventListener('error', () => reportMusicError());
setSoundState(false);

// =============================================
// THE BLOOMING LOVE FINALE
// Flowers bloom inward from all four screen corners,
// then softly reveal the existing vintage love letter.
// =============================================
let bloomingStarted = false;
let bloomOpenTimer = 0;
let bloomCleanupTimer = 0;
let bloomMessageTimer = 0;

function playBloomingLoveFinale() {
  if (bloomingStarted || letterOpen) return;
  bloomingStarted = true;

  const layer = byId('blooming-finale');
  if (!layer) {
    openLetter();
    return;
  }

  hideToast();
  finaleMessage?.classList.remove('visible');
  finaleMessage?.setAttribute('aria-hidden', 'true');
  layer.replaceChildren();
  layer.classList.remove('is-clearing');
  layer.setAttribute('aria-hidden', 'false');

  const symbols = ['✿', '❀', '❁', '✽', '✾', '❃', '✤', '✥', '❋', '❧', '❦'];
  const colors = ['#f4d9dc', '#e9b9c2', '#f5e7d0', '#d9b77b', '#c77d87', '#fff0e4', '#e7c6a5', '#d6a0a8', '#f8e8cf'];
  const width = window.innerWidth;
  const height = window.innerHeight;
  const perCorner = width < 650 ? 22 : 34;

  // Each group starts outside one corner and blooms toward a different
  // destination, creating a dense floral curtain without image assets.
  const corners = [
    { sx: -8, sy: -8, x: 1, y: 1 },
    { sx: width + 8, sy: -8, x: -1, y: 1 },
    { sx: -8, sy: height + 8, x: 1, y: -1 },
    { sx: width + 8, sy: height + 8, x: -1, y: -1 }
  ];

  corners.forEach((corner, cornerIndex) => {
    for (let i = 0; i < perCorner; i++) {
      const flower = document.createElement('span');
      const targetX = Math.random() * width - corner.sx;
      const targetY = Math.random() * height - corner.sy;
      flower.className = 'bloom-flower';
      flower.textContent = symbols[(i * 3 + cornerIndex * 2) % symbols.length];
      const isFoliage = flower.textContent === '❧' || flower.textContent === '❦';
      const size = isFoliage ? 22 + Math.random() * 25 : 23 + Math.random() * (width < 650 ? 36 : 54);
      const delay = Math.random() * 1050 + Math.floor(i / 5) * 105;
      if (isFoliage) flower.classList.add('bloom-foliage');
      flower.style.setProperty('--start-x', `${corner.sx}px`);
      flower.style.setProperty('--start-y', `${corner.sy}px`);
      flower.style.setProperty('--travel-x', `${targetX}px`);
      flower.style.setProperty('--travel-y', `${targetY}px`);
      flower.style.setProperty('--flower-size', `${size}px`);
      flower.style.setProperty('--flower-color', colors[(i + cornerIndex) % colors.length]);
      flower.style.setProperty('--flower-delay', `${delay}ms`);
      flower.style.setProperty('--flower-rotation', `${Math.random() * 360 - 180}deg`);
      flower.style.setProperty('--flower-blur', `${Math.random() * 1.1}px`);
      flower.style.setProperty('--flower-scale', `${0.72 + Math.random() * 1.25}`);
      layer.appendChild(flower);
    }
  });

  // Start animation on the next frame so the browser records initial positions.
  requestAnimationFrame(() => layer.classList.add('is-blooming'));
  bloomMessageTimer = window.setTimeout(() => {
    finaleMessage?.classList.add('visible');
    finaleMessage?.setAttribute('aria-hidden', 'false');
  }, 2050);

  // Once the floral curtain has filled the frame, reveal the vintage letter
  // underneath it, then dissolve the flowers to create a soft hand-off.
  bloomOpenTimer = window.setTimeout(() => {
    finaleMessage?.classList.remove('visible');
    finaleMessage?.setAttribute('aria-hidden', 'true');
    openLetter();
    layer.classList.add('is-clearing');
    bloomCleanupTimer = window.setTimeout(() => {
      layer.classList.remove('is-blooming', 'is-clearing');
      layer.setAttribute('aria-hidden', 'true');
      layer.replaceChildren();
    }, 1450);
  }, 4550);
}

function personalizeLetter() {
  const params = new URLSearchParams(window.location.search);
  const recipient = params.get('to');
  const sender = params.get('from');
  const recipientElement = byId('recipient-name');
  const senderElement = byId('sender-name');

  if (recipientElement) recipientElement.textContent = (recipient || 'Wyn thân mến!').trim().slice(0, 80);
  if (senderElement) senderElement.textContent = (sender || 'Tobi').trim().slice(0, 80);
}


function openLetter() {
  if (!world || letterOpen) return;

  hideToast();

  letterOpen = true;

  // Dừng điều khiển camera khi mở thư
  world.focusLetter();

  // Hiển thị lớp phủ thư
  letterOverlay.classList.add('open');
  letterOverlay.setAttribute('aria-hidden', 'false');

  // Phát hiệu ứng chuông, không để lỗi âm thanh
  // làm gián đoạn hoạt động của thư
  try {
    audio.bell();
  } catch (error) {
    console.warn('Letter bell unavailable:', error);
  }

  // Kích hoạt hiệu ứng mở phong bì và hiện nội dung
  window.clearTimeout(revealTimer);

  revealTimer = window.setTimeout(() => {
    letterOverlay.classList.add('revealed');
  }, 850);
}


function replayLetter() {
  if (!letterOpen) return;
  letterOverlay.classList.remove('revealed');
  document.querySelectorAll('.reveal-line').forEach((paragraph) => {
    paragraph.style.animation = 'none';
    void paragraph.offsetHeight;
    paragraph.style.animation = '';
  });
  window.clearTimeout(revealTimer);
  revealTimer = window.setTimeout(() => letterOverlay.classList.add('revealed'), 850);
}

function closeLetter() {
  if (!letterOpen) return;
  window.clearTimeout(revealTimer);
  letterOpen = false;
  letterOverlay.classList.remove('revealed', 'open');
  letterOverlay.setAttribute('aria-hidden', 'true');
  world?.resume();
  openLetterButton.focus({ preventScroll: true });
}

function onGiftOpened(gift) {
  audio.sparkle();
  gift.userData.opened = !gift.userData.opened;
  gift.userData.lidPivot.rotation.x = gift.userData.opened ? -1.65 : 0;

  const messages = [
    ['Một món quà dành cho em', 'Mong em luôn tìm thấy bình an trong những điều giản dị. Chúc Giáng Sinh an lành!'],
    ['Một chút phép màu', 'Chúc mùa đông này ngập tràn yêu thương, tiếng cười và những điều kỳ diệu.'],
    ['Điều ước nhỏ', 'Mong mọi ước mơ đẹp sẽ dần thành hiện thực. Merry Christmas!']
  ];
  const message = messages[gift.userData.index] || messages[0];
  showToast(
    gift.userData.opened ? message[0] : 'Gói lại nha',
    gift.userData.opened ? message[1] : 'Món quà vẫn ở đây, chờ cậu mở lại ha.'
  );
}

function handleWorldError(error) {
  console.error('Unable to initialize the 3D scene:', error);
  appError.hidden = false;
  appError.textContent = 'Không thể khởi tạo không gian 3D. Hãy thử mở website bằng Chrome hoặc Edge phiên bản mới và bật WebGL.';
  enterButton.disabled = true;
  enterButton.textContent = '3D EXPERIENCE UNAVAILABLE';
}

try {
world = createWorld(
  sceneElement,
  onGiftOpened,

  // Memory photo interaction
  (index) => {
    world?.focusLetter();
    gallery?.openPhoto(index);
    audio.sparkle();
  },

  // Cinematic finale completed: flowers bloom from four corners,
  // then the existing Vintage Love Letter opens automatically.
  () => {
    try { audio.sparkle(); } catch (error) {
      console.warn('Finale sparkle unavailable:', error);
    }
    playBloomingLoveFinale();
  },
  () => audio.getFrequencyBands()
);
} catch (error) {
  handleWorldError(error);
}

let gallery = null;

gallery = initGallery({  
  onOpen() {
    hideToast();
    world?.focusLetter();
    audio.sparkle();
  },
  onClose() {
    world?.resume();
  },
  onPhoto() {
    audio.sparkle();
  },
  onViewerClose() {
  world?.resume();
  }

});

enterButton.addEventListener('click', async () => {
  if (!world || experienceEntered) return;
  experienceEntered = true;
  enterButton.disabled = true;
  const analysisSetup = audio.connectMediaElement(backgroundMusic).catch((error) => {
    console.error('Music analysis could not be initialized:', error);
    return false;
  });
  const musicPlayback = playBackgroundMusic();
  intro.classList.add('hidden');
  world.enter();
  openLetterButton.classList.add('visible');
  byId('open-gallery').classList.add('visible');
  await Promise.all([analysisSetup, musicPlayback]);
});

openLetterButton.addEventListener('click', openLetter);
byId('letter-close').addEventListener('click', closeLetter);
byId('close-letter-bottom').addEventListener('click', closeLetter);
byId('replay-letter').addEventListener('click', replayLetter);
letterOverlay.addEventListener('click', (event) => {
  if (event.target === letterOverlay) closeLetter();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && letterOpen) closeLetter();
});

byId('toast-close').addEventListener('click', hideToast);
soundButton.addEventListener('click', async () => {
  if (!backgroundMusic.paused && !backgroundMusic.ended) {
    backgroundMusic.pause();
  } else {
    await playBackgroundMusic();
  }
});

volumeSlider.addEventListener('input', () => {
  backgroundMusic.volume = Math.max(0, Math.min(1, Number(volumeSlider.value) / 100));
});
personalizeLetter();

window.addEventListener('pagehide', (event) => {
  // Keep the live scene intact when the browser places this page in the back-forward cache.
  if (event.persisted) return;
  window.clearTimeout(bloomOpenTimer);
  window.clearTimeout(bloomCleanupTimer);
  window.clearTimeout(bloomMessageTimer);
  gallery.destroy();
  audio.dispose();
  world?.dispose();
});
