NEON FRACTURE — ONLINE 1 НА 1 (Socket.IO + Render)

В проекте есть браузерная игра и Node.js сервер в папке server/.

ПУБЛИКАЦИЯ ИГРЫ (GitHub Pages):
1. Содержимое этой папки проекта загрузить в корень репозитория GitHub.
2. В корне репозитория должен лежать index.html и папка assets/.
3. GitHub Pages: Deploy from a branch → main → /(root).

ПУБЛИКАЦИЯ СЕРВЕРА (Render):
1. Создать Web Service из того же GitHub-репозитория.
2. Runtime: Node; Branch: main; Root Directory: server.
3. Build Command: npm install; Start Command: npm start.
4. Free instance подходит для теста, но после простоя может засыпать.
5. В index.html уже задан адрес https://neon-fracture-online.onrender.com. Если Render выдал другой адрес, замените ONLINE_SERVER_URL в index.html на свой адрес.

ИГРА ВДВОЁМ:
1. Оба игрока открывают один HTTPS-адрес GitHub Pages.
2. Первый выбирает ОНЛАЙН 1 НА 1 → СОЗДАТЬ и отправляет код комнаты другу.
3. Второй вводит код → ПОДКЛЮЧИТЬСЯ.
4. Когда оба подключатся, начнётся матч.

Сервер создаёт комнаты на двух игроков и пересылает сетевые события игры через Socket.IO.
Это прототип: сервер ретранслирует состояния и события, но пока не является authoritative-сервером и не содержит античита.
