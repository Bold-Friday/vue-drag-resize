# Заметки к версии 3.0 (для команды, в пакет не входят)

Дата: 27.12.2026. Ветка `v3` от `origin/vue3`. Ничего не опубликовано и не отправлено.

## Перед выпуском

По порядку, каждая до конца:

```bash
npm ci
npm run typecheck
npm test              # сначала собирает пакет
npm run lint:pkg
npm run test:browser  # жесты в установленном Chrome
npm run demo:build && node demo/check.mjs
npm run check:pack    # установка из архива в новые проекты Vite и Nuxt, около 2 минут и 1 ГБ на время прогона
```

`npm run docs:llms` нужен после любой правки документации или `examples/`: он вставляет примеры в тексты и собирает
`llms-full.txt`. Если забыть, `npm test` упадёт.

Публикация двумя шагами: тег `v*` запускает `release.yml`, он кладёт версию в очередь npm, человек подтверждает её вторым
фактором. Метка берётся из `publishConfig.tag`. **В журнале npm может написать «with tag latest»**: он печатает значение по
умолчанию, а отправляет метку из `publishConfig` (прочитано в исходниках npm 11.21.3, `lib/commands/publish.js`, строки
304–314 и вывод ниже; вживую не проверено). Настоящую метку смотреть в очереди, вкладка Staged Packages, до подтверждения.

## В настройках GitHub

Без этого часть файлов из `.github` не работает:

- **Pages**, Source: GitHub Actions (для `demo.yml`);
- **Discussions**: включить (туда ведут `ISSUE_TEMPLATE/config.yml` и `CONTRIBUTING.md`);
- **Private vulnerability reporting**: включить (на него ведёт `SECURITY.md`);
- метки `bug` и `enhancement` должны существовать: их ставят шаблоны;
- `demo-check.yml` работает по расписанию только из ветки по умолчанию.

## В день выпуска пробной версии

`SWITCH_DATE` это дата, раньше которой обычная установка не перейдёт на 3.x. Стоит в `README.md` и `README.zh-CN.md`, а
оттуда попадает в `llms-full.txt` и `demo/public/llms-full.txt`. Одной замены в README мало: без второй команды упадут тесты.

```bash
SWITCH=$(date -v+14d +%F)
perl -pi -e "s/SWITCH_DATE/$SWITCH/g" README.md README.zh-CN.md
npm run docs:llms
git grep -n SWITCH_DATE -- ':!NOTES.md'   # ничего
```

## В день переключения

Команда установки с `@next` стоит в файлах: `README.md`, `README.zh-CN.md`, `MIGRATION.md`, `docs/guide.md`, `llms.txt`,
`examples/script-tag.html`, `demo/src/App.vue` (строка в шапке), `demo/index.html` (текст без JavaScript) и в собранных
`llms-full.txt`, `demo/public/llms*.txt`. Пояснения о пробной версии отмечены в текстах парой `<!-- rc -->` и `<!-- /rc -->`.

Команда убирает пояснения, снимает `@next`, а в адресе jsDelivr ставит `@3`:

```bash
git grep -lE 'vue-drag-resize@next|<!-- rc -->|\^3\.0\.0-rc\.0' -- ':!NOTES.md' | xargs perl -0pi -e '
  s#<!-- rc -->.*?<!-- /rc -->\n\n?##gs;
  s#npm/vue-drag-resize\@next#npm/vue-drag-resize\@3#g;
  s#vue-drag-resize\@next#vue-drag-resize#g;
  s#\^3\.0\.0-rc\.0#^3.0.0#g'
npm run docs:llms
git grep -n '@next' -- ':!NOTES.md'       # ничего
```

Ещё руками: в `CHANGELOG.md` заменить «(not released yet)» на дату; после перевода метки поменять `EXPECTED_LATEST` в
`.github/workflows/release.yml` с `1.5.4` на `3.0.0`.

## Адрес демо

Заглушка `https://bold-friday.github.io/vue-drag-resize/` стоит в `README.md`, `README.zh-CN.md`, `llms.txt`,
`package.json` (`homepage`), `.github/workflows/demo-check.yml`, `docs/outreach/release-note.md` и в собранных
`llms-full.txt`, `demo/public/llms*.txt`. Заменить:

```bash
git grep -l 'https://bold-friday.github.io/vue-drag-resize/' -- ':!NOTES.md' |
  xargs perl -pi -e 's#https://bold-friday\.github\.io/vue-drag-resize/#https://НОВЫЙ-АДРЕС/#g'
npm run docs:llms
```

## Демо

Запуск: `npm run demo:dev`, адрес http://127.0.0.1:5199/. Сборка: `npm run demo:build`, результат в `demo/dist`.
Если сайт живёт в известной папке, её можно задать: `DEMO_BASE=/vue-drag-resize/ npm run demo:build`. По умолчанию пути
относительные и работают из любой папки.

`demo/dist` около 1,4 МБ, из них 1,02 МБ шрифты: Montserrat 745 КБ, IBM Plex Mono 2 × 136 КБ. Код 128 КБ (50 КБ в gzip),
стили 14 КБ (4 КБ в gzip), текст для агентов около 130 КБ не нужен странице и ею не загружается. Шрифты лежат в TTF, как в
исходной папке: сжать их в WOFF2 здесь было нечем.

Один прямоугольник тремя способами: `node demo/check.mjs` открывает готовую сборку в установленном Chrome без окна. Блок с
датой из одного и того же начала приходит в одно и то же место (x +60, y +40, w −40): мышью (за тело блока и за правую
ручку), с клавиатуры (стрелки на блоке и на ручке) и одними нажатиями на кнопки шага. Все 11 проверок проходят.

Не проверено: Safari и Firefox, настоящий телефон, экранный чтец, буфер обмена (кнопки Copy).

## Проверка установкой из архива

Прогон 27.12.2026: Vite 8.4.6 и Nuxt 4.7.1, Vue 3.5.48, TypeScript 6.0.3. В обоих проектах прошли проверка типов, сборка и
страница в Chrome: блок на месте, тащится, в консоли пусто. В Nuxt блок с размерами есть в HTML с сервера, стоит на месте и
при выключенном JavaScript, предупреждений гидратации нет. Контрольный прогон с архивом без стилей в обоих проектах падает,
как и должен. Для Nuxt проверена команда `nuxt generate`; запущенный сервер после `nuxt build` отдельно не проверяли.

Место на диске: проект Vite 81 МБ, проект Nuxt 234 МБ, всего вместе с отдельным кэшем npm 951 МБ. Скрипт всё удалил.

## Найдено при написании документации

- `src/useDragResize.ts`, строка 522. После Escape во время перетаскивания обработчик ждёт следующий `pointerup`, чтобы
  погасить клик. Если браузер вместо него пришлёт `pointercancel` (палец, системный жест), обработчик останется до
  следующего нажатия и погасит чужой клик. Повторено временным тестом в happy-dom (нажатие, сдвиг, Escape,
  `pointercancel`, потом нажатие на постороннюю кнопку: её клик пропадает), в браузере не проверялось. Не исправлено.
- `src/types.ts`, описание `stickSize`: было сказано, что зона нажатия никогда не меньше 24 пикселей. У маленького блока она
  меньше. Описание исправлено, код не менялся.
- Описание блока для чтецов («draggable resizable item») и подписи ручек только на английском, пропа для перевода нет.
  В `docs/accessibility.md` сказано прямо.
- Строки `demo-check.yml` ищут признак в HTML. Он там есть, даже если сломан сам скрипт страницы.

## Версии инструментов

vue 3.5.48, vite 8.4.6 (rolldown 1.6.0), vitest 5.1.2, @vitejs/plugin-vue 6.1.2, vue-tsc 3.4.5, @vue/tsconfig 0.9.1,
@vue/test-utils 2.6.0, happy-dom 21.0.4, rolldown-plugin-dts 0.31.3, publint 0.3.25, @arethetypeswrong/cli 0.18.6,
@playwright/test 1.66.1, **typescript 6.0.3**, Node 24.15.0.

### Что не сработало

- **vue-tsc 3.4.5 и TypeScript 7.1.2.** Падает при запуске:

  ```
  Error [ERR_PACKAGE_PATH_NOT_EXPORTED]: Package subpath './lib/tsc' is not defined by "exports" in .../node_modules/typescript/package.json
      at resolveTscPath (.../node_modules/vue-tsc/index.js:100:43)
  ```

  Взята последняя шестая версия, 6.0.3: с ней работают и проверка типов, и сборка `.d.ts`.
- **Типы из компилятора Vue.** Сгенерированный тип компонента (`DefineComponent` с 19 параметрами) не подходит к Vue
  3.3 и 3.4: `TS2707: Generic type 'DefineComponent' requires between 0 and 13 type arguments`, и компонент молча
  становится `any`. Поэтому тип компонента написан руками (`VueDragResizeComponent` в `src/types.ts`).
- **attw и `style.css`.** Инструмент ругается на любой CSS в `exports` (NoResolution, CJSResolvesToESM). Точка
  `style.css` исключена из проверки флагом `--exclude-entrypoints`. Для TypeScript рядом лежит `style.d.ts`.
- **publint** даёт одну подсказку: указать `engines.node`. По заданию не указываем.

## Нижняя граница Vue

Все тесты прогнаны на Vue 3.4.0 и 3.3.0 (компилятор и среда той же версии), отдельно на исходниках и на собранном
`dist/index.js`: все 237 проходят в каждом из четырёх прогонов (версия среды проверена отдельным тестом), правок кода не понадобилось. Типы проверены на пробном
проекте с этими версиями. В `peerDependencies` записано `^3.3.0`.

## Проверка на старом коде

Тесты `tests/issues.test.ts` запущены на компоненте 2.0.3 (события указателя продублированы событиями мыши): из 75
тестов 65 падают, 10 проходят. Группу «endless loops» пришлось исключить: на старом коде прогон зависает, то есть
круг событий из #153 воспроизводится. Проходят и на старом коде, то есть охраняют поведение, а не ловят старую ошибку:
#179, #60, #88, #35, #190, вложенные блоки, `parentW`/`parentH`, один из двух тестов #2, один из двух тестов #83,
«проп во время жеста».

## Проверено подменой, а не браузером

happy-dom не считает раскладку. В `tests/setup.ts` подменены: `clientWidth`/`clientHeight` родителя,
`offsetWidth`/`offsetHeight` содержимого, `ResizeObserver` (срабатывает по команде теста), `setPointerCapture`
(только запоминает вызов). `getComputedStyle` подменён в тесте на `--vdr-css`.

В настоящем Chrome (10 проверок, `npm run test:browser`, браузеры не скачивались) проверены: перетаскивание без
выделения текста, размер за ручку и зона нажатия, поле ввода, кнопка, ссылка, картинка, клавиатура и объявление, Escape,
родитель с `ResizeObserver`, зоны блока 50×50, размер `auto`, касание (через команды отладки Chrome).

**Не проверено и требует рук:**

- Safari на iPhone и Chrome на Android на настоящем устройстве: прокрутка, долгое нажатие, зона 44 пикселя;
- Safari и Firefox на компьютере: захват указателя, гашение клика после перетаскивания, запрет выделения;
- экранные чтецы (VoiceOver, NVDA). NVDA в режиме чтения может забирать стрелки себе;
- перо;
- страница с настоящей политикой CSP;
- подключение с jsDelivr (файл проверен локально, выполнен как скрипт с глобальным `Vue`).

## Отступления от задания

1. **Проп и последнее отправленное.** Компонент помнит для каждой стороны число, которое последним знает владелец
   (отданное нами или полученное от него), и сравнивает с ним. При 10 → 20 → 10 блок возвращается на 10; при 10,4
   внутри и вернувшихся 10 не дёргается. Отличие от буквы: если само приложение задало 10,4, а потом 10, это
   считается изменением.
2. **`v-model` главнее.** Если привязан и `x`, и `update:x`, а приложение не сохранило новое число, после жеста блок
   вернётся к значению пропа. Так же работает `defineModel()` в самом Vue. Без этого не закрыть #99 и #49.
3. **`touch-action` тела** не ставится ещё в одном случае: `preventActiveBehavior` и блок неактивен. Тащить его нельзя.
4. **Зоны ручек** считаются отдельно по ширине и высоте. На грубом указателе зона растёт наружу: внутрь блока заходит не
   больше 12 пикселей, иначе маленький блок пальцем не сдвинуть.
5. **`style.css`** в `dist` не сжат (3 КБ, читаемый): сборщики сожмут сами.

## Решил сам

- `minw`, `minh`, `maxw`, `maxh` и сетка ограничивают пользователя, но не код. Методы `moveTo` и `resizeTo` ведут
  себя как смена пропов и во время жеста ничего не делают.
- Родитель сжался: блок сдвигается (и уменьшается, если не помещается), вырос обратно: блок возвращается. Без этого
  окно, которое открывается с анимацией от нулевой высоты, сплющивало бы блоки.
- Нажатие на вложенный блок не меняет активность внешнего: оно внутри внешнего.
- `activated` при появлении активного блока оставлен, `deactivated` при появлении неактивного убран.
- Изменение размера начинается с первого движения, порог в 3 пикселя относится к перетаскиванию.
- Каждое нажатие стрелки это законченный жест: `dragstart`, `dragging`, `dragstop`. Escape с клавиатуры шлёт такую же
  тройку, чтобы приложение, которое сохраняет по событиям, узнало о возврате.
- `pointercancel` завершает жест на месте, как прежний `touchcancel`.
- При `w="auto"` стоит `max-content` с пределом в ширину родителя: простое `auto` сжимает блок у правого края.
- При размере `auto` и ручке только по ширине высота остаётся `auto`.
- Подписи ручек («Resize from top left») на английском, пропа для перевода нет. Стоит решить до выпуска.
- `VueDragResize` в `index.global.js` это только компонент: `useDragResize` через `<script>` недоступен.

## Известные ограничения

- Угловая ручка заходит на 12 пикселей внутрь. Если поле ввода стоит вплотную к углу активного блока и выделение текста
  мышью заканчивается на этой зоне, Chrome сбрасывает выделение. Помогает отступ внутри блока.
- В `LICENSE` указан Maurizio Bonani, а не автор из `package.json`. Файл не трогал.

## Размер

| Файл | Обычный | gzip |
|---|---:|---:|
| `dist/index.js` (ES-модуль) | 21,2 КБ | 7,5 КБ |
| `dist/index.cjs` | 17,0 КБ | 6,6 КБ |
| `dist/index.global.js` | 16,8 КБ | 6,6 КБ |
| `dist/style.css` | 3,1 КБ | 1,1 КБ |

Стили уже внутри JavaScript; `style.css` нужен для сервера и строгой CSP.

## Вывод последнего прогона

После этапа документации (27.12.2026): `npm test` 10 файлов, 367 тестов; те же 367 проходят на Vue 3.3.0 (пакет собран
текущей версией, как в задании `oldest-vue` в `ci.yml`); `npm run test:browser` 10 из 10; `node demo/check.mjs` 11 из 11.
Ниже вывод после этапа ядра.

```
### npm run typecheck
> vue-drag-resize@3.0.0-rc.0 typecheck
> vue-tsc --noEmit
exit 0
### npm test
> vue-drag-resize@3.0.0-rc.0 pretest
> npm run build
> vue-drag-resize@3.0.0-rc.0 build
> vite build && vite build --mode global && rolldown -c rolldown.dts.config.ts
vite v8.4.6 building client environment for production...
✓ 8 modules transformed.
dist/style.d.ts   0.01 kB
dist/style.css    3.09 kB │ gzip: 1.10 kB
dist/index.js    21.16 kB │ gzip: 7.57 kB
✓ 8 modules transformed.
dist/style.d.ts   0.01 kB
dist/style.css    3.09 kB │ gzip: 1.10 kB
dist/index.cjs   16.97 kB │ gzip: 6.71 kB
✓ built in 67ms
vite v8.4.6 building client environment for global...
✓ 8 modules transformed.
dist/index.global.js  16.83 kB │ gzip: 6.63 kB
✓ built in 55ms
<DIR>/index.d.ts  chunk │ size: 13.64 kB
<DIR>/index.d.cts  chunk │ size: 13.64 kB
✔ rolldown v1.6.0 Finished in 305.93 ms
> vue-drag-resize@3.0.0-rc.0 test
> vitest run
 RUN  v5.1.2 /private/tmp/claude-501/s/161037168503/scratchpad/repo
 Test Files  8 passed (8)
      Tests  237 passed (237)
   Start at  04:04:01
   Duration  771ms (tests 41%, environment 37%, setup 13%, transform 7%, import 1%, worker 1%)
### npm run lint:pkg
> vue-drag-resize@3.0.0-rc.0 lint:pkg
> publint --strict && attw --pack . --exclude-entrypoints style.css
Running publint v0.3.25 for vue-drag-resize...
Packing files with `npm pack`...
Linting...
Suggestions:
1. The package does not specify the "engines.node" field. Consumers may install it on an unsupported Node.js version. Consider adding the field with your actual minimum supported Node.js version. (This may be a breaking change)
vue-drag-resize v3.0.0-rc.0
Build tools:
- @arethetypeswrong/cli@^0.18.6
- typescript@^6.0.3
- vite@^8.4.6
 No problems found 🌟
┌───────────────────┬───────────────────┬────────────────────────────────┐
│                   │ "vue-drag-resize" │ "vue-drag-resize/package.json" │
├───────────────────┼───────────────────┼────────────────────────────────┤
│ node10            │ 🟢                │ 🟢 (JSON)                      │
├───────────────────┼───────────────────┼────────────────────────────────┤
│ node16 (from CJS) │ 🟢 (CJS)          │ 🟢 (JSON)                      │
├───────────────────┼───────────────────┼────────────────────────────────┤
│ node16 (from ESM) │ 🟢 (ESM)          │ 🟢 (JSON)                      │
├───────────────────┼───────────────────┼────────────────────────────────┤
│ bundler           │ 🟢                │ 🟢 (JSON)                      │
└───────────────────┴───────────────────┴────────────────────────────────┘
exit 0
### npm pack --dry-run
npm notice
npm notice 📦  vue-drag-resize@3.0.0-rc.0
npm notice Tarball Contents
npm notice 1.1kB LICENSE
npm notice 12.7kB README.md
npm notice 17.0kB dist/index.cjs
npm notice 13.6kB dist/index.d.cts
npm notice 13.6kB dist/index.d.ts
npm notice 16.8kB dist/index.global.js
npm notice 21.2kB dist/index.js
npm notice 3.1kB dist/style.css
npm notice 11B dist/style.d.ts
npm notice 2.2kB package.json
npm notice Tarball Details
npm notice name: vue-drag-resize
npm notice version: 3.0.0-rc.0
npm notice filename: vue-drag-resize-3.0.0-rc.0.tgz
npm notice package size: 32.3 kB
npm notice unpacked size: 101.4 kB
npm notice shasum: acb9a404d97b33d3daca51808024d289a179ba42
npm notice integrity: sha512-2DoV+xwKYlzph[...]VHUqoScqlEg5w==
npm notice total files: 10
npm notice
vue-drag-resize-3.0.0-rc.0.tgz
> vue-drag-resize@3.0.0-rc.0 test:browser
> playwright test
Running 10 tests using 1 worker
  ✓   1 tests/browser/playground.spec.ts:24:1 › drags a block by its text, without selecting it (331ms)
  ✓   2 tests/browser/playground.spec.ts:32:1 › resizes by a handle, 10 pixels away from its center (393ms)
  ✓   3 tests/browser/playground.spec.ts:43:1 › a field takes focus and text, and its text can be selected with the mouse (299ms)
  ✓   4 tests/browser/playground.spec.ts:59:1 › a button is clicked without a movement and is not clicked after a drag (313ms)
  ✓   5 tests/browser/playground.spec.ts:70:1 › a block can be dragged by a link and by a picture (389ms)
  ✓   6 tests/browser/playground.spec.ts:81:1 › keyboard: Tab, arrows, resizing on a handle, Escape, announcement (928ms)
  ✓   7 tests/browser/playground.spec.ts:97:1 › Escape in the middle of a drag returns the block (250ms)
  ✓   8 tests/browser/playground.spec.ts:107:1 › the limits follow the size of the parent (367ms)
  ✓   9 tests/browser/playground.spec.ts:116:1 › press areas of a 50 x 50 block do not overlap and leave the middle free; the page keeps its styles (270ms)
  ✓  10 tests/browser/playground.spec.ts:136:3 › touch › a finger drags a block, scrolls the page over the body of a block with dragHandle, and taps a button (1.1s)
  10 passed (6.6s)
```
