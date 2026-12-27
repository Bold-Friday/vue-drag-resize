/**
 * The first example of the README of 1.x and 2.x (`git show master:README.md`, "Install and basic usage"). People and
 * language models still write this code from memory, so the template and the handler must work in 3.x without a change.
 *
 * Only the registration for the whole app is different in Vue 3 (MIGRATION.md). The template is a string here, copied as it
 * was, so that nothing in it is corrected on the way.
 */
import { mount } from '@vue/test-utils';
import { defineComponent } from 'vue';
import { expect, it } from 'vitest';
import VueDragResize from '../src';
import { boxOf, drag } from './helpers';

const App = defineComponent({
  name: 'app',

  components: {
    VueDragResize,
  },

  template: `
    <div id="app">
        <VueDragResize :isActive="true" :w="200" :h="200" v-on:resizing="resize" v-on:dragging="resize">
            <h3>Hello World!</h3>
            <p>{{ top }} х {{ left }} </p>
            <p>{{ width }} х {{ height }}</p>
        </VueDragResize>
    </div>
  `,

  data() {
    return {
      width: 0,
      height: 0,
      top: 0,
      left: 0,
    };
  },

  methods: {
    resize(newRect: { width: number; height: number; top: number; left: number }) {
      this.width = newRect.width;
      this.height = newRect.height;
      this.top = newRect.top;
      this.left = newRect.left;
    },
  },
});

it('the first example of the old README works without changes in the template and the handler', async () => {
  const wrapper = mount(App, { attachTo: document.body });
  const block = wrapper.find<HTMLElement>('.vdr').element;
  expect(boxOf(block)).toEqual([0, 0, 200, 200]);
  expect(block.classList.contains('active')).toBe(true);
  expect(wrapper.text()).toContain('Hello World!');

  await drag(wrapper.find('h3').element, 30, 40);
  expect(boxOf(block)).toEqual([30, 40, 200, 200]);
  expect(wrapper.vm.$data).toEqual({ left: 30, top: 40, width: 200, height: 200 });

  await drag(wrapper.find('.vdr-stick-br').element, 50, 20);
  expect(boxOf(block)).toEqual([30, 40, 250, 220]);
  expect(wrapper.vm.$data).toEqual({ left: 30, top: 40, width: 250, height: 220 });
  expect(wrapper.text()).toContain('250 х 220');
});
