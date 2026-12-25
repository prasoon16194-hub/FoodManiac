const html = htm.bind(React.createElement), { useState, useEffect } = React;
const api = async (url, method = 'GET', body) => {
  const r = await fetch('/api/' + url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
};
const form = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };
const input = (name, label, type = 'text', value) => html`<input name=${name} placeholder=${label} aria-label=${label} type=${type} defaultValue=${value} required />`;
const every = (ms, f, deps = []) => useEffect(() => { const t = setInterval(() => f().catch(() => {}), ms); return () => clearInterval(t); }, deps);
const saved = () => { try { return JSON.parse(localStorage.getItem('cart')) || {}; } catch { return {}; } };
const PHOTO = f => `https://commons.wikimedia.org/wiki/Special:FilePath/${f}?width=900`;
const PHOTOS = ['Indian_Thali.jpg', 'Sindhi_Biryani.JPG', 'Chicken_Qaurma.jpg', 'Vegetarian_Thali.jpg'];
const ICON = { 'North Indian': '🍛', Chinese: '🍜', 'Fast Food': '🍔', Beverages: '🥤' };
const startTheme = () => { try { const t = localStorage.getItem('theme'); if (t) return t; } catch {} return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; };
function Hero() {
  const [i, setI] = useState(0);
  useEffect(() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const t = setInterval(() => setI(n => (n + 1) % PHOTOS.length), 5000); return () => clearInterval(t); }, []);
  return html`<header className="hero">${PHOTOS.map((p, n) => html`<div key=${p} className=${n === i ? 'slide on' : 'slide'} style=${{ backgroundImage: `url(${PHOTO(p)})` }}></div>`)}
    <div><h1>Eat like a FoodManiac</h1><p>Hot food from our kitchen and partner restaurants.</p></div></header>`;
}
const CATS = ['North Indian', 'Chinese', 'Fast Food', 'Beverages'], STATUS = ['received', 'cooking', 'ready', 'delivered'];

function App() {
  const [page, setPage] = useState('Menu'), [user, setUser] = useState(null), [menu, setMenu] = useState([]);
  const [theme, setTheme] = useState(startTheme);
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('theme', theme); } catch {} }, [theme]);
  const [cart, setCart] = useState(saved), [msg, setMsg] = useState(''), [cat, setCat] = useState('All'), [find, setFind] = useState('');
  const run = f => async e => { try { setMsg(''); await f(e); } catch (x) { setMsg(x.message); } };
  const load = run(async () => setMenu(await api('menu')));
  useEffect(() => { load(); run(async () => setUser(await api('me')))(); }, []);
  useEffect(() => { try { localStorage.setItem('cart', JSON.stringify(cart)); } catch {} }, [cart]);
  every(15000, async () => setMenu(await api('menu')));
  const go = p => { setPage(p); setMsg(''); if (p === 'Menu') load(); };
  const pick = m => { if (lines.some(l => l.partner_id !== m.partner_id)) return setMsg('Your cart has food from another restaurant. Finish or empty it first.'); add(m.item_id, 1); };
  const add = (id, n) => setCart(c => { const x = { ...c, [id]: Math.max(0, Math.min(20, (c[id] || 0) + n)) }; if (!x[id]) delete x[id]; return x; });
  const lines = menu.filter(m => cart[m.item_id]), total = lines.reduce((s, m) => s + m.price * cart[m.item_id], 0);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  let details = {};
  try { details = JSON.parse(localStorage.getItem('details' + user?.id)) || {}; } catch {}
  const order = run(async e => {
    const r = await api('orders', 'POST', { ...form(e), items: lines.map(m => ({ id: m.item_id, qty: cart[m.item_id] })) });
        if (user) try { localStorage.setItem('details' + user.id, JSON.stringify(form(e))); } catch {}
    setCart({}); load(); setMsg(`Order placed. Your order ID is ${r.orderId}. Track it with your phone number.`);
  });
  const pages = ['Menu', `Cart (${count})`, 'Track order', ...(!user ? ['Login'] : user.role === 'customer' ? ['My orders'] : ['Dashboard'])];

  return html`<div><nav className="bar">
    <b onClick=${() => go('Menu')}><img src="logo.svg" alt="" width="36" height="36" /> FoodManiac</b>
    <div className="links">${['Menu', 'Track order', ...(!user ? [] : user.role === 'customer' ? ['My orders'] : ['Dashboard'])].map(p => html`
      <button key=${p} className=${page === p ? 'on' : ''} onClick=${() => go(p)}>${p}</button>`)}</div>
    <div className="actions">
      <button aria-label="Switch light or dark theme" onClick=${() => setTheme(theme === 'dark' ? 'light' : 'dark')}>${theme === 'dark' ? '☀️' : '🌙'}</button>
      <button className="go" onClick=${() => go('Cart')}>Cart (${count})</button>
      ${user ? html`<details><summary>👤 ${user.name.split(' ')[0]}</summary>
          <button onClick=${run(async () => { await api('logout', 'POST'); setUser(null); go('Menu'); })}>Log out</button></details>`
        : html`<button onClick=${() => go('Login')}>Log in</button>`}
    </div></nav>
  <main>${msg && html`<p className="msg" role="status">${msg}</p>`}
  ${(page === 'Menu' || page === 'Cart') && html`<div><${Hero} />
    <div className="row">${['All', ...CATS].map(c => html`<button key=${c} className=${cat === c ? 'go' : ''} onClick=${() => setCat(c)}>${c}</button>`)}
    <input placeholder="Search dishes" aria-label="Search dishes" onChange=${e => setFind(e.target.value.toLowerCase())} /></div>
    <div className="grid">${menu.filter(m => (cat === 'All' || m.category === cat) && (m.name + ' ' + m.restaurant).toLowerCase().includes(find)).map(m => html`
      <div className="card" key=${m.item_id}><div className="pic">${m.image ? html`<img src=${m.image} alt=${m.name} />` : ICON[m.category]}</div><h3>${m.name}</h3><p>${m.restaurant}<br /><b>₹${m.price}</b></p>
      <button className="go" disabled=${!m.stock} onClick=${() => pick(m)}>${m.stock ? `Add to cart${cart[m.item_id] ? ` (${cart[m.item_id]})` : ''}` : 'Sold out'}</button></div>`)}</div></div>`}
  ${page === 'Cart' && html`<div className="shade" onClick=${() => go('Menu')}></div><aside className="drawer"><button onClick=${() => go('Menu')}>✕ Close</button>${msg && html`<p className="msg">${msg}</p>`}${lines.length ? html`<div><h2>Your cart</h2>
    ${lines.map(m => html`<div className="row" key=${m.item_id}><span>${m.name}, ₹${m.price}</span><button onClick=${() => add(m.item_id, -1)}>−</button>${cart[m.item_id]}<button onClick=${() => add(m.item_id, 1)}>+</button></div>`)}
    <h3>Total: ₹${total} (cash on delivery)</h3>
    <form onSubmit=${order}>${input('name', 'Your name', 'text', details.name || user?.name)}${input('phone', '10-digit phone', 'tel', details.phone)}${input('address', 'Delivery address', 'text', details.address)}<button className="go">Place order</button></form></div>`
    : html`<p>Your cart is empty. Add a dish from the menu.</p>`}</aside>`}
  ${page === 'Login' && html`<${Login} run=${run} done=${u => { setUser(u); go(u.role === 'customer' ? 'Menu' : 'Dashboard'); }} />`}
  ${page === 'Track order' && html`<${Track} run=${run} />`}
  ${page === 'My orders' && html`<${Mine} reorder=${items => { if (!items.length) return setMsg('Those dishes are not available right now.'); setCart(Object.fromEntries(items.map(i => [i.item_id, i.qty]))); go('Cart'); }} />`}
  ${page === 'Dashboard' && html`<${Admin} run=${run} role=${user?.role} />`}
  ${page === 'Menu' && count > 0 && html`<button className="go float" onClick=${() => go('Cart')}>View cart: ${count} items, ₹${total}</button>`}
  <p className="credit">Photos from Wikimedia Commons: ${PHOTOS.map((p, n) => html`<a key=${p} href=${'https://commons.wikimedia.org/wiki/File:' + p}>${n + 1}</a> `)}</p>
  </main></div>`;
}
function Login({ run, done }) {
  const [role, setRole] = useState('customer'), [reg, setReg] = useState(false), [sent, setSent] = useState(false);
  const names = { customer: 'Customer', partner: 'Partner restaurant', admin: 'Admin' };
  const signup = reg && role !== 'admin';
  const submit = run(async e => {
    const u = await api(signup ? 'register' : 'login', 'POST', { ...form(e), role });
    if (u.pending) { setSent(true); setReg(false); } else done(u);
  });
  return html`<div className="card box"><div className="row">${Object.keys(names).map(r => html`<button key=${r} className=${r === role ? 'go' : ''} onClick=${() => { setRole(r); setReg(false); setSent(false); }}>${names[r]}</button>`)}</div>
    <h2>${names[role]} ${signup ? 'sign up' : 'login'}</h2>${sent && html`<p className="msg">Request sent. You can log in after the admin approves it.</p>`}
    <form key=${role + signup} onSubmit=${submit}>${signup && input('name', 'Your name')}${signup && role === 'partner' && input('restaurant', 'Restaurant name')}${signup && input('phone', '10-digit phone', 'tel')}${input('email', 'Email', 'email')}${input('password', 'Password', 'password')}
    <button className="go">${signup ? 'Create account' : 'Log in'}</button></form>
    ${role !== 'admin' && html`<p><button onClick=${() => setReg(!reg)}>${reg ? 'I already have an account' : role === 'partner' ? 'Register my restaurant' : 'Create a new account'}</button></p>`}</div>`;
}
function Track({ run }) {
  const [o, setO] = useState(null), [url, setUrl] = useState('');
  every(10000, async () => { if (url) setO(await api(url)); }, [url]);
  const search = run(async e => {
    const f = form(e); setO(null); setUrl('');
    const u = `orders/${encodeURIComponent(f.id)}?phone=${encodeURIComponent(f.phone)}`;
    setO(await api(u)); setUrl(u);
  });
  const step = o ? STATUS.indexOf(o.status) : -1;
  return html`<div><h2>Track your order</h2>
    <form onSubmit=${search}>${input('id', 'Order ID', 'number')}${input('phone', 'Phone used for the order', 'tel')}<button className="go">Track</button></form>
    ${o && html`<div className="card track"><h3>Order ${o.order_id}, ₹${o.total_amount}</h3>
      ${o.status === 'cancelled' ? html`<p className="msg">This order was cancelled.</p>` : html`<ol className="steps">
        ${STATUS.map((s, i) => html`<li key=${s} className=${i <= step ? 'done' : ''}><span>${['🧾', '🍳', '🛍️', '✅'][i]}</span>${s}</li>`)}</ol>`}</div>`}</div>`;
}
function Mine({ reorder }) {
  const [list, setList] = useState([]), [error, setError] = useState('');
  const load = async () => setList(await api('orders/mine'));
  useEffect(() => { load().catch(e => setError(e.message)); }, []);
  every(10000, load);
  const cancel = async id => {
    if (!confirm('Cancel order ' + id + '?')) return;
    try { setError(''); await api(`orders/${id}/cancel`, 'POST'); } catch (e) { setError(e.message); }
    load().catch(() => {});
  };
  return html`<div><h2>My orders</h2>${error && html`<p className="msg">${error}</p>`}
    ${list.map(o => html`<div className="card row" key=${o.order_id}><span>Order ${o.order_id}: ₹${o.total_amount}, ${o.status}, ${new Date(o.order_date).toLocaleString()}</span>
          <button onClick=${() => api(`orders/${o.order_id}/items`).then(reorder).catch(e => setError(e.message))}>Reorder</button>
    ${o.status === 'received' && html`<button onClick=${() => cancel(o.order_id)}>Cancel order</button>`}</div>`)}
    ${!list.length && html`<p>No orders yet.</p>`}</div>`;
}
function Admin({ run, role }) {
  const [d, setD] = useState(null), [edit, setEdit] = useState({});
  const load = run(async () => setD(await api('staff')));
  useEffect(() => { load(); }, []);
  every(10000, async () => setD(await api('staff')));
  if (!d) return html`<p>Loading</p>`;
  const save = run(async e => {
    const f = form(e); await api('staff/menu', 'POST', { ...f, item_id: edit.item_id, price: +f.price, stock: +f.stock });
    setEdit({}); await load();
  });
  return html`<div><h2>${role === 'admin' ? 'Admin dashboard' : 'Restaurant dashboard'}</h2><p>Today: ${d.today.orders} orders, ₹${d.today.sales} in sales</p><button onClick=${load}>Refresh</button>
    ${d.partners.length > 0 && html`<h3>Partner restaurants</h3>`}${d.partners.map(p => html`<div className="row card" key=${p.user_id}><span>${p.restaurant} (${p.name}, ${p.phone})</span>
      <button className=${p.approved ? '' : 'go'} onClick=${run(async () => { await api('staff/partners/' + p.user_id, 'PUT', { approved: !p.approved }); await load(); })}>${p.approved ? 'Suspend' : 'Approve'}</button></div>`)}
        <h3>Top-selling dishes</h3>
    ${!d.top.length && html`<p>No sales yet.</p>`}
    ${d.top.map(t => html`<div key=${t.name} style=${{ margin: '10px 0' }}>${t.name}: ${t.sold} sold
      <div style=${{ height: '10px', borderRadius: '5px', background: 'var(--accent)', width: (t.sold / d.top[0].sold * 100) + '%' }}></div></div>`)}
      <h3>Orders</h3>${d.orders.map(o => html`<div className="card" key=${o.order_id}><b>Order ${o.order_id}</b>: ${o.items}, ₹${o.total_amount}<br />${o.customer_name}, ${o.customer_phone}, ${o.delivery_address}<br />
      <select disabled=${o.status === 'cancelled'} value=${o.status} aria-label="Status" onChange=${run(async e => { await api('staff/orders/' + o.order_id, 'PUT', { status: e.target.value }); await load(); })}>${(o.status === 'cancelled' ? ['cancelled'] : STATUS).map(s => html`<option key=${s}>${s}</option>`)}</select></div>`)}
    <h3>${edit.item_id ? 'Edit dish' : 'Add a dish'}</h3>
    <form key=${edit.item_id || 'new'} onSubmit=${save}>${input('name', 'Name', 'text', edit.name)}
      <select name="category" defaultValue=${edit.category}>${CATS.map(c => html`<option key=${c}>${c}</option>`)}</select>
      ${input('price', 'Price', 'number', edit.price)}${input('stock', 'Stock', 'number', edit.stock)}
      <input name="image" placeholder="Image URL (optional)" defaultValue=${edit.image || ''} />
      <button className="go">Save dish</button></form>
    ${d.menu.map(m => html`<div className="row" key=${m.item_id}><span>${m.name}, ₹${m.price}, stock ${m.stock}${m.stock < 10 ? ' (low)' : ''}</span>
      <button onClick=${() => setEdit(m)}>Edit</button>
      <button onClick=${run(async () => { await api('staff/menu/' + m.item_id, 'DELETE'); await load(); })}>Remove</button></div>`)}</div>`;
}
ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} />`);
