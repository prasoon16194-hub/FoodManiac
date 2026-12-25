(() => {
  // 1. New look: plain background with a slow colour shift, app-style cards
  const css = document.createElement('style');
  css.textContent = `
:root{--bg:#f7f7f8;--card:#fff;--line:#e6e6ea}
:root[data-theme=dark]{--bg:#121214;--card:#1e1e22;--line:#323238}
body::before{opacity:1;background:linear-gradient(120deg,var(--bg),color-mix(in srgb,var(--accent) 9%,var(--bg)),var(--bg));background-size:300% 300%;animation:drift 14s ease-in-out infinite alternate}
@keyframes drift{from{background-position:0 0}to{background-position:100% 100%}}
nav{box-shadow:0 2px 12px #0001;border-bottom:0}main{max-width:1200px}
.hero + .row{flex-wrap:nowrap;overflow-x:auto;padding:8px 2px}
.hero + .row button{flex:none;font-weight:600}
.hero + .row button:nth-of-type(2)::before{content:"🍛 "}.hero + .row button:nth-of-type(3)::before{content:"🍜 "}
.hero + .row button:nth-of-type(4)::before{content:"🍔 "}.hero + .row button:nth-of-type(5)::before{content:"🥤 "}
.hero + .row input{flex:1;min-width:200px}
.grid{grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:20px}
.grid .card{padding:0 14px 14px;overflow:hidden;box-shadow:0 2px 10px #0000000f}
.grid .card:hover{box-shadow:0 14px 30px #00000026}
.grid .pic{height:180px;margin:0 -14px;border-radius:0;background-size:cover;background-position:center}
.grid h3{margin:12px 0 0}.grid p{margin:4px 0 12px}
.pic.has-photo{font-size:0}
@media(max-width:600px){.grid{grid-template-columns:1fr;gap:14px}}`;
  document.head.appendChild(css);

  // 2. A photo for every dish, taken from the lead image of a Wikipedia article
  const ARTICLES = {
    'Butter Chicken': 'Butter_chicken', 'Dal Makhani': 'Dal_makhani', 'Paneer Tikka': 'Paneer_tikka',
    'Chicken Biryani': 'Biryani', 'Hakka Noodles': 'Chow_mein', 'Chilli Chicken': 'Chilli_chicken',
    'Fried Rice': 'Fried_rice', 'Manchurian Gravy': 'Gobi_manchurian', 'Veg Burger': 'Veggie_burger',
    'Chicken Burger': 'Chicken_sandwich', 'French Fries': 'French_fries', 'Pizza Margherita': 'Pizza_Margherita',
    'Sweet Lassi': 'Lassi', 'Masala Chai': 'Masala_chai'
  };
  const cache = {}, credited = new Set();
  const credit = document.createElement('p');
  credit.style.cssText = 'text-align:center;font-size:12px;opacity:.6;padding:0 16px';
  credit.textContent = 'Dish photo sources: ';
  document.body.appendChild(credit);

  const photo = title => cache[title] ||= fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title))
    .then(r => r.ok ? r.json() : null)
    .then(d => d?.thumbnail?.source || null)
    .catch(() => null);

  const paint = () => document.querySelectorAll('.grid .card').forEach(card => {
    const pic = card.querySelector('.pic'), name = card.querySelector('h3')?.textContent;
    if (!pic || pic.querySelector('img') || pic.dataset.dish === name) return; // your own image links win
    pic.dataset.dish = name;
    const title = ARTICLES[name] || name.replace(/ /g, '_');
    photo(title).then(src => {
      if (!src || pic.dataset.dish !== name) return;
      pic.style.backgroundImage = `url("${src}")`;
      pic.classList.add('has-photo');
      pic.setAttribute('role', 'img');
      pic.setAttribute('aria-label', name);
      if (credited.has(title)) return;
      credited.add(title);
      const a = document.createElement('a');
      a.href = 'https://en.wikipedia.org/wiki/' + title;
      a.textContent = name;
      credit.append(a, ' ');
    });
  });
  new MutationObserver(paint).observe(document.getElementById('root'), { subtree: true, childList: true });
  paint();
})();
