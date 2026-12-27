import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, reactive, type VNodeChild } from 'vue';
import { VueDragResize } from '../src';

export const layout = { parent: { w: 500, h: 400 }, content: { w: 120, h: 40 } };
export const observers = new Set<{ targets: Set<Element>; callback: () => void }>();
export const capture: { el: Element; id: number }[] = [];

async function resized(selector: string) {
  for (const observer of [...observers]) {
    if ([...observer.targets].some((el) => el.matches(selector))) observer.callback();
  }
  await nextTick();
}

export async function resizeParent(w: number, h: number) {
  layout.parent = { w, h };
  await resized('.parent');
}

export async function resizeContent(w: number, h: number) {
  layout.content = { w, h };
  await resized('.vdr-content');
}

type Init = PointerEventInit;

export function pointer(target: EventTarget, type: string, x = 0, y = 0, init: Init = {}): PointerEvent {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: 1,
    isPrimary: true,
    pointerType: 'mouse',
    button: 0,
    buttons: type === 'pointerup' ? 0 : 1,
    clientX: x,
    clientY: y,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

/** Press, one move, release. Returns after Vue has updated the page. */
export async function drag(target: EventTarget, dx: number, dy: number, init: Init = {}) {
  pointer(target, 'pointerdown', 1000, 1000, init);
  pointer(target, 'pointermove', 1000 + dx, 1000 + dy, init);
  pointer(target, 'pointerup', 1000 + dx, 1000 + dy, init);
  await nextTick();
  await nextTick();
}

/** What a browser does for a click without a movement. Returns true if the click was not prevented. */
export function click(target: Element, init: Init = {}): boolean {
  pointer(target, 'pointerdown', 5, 5, init);
  pointer(target, 'pointerup', 5, 5, init);
  return target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}

/** The click that a browser sends after a release. Unlike `element.click()`, it has `detail` and the number of the pointer. */
export function pointerClick(target: Element, init: Init = {}): boolean {
  return !pointer(target, 'click', 0, 0, { buttons: 0, detail: 1, ...init }).defaultPrevented;
}

export async function key(target: Element, name: string, init: KeyboardEventInit = {}): Promise<KeyboardEvent> {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  await nextTick();
  await nextTick();
  return event;
}

export function boxOf(el: HTMLElement) {
  const content = el.querySelector<HTMLElement>(':scope > .content-container')!;
  return [el.style.left, el.style.top, content.style.width, content.style.height].map((v) => parseFloat(v));
}

/** Mounts one block inside `<div class="parent">`. Changing `props` works like changing the parent's data. */
export function mountBlock(initial: Record<string, unknown> = {}, slot: () => VNodeChild = () => []) {
  const props = reactive<Record<string, unknown>>({ ...initial });
  const wrapper = mount(
    defineComponent(() => () => h('div', { class: 'parent' }, [h(VueDragResize, { ...props }, { default: slot })])),
    { attachTo: document.body },
  );
  const block = wrapper.getComponent(VueDragResize);
  const el = block.element as HTMLElement;
  return {
    wrapper,
    block,
    el,
    props,
    vm: block.vm as unknown as InstanceType<typeof VueDragResize>,
    handle: (name: string) => el.querySelector<HTMLElement>(`:scope > .vdr-stick-${name}`)!,
    /** Arguments of every call of an event. */
    sent: (name: string): unknown[][] => block.emitted(name) ?? [],
    box: () => boxOf(el),
    isActive: () => el.classList.contains('active'),
  };
}

/** Props for `v-model:x`, `v-model:y`, `v-model:w`, `v-model:h` on the given reactive object. */
export function models(props: Record<string, unknown>, ...names: string[]) {
  for (const name of names) props[`onUpdate:${name}`] = (value: unknown) => (props[name] = value);
}

export const rectOf = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });

export const GESTURE_EVENTS = ['clicked', 'dragstart', 'dragging', 'dragstop', 'resizestart', 'resizing', 'resizestop'];
