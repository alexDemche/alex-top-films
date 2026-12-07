# Alex and Julya top films

Наш щоденник улюблених фільмів, серіалів і мультиків.

**Live:** https://alexdemche.github.io/alex-top-films/

## Як додати фільм

Пишеш одне повідомлення, решту (постер, рік, режисер, жанри, IMDb, опис) підтягує [TMDB](https://www.themoviedb.org/).

```
Інтерстеллар 9.5
Інтерстеллар 2014 9 — космос і батьківська любов
серіал Lost 9 | острів і загадки
https://www.imdb.com/title/tt0816692/ 9
```

Формат: `назва [рік] оцінка — нотатка`. Нотатку можна відділити `—`, `-`, `|`, `:` або новим рядком.

| Команда          | Що робить                                               |
| ---------------- | ------------------------------------------------------- |
| `/find nolan`    | пошук у списку (показує `#id`)                          |
| `/last`          | останні додані                                          |
| `/rate 12 8.5`   | змінити оцінку                                          |
| `/note 12 текст` | змінити нотатку                                         |
| `/remove 12`     | видалити (бот перепитає, підтвердити: `/remove 12 так`) |
| `/series Dark 9` | явно додати серіал                                      |

### Мультики

Мультфільми й мультсеріали автоматично потрапляють у розділ «Мультики» (за жанром Animation з TMDB). Можна вказати явно: `мультик Шрек 9`, `мультфільм Вперед і вгору 8`, `мультсеріал Гравіті Фолз 9.5`.

### Подивитись потім

Почни повідомлення з «потім», і фільм піде в окремий список (вкладка «Подивитись потім» на сайті):

```
потім Дюна
потім серіал Dark — радили друзі
```

| Команда               | Що робить                                        |
| --------------------- | ------------------------------------------------ |
| `/later`              | показати список «потім»                          |
| `/seen 3 9 — нотатка` | подивився: переносить #3 у переглянуті з оцінкою |
| `/unlater 3`          | прибрати зі списку «потім»                       |

Якщо додати з оцінкою фільм, який був у списку «потім», бот сам прибере його звідти.

### 1. Через Telegram

Пишеш боту (внизу є кнопки: «Подивитись потім», «Останні», «Як додати», «Сайт»). Telegram одразу передає повідомлення в Cloudflare Worker, той знаходить фільм у TMDB, комітить `src/data/*.json` у GitHub і за кілька секунд відповідає посиланням на картку. Коміт запускає деплой, і сайт оновлюється за 1–2 хв.

### 2. Через Claude Code

Просто напиши в чат «додай Інтерстеллар 9.5 — космос». Claude виконає `npm run film`, перевірить результат і запушить.

### 3. Вручну з терміналу

```bash
npm run film -- "Інтерстеллар 2014 9.5 — космос"
npm run film -- /rate 12 8.5 --dry-run   # подивитись без запису
git commit -am "movies: add Interstellar" && git push
```

## Налаштування (один раз)

1. **TMDB:** зареєструйся на themoviedb.org → Settings → API → скопіюй _API Read Access Token_.
2. **OMDb** (необов'язково, для рейтингу IMDb): безкоштовний ключ на omdbapi.com.
3. **Telegram-бот:** у [@BotFather](https://t.me/BotFather) → `/newbot` → отримаєш токен.
4. **GitHub token:** Settings → Developer settings → Fine-grained tokens → доступ лише до цього репозиторію, _Contents: Read and write_.
5. Заповни `.env.local` за зразком `.env.example` (`TELEGRAM_WEBHOOK_SECRET` — будь-який випадковий рядок, напр. `openssl rand -hex 32`).
6. Cloudflare Worker:
   ```bash
   npx wrangler login       # один раз, відкриє браузер
   npm run worker:deploy    # покаже URL воркера → впиши його в TELEGRAM_WEBHOOK_URL
   npm run worker:secrets   # завантажує секрети з .env.local
   npm run telegram:setup   # опис, команди, кнопки і webhook на воркер
   ```

Після зміни логіки бота (`scripts/lib/*`, `worker/*`) треба знову виконати `npm run worker:deploy`.
Логи воркера дивись через `npx wrangler tail -c worker/wrangler.toml`.

Бот виконує команди лише з чатів у `TELEGRAM_CHAT_ID` (кілька — через кому `111,222` або окремими змінними `TELEGRAM_CHAT_ID_2`, `TELEGRAM_CHAT_ID_3`…). Незнайомцю бот відповідає його chat id, щоб його можна було додати. Після зміни списку: `npm run worker:secrets`.

## Розробка

```bash
nvm use          # Node 24 (див. .nvmrc)
npm install
npm run dev      # http://localhost:5173/alex-top-films/
npm run check    # валідація даних + типи + лінтер + тести
npm run build
```

### Архітектура

```
src/
├── app/                  # композиція сторінки
├── data/                 # movies.json + watchlist.json — єдине джерело даних (Zod у CI)
├── entities/movie/       # тип Movie, Zod-схема, жанри, URL постерів
├── features/
│   ├── catalog/          # фільтри (стан у URL), пошук, сітка постерів
│   ├── movie-details/    # модалка фільму (?film=id / ?later=id)
│   ├── watchlist/        # вкладка «Подивитись потім» (?list=later)
│   └── spotlight/        # «у центрі уваги» — фільм дня / рандом
├── widgets/              # шапка, hero
├── shared/               # i18n (UA/EN), UI-примітиви, хуки
└── styles/               # design tokens + base
scripts/
├── lib/parse-message.ts  # розбір повідомлень (спільний для CLI і бота)
├── lib/execute.ts        # виконання команд над списком
├── lib/tmdb.ts           # TMDB + OMDb
├── film.ts               # CLI
├── enrich.ts             # дотягнути з TMDB backdrop/опис/ID
└── telegram-setup.ts     # опис, команди, кнопки, webhook
worker/src/               # Cloudflare Worker: webhook → команда → коміт у GitHub
```

**Принципи:**

- Git як база даних: кожна зміна має історію, і її можна відкотити.
- Фронтенд статичний: дані вшиті в бандл, без запитів у рантаймі.
- Стан фільтрів живе в URL, тож будь-яким видом можна поділитися.
- `localStorage` зберігає лише мову.
- Логіка (фільтрація, парсинг, команди) — чисті функції з тестами.

### CI/CD

| Workflow     | Коли               | Що робить                    |
| ------------ | ------------------ | ---------------------------- |
| `ci.yml`     | PR / не-main гілки | check + format + build       |
| `deploy.yml` | push у main        | check → build → GitHub Pages |
