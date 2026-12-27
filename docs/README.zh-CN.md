[English](../README.md) | 简体中文

# vue-drag-resize

在 Vue 3 中拖拽和缩放任意块。支持鼠标、触摸和键盘。

<p><img src="https://raw.githubusercontent.com/Bold-Friday/vue-drag-resize/main/docs/images/demo.gif" width="626" alt="演示录屏：海报上有一张宾客名单卡片。点击 Add one 按钮，名单从 12 人变为 13 人；再按住同一个按钮拖动卡片，仍为 13 人；最后拖动卡片的一角将其放大。"></p>

点击 **Add one**：名单变为 13 人。按住同一个按钮拖动卡片：仍为 13 人。

**[在线演示](https://boldfriday.com/vue-drag-resize/)** · [入门指南](guide.md) · [API](api.md) · [示例](recipes)（英文）

## 安装

```bash
npm i vue-drag-resize@next
```

仍在使用 Vue 2？`npm i vue-drag-resize@vue2` · [所有版本](#版本)

<!-- example: minimal.vue -->
```vue
<script setup>
import VueDragResize from 'vue-drag-resize';
</script>

<template>
  <div style="position: relative;
              height: 180px">
    <VueDragResize isActive :w="160" :h="80">
      Drag me
    </VueDragResize>
  </div>
</template>
```

由独立设计工作室 [Bold Friday](https://boldfriday.com/en/) 开发和维护。我们设计品牌形象，开发网站和 Web 应用。

> 本页为机器翻译，检查日期：2026-12-27。如与英文版不一致，以[英文版](../README.md)为准。

## 版本

| 你的项目 | 版本 | 安装 |
| --- | --- | --- |
| Vue 3.3 及以上，低于 4 | 3.x | `npm i vue-drag-resize@next` |
| Vue 2 | 1.5.5（不再更新） | `npm i vue-drag-resize@vue2` |
| 已在使用 2.x | 3.x，属性名和事件名不变 | 先将 Vue 升级到 3.3 或以上，再运行 `npm i vue-drag-resize@next`，然后阅读 [MIGRATION.md](../MIGRATION.md) |

<!-- rc -->
3.0 目前是候选版本（release candidate）。不带标签的 `npm i vue-drag-resize` 仍然安装用于 Vue 2 的 1.5.5。

> **注意：** 不带标签的安装命令最早将于 2027-01-11 改为安装 3.x。Vue 2 项目请写明 `vue-drag-resize@vue2` 或 `^1.5.4`。
<!-- /rc -->

## 使用 `v-model`

位置和尺寸会同步到你自己的数据中。父元素必须有自己的尺寸，并设置 `position: relative`。类型已包含在包中，样式会自动加入页面，除 Vue 外无依赖。

<!-- example: basic.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const x = ref(40);
const y = ref(40);
const w = ref(220);
const h = ref(120);
</script>

<template>
  <!-- The parent needs a size of its own and `position: relative`. -->
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize v-model:x="x" v-model:y="y" v-model:w="w" v-model:h="h" :isActive="true" :parentLimitation="true">
      Drag me: {{ x }}, {{ y }}, {{ w }} × {{ h }}
    </VueDragResize>
  </div>
</template>
```

## 常见问题

### 如何用代码修改 `x`、`y`、`w`、`h`？

直接修改你自己的数据，四个值可以同时修改。不需要更换 `key`，也不需要 `setTimeout` 或 `nextTick`。

<!-- example: from-code.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const box = ref({ x: 20, y: 20, w: 200, h: 100 });

function reset() {
  box.value = { x: 0, y: 0, w: 200, h: 100 };
}
</script>

<template>
  <button type="button" @click="reset">Reset</button>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize v-model:x="box.x" v-model:y="box.y" v-model:w="box.w" v-model:h="box.h">
      {{ box }}
    </VueDragResize>
  </div>
</template>
```

### 如何在块中放置输入框？

直接放进去即可。在 `input`、`textarea`、`select` 和 `contenteditable` 上按下不会开始拖拽。需要选中的文字请用 `dragCancel`。

<!-- example: field-inside.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const name = ref('');
</script>

<template>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize :x="20" :y="20" :w="260" :h="120" dragCancel=".text">
      <div style="padding: 16px">
        <input v-model="name" aria-label="Name" placeholder="Click and type" />
        <button type="button" @click="name = ''">Clear</button>
        <p class="text">This text can be selected. Drag the block by its empty part.</p>
      </div>
    </VueDragResize>
  </div>
</template>
```

### 从 `v-for` 中删除一个块后，其他块的位置变了

`key` 用了数组下标。请使用唯一的 id：

<!-- example: list.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const blocks = ref([
  { id: 1, x: 0, y: 0 },
  { id: 2, x: 140, y: 0 },
  { id: 3, x: 280, y: 0 },
]);

function remove(id: number) {
  blocks.value = blocks.value.filter((block) => block.id !== id);
}
</script>

<template>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <!-- The key is the id of the block, not its index in the list. -->
    <VueDragResize v-for="block in blocks" :key="block.id" v-model:x="block.x" v-model:y="block.y" :w="120" :h="80">
      Block {{ block.id }} <button type="button" @click="remove(block.id)">Remove</button>
    </VueDragResize>
  </div>
</template>
```

### 如何在 Vue 3 + TypeScript 项目中使用？

安装 `vue-drag-resize@next`，像上面的示例那样从 `vue-drag-resize` 导入。类型已包含在包中。

如果以前从 `vue-drag-resize/src/...` 导入，或者写过自己的 `declare module 'vue-drag-resize'`，请改为上面的导入方式，并删除自己的声明。全局注册：`app.component('VueDragResize', VueDragResize)`。

## 更多（英文）

- [入门指南](guide.md)
- [全部属性、事件和方法](api.md)
- [示例：窗口、仪表盘、裁剪图片、签名、缩放画布、Nuxt](recipes)
- [从 1.x 和 2.x 迁移](../MIGRATION.md)
