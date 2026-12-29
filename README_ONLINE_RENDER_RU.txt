NEON FRACTURE — инструкция обновления онлайн-сервера

В этом архиве клиент игры подключён к WebSocket relay на Render.

ВАЖНО: одного изменения ZIP недостаточно. Нужно также обновить исходный репозиторий Render/GitHub файлами из папки server.

Render → Web Service neon-fracture-online → Settings:
- Root Directory: server
- Build Command: npm install
- Start Command: npm start

Сделать Manual Deploy после отправки изменений в GitHub.
Проверка: https://neon-fracture-online.onrender.com должен возвращать JSON с transport="websocket".
Если там по-прежнему только старый JSON без transport, Render ещё не запущен с новым server.js.

Клиент игры должен быть опубликован заново после замены index.html. Игроки открывают URL игры, а не URL Render.
Один игрок создаёт комнату и передаёт 6-значный код; второй вводит его и подключается.
