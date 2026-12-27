import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import Headless from '../examples/headless.vue';
import { drag, key } from './helpers';

function mountExample() {
  const wrapper = mount(defineComponent(() => () => h('div', { class: 'parent' }, h(Headless))), { attachTo: document.body });
  const el = wrapper.find<HTMLElement>('.frame').element;
  const picture = el.querySelector<HTMLElement>('.picture')!;
  const box = () => [el.style.left, el.style.top, picture.style.width, picture.style.height];
  return { wrapper, el, box, corner: () => el.querySelector<HTMLElement>('.corner') };
}

describe('useDragResize() with its own markup (examples/headless.vue)', () => {
  it('moves and resizes by pointer', async () => {
    const { el, box, corner, wrapper } = mountExample();
    expect(corner()).toBeNull();
    await drag(el, 30, 40);
    expect(box()).toEqual(['50px', '60px', '160px', '90px']);
    await drag(corner()!, 32, 18);
    expect(box()).toEqual(['50px', '60px', '192px', '108px']);
    expect(wrapper.find('figcaption').text()).toBe('192 × 108');
  });

  it('moves and resizes from the keyboard', async () => {
    const { el, box, corner } = mountExample();
    el.focus();
    await nextTick();
    await key(el, 'ArrowRight');
    expect(box()[0]).toBe('21px');
    await key(corner()!, 'ArrowRight', { shiftKey: true });
    await key(corner()!, 'ArrowRight', { shiftKey: true });
    expect(parseFloat(box()[2]!)).toBeCloseTo(180, 5);
    expect(parseFloat(box()[3]!)).toBeCloseTo(101.25, 5);
  });
});
