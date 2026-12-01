# Statblock Forge

Конструктор существ D&D 5e для Obsidian. Работает через форму с автоподсчётом, по образцу [tetra-cube statblock generator](https://tetra-cube.com/dnd/dnd-statblock.html).

Существо сохраняется как обычная заметка с фронтматтером в формате **Fantasy Statblocks**. Поэтому оно само попадает в бестиарий, а оттуда в **Initiative Tracker**.

```
Форма → заметка .md (statblock: true + поля 5e) → бестиарий Fantasy Statblocks → Initiative Tracker
```

## Требования

- [Fantasy Statblocks](https://github.com/obsidian-ttrpg-community/fantasy-statblocks) v4+. В его настройках включите **Automatically Parse Frontmatter for Creatures**. Если заданы папки бестиария, добавьте в них папку существ из настроек Statblock Forge.
- [Initiative Tracker](https://github.com/obsidian-ttrpg-community/initiative-tracker) — по желанию.

## Использование

- Значок черепа на боковой панели или команда **Statblock Forge: Новое существо**.
- Чтобы изменить существо, откройте его заметку и выполните команду **Редактировать существо в текущей заметке** или выберите пункт в контекстном меню файла.
- Исходные данные формы хранятся в ключе `forge` фронтматтера. Тело заметки и любые свои ключи (`image`, `layout`, …) плагин не трогает.

### Автоподсчёт (каждое значение можно задать вручную)

Модификаторы, бонус мастерства и опыт по ПО, HP из костей хитов (кость зависит от размера), КД из типа доспеха (+щит), спасброски и навыки (владение или компетентность), пассивное Восприятие, модификатор инициативы (`modifier` для Initiative Tracker).

### Коды в тексте способностей

| Код | Результат |
|---|---|
| `[MON]` / `[MONS]` | короткое имя / множественное число |
| `[STR]` | модификатор, `+3` |
| `[STR ATK]` | бонус атаки (мод + БМ) |
| `[STR SAVE]` | СЛ (8 + мод + БМ) |
| `[STR 2D6]` | `10 (2d6 + 3)` |
| `[2D6]` | `7 (2d6)` |
| `[DEX ATK + 1]` | любой код с поправкой |

## Сборка

```
npm install
npm test
npm run build
```

GitHub Actions собирает плагин при каждом push. Файлы `main.js`, `manifest.json` и `styles.css` лежат в артефакте `statblock-forge` на странице запуска. При push тега создаётся релиз, и тогда плагин можно ставить через BRAT.
