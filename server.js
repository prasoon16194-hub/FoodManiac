require('dotenv').config();
const express = require('express'), mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs'), session = require('cookie-session');
const env = process.env, prod = env.NODE_ENV === 'production';
if (prod && !env.SESSION_SECRET) throw new Error('Set SESSION_SECRET');
const db = mysql.createPool({ uri: env.DATABASE_URL, decimalNumbers: true, connectionLimit: 3,
  ssl: env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2' } : undefined });
const app = express();
app.set('trust proxy', 1);
app.use(express.json(), express.static('public'));
app.use(session({ name: 'sid', secret: env.SESSION_SECRET || 'dev-only', httpOnly: true, sameSite: 'lax', secure: prod, maxAge: 864e5 }));

const CATS = ['North Indian', 'Chinese', 'Fast Food', 'Beverages'];
const STATUS = ['received', 'cooking', 'ready', 'delivered'];
const wrap = f => (req, res) => f(req, res).catch(e => {
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ error: e.status ? e.message : 'Server error' });
});
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const q = async (sql, p) => (await db.query(sql, p))[0];
// Admin sees everything; a partner sees only their own dishes and orders
const staff = f => wrap(async (req, res) => {
  const [u] = await q('SELECT user_id,role,approved FROM users WHERE user_id=?', [req.session.user?.id || 0]);
  if (!u || u.role === 'customer' || !u.approved) fail('Staff login required', 403);
  await f(req, res, u.role === 'admin' ? null : u.user_id);
});
app.post('/api/register', wrap(async (req, res) => {
  const { name = '', phone = '', email = '', password = '', role, restaurant = '' } = req.body;
  const partner = role === 'partner';
  if (partner && !restaurant.trim()) fail('Enter your restaurant name');
  if (!name.trim() || !/^[6-9]\d{9}$/.test(phone) || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8)
    fail('Enter name, 10-digit phone, valid email and a password of 8+ characters');
  try {
    const r = await q('INSERT INTO users(name,phone,email,password,role,restaurant,approved) VALUES(?,?,?,?,?,?,?)', [name.trim(), phone, email.toLowerCase(), await bcrypt.hash(password, 10), partner ? 'partner' : 'customer', partner ? restaurant.trim() : null, !partner]);
    if (partner) return res.json({ pending: true });
    req.session.user = { id: r.insertId, name: name.trim(), role: 'customer' };
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') fail('Email already registered'); throw e; }
  res.json(req.session.user);
}));
const tries = new Map();
app.post('/api/login', wrap(async (req, res) => {
  const ip = req.headers['x-nf-client-connection-ip'] || req.ip;
  const t = tries.get(ip), now = Date.now();
  const a = t && now - t.at < 9e5 ? t : { n: 0, at: now };
  if (a.n >= 5) fail('Too many attempts. Try again in 15 minutes', 429);
  const [u] = await q('SELECT * FROM users WHERE email=?', [String(req.body.email).toLowerCase()]);
  if (!u || !await bcrypt.compare(String(req.body.password), u.password)) {
    a.n++; tries.set(ip, a); fail('Wrong email or password', 401);
  }
  if (u.role !== req.body.role) fail(`This is a ${u.role} account. Choose that login tab`, 403);
  if (!u.approved) fail('Your restaurant is waiting for admin approval', 403);
  tries.delete(ip);
  req.session.user = { id: u.user_id, name: u.name, role: u.role };
  res.json(req.session.user);
}));
app.post('/api/logout', (req, res) => { req.session = null; res.json({}); });
app.get('/api/me', (req, res) => res.json(req.session.user || null));

app.get('/api/menu', wrap(async (req, res) => res.json(await q(`SELECT m.*, COALESCE(u.restaurant,'FoodManiac Kitchen') restaurant FROM menu_items m LEFT JOIN users u ON u.user_id=m.partner_id
  WHERE m.is_active=1 AND (m.partner_id IS NULL OR u.approved=1) ORDER BY m.category,m.name`))));

app.post('/api/orders', wrap(async (req, res) => {
  const { name = '', phone = '', address = '', items = [] } = req.body;
  if (!name.trim() || !/^[6-9]\d{9}$/.test(phone) || !address.trim()) fail('Enter name, 10-digit phone and address');
  if (!Array.isArray(items) || !items.length || items.length > 50) fail('Your cart is empty');
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    let total = 0, partner; const lines = new Map();
    for (const { id, qty } of items) {
      if (!Number.isInteger(qty) || qty < 1 || qty > 20 || lines.has(id)) fail('Invalid quantity');
      const [[m]] = await c.query('SELECT * FROM menu_items WHERE item_id=? AND is_active=1 FOR UPDATE', [id]);
      if (!m || m.stock < qty) fail(`${m?.name || 'An item'} is out of stock`);
      if (partner !== undefined && partner !== m.partner_id) fail('Order from one restaurant at a time');
      partner = m.partner_id;
      if (partner && !(await c.query('SELECT 1 FROM users WHERE user_id=? AND approved=1', [partner]))[0].length) fail('This restaurant is not available');
      await c.query('UPDATE menu_items SET stock=stock-? WHERE item_id=?', [qty, id]);
      total += m.price * qty; lines.set(id, [qty, m.price]);
    }
    const [o] = await c.query('INSERT INTO orders(user_id,partner_id,total_amount,customer_name,customer_phone,delivery_address) VALUES(?,?,?,?,?,?)',
      [req.session.user?.id || null, partner, total, name.trim(), phone, address.trim()]);
    for (const [id, [qty, price]] of lines) await c.query('INSERT INTO order_items VALUES(?,?,?,?)', [o.insertId, id, qty, price]);
    await c.commit(); res.json({ orderId: o.insertId });
  } catch (e) { await c.rollback(); throw e; } finally { c.release(); }
}));
app.post('/api/orders/:id/cancel', wrap(async (req, res) => {
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    const [r] = await c.query("UPDATE orders SET status='cancelled' WHERE order_id=? AND user_id=? AND status='received'",
      [req.params.id, req.session.user?.id || 0]);
    if (!r.affectedRows) fail('This order can no longer be cancelled');
    await c.query('UPDATE menu_items m JOIN order_items i USING(item_id) SET m.stock=m.stock+i.quantity WHERE i.order_id=?', [req.params.id]);
    await c.commit();
    res.json({});
  } catch (e) { await c.rollback(); throw e; } finally { c.release(); }
}));
app.get('/api/orders/:id/items', wrap(async (req, res) => res.json(await q(
  "SELECT i.item_id, LEAST(i.quantity, m.stock) qty FROM order_items i JOIN orders o USING(order_id) JOIN menu_items m USING(item_id) WHERE o.order_id=? AND o.user_id=? AND m.is_active=1 AND m.stock>0",
  [req.params.id, req.session.user?.id || 0]))));
app.get('/api/orders/mine', wrap(async (req, res) => res.json(await q('SELECT order_id,total_amount,status,order_date FROM orders WHERE user_id=? ORDER BY order_id DESC', [req.session.user?.id || 0]))));
// Public tracking: needs ID and phone, so strangers cannot browse orders
app.get('/api/orders/:id', wrap(async (req, res) => {
  const [o] = await q('SELECT order_id,total_amount,status FROM orders WHERE order_id=? AND customer_phone=?', [req.params.id, req.query.phone || '']);
  if (!o) fail('No order matches that ID and phone', 404);
  res.json(o);
}));

app.get('/api/staff', staff(async (req, res, pid) => {
  const p = [pid, pid];
  res.json({
    orders: await q(`SELECT o.*, GROUP_CONCAT(CONCAT(i.quantity,' x ',m.name) SEPARATOR ', ') items FROM orders o
      JOIN order_items i USING(order_id) JOIN menu_items m USING(item_id) WHERE (? IS NULL OR o.partner_id=?) GROUP BY o.order_id ORDER BY o.order_id DESC LIMIT 100`, p),
    menu: await q('SELECT * FROM menu_items WHERE is_active=1 AND (? IS NULL OR partner_id=?) ORDER BY category,name', p),
        top: await q(`SELECT m.name, SUM(i.quantity) sold FROM order_items i JOIN orders o USING(order_id) JOIN menu_items m USING(item_id)
      WHERE o.status<>'cancelled' AND (? IS NULL OR o.partner_id=?) GROUP BY m.item_id, m.name ORDER BY sold DESC LIMIT 5`, p),
    today: (await q('SELECT COUNT(*) orders, COALESCE(SUM(total_amount),0) sales FROM orders WHERE DATE(order_date)=CURDATE()  AND status<>\'cancelled\' AND (? IS NULL OR partner_id=?)', p))[0],
    partners: pid ? [] : await q("SELECT user_id,restaurant,name,phone,approved FROM users WHERE role='partner' ORDER BY approved,user_id")
  });
}));
app.put('/api/staff/orders/:id', staff(async (req, res, pid) => {
  if (!STATUS.includes(req.body.status)) fail('Bad status');
  await q('UPDATE orders SET status=? WHERE order_id=? AND status<>\'cancelled\' AND (? IS NULL OR partner_id=?)', [req.body.status, req.params.id, pid, pid]); res.json({});
}));
app.put('/api/staff/partners/:id', staff(async (req, res, pid) => {
  if (pid) fail('Admin only', 403);
  await q("UPDATE users SET approved=? WHERE user_id=? AND role='partner'", [!!req.body.approved, req.params.id]); res.json({});
}));
app.post('/api/staff/menu', staff(async (req, res, pid) => {
  const { item_id, name, category, price, stock, image = '' } = req.body;
  if (!name?.trim() || !CATS.includes(category) || !(price > 0) || !Number.isInteger(stock) || stock < 0) fail('Check name, category, price and stock');
  const v = [name.trim(), category, price, stock, image || null];
  if (item_id) await q('UPDATE menu_items SET name=?,category=?,price=?,stock=?,image=? WHERE item_id=? AND (? IS NULL OR partner_id=?)', [...v, item_id, pid, pid]);
  else await q('INSERT INTO menu_items(name,category,price,stock,image,partner_id) VALUES(?,?,?,?,?,?)', [...v, pid]);
  res.json({});
}));
app.delete('/api/staff/menu/:id', staff(async (req, res, pid) => {
  await q('UPDATE menu_items SET is_active=0 WHERE item_id=? AND (? IS NULL OR partner_id=?)', [req.params.id, pid, pid]); res.json({});
}));

async function init() {
  for (const sql of require('fs').readFileSync('schema.sql', 'utf8').split(';').filter(s => s.trim())) await q(sql);
  if (!(await q('SELECT 1 FROM menu_items LIMIT 1')).length) {
    const seed = [[['Butter Chicken',320],['Dal Makhani',180],['Paneer Tikka',250],['Chicken Biryani',280]],
      [['Hakka Noodles',160],['Chilli Chicken',260],['Fried Rice',150],['Manchurian Gravy',170]],
      [['Veg Burger',90],['Chicken Burger',130],['French Fries',80],['Pizza Margherita',220]],
      [['Sweet Lassi',70],['Masala Chai',30]]];
    await q('INSERT INTO menu_items(name,category,price,stock) VALUES ?', [seed.flatMap((l, i) => l.map(([n, p]) => [n, CATS[i], p, 50]))]);
  }
    await q("ALTER TABLE orders MODIFY status ENUM('received','cooking','ready','delivered','cancelled') DEFAULT 'received'");
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD)
    await q("INSERT IGNORE INTO users(name,phone,email,password,role) VALUES('Admin','9999999999',?,?,'admin')", [env.ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(env.ADMIN_PASSWORD, 10)]);
  app.listen(env.PORT || 3000, () => console.log('Running on port ' + (env.PORT || 3000)));
}
// Netlify imports the app; `npm start` also creates the tables and admin
if (require.main === module) init().catch(e => { console.error(e); process.exit(1); });
module.exports = app;
