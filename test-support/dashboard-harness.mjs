import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const appSource = readFileSync(join(repoRoot, 'dashboard', 'app.js'), 'utf8');

class Element {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase(); this.children = []; this.listeners = {};
    this.style = { setProperty() {} }; this.hidden = false; this.value = '';
    this.className = ''; this._text = '';
  }
  get textContent() { return this._text + this.children.map((child) => child.textContent).join(''); }
  set textContent(value) { this._text = String(value); this.children = []; }
  append(...items) {
    for (const item of items) {
      if (item.fragment) this.children.push(...item.children);
      else this.children.push(item);
    }
  }
  replaceChildren(...items) { this.children = []; this._text = ''; this.append(...items); }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  dispatch(type) { for (const listener of this.listeners[type] ?? []) listener({ target: this }); }
  click() { this.dispatch('click'); }
  scrollIntoView() {}
}

export function bootDashboard(data) {
  const ids = ['search', 'category', 'chain', 'watch', 'sort', 'total', 'top-value', 'top-name', 'shown', 'empty', 'rows', 'detail', 'top-chart', 'reset'];
  const elements = Object.fromEntries(ids.map((id) => [id, new Element()]));
  elements.sort.value = 'rank';
  const document = {
    getElementById: (id) => elements[id],
    createElement: (tag) => new Element(tag),
    createDocumentFragment: () => Object.assign(new Element('#fragment'), { fragment: true }),
  };
  vm.runInNewContext(appSource, { window: { TOKENSCOPE_DATA: structuredClone(data) }, document });
  return elements;
}
