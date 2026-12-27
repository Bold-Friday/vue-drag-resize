# Заметки к версии 3.0 (для команды, в пакет не входят)

Дата: 27.12.2026. Ветка `v3` от `origin/vue3`. Ничего не опубликовано и не отправлено.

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
`dist/index.js` (на коммите `b3ffaed`, после упрощения синхронизации не повторялось): все 266 проходят в каждом из четырёх прогонов (версия среды проверена отдельным тестом), правок кода не понадобилось. Типы проверены на пробном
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
родитель с `ResizeObserver`, высота `auto` в низком родителе, зоны блока 50×50 и ручки по 32 пикселя на нём, размер `auto`,
касание: блок, прокрутка, кнопка, ссылка, флажок (через команды отладки Chrome).

**Не проверено и требует рук:**

- Safari на iPhone и Chrome на Android на настоящем устройстве: прокрутка, долгое нажатие, зона 44 пикселя, нажатие пальцем
  на флажок и ссылку (#67, #73: в Chrome проверено касанием через команды отладки, на телефоне нет);
- Safari и Firefox на компьютере: захват указателя, гашение клика после перетаскивания, запрет выделения;
- экранные чтецы (VoiceOver, NVDA). NVDA в режиме чтения может забирать стрелки себе;
- перо;
- страница с настоящей политикой CSP и настоящий проект на Nuxt (проверены только `renderToString` и гидратация);
- подключение с jsDelivr (файл проверен локально, выполнен как скрипт с глобальным `Vue`).

## Отступления от задания

1. **Проп и последнее отправленное.** Компонент помнит для каждой стороны число, которое последним знает владелец
   (отданное нами или полученное от него), и сравнивает с ним. При 10 → 20 → 10 блок возвращается на 10; при 10,4
   внутри и вернувшихся 10 не дёргается. Отличие от буквы: если само приложение задало 10,4, а потом 10, это
   считается изменением.
   Проверка Астры предлагала и здесь сохранять 10,4 (R08); решено оставить: явная команда приложения главнее.
2. **`v-model` главнее.** Если привязан и `x`, и `update:x`, а приложение не сохранило новое число, на следующем такте
   Vue блок берёт значение пропа, и во время жеста тоже. Так же работает `defineModel()` в самом Vue. Без этого не закрыть #99 и #49.
3. **`touch-action` тела** не ставится ещё в одном случае: `preventActiveBehavior` и блок неактивен. Тащить его нельзя.
4. **Зоны ручек** считаются отдельно по ширине и высоте. На грубом указателе зона растёт наружу: внутрь блока заходит не
   больше 12 пикселей, иначе маленький блок пальцем не сдвинуть.
5. **`style.css`** в `dist` не сжат (3 КБ, читаемый): сборщики сожмут сами.

## Решил сам

- `minw`, `minh`, `maxw`, `maxh` и сетка ограничивают пользователя, но не код. Методы `moveTo` и `resizeTo` ведут
  себя как смена пропов и во время жеста ничего не делают.
- Родитель сжался: блок сдвигается (и уменьшается, если не помещается), вырос обратно: блок возвращается. Без этого
  окно, которое открывается с анимацией от нулевой высоты, сплющивало бы блоки.
- Кто написал последним, тот и прав: проп применяется сразу и во время жеста, ничего не откладывается. Жест владеет только
  сторонами, которые меняет (движение: `x`, `y` с учётом `axis`; размер: все четыре), и отмена возвращает только их. Escape
  после движения стрелками тоже не трогает ширину, которую тем временем задало приложение.
- Пока палец или кнопка отменённого жеста не отпущены, второе нажатие на этом блоке не принимается.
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

- С `v-model`, который сохраняет число с задержкой (debounce), блок во время жеста отскакивает к старому значению после
  каждого шага: на следующем такте Vue главнее проп. Описано в `MIGRATION.md`.
- Если приложение привязало `update:x`, но никогда не сохраняет число, а его `x` за границей родителя, исправленное число
  отправляется ещё раз при следующей правке или жесте. Круга событий нет, есть тест.
- На блоке меньше 16 пикселей (в координатах родителя) ручки всё равно перекрываются: предел в 8 пикселей нужен, чтобы
  у блока без размера ручки не исчезли.
- Клик после перетаскивания узнаём по `detail` больше нуля и по `pointerId`, если он есть. В Chrome так и приходит
  (`detail` 1, тот же номер); Safari и Firefox не проверены.
- Угловая ручка заходит на 12 пикселей внутрь. Если поле ввода стоит вплотную к углу активного блока и выделение текста
  мышью заканчивается на этой зоне, Chrome сбрасывает выделение. Помогает отступ внутри блока.
- В `LICENSE` указан Maurizio Bonani, а не автор из `package.json`. Файл не трогал.

## Размер

| Файл | Обычный | gzip |
|---|---:|---:|
| `dist/index.js` (ES-модуль) | 21,7 КБ | 7,8 КБ |
| `dist/index.cjs` | 17,2 КБ | 6,8 КБ |
| `dist/index.global.js` | 17,1 КБ | 6,7 КБ |
| `dist/style.css` | 3,3 КБ | 1,2 КБ |

Стили уже внутри JavaScript; `style.css` нужен для сервера и строгой CSP.

## Вывод последнего прогона

После двух проверок Астры (её сценарии лежат в `tests/review.test.ts` и `tests/review2.test.ts`).

```
### npm test
> vue-drag-resize@3.0.0-rc.0 pretest
> npm run build
> vue-drag-resize@3.0.0-rc.0 build
> vite build && vite build --mode global && rolldown -c rolldown.dts.config.ts
vite v8.4.6 building client environment for production...
✓ 8 modules transformed.
dist/style.d.ts   0.01 kB
dist/style.css    3.29 kB │ gzip: 1.17 kB
dist/index.js    21.67 kB │ gzip: 7.75 kB
✓ 8 modules transformed.
dist/style.d.ts   0.01 kB
dist/style.css    3.29 kB │ gzip: 1.17 kB
dist/index.cjs   17.24 kB │ gzip: 6.83 kB
✓ built in 138ms
vite v8.4.6 building client environment for global...
✓ 8 modules transformed.
dist/index.global.js  17.10 kB │ gzip: 6.74 kB
✓ built in 88ms
<DIR>/index.d.ts  chunk │ size: 13.75 kB
<DIR>/index.d.cts  chunk │ size: 13.75 kB
✔ rolldown v1.6.0 Finished in 339.72 ms
> vue-drag-resize@3.0.0-rc.0 test
> vitest run
 Test Files  10 passed (10)
      Tests  286 passed (286)
   Start at  04:38:10
   Duration  905ms (environment 38%, tests 35%, setup 14%, transform 11%, import 2%, worker 1%)
exit 0
### npm run typecheck
> vue-drag-resize@3.0.0-rc.0 typecheck
> vue-tsc --noEmit
exit 0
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
### npm run test:browser
> vue-drag-resize@3.0.0-rc.0 test:browser
> playwright test
Running 10 tests using 1 worker
  ✓   1 tests/browser/playground.spec.ts:24:1 › drags a block by its text, without selecting it (534ms)
  ✓   2 tests/browser/playground.spec.ts:32:1 › resizes by a handle, 10 pixels away from its center (436ms)
  ✓   3 tests/browser/playground.spec.ts:43:1 › a field takes focus and text, and its text can be selected with the mouse (474ms)
  ✓   4 tests/browser/playground.spec.ts:59:1 › a button is clicked without a movement and is not clicked after a drag (564ms)
  ✓   5 tests/browser/playground.spec.ts:70:1 › a block can be dragged by a link and by a picture (546ms)
  ✓   6 tests/browser/playground.spec.ts:81:1 › keyboard: Tab, arrows, resizing on a handle, Escape, announcement (636ms)
  ✓   7 tests/browser/playground.spec.ts:97:1 › Escape in the middle of a drag returns the block (415ms)
  ✓   8 tests/browser/playground.spec.ts:107:1 › the limits follow the size of the parent (529ms)
  ✓   9 tests/browser/playground.spec.ts:126:1 › press areas of a 50 x 50 block do not overlap and leave the middle free; the page keeps its styles (578ms)
  ✓  10 tests/browser/playground.spec.ts:163:3 › touch › a finger drags a block, scrolls the page over the body of a block with dragHandle, and taps a button (1.3s)
  10 passed (8.6s)
exit 0
```
