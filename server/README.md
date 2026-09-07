# DeliOrd — серверная часть

Express + SQLite. Вся логика прав и статусов живёт на сервере: фронтенд прячет кнопки, сервер отказывает в действии. Файл базы — `deliord.db` рядом с `server.js`.

## Запуск

```bash
cd server
npm install
JWT_SECRET="длинная-случайная-строка" npm start
```

При первом старте создаётся `admin` с паролем `admin` — смените его сразу через `PUT /api/users/:id`.

Переменные окружения: `PORT` (3000), `DB_FILE` (deliord.db), `JWT_SECRET`.

## Авторизация

`POST /api/auth/login` с `{login, password}` возвращает JWT на 12 часов. Дальше все запросы идут с заголовком `Authorization: Bearer <token>`.

## Эндпоинты

| Метод и путь | Кто | Назначение |
|---|---|---|
| `POST /api/auth/login` | все | вход, выдача токена |
| `GET /api/auth/me` | все | текущий пользователь |
| `GET /api/refs` | все | справочники одним запросом при старте приложения |
| `GET/POST/PUT/DELETE /api/manufacturers` | чтение все, запись менеджер и админ | производители |
| `GET/POST/PUT/DELETE /api/units` | то же | единицы измерения |
| `GET/POST/PUT/DELETE /api/types` | то же | типы продукции |
| `GET /api/products?manufacturer=&q=` | все | продукция с фильтром и поиском |
| `POST/PUT/DELETE /api/products` | менеджер, админ | карточка товара |
| `GET/POST/PUT /api/users` | менеджер, админ | пользователи |
| `GET /api/orders?date=&status=` | все | список заявок |
| `GET /api/orders/:id` | все | заявка с составом |
| `POST /api/orders` | заказчик, менеджер, админ | новая заявка (черновик) |
| `PATCH /api/orders/:id` | владелец черновика, админ | дата отгрузки |
| `POST /api/orders/:id/items` | заказчик или склад | добавить позицию с количеством |
| `PATCH /api/orders/:id/items/:itemId` | заказчик или склад | заказано / факт |
| `DELETE /api/orders/:id/items/:itemId` | заказчик или склад | убрать позицию |
| `POST /api/orders/:id/status` | по таблице переходов | смена статуса |
| `DELETE /api/orders/:id` | админ | удалить заявку |
| `GET /api/export/preview?date=` | менеджер, админ | сколько заявок готово, в работе, выгружено |
| `POST /api/export` | менеджер, админ | CSV для 1С УТ + отметка «выгружена» |
| `GET /api/backup` / `POST /api/restore` | админ | копия базы и восстановление |

## Правила, которые сервер держит сам

**Видимость.** Заказчик получает только свои заявки — фильтр вшит в SQL, а не в интерфейс. Склад не видит чужие черновики.

**Редактирование.** «Заказано» открыто владельцу черновика, «Факт» — складу на статусах `submitted`, `picking`, `rejected`. Администратор может всё.

**Переходы статусов** описаны таблицей `TRANSITIONS`. Отправить пустую заявку, завершить подбор с незаполненным фактом или подтвердить заявку без ИНН и адреса заказчика сервер не даст.

**Выгрузка** идёт транзакцией: строки CSV собираются одним запросом, и в той же транзакции заявки получают статус `exported`. Повторно та же дата уже ничего не отдаст, пока администратор не снимет признак.

**Продукция из заявок не удаляется** — уходит в архив (`archived = 1`), чтобы старые заявки и выгрузки оставались читаемыми.

Каждое действие пишется в `order_log`: кто, когда, что сделал.

## Подключение фронтенда

В `deliord.jsx` уберите работу с `window.storage` и заведите обёртку:

```js
const API = 'http://localhost:3000/api';
const token = () => sessionStorage.getItem('deliord_token');

async function api(path, options = {}) {
  const res = await fetch(API + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
  return res.status === 204 ? null : res.json();
}
```

Дальше по местам:

- переключатель пользователей в шапке заменяется формой входа, `user` берётся из `GET /api/auth/me`;
- `db.catalog`, `db.manufacturers`, `db.units`, `db.types` загружаются один раз из `GET /api/refs`;
- список заявок — `GET /api/orders?date=…&status=…`, фильтры уходят в параметры запроса вместо фильтрации массива;
- кнопки статусов — `POST /api/orders/:id/status` с `{status, comment}`;
- добавление позиции из окна подбора — `POST /api/orders/:id/items` с `{productId, qty}`;
- выгрузка — `POST /api/export` с `{date}`, ответ приходит как blob, из него делается ссылка на скачивание.

Имена полей на сервере в змеином регистре (`ship_date`, `manufacturer_id`), во фронтенде сейчас camelCase — либо переименуйте на клиенте, либо добавьте маппинг в `api()`.

## Что стоит доделать перед боевой эксплуатацией

- HTTPS и хранение `JWT_SECRET` вне репозитория;
- ограничение попыток входа и смена пароля самим пользователем;
- защита от одновременной правки: сравнивать `updated_at` при `PATCH` и отдавать 409, если заявку уже изменил другой пользователь;
- регулярный `GET /api/backup` по расписанию, а не только вручную;
- если понадобится PostgreSQL — заменить `better-sqlite3` на `pg`, схема переносится почти дословно.

Код написан, но не запускался: зависимости здесь установить негде. Первый `npm install` и старт проверьте у себя.
