// easterEgg.js - Sorpresas escondidas. Función oculta del catálogo ("easterEggs", activa por
// defecto, sin interruptor visible en /ucursednt/). Todo va dentro de una IIFE: las constantes de
// un content script clásico sin envolver comparten el ámbito global de todos los scripts de la
// extensión y una segunda declaración con el mismo nombre rompería el archivo.
// (El cuerpo conserva su sangría original para no ensuciar el historial.)
(async function() {
'use strict';

if (window.easterEggsLoaded) return;
window.easterEggsLoaded = true;
if (!await UcursedntUtils.Settings.isEnabled('easterEggs')) return;

// Easter Egg 1: Delete U-Cursos menu item
// Assuming you have a reference to the UL element where you want to append the LI
const ulElement = document.querySelector("#menu_curso"); // Replace with your selector

if (ulElement) {
  const newLi = document.createElement('li');
  UcursedntUtils.DOM.setTrustedHTML(newLi, '<a href="#" class="opcion"><i class="fa-regular fa-trash"></i><span> Borrar U-Cursos</span></a>');
  ulElement.appendChild(newLi);

  newLi.addEventListener('click', () => {
    // Disables all user interaction with the page
    document.documentElement.style.pointerEvents = 'none';
    document.oncontextmenu = () => false;
    document.onselectstart = () => false;
    document.onkeydown = () => false;

    // Plays this video when the user clicks on the new LI https://www.youtube.com/watch?v=4DxBkW3r8pA&pp=ygUldGhpcyBpcyBteSBmaW5hbCBtZXNzYWdlIGdvb2RieWUgbWVtZQ%3D%3D
    const video = document.createElement('iframe');
    video.src = 'https://www.youtube.com/embed/4DxBkW3r8pA?autoplay=1';
    video.width = '1';
    video.height = '1';
    video.frameborder = '0';
    video.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    video.allowfullscreen = true;
    document.body.appendChild(video);

    // Fades the opacity of entire document to 0 in 5 s
    document.documentElement.style.transition = 'opacity 5s';
    document.documentElement.style.opacity = 0;
    setTimeout(() => {
      // Removes all content after 15 s
      UcursedntUtils.DOM.setTrustedHTML(document.documentElement, '');
    }, 15000);
  });
}

// Easter Egg 2: Growing Image on User Data Page
// Check if we're on the user data page
if (window.location.href.includes('/usuario/') && window.location.href.includes('/datos_usuario')) {
  let clickCount = 0;
  const targetImage = document.querySelector('#body > div > h1 > img');
  
  if (targetImage) {
    // Store original dimensions
    const originalWidth = targetImage.offsetWidth;
    const originalHeight = targetImage.offsetHeight;
    
    // Create counter element
    const counter = document.createElement('div');
    counter.id = 'easter-egg-counter';
    counter.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: rgba(0, 0, 0, 0.8);
      color: white;
      padding: 10px 15px;
      border-radius: 20px;
      font-family: Arial, sans-serif;
      font-size: 14px;
      font-weight: bold;
      z-index: 1000000;
      border: 2px solid #ff6b6b;
      box-shadow: 0 4px 15px rgba(255, 107, 107, 0.3);
      transition: all 0.3s ease;
      display: none;
    `;
    counter.textContent = '0 de 21';
    document.body.appendChild(counter);
    
    // Add CSS for smooth transitions and positioning
    targetImage.style.transition = 'transform 0.3s ease-in-out';
    targetImage.style.cursor = 'pointer';
    targetImage.style.transformOrigin = 'center';
    targetImage.style.position = 'relative';
    targetImage.style.zIndex = '999999';
    
    // Add hover effect
    targetImage.addEventListener('mouseenter', () => {
      if (clickCount < 21) {
        targetImage.style.animation = 'hover-shake 0.6s ease-in-out infinite';
      }
    });
    
    targetImage.addEventListener('mouseleave', () => {
      if (clickCount < 21) {
        targetImage.style.animation = '';
      }
    });
    
    targetImage.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      
      clickCount++;
      
      // Show and update counter
      counter.style.display = 'block';
      counter.textContent = `${clickCount} de 21`;
      
      // Add pulsing effect to counter
      counter.style.transform = 'scale(1.2)';
      setTimeout(() => {
        counter.style.transform = 'scale(1)';
      }, 200);
      
      // Change counter color as we get closer to 21
      if (clickCount > 15) {
        counter.style.background = 'rgba(255, 0, 0, 0.9)';
        counter.style.borderColor = '#ff0000';
        counter.style.boxShadow = '0 4px 20px rgba(255, 0, 0, 0.5)';
      } else if (clickCount > 10) {
        counter.style.background = 'rgba(255, 165, 0, 0.9)';
        counter.style.borderColor = '#ffa500';
        counter.style.boxShadow = '0 4px 20px rgba(255, 165, 0, 0.4)';
      }
      
      if (clickCount < 21) {
        // Progressive scaling: each click increases size by 15%
        const scale = 1 + (clickCount * 0.15);
        targetImage.style.transform = `scale(${scale})`;
        targetImage.style.position = 'fixed';
        targetImage.style.zIndex = '999999';
        
        // Calculate center position to keep image centered as it grows
        const rect = targetImage.getBoundingClientRect();
        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;
        
        // Position the image at the center of the viewport
        if (clickCount > 5) { // Start repositioning after a few clicks
          targetImage.style.left = `${centerX - (originalWidth * scale / 2)}px`;
          targetImage.style.top = `${centerY - (originalHeight * scale / 2)}px`;
        }
        
        // Add some visual feedback
        targetImage.style.filter = `hue-rotate(${clickCount * 17}deg) brightness(${1 + clickCount * 0.05})`;
        
        // Add shake effect on higher clicks
        if (clickCount > 10) {
          targetImage.style.animation = `shake 0.5s ease-in-out`;
          setTimeout(() => {
            targetImage.style.animation = '';
          }, 500);
        }
      } else {
        // After 21 clicks, explode the page!
        explodePage();
      }
    });
    
    // Add shake animation keyframes
    const style = document.createElement('style');
    style.textContent = `
      @keyframes hover-shake {
        0%, 100% { transform: translateX(0) translateY(0) rotate(0deg) scale(${1 + (clickCount * 0.15)}); }
        25% { transform: translateX(-2px) translateY(-1px) rotate(-1deg) scale(${1 + (clickCount * 0.15)}); }
        50% { transform: translateX(2px) translateY(1px) rotate(1deg) scale(${1 + (clickCount * 0.15)}); }
        75% { transform: translateX(-1px) translateY(2px) rotate(-0.5deg) scale(${1 + (clickCount * 0.15)}); }
      }
      
      @keyframes shake {
        0%, 100% { transform: scale(${1 + (clickCount * 0.15)}) rotate(0deg); }
        10% { transform: scale(${1 + (clickCount * 0.15)}) rotate(-2deg); }
        20% { transform: scale(${1 + (clickCount * 0.15)}) rotate(2deg); }
        30% { transform: scale(${1 + (clickCount * 0.15)}) rotate(-2deg); }
        40% { transform: scale(${1 + (clickCount * 0.15)}) rotate(2deg); }
        50% { transform: scale(${1 + (clickCount * 0.15)}) rotate(-2deg); }
        60% { transform: scale(${1 + (clickCount * 0.15)}) rotate(2deg); }
        70% { transform: scale(${1 + (clickCount * 0.15)}) rotate(-2deg); }
        80% { transform: scale(${1 + (clickCount * 0.15)}) rotate(2deg); }
        90% { transform: scale(${1 + (clickCount * 0.15)}) rotate(-2deg); }
      }
      
      @keyframes explosion {
        0% { 
          transform: scale(4.15) rotate(0deg);
          opacity: 1;
          position: fixed !important;
          z-index: 999999 !important;
        }
        50% { 
          transform: scale(20) rotate(180deg);
          opacity: 0.8;
          position: fixed !important;
          z-index: 999999 !important;
        }
        100% { 
          transform: scale(50) rotate(360deg);
          opacity: 0;
          position: fixed !important;
          z-index: 999999 !important;
        }
      }
      
      .exploding {
        animation: explosion 2s ease-out forwards !important;
        filter: brightness(10) saturate(5) !important;
        position: fixed !important;
        z-index: 999999 !important;
        left: 50% !important;
        top: 50% !important;
        transform-origin: center center !important;
      }
    `;
    document.head.appendChild(style);
    
    function explodePage() {
      // Hide the counter
      counter.style.display = 'none';
      
      // Disable all interactions
      document.documentElement.style.pointerEvents = 'none';
      document.oncontextmenu = () => false;
      document.onselectstart = () => false;
      document.onkeydown = () => false;
      document.onmousedown = () => false;
      document.onmouseup = () => false;
      document.onclick = () => false;
      
      // Add explosion animation to the image
      targetImage.classList.add('exploding');
      
      // Create explosion effect
      setTimeout(() => {
        // Clear the entire body
        UcursedntUtils.DOM.setTrustedHTML(document.body, '');
        
        // Create the YouTube video iframe
        const iframe = document.createElement('iframe');
        iframe.src = 'https://www.youtube.com/embed/WEEM2Qc9sUg?autoplay=1&controls=0&disablekb=1&fs=0&modestbranding=1&rel=0';
        iframe.style.position = 'fixed';
        iframe.style.top = '0';
        iframe.style.left = '0';
        iframe.style.width = '100vw';
        iframe.style.height = '100vh';
        iframe.style.border = 'none';
        iframe.style.zIndex = '999999';
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        iframe.allowFullscreen = false;
        
        // Set body styles to ensure full coverage
        document.body.style.margin = '0';
        document.body.style.padding = '0';
        document.body.style.overflow = 'hidden';
        document.body.style.background = 'black';
        
        document.body.appendChild(iframe);
        
        // Additional security to prevent interaction (until the page is left)
        const lockTimer = setInterval(() => {
          document.documentElement.style.pointerEvents = 'none';
          document.body.style.pointerEvents = 'none';
        }, 100);
        window.addEventListener('pagehide', () => clearInterval(lockTimer), { once: true });
        
      }, 2000); // Wait for explosion animation to complete
    }
  }
}

// Easter Egg 3: Immediate Hover Effects with 5-Minute Discovery Helper
// Add immediate hover effects to specific elements, with automatic shake after 5 minutes if not discovered
(function() {
  const profileWidget = document.querySelector('#widget_perfil');
  const menuButton = document.querySelector('#navigation-wrapper > div.curso > div > div > h1 > a');
  
  let profileDiscovered = false;
  let menuDiscovered = false;
  
  // Add CSS for the hover effects
  const hoverStyle = document.createElement('style');
  hoverStyle.textContent = `
    @keyframes mysterious-glow {
      0%, 100% { 
        box-shadow: 0 0 5px rgba(138, 43, 226, 0.3);
        filter: brightness(1);
      }
      50% { 
        box-shadow: 0 0 20px rgba(138, 43, 226, 0.8), 0 0 30px rgba(138, 43, 226, 0.4);
        filter: brightness(1.2);
      }
    }
    
    @keyframes mysterious-pulse {
      0%, 100% { 
        transform: scale(1);
        opacity: 1;
      }
      50% { 
        transform: scale(1.05);
        opacity: 0.9;
      }
    }
    
    @keyframes mysterious-shake {
      0%, 100% { transform: translateX(0) translateY(0) rotate(0deg) scale(1); }
      10% { transform: translateX(-1px) translateY(-1px) rotate(-0.5deg) scale(1.02); }
      20% { transform: translateX(1px) translateY(1px) rotate(0.5deg) scale(1.04); }
      30% { transform: translateX(-1px) translateY(1px) rotate(-0.3deg) scale(1.06); }
      40% { transform: translateX(1px) translateY(-1px) rotate(0.3deg) scale(1.04); }
      50% { transform: translateX(-1px) translateY(-1px) rotate(-0.5deg) scale(1.02); }
      60% { transform: translateX(1px) translateY(1px) rotate(0.5deg) scale(1.04); }
      70% { transform: translateX(-1px) translateY(1px) rotate(-0.3deg) scale(1.06); }
      80% { transform: translateX(1px) translateY(-1px) rotate(0.3deg) scale(1.04); }
      90% { transform: translateX(-1px) translateY(-1px) rotate(-0.5deg) scale(1.02); }
    }
    
    @keyframes attention-shake {
      0%, 100% { transform: translateX(0) translateY(0) rotate(0deg); }
      10% { transform: translateX(-2px) translateY(-1px) rotate(-1deg); }
      20% { transform: translateX(2px) translateY(1px) rotate(1deg); }
      30% { transform: translateX(-2px) translateY(1px) rotate(-0.5deg); }
      40% { transform: translateX(2px) translateY(-1px) rotate(0.5deg); }
      50% { transform: translateX(-2px) translateY(-1px) rotate(-1deg); }
      60% { transform: translateX(2px) translateY(1px) rotate(1deg); }
      70% { transform: translateX(-2px) translateY(1px) rotate(-0.5deg); }
      80% { transform: translateX(2px) translateY(-1px) rotate(0.5deg); }
      90% { transform: translateX(-2px) translateY(-1px) rotate(-1deg); }
    }
    
    .easter-egg-mysterious:hover {
      animation: mysterious-glow 1.5s ease-in-out infinite, mysterious-pulse 2s ease-in-out infinite, mysterious-shake 0.8s ease-in-out infinite !important;
      border-radius: 8px !important;
      transition: all 0.3s ease !important;
      cursor: help !important;
    }
    
    .easter-egg-mysterious {
      transition: all 0.3s ease !important;
    }
    
    .attention-needed {
      animation: attention-shake 1s ease-in-out 3 !important;
    }
  `;
  document.head.appendChild(hoverStyle);
  
  // Apply immediate hover effects to profile widget
  if (profileWidget) {
    profileWidget.classList.add('easter-egg-mysterious');
    
    // Track when user discovers the hover effect
    profileWidget.addEventListener('mouseenter', () => {
      profileDiscovered = true;
    });
    
    // Add click event for additional surprise
    profileWidget.addEventListener('click', (e) => {
      // Small visual feedback when clicked
      profileWidget.style.transform = 'scale(0.95)';
      setTimeout(() => {
        profileWidget.style.transform = 'scale(1)';
      }, 150);
      
      // Add a subtle message in console
      console.log('🎭 You found a hidden feature! Keep exploring...');
      const whispers = [
        '🫨 Acá la tierra se mueve seguido. A veces basta con nombrarla.',
        '🔵 Hay notas que se ponen de otro color si se lo pides con cariño.',
        '🐾 Hay alguien abajo a la derecha con poca paciencia.'
      ];
      console.log(whispers[Math.floor(Math.random() * whispers.length)]);
    });
  }
  
  // Apply immediate hover effects to menu button
  if (menuButton) {
    menuButton.classList.add('easter-egg-mysterious');
    
    // Track when user discovers the hover effect
    menuButton.addEventListener('mouseenter', () => {
      menuDiscovered = true;
    });
    
    // Add click event for additional surprise
    menuButton.addEventListener('click', (e) => {
      // Small visual feedback when clicked
      menuButton.style.transform = 'scale(0.95)';
      setTimeout(() => {
        menuButton.style.transform = 'scale(1)';
      }, 150);
      
      // Add a subtle message in console
      console.log('⋮ The dots hold secrets... 🔍');
    });
  }
  
  // After 5 minutes, shake undiscovered elements to draw attention
  const attentionTimer = setTimeout(() => {
    if (!profileDiscovered && profileWidget) {
      profileWidget.classList.add('attention-needed');
      setTimeout(() => {
        profileWidget.classList.remove('attention-needed');
      }, 3000); // Remove after 3 seconds (3 shake cycles)
    }
    
    if (!menuDiscovered && menuButton) {
      menuButton.classList.add('attention-needed');
      setTimeout(() => {
        menuButton.classList.remove('attention-needed');
      }, 3000); // Remove after 3 seconds (3 shake cycles)
    }
  }, 300000); // 5 minutes = 300,000 milliseconds
  window.addEventListener('pagehide', () => clearTimeout(attentionTimer), { once: true });
})();

// ─────────────────────────────────────────────────────────────────────────────
// Helpers compartidos por las sorpresas 4 a 6. Todo vive solo en la página: nada se guarda,
// nada sale a la red y recargar lo deja todo como estaba. Los colores salen del tema activo.
// ─────────────────────────────────────────────────────────────────────────────
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

UcursedntUtils.UI.injectStyles('ucd-egg-styles', `
  .ucd-egg-chip {
    position: fixed; top: 14px; left: 50%; z-index: 1000001;
    transform: translate(-50%, -8px); opacity: 0;
    max-width: min(440px, calc(100vw - 32px)); box-sizing: border-box;
    padding: 9px 14px; border-radius: 10px; font-size: 13px; line-height: 1.4; text-align: center;
    background: var(--body-bg, Canvas); color: inherit;
    border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
    box-shadow: 0 8px 24px rgba(0, 0, 0, .2);
    transition: opacity .25s ease, transform .25s ease; pointer-events: none;
  }
  .ucd-egg-chip.ucd-egg-in { opacity: 1; transform: translate(-50%, 0); }
  .ucd-egg-chip small { display: block; opacity: .65; font-size: 11px; margin-top: 2px; }
  .ucd-egg-bubble {
    position: absolute; right: 6px; bottom: 70px; width: max-content; max-width: 220px;
    padding: 8px 12px; border-radius: 12px 12px 2px 12px; font-size: 13px; line-height: 1.35;
    background: var(--body-bg, Canvas); color: inherit;
    border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
    box-shadow: 0 6px 18px rgba(0, 0, 0, .18); pointer-events: none;
    animation: ucd-egg-pop .18s ease-out;
  }
  @keyframes ucd-egg-pop { from { transform: scale(.6); opacity: 0; } to { transform: scale(1); opacity: 1; } }
  @keyframes ucd-egg-grumpy {
    0%, 100% { transform: rotate(0); } 25% { transform: rotate(-9deg); } 75% { transform: rotate(9deg); }
  }
  .ucd-ask-mascot.ucd-egg-grumpy { animation: ucd-egg-grumpy .25s linear 2; }
  .ucd-ask-mascot.ucd-egg-grumpy img { filter: sepia(.6) saturate(3) hue-rotate(-30deg); }
  .ucd-ask.ucd-egg-away { transition: transform 1.1s cubic-bezier(.6, -0.3, .7, 1), opacity 1.1s ease; transform: translateX(160px) rotate(540deg); opacity: 0; pointer-events: none; }
  .ucd-ask.ucd-egg-peek { transition: transform .8s ease, opacity .5s ease; transform: translateX(34px) rotate(-18deg); opacity: 1; }
  .ucd-ask.ucd-egg-back { transition: transform .5s ease; transform: none; opacity: 1; }
  @keyframes ucd-egg-quake {
    0%, 100% { transform: translate(0, 0) rotate(0); }
    10% { transform: translate(calc(var(--q) * -1px), calc(var(--q) * .5px)) rotate(calc(var(--q) * -.08deg)); }
    20% { transform: translate(calc(var(--q) * 1px), calc(var(--q) * -.6px)) rotate(calc(var(--q) * .1deg)); }
    30% { transform: translate(calc(var(--q) * -.8px), calc(var(--q) * -.4px)) rotate(0); }
    40% { transform: translate(calc(var(--q) * .9px), calc(var(--q) * .7px)) rotate(calc(var(--q) * -.06deg)); }
    50% { transform: translate(calc(var(--q) * -1px), 0) rotate(calc(var(--q) * .08deg)); }
    60% { transform: translate(calc(var(--q) * .7px), calc(var(--q) * -.7px)) rotate(0); }
    70% { transform: translate(calc(var(--q) * -.6px), calc(var(--q) * .6px)) rotate(calc(var(--q) * -.1deg)); }
    80% { transform: translate(calc(var(--q) * .5px), calc(var(--q) * .3px)) rotate(0); }
    90% { transform: translate(calc(var(--q) * -.3px), calc(var(--q) * -.2px)) rotate(0); }
  }
  .ucd-egg-quaking { animation: ucd-egg-quake .32s linear infinite; }
  .ucd-egg-crooked { transition: transform .35s cubic-bezier(.3, 1.6, .5, 1); cursor: grab; }
  .ucd-egg-roll { transition: color .4s ease; }
  @media (prefers-reduced-motion: reduce) {
    .ucd-egg-chip, .ucd-ask.ucd-egg-away, .ucd-ask.ucd-egg-peek, .ucd-ask.ucd-egg-back, .ucd-egg-crooked { transition: opacity .2s ease; }
    .ucd-ask-mascot.ucd-egg-grumpy, .ucd-egg-quaking, .ucd-egg-bubble { animation: none; }
  }
`);

// Mensaje flotante arriba al centro; se va solo
function eggSay(text, detail = '', ms = 4200) {
  document.querySelectorAll('.ucd-egg-chip').forEach(el => el.remove());
  const chip = document.createElement('div');
  chip.className = 'ucd-egg-chip';
  chip.setAttribute('role', 'status');
  chip.textContent = text;
  if (detail) {
    const small = document.createElement('small');
    small.textContent = detail;
    chip.appendChild(small);
  }
  document.body.appendChild(chip);
  requestAnimationFrame(() => requestAnimationFrame(() => chip.classList.add('ucd-egg-in')));
  setTimeout(() => {
    chip.classList.remove('ucd-egg-in');
    setTimeout(() => chip.remove(), 300);
  }, ms);
  return chip;
}

// Palabras escritas "al aire" (fuera de cualquier campo de texto)
const typedWords = [];
let typedBuffer = '';
let typedTimer = null;
function onTypedWord(word, handler) { typedWords.push({ word, handler }); }
document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
  const target = event.target;
  if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
  typedBuffer = (typedBuffer + event.key.toLowerCase()).slice(-16);
  clearTimeout(typedTimer);
  typedTimer = setTimeout(() => { typedBuffer = ''; }, 2500);
  for (const { word, handler } of typedWords) {
    if (typedBuffer.endsWith(word)) {
      typedBuffer = '';
      handler();
      break;
    }
  }
});

// Easter Egg 4: UCursitos tiene paciencia, pero no infinita
(function() {
  const LINES = ['¡Oye!', 'Ya po…', '¿Qué te pasa?', 'Me estái mareando 😵‍💫', 'Ya, suficiente.'];
  let pokes = [];
  let stage = 0;
  let away = false;
  let calmTimer = null;

  function bubble(root, text, ms = 1600) {
    root.querySelectorAll('.ucd-egg-bubble').forEach(el => el.remove());
    const b = document.createElement('div');
    b.className = 'ucd-egg-bubble';
    b.textContent = text;
    root.appendChild(b);
    setTimeout(() => b.remove(), ms);
  }

  function leave(root, mascot) {
    away = true;
    const panel = root.querySelector('.ucd-ask-panel');
    if (panel) panel.hidden = true;
    mascot.setAttribute('aria-expanded', 'false');
    bubble(root, 'Me voy a tomar once. Chao.', 1400);
    setTimeout(() => root.classList.add('ucd-egg-away'), 900);
    console.log('☕ UCursitos salió a tomar once. Vuelve en un ratito.');
    setTimeout(() => {
      mascot.classList.remove('ucd-egg-grumpy');
      root.classList.remove('ucd-egg-away');
      root.classList.add('ucd-egg-peek');
      bubble(root, '¿Ya se te pasó?', 2600);
      setTimeout(() => {
        root.classList.remove('ucd-egg-peek');
        root.classList.add('ucd-egg-back');
        setTimeout(() => {
          root.classList.remove('ucd-egg-back');
          away = false;
          stage = 0;
          pokes = [];
        }, 600);
      }, 2400);
    }, 20000);
  }

  // Delegado en captura: la mascota aparece después (askAI.js la crea de forma asíncrona)
  document.addEventListener('click', (event) => {
    const mascot = event.target.closest && event.target.closest('.ucd-ask-mascot');
    if (!mascot) return;
    const root = mascot.closest('.ucd-ask');
    if (away) {
      event.stopImmediatePropagation();
      return;
    }
    const now = Date.now();
    pokes = pokes.filter(t => now - t < 1400);
    pokes.push(now);
    clearTimeout(calmTimer);
    calmTimer = setTimeout(() => { stage = 0; pokes = []; mascot.classList.remove('ucd-egg-grumpy'); }, 4000);
    // Un par de clicks seguidos es normal (abre y cierra el panel). Ya molesto, cada click cuenta.
    if (stage === 0 && pokes.length < 4) return;

    // Desde aquí ya no es un click, es un pellizco: el panel no se abre
    event.stopImmediatePropagation();
    const panel = root.querySelector('.ucd-ask-panel');
    if (panel) panel.hidden = true;
    mascot.setAttribute('aria-expanded', 'false');
    pokes = [];
    if (stage >= LINES.length) {
      leave(root, mascot);
      return;
    }
    bubble(root, LINES[stage]);
    stage++;
    mascot.classList.remove('ucd-egg-grumpy');
    void mascot.offsetWidth;
    mascot.classList.add('ucd-egg-grumpy');
  }, true);
})();

// Easter Egg 5: en Chile, un temblor se reconoce al tiro
(function() {
  let quakes = 0;
  let lastQuake = 0;
  let quaking = false;

  const REPORTS = [
    ['Temblorcito nomás.', 'Nadie se paró de la silla.'],
    ['Ya, ese se sintió.', 'Alguien ya preguntó «¿está temblando?» en el grupo del curso.'],
    ['¡Ese estuvo bueno!', 'Los de intercambio están en la calle. Los chilenos siguen estudiando.']
  ];

  // Lo chueco se endereza con un click (ese click no hace nada más)
  function straightenOnClick(elements) {
    const crooked = new Set(elements);
    const onClick = (event) => {
      const el = Array.from(crooked).find(e => e.contains(event.target));
      if (!el) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      crooked.delete(el);
      el.style.transform = '';
      setTimeout(() => el.classList.remove('ucd-egg-crooked'), 400);
      if (!crooked.size) {
        document.removeEventListener('click', onClick, true);
        eggSay('Todo en su lugar. 💪','Nada que una buena norma sísmica no aguante.');
      }
    };
    document.addEventListener('click', onClick, true);
  }

  function tilt() {
    const candidates = Array.from(document.querySelectorAll(
      '#body h1, #body .box, #body table, #body img, #navigation-wrapper h1, #widget_perfil'
    )).filter(el => {
      const r = el.getBoundingClientRect();
      return r.width > 40 && r.height > 16 && r.bottom > 0 && r.top < window.innerHeight;
    });
    // Sin anidados: si un elemento contiene a otro elegido, se queda solo el de afuera
    const picked = [];
    for (const el of candidates.sort(() => Math.random() - .5)) {
      if (picked.length >= 5) break;
      if (picked.some(p => p.contains(el) || el.contains(p))) continue;
      picked.push(el);
    }
    picked.forEach(el => {
      const angle = (Math.random() < .5 ? -1 : 1) * (1.5 + Math.random() * 3.5);
      el.classList.add('ucd-egg-crooked');
      el.style.transform = `rotate(${angle.toFixed(1)}deg)`;
    });
    if (picked.length) straightenOnClick(picked);
    return picked.length;
  }

  onTypedWord('temblor', () => {
    if (quaking) return;
    const now = Date.now();
    quakes = now - lastQuake < 90000 ? quakes + 1 : 0;
    lastQuake = now;
    const level = Math.min(quakes, REPORTS.length - 1);
    const magnitude = (4 + level * 1.3 + Math.random() * .9).toFixed(1).replace('.', ',');
    const [title, detail] = REPORTS[level];

    quaking = true;
    const target = document.body;
    if (!reducedMotion) {
      target.style.setProperty('--q', String(3 + level * 4));
      target.classList.add('ucd-egg-quaking');
    }
    eggSay(`🫨 Magnitud ${magnitude}. ${title}`, detail, 5200);
    setTimeout(() => {
      target.classList.remove('ucd-egg-quaking');
      target.style.removeProperty('--q');
      quaking = false;
      if (level === REPORTS.length - 1) {
        quakes = -1;
        if (tilt()) setTimeout(() => eggSay('Quedaron algunas cosas chuecas…', 'Tú sabrás qué hacer con ellas.', 4500), 900);
      }
    }, 1600 + level * 900);
  });
})();

// Easter Egg 6: en Chile se aprueba con nota azul
(function() {
  const table = UcursedntUtils.Ucursos.findGradesTable();
  if (!table) return;
  let busy = false;

  function roll(el, from, to, ms) {
    return new Promise(resolve => {
      const start = performance.now();
      const step = (t) => {
        const k = Math.min(1, (t - start) / ms);
        const eased = 1 - Math.pow(1 - k, 3);
        el.textContent = (from + (to - from) * eased).toFixed(1);
        if (k < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  onTypedWord('azul', async () => {
    if (busy) return;
    const reds = Array.from(table.querySelectorAll('td.number h1 > span.wrong'))
      .map(el => ({ el, text: el.textContent, value: parseFloat(el.textContent.replace(',', '.')) }))
      .filter(g => !isNaN(g.value));
    if (!reds.length) {
      eggSay('Ya está todo azul. 💙', 'Así se hace.');
      return;
    }
    busy = true;
    // Un azul medio que se lee bien en el tema claro y en el oscuro
    const blue = '#3d8fd6';
    const ms = reducedMotion ? 1 : 1400;
    await Promise.all(reds.map(g => {
      g.el.classList.remove('wrong');
      g.el.classList.add('ucd-egg-roll');
      g.el.style.color = blue;
      return roll(g.el, g.value, 7, ms);
    }));
    eggSay('Todo azul. ¡Felicitaciones! 🎉', 'Bueno… en tus sueños. A estudiar.', 3800);
    setTimeout(async () => {
      await Promise.all(reds.map(g => {
        g.el.style.color = '';
        g.el.classList.add('wrong');
        return roll(g.el, 7, g.value, ms).then(() => {
          g.el.textContent = g.text;
          g.el.classList.remove('ucd-egg-roll');
        });
      }));
      busy = false;
    }, 3600);
  });
})();

})();
