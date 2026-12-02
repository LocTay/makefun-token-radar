import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const appSource = readFileSync(join(repoRoot, 'dashboard', 'app.js'), 'utf8');
const researchSource = readFileSync(join(repoRoot, 'dashboard', 'research.js'), 'utf8');
const auditSource = readFileSync(join(repoRoot, 'dashboard', 'audit.js'), 'utf8');
const simulatorSource = readFileSync(join(repoRoot, 'dashboard', 'simulator.js'), 'utf8');
const html = readFileSync(join(repoRoot, 'dashboard', 'index.html'), 'utf8');

class Element {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase(); this.children = []; this.listeners = {};
    this.style = { setProperty() {} }; this.hidden = false; this.value = '';
    this.className = ''; this._text = ''; this.attributes = {};
    this.checked = false; this.disabled = false; this.isConnected = true;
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
  setAttribute(name, value) { this.attributes[name] = String(value); }
  dispatch(type, extra = {}) { for (const listener of this.listeners[type] ?? []) listener({ target: this, ...extra }); }
  click() { if (!this.disabled) this.dispatch('click'); }
  scrollIntoView() {}
  focus() { if (this.ownerDocument) this.ownerDocument.activeElement = this; }
  remove() { this.isConnected = false; }
  querySelector(tag) {
    for (const child of this.children) {
      if (child.tagName.toLowerCase() === tag.toLowerCase()) return child;
      const nested = child.querySelector(tag);
      if (nested) return nested;
    }
    return null;
  }
}

export function bootResearch() {
  const window = {};
  vm.runInNewContext(researchSource, { window });
  return window.TokenScope;
}

export function bootDashboard(data) {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const elements = Object.fromEntries(ids.map((id) => [id, new Element()]));
  elements.sort.value = 'rank';
  elements.detail.hidden = true;
  elements.comparison.hidden = true;
  const downloads = [];
  const listeners = {};
  const document = {
    getElementById: (id) => elements[id],
    createElement: (tag) => Object.assign(new Element(tag), { ownerDocument: document }),
    createDocumentFragment: () => Object.assign(new Element('#fragment'), { fragment: true }),
    body: new Element('body'),
    addEventListener(type, listener) { (listeners[type] ??= []).push(listener); },
    dispatch(type, event) { for (const listener of listeners[type] ?? []) listener(event); },
  };
  for (const element of Object.values(elements)) element.ownerDocument = document;
  const window = { TOKENSCOPE_DATA: structuredClone(data), setTimeout: (callback) => callback() };
  const context = vm.createContext({ window, document, Blob,
    URL: { createObjectURL(blob) { downloads.push(blob); return 'blob:local-test'; }, revokeObjectURL() {} } });
  vm.runInContext(researchSource, context);
  vm.runInContext(appSource, context);
  vm.runInContext(auditSource, context);
  vm.runInContext(simulatorSource, context);
  elements.$sim = window.FarmSimulator;
  elements.$model = window.TokenScopeModel;
  elements.$document = document;
  elements.$downloads = downloads;
  return elements;
}
