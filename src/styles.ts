import css from './style.css?inline';

const done = new WeakSet<Document>();

/**
 * Adds the default styles to the page once. Does nothing if `vue-drag-resize/style.css` is already loaded.
 *
 * The styles go to the start of `<head>`, so any rule of the page with the same specificity wins.
 */
export function ensureStyles(doc: Document) {
  if (done.has(doc)) return;
  done.add(doc);
  try {
    if (doc.querySelector('style[data-vdr]')) return; // added by another copy of the library
    if (doc.defaultView?.getComputedStyle(doc.documentElement).getPropertyValue('--vdr-css').trim()) return;
    const style = doc.createElement('style');
    style.setAttribute('data-vdr', '');
    style.textContent = css;
    doc.head.prepend(style);
  } catch {
    // The page forbids inline styles. The block still works; the page has to load `style.css` itself.
  }
}
