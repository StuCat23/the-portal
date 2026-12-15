/* ==========================================================================
   lib/dom.js: tiny DOM helpers
   --------------------------------------------------------------------------
   el('p', { class: 'note' }, 'Hello ', el('b', {}, 'there'))
     → <p class="note">Hello <b>there</b></p>
   Strings become text nodes, never HTML, so user-entered text is always
   safe to pass in.

   icon('i-wx-sun', 'weather__icon')
     → <svg class="weather__icon" aria-hidden="true"><use href="#i-wx-sun"/></svg>
   It uses the SVG sprite at the top of index.html.

   Reads/writes: nothing.  Depends on: nothing.
   ========================================================================== */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Create an element. attrs: { class, any-attribute }; null/false values are skipped. */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (name === 'class') node.className = value;
    else node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

/** Create a decorative icon from the sprite. */
export function icon(symbolId, className) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#${symbolId}`);
  svg.append(use);
  return svg;
}
