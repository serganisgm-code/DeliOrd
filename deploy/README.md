# Развёртывание

Боевой стенд: **https://deliord.tw1.ru** (Ubuntu 26.04, Node 22, Caddy 2.11).

## Что где лежит

```
/opt/deliord/public/index.html   DeliOrd.html — статика, её отдаёт Caddy
/opt/deliord/server/             серверная часть + node_modules
/opt/deliord/server/.env         PORT, HOST, DB_FILE, JWT_SECRET (в репозиторий не попадает)
/opt/deliord/data/deliord.db     база SQLite
/opt/deliord/ADMIN.txt           пароль администратора, права 600
```

API слушает только `127.0.0.1:3000`; наружу открыт единственный путь `/api/*` через Caddy.

## Установка с нуля

```bash
apt-get install -y nodejs npm caddy
useradd --system --home /opt/deliord --shell /usr/sbin/nologin deliord
mkdir -p /opt/deliord/{public,server,data}

rsync -az --exclude node_modules server/ root@СЕРВЕР:/opt/deliord/server/
rsync -az DeliOrd.html root@СЕРВЕР:/opt/deliord/public/index.html

cd /opt/deliord/server && npm install --omit=dev
cat > .env <<ENV
PORT=3000
HOST=127.0.0.1
DB_FILE=/opt/deliord/data/deliord.db
JWT_SECRET=$(openssl rand -hex 32)
ENV
chmod 640 .env && chown -R deliord:deliord /opt/deliord

cp deploy/deliord-api.service /etc/systemd/system/
cp deploy/Caddyfile /etc/caddy/Caddyfile
systemctl daemon-reload && systemctl enable --now deliord-api && systemctl reload caddy
```

**Сразу после первого запуска смените пароль `admin`** — сервер создаёт учётную запись `admin` / `admin`.

## Обновление

```bash
rsync -az --exclude node_modules --exclude '*.db' server/ root@СЕРВЕР:/opt/deliord/server/
rsync -az DeliOrd.html root@СЕРВЕР:/opt/deliord/public/index.html
ssh root@СЕРВЕР 'chown -R deliord:deliord /opt/deliord && systemctl restart deliord-api'
```

## Не сделано

- фронтенд не подключён к API: `DeliOrd.html` работает через `localStorage`, у каждого браузера своя база
- бэкапы базы по расписанию не настроены (ручка `GET /api/backup` есть)
