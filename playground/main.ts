import { createApp, type Component } from 'vue';
import App from './App.vue';

/** `?example=crop` opens `examples/crop.vue` alone. Not eager: one of them imports `style.css`. */
const examples = import.meta.glob<Component>('../examples/*.vue', { import: 'default' });
const example = examples[`../examples/${new URLSearchParams(location.search).get('example')}.vue`];

createApp(example ? await example() : App).mount('#app');
