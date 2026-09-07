import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ClipboardList, Package, Download, Settings, Plus, Trash2, Check, X,
  Search, ChevronLeft, AlertTriangle, Users, Send, Pencil, RotateCcw, Boxes, Factory, Upload
} from 'lucide-react';

/* ---------------------------------------------------------------- данные */

const STORAGE_KEY = 'deliord:db';

const STATUS = {
  draft:     { label: 'Черновик',    cls: 'bg-stone-200 text-stone-700' },
  submitted: { label: 'Отправлена',  cls: 'bg-sky-100 text-sky-800' },
  picking:   { label: 'В подборе',   cls: 'bg-amber-100 text-amber-800' },
  picked:    { label: 'Подобрана',   cls: 'bg-indigo-100 text-indigo-800' },
  approved:  { label: 'Проверена',   cls: 'bg-emerald-100 text-emerald-800' },
  exported:  { label: 'Выгружена',   cls: 'bg-rose-900 text-rose-50' },
  rejected:  { label: 'Возвращена',  cls: 'bg-red-100 text-red-800' },
};

const ROLES = {
  customer: 'Заказчик',
  warehouse: 'Работник склада',
  manager: 'Менеджер',
  admin: 'Администратор',
};

function seed() {
  const manufacturers = [
    { id: 'm1', name: 'МК «Останкино»', inn: '7715034360', region: 'Россия, Москва', note: 'Вареные группы, отгрузка ежедневно' },
    { id: 'm2', name: 'МПЗ «Микоян»', inn: '7722169626', region: 'Россия, Москва', note: '' },
    { id: 'm3', name: 'МК «Дымов»', inn: '7728295313', region: 'Россия, Москва', note: '' },
    { id: 'm4', name: 'МК «Велком»', inn: '5003052454', region: 'Россия, Московская обл.', note: 'Деликатесная группа' },
    { id: 'm5', name: 'ГК «Черкизово»', inn: '7718118413', region: 'Россия, Москва', note: '' },
  ];

  const units = [
    { id: 'u-kg', name: 'кг', note: 'Килограмм' },
    { id: 'u-sht', name: 'шт', note: 'Штука' },
    { id: 'u-upak', name: 'упак', note: 'Упаковка' },
    { id: 'u-yash', name: 'ящ', note: 'Ящик' },
  ];

  const types = [
    { id: 't1', name: 'Вареная', note: '' },
    { id: 't2', name: 'Сосиски', note: '' },
    { id: 't3', name: 'Сардельки', note: '' },
    { id: 't4', name: 'Варено-копченая', note: '' },
    { id: 't5', name: 'Полукопченая', note: '' },
    { id: 't6', name: 'Сырокопченая', note: '' },
    { id: 't7', name: 'Ветчина', note: '' },
    { id: 't8', name: 'Деликатесы', note: '' },
    { id: 't9', name: 'Паштеты', note: '' },
  ];

  const catalog = [
    ['Колбаса «Докторская» ГОСТ', 'u-kg', 0.5, 'm1', 't1', 'ART-1001', '10001'],
    ['Колбаса «Молочная»', 'u-kg', 0.45, 'm1', 't1', 'ART-1002', '10002'],
    ['Сосиски «Сливочные»', 'u-kg', 0.4, 'm2', 't2', 'ART-1010', '10010'],
    ['Шпикачки «Московские»', 'u-kg', 0.5, 'm2', 't2', 'ART-1012', '10012'],
    ['Сардельки «Классические»', 'u-kg', 0.6, 'm2', 't3', 'ART-1011', '10011'],
    ['Сервелат «Финский» в/к', 'u-kg', 0.35, 'm3', 't4', 'ART-1020', '10020'],
    ['Колбаса «Краковская» п/к', 'u-kg', 0.4, 'm3', 't5', 'ART-1021', '10021'],
    ['Колбаса «Брауншвейгская» с/к', 'u-kg', 0.3, 'm4', 't6', 'ART-1030', '10030'],
    ['Ветчина «Классическая»', 'u-sht', 0.5, 'm5', 't7', 'ART-1040', '10040'],
    ['Карбонад «Особый» к/в', 'u-kg', 0.7, 'm5', 't8', 'ART-1041', '10041'],
    ['Грудинка «Домашняя» к/в', 'u-kg', 0.6, 'm4', 't8', 'ART-1042', '10042'],
    ['Паштет печёночный', 'u-sht', 0.2, 'm3', 't9', 'ART-1050', '10050'],
  ].map((r, i) => ({
    id: 'p' + (i + 1), name: r[0], unitId: r[1], weight: r[2],
    manufacturerId: r[3], typeId: r[4], article: r[5], code: r[6],
  }));

  const users = [
    { id: 'u1', name: 'Иванова М. В.', role: 'customer', org: 'ООО «Продторг»', inn: '7701234567', address: 'г. Москва, ул. Складская, 12, док 3' },
    { id: 'u2', name: 'Смирнов А. П.', role: 'customer', org: 'ИП Смирнов А. П.', inn: '502912345678', address: 'г. Мытищи, ул. Юбилейная, 3, склад 4' },
    { id: 'u3', name: 'Петров С. Н.', role: 'warehouse' },
    { id: 'u4', name: 'Сидорова А. Ю.', role: 'manager' },
    { id: 'u5', name: 'Администратор', role: 'admin' },
  ];

  const today = new Date().toISOString().slice(0, 10);
  const orders = [
    {
      id: 'o1', number: 'DO-000001', customerId: 'u1', date: today, updatedAt: now(),
      status: 'submitted', comment: '', history: [],
      items: [
        { id: 'i1', productId: 'p1', ordered: 40, fact: null },
        { id: 'i2', productId: 'p3', ordered: 25, fact: null },
        { id: 'i3', productId: 'p9', ordered: 12, fact: null },
      ],
    },
    {
      id: 'o2', number: 'DO-000002', customerId: 'u2', date: today, updatedAt: now(),
      status: 'picked', comment: '', history: [],
      items: [
        { id: 'i4', productId: 'p6', ordered: 20, fact: 18 },
        { id: 'i5', productId: 'p11', ordered: 15, fact: 15 },
      ],
    },
  ];

  return { manufacturers, units, types, catalog, users, orders, counter: 2 };
}

/* -------------------------------------------------------------- утилиты */

const uid = () => Math.random().toString(36).slice(2, 10);
const num = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v));
const now = () => new Date().toISOString();
const fmtDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const fmtDate = (s) => (s ? s.split('-').reverse().join('.') : '—');

function customerOf(db, order) {
  return db.users.find((u) => u.id === order.customerId) || {};
}
function productOf(db, id) {
  return db.catalog.find((p) => p.id === id) || {};
}
function manufacturerName(db, product) {
  return (db.manufacturers.find((m) => m.id === product.manufacturerId) || {}).name || '—';
}
function unitName(db, product) {
  return (db.units.find((u) => u.id === product.unitId) || {}).name || '';
}
function typeName(db, product) {
  return (db.types.find((t) => t.id === product.typeId) || {}).name || '—';
}

/** Переносит записи прежних версий: строковые производитель, единица и тип; время отгрузки. */
function migrate(db) {
  if (!db.manufacturers) {
    const names = [...new Set(db.catalog.map((p) => p.manufacturer).filter(Boolean))];
    db.manufacturers = names.map((n) => ({ id: uid(), name: n, inn: '', region: '', note: '' }));
    db.catalog.forEach((p) => {
      const m = db.manufacturers.find((x) => x.name === p.manufacturer);
      p.manufacturerId = m ? m.id : '';
      delete p.manufacturer;
    });
  }
  [['units', 'unit', 'unitId'], ['types', 'type', 'typeId']].forEach(([book, oldKey, idKey]) => {
    if (db[book]) return;
    const names = [...new Set(db.catalog.map((p) => p[oldKey]).filter(Boolean))];
    db[book] = names.map((n) => ({ id: uid(), name: n, note: '' }));
    db.catalog.forEach((p) => {
      const found = db[book].find((x) => x.name === p[oldKey]);
      p[idKey] = found ? found.id : '';
      delete p[oldKey];
    });
  });
  db.orders.forEach((o) => {
    if (!o.updatedAt) o.updatedAt = now();
    delete o.time;
  });
  return db;
}
function orderWeight(db, order) {
  return order.items.reduce((s, it) => s + num(it.fact ?? it.ordered) * num(productOf(db, it.productId).weight), 0);
}
function problems(db, order) {
  const list = [];
  const c = customerOf(db, order);
  if (!c.inn) list.push('У заказчика не заполнен ИНН');
  if (!c.address) list.push('У заказчика не указан адрес доставки');
  if (!order.date) list.push('Не указана дата отгрузки');
  if (!order.items.length) list.push('В заявке нет ни одной позиции');
  order.items.forEach((it) => {
    const p = productOf(db, it.productId);
    if (!num(it.ordered)) list.push(`«${p.name}»: не заполнено «Заказано»`);
    if (it.fact === null || it.fact === '') list.push(`«${p.name}»: не заполнен факт подбора`);
  });
  return list;
}

/* ------------------------------------------------------------ примитивы */

const Badge = ({ status }) => (
  <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${STATUS[status].cls}`}>
    {STATUS[status].label}
  </span>
);

const Btn = ({ variant = 'ghost', className = '', ...p }) => {
  const base = 'inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed';
  const v = {
    primary: 'bg-rose-900 text-white hover:bg-rose-800',
    solid: 'bg-stone-800 text-white hover:bg-stone-700',
    ghost: 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-100',
    danger: 'border border-red-300 bg-white text-red-700 hover:bg-red-50',
  }[variant];
  return <button className={`${base} ${v} ${className}`} {...p} />;
};

const Field = ({ label, children }) => (
  <label className="block">
    <span className="mb-1 block text-xs text-stone-500">{label}</span>
    {children}
  </label>
);

const inputCls = 'w-full rounded border border-stone-300 bg-white px-2 py-2 text-sm text-stone-900 outline-none focus:border-rose-800 focus:ring-1 focus:ring-rose-800';

/** Внутри артефакта переход по blob-ссылке выгружает саму страницу, поэтому
 *  скачивание предлагается только когда приложение открыто отдельной вкладкой. */
const canDownload = typeof window !== 'undefined' && window.self === window.top;

function DataDialog({ title, hint, filename, mime, text, bom, onClose, notify }) {
  const ref = useRef(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      notify('Скопировано в буфер обмена');
    } catch {
      if (ref.current) { ref.current.select(); document.execCommand('copy'); notify('Скопировано'); }
      else notify('Скопируйте текст вручную');
    }
  };

  const download = () => {
    const blob = new Blob([(bom ? '\uFEFF' : '') + text], { type: `${mime};charset=utf-8;` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-stone-900/50 p-4" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-lg bg-white p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-center gap-2">
          <h2 className="font-medium">{title}</h2>
          <button onClick={onClose} className="ml-auto rounded p-1 text-stone-400 hover:bg-stone-100"><X size={18} /></button>
        </div>
        <p className="mb-3 text-sm text-stone-600">{hint}</p>
        <textarea
          ref={ref} readOnly value={text} onFocus={(e) => e.target.select()}
          className="min-h-[12rem] flex-1 resize-none rounded border border-stone-300 bg-stone-50 p-2 font-mono text-xs outline-none"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Btn variant="primary" onClick={copy}>Скопировать</Btn>
          {canDownload && <Btn onClick={download}><Download size={15} /> Скачать {filename}</Btn>}
          <Btn onClick={onClose}>Закрыть</Btn>
          <span className="text-xs text-stone-500">{(text.length / 1024).toFixed(1)} КБ</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ приложение */

export default function DeliOrd() {
  const [db, setDb] = useState(null);
  const [userId, setUserId] = useState('u1');
  const [tab, setTab] = useState('orders');
  const [openOrder, setOpenOrder] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get(STORAGE_KEY);
        setDb(r ? migrate(JSON.parse(r.value)) : seed());
      } catch {
        setDb(seed());
      }
    })();
  }, []);

  useEffect(() => {
    if (!db) return;
    (async () => {
      try { await window.storage.set(STORAGE_KEY, JSON.stringify(db)); } catch { /* работаем в памяти */ }
    })();
  }, [db]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  if (!db) return <div className="p-8 text-sm text-stone-500">Загружаем данные…</div>;

  const user = db.users.find((u) => u.id === userId) || db.users[0];
  const role = user.role;
  const can = {
    orders: true,
    refs: role === 'manager' || role === 'admin',
    export: role === 'manager' || role === 'admin',
    service: role === 'admin',
  };

  const tabs = [
    { id: 'orders', label: 'Заявки', icon: ClipboardList, show: can.orders },
    { id: 'refs', label: 'Справочники', icon: Package, show: can.refs },
    { id: 'export', label: 'Выгрузка', icon: Download, show: can.export },
    { id: 'service', label: 'Сервис', icon: Settings, show: can.service },
  ].filter((t) => t.show);

  const update = (fn) => setDb((prev) => fn(structuredClone(prev)));

  const setOrder = (id, patch) =>
    update((d) => {
      const o = d.orders.find((x) => x.id === id);
      Object.assign(o, typeof patch === 'function' ? patch(o) : patch);
      o.updatedAt = now();
      return d;
    });

  const current = openOrder ? db.orders.find((o) => o.id === openOrder) : null;
  const denied = current && user.role === 'customer' && current.customerId !== user.id;

  return (
    <div className="min-h-screen bg-stone-100 font-sans text-stone-900">
      {/* шапка */}
      <header className="sticky top-0 z-20 border-b-2 border-rose-900 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-rose-900 text-white">
              <Boxes size={18} />
            </div>
            <div className="leading-tight">
              <div className="text-lg font-semibold tracking-tight">DeliOrd</div>
              <div className="text-xs text-stone-500">заявки и отгрузки</div>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <select
              value={userId}
              onChange={(e) => { setUserId(e.target.value); setOpenOrder(null); setTab('orders'); }}
              className="max-w-[13rem] rounded border border-stone-300 bg-white px-2 py-1.5 text-sm"
            >
              {db.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} — {ROLES[u.role]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => { setTab(t.id); setOpenOrder(null); }}
              className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm ${
                tab === t.id ? 'border-rose-900 font-medium text-rose-900' : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              <t.icon size={15} /> {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5">
        {tab === 'orders' && !current && (
          <OrdersList db={db} user={user} update={update} onOpen={setOpenOrder} notify={setToast} />
        )}
        {tab === 'orders' && current && denied && (
          <div className="rounded border border-stone-200 bg-white p-8 text-center">
            <div className="mb-2 text-sm text-stone-600">Эта заявка принадлежит другому заказчику.</div>
            <Btn onClick={() => setOpenOrder(null)}>К своим заявкам</Btn>
          </div>
        )}
        {tab === 'orders' && current && !denied && (
          <OrderCard
            db={db} order={current} user={user}
            setOrder={setOrder} update={update}
            onBack={() => setOpenOrder(null)} notify={setToast}
          />
        )}
        {tab === 'refs' && can.refs && <References db={db} user={user} update={update} notify={setToast} />}
        {tab === 'export' && <ExportPanel db={db} update={update} notify={setToast} />}
        {tab === 'service' && <Service db={db} setDb={setDb} update={update} notify={setToast} />}
      </main>

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-30 -translate-x-1/2 rounded bg-stone-900 px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------------------- список заявок */

function OrdersList({ db, user, update, onOpen, notify }) {
  const [filter, setFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [pickCustomer, setPickCustomer] = useState(false);

  const customers = db.users.filter((u) => u.role === 'customer');
  const shift = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

  const visible = db.orders
    .filter((o) => (user.role === 'customer' ? o.customerId === user.id : true))
    .filter((o) => (user.role === 'warehouse' ? o.status !== 'draft' : true))
    .filter((o) => (filter === 'all' ? true : o.status === filter))
    .filter((o) => (dateFilter ? o.date === dateFilter : true))
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));

  const createOrder = (customerId) => {
    const id = uid();
    update((d) => {
      d.counter += 1;
      d.orders.unshift({
        id,
        number: 'DO-' + String(d.counter).padStart(6, '0'),
        customerId,
        date: new Date(Date.now() + 864e5).toISOString().slice(0, 10),
        status: 'draft',
        comment: '',
        items: [],
        history: [],
        updatedAt: now(),
      });
      return d;
    });
    setPickCustomer(false);
    onOpen(id);
  };

  const startCreate = () => {
    if (user.role === 'customer') return createOrder(user.id);
    if (!customers.length) { notify('Сначала заведите заказчика в разделе «Сервис»'); return; }
    if (customers.length === 1) return createOrder(customers[0].id);
    setPickCustomer(true);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold">Заявки на отгрузку</h1>
        {(user.role === 'customer' || user.role === 'admin') && (
          <Btn variant="primary" className="ml-auto" onClick={startCreate}>
            <Plus size={16} /> Новая заявка
          </Btn>
        )}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2 rounded border border-stone-200 bg-white p-2">
        <span className="text-sm text-stone-500">Дата отгрузки</span>
        <input
          type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)}
          className="rounded border border-stone-300 px-2 py-1.5 text-sm"
        />
        <div className="flex gap-1">
          <button onClick={() => setDateFilter(shift(0))}
            className={`rounded px-2 py-1.5 text-xs ${dateFilter === shift(0) ? 'bg-stone-800 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}>
            Сегодня
          </button>
          <button onClick={() => setDateFilter(shift(1))}
            className={`rounded px-2 py-1.5 text-xs ${dateFilter === shift(1) ? 'bg-stone-800 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}>
            Завтра
          </button>
          <button onClick={() => setDateFilter('')}
            className={`rounded px-2 py-1.5 text-xs ${!dateFilter ? 'bg-stone-800 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}>
            Все даты
          </button>
        </div>
        <span className="ml-auto text-xs text-stone-500">Заявок: {visible.length}</span>
      </div>

      <div className="mb-4 flex gap-1 overflow-x-auto pb-1">
        {['all', ...Object.keys(STATUS)].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs ${
              filter === s ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-300 bg-white text-stone-600'
            }`}
          >
            {s === 'all' ? 'Все' : STATUS[s].label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
          {dateFilter || filter !== 'all'
            ? 'Под фильтры ничего не подошло. Снимите отбор по дате или статусу.'
            : user.role === 'customer'
              ? 'Заявок нет. Создайте первую — товары берутся из справочника продукции.'
              : 'Заявок нет. Они появятся, когда заказчики их отправят.'}
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((o) => {
            const c = customerOf(db, o);
            return (
              <button
                key={o.id}
                onClick={() => onOpen(o.id)}
                className="block w-full rounded border border-stone-200 bg-white p-3 text-left hover:border-stone-400"
              >
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-sm text-stone-500">{o.number}</span>
                  <Badge status={o.status} />
                  <span className="text-sm font-medium text-stone-700">
                    отгрузка {fmtDate(o.date)}
                  </span>
                </div>
                <div className="mt-1 font-medium">{c.org || c.name}</div>
                <div className="mt-0.5 text-sm text-stone-500">
                  Позиций: {o.items.length} · вес {orderWeight(db, o).toFixed(2)} кг
                </div>
                <div className="mt-0.5 text-xs text-stone-400">Изменена {fmtDateTime(o.updatedAt)}</div>
              </button>
            );
          })}
        </div>
      )}
      {pickCustomer && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-900/50 p-4" onClick={() => setPickCustomer(false)}>
          <div className="w-full max-w-sm rounded-lg bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-1 font-medium">Заявка от имени заказчика</h2>
            <p className="mb-3 text-sm text-stone-500">В самой заявке заказчика изменить уже нельзя.</p>
            <div className="divide-y divide-stone-100 rounded border border-stone-200">
              {customers.map((c) => (
                <button key={c.id} onClick={() => createOrder(c.id)} className="w-full p-3 text-left hover:bg-stone-50">
                  <div className="text-sm font-medium">{c.org}</div>
                  <div className="text-xs text-stone-500">ИНН {c.inn || '—'}</div>
                </button>
              ))}
            </div>
            <div className="mt-4"><Btn onClick={() => setPickCustomer(false)}>Отмена</Btn></div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------- карта заявки */

function OrderCard({ db, order, user, setOrder, update, onBack, notify }) {
  const [picker, setPicker] = useState(false);
  const role = user.role;
  const admin = role === 'admin';
  const c = customerOf(db, order);

  const editHeader = (role === 'customer' && order.status === 'draft') || admin;
  const editOrdered = editHeader;
  const editFact = ((role === 'warehouse' && ['submitted', 'picking', 'rejected'].includes(order.status)) || admin);
  const canAddLines = editOrdered || editFact;

  const issues = problems(db, order);

  const addItem = (productId, qty) =>
    setOrder(order.id, (o) => {
      if (o.items.some((i) => i.productId === productId)) return o;
      const value = num(qty);
      o.items.push(editOrdered
        ? { id: uid(), productId, ordered: value, fact: null }
        : { id: uid(), productId, ordered: 0, fact: value });
      return o;
    });

  const setItem = (itemId, patch) =>
    setOrder(order.id, (o) => {
      Object.assign(o.items.find((i) => i.id === itemId), patch);
      return o;
    });

  const removeItem = (itemId) =>
    setOrder(order.id, (o) => { o.items = o.items.filter((i) => i.id !== itemId); return o; });

  const move = (status, msg) => { setOrder(order.id, { status }); notify(msg); };

  return (
    <div>
      <button onClick={onBack} className="mb-3 flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
        <ChevronLeft size={16} /> К списку заявок
      </button>

      <div className="rounded border border-stone-200 bg-white">
        {/* заголовок */}
        <div className="border-b border-stone-200 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-lg">{order.number}</span>
            <Badge status={order.status} />
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Field label="Заказчик">
              <div className="py-2 text-sm font-medium">{c.org || c.name}</div>
            </Field>
            <Field label="Дата отгрузки">
              {editHeader ? (
                <input type="date" className={inputCls} value={order.date}
                  onChange={(e) => setOrder(order.id, { date: e.target.value })} />
              ) : (
                <div className="py-2 text-sm">{fmtDate(order.date)}</div>
              )}
            </Field>
            <Field label="Изменена">
              <div className="py-2 text-sm text-stone-600">{fmtDateTime(order.updatedAt)}</div>
            </Field>
          </div>

          <div className="mt-3 rounded bg-stone-50 p-3 text-sm text-stone-600">
            <div>ИНН {c.inn || <span className="text-red-700">не заполнен</span>}</div>
            <div>Доставка: {c.address || <span className="text-red-700">адрес не указан</span>}</div>
          </div>

          {order.comment && (
            <div className="mt-3 flex gap-2 rounded bg-red-50 p-3 text-sm text-red-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div><span className="font-medium">Комментарий менеджера:</span> {order.comment}</div>
            </div>
          )}
        </div>

        {/* табличная часть */}
        <div className="p-4">
          <div className="mb-2 flex items-center gap-2">
            <h2 className="font-medium">Состав заявки</h2>
            {canAddLines && (
              <Btn className="ml-auto" onClick={() => setPicker(true)}>
                <Plus size={15} /> Добавить продукцию
              </Btn>
            )}
          </div>

          {order.items.length === 0 ? (
            <div className="rounded border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">
              Пусто. Добавьте позиции из справочника продукции.
            </div>
          ) : (
            <div className="divide-y divide-stone-200 border-y border-stone-200">
              {order.items.map((it) => {
                const p = productOf(db, it.productId);
                const diff = it.fact !== null && it.fact !== '' && num(it.fact) !== num(it.ordered);
                return (
                  <div key={it.id} className="py-3">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium leading-snug">{p.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-stone-500">
                          {p.code} · {p.article} · {manufacturerName(db, p)} · {p.weight} кг/{unitName(db, p)}
                        </div>
                      </div>
                      {canAddLines && (
                        <button onClick={() => removeItem(it.id)} className="rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-700">
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                    <div className="mt-2 grid max-w-md grid-cols-2 gap-3">
                      <Field label={`Заказано, ${unitName(db, p)}`}>
                        <input
                          type="number" min="0" step="0.01" className={inputCls}
                          value={it.ordered} disabled={!editOrdered}
                          onChange={(e) => setItem(it.id, { ordered: e.target.value })}
                        />
                      </Field>
                      <Field label={`Факт, ${unitName(db, p)}`}>
                        <input
                          type="number" min="0" step="0.01"
                          className={`${inputCls} ${diff ? 'border-amber-500 bg-amber-50' : ''}`}
                          value={it.fact ?? ''} placeholder="—" disabled={!editFact}
                          onChange={(e) => setItem(it.id, { fact: e.target.value })}
                        />
                      </Field>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-3 text-right text-sm text-stone-600">
            Итого позиций: {order.items.length} · вес по факту: <span className="font-medium">{orderWeight(db, order).toFixed(2)} кг</span>
          </div>
        </div>

        {/* действия */}
        <div className="flex flex-wrap gap-2 border-t border-stone-200 bg-stone-50 p-4">
          {(role === 'customer' || admin) && order.status === 'draft' && (
            <Btn variant="primary" disabled={!order.items.length}
              onClick={() => move('submitted', 'Заявка отправлена на склад')}>
              <Send size={15} /> Отправить на склад
            </Btn>
          )}
          {(role === 'customer' || admin) && order.status === 'submitted' && (
            <Btn onClick={() => move('draft', 'Заявка отозвана в черновики')}>Отозвать</Btn>
          )}

          {(role === 'warehouse' || admin) && order.status === 'submitted' && (
            <Btn variant="solid" onClick={() => move('picking', 'Заявка взята в подбор')}>Взять в подбор</Btn>
          )}
          {(role === 'warehouse' || admin) && ['picking', 'rejected'].includes(order.status) && (
            <>
              <Btn onClick={() => setOrder(order.id, (o) => {
                o.items.forEach((i) => { if (i.fact === null || i.fact === '') i.fact = i.ordered; });
                return o;
              })}>
                Факт = заказ
              </Btn>
              <Btn variant="primary"
                disabled={order.items.some((i) => i.fact === null || i.fact === '')}
                onClick={() => move('picked', 'Подбор завершён, заявка у менеджера')}>
                <Check size={15} /> Подбор завершён
              </Btn>
            </>
          )}

          {(role === 'manager' || admin) && ['picked', 'approved'].includes(order.status) && (
            <>
              <Btn variant="primary" disabled={issues.length > 0 || order.status === 'approved'}
                onClick={() => move('approved', 'Заявка проверена и готова к выгрузке')}>
                <Check size={15} /> Проверено
              </Btn>
              <Btn variant="danger" onClick={() => {
                const t = prompt('Что исправить на складе?');
                if (t === null) return;
                setOrder(order.id, { status: 'rejected', comment: t });
                notify('Заявка возвращена на склад');
              }}>
                <X size={15} /> Вернуть на склад
              </Btn>
            </>
          )}

          {admin && order.status === 'exported' && (
            <Btn variant="danger" onClick={() => move('approved', 'Заявка открыта повторно')}>
              <RotateCcw size={15} /> Снять признак выгрузки
            </Btn>
          )}

          {admin && (
            <Btn variant="danger" className="ml-auto" onClick={() => {
              if (!confirm('Удалить заявку без возможности восстановления?')) return;
              update((d) => { d.orders = d.orders.filter((o) => o.id !== order.id); return d; });
              onBack(); notify('Заявка удалена');
            }}>
              <Trash2 size={15} /> Удалить
            </Btn>
          )}
        </div>

        {(role === 'manager' || admin) && issues.length > 0 && ['picked', 'approved'].includes(order.status) && (
          <div className="border-t border-stone-200 p-4">
            <div className="mb-1 flex items-center gap-1.5 text-sm font-medium text-red-800">
              <AlertTriangle size={15} /> Заявку нельзя выгрузить
            </div>
            <ul className="list-inside list-disc text-sm text-stone-600">
              {issues.map((p, i) => <li key={i}>{p}</li>)}
            </ul>
          </div>
        )}
      </div>

      {picker && (
        <ProductPicker
          db={db}
          exclude={order.items.map((i) => i.productId)}
          qtyLabel={editOrdered ? 'Заказать' : 'Подобрано, факт'}
          onPick={(id, qty) => addItem(id, qty)}
          onClose={() => setPicker(false)}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------- выбор продукции */

function ProductPicker({ db, exclude, onPick, onClose, qtyLabel }) {
  const [q, setQ] = useState('');
  const [mFilter, setMFilter] = useState('all');
  const [chosen, setChosen] = useState(null);
  const [qty, setQty] = useState('');

  const list = db.catalog
    .filter((p) => (mFilter === 'all' ? true : p.manufacturerId === mFilter))
    .filter((p) => {
      const s = (p.name + p.article + p.code + (mFilter === 'all' ? manufacturerName(db, p) : '') + typeName(db, p)).toLowerCase();
      return s.includes(q.trim().toLowerCase());
    });

  const open = (p) => { setChosen(p); setQty(''); };
  const back = () => { setChosen(null); setQty(''); };

  const confirm = () => {
    if (!num(qty)) return;
    onPick(chosen.id, qty);
    setQ('');
    back();
  };

  if (chosen) {
    return (
      <div className="fixed inset-0 z-30 flex items-end justify-center bg-stone-900/50 p-0 sm:items-center sm:p-6" onClick={onClose}>
        <div className="w-full max-w-lg rounded-t-lg bg-white sm:rounded-lg" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2 border-b border-stone-200 p-3">
            <button onClick={back} className="flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
              <ChevronLeft size={16} /> К списку
            </button>
            <button onClick={onClose} className="ml-auto rounded p-1 text-stone-400 hover:bg-stone-100"><X size={18} /></button>
          </div>
          <div className="p-4">
            <div className="text-base font-medium leading-snug">{chosen.name}</div>
            <div className="mt-1 font-mono text-xs text-stone-500">{chosen.code} · {chosen.article} · {typeName(db, chosen)}</div>
            <div className="text-xs text-stone-500">{manufacturerName(db, chosen)} · {chosen.weight} кг/{unitName(db, chosen)}</div>

            <div className="mt-4 max-w-[12rem]">
              <Field label={`${qtyLabel}, ${unitName(db, chosen)}`}>
                <input
                  autoFocus type="number" min="0" step="0.01" value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') confirm(); }}
                  className={`${inputCls} text-lg`}
                />
              </Field>
            </div>
            {num(qty) > 0 && (
              <div className="mt-2 text-sm text-stone-500">
                Вес позиции: {(num(qty) * num(chosen.weight)).toFixed(2)} кг
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <Btn variant="primary" disabled={!num(qty)} onClick={confirm}>
                <Plus size={15} /> Добавить в заявку
              </Btn>
              <Btn onClick={back}>Отмена</Btn>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-stone-900/50 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-lg overflow-hidden rounded-t-lg bg-white sm:rounded-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-stone-200 p-3">
          <Search size={16} className="text-stone-400" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={mFilter === 'all' ? 'Наименование, артикул, код, производитель' : 'Наименование, артикул или код'}
            className="flex-1 text-sm outline-none" />
          <button onClick={onClose} className="rounded p-1 text-stone-400 hover:bg-stone-100"><X size={18} /></button>
        </div>
        <div className="flex items-center gap-2 border-b border-stone-200 bg-stone-50 px-3 py-2">
          <select value={mFilter} onChange={(e) => setMFilter(e.target.value)}
            className="min-w-0 flex-1 rounded border border-stone-300 bg-white px-2 py-1.5 text-sm">
            <option value="all">Все производители</option>
            {db.manufacturers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <span className="shrink-0 text-xs text-stone-500">{list.length} поз.</span>
        </div>
        <div className="max-h-[70vh] divide-y divide-stone-100 overflow-y-auto">
          {list.map((p) => {
            const added = exclude.includes(p.id);
            return (
              <button key={p.id} disabled={added} onClick={() => open(p)}
                className="flex w-full items-center gap-3 p-3 text-left hover:bg-stone-50 disabled:opacity-40">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{p.name}</div>
                  <div className="font-mono text-xs text-stone-500">{p.code} · {p.article} · {typeName(db, p)}</div>
                  <div className="text-xs text-stone-500">{manufacturerName(db, p)}</div>
                </div>
                {added ? <Check size={16} className="text-emerald-600" /> : <Plus size={16} className="text-stone-400" />}
              </button>
            );
          })}
          {!list.length && (
            <div className="p-6 text-center text-sm text-stone-500">
              {mFilter === 'all'
                ? 'Ничего не найдено. Измените запрос.'
                : 'У этого производителя ничего не нашлось. Измените запрос или выберите «Все производители».'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------- справочник производителей */

function Manufacturers({ db, user, update, notify }) {
  const [edit, setEdit] = useState(null);
  const canEdit = user.role === 'admin' || user.role === 'manager';
  const empty = { name: '', inn: '', region: '', note: '' };
  const countOf = (id) => db.catalog.filter((p) => p.manufacturerId === id).length;

  const save = () => {
    if (!edit.name.trim()) { notify('Укажите наименование производителя'); return; }
    const dup = db.manufacturers.some((m) => m.id !== edit.id && m.name.trim().toLowerCase() === edit.name.trim().toLowerCase());
    if (dup) { notify('Такой производитель уже есть в справочнике'); return; }
    update((d) => {
      if (edit.id) Object.assign(d.manufacturers.find((m) => m.id === edit.id), edit);
      else d.manufacturers.push({ ...edit, id: uid() });
      return d;
    });
    setEdit(null);
    notify('Производитель сохранён');
  };

  const remove = (m) => {
    const used = countOf(m.id);
    if (used) { notify(`Нельзя удалить: производитель указан в ${used} позициях справочника продукции`); return; }
    if (!confirm(`Удалить «${m.name}» из справочника?`)) return;
    update((d) => { d.manufacturers = d.manufacturers.filter((x) => x.id !== m.id); return d; });
    notify('Производитель удалён');
  };

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold">Справочник производителей</h1>
        {canEdit && <Btn variant="primary" className="ml-auto" onClick={() => setEdit({ ...empty })}><Plus size={16} /> Добавить</Btn>}
      </div>
      <p className="mb-4 max-w-prose text-sm text-stone-600">
        Продукция ссылается на производителя, поэтому переименование здесь меняет его сразу во всех карточках и в файле выгрузки.
      </p>

      <div className="divide-y divide-stone-100 rounded border border-stone-200 bg-white">
        {db.manufacturers.map((m) => (
          <div key={m.id} className="flex items-start gap-3 p-3">
            <Factory size={16} className="mt-1 shrink-0 text-stone-400" />
            <div className="min-w-0 flex-1">
              <div className="font-medium">{m.name}</div>
              <div className="text-sm text-stone-500">
                ИНН {m.inn || '—'}{m.region ? ` · ${m.region}` : ''}
              </div>
              <div className="mt-0.5 text-xs text-stone-500">
                Позиций в справочнике продукции: {countOf(m.id)}{m.note ? ` · ${m.note}` : ''}
              </div>
            </div>
            {canEdit && (
              <>
                <button onClick={() => setEdit({ ...m })} className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-800"><Pencil size={15} /></button>
                <button onClick={() => remove(m)} className="rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-700"><Trash2 size={15} /></button>
              </>
            )}
          </div>
        ))}
        {!db.manufacturers.length && (
          <div className="p-8 text-center text-sm text-stone-500">
            Справочник пуст. Добавьте производителя, чтобы заводить продукцию.
          </div>
        )}
      </div>

      {edit && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-900/50 p-4" onClick={() => setEdit(null)}>
          <div className="w-full max-w-md rounded-lg bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-3 font-medium">{edit.id ? 'Изменить производителя' : 'Новый производитель'}</h2>
            <div className="space-y-3">
              <Field label="Наименование"><input className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label="ИНН"><input className={inputCls} value={edit.inn} onChange={(e) => setEdit({ ...edit, inn: e.target.value })} /></Field>
              <Field label="Страна, регион"><input className={inputCls} value={edit.region} onChange={(e) => setEdit({ ...edit, region: e.target.value })} /></Field>
              <Field label="Примечание"><input className={inputCls} value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
            </div>
            <div className="mt-4 flex gap-2">
              <Btn variant="primary" onClick={save}>Сохранить</Btn>
              <Btn onClick={() => setEdit(null)}>Отмена</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------- справочник товаров */

function Catalog({ db, user, update, notify }) {
  const [q, setQ] = useState('');
  const [mFilter, setMFilter] = useState('all');
  const [edit, setEdit] = useState(null);
  const canEdit = user.role === 'admin' || user.role === 'manager';

  const empty = { name: '', unitId: '', weight: '', manufacturerId: '', typeId: '', article: '', code: '' };
  const list = db.catalog
    .filter((p) => (mFilter === 'all' ? true : p.manufacturerId === mFilter))
    .filter((p) => (p.name + p.article + p.code + manufacturerName(db, p) + typeName(db, p)).toLowerCase().includes(q.toLowerCase()));

  const save = () => {
    if (!edit.name.trim() || !edit.code.trim()) { notify('Заполните наименование и код'); return; }
    if (!edit.manufacturerId) { notify('Выберите производителя из справочника'); return; }
    if (!edit.unitId) { notify('Выберите единицу измерения'); return; }
    if (!edit.typeId) { notify('Выберите тип продукции'); return; }
    update((d) => {
      if (edit.id) Object.assign(d.catalog.find((p) => p.id === edit.id), edit);
      else d.catalog.push({ ...edit, id: uid() });
      return d;
    });
    setEdit(null);
    notify('Позиция сохранена');
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold">Справочник продукции</h1>
        {canEdit && <Btn variant="primary" className="ml-auto" onClick={() => setEdit({ ...empty })}><Plus size={16} /> Добавить</Btn>}
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <div className="flex min-w-[12rem] flex-1 items-center gap-2 rounded border border-stone-300 bg-white px-3 py-2">
          <Search size={16} className="text-stone-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по справочнику" className="w-full text-sm outline-none" />
        </div>
        <select value={mFilter} onChange={(e) => setMFilter(e.target.value)}
          className="rounded border border-stone-300 bg-white px-2 py-2 text-sm">
          <option value="all">Все производители</option>
          {db.manufacturers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>

      <div className="overflow-x-auto rounded border border-stone-200 bg-white">
        <table className="w-full min-w-[46rem] text-sm">
          <thead className="bg-stone-50 text-left text-xs text-stone-500">
            <tr>
              <th className="p-2 font-normal">Наименование</th>
              <th className="p-2 font-normal">Ед</th>
              <th className="p-2 font-normal">Вес</th>
              <th className="p-2 font-normal">Производитель</th>
              <th className="p-2 font-normal">Тип</th>
              <th className="p-2 font-normal">Артикул</th>
              <th className="p-2 font-normal">Код</th>
              {canEdit && <th className="p-2" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {list.map((p) => (
              <tr key={p.id}>
                <td className="p-2 font-medium">{p.name}</td>
                <td className="p-2">{unitName(db, p)}</td>
                <td className="p-2">{p.weight}</td>
                <td className="p-2">{manufacturerName(db, p)}</td>
                <td className="p-2">{typeName(db, p)}</td>
                <td className="p-2 font-mono text-xs">{p.article}</td>
                <td className="p-2 font-mono text-xs">{p.code}</td>
                {canEdit && (
                  <td className="p-2 text-right">
                    <button onClick={() => setEdit({ ...p })} className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-800"><Pencil size={15} /></button>
                    <button onClick={() => {
                      if (!confirm('Удалить позицию из справочника?')) return;
                      update((d) => { d.catalog = d.catalog.filter((x) => x.id !== p.id); return d; });
                      notify('Позиция удалена');
                    }} className="rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-700"><Trash2 size={15} /></button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {edit && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-900/50 p-4" onClick={() => setEdit(null)}>
          <div className="w-full max-w-md rounded-lg bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-3 font-medium">{edit.id ? 'Изменить позицию' : 'Новая позиция'}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Наименование">
                  <input className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Производитель">
                  <select className={inputCls} value={edit.manufacturerId || ''} onChange={(e) => setEdit({ ...edit, manufacturerId: e.target.value })}>
                    <option value="">Выберите из справочника</option>
                    {db.manufacturers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Ед. измерения">
                <select className={inputCls} value={edit.unitId || ''} onChange={(e) => setEdit({ ...edit, unitId: e.target.value })}>
                  <option value="">Выберите</option>
                  {db.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </Field>
              <Field label="Тип продукции">
                <select className={inputCls} value={edit.typeId || ''} onChange={(e) => setEdit({ ...edit, typeId: e.target.value })}>
                  <option value="">Выберите</option>
                  {db.types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </Field>
              {[
                ['weight', 'Вес'], ['article', 'Артикул'], ['code', 'Код'],
              ].map(([k, label]) => (
                <Field key={k} label={label}>
                  <input className={inputCls} value={edit[k] ?? ''} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />
                </Field>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <Btn variant="primary" onClick={save}>Сохранить</Btn>
              <Btn onClick={() => setEdit(null)}>Отмена</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- выгрузка */

function ExportPanel({ db, update, notify }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [preview, setPreview] = useState('');
  const [dump, setDump] = useState(null);

  const ready = db.orders.filter((o) => o.date === date && o.status === 'approved');
  const waiting = db.orders.filter((o) => o.date === date && ['submitted', 'picking', 'picked', 'rejected'].includes(o.status));
  const done = db.orders.filter((o) => o.date === date && o.status === 'exported');

  const buildCsv = () => {
    const head = ['Дата', 'ИзмененаЗаявка', 'НомерЗаявки', 'Контрагент', 'ИНН', 'АдресДоставки', 'Код', 'Артикул', 'Номенклатура', 'Производитель', 'ИННПроизводителя', 'ТипПродукции', 'ЕдИзм', 'Количество', 'ВесЕд', 'ВесИтого'];
    const rows = [head];
    ready.forEach((o) => {
      const c = customerOf(db, o);
      o.items.forEach((it) => {
        const p = productOf(db, it.productId);
        const m = db.manufacturers.find((x) => x.id === p.manufacturerId) || {};
        const qty = num(it.fact ?? it.ordered);
        rows.push([
          fmtDate(o.date), fmtDateTime(o.updatedAt), o.number, c.org, c.inn, c.address,
          p.code, p.article, p.name, m.name || '', m.inn || '', typeName(db, p), unitName(db, p),
          qty.toFixed(3).replace('.', ','),
          num(p.weight).toFixed(3).replace('.', ','),
          (qty * num(p.weight)).toFixed(3).replace('.', ','),
        ]);
      });
    });
    return rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
  };

  const download = () => {
    if (!ready.length) { notify('На эту дату нет проверенных заявок'); return; }
    const csv = buildCsv();
    const count = ready.length;
    update((d) => {
      d.orders.forEach((o) => {
        if (o.date === date && o.status === 'approved') { o.status = 'exported'; o.updatedAt = now(); }
      });
      return d;
    });
    setDump({ text: csv, filename: `DeliOrd_UT_${date}.csv`, mime: 'text/csv' });
    notify(`Выгружено заявок: ${count}`);
  };

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold">Выгрузка в 1С УТ</h1>
      <p className="mb-4 max-w-prose text-sm text-stone-600">
        В файл попадают только проверенные заявки на выбранную дату. Количество берётся из колонки «Факт».
        После выгрузки заявки получают статус «Выгружена».
      </p>

      <div className="rounded border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Дата отгрузки">
            <input type="date" className={inputCls} value={date} onChange={(e) => { setDate(e.target.value); setPreview(''); }} />
          </Field>
          <Btn variant="primary" onClick={download}><Download size={15} /> Выгрузить файл</Btn>
          <Btn onClick={() => setPreview(buildCsv())}>Показать содержимое</Btn>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded bg-emerald-50 p-3">
            <div className="text-2xl font-semibold text-emerald-800">{ready.length}</div>
            <div className="text-sm text-emerald-900">готовы к выгрузке</div>
          </div>
          <div className="rounded bg-amber-50 p-3">
            <div className="text-2xl font-semibold text-amber-800">{waiting.length}</div>
            <div className="text-sm text-amber-900">ещё в работе</div>
          </div>
          <div className="rounded bg-stone-100 p-3">
            <div className="text-2xl font-semibold text-stone-700">{done.length}</div>
            <div className="text-sm text-stone-600">уже выгружены</div>
          </div>
        </div>

        {waiting.length > 0 && (
          <div className="mt-4 rounded bg-amber-50 p-3 text-sm text-amber-900">
            Не попадут в файл: {waiting.map((o) => `${o.number} (${STATUS[o.status].label.toLowerCase()})`).join(', ')}
          </div>
        )}

        {preview && (
          <pre className="mt-4 max-h-72 overflow-auto rounded bg-stone-900 p-3 font-mono text-xs text-stone-100">{preview}</pre>
        )}
      </div>

      {dump && (
        <DataDialog
          title="Файл выгрузки для 1С УТ"
          hint="Скопируйте содержимое и сохраните как .csv в кодировке UTF-8, либо скачайте файл, если приложение открыто отдельной вкладкой."
          text={dump.text} filename={dump.filename} mime={dump.mime} bom
          notify={notify} onClose={() => setDump(null)}
        />
      )}
    </div>
  );
}

/* ------------------------------------------- справочник пользователей */

function UsersRef({ db, user, update, notify }) {
  const [edit, setEdit] = useState(null);
  const canEdit = user.role === 'admin' || user.role === 'manager';
  const isAdmin = user.role === 'admin';
  const mayTouch = (u) => isAdmin || u.role !== 'admin';
  const empty = { name: '', role: 'customer', org: '', inn: '', address: '' };

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold">Пользователи</h1>
        {canEdit && <Btn variant="primary" className="ml-auto" onClick={() => setEdit({ ...empty })}><Plus size={16} /> Добавить</Btn>}
      </div>
      <p className="mb-4 max-w-prose text-sm text-stone-600">
        Реквизиты заказчика — название, ИНН, адрес доставки — подставляются в его заявки и в файл выгрузки.
      </p>

      <div className="space-y-4">
        {Object.entries(ROLES).map(([roleKey, roleLabel]) => {
          const Icon = { customer: Users, warehouse: Boxes, manager: ClipboardList, admin: Settings }[roleKey];
          const group = db.users
            .filter((u) => u.role === roleKey)
            .sort((a, b) => (a.org || a.name).localeCompare(b.org || b.name, 'ru'));

          return (
            <section key={roleKey}>
              <div className="mb-1 flex items-center gap-2 px-1">
                <Icon size={15} className="text-stone-400" />
                <h2 className="text-sm font-medium text-stone-700">{roleLabel}</h2>
                <span className="text-xs text-stone-400">{group.length}</span>
              </div>

              {group.length === 0 ? (
                <div className="rounded border border-dashed border-stone-300 p-3 text-sm text-stone-500">
                  Нет пользователей с этой ролью.
                </div>
              ) : (
                <div className="divide-y divide-stone-100 rounded border border-stone-200 bg-white">
                  {group.map((u) => (
                    <div key={u.id} className="flex items-start gap-3 p-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{u.role === 'customer' ? (u.org || u.name) : u.name}</div>
                        {u.role === 'customer' && (
                          <div className="mt-0.5 text-xs text-stone-500">
                            {u.name} · ИНН {u.inn || '—'} · {u.address || 'адрес не указан'}
                          </div>
                        )}
                      </div>
                      {canEdit && mayTouch(u) && (
                        <>
                          <button onClick={() => setEdit({ ...u })} className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-800"><Pencil size={15} /></button>
                          <button onClick={() => {
                            if (db.orders.some((o) => o.customerId === u.id)) { notify('Нельзя удалить: по пользователю есть заявки'); return; }
                            if (!confirm(`Удалить пользователя «${u.org || u.name}»?`)) return;
                            update((d) => { d.users = d.users.filter((x) => x.id !== u.id); return d; });
                            notify('Пользователь удалён');
                          }} className="rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-700"><Trash2 size={15} /></button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {edit && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-900/50 p-4" onClick={() => setEdit(null)}>
          <div className="w-full max-w-md rounded-lg bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-3 font-medium">{edit.id ? 'Изменить пользователя' : 'Новый пользователь'}</h2>
            <div className="space-y-3">
              <Field label="ФИО"><input className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label="Роль">
                <select className={inputCls} value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>
                  {Object.entries(ROLES).filter(([k]) => isAdmin || k !== 'admin').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
              {edit.role === 'customer' && (
                <>
                  <Field label="Название организации"><input className={inputCls} value={edit.org || ''} onChange={(e) => setEdit({ ...edit, org: e.target.value })} /></Field>
                  <Field label="ИНН"><input className={inputCls} value={edit.inn || ''} onChange={(e) => setEdit({ ...edit, inn: e.target.value })} /></Field>
                  <Field label="Адрес доставки"><input className={inputCls} value={edit.address || ''} onChange={(e) => setEdit({ ...edit, address: e.target.value })} /></Field>
                </>
              )}
            </div>
            <div className="mt-4 flex gap-2">
              <Btn variant="primary" onClick={() => {
                if (!edit.name.trim()) { notify('Укажите ФИО'); return; }
                if (edit.role === 'customer' && !edit.org.trim()) { notify('Укажите название организации'); return; }
                update((d) => {
                  if (edit.id) Object.assign(d.users.find((u) => u.id === edit.id), edit);
                  else d.users.push({ ...edit, id: uid() });
                  return d;
                });
                setEdit(null); notify('Пользователь сохранён');
              }}>Сохранить</Btn>
              <Btn onClick={() => setEdit(null)}>Отмена</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------ единицы измерения и типы */

function SimpleRef({ db, book, title, hint, placeholder, canEdit, update, notify }) {
  const [edit, setEdit] = useState(null);
  const idKey = book === 'units' ? 'unitId' : 'typeId';
  const usedBy = (id) => db.catalog.filter((p) => p[idKey] === id).length;

  const save = () => {
    if (!edit.name.trim()) { notify('Укажите наименование'); return; }
    const dup = db[book].some((x) => x.id !== edit.id && x.name.trim().toLowerCase() === edit.name.trim().toLowerCase());
    if (dup) { notify('Такая запись уже есть'); return; }
    update((d) => {
      if (edit.id) Object.assign(d[book].find((x) => x.id === edit.id), edit);
      else d[book].push({ ...edit, id: uid() });
      return d;
    });
    setEdit(null);
    notify('Сохранено');
  };

  const remove = (item) => {
    const used = usedBy(item.id);
    if (used) { notify(`Нельзя удалить: используется в ${used} позициях продукции`); return; }
    if (!confirm(`Удалить «${item.name}»?`)) return;
    update((d) => { d[book] = d[book].filter((x) => x.id !== item.id); return d; });
    notify('Запись удалена');
  };

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {canEdit && <Btn className="ml-auto" onClick={() => setEdit({ name: '', note: '' })}><Plus size={15} /> Добавить</Btn>}
      </div>
      <p className="mb-3 text-sm text-stone-600">{hint}</p>

      <div className="divide-y divide-stone-100 rounded border border-stone-200 bg-white">
        {db[book].map((item) => (
          <div key={item.id} className="flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <div className="font-medium">{item.name}</div>
              <div className="text-xs text-stone-500">
                {item.note ? `${item.note} · ` : ''}позиций продукции: {usedBy(item.id)}
              </div>
            </div>
            {canEdit && (
              <>
                <button onClick={() => setEdit({ ...item })} className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-800"><Pencil size={15} /></button>
                <button onClick={() => remove(item)} className="rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-700"><Trash2 size={15} /></button>
              </>
            )}
          </div>
        ))}
        {!db[book].length && (
          <div className="p-6 text-center text-sm text-stone-500">Справочник пуст. Добавьте первую запись.</div>
        )}
      </div>

      {edit && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-900/50 p-4" onClick={() => setEdit(null)}>
          <div className="w-full max-w-sm rounded-lg bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-3 font-medium">{edit.id ? 'Изменить запись' : 'Новая запись'}</h3>
            <div className="space-y-3">
              <Field label="Наименование">
                <input autoFocus className={inputCls} value={edit.name} placeholder={placeholder}
                  onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Enter') save(); }} />
              </Field>
              <Field label="Расшифровка">
                <input className={inputCls} value={edit.note || ''} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
              </Field>
            </div>
            <div className="mt-4 flex gap-2">
              <Btn variant="primary" onClick={save}>Сохранить</Btn>
              <Btn onClick={() => setEdit(null)}>Отмена</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Classifiers({ db, user, update, notify }) {
  const canEdit = user.role === 'admin' || user.role === 'manager';
  return (
    <div className="space-y-8">
      <SimpleRef db={db} book="units" canEdit={canEdit} update={update} notify={notify}
        title="Единицы измерения" placeholder="кг"
        hint="Подставляются в карточку продукции и в колонку количества в заявке." />
      <SimpleRef db={db} book="types" canEdit={canEdit} update={update} notify={notify}
        title="Типы продукции" placeholder="Вареная"
        hint="Товарная группа: по ней удобно искать продукцию при наборе заявки." />
    </div>
  );
}

/* ------------------------------------------------------------ справочники */

function References({ db, user, update, notify }) {
  const [book, setBook] = useState('catalog');
  const books = [
    { id: 'catalog', label: 'Продукция', icon: Package },
    { id: 'producers', label: 'Производители', icon: Factory },
    { id: 'classifiers', label: 'Ед. изм. и типы', icon: Boxes },
    { id: 'users', label: 'Пользователи', icon: Users },
  ];

  return (
    <div>
      <div className="mb-4 inline-flex rounded border border-stone-300 bg-white p-1">
        {books.map((b) => (
          <button
            key={b.id}
            onClick={() => setBook(b.id)}
            className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-sm ${
              book === b.id ? 'bg-stone-800 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <b.icon size={15} /> {b.label}
          </button>
        ))}
      </div>

      {book === 'catalog' && <Catalog db={db} user={user} update={update} notify={notify} />}
      {book === 'producers' && <Manufacturers db={db} user={user} update={update} notify={notify} />}
      {book === 'classifiers' && <Classifiers db={db} user={user} update={update} notify={notify} />}
      {book === 'users' && <UsersRef db={db} user={user} update={update} notify={notify} />}
    </div>
  );
}

/* ------------------------------------------------------ сервисные функции */

function Service({ db, setDb, update, notify }) {
  const fileRef = useRef(null);
  const [pending, setPending] = useState(null);
  const [dump, setDump] = useState(null);
  const [paste, setPaste] = useState(null);

  const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

  const saveToFile = () => {
    const payload = { app: 'DeliOrd', version: 1, savedAt: now(), data: db };
    setDump({ text: JSON.stringify(payload, null, 2), filename: `DeliOrd_${stamp()}.json` });
  };

  const acceptText = (raw, sourceName) => {
    try {
      const parsed = JSON.parse(raw);
      const data = parsed && parsed.data ? parsed.data : parsed;
      if (!data || !Array.isArray(data.catalog) || !Array.isArray(data.users) || !Array.isArray(data.orders)) {
        notify('Это не файл базы DeliOrd');
        return;
      }
      const restored = migrate(data);
      restored.counter = restored.counter || restored.orders.length;
      setPaste(null);
      setPending({ data: restored, name: sourceName, savedAt: parsed.savedAt || null });
    } catch {
      notify('Текст не читается как JSON');
    }
  };

  const readFile = async (file) => {
    try {
      acceptText(await file.text(), file.name);
    } catch {
      notify('Файл повреждён и не читается');
    }
  };

  const applyRestore = () => {
    setDb(pending.data);
    setPending(null);
    notify('База восстановлена из файла');
  };

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold">Сервисные функции</h1>
      <p className="mb-4 max-w-prose text-sm text-stone-600">
        Раздел доступен только администратору. Восстановление и сброс заменяют всё содержимое базы целиком, поэтому перед ними стоит сохранить текущий файл.
      </p>

      <div className="mb-4 rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-1 font-medium">База данных</h2>
        <p className="mb-3 text-sm text-stone-600">
          В файле хранятся справочники, пользователи и все заявки: {db.catalog.length} позиций продукции, {db.users.length} пользователей, {db.orders.length} заявок.
        </p>
        <div className="flex flex-wrap gap-2">
          <Btn variant="solid" onClick={saveToFile}><Download size={15} /> Сохранить базу в файл</Btn>
          <Btn onClick={() => fileRef.current && fileRef.current.click()}><Upload size={15} /> Восстановить из файла</Btn>
          <Btn onClick={() => setPaste('')}>Вставить текст копии</Btn>
          <input
            ref={fileRef} type="file" accept="application/json,.json" className="hidden"
            onChange={(e) => {
              const f = e.target.files && e.target.files[0];
              e.target.value = '';
              if (f) readFile(f);
            }}
          />
        </div>
      </div>

      <div className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-3 font-medium">Обслуживание</h2>
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => {
            update((d) => {
              const before = d.orders.length;
              d.orders = d.orders.filter((o) => o.status !== 'exported');
              notify(`Убрано выгруженных заявок: ${before - d.orders.length}`);
              return d;
            });
          }}>Очистить выгруженные заявки</Btn>

          <Btn variant="danger" onClick={() => {
            if (!confirm('Все заявки и правки справочников будут потеряны. Продолжить?')) return;
            setDb(seed()); notify('База приведена к исходному состоянию');
          }}><RotateCcw size={15} /> Сбросить базу</Btn>
        </div>
      </div>

      {dump && (
        <DataDialog
          title="Копия базы DeliOrd"
          hint="Скопируйте текст и сохраните в файл .json — из него база восстанавливается кнопкой «Вставить текст копии»."
          text={dump.text} filename={dump.filename} mime="application/json"
          notify={notify} onClose={() => setDump(null)}
        />
      )}

      {paste !== null && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-stone-900/50 p-4" onClick={() => setPaste(null)}>
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-lg bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-1 font-medium">Восстановление из текста</h2>
            <p className="mb-3 text-sm text-stone-600">Вставьте содержимое ранее сохранённой копии.</p>
            <textarea
              autoFocus value={paste} onChange={(e) => setPaste(e.target.value)}
              placeholder='{"app":"DeliOrd", …}'
              className="min-h-[12rem] flex-1 resize-none rounded border border-stone-300 p-2 font-mono text-xs outline-none focus:border-rose-800"
            />
            <div className="mt-3 flex gap-2">
              <Btn variant="primary" disabled={!paste.trim()} onClick={() => acceptText(paste, 'вставленный текст')}>Проверить</Btn>
              <Btn onClick={() => setPaste(null)}>Отмена</Btn>
            </div>
          </div>
        </div>
      )}

      {pending && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-900/50 p-4" onClick={() => setPending(null)}>
          <div className="w-full max-w-md rounded-lg bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-1 font-medium">Восстановить базу из файла?</h2>
            <p className="mb-3 text-sm text-stone-600">
              Текущие данные будут заменены полностью. Файл: {pending.name}
              {pending.savedAt ? `, сохранён ${fmtDateTime(pending.savedAt)}` : ''}.
            </p>
            <div className="mb-4 grid grid-cols-3 gap-2 text-center">
              {[
                ['Продукция', pending.data.catalog.length, db.catalog.length],
                ['Пользователи', pending.data.users.length, db.users.length],
                ['Заявки', pending.data.orders.length, db.orders.length],
              ].map(([label, next, cur]) => (
                <div key={label} className="rounded bg-stone-100 p-2">
                  <div className="text-lg font-semibold text-stone-800">{next}</div>
                  <div className="text-xs text-stone-500">{label}</div>
                  <div className="text-xs text-stone-400">сейчас {cur}</div>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Btn variant="primary" onClick={applyRestore}>Восстановить</Btn>
              <Btn onClick={() => setPending(null)}>Отмена</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
