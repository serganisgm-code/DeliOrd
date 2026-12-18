/**
 * DeliOrd — серверная часть.
 * Express + SQLite (better-sqlite3). Все правила ролей и статусов проверяются здесь,
 * фронтенд им только следует.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Database from 'better-sqlite3';

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const SECRET = process.env.JWT_SECRET || 'change-me-in-production';
const DB_FILE = process.env.DB_FILE || 'deliord.db';

const db = new Database(DB_FILE);
db.pragma('foreign_keys = ON');
db.exec(fs.readFileSync(path.join(import.meta.dirname, 'schema.sql'), 'utf8'));

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

/* --------------------------------------------------- первый администратор */

if (!db.prepare('SELECT count(*) n FROM users').get().n) {
  db.prepare(`INSERT INTO users (id, login, password_hash, name, role)
              VALUES (?, 'admin', ?, 'Администратор', 'admin')`)
    .run(uid(), bcrypt.hashSync('admin', 10));
  console.log('Создан пользователь admin / admin — смените пароль после первого входа.');
}

/* ------------------------------------------------------------ приложение */

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

class HttpError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const fail = (code, message) => { throw new HttpError(code, message); };
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

const auth = (req, _res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token) return next(new HttpError(401, 'Нужна авторизация'));
  try {
    const { id } = jwt.verify(token, SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').get(id);
    if (!user) return next(new HttpError(401, 'Пользователь отключён'));
    req.user = user;
    next();
  } catch {
    next(new HttpError(401, 'Недействительный токен'));
  }
};

const need = (...roles) => (req, _res, next) =>
  roles.includes(req.user.role) ? next() : next(new HttpError(403, 'Недостаточно прав'));

/* ------------------------------------------------------------------ вход */

app.post('/api/auth/login', wrap((req, res) => {
  const { login, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE login = ? AND active = 1').get(login);
  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    fail(401, 'Неверный логин или пароль');
  }
  const token = jwt.sign({ id: user.id }, SECRET, { expiresIn: '12h' });
  res.json({ token, user: publicUser(user) });
}));

const publicUser = (u) => ({
  id: u.id, login: u.login, name: u.name, role: u.role,
  org: u.org, inn: u.inn, address: u.address, active: !!u.active,
});

app.get('/api/auth/me', auth, (req, res) => res.json(publicUser(req.user)));

/* ------------------------------------------------------------ справочники */

/** Один запрос на старте приложения: всё, что нужно для формы заявки. */
app.get('/api/refs', auth, wrap((_req, res) => {
  res.json({
    manufacturers: db.prepare('SELECT * FROM manufacturers ORDER BY name').all(),
    units: db.prepare('SELECT * FROM units ORDER BY name').all(),
    types: db.prepare('SELECT * FROM product_types ORDER BY name').all(),
    products: db.prepare(`SELECT * FROM products WHERE archived = 0 ORDER BY name`).all(),
  });
}));

/** Однотипный CRUD для простых справочников. */
function simpleRef(route, table, fields) {
  app.get(`/api/${route}`, auth, wrap((_req, res) =>
    res.json(db.prepare(`SELECT * FROM ${table} ORDER BY name`).all())));

  app.post(`/api/${route}`, auth, need('manager', 'admin'), wrap((req, res) => {
    const row = { id: uid() };
    fields.forEach((f) => { row[f] = req.body[f] ?? null; });
    if (!row.name) fail(400, 'Не указано наименование');
    const cols = ['id', ...fields];
    db.prepare(`INSERT INTO ${table} (${cols}) VALUES (${cols.map(() => '?')})`)
      .run(...cols.map((c) => row[c]));
    res.status(201).json(row);
  }));

  app.put(`/api/${route}/:id`, auth, need('manager', 'admin'), wrap((req, res) => {
    const set = fields.map((f) => `${f} = ?`).join(', ');
    const r = db.prepare(`UPDATE ${table} SET ${set} WHERE id = ?`)
      .run(...fields.map((f) => req.body[f] ?? null), req.params.id);
    if (!r.changes) fail(404, 'Запись не найдена');
    res.json(db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id));
  }));

  app.delete(`/api/${route}/:id`, auth, need('manager', 'admin'), wrap((req, res) => {
    try {
      const r = db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(req.params.id);
      if (!r.changes) fail(404, 'Запись не найдена');
      res.status(204).end();
    } catch (e) {
      if (String(e.message).includes('FOREIGN KEY')) fail(409, 'Запись используется в продукции');
      throw e;
    }
  }));
}

simpleRef('manufacturers', 'manufacturers', ['name', 'inn', 'region', 'note']);
simpleRef('units', 'units', ['name', 'note']);
simpleRef('types', 'product_types', ['name', 'note']);

/* -------------------------------------------------------------- продукция */

const PRODUCT_FIELDS = ['name', 'code', 'article', 'weight', 'unit_id', 'type_id', 'manufacturer_id', 'archived'];

app.get('/api/products', auth, wrap((req, res) => {
  const { manufacturer, q } = req.query;
  let sql = 'SELECT * FROM products WHERE archived = 0';
  const args = [];
  if (manufacturer) { sql += ' AND manufacturer_id = ?'; args.push(manufacturer); }
  if (q) { sql += ' AND (name LIKE ? OR code LIKE ? OR article LIKE ?)'; args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  res.json(db.prepare(sql + ' ORDER BY name').all(...args));
}));

app.post('/api/products', auth, need('manager', 'admin'), wrap((req, res) => {
  const row = { id: uid(), archived: 0 };
  PRODUCT_FIELDS.forEach((f) => { row[f] = req.body[f] ?? row[f] ?? null; });
  ['name', 'code', 'unit_id', 'type_id', 'manufacturer_id'].forEach((f) => {
    if (!row[f]) fail(400, `Не заполнено обязательное поле: ${f}`);
  });
  const cols = ['id', ...PRODUCT_FIELDS];
  db.prepare(`INSERT INTO products (${cols}) VALUES (${cols.map(() => '?')})`).run(...cols.map((c) => row[c]));
  res.status(201).json(row);
}));

app.put('/api/products/:id', auth, need('manager', 'admin'), wrap((req, res) => {
  const set = PRODUCT_FIELDS.map((f) => `${f} = ?`).join(', ');
  const r = db.prepare(`UPDATE products SET ${set} WHERE id = ?`)
    .run(...PRODUCT_FIELDS.map((f) => req.body[f] ?? null), req.params.id);
  if (!r.changes) fail(404, 'Позиция не найдена');
  res.json(db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id));
}));

/** Позиция, попавшая в заявки, не удаляется, а уходит в архив. */
app.delete('/api/products/:id', auth, need('manager', 'admin'), wrap((req, res) => {
  const used = db.prepare('SELECT count(*) n FROM order_items WHERE product_id = ?').get(req.params.id).n;
  if (used) {
    db.prepare('UPDATE products SET archived = 1 WHERE id = ?').run(req.params.id);
    return res.json({ archived: true, usedIn: used });
  }
  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  res.status(204).end();
}));

/* ----------------------------------------------------------- пользователи */

app.get('/api/users', auth, need('manager', 'admin'), wrap((_req, res) =>
  res.json(db.prepare('SELECT * FROM users ORDER BY role, org, name').all().map(publicUser))));

app.post('/api/users', auth, need('manager', 'admin'), wrap((req, res) => {
  const { login, password, name, role, org, inn, address } = req.body || {};
  if (!login || !password || !name || !role) fail(400, 'Заполните логин, пароль, ФИО и роль');
  if (role === 'admin' && req.user.role !== 'admin') fail(403, 'Роль администратора назначает только администратор');
  if (role === 'customer' && !org) fail(400, 'У заказчика должно быть название организации');
  const id = uid();
  db.prepare(`INSERT INTO users (id, login, password_hash, name, role, org, inn, address)
              VALUES (?,?,?,?,?,?,?,?)`)
    .run(id, login, bcrypt.hashSync(password, 10), name, role, org || null, inn || null, address || null);
  res.status(201).json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)));
}));

app.put('/api/users/:id', auth, need('manager', 'admin'), wrap((req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!target) fail(404, 'Пользователь не найден');
  if (target.role === 'admin' && req.user.role !== 'admin') fail(403, 'Учётные записи администраторов правит только администратор');
  const { name, role, org, inn, address, active, password } = req.body || {};
  db.prepare(`UPDATE users SET name = ?, role = ?, org = ?, inn = ?, address = ?, active = ? WHERE id = ?`)
    .run(name ?? target.name, role ?? target.role, org ?? target.org, inn ?? target.inn,
         address ?? target.address, active === undefined ? target.active : (active ? 1 : 0), target.id);
  if (password) db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(password, 10), target.id);
  res.json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(target.id)));
}));

/* ----------------------------------------------------------------- заявки */

const TRANSITIONS = [
  { from: 'draft',     to: 'submitted', roles: ['customer', 'admin'] },
  { from: 'submitted', to: 'draft',     roles: ['customer', 'admin'] },
  { from: 'submitted', to: 'picking',   roles: ['warehouse', 'admin'] },
  { from: 'picking',   to: 'picked',    roles: ['warehouse', 'admin'] },
  { from: 'rejected',  to: 'picked',    roles: ['warehouse', 'admin'] },
  { from: 'picked',    to: 'approved',  roles: ['manager', 'admin'] },
  { from: 'picked',    to: 'rejected',  roles: ['manager', 'admin'] },
  { from: 'approved',  to: 'rejected',  roles: ['manager', 'admin'] },
  { from: 'exported',  to: 'approved',  roles: ['admin'] },
];

const loadOrder = (id) => {
  const order = db.prepare(`
    SELECT o.*, u.org AS customer_org, u.inn AS customer_inn, u.address AS customer_address, u.name AS customer_name
    FROM orders o JOIN users u ON u.id = o.customer_id WHERE o.id = ?`).get(id);
  if (!order) fail(404, 'Заявка не найдена');
  order.items = db.prepare(`
    SELECT i.*, p.name, p.code, p.article, p.weight, p.unit_id, p.type_id, p.manufacturer_id
    FROM order_items i JOIN products p ON p.id = i.product_id
    WHERE i.order_id = ? ORDER BY p.name`).all(id);
  return order;
};

const touch = (orderId, userId, action, details = null) => {
  db.prepare('UPDATE orders SET updated_at = ?, updated_by = ? WHERE id = ?').run(now(), userId, orderId);
  db.prepare('INSERT INTO order_log (order_id, user_id, at, action, details) VALUES (?,?,?,?,?)')
    .run(orderId, userId, now(), action, details);
};

/** Заказчик видит только свои заявки; склад не видит чужие черновики. */
const assertVisible = (order, user) => {
  if (user.role === 'customer' && order.customer_id !== user.id) fail(403, 'Заявка другого заказчика');
  if (user.role === 'warehouse' && order.status === 'draft') fail(403, 'Заявка ещё не отправлена');
};

const mayEditOrdered = (order, user) =>
  user.role === 'admin' || (user.role === 'customer' && order.customer_id === user.id && order.status === 'draft');

const mayEditFact = (order, user) =>
  user.role === 'admin' || (user.role === 'warehouse' && ['submitted', 'picking', 'rejected'].includes(order.status));

app.get('/api/orders', auth, wrap((req, res) => {
  const { date, status } = req.query;
  let sql = `SELECT o.*, u.org AS customer_org,
                    (SELECT count(*) FROM order_items i WHERE i.order_id = o.id) AS item_count
             FROM orders o JOIN users u ON u.id = o.customer_id WHERE 1 = 1`;
  const args = [];
  if (req.user.role === 'customer') { sql += ' AND o.customer_id = ?'; args.push(req.user.id); }
  if (req.user.role === 'warehouse') sql += " AND o.status <> 'draft'";
  if (date) { sql += ' AND o.ship_date = ?'; args.push(date); }
  if (status) { sql += ' AND o.status = ?'; args.push(status); }
  res.json(db.prepare(sql + ' ORDER BY o.updated_at DESC').all(...args));
}));

app.get('/api/orders/:id', auth, wrap((req, res) => {
  const order = loadOrder(req.params.id);
  assertVisible(order, req.user);
  res.json(order);
}));

app.post('/api/orders', auth, need('customer', 'manager', 'admin'), wrap((req, res) => {
  const customerId = req.user.role === 'customer' ? req.user.id : req.body.customerId;
  const customer = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'customer'").get(customerId);
  if (!customer) fail(400, 'Не указан заказчик');
  if (!req.body.shipDate) fail(400, 'Не указана дата отгрузки');

  const last = db.prepare("SELECT number FROM orders ORDER BY number DESC LIMIT 1").get();
  const next = last ? Number(last.number.slice(3)) + 1 : 1;
  const id = uid();
  db.prepare(`INSERT INTO orders (id, number, customer_id, ship_date, status, created_at, updated_at, updated_by)
              VALUES (?,?,?,?,'draft',?,?,?)`)
    .run(id, 'DO-' + String(next).padStart(6, '0'), customerId, req.body.shipDate, now(), now(), req.user.id);
  touch(id, req.user.id, 'created');
  res.status(201).json(loadOrder(id));
}));

/** Дата отгрузки: правит владелец черновика или администратор. */
app.patch('/api/orders/:id', auth, wrap((req, res) => {
  const order = loadOrder(req.params.id);
  assertVisible(order, req.user);
  if (!mayEditOrdered(order, req.user)) fail(403, 'Заявка закрыта для редактирования');
  if (req.body.shipDate) db.prepare('UPDATE orders SET ship_date = ? WHERE id = ?').run(req.body.shipDate, order.id);
  touch(order.id, req.user.id, 'header');
  res.json(loadOrder(order.id));
}));

app.post('/api/orders/:id/items', auth, wrap((req, res) => {
  const order = loadOrder(req.params.id);
  assertVisible(order, req.user);
  const asOrdered = mayEditOrdered(order, req.user);
  if (!asOrdered && !mayEditFact(order, req.user)) fail(403, 'Нельзя добавлять позиции на этом этапе');

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.body.productId);
  if (!product) fail(400, 'Позиция отсутствует в справочнике');
  const qty = Number(req.body.qty);
  if (!(qty > 0)) fail(400, 'Укажите количество больше нуля');
  if (order.items.some((i) => i.product_id === product.id)) fail(409, 'Позиция уже есть в заявке');

  db.prepare('INSERT INTO order_items (id, order_id, product_id, ordered, fact) VALUES (?,?,?,?,?)')
    .run(uid(), order.id, product.id, asOrdered ? qty : 0, asOrdered ? null : qty);
  touch(order.id, req.user.id, 'item_added', product.name);
  res.status(201).json(loadOrder(order.id));
}));

app.patch('/api/orders/:id/items/:itemId', auth, wrap((req, res) => {
  const order = loadOrder(req.params.id);
  assertVisible(order, req.user);
  const { ordered, fact } = req.body || {};
  if (ordered !== undefined) {
    if (!mayEditOrdered(order, req.user)) fail(403, 'Колонка «Заказано» закрыта');
    db.prepare('UPDATE order_items SET ordered = ? WHERE id = ? AND order_id = ?').run(Number(ordered), req.params.itemId, order.id);
  }
  if (fact !== undefined) {
    if (!mayEditFact(order, req.user)) fail(403, 'Колонка «Факт» закрыта');
    db.prepare('UPDATE order_items SET fact = ? WHERE id = ? AND order_id = ?')
      .run(fact === null ? null : Number(fact), req.params.itemId, order.id);
  }
  touch(order.id, req.user.id, 'item_changed');
  res.json(loadOrder(order.id));
}));

app.delete('/api/orders/:id/items/:itemId', auth, wrap((req, res) => {
  const order = loadOrder(req.params.id);
  assertVisible(order, req.user);
  if (!mayEditOrdered(order, req.user) && !mayEditFact(order, req.user)) fail(403, 'Состав заявки закрыт');
  db.prepare('DELETE FROM order_items WHERE id = ? AND order_id = ?').run(req.params.itemId, order.id);
  touch(order.id, req.user.id, 'item_removed');
  res.json(loadOrder(order.id));
}));

/** Проверка заполнения — та же, что показывает менеджеру фронтенд. */
function problems(order) {
  const list = [];
  if (!order.customer_inn) list.push('У заказчика не заполнен ИНН');
  if (!order.customer_address) list.push('У заказчика не указан адрес доставки');
  if (!order.items.length) list.push('В заявке нет позиций');
  order.items.forEach((i) => {
    if (!(i.ordered > 0) && !(i.fact > 0)) list.push(`«${i.name}»: нулевое количество`);
    if (i.fact === null) list.push(`«${i.name}»: не заполнен факт подбора`);
  });
  return list;
}

app.post('/api/orders/:id/status', auth, wrap((req, res) => {
  const order = loadOrder(req.params.id);
  assertVisible(order, req.user);
  const to = req.body.status;
  const rule = TRANSITIONS.find((t) => t.from === order.status && t.to === to);
  if (!rule) fail(409, `Переход ${order.status} → ${to} не предусмотрен`);
  if (!rule.roles.includes(req.user.role)) fail(403, 'Недостаточно прав для этого перехода');
  if (to === 'submitted' && !order.items.length) fail(409, 'Пустую заявку отправить нельзя');
  if (to === 'picked' && order.items.some((i) => i.fact === null)) fail(409, 'Не у всех позиций заполнен факт');
  if (to === 'approved') {
    const p = problems(order);
    if (p.length) fail(409, 'Заявка заполнена с ошибками: ' + p.join('; '));
  }
  db.prepare('UPDATE orders SET status = ?, comment = ? WHERE id = ?')
    .run(to, to === 'rejected' ? (req.body.comment || '') : order.comment, order.id);
  touch(order.id, req.user.id, 'status:' + to, req.body.comment || null);
  res.json(loadOrder(order.id));
}));

app.delete('/api/orders/:id', auth, need('admin'), wrap((req, res) => {
  db.prepare('DELETE FROM orders WHERE id = ?').run(req.params.id);
  res.status(204).end();
}));

/* -------------------------------------------------------- выгрузка в 1С УТ */

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const dec = (n) => Number(n || 0).toFixed(3).replace('.', ',');
const ru = (d) => d.split('-').reverse().join('.');

app.get('/api/export/preview', auth, need('manager', 'admin'), wrap((req, res) => {
  const rows = db.prepare("SELECT id, number, status FROM orders WHERE ship_date = ?").all(req.query.date);
  res.json({
    ready: rows.filter((o) => o.status === 'approved'),
    waiting: rows.filter((o) => ['submitted', 'picking', 'picked', 'rejected'].includes(o.status)),
    exported: rows.filter((o) => o.status === 'exported'),
  });
}));

/** Отдаёт CSV и в той же транзакции помечает заявки выгруженными. */
app.post('/api/export', auth, need('manager', 'admin'), wrap((req, res) => {
  const date = req.body.date;
  if (!date) fail(400, 'Не указана дата отгрузки');

  const lines = db.prepare(`
    SELECT o.number, o.ship_date, o.updated_at,
           u.org, u.inn, u.address,
           p.code, p.article, p.name, p.weight,
           m.name AS manufacturer, m.inn AS manufacturer_inn,
           t.name AS type_name, un.name AS unit_name,
           COALESCE(i.fact, i.ordered) AS qty
    FROM orders o
    JOIN users u ON u.id = o.customer_id
    JOIN order_items i ON i.order_id = o.id
    JOIN products p ON p.id = i.product_id
    JOIN manufacturers m ON m.id = p.manufacturer_id
    JOIN product_types t ON t.id = p.type_id
    JOIN units un ON un.id = p.unit_id
    WHERE o.ship_date = ? AND o.status = 'approved'
    ORDER BY o.number, p.name`).all(date);

  if (!lines.length) fail(409, 'На эту дату нет проверенных заявок');

  const head = ['Дата', 'ИзмененаЗаявка', 'НомерЗаявки', 'Контрагент', 'ИНН', 'АдресДоставки',
    'Код', 'Артикул', 'Номенклатура', 'Производитель', 'ИННПроизводителя', 'ТипПродукции',
    'ЕдИзм', 'Количество', 'ВесЕд', 'ВесИтого'];

  const csv = [head, ...lines.map((r) => [
    ru(r.ship_date), r.updated_at, r.number, r.org, r.inn, r.address,
    r.code, r.article, r.name, r.manufacturer, r.manufacturer_inn, r.type_name,
    r.unit_name, dec(r.qty), dec(r.weight), dec(r.qty * r.weight),
  ])].map((row) => row.map(csvCell).join(';')).join('\r\n');

  db.transaction(() => {
    const ids = db.prepare("SELECT id FROM orders WHERE ship_date = ? AND status = 'approved'").all(date);
    ids.forEach(({ id }) => {
      db.prepare("UPDATE orders SET status = 'exported', exported_at = ?, updated_at = ?, updated_by = ? WHERE id = ?")
        .run(now(), now(), req.user.id, id);
      db.prepare('INSERT INTO order_log (order_id, user_id, at, action) VALUES (?,?,?,?)')
        .run(id, req.user.id, now(), 'exported');
    });
  })();

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="DeliOrd_UT_${date}.csv"`);
  res.send('\uFEFF' + csv);
}));

/* ------------------------------------------------- копия и восстановление */

const TABLES = ['users', 'manufacturers', 'units', 'product_types', 'products', 'orders', 'order_items'];

app.get('/api/backup', auth, need('admin'), wrap((_req, res) => {
  const data = {};
  TABLES.forEach((t) => { data[t] = db.prepare(`SELECT * FROM ${t}`).all(); });
  res.json({ app: 'DeliOrd', version: 1, savedAt: now(), data });
}));

app.post('/api/restore', auth, need('admin'), wrap((req, res) => {
  const data = req.body && req.body.data;
  if (!data || !Array.isArray(data.orders) || !Array.isArray(data.products)) fail(400, 'Это не файл базы DeliOrd');
  db.transaction(() => {
    [...TABLES].reverse().forEach((t) => db.prepare(`DELETE FROM ${t}`).run());
    TABLES.forEach((t) => {
      (data[t] || []).forEach((row) => {
        const cols = Object.keys(row);
        db.prepare(`INSERT INTO ${t} (${cols}) VALUES (${cols.map(() => '?')})`).run(...cols.map((c) => row[c]));
      });
    });
  })();
  res.json({ restored: true, orders: (data.orders || []).length });
}));

/* ------------------------------------------------------------------ прочее */

app.use((err, _req, res, _next) => {
  const code = err.code && Number.isInteger(err.code) ? err.code : 500;
  if (code === 500) console.error(err);
  res.status(code).json({ error: err.message || 'Внутренняя ошибка' });
});

app.listen(PORT, HOST, () => console.log(`DeliOrd API: http://${HOST}:${PORT}`));
