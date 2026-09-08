-- DeliOrd: схема базы (SQLite; для PostgreSQL заменить AUTOINCREMENT на SERIAL/IDENTITY)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  login         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('customer','warehouse','manager','admin')),
  org           TEXT,                       -- реквизиты заказчика
  inn           TEXT,
  address       TEXT,
  active        INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS manufacturers (
  id     TEXT PRIMARY KEY,
  name   TEXT NOT NULL UNIQUE,
  inn    TEXT,
  region TEXT,
  note   TEXT
);

CREATE TABLE IF NOT EXISTS units (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  note TEXT
);

CREATE TABLE IF NOT EXISTS product_types (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  note TEXT
);

CREATE TABLE IF NOT EXISTS products (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  code            TEXT NOT NULL UNIQUE,     -- код для 1С УТ
  article         TEXT,
  weight          REAL NOT NULL DEFAULT 0,
  unit_id         TEXT NOT NULL REFERENCES units(id),
  type_id         TEXT NOT NULL REFERENCES product_types(id),
  manufacturer_id TEXT NOT NULL REFERENCES manufacturers(id),
  archived        INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_products_manufacturer ON products(manufacturer_id);

CREATE TABLE IF NOT EXISTS orders (
  id          TEXT PRIMARY KEY,
  number      TEXT NOT NULL UNIQUE,         -- DO-000001
  customer_id TEXT NOT NULL REFERENCES users(id),
  ship_date   TEXT NOT NULL,                -- дата отгрузки, YYYY-MM-DD
  status      TEXT NOT NULL CHECK (status IN
                ('draft','submitted','picking','picked','approved','exported','rejected')),
  comment     TEXT,                         -- причина возврата на склад
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,                -- системная отметка последнего изменения
  updated_by  TEXT REFERENCES users(id),
  exported_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_date   ON orders(ship_date);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_cust   ON orders(customer_id);

CREATE TABLE IF NOT EXISTS order_items (
  id         TEXT PRIMARY KEY,
  order_id   TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  ordered    REAL NOT NULL DEFAULT 0,       -- заказано
  fact       REAL,                          -- факт подбора, NULL пока склад не заполнил
  UNIQUE (order_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);

-- журнал действий: кто и когда менял статус
CREATE TABLE IF NOT EXISTS order_log (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id  TEXT REFERENCES users(id),
  at       TEXT NOT NULL,
  action   TEXT NOT NULL,
  details  TEXT
);
