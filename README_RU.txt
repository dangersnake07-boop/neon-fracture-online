NEON FRACTURE — ONLINE BUILD

ЗАПУСК ЛОКАЛЬНО:
1. Распакуйте весь архив в одну папку.
2. Запустите в папке: python -m http.server 8000
3. Откройте http://localhost:8000 в Chrome или Edge.

ПУБЛИКАЦИЯ ИГРЫ:
- Загрузите содержимое папки NEON_FRACTURE_ULTRA в корень GitHub-репозитория.
- Включите GitHub Pages для ветки main / root.
- Сохраните папки assets и server.

СЕРВЕР RENDER:
- Language: Node
- Root Directory: server
- Build Command: npm install
- Start Command: npm start
- Node 18 или новее.
- В index.html параметр ONLINE_SERVER_URL должен указывать на URL Render.

ОНЛАЙН 1 НА 1:
- Оба игрока открывают опубликованную страницу игры.
- Первый нажимает ОНЛАЙН 1 НА 1 → СОЗДАТЬ и отправляет код.
- Второй вводит код и нажимает ПОДКЛЮЧИТЬСЯ.
- После входа второго игрока матч стартует у обоих.

УПРАВЛЕНИЕ: WASD, SHIFT, SPACE, мышь, R, Q/E/F, N, F9, ESC.
