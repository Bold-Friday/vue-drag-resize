/** Every file in `examples/` is shown in the documentation, so every one of them must work. */
import { readFileSync } from 'node:fs';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as Vue from 'vue';
import type { Component } from 'vue';
import * as helpers from './helpers';
import { boxOf, key, layout, pointer } from './helpers';

const examples = import.meta.glob<Component>('../examples/*.vue', { import: 'default', eager: true });
const open = (name: string) => mount(examples[`../examples/${name}.vue`]!, { attachTo: document.body });
const blocks = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('.vdr')];
const button = (wrapper: ReturnType<typeof open>, text: string) =>
  wrapper.findAll('button').find((el) => el.text() === text)!;

/** A drag, and then the pause that a person makes: the click right after a drag is swallowed on purpose. */
async function drag(...args: Parameters<typeof helpers.drag>) {
  await helpers.drag(...args);
  await new Promise((resolve) => setTimeout(resolve));
}

beforeEach(() => localStorage.clear());

describe('every example renders without errors and warnings', () => {
  // `tests/setup.ts` turns a Vue warning into an error.
  it.each(Object.keys(examples))('%s', (file) => {
    const problems = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')];
    const wrapper = mount(examples[file]!, { attachTo: document.body });
    const found = wrapper.element.parentElement!.querySelectorAll('[role="group"][aria-roledescription]');
    expect(found.length).toBeGreaterThan(0);
    for (const problem of problems) expect(problem).not.toHaveBeenCalled();
  });
});

describe('the examples do what the text says', () => {
  it('minimal: the block is moved and resized without any data in the page', async () => {
    open('minimal');
    const block = blocks(document)[0]!;
    await drag(block, 10, 20);
    await drag(block.querySelector('.vdr-stick-br')!, 30, 40);
    expect(boxOf(block)).toEqual([10, 20, 190, 120]);
  });

  it('basic: the numbers follow the block', async () => {
    const wrapper = open('basic');
    await drag(blocks(document)[0]!, 10, 20);
    expect(wrapper.text()).toContain('Drag me: 50, 60, 220 × 120');
  });

  it('from-code: the button sets all four values at once', async () => {
    const wrapper = open('from-code');
    const block = blocks(document)[0]!;
    await drag(block, 100, 50);
    expect(boxOf(block)).toEqual([120, 70, 200, 100]);
    await button(wrapper, 'Reset').trigger('click');
    expect(boxOf(block)).toEqual([0, 0, 200, 100]);
  });

  it('field-inside: the field and the text do not drag, the rest does', async () => {
    const wrapper = open('field-inside');
    const block = blocks(document)[0]!;
    await drag(wrapper.find('input').element, 30, 30);
    await drag(wrapper.find('.text').element, 30, 30);
    expect(boxOf(block)).toEqual([20, 20, 260, 120]);
    await drag(block, 30, 30);
    expect(boxOf(block)).toEqual([50, 50, 260, 120]);
  });

  it('list: removing a block leaves the others where they are', async () => {
    const wrapper = open('list');
    await drag(blocks(document)[2]!, 0, 60);
    await wrapper.findAll('button')[0]!.trigger('click');
    expect(blocks(document).map(boxOf)).toEqual([
      [140, 0, 120, 80],
      [280, 60, 120, 80],
    ]);
  });

  it('window: only the title bar drags; the window comes back where it was', async () => {
    const wrapper = open('window');
    await drag(wrapper.find('textarea').element, 30, 30);
    expect(boxOf(blocks(document)[0]!)).toEqual([40, 30, 280, 180]);
    await drag(wrapper.find('.title-bar span').element, 30, 30);
    await wrapper.find('[aria-label="Close"]').trigger('click');
    expect(blocks(document)).toHaveLength(0);
    await button(wrapper, 'Open the note').trigger('click');
    expect(boxOf(blocks(document)[0]!)).toEqual([70, 60, 280, 180]);
  });

  it('dashboard: widgets snap to the grid, can be added and removed', async () => {
    layout.parent = { w: 640, h: 400 };
    const wrapper = open('dashboard');
    await button(wrapper, 'Add a widget').trigger('click');
    expect(blocks(document)).toHaveLength(4);
    await drag(blocks(document)[3]!, 27, 34);
    expect(boxOf(blocks(document)[3]!)).toEqual([20, 40, 200, 120]);
    await button(wrapper, 'Remove').trigger('click');
    expect(boxOf(blocks(document)[0]!)).toEqual([320, 0, 300, 160]);
  });

  it('crop: the box keeps its proportions', async () => {
    open('crop');
    await drag(document.querySelector('.vdr-stick-br')!, 80, 60);
    expect(boxOf(blocks(document)[0]!)).toEqual([60, 40, 320, 240]);
  });

  it('crop: the button is off until the picture is loaded', async () => {
    const wrapper = open('crop');
    expect(button(wrapper, 'Crop').element.disabled).toBe(true);
    await wrapper.find('.stage img').trigger('load');
    expect(button(wrapper, 'Crop').element.disabled).toBe(false);
  });

  it('signature: the result is in PDF points from the bottom left corner', async () => {
    const wrapper = open('signature');
    expect(JSON.parse(wrapper.find('pre').text())).toEqual({ x: 326, y: 91, width: 213, height: 71 });
    // To the bottom edge of the page: 594 - 50 - 480.
    await drag(blocks(document)[0]!, 0, 64);
    expect(JSON.parse(wrapper.find('pre').text())).toEqual({ x: 326, y: 0, width: 213, height: 71 });
  });

  it('zoom: the block follows the pointer at any zoom', async () => {
    const wrapper = open('zoom');
    await wrapper.find('input').setValue('2');
    await drag(blocks(document)[0]!, 40, 20);
    expect(boxOf(blocks(document)[0]!)).toEqual([60, 50, 160, 100]);
  });

  it('controlled: saves, resets, undoes; a cancelled drag leaves no trace', async () => {
    const wrapper = open('controlled');
    const block = blocks(document)[0]!;
    const saved = () => JSON.parse(localStorage.getItem('my-block')!);
    await drag(block, 60, 30);
    expect(saved()).toEqual({ x: 100, y: 70, w: 200, h: 120 });
    await button(wrapper, 'Reset').trigger('click');
    expect(saved()).toEqual({ x: 40, y: 40, w: 200, h: 120 });
    await button(wrapper, 'Undo').trigger('click');
    expect(boxOf(block)).toEqual([100, 70, 200, 120]);
    await button(wrapper, 'Undo').trigger('click');
    expect(boxOf(block)).toEqual([40, 40, 200, 120]);
    expect(button(wrapper, 'Undo').element.disabled).toBe(true);
    pointer(block, 'pointerdown', 0, 0);
    pointer(block, 'pointermove', 50, 50);
    await key(document.body, 'Escape');
    pointer(block, 'pointerup', 50, 50);
    expect(boxOf(block)).toEqual([40, 40, 200, 120]);
    expect(button(wrapper, 'Undo').element.disabled).toBe(true);
    wrapper.unmount();
    localStorage.setItem('my-block', '{"x":5,"y":6,"w":70,"h":80}');
    open('controlled');
    await Vue.nextTick();
    expect(boxOf(blocks(document)[0]!)).toEqual([5, 6, 70, 80]);
  });

  it('buttons: the same change by single presses and by the keyboard', async () => {
    const wrapper = open('buttons');
    const block = blocks(document)[0]!;
    await button(wrapper, 'Right').trigger('click');
    await button(wrapper, 'Wider').trigger('click');
    expect(boxOf(block)).toEqual([60, 40, 220, 120]);
    block.focus();
    await Vue.nextTick();
    await key(block, 'ArrowLeft', { shiftKey: true });
    await key(block, 'ArrowLeft', { shiftKey: true });
    expect(boxOf(block)).toEqual([40, 40, 220, 120]);
  });

  it.each([51, 65, 70])('buttons: from a width of %i the block gets to 50 and not below it', async (width) => {
    const wrapper = open('buttons');
    const block = blocks(document)[0]!;
    const narrower = button(wrapper, 'Narrower');
    block.focus(); // the handles work only in an active block
    await drag(block.querySelector('.vdr-stick-mr')!, width - 200, 0);
    expect(boxOf(block)[2]).toBe(width);
    await narrower.trigger('click');
    expect(boxOf(block)[2]).toBe(50);
    expect(narrower.element.disabled).toBe(true);
  });

  it('buttons: with a step of 1 any number can be reached', async () => {
    const wrapper = open('buttons');
    await button(wrapper, 'Step: 20').trigger('click');
    for (let i = 0; i < 3; i++) await button(wrapper, 'Right').trigger('click');
    expect(boxOf(blocks(document)[0]!)).toEqual([43, 40, 200, 120]);
  });

  it('toolbar: the button outside deletes the selected note, though the press has made it inactive', async () => {
    const wrapper = open('toolbar');
    const remove = wrapper.find('button').element;
    expect(remove.disabled).toBe(true);
    await drag(blocks(document)[1]!, 10, 0);
    expect(boxOf(blocks(document)[1]!)).toEqual([250, 120, 160, 80]);
    pointer(remove, 'pointerdown');
    await Vue.nextTick();
    expect(blocks(document)[1]!.className).toContain('inactive');
    expect(blocks(document)[1]!.classList).toContain('selected');
    expect(remove.disabled).toBe(false);
    pointer(remove, 'pointerup');
    remove.click();
    await Vue.nextTick();
    expect(blocks(document).map((block) => block.textContent!.trim())).toEqual(['First note']);
    expect(remove.disabled).toBe(true);
  });

  it('toolbar: a press on the empty board clears the selection, Tab selects, the Delete key deletes', async () => {
    const wrapper = open('toolbar');
    blocks(document)[0]!.focus();
    await Vue.nextTick();
    expect(wrapper.find('button').element.disabled).toBe(false);
    pointer(wrapper.find('.board').element, 'pointerdown');
    await Vue.nextTick();
    expect(wrapper.find('button').element.disabled).toBe(true);
    blocks(document)[1]!.focus();
    await key(blocks(document)[1]!, 'Delete');
    expect(blocks(document).map((block) => block.textContent!.trim())).toEqual(['First note']);
  });

  it('controlled: Escape after the arrows is one more step for Undo', async () => {
    const wrapper = open('controlled');
    const block = blocks(document)[0]!;
    block.focus();
    await Vue.nextTick();
    for (const name of ['ArrowRight', 'ArrowRight', 'Escape']) await key(block, name);
    expect(boxOf(block)).toEqual([40, 40, 200, 120]);
    await button(wrapper, 'Undo').trigger('click');
    expect(boxOf(block)).toEqual([42, 40, 200, 120]);
  });

  it('script-tag.html: works with the built file and the global Vue', async () => {
    const page = new DOMParser().parseFromString(readFileSync('examples/script-tag.html', 'utf8'), 'text/html');
    document.body.innerHTML = page.querySelector('#app')!.outerHTML;
    const library = readFileSync('dist/index.global.js', 'utf8');
    new Function('Vue', `${library}\n${page.querySelector('body script')!.textContent}`)(Vue);
    await drag(blocks(document)[0]!, 10, 20);
    expect(boxOf(blocks(document)[0]!)).toEqual([50, 60, 200, 100]);
    expect(document.body.textContent).toContain('50, 60');
    document.body.innerHTML = '';
  });
});
