// contentScript.js

// Utility: process elements sequentially with a delay.
// Returns a Promise that resolves once every element has been processed.
function processElementsSequentially(elements, callback, interval = 5) {
  return new Promise(resolve => {
    let index = 0;
    function next() {
      if (index < elements.length) {
        callback(elements[index], index);
        index++;
        setTimeout(next, interval);
      } else {
        resolve();
      }
    }
    next();
  });
}

// Fetch and log all linked CSS from the page.
function fetchAndLogCSS() {
  const linkElements = document.querySelectorAll('link[rel="stylesheet"]');
  linkElements.forEach(link => {
    console.log("CSS file:", link.href);
  });
}

// Immediately call fetchAndLogCSS on load
fetchAndLogCSS();

// Replace visible text nodes with the same number of characters from alt text, repeating as needed.
function replaceVisibleText() {
  const altText = `Lorem ipsum dolor sit amet, consectetur adipiscing elit. Phasellus scelerisque, ex sagittis pulvinar suscipit, lacus mauris mollis felis, et feugiat sapien lorem vel nisi. Nulla facilisi. Nam egestas eros non felis pretium aliquam. Sed rutrum lectus ante, nec consectetur lectus mattis eu. Morbi bibendum nisi id nisi ultricies, ut ullamcorper tellus consectetur. In dolor diam, auctor nec imperdiet sed, tempus sit amet ex. Vestibulum malesuada suscipit volutpat. Vivamus non iaculis sem.

Fusce porttitor vestibulum dolor sit amet ultrices. Curabitur euismod facilisis ipsum, eu accumsan tortor dignissim eu. Sed sit amet ante libero. Nunc ut magna ex. Phasellus convallis risus eu erat cursus, at pellentesque leo aliquet. Mauris pellentesque arcu sit amet felis feugiat pellentesque. Mauris ac lobortis lacus. Morbi porta interdum dolor sit amet feugiat. Suspendisse gravida ac nunc id pulvinar. Pellentesque ornare fringilla fringilla.

Quisque dictum sapien nec purus elementum mattis. Aliquam vehicula vulputate lectus, vel interdum odio rutrum non. Ut elementum ante id placerat tincidunt. Sed auctor odio sit amet lacus tincidunt, at commodo urna consectetur. Cras a tortor at turpis maximus facilisis a et diam. Aenean facilisis leo nunc, tempor maximus dui ornare ut. Fusce vitae orci nunc. Curabitur sit amet nisl quis sapien malesuada interdum. Quisque fringilla lacus leo, varius sollicitudin purus fringilla a. Morbi sapien lectus, auctor ut orci quis, imperdiet suscipit enim. Aenean feugiat mattis pharetra. Nullam bibendum diam aliquam, congue odio vitae, bibendum purus. Praesent ex metus, efficitur lacinia auctor vitae, hendrerit eget arcu.`;

  function processNode(node) {
    if (node.closest && node.closest('#style-remover-controls')) return;
    if (node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0) {
      const len = node.textContent.length;
      const repeatedAlt = altText.repeat(Math.ceil(len / altText.length));
      node.textContent = repeatedAlt.slice(0, len);
    }
    if (node.nodeType === Node.ELEMENT_NODE && !["SCRIPT", "STYLE", "NOSCRIPT"].includes(node.tagName)) {
      node.childNodes.forEach(child => processNode(child));
    }
  }

  processNode(document.body);
}

// Split removeTextStyle into two parts
function removeInlineStyles() {
  const textSelectors = [
    'div', 'p', 'span',
    'h1','h2','h3','h4','h5','h6',
    'a', 'li', 'blockquote', 'label'
  ];
  const elements = Array.from(document.querySelectorAll(textSelectors.join(',')))
                        .filter(el => !el.closest('#style-remover-controls'));
  return processElementsSequentially(elements, el => el.removeAttribute('style'));
}

function removeClassAttributes() {
  const textSelectors = [
    'div', 'p', 'span',
    'h1','h2','h3','h4','h5','h6',
    'a', 'li', 'blockquote', 'label'
  ];
  const elements = Array.from(document.querySelectorAll(textSelectors.join(',')))
                        .filter(el => !el.closest('#style-remover-controls'));
  return processElementsSequentially(elements, el => el.removeAttribute('class'));
}

/**
 * Replaces all <img> src/srcset and any CSS background-images
 * with a placeholder image from placehold.co, matching the element's dimensions.
 */
// Delay between each image swap, so images change one after another
const IMAGE_INTERVAL_MS = 100;

function replaceImagesWithPlaceholder() {
  // Collect every <img> and every element with a CSS background-image, in page order
  const targets = Array.from(document.querySelectorAll('*')).filter(el => {
    if (el.closest('#style-remover-controls')) return false;
    if (el.tagName === 'IMG') return true;
    const bg = window.getComputedStyle(el).backgroundImage;
    return bg && bg !== 'none';
  });

  // Swap them one at a time
  return processElementsSequentially(targets, el => {
    if (el.tagName === 'IMG') {
      const width = el.naturalWidth || el.width || 150;
      const height = el.naturalHeight || el.height || 150;
      el.src = `https://placehold.co/${width}x${height}`;
      el.srcset = '';
    } else {
      const rect = el.getBoundingClientRect();
      const width = Math.round(rect.width) || 150;
      const height = Math.round(rect.height) || 150;
      el.style.backgroundImage = `url("https://placehold.co/${width}x${height}")`;
    }
  }, IMAGE_INTERVAL_MS);
}

/**
 * Replaces all <video> tags (and their <source> children)
 * with a placeholder video URL (and poster image).
 * Uses the dimensions of each video element for the poster.
 */
function replaceVideosWithPlaceholder() {
  const defaultVideoSrc = 'https://sample-videos.com/video123/mp4/720/big_buck_bunny_720p_1mb.mp4';

  document.querySelectorAll('video').forEach(video => {
    if (video.closest('#style-remover-controls')) return;

    const rect = video.getBoundingClientRect();
    const width = Math.round(rect.width) || 640;
    const height = Math.round(rect.height) || 360;
    const posterPlaceholder = `https://placehold.co/${width}x${height}?text=Video`;

    // Swap poster
    video.poster = posterPlaceholder;

    // Replace <video> src
    if (video.src) {
      video.src = defaultVideoSrc;
    }

    // Replace each <source> child
    video.querySelectorAll('source').forEach(srcEl => {
      srcEl.src = defaultVideoSrc;
    });

    video.load();
  });
}

/**
 * Resets all <div> elements to display:block,
 * stripping out flex/grid and related layout styles.
 */
function normalizeDivsToBlock() {
  const propsToRemove = [
    'display',
    'flex',
    'flex-direction',
    'flex-wrap',
    'justify-content',
    'align-items',
    'grid-template',
    'grid-template-columns',
    'grid-template-rows',
    'grid-auto-flow',
    'grid-auto-columns',
    'grid-auto-rows'
  ];

  const divs = Array.from(document.querySelectorAll('div'))
                    .filter(div => !div.closest('#style-remover-controls'));
  processElementsSequentially(divs, div => {
    propsToRemove.forEach(prop => div.style.removeProperty(prop));
    div.style.setProperty('display', 'block', 'important');
  });
}



// ---------------------------------------------------------------------------
// Control panel UI
// States: collapsed (default) -> expanded; clicking the title shows a message for 3 seconds.
// ---------------------------------------------------------------------------

const GITHUB_URL = 'https://github.com/lisleepsalot/reverse-placeholder';
const INFO_DURATION_MS = 3000;

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Starts each step 1 second apart (same pacing as before) and resolves when all have finished.
function runAll() {
  const steps = [
    removeInlineStyles,
    removeClassAttributes,
    replaceVisibleText,
    replaceImagesWithPlaceholder,
    replaceVideosWithPlaceholder,
  ];
  return Promise.all(steps.map((step, i) => wait(i * 1000).then(step)));
}

const actions = [
  { label: 'run all', run: runAll },
  { label: 'remove class', run: removeClassAttributes },
  { label: 'replace visible text', run: replaceVisibleText },
  { label: 'replace images', run: replaceImagesWithPlaceholder },
  { label: 'replace videos', run: replaceVideosWithPlaceholder },
  { label: 'reset', run: () => location.reload(), noOverlay: true },
];

// Host element + Shadow DOM so page styles can't leak in (and ours can't leak out)
// A custom tag (not a <div>) so page CSS and the plugin's div/span/etc. selectors never match it.
const host = document.createElement('dummy-ui');
host.id = 'style-remover-controls';
host.style.cssText = 'all: initial !important; display: block !important; position: static !important; '
  + 'transform: none !important; filter: none !important; zoom: 1 !important; contain: none !important;';
document.body.appendChild(host);
const shadowRoot = host.attachShadow({ mode: 'open' });

const style = document.createElement('style');
style.textContent = `
  :host { all: initial; }
  * {
    box-sizing: border-box;
    margin: 0;
    font-family: Helvetica, Arial, sans-serif;
    font-size: 13px;
    line-height: 1.25;
    color: #000;
    text-decoration: underline; /* every piece of text in the panel is underlined */
  }
  .panel {
    position: fixed;
    /* anchored by its center: starts mid-screen and expands/collapses outward from the center */
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 2147483647;
    background: #39ff14;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
    padding: 10px 11px;
    cursor: move;
    user-select: none;
    max-width: calc(100vw - 20px);
  }
  .link {
    background: none;
    border: 0;
    padding: 0;
    color: #00e;
    text-decoration: underline;
    cursor: pointer;
    white-space: nowrap;
  }
  .link:hover { color: #00a; }
  /* action buttons turn purple once run, like a visited hyperlink */
  .link.visited,
  .link.visited:hover { color: #551a8b; }
  .link:focus-visible { outline: 1px solid #00e; outline-offset: 1px; }

  /* header: title on the left, expand/collapse on the right */
  .top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 40px;
  }
  /* title (shows the info message) and expand/collapse are black, not link-blue */
  .title,
  .toggle,
  .title:hover,
  .toggle:hover { color: #000; }

  .actions {
    display: flex;
    flex-direction: column;
    gap: 3px;
    /* divider line between header and buttons, running edge to edge */
    margin: 6px -11px 0;
    padding: 6px 11px 0;
    border-top: 1px dotted #000;
  }

  /* each line of buttons is justified across the full width */
  .actions .row {
    display: flex;
    justify-content: space-between;
    gap: 11px;
  }

  /* collapsed: hide the action row */
  .panel.collapsed .actions { display: none; }

  /* white 20% overlay over the whole window while an action is running */
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    background: rgba(255, 255, 255, 0.2);
    pointer-events: none;
    opacity: 0;
    transition: opacity 300ms ease;
  }
  .overlay.show { opacity: 1; }

  .info {
    position: fixed;
    z-index: 2147483647;
    background: #fff;
    border: 2px solid #39ff14;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
    padding: 9px 10px; /* plus the 2px border */
    /* width is set in positionInfo() to match the panel */
    text-align: center;
    display: none;
  }
  .info.show { display: block; }
  /* message text is not underlined; only the github link is */
  .info { text-decoration: none; }
`;
shadowRoot.appendChild(style);

// --- Panel ---
const controlPanel = document.createElement('div');
controlPanel.className = 'panel collapsed';

const topRow = document.createElement('div');
topRow.className = 'top';

// Clicking the title shows the info message
const title = document.createElement('button');
title.className = 'link title';
title.textContent = 'dummy';

const toggleBtn = document.createElement('button');
toggleBtn.className = 'link toggle';
toggleBtn.textContent = 'expand';

topRow.append(title, toggleBtn);

const actionRow = document.createElement('div');
actionRow.className = 'actions';
// Two lines of buttons: first 3 on line one, the rest on line two
[actions.slice(0, 3), actions.slice(3)].forEach(group => {
  const row = document.createElement('div');
  row.className = 'row';
  group.forEach(({ label, run, noOverlay }) => {
    const btn = document.createElement('button');
    btn.className = 'link';
    btn.textContent = label;
    btn.addEventListener('click', () => {
      btn.classList.add('visited');
      return noOverlay ? run() : runWithOverlay(run);
    });
    row.appendChild(btn);
  });
  actionRow.appendChild(row);
});

controlPanel.append(topRow, actionRow);

// --- Info message ---
const infoBox = document.createElement('div');
infoBox.className = 'info';
infoBox.append('This plugin removes visual styles and content structure from a webpage, replacing it with placeholder text and images. (');
const githubLink = document.createElement('a');
githubLink.className = 'link';
githubLink.href = GITHUB_URL;
githubLink.target = '_blank';
githubLink.rel = 'noopener noreferrer';
githubLink.textContent = 'github';
infoBox.append(githubLink, ')');

// Overlay goes first so the panel and info box sit on top of it
const overlay = document.createElement('div');
overlay.className = 'overlay';

shadowRoot.append(overlay, controlPanel, infoBox);

// Fade the window while an action runs. Counts overlapping runs so the
// overlay only fades out once everything has finished.
const MIN_OVERLAY_MS = 400; // so instant actions still show a visible fade
let runningCount = 0;

async function runWithOverlay(fn) {
  runningCount++;
  overlay.classList.add('show');
  try {
    await Promise.all([Promise.resolve().then(fn), wait(MIN_OVERLAY_MS)]);
  } finally {
    runningCount--;
    if (runningCount === 0) overlay.classList.remove('show');
  }
}

// --- Behaviour ---
toggleBtn.addEventListener('click', () => {
  const collapsed = controlPanel.classList.toggle('collapsed');
  toggleBtn.textContent = collapsed ? 'expand' : 'collapse';
  if (collapsed) hideInfo();
  else positionInfo();
});

let infoTimer = null;

// Place the info box centered on the panel: above it if there's room, otherwise below.
function positionInfo() {
  if (!infoBox.classList.contains('show')) return;
  const gap = 8;
  const panelRect = controlPanel.getBoundingClientRect();
  infoBox.style.width = `${Math.round(panelRect.width)}px`; // as wide as the panel; set before measuring height
  const boxRect = infoBox.getBoundingClientRect();
  let left = panelRect.left + panelRect.width / 2 - boxRect.width / 2;
  left = Math.max(4, Math.min(left, window.innerWidth - boxRect.width - 4));
  let topPos = panelRect.top - boxRect.height - gap;
  if (topPos < 4) topPos = panelRect.bottom + gap;
  // whole pixels, so the outline stays crisp
  infoBox.style.left = `${Math.round(left)}px`;
  infoBox.style.top = `${Math.round(topPos)}px`;
}

function hideInfo() {
  clearTimeout(infoTimer);
  infoBox.classList.remove('show');
}

title.addEventListener('click', () => {
  clearTimeout(infoTimer);
  infoBox.classList.add('show');
  positionInfo();
  infoTimer = setTimeout(hideInfo, INFO_DURATION_MS);
});

// --- Dragging (from anywhere on the panel except its links) ---
let isDragging = false;
let offsetX = 0;
let offsetY = 0;

controlPanel.addEventListener('mousedown', (e) => {
  if (e.target.closest('.link')) return; // let clicks on links work normally
  isDragging = true;
  // Track the mouse's offset from the panel's center, since the panel is center-anchored
  const rect = controlPanel.getBoundingClientRect();
  offsetX = e.clientX - (rect.left + rect.width / 2);
  offsetY = e.clientY - (rect.top + rect.height / 2);
  e.preventDefault();
});

document.addEventListener('mousemove', (e) => {
  if (!isDragging) return;
  // Moves the panel's center point, so expanding still grows evenly from the center
  controlPanel.style.left = `${e.clientX - offsetX}px`;
  controlPanel.style.top = `${e.clientY - offsetY}px`;
  positionInfo();
});

document.addEventListener('mouseup', () => {
  isDragging = false;
});

window.addEventListener('resize', positionInfo);
