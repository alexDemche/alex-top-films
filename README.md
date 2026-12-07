# alex top films

Особистий щоденник улюблених фільмів і серіалів.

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

| Команда          | Що робить                      |
| ---------------- | ------------------------------ |
| `/find nolan`    | пошук у списку (показує `#id`) |
| `/last`          | останні додані                 |
| `/rate 12 8.5`   | змінити оцінку                 |
| `/note 12 текст` | змінити нотатку                |
| `/remove 12`     | видалити                       |
| `/series Dark 9` | явно додати серіал             |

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

Пишеш боту (внизу є кнопки: «Подивитись потім», «Останні», «Як додати», «Сайт»), а GitHub Action кожні ~10–15 хв забирає повідомлення, оновлює `src/data/movies.json`, комітить і деплоїть сайт. Бот відповідає посиланням на картку.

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
4. Створи `.env.local` за зразком `.env.example`, напиши боту будь-що і запусти:
   ```bash
   npm run telegram:setup   # опис, меню команд, кнопки; без TELEGRAM_CHAT_ID — показує chat id
   ```
5. Додай секрети в GitHub (**Settings → Secrets and variables → Actions**) або через CLI:
   ```bash
   gh secret set TMDB_API_KEY
   gh secret set OMDB_API_KEY
   gh secret set TELEGRAM_BOT_TOKEN
   gh secret set TELEGRAM_CHAT_ID
   ```
6. Перевір: **Actions → Telegram sync → Run workflow**.

Бот виконує команди лише з чату `TELEGRAM_CHAT_ID`, повідомлення від інших ігноруються.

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
└── telegram-sync.ts      # polling бота з GitHub Actions
```

**Принципи:**

- Git як база даних: кожна зміна має історію, і її можна відкотити.
- Фронтенд статичний: дані вшиті в бандл, без запитів у рантаймі.
- Стан фільтрів живе в URL, тож будь-яким видом можна поділитися.
- `localStorage` зберігає лише мову.
- Логіка (фільтрація, парсинг, команди) — чисті функції з тестами.

### CI/CD

| Workflow       | Коли               | Що робить                    |
| -------------- | ------------------ | ---------------------------- |
| `ci.yml`       | PR / не-main гілки | check + format + build       |
| `deploy.yml`   | push у main        | check → build → GitHub Pages |
| `telegram.yml` | кожні 10 хв        | бот → коміт → деплой         |
