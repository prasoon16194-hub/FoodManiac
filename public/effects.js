(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const move = (el, frames, ms) => { if (!calm) return el.animate(frames, ms); };
  const make = (tag, text, css) => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.style.cssText = 'position:fixed;z-index:20;' + css;
    document.body.appendChild(el);
    return el;
  };
  const toast = text => {
    const t = make('div', text, 'left:50%;translate:-50%;bottom:90px;background:#2a1810;color:#fff;padding:10px 18px;border-radius:30px');
    t.setAttribute('role', 'status');
    move(t, [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], 300);
    setTimeout(() => t.remove(), 2200);
  };

  // Greeting based on the time of day
  const hour = new Date().getHours();
  toast(hour < 12 ? 'Good morning! Breakfast time?' : hour < 17 ? 'Good afternoon! Hungry?' : 'Good evening! What’s for dinner?');

  // Message and cart bounce when a dish is added
  document.addEventListener('click', e => {
    const b = e.target.closest('.grid .card button');
    if (!b) return;
    const name = b.closest('.card').querySelector('h3').textContent;
    setTimeout(() => {
      if (document.querySelector('.msg')?.textContent.includes('another restaurant')) return;
      toast(name + ' added to cart 🛒');
      const cart = [...document.querySelectorAll('nav button')].find(x => x.textContent.startsWith('Cart'));
      if (cart) move(cart, [{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], 400);
    }, 50);
  });

  // Dish cards tilt towards the mouse
  document.addEventListener('pointermove', e => {
    const card = e.target.closest?.('.grid .card');
    if (!card || calm || e.pointerType !== 'mouse') return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `perspective(600px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
    card.onpointerleave = () => card.style.transform = '';
  });

  // Back to top button
  const up = make('button', '↑', 'right:16px;bottom:16px;width:48px;display:none');
  up.setAttribute('aria-label', 'Back to top');
  up.onclick = () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  addEventListener('scroll', () => up.style.display = scrollY > 400 ? 'block' : 'none');

  // Food confetti when an order is placed
  let last = '';
  new MutationObserver(() => {
    const text = document.querySelector('.msg')?.textContent || '';
    if (text !== last && text.startsWith('Order placed') && !calm) {
      for (let i = 0; i < 30; i++) {
        const f = make('span', ['🍕', '🍔', '🍜', '🍛'][i % 4], `top:-40px;left:${Math.random() * 95}vw;font-size:28px;pointer-events:none`);
        f.animate([{ transform: 'none' }, { transform: 'translateY(110vh) rotate(360deg)' }], 1500 + Math.random() * 1500).onfinish = () => f.remove();
      }
    }
    last = text;
  }).observe(document.getElementById('root'), { subtree: true, childList: true, characterData: true });
})();