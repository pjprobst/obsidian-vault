/*! Typst Live. SPDX-License-Identifier: MIT.
MIT License

Copyright (c) 2026 Qiulin Fan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => TinymistPlugin
});
module.exports = __toCommonJS(main_exports);
var import_child_process2 = require("child_process");
var import_fs3 = require("fs");
var import_os = require("os");
var import_path7 = require("path");
var import_autocomplete6 = require("@codemirror/autocomplete");
var import_obsidian5 = require("obsidian");

// src/editor/shared/editorKit.ts
var import_commands = require("@codemirror/commands");
var import_language = require("@codemirror/language");
var import_lint = require("@codemirror/lint");
var import_search = require("@codemirror/search");
var import_state = require("@codemirror/state");
var import_view = require("@codemirror/view");
function minimalChange(cur, next) {
  if (cur === next) return null;
  const max = Math.min(cur.length, next.length);
  let start = 0;
  while (start < max && cur.charCodeAt(start) === next.charCodeAt(start)) start++;
  let end = 0;
  const same = (i) => cur.charCodeAt(cur.length - 1 - i) === next.charCodeAt(next.length - 1 - i);
  while (end < max - start && same(end)) end++;
  if (start > 0 && isHigh(cur.charCodeAt(start - 1))) start--;
  if (end > 0 && isLow(cur.charCodeAt(cur.length - end))) end--;
  return { from: start, to: cur.length - end, insert: next.slice(start, next.length - end) };
}
var isHigh = (c) => c >= 55296 && c <= 56319;
var isLow = (c) => c >= 56320 && c <= 57343;
var deferredText = /* @__PURE__ */ new WeakMap();
function setDocText(view, text) {
  if (view.compositionStarted) {
    if (!deferredText.has(view)) {
      view.contentDOM.addEventListener(
        "compositionend",
        () => setTimeout(() => {
          const pending = deferredText.get(view);
          deferredText.delete(view);
          if (pending !== void 0) setDocText(view, pending);
        }, 0),
        { once: true }
      );
    }
    deferredText.set(view, text);
    return "deferred";
  }
  deferredText.delete(view);
  const change = minimalChange(view.state.doc.toString(), view.state.toText(text).toString());
  if (!change) return "unchanged";
  view.dispatch({ changes: change, userEvent: "set", annotations: import_commands.isolateHistory.of("full") });
  return "applied";
}
var HistoryCache = class {
  constructor(max = 20) {
    this.max = max;
  }
  entries = /* @__PURE__ */ new Map();
  save(key, state) {
    this.entries.delete(key);
    this.entries.set(key, state.toJSON({ history: import_commands.historyField }));
    for (const old of this.entries.keys()) {
      if (this.entries.size <= this.max) break;
      this.entries.delete(old);
    }
  }
  /** A state for `text` with the cached history, or null (no entry or text changed). */
  restore(key, text, config) {
    const json = this.entries.get(key);
    if (!json || json.doc !== text.replace(/\r\n?/g, "\n")) return null;
    try {
      return import_state.EditorState.fromJSON(json, config, { history: import_commands.historyField });
    } catch {
      return null;
    }
  }
  rename(from, to) {
    const json = this.entries.get(from);
    this.entries.delete(from);
    if (json) this.entries.set(to, json);
  }
  delete(key) {
    this.entries.delete(key);
  }
};
function getEphemeralState(view) {
  const { doc, selection } = view.state;
  const at = (pos) => {
    const line = doc.lineAt(pos);
    return { line: line.number - 1, ch: pos - line.from };
  };
  const top = view.lineBlockAtHeight(Math.max(0, view.scrollDOM.scrollTop - view.documentPadding.top));
  return {
    cursor: { from: at(selection.main.anchor), to: at(selection.main.head) },
    scroll: doc.lineAt(top.from).number - 1
  };
}
function applyEphemeralState(view, st) {
  if (!st) return;
  const doc = view.state.doc;
  const lineAt = (n) => doc.line(Math.min(Math.max(Math.floor(n) + 1, 1), doc.lines));
  const offset = (p) => {
    const line = lineAt(p.line);
    return Math.min(line.from + Math.max(0, p.ch), line.to);
  };
  let selection;
  if (st.cursor) {
    selection = { anchor: offset(st.cursor.from), head: offset(st.cursor.to) };
  } else if (typeof st.line === "number") {
    const from = lineAt(st.line).from;
    selection = { anchor: from, head: from };
  }
  const effects = [];
  if (typeof st.scroll === "number") {
    effects.push(import_view.EditorView.scrollIntoView(lineAt(st.scroll).from, { y: "start" }));
  } else if (selection) {
    effects.push(import_view.EditorView.scrollIntoView(selection.head, { y: "center" }));
  }
  if (selection || effects.length) view.dispatch({ selection, effects });
  if (st.focus) view.focus();
}
var darkMode = new import_state.Compartment();
var isDarkUi = () => document.body.classList.contains("theme-dark");
function darkThemeExtension(dark = isDarkUi()) {
  return darkMode.of(import_view.EditorView.darkTheme.of(dark));
}
function syncDarkTheme(view, dark = isDarkUi()) {
  if (darkMode.get(view.state) === void 0 || view.state.facet(import_view.EditorView.darkTheme) === dark) return;
  view.dispatch({ effects: darkMode.reconfigure(import_view.EditorView.darkTheme.of(dark)) });
}
function editNotifier(onEdit) {
  const pending = /* @__PURE__ */ new WeakMap();
  const flush = (view) => {
    const p = pending.get(view);
    if (!p) return;
    pending.delete(view);
    onEdit(view, p.changes, p.startDoc);
  };
  return [
    import_view.EditorView.updateListener.of((u) => {
      if (!u.docChanged) return;
      const p = pending.get(u.view);
      pending.set(u.view, {
        changes: p ? p.changes.compose(u.changes) : u.changes,
        startDoc: p ? p.startDoc : u.startState.doc
      });
      if (!u.view.compositionStarted) flush(u.view);
    }),
    import_view.EditorView.domEventHandlers({
      compositionend: (_e, view) => {
        setTimeout(() => {
          if (!view.compositionStarted) flush(view);
        }, 0);
        return false;
      }
    })
  ];
}
var typingDelay = import_state.Facet.define({ combine: (values) => values[0] ?? 1500 });
var onLine = (e, line) => !!line && e.from <= line.to && e.to >= line.from;
var sameProblem = (a, b) => a.diagnostic.severity === b.diagnostic.severity && a.diagnostic.message === b.diagnostic.message && a.from <= b.to && b.from <= a.to;
var TypingDiagnostics = class {
  constructor(view) {
    this.view = view;
  }
  entries = [];
  /** The line typed on last (its start, mapped) and when; null once the cursor left it. */
  typing = null;
  timer = null;
  destroyed = false;
  get delay() {
    return this.view.state.facet(typingDelay);
  }
  /** The line the user is typing on: edited less than `delay` ago, the cursor still on it. */
  typingLine() {
    if (!this.typing) return null;
    if (Date.now() - this.typing.at >= this.delay) {
      this.typing = null;
      return null;
    }
    return this.view.state.doc.lineAt(this.typing.line);
  }
  set(diagnostics) {
    const line = this.typingLine();
    const shown2 = this.entries.filter((e) => e.shown);
    const len = this.view.state.doc.length;
    this.entries = diagnostics.map((diagnostic) => {
      const from = Math.min(Math.max(0, diagnostic.from), len);
      const e = { diagnostic, from, to: Math.min(Math.max(from, diagnostic.to), len), shown: true };
      e.shown = !onLine(e, line) || shown2.some((s) => sameProblem(s, e));
      return e;
    });
    this.dispatch();
    if (this.typing && this.entries.some((e) => !e.shown)) this.schedule(this.typing.at + this.delay - Date.now());
    else this.clearTimer();
  }
  update(u) {
    if (u.docChanged) {
      for (const e of this.entries) {
        e.from = u.changes.mapPos(e.from, 1);
        e.to = Math.max(e.from, u.changes.mapPos(e.to, -1));
      }
      if (this.typing) this.typing.line = u.changes.mapPos(this.typing.line, -1);
    }
    const line = u.state.doc.lineAt(u.state.selection.main.head);
    let typed = false;
    if (u.docChanged && u.transactions.some((tr) => tr.docChanged && !tr.isUserEvent("set"))) {
      u.changes.iterChangedRanges((_fA, _tA, from, to) => {
        if (from <= line.to && to >= line.from) typed = true;
      });
    }
    if (typed) this.typing = { line: line.from, at: Date.now() };
    else if (this.typing && u.state.doc.lineAt(this.typing.line).number !== line.number) this.typing = null;
    if (!this.entries.some((e) => !e.shown)) return;
    if (typed) this.schedule(this.delay);
    const current = this.typing ? u.state.doc.lineAt(this.typing.line) : null;
    if (this.entries.some((e) => !e.shown && !onLine(e, current))) queueMicrotask(() => this.reveal());
  }
  reveal() {
    if (this.destroyed) return;
    const line = this.typingLine();
    let changed = false;
    for (const e of this.entries) {
      if (e.shown || onLine(e, line)) continue;
      e.shown = changed = true;
    }
    if (!this.entries.some((e) => !e.shown)) this.clearTimer();
    if (changed) this.dispatch();
  }
  dispatch() {
    const visible = this.entries.filter((e) => e.shown).map(({ diagnostic: d, from, to }) => d.from === from && d.to === to ? d : { ...d, from, to });
    this.view.dispatch((0, import_lint.setDiagnostics)(this.view.state, visible));
  }
  schedule(ms) {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.typing = null;
      this.reveal();
    }, Math.max(0, ms));
  }
  clearTimer() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
  destroy() {
    this.destroyed = true;
    this.clearTimer();
  }
};
var typingDiagnosticsPlugin = import_view.ViewPlugin.fromClass(TypingDiagnostics);
function typingDiagnostics(opts = {}) {
  return [typingDelay.of(opts.delay ?? 1500), typingDiagnosticsPlugin];
}
function setTypingDiagnostics(view, diagnostics) {
  const plugin = view.plugin(typingDiagnosticsPlugin);
  if (plugin) plugin.set(diagnostics);
  else view.dispatch((0, import_lint.setDiagnostics)(view.state, diagnostics));
}
function languageData(spec) {
  const data = {};
  if (spec.brackets) data.closeBrackets = { brackets: spec.brackets, before: spec.before };
  if (spec.lineComment || spec.blockComment) {
    data.commentTokens = { line: spec.lineComment, block: spec.blockComment };
  }
  return import_state.Prec.high(import_state.EditorState.languageData.of(() => [data]));
}
function detectIndentUnit(text, fallback = "  ") {
  let tabs = 0;
  let spaced = 0;
  let prev = 0;
  const steps = /* @__PURE__ */ new Map();
  const lines = text.split("\n", 1e4);
  for (const line of lines) {
    if (!line.trim()) continue;
    const ws = /^[ \t]*/.exec(line)[0];
    if (ws.startsWith("	")) {
      tabs++;
      continue;
    }
    if (ws.length) spaced++;
    const d = Math.abs(ws.length - prev);
    if (d) steps.set(d, (steps.get(d) ?? 0) + 1);
    prev = ws.length;
  }
  if (tabs > spaced) return "	";
  const count = (d) => steps.get(d) ?? 0;
  const candidates = [[4, count(4) + count(8)], [2, count(2) + count(6)], [3, count(3)]];
  const [unit, n] = candidates.reduce((a, b) => b[1] > a[1] ? b : a);
  return n >= 2 ? " ".repeat(unit) : fallback;
}
function indentUnitFor(text, fallback = "  ") {
  return import_language.indentUnit.of(detectIndentUnit(text, fallback));
}
var CLOSE_BEFORE = ")]}:;>\uFF0C\u3002\uFF1A\uFF1B\uFF09\u3001\uFF01\uFF1F\u300D\u300F";
var unescapedBackslashBefore = (state, pos) => {
  let n = 0;
  while (pos - n - 1 >= 0 && state.sliceDoc(pos - n - 1, pos - n) === "\\") n++;
  return n % 2 === 1;
};
var ESCAPABLE = '$(){}[]"';
var CJK_END = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]$/u;
var mathOpen = (text) => (text.match(/\\[\s\S]|\$\$?/g) ?? []).filter((m) => m[0] === "$").length % 2 === 1;
function mathInput(opts = {}) {
  const display = opts.display === void 0 ? ["$$", "$$"] : opts.display;
  const closeBefore = opts.closeBefore ?? CLOSE_BEFORE;
  const opensBefore = (next) => next === "" || /\s/.test(next) || closeBefore.includes(next);
  return import_state.Prec.high(
    import_view.EditorView.inputHandler.of((view, from, to, text) => {
      const { state } = view;
      if (view.compositionStarted || from !== to || text.length !== 1 || state.readOnly) return false;
      const sel = state.selection;
      if (sel.ranges.length > 1 || !sel.main.empty || sel.main.head !== from) return false;
      const before = state.sliceDoc(from - 1, from);
      const after = state.sliceDoc(from, from + 2);
      const beforePair = state.sliceDoc(from - 2, from - 1);
      const emptyPair = before === "$" && after[0] === "$" && beforePair !== "$" && beforePair !== "\\";
      if (text === "$" && display && emptyPair) {
        view.dispatch({
          changes: { from: from - 1, to: from + 1, insert: display[0] + display[1] },
          selection: { anchor: from - 1 + display[0].length },
          userEvent: "input.type",
          scrollIntoView: true
        });
        return true;
      }
      const escaped = unescapedBackslashBefore(state, from);
      if (text === "$" && !escaped) {
        const line = state.doc.lineAt(from);
        const lineBefore = line.text.slice(0, from - line.from);
        const open2 = /\$[^$]+$/.exec(lineBefore);
        let spec = null;
        if (CJK_END.test(lineBefore) && opensBefore(after.slice(0, 1)) && !mathOpen(lineBefore)) {
          spec = { changes: { from, insert: "$$" }, selection: { anchor: from + 1 } };
        } else if (after[0] === "$" && after[1] !== "$" && open2 && CJK_END.test(lineBefore.slice(0, open2.index))) {
          spec = { selection: { anchor: from + 1 } };
        }
        if (!spec) return false;
        view.dispatch({ ...spec, userEvent: "input.type", scrollIntoView: true });
        return true;
      }
      if (!escaped) return false;
      if (opts.latexDelimiters && (text === "(" || text === "[")) {
        const closer = text === "(" ? "\\)" : "\\]";
        const next = after[0] ?? "";
        const pair = next === "$" || opensBefore(next);
        view.dispatch({
          changes: { from, insert: pair ? text + closer : text },
          selection: { anchor: from + 1 },
          userEvent: "input.type",
          scrollIntoView: true
        });
        return true;
      }
      if (opts.latexDelimiters && (text === ")" || text === "]") && after === "\\" + text) {
        view.dispatch({
          changes: { from: from - 1, to: from + 2, insert: "\\" + text },
          selection: { anchor: from + 1 },
          userEvent: "input.type",
          scrollIntoView: true
        });
        return true;
      }
      if (!ESCAPABLE.includes(text)) return false;
      view.dispatch({
        changes: { from, insert: text },
        selection: { anchor: from + 1 },
        userEvent: "input.type",
        scrollIntoView: true
      });
      return true;
    })
  );
}
function wrapSelection(view, before, after) {
  const { state } = view;
  if (state.readOnly) return false;
  const tr = state.changeByRange((range) => {
    const outside = range.from >= before.length && state.sliceDoc(range.from - before.length, range.from) === before && state.sliceDoc(range.to, range.to + after.length) === after;
    if (outside) {
      return {
        changes: [
          { from: range.from - before.length, to: range.from },
          { from: range.to, to: range.to + after.length }
        ],
        range: import_state.EditorSelection.range(range.anchor - before.length, range.head - before.length)
      };
    }
    const inner = state.sliceDoc(range.from, range.to);
    const long = inner.length >= before.length + after.length;
    if (!range.empty && long && inner.startsWith(before) && inner.endsWith(after)) {
      return {
        changes: [
          { from: range.from, to: range.from + before.length },
          { from: range.to - after.length, to: range.to }
        ],
        range: import_state.EditorSelection.range(range.from, range.to - before.length - after.length)
      };
    }
    return {
      changes: [{ from: range.from, insert: before }, { from: range.to, insert: after }],
      range: import_state.EditorSelection.range(range.anchor + before.length, range.head + before.length)
    };
  });
  view.dispatch(state.update(tr, { userEvent: "input", scrollIntoView: true }));
  return true;
}
var indentOrInsertTab = (view) => {
  const { state } = view;
  if (state.readOnly) return false;
  const inIndent = (pos) => /^\s*$/.test(state.sliceDoc(state.doc.lineAt(pos).from, pos));
  if (state.selection.ranges.some((r) => !r.empty || inIndent(r.head))) return (0, import_commands.indentMore)(view);
  const unit = state.facet(import_language.indentUnit);
  const width = (0, import_language.getIndentUnit)(state);
  view.dispatch(
    state.changeByRange((r) => {
      const col = r.head - state.doc.lineAt(r.head).from;
      const insert = unit.includes("	") ? "	" : " ".repeat(width - col % width);
      return { changes: { from: r.head, insert }, range: import_state.EditorSelection.cursor(r.head + insert.length) };
    }),
    { userEvent: "input", scrollIntoView: true }
  );
  return true;
};
var indentTabBinding = { key: "Tab", run: indentOrInsertTab, shift: import_commands.indentLess };
function showSearch(view, replace = false) {
  (0, import_search.openSearchPanel)(view);
  if (replace) view.dom.querySelector(".cm-search input[name=replace]")?.focus();
}
var EDITOR_SCOPE_KEYS = [
  { modifiers: ["Mod"], key: "/", action: "comment" },
  { modifiers: ["Mod"], key: "d", action: "nextOccurrence" },
  { modifiers: ["Mod"], key: "g", action: "findNext" },
  { modifiers: ["Mod", "Shift"], key: "g", action: "findPrevious" },
  { modifiers: ["Mod"], key: "Enter", action: "blankLine" },
  { modifiers: ["Mod", "Alt"], key: "f", action: "replace" },
  { modifiers: ["Mod"], key: "b", action: "bold" },
  { modifiers: ["Mod"], key: "i", action: "italic" },
  { modifiers: ["Mod"], key: "e", action: "preview" }
];
function registerEditorScope(scope, getView, opts = {}) {
  const actions = {
    comment: import_commands.toggleComment,
    nextOccurrence: import_search.selectNextOccurrence,
    findNext: import_search.findNext,
    findPrevious: import_search.findPrevious,
    blankLine: import_commands.insertBlankLine,
    replace: (view) => showSearch(view, true),
    bold: opts.bold && ((view) => wrapSelection(view, opts.bold[0], opts.bold[1])),
    italic: opts.italic && ((view) => wrapSelection(view, opts.italic[0], opts.italic[1])),
    preview: opts.togglePreview && (() => opts.togglePreview())
  };
  for (const { modifiers, key, action } of EDITOR_SCOPE_KEYS) {
    const run = actions[action];
    if (!run) continue;
    scope.register(modifiers, key, () => {
      const view = getView();
      if (view) run(view);
      return false;
    });
  }
}

// src/editor/shared/yoloBridge.ts
var import_autocomplete3 = require("@codemirror/autocomplete");
var import_state4 = require("@codemirror/state");
var import_view3 = require("@codemirror/view");

// src/editor/shared/keyArbiter.ts
var import_autocomplete2 = require("@codemirror/autocomplete");
var import_state3 = require("@codemirror/state");
var import_view2 = require("@codemirror/view");

// src/editor/shared/lspCompletion.ts
var import_autocomplete = require("@codemirror/autocomplete");
var import_state2 = require("@codemirror/state");

// src/editor/shared/lspSnippet.ts
function parseAny(c, stop) {
  const out = [];
  while (c.i < c.s.length) {
    const ch = c.s[c.i];
    if (stop && ch === stop) return out;
    if (ch === "\\" && c.i + 1 < c.s.length && "$}\\".includes(c.s[c.i + 1])) {
      out.push(c.s[c.i + 1]);
      c.i += 2;
    } else if (ch === "$") {
      out.push(...parseDollar(c));
    } else {
      out.push(ch);
      c.i++;
    }
  }
  return out;
}
function parseDollar(c) {
  const s = c.s;
  let m = /^\$(\d+)/.exec(s.slice(c.i));
  if (m) {
    c.i += m[0].length;
    return [{ n: m[1], def: "" }];
  }
  m = /^\$([A-Za-z_][A-Za-z0-9_]*)/.exec(s.slice(c.i));
  if (m) {
    c.i += m[0].length;
    return [];
  }
  const head = /^\$\{(\d+|[A-Za-z_][A-Za-z0-9_]*)/.exec(s.slice(c.i));
  if (!head) {
    c.i++;
    return ["$"];
  }
  c.i += head[0].length;
  const numbered = /^\d+$/.test(head[1]);
  const next = s[c.i];
  if (next === "}") {
    c.i++;
    return numbered ? [{ n: head[1], def: "" }] : [];
  }
  if (next === "|" && numbered) {
    const end2 = s.indexOf("|}", c.i + 1);
    const first = (end2 < 0 ? "" : s.slice(c.i + 1, end2)).split(/(?<!\\),/)[0].replace(/\\([,|$}\\])/g, "$1");
    c.i = end2 < 0 ? s.length : end2 + 2;
    return [field(head[1], first)];
  }
  if (next === ":") {
    c.i++;
    const inner = parseAny(c, "}");
    c.i++;
    return numbered ? [field(head[1], textOf(inner))] : inner;
  }
  const end = s.indexOf("}", c.i);
  c.i = end < 0 ? s.length : end + 1;
  return numbered ? [{ n: head[1], def: "" }] : [];
}
var textOf = (parts) => parts.map((p) => typeof p === "string" ? p : p.def).join("");
var field = (n, def) => ({ n, def: /[{}\r\n]/.test(def) ? "" : def });
function template(parts) {
  let out = "";
  let last = "";
  for (const p of parts) {
    if (typeof p !== "string") {
      out += p.def ? "${" + p.n + ":" + p.def + "}" : "${" + p.n + "}";
      if (p.def) last = p.def[p.def.length - 1];
      continue;
    }
    for (const ch of p) {
      const escape = ch === "{" ? last === "#" || last === "$" || last === "\\" : ch === "}" && last === "\\";
      out += escape ? "\\" + ch : ch;
      last = ch;
    }
  }
  return out;
}
function lspSnippetToCm(text) {
  const parts = parseAny({ s: text, i: 0 }, null);
  const defaults = /* @__PURE__ */ new Map();
  for (const p of parts) if (typeof p !== "string" && p.def && !defaults.has(p.n)) defaults.set(p.n, p.def);
  return template(parts.map((p) => typeof p !== "string" && !p.def && defaults.has(p.n) ? { n: p.n, def: defaults.get(p.n) } : p));
}
function lspSnippetPlain(text) {
  const parts = parseAny({ s: text, i: 0 }, null);
  return parts.every((p) => typeof p === "string") ? parts.join("") : null;
}

// src/editor/shared/lspCompletion.ts
function lspPosToOffset(doc, pos) {
  if (pos.line >= doc.lines) return doc.length;
  const line = doc.line(Math.max(0, pos.line) + 1);
  return Math.min(line.from + Math.max(0, pos.character), line.to);
}
function offsetToLspPos(doc, offset) {
  const line = doc.lineAt(offset);
  return { line: line.number - 1, character: offset - line.from };
}
var KIND_TYPES = {
  1: "text",
  2: "method",
  3: "function",
  4: "function",
  5: "property",
  6: "variable",
  7: "class",
  8: "interface",
  9: "namespace",
  10: "property",
  11: "constant",
  12: "constant",
  13: "enum",
  14: "keyword",
  15: "snippet",
  16: "color",
  17: "file",
  18: "reference",
  19: "folder",
  20: "constant",
  21: "constant",
  22: "class",
  23: "event",
  24: "keyword",
  25: "type"
};
var DEFAULT_WORD = /[A-Za-z_][A-Za-z0-9_-]*$/;
var DEFAULT_VALID = /^[A-Za-z0-9_-]*$/;
function isGlyph(s) {
  return [...s].length <= 3 && !/[A-Za-z0-9\s]/.test(s);
}
function defaultGlyph(item) {
  const desc = item.labelDetails?.description;
  if (desc && isGlyph(desc)) return desc;
  const m = item.detail ? /^(\S{1,4}), /u.exec(item.detail) : null;
  return m && isGlyph(m[1]) ? m[1] : null;
}
var CAPTION_SEPARATOR = /^(?:[.:]\s+(?:[–—]\s+)?|[：．]\s*|\s+(?:[–—]\s+)?)/u;
var TYPST_SUPPLEMENTS = new Set(
  "Abbildung|\xC1bra|Addadi|Amh\xE1bhar|Att\u0113ls|B\u1EA3ng|Bild|C\u0259dv\u0259l|Ch\u01B0\u01A1ng tr\xECnh|Cl\xE0r|Codice|Dealbh|Descriptio|Dimen\xEA|Exemplum|Ffigur|Fig.|Figi\xFAr|Figur|Figura|Figure|Figur\xEB|Figurenn|Figuro|Figuur|Gambar|Govus|H\xECnh|Irudia|Jadual|Joonis|Kevala|K\xF4d|Kode|Kodea|Kodlistning|Kodo fragmentas|Kuva|Lent.|List|List\u0103|Listado|Listagem|Listahan|Listaus|Listaxe|Liste|Listing|Llistat|Mynd|Obr\xE1zek|Obr\xE1zok|Opplisting|Pav.|Pigura|Program|Rysunek|Sampl cod|Saraksts|\u015Eekil|\u015E\u0259kil|Slika|Surat|S\xFDnishorn|Tabealla|Tabel|Tabela|Tabell|Tabella|Tabelle|Tabelo|Tabelul|tabili|Tabl|Tabla|T\xE1bla|T\xE1bl\xE1zat|Table|Tableau|Tabl\xE8u|Tablica|Tablisa|Tablo|T\xE1boa|Tabula|Tabulka|Tabu\u013Eka|Tafla|Talaan|Taolenn|Taula|Taulukko|Utskrift|V\xFDpis|\u03A0\u03B1\u03C1\u03AC\u03B8\u03B5\u03C3\u03B7|\u03A0\u03AF\u03BD\u03B1\u03BA\u03B1\u03C2|\u03A3\u03C7\u03AE\u03BC\u03B1|\u041B\u0438\u0441\u0442\u0438\u043D\u0433|\u041B\u0456\u0441\u0442\u0438\u043D\u0433|\u041F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435|\u041F\u0440\u043E\u0433\u0440\u0430\u043C|\u0420\u0438\u0441.|\u0420\u0438\u0441\u0443\u043D\u043E\u043A|\u0420\u044B\u0441.|\u0421\u043B\u0438\u043A\u0430|\u0422\u0430\u0431\u0435\u043B\u0430|\u0422\u0430\u0431\u043B\u0438\u0446\u0430|\u0422\u0430\u0431\u043B\u0438\u0446\u044F|\u0422\u0430\u0431\u043B\u0456\u0446\u0430|\u0424\u0438\u0433.|\u10E1\u10E3\u10E0.|\u10EA\u10EE\u10E0.|\u0531\u0572\u0575\u0578\u0582\u057D\u0561\u056F|\u0546\u056F\u0561\u0580|\u05D0\u05D9\u05D5\u05E8|\u05D8\u05D1\u05DC\u05D4|\u05E7\u05D8\u05E2 \u05DE\u05E7\u05D5\u05E8|\u062C\u062F\u0648\u0644|\u062C\u06D5\u062F\u06CB\u06D5\u0644|\u0631\u06D5\u0633\u0649\u0645|\u0634\u0643\u0644|\u0642\u0627\u0626\u0645\u0629|\u1225\u12D5\u120D|\u1230\u1295\u1320\u1228\u12E5|\u0906\u0915\u0943\u0924\u0940|\u0915\u094B\u0937\u094D\u091F\u0915|\u091A\u093F\u0924\u094D\u0930|\u0924\u093E\u0932\u093F\u0915\u093E|\u099A\u09BF\u09A4\u09CD\u09F0|\u099B\u09AC\u09BF/\u09A8\u0995\u09B6\u09BE|\u09A4\u09BE\u09B2\u09BF\u0995\u09BE|\u09B8\u09BE\u09B0\u09A8\u09C0|\u0A36\u0A15\u0A32|\u0A32\u0A47\u0A16\u0A3E|\u0A9F\u0AC7\u0AAC\u0AB2|\u0B1F\u0B47\u0B2C\u0B41\u0B32\u0B4D|\u0B2A\u0B4D\u0B30\u0B24\u0B3F\u0B1B\u0B2C\u0B3F|\u0B85\u0B9F\u0BCD\u0B9F\u0BB5\u0BA3\u0BC8|\u0BAA\u0B9F\u0BAE\u0BCD|\u0C06\u0C15\u0C43\u0C24\u0C3F|\u0C2A\u0C1F\u0C4D\u0C1F\u0C3F\u0C15|\u0C95\u0CCB\u0CB7\u0CCD\u0C9F\u0C95|\u0C9A\u0CBF\u0CA4\u0CCD\u0CB0|\u0D1A\u0D3F\u0D24\u0D4D\u0D30\u0D02|\u0D2A\u0D1F\u0D4D\u0D1F\u0D3F\u0D15|\u0DC0\u0D9C\u0DD4\u0DC0|\u0DC3\u0DA7\u0DC4\u0DB1|\u0E15\u0E32\u0E23\u0E32\u0E07\u0E17\u0E35\u0E48|\u0E23\u0E39\u0E1B\u0E17\u0E35\u0E48|\u0E95\u0EB2\u0E95\u0EB0\u0EA5\u0EB2\u0E87\u0E97\u0EB5|\u0EAE\u0EB9\u0E9A\u0E97\u0EB5|\u0F54\u0F62\u0F0B\u0F62\u0F72\u0F66\u0F0B|\u0F62\u0F7A\u0F60\u0F74\u0F0B\u0F58\u0F72\u0F42\u0F0B|\u178F\u17B6\u179A\u17B6\u1784|\u179A\u17BC\u1794|\uADF8\uB9BC|\uD45C|\u30EA\u30B9\u30C8|\u4EE3\u7801|\u56F3|\u56FE|\u5716|\u7A0B\u5F0F|\u8868".split("|")
);
var MAX_SUPPLEMENT = 32;
var squash = (s) => s.replace(/\s+/g, " ").trim();
function labelEvidence(items, source) {
  const written = /* @__PURE__ */ new Set();
  for (const m of source.matchAll(/\[([^[\]]*)\]|"([^"\n]*)"/g)) written.add(squash(m[1] ?? m[2]));
  const bib = /* @__PURE__ */ new Set();
  for (const i of items) {
    if (i.kind === 21 && i.labelDetails?.description) bib.add(`${i.labelDetails.description}\0${i.label}`);
  }
  return { written, bib };
}
function gluedAt(text, i) {
  return i > 0 && !/\s/.test(text.charAt(i - 1)) && !/\s/.test(text.charAt(i));
}
function supplementStart(text, written) {
  if (written?.has(text)) return null;
  const min = Math.max(0, text.length - MAX_SUPPLEMENT);
  for (let i = min; i < text.length; i++) {
    if (!TYPST_SUPPLEMENTS.has(text.slice(i))) continue;
    if (i === 0) return i;
    const midWord = /\p{Ll}/u.test(text.charAt(i)) && /\p{L}/u.test(text.charAt(i - 1));
    if (gluedAt(text, i) && !midWord) return i;
  }
  if (!written) return null;
  for (let i = text.length - 1; i >= min; i--) {
    if (gluedAt(text, i) && !/\p{Ll}\p{Lu}/u.test(text.slice(i)) && written.has(text.slice(0, i))) return i;
  }
  return null;
}
function labelDescription(item, evidence) {
  const desc = item.labelDetails?.description;
  if (item.kind !== 18 || !desc) return null;
  let text;
  if (desc === "figure(..)" && item.detail) {
    text = item.detail;
  } else {
    const sep5 = CAPTION_SEPARATOR.exec(desc);
    if (!sep5) return null;
    if (sep5[0].trim() && evidence?.written.has(squash(desc))) return null;
    if (evidence?.bib.has(`${item.label}\0${item.detail}`)) return null;
    text = desc.slice(sep5[0].length);
  }
  text = squash(text);
  const at = supplementStart(text, evidence?.written);
  if (at == null) return text || null;
  return at ? `${text.slice(at)} \xB7 ${text.slice(0, at)}` : text.slice(at);
}
function markup(doc) {
  if (doc == null) return null;
  const value = typeof doc === "string" ? doc : doc.value;
  if (!value?.trim()) return null;
  const kind = typeof doc !== "string" && doc.kind === "markdown" ? "markdown" : "plaintext";
  return { kind, value: value.replace(/\|width=\d+,height=\d+\)/g, ")") };
}
function plainInfo(doc) {
  const dom = document.createElement("div");
  dom.className = "lsp-completion-info";
  dom.textContent = doc.value;
  return dom;
}
var glyphs = /* @__PURE__ */ new WeakMap();
var filterTexts = /* @__PURE__ */ new WeakMap();
var emptyQueryAt = /* @__PURE__ */ new WeakMap();
function lspQueryEmpty(state) {
  const c = (0, import_autocomplete.selectedCompletion)(state);
  const at = c ? emptyQueryAt.get(c) : void 0;
  return at !== void 0 && state.selection.main.head === at;
}
var lspGlyphColumn = {
  position: 21,
  render(completion) {
    const glyph = glyphs.get(completion);
    if (!glyph) return null;
    const span = document.createElement("span");
    span.className = "lsp-completion-glyph";
    span.textContent = glyph;
    return span;
  }
};
function editOf(item, list, doc, wordFrom, pos) {
  const defaults = list?.itemDefaults;
  const te = item.textEdit;
  const dr = defaults?.editRange;
  const range = te ? "range" in te ? te.range : te.replace : dr ? "replace" in dr ? dr.replace : dr : null;
  const text = te ? te.newText : item.textEditText ?? item.insertText ?? item.label;
  const from = range ? Math.min(lspPosToOffset(doc, range.start), pos) : wordFrom;
  const to = range ? Math.max(lspPosToOffset(doc, range.end), from) : pos;
  return {
    from,
    to,
    text,
    snippet: (item.insertTextFormat ?? defaults?.insertTextFormat) === 2,
    additional: (item.additionalTextEdits ?? []).map((e) => ({
      from: lspPosToOffset(doc, e.range.start),
      to: lspPosToOffset(doc, e.range.end),
      insert: e.newText
    }))
  };
}
function applyEdit(edit, requestFrom, requestPos) {
  return (view, completion, from, to) => {
    const state = view.state;
    const shift = from - requestFrom;
    const typed = to - requestPos - shift;
    const len = state.doc.length;
    const map = (p, atCursorMoves) => {
      const moved = p > requestPos || atCursorMoves && p === requestPos;
      return Math.min(len, Math.max(0, p + shift + (moved ? typed : 0)));
    };
    const additional = edit.additional.map((a) => ({
      from: map(a.from, false),
      to: map(a.to, false),
      insert: a.insert
    }));
    let start = map(edit.from, false);
    let end = map(edit.to, true);
    const mid = additional.length ? state.update({ changes: additional }) : null;
    if (mid) {
      start = mid.changes.mapPos(start, 1);
      end = Math.max(start, mid.changes.mapPos(end, start < end ? -1 : 1));
    }
    const plain = edit.snippet ? lspSnippetPlain(edit.text) : edit.text;
    const common = {
      scrollIntoView: true,
      annotations: [import_autocomplete.pickedCompletion.of(completion), import_state2.Transaction.userEvent.of("input.complete")],
      sequential: true
    };
    let main;
    if (plain != null) {
      main = {
        ...common,
        changes: { from: start, to: end, insert: plain },
        selection: { anchor: start + plain.length }
      };
    } else {
      let tr = null;
      (0, import_autocomplete.snippet)(lspSnippetToCm(edit.text))(
        { state: mid?.state ?? state, dispatch: (t2) => tr = t2 },
        completion,
        start,
        end
      );
      const t = tr;
      if (!t) return;
      main = { ...common, changes: t.changes, selection: t.selection, effects: t.effects };
    }
    view.dispatch(mid ? state.update({ changes: additional }, main) : state.update(main));
  };
}
function itemKey(it, edit) {
  return [it.label, it.kind, edit.text, edit.from, edit.to].join("\0");
}
var restOfLine = (state, pos) => state.sliceDoc(pos, state.doc.lineAt(pos).to);
function continuesQuery(last, ctx, triggers) {
  if (ctx.pos < last.from) return false;
  const query = ctx.state.sliceDoc(last.from, ctx.pos);
  if (/\s/.test(query) || restOfLine(ctx.state, ctx.pos) !== last.rest) return false;
  if (last.query.startsWith(query)) return true;
  if (!query.startsWith(last.query)) return false;
  return ![...query.slice(last.query.length)].some((ch) => triggers.includes(ch));
}
function lspCompletionSource(backend, opts = {}) {
  const wordPattern = opts.wordPattern ?? DEFAULT_WORD;
  const minWord = opts.minWordLength ?? 2;
  const glyphOf = opts.glyph ?? defaultGlyph;
  const incomplete = /* @__PURE__ */ new WeakMap();
  const noView = {};
  return async (ctx) => {
    if (ctx.view?.compositionStarted) return null;
    const key = ctx.view ?? noView;
    const triggers = backend.triggerCharacters();
    const prev = ctx.pos > 0 ? ctx.state.sliceDoc(ctx.pos - 1, ctx.pos) : "";
    const trigger = triggers.includes(prev) ? prev : null;
    const wordMatch = ctx.matchBefore(wordPattern);
    const word = wordMatch?.text ?? "";
    const last = incomplete.get(key);
    incomplete.delete(key);
    const continues = !!last && continuesQuery(last, ctx, triggers);
    let context;
    if (ctx.explicit) context = { triggerKind: 1 };
    else if (trigger) context = { triggerKind: 2, triggerCharacter: trigger };
    else if (continues) context = { triggerKind: 3 };
    else context = { triggerKind: 1 };
    if (!ctx.explicit && !continues) {
      const info = { trigger, word };
      const go = opts.activate ? opts.activate(ctx, info) : trigger !== null || word.length >= minWord;
      if (!go) return null;
    }
    let raw;
    try {
      raw = await backend.request(offsetToLspPos(ctx.state.doc, ctx.pos), context, ctx.state);
    } catch {
      return null;
    }
    if (ctx.aborted || raw == null) return null;
    const list = Array.isArray(raw) ? null : raw;
    const items = (list ? list.items : raw) ?? [];
    if (!items.length) return null;
    const doc = ctx.state.doc;
    const wordFrom = wordMatch ? wordMatch.from : ctx.pos;
    const byKey = /* @__PURE__ */ new Map();
    for (const item of items) {
      if (!item.label) continue;
      const edit = editOf(item, list, doc, wordFrom, ctx.pos);
      const k = itemKey(item, edit);
      const seen = byKey.get(k);
      if (seen) seen.item = { ...seen.item, documentation: seen.item.documentation ?? docsOf(item) };
      else byKey.set(k, { item, edit });
    }
    const built = [];
    const preselected = /* @__PURE__ */ new Set();
    const labels = items.some((i) => i.kind === 18 && i.labelDetails?.description) ? labelEvidence(items, doc.toString()) : void 0;
    for (const { item, edit } of byKey.values()) {
      const glyph = glyphOf(item);
      const single = item.detail && !item.detail.includes("\n") ? item.detail : void 0;
      let detail = labelDescription(item, labels) ?? item.labelDetails?.description ?? item.labelDetails?.detail ?? single;
      if (glyph && detail === glyph) detail = void 0;
      else if (glyph && detail?.startsWith(glyph + ", ")) detail = detail.slice(glyph.length + 2);
      const deprecated = item.deprecated || item.tags?.includes(1);
      const option = {
        label: item.label,
        detail,
        // A second type word only adds an icon class (editor.css strikes the label through).
        type: (KIND_TYPES[item.kind ?? 1] ?? "text") + (deprecated ? " deprecated" : ""),
        sortText: item.sortText,
        boost: item.preselect ? 1 : void 0,
        commitCharacters: item.commitCharacters ?? list?.itemDefaults?.commitCharacters
      };
      if (opts.augment?.(item, option, edit, ctx) === false) continue;
      option.info ??= infoFor(item, backend, opts.renderInfo);
      if (glyph) glyphs.set(option, glyph);
      if (item.preselect) preselected.add(option);
      if (item.filterText && item.filterText !== item.label) filterTexts.set(option, item.filterText);
      built.push({ option, edit });
    }
    if (!built.length) return null;
    const from = Math.min(...built.map((b) => b.edit.from));
    let options = built.map(({ option, edit }) => {
      const plain = edit.snippet ? lspSnippetPlain(edit.text) : edit.text;
      const simple = plain != null && !edit.additional.length && edit.from === from && edit.to === ctx.pos;
      option.apply = simple ? plain : applyEdit(edit, from, ctx.pos);
      return option;
    });
    if (opts.rank) options = opts.rank(options, ctx, from);
    if (trigger && !ctx.explicit) {
      for (const o of options) if (!preselected.has(o)) emptyQueryAt.set(o, ctx.pos);
    }
    const query = ctx.state.sliceDoc(from, ctx.pos);
    if (list?.isIncomplete) {
      incomplete.set(key, { from, query, rest: restOfLine(ctx.state, ctx.pos) });
      return { from, options };
    }
    if (options.some((o) => filterTexts.has(o))) return filteredByText(options, from, query, query);
    return { from, options, validFor: extending(opts.validFor ? opts.validFor(ctx, from) : DEFAULT_VALID, query) };
  };
}
function extending(valid, query) {
  if (!valid) return valid;
  if (typeof valid === "function") return (text, from, to, state) => text.startsWith(query) && valid(text, from, to, state);
  const re = new RegExp(`^(?:${valid.source})$`, valid.flags.replace(/[gy]/g, ""));
  return (text) => text.startsWith(query) && re.test(text);
}
function filteredByText(all, from, query, asked) {
  const q = query.toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  const hits = all.filter((o) => {
    const text = (filterTexts.get(o) ?? o.label).toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const prefix = new Set(hits.filter((o) => o.label.toLowerCase().startsWith(q)));
  const options = [...prefix, ...hits.filter((o) => !prefix.has(o))];
  if (!options.length) return null;
  return {
    from,
    options,
    filter: false,
    update: (_current, start, to, ctx) => {
      const text = ctx.state.sliceDoc(start, to);
      return /[{},\\\n]/.test(text) || !text.startsWith(asked) ? null : filteredByText(all, start, text, asked);
    }
  };
}
function docsOf(item) {
  if (item.documentation != null) return item.documentation;
  return item.detail?.includes("\n") ? { kind: "markdown", value: item.detail } : void 0;
}
function infoFor(item, backend, render) {
  const local = markup(docsOf(item));
  const canResolve = !!backend.resolve && item.data !== void 0 && !item.documentation;
  if (!local && !canResolve) return void 0;
  return async () => {
    let doc = local;
    let full = item;
    if (canResolve) {
      try {
        full = { ...item, ...await backend.resolve(item) };
        doc = markup(full.documentation) ?? doc;
      } catch {
      }
    }
    if (!doc) return null;
    return render ? render(doc, full) : plainInfo(doc);
  };
}

// src/editor/shared/keyArbiter.ts
var REQUIRED = {
  acceptCompletion: import_autocomplete2.acceptCompletion,
  clearSnippet: import_autocomplete2.clearSnippet,
  closeCompletion: import_autocomplete2.closeCompletion,
  completionStatus: import_autocomplete2.completionStatus,
  currentCompletions: import_autocomplete2.currentCompletions,
  hasNextSnippetField: import_autocomplete2.hasNextSnippetField,
  hasPrevSnippetField: import_autocomplete2.hasPrevSnippetField,
  moveCompletionSelection: import_autocomplete2.moveCompletionSelection,
  nextSnippetField: import_autocomplete2.nextSnippetField,
  prevSnippetField: import_autocomplete2.prevSnippetField,
  selectedCompletion: import_autocomplete2.selectedCompletion,
  selectedCompletionIndex: import_autocomplete2.selectedCompletionIndex
};
var popupUsable = (s) => (0, import_autocomplete2.selectedCompletionIndex)(s) !== null;
var popupVisible = (s) => (0, import_autocomplete2.currentCompletions)(s).length > 0;
var snippetActive = (s) => (0, import_autocomplete2.hasNextSnippetField)(s) || (0, import_autocomplete2.hasPrevSnippetField)(s);
function acceptWouldChange(state) {
  if (!(0, import_autocomplete2.selectedCompletion)(state)) return false;
  let cur = state;
  const probe = {
    get state() {
      return cur;
    },
    dispatch(...specs) {
      const tr = specs.length === 1 && specs[0] instanceof import_state3.Transaction ? specs[0] : cur.update(...specs);
      cur = tr.state;
    }
  };
  try {
    if (!(0, import_autocomplete2.acceptCompletion)(probe)) return true;
  } catch {
    return true;
  }
  return !cur.doc.eq(state.doc);
}
function keyArbiter(opts = {}) {
  const missing = Object.keys(REQUIRED).filter((k) => typeof REQUIRED[k] !== "function");
  if (missing.length) {
    console.error("[keyArbiter] @codemirror/autocomplete lacks", missing.join(", "), "- using CodeMirror defaults");
    return [];
  }
  const smartEnter = opts.smartEnter ?? true;
  const swallowEscape = opts.swallowEscape ?? true;
  const tabAheadMs = opts.tabAheadMs ?? 400;
  const enterHooks = typeof opts.enter === "function" ? [opts.enter] : opts.enter ?? [];
  const inline = () => {
    try {
      return opts.inline?.() ?? null;
    } catch {
      return null;
    }
  };
  const inlineStatus = (view) => {
    try {
      return inline()?.status(view) ?? "none";
    } catch {
      return "none";
    }
  };
  const pendingTab = /* @__PURE__ */ new WeakMap();
  const popupShown = /* @__PURE__ */ new WeakSet();
  const navigated = /* @__PURE__ */ new WeakSet();
  const dropTab = (view) => {
    const t = pendingTab.get(view);
    if (t?.timer) clearTimeout(t.timer);
    pendingTab.delete(view);
  };
  const moveOn = (view, t) => {
    dropTab(view);
    for (let i = 0; i < t.count; i++) {
      if ((0, import_autocomplete2.hasNextSnippetField)(view.state)) (0, import_autocomplete2.nextSnippetField)(view);
      else opts.tabFallback?.(view);
    }
  };
  const pumpTab = (view) => {
    const t = pendingTab.get(view);
    if (!t) return;
    const s = view.state;
    const sel = s.selection.main;
    if (s.doc !== t.doc || !sel.empty || sel.head !== t.head) return dropTab(view);
    if (Date.now() > t.deadline) return t.field ? moveOn(view, t) : dropTab(view);
    if (popupUsable(s)) {
      if (t.field && !acceptWouldChange(s)) return moveOn(view, t);
      if ((0, import_autocomplete2.acceptCompletion)(view)) return dropTab(view);
    } else if ((0, import_autocomplete2.completionStatus)(s) === null || (0, import_autocomplete2.completionStatus)(s) === "active" && !popupVisible(s)) {
      return moveOn(view, t);
    }
    if (t.timer) clearTimeout(t.timer);
    t.timer = setTimeout(() => pumpTab(view), 15);
  };
  const startTab = (view, field2) => {
    const { doc } = view.state;
    const head = view.state.selection.main.head;
    const prev = pendingTab.get(view);
    const count = prev && prev.doc === doc && prev.head === head ? prev.count + 1 : 1;
    dropTab(view);
    pendingTab.set(view, { doc, head, deadline: Date.now() + tabAheadMs, timer: null, count, field: field2 });
    pumpTab(view);
  };
  const typedAhead = (view, from, to, text) => {
    const t = pendingTab.get(view);
    const sel = view.state.selection.main;
    if (!t?.field || view.compositionStarted || view.state.doc !== t.doc || from !== to || sel.head !== from) return false;
    moveOn(view, t);
    const at = view.state.selection.main;
    const insert = () => view.state.update(view.state.replaceSelection(text), { userEvent: "input.type", scrollIntoView: true });
    for (const handler of view.state.facet(import_view2.EditorView.inputHandler)) {
      if (handler !== typedAhead && handler(view, at.from, at.to, text, insert)) return true;
    }
    view.dispatch(insert());
    return true;
  };
  const onTab = (view) => {
    const s = view.state;
    if (popupUsable(s) && (0, import_autocomplete2.acceptCompletion)(view)) return true;
    if (inlineStatus(view) === "visible" && inline().accept(view)) return true;
    const field2 = (0, import_autocomplete2.hasNextSnippetField)(s);
    const sel = s.selection.main;
    const before = s.sliceDoc(s.doc.lineAt(sel.head).from, sel.head);
    if (tabAheadMs > 0 && (0, import_autocomplete2.completionStatus)(s) !== null && sel.empty && // In a snippet field only while the popup for the word being typed is on screen, or
    // for a word that always asks.
    (field2 ? /[\p{L}\p{N}_]$/u.test(before) && (popupShown.has(view) || !!opts.completesWord?.(s)) : /\S$/.test(before))) {
      startTab(view, field2);
      return true;
    }
    if (field2) return (0, import_autocomplete2.nextSnippetField)(view);
    return false;
  };
  const onShiftTab = (view) => {
    dropTab(view);
    const st = inlineStatus(view);
    if (st === "visible") {
      inline().dismiss(view);
      return true;
    }
    if (st === "pending") inline().dismiss(view);
    if ((0, import_autocomplete2.hasPrevSnippetField)(view.state)) return (0, import_autocomplete2.prevSnippetField)(view);
    return false;
  };
  const onEnter = (view) => {
    const s = view.state;
    if (popupUsable(s)) {
      const unasked = lspQueryEmpty(s) && (0, import_autocomplete2.selectedCompletionIndex)(s) === 0 && !navigated.has(view);
      if (!smartEnter || !unasked && acceptWouldChange(s)) {
        if ((0, import_autocomplete2.acceptCompletion)(view)) return true;
      } else {
        (0, import_autocomplete2.closeCompletion)(view);
      }
    }
    for (const hook of enterHooks) if (hook(view)) return true;
    return false;
  };
  const onEscape = (view) => {
    dropTab(view);
    let handled = false;
    if ((0, import_autocomplete2.completionStatus)(view.state) !== null) handled = (0, import_autocomplete2.closeCompletion)(view) || handled;
    if (inlineStatus(view) !== "none") {
      inline().dismiss(view);
      handled = true;
    }
    if (!handled && snippetActive(view.state)) handled = (0, import_autocomplete2.clearSnippet)(view);
    return handled;
  };
  const onArrow = (dir) => (view) => {
    if (popupVisible(view.state) && (0, import_autocomplete2.moveCompletionSelection)(dir > 0)(view)) {
      navigated.add(view);
      return true;
    }
    if (inlineStatus(view) === "visible" && inline().cycle(view, dir)) return true;
    return false;
  };
  return [
    import_state3.Prec.highest(
      import_view2.keymap.of([
        { key: "Tab", run: onTab, shift: onShiftTab },
        { key: "Enter", run: onEnter },
        // stopPropagation: an Escape we consume must not reach YOLO's document-level
        // Escape listener (cancelAllAiTasks -> agentService.abortAll()).
        { key: "Escape", run: onEscape, stopPropagation: true },
        { key: "ArrowDown", run: onArrow(1) },
        { key: "ArrowUp", run: onArrow(-1) }
      ])
    ),
    import_state3.Prec.highest(import_view2.EditorView.inputHandler.of(typedAhead)),
    // An Escape no keymap handled: swallow it (no tab-focus mode) but let it propagate,
    // so YOLO's global "Escape cancels AI tasks" keeps working as in Markdown notes.
    import_state3.Prec.lowest(
      import_view2.EditorView.domEventHandlers({
        keydown: (e) => swallowEscape && e.key === "Escape" && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey
      })
    ),
    import_view2.ViewPlugin.define((view) => ({
      update: (u) => {
        if ((0, import_autocomplete2.completionStatus)(u.state) === null) popupShown.delete(view);
        else if (popupVisible(u.state)) popupShown.add(view);
        if (u.docChanged || (0, import_autocomplete2.completionStatus)(u.state) === null) navigated.delete(view);
        if (pendingTab.has(view) && u.transactions.length) queueMicrotask(() => pumpTab(view));
      },
      destroy: () => {
        dropTab(view);
        popupShown.delete(view);
        navigated.delete(view);
      }
    }))
  ];
}

// src/editor/shared/yoloBridge.ts
var YOLO_VERIFIED_VERSIONS = ["1.6.9.7"];
var YoloEditorShim = class {
  constructor(cm) {
    this.cm = cm;
  }
  getSelection() {
    const { from, to } = this.cm.state.selection.main;
    return this.cm.state.sliceDoc(from, to);
  }
  somethingSelected() {
    return !this.cm.state.selection.main.empty;
  }
  getCursor() {
    return this.offsetToPos(this.cm.state.selection.main.head);
  }
  setCursor(pos) {
    this.cm.dispatch({ selection: { anchor: this.posToOffset(pos) }, scrollIntoView: true });
  }
  offsetToPos(offset) {
    const doc = this.cm.state.doc;
    const clamped = Math.max(0, Math.min(offset, doc.length));
    const line = doc.lineAt(clamped);
    return { line: line.number - 1, ch: clamped - line.from };
  }
  posToOffset(pos) {
    const doc = this.cm.state.doc;
    const line = doc.line(Math.max(1, Math.min(pos.line + 1, doc.lines)));
    return Math.min(line.from + Math.max(0, pos.ch), line.to);
  }
  replaceRange(text, from, to) {
    const a = this.posToOffset(from);
    this.cm.dispatch({ changes: { from: a, to: to ? this.posToOffset(to) : a, insert: text } });
  }
};
var fn = (o, k) => typeof o?.[k] === "function";
function bindYolo(plugin) {
  const p = plugin;
  for (const k of ["getInlineSuggestionController", "getTabCompletionController", "getEditorView"]) {
    if (!fn(p, k)) return `missing plugin.${k}()`;
  }
  const inline = p.getInlineSuggestionController();
  const tab = p.getTabCompletionController();
  for (const k of ["createExtension", "clearInlineSuggestion"]) if (!fn(inline, k)) return `missing inline.${k}()`;
  for (const k of ["handleEditorChange", "run", "cancelRequest", "clearTimer", "tryNavigateFromView"]) {
    if (!fn(tab, k)) return `missing tab.${k}()`;
  }
  for (const k of ["tabCompletionSuggestion", "tabCompletionPending", "deps"]) {
    if (!(k in tab)) return `missing tab.${k}`;
  }
  if (!("activeInlineSuggestion" in inline)) return "missing inline.activeInlineSuggestion";
  const exts = inline.createExtension();
  if (!Array.isArray(exts)) return "createExtension() is not an array";
  const withKeys = exts.filter((e) => import_state4.EditorState.create({ extensions: e }).facet(import_view3.keymap).length > 0);
  const render = exts.filter((e) => !withKeys.includes(e));
  const fields = render.filter((e) => e instanceof import_state4.StateField);
  if (withKeys.length !== 1 || fields.length === 0) {
    return `unexpected createExtension() shape (${withKeys.length} keymaps, ${fields.length} fields)`;
  }
  const version = p.manifest?.version ?? "unknown";
  return { plugin: p, version, inline, tab, render, fields };
}
function patchTitle(tab, title) {
  const deps = tab.deps;
  const orig = deps?.getActiveFileTitle;
  if (!deps || typeof orig !== "function") return () => {
  };
  let on = true;
  const wrapper = function(...args) {
    if (on) {
      try {
        const t = title(forcedEditor ?? tab.tabCompletionPending?.editor);
        if (t) return t;
      } catch {
      }
    }
    return orig.apply(this, args);
  };
  deps.getActiveFileTitle = wrapper;
  return () => {
    on = false;
    if (deps.getActiveFileTitle === wrapper) deps.getActiveFileTitle = orig;
  };
}
var forcedEditor = null;
var YoloBridge = class {
  constructor(app, opts) {
    this.app = app;
    this.opts = opts;
  }
  bound = null;
  broken = null;
  rejected = null;
  // a YOLO instance that failed bindYolo()
  disposed = false;
  warned = /* @__PURE__ */ new Set();
  entries = /* @__PURE__ */ new Set();
  shims = /* @__PURE__ */ new WeakMap();
  titles = /* @__PURE__ */ new WeakMap();
  /** Per-EditorState extension. `title` returns the file name with extension. */
  extension(title) {
    const compartment = new import_state4.Compartment();
    const b = this.current();
    const mounted = b?.plugin ?? null;
    return [
      compartment.of(b ? b.render : []),
      import_view3.ViewPlugin.define((view) => {
        const entry = { view, compartment, mounted, armDeferred: false, popupWas: false, destroyed: false };
        this.entries.add(entry);
        this.titles.set(this.shim(view), title);
        return {
          update: (u) => this.guard(void 0, () => this.onUpdate(entry, u)),
          destroy: () => {
            entry.destroyed = true;
            this.entries.delete(entry);
            this.later(() => this.dismiss(view, true));
          }
        };
      }),
      import_view3.EditorView.domEventHandlers({
        compositionstart: (_e, view) => {
          this.later(() => this.dismiss(view, true));
          return false;
        },
        compositionend: (_e, view) => {
          setTimeout(() => this.guard(void 0, () => {
            if (!view.composing && !popupVisible(view.state)) this.arm(view);
          }), 0);
          return false;
        }
      })
    ];
  }
  /** The provider keyArbiter consults. */
  inline = {
    status: (view) => this.guard("none", () => this.statusOf(view)),
    accept: (view) => this.guard(false, () => this.accept(view)),
    dismiss: (view) => this.guard(void 0, () => this.dismiss(view)),
    cycle: (view, dir) => this.guard(false, () => {
      const b = this.bound;
      const s = b?.tab.tabCompletionSuggestion;
      if (!b || !s || s.view !== view || s.candidates.filter((c) => c.text).length < 2) return false;
      return b.tab.tryNavigateFromView(view, dir);
    })
  };
  /**
   * Plugin command "Trigger AI completion (YOLO)": bypasses YOLO's trigger patterns and
   * delay (YOLO's own enable toggle and minimum context still apply). Closes an open
   * completion popup first, since the popup would otherwise hide the ghost at once.
   */
  triggerNow(view) {
    return this.guard(false, () => {
      const b = this.current();
      if (!b || !view.state.selection.main.empty) return false;
      if ((0, import_autocomplete3.completionStatus)(view.state) !== null) {
        for (const e of this.entries) if (e.view === view) e.armDeferred = false;
        (0, import_autocomplete3.closeCompletion)(view);
      }
      const shim = this.shim(view);
      forcedEditor = shim;
      try {
        void b.tab.run(shim, view.state.selection.main.head);
      } finally {
        forcedEditor = null;
      }
      return true;
    });
  }
  /** Call after the enable setting changes: rebinds YOLO and remounts every view. */
  refresh() {
    this.broken = null;
    this.rejected = null;
    this.unbind();
    this.current();
    for (const e of this.entries) this.remount(e);
  }
  /** Plugin unload. */
  destroy() {
    for (const e of this.entries) this.dismiss(e.view);
    this.disposed = true;
    this.unbind();
    this.entries.clear();
  }
  /** One line for the setting description. */
  describe() {
    if (this.broken) return `disabled after an error: ${this.broken}`;
    const b = this.current();
    return b ? `YOLO ${b.version}` : "YOLO not available";
  }
  // ---- internals --------------------------------------------------------------------
  current() {
    const plugin = this.pluginNow();
    if (this.bound && this.bound.plugin === plugin) return this.bound;
    this.unbind();
    if (!plugin) return null;
    const r = bindYolo(plugin);
    if (typeof r === "string") {
      this.rejected = plugin;
      this.warnOnce(`YOLO bridge off: ${r}`);
      return null;
    }
    if (!YOLO_VERIFIED_VERSIONS.includes(r.version)) {
      this.warnOnce(`YOLO ${r.version} is untested (verified: ${YOLO_VERIFIED_VERSIONS.join(", ")})`);
    }
    const untitle = patchTitle(r.tab, (ed) => ed && typeof ed === "object" ? this.titles.get(ed)?.() ?? null : null);
    this.bound = { ...r, untitle };
    return this.bound;
  }
  unbind() {
    const b = this.bound;
    if (!b) return;
    this.bound = null;
    try {
      for (const e of this.entries) this.dismissWith(b, e.view, true);
    } catch {
    }
    b.untitle();
  }
  // Runs inside the view update: no dispatch here, side effects go through later().
  onUpdate(entry, u) {
    const target = this.pluginNow();
    if (target !== entry.mounted || target !== (this.bound?.plugin ?? null)) {
      this.later(() => this.remount(entry));
      return;
    }
    const b = this.bound;
    if (!b) return;
    const view = u.view;
    const popup = popupVisible(view.state) || entry.popupWas && (0, import_autocomplete3.completionStatus)(view.state) !== null;
    if (u.selectionSet && !u.docChanged) entry.armDeferred = false;
    if (u.docChanged) {
      const userEdit = u.transactions.some(
        (tr) => tr.docChanged && (tr.isUserEvent("input") || tr.isUserEvent("delete"))
      );
      if (userEdit && !view.composing && !popup) {
        entry.armDeferred = false;
        this.later(() => this.arm(view));
      } else {
        entry.armDeferred = userEdit && !view.composing;
        this.later(() => this.dismiss(view, true));
      }
    } else if (popup) {
      if (this.owns(b, view)) {
        entry.armDeferred = true;
        this.later(() => this.dismiss(view, true));
      }
    } else if (entry.popupWas && entry.armDeferred) {
      entry.armDeferred = false;
      this.later(() => this.arm(view));
    }
    entry.popupWas = popup;
  }
  /** The YOLO instance that should be mounted now (cheap; no binding). */
  pluginNow() {
    if (this.disposed || this.broken || !this.opts.enabled()) return null;
    const p = this.app.plugins?.plugins?.["yolo"] ?? null;
    return p === this.rejected ? null : p;
  }
  arm(view) {
    const b = this.current();
    if (!b || !view.state.selection.main.empty) return;
    const shim = this.shim(view);
    if (b.plugin.getEditorView(shim) !== view) {
      throw new Error("YOLO cannot resolve the shim's view (CodeMirror instance mismatch)");
    }
    if (typeof b.plugin.handleTabCompletionEditorChange === "function") b.plugin.handleTabCompletionEditorChange(shim);
    else b.tab.handleEditorChange(shim);
  }
  owns(b, view) {
    const shim = this.shims.get(view);
    return !!shim && b.tab.tabCompletionPending?.editor === shim || b.tab.tabCompletionSuggestion?.view === view || b.inline.activeInlineSuggestion?.view === view;
  }
  dismiss(view, disarm = false) {
    if (this.bound) this.dismissWith(this.bound, view, disarm);
  }
  dismissWith(b, view, disarm) {
    const shim = this.shims.get(view);
    if (disarm && shim && b.tab.tabCompletionPending?.editor === shim) b.tab.clearTimer();
    if (b.tab.tabCompletionSuggestion?.view === view) {
      b.tab.cancelRequest();
      b.inline.clearInlineSuggestion();
    } else if (b.inline.activeInlineSuggestion?.view === view) {
      b.inline.clearInlineSuggestion();
    }
  }
  statusOf(view) {
    const b = this.bound;
    const s = b?.tab.tabCompletionSuggestion;
    if (!b || !s || s.view !== view) return "none";
    const sel = view.state.selection.main;
    const text = s.candidates[s.selectedIndex]?.text;
    const onScreen = b.fields.some((f) => {
      const v = view.state.field(f, false);
      return typeof v?.size === "number" && v.size > 0;
    });
    return text && sel.empty && sel.head === s.cursorOffset && onScreen ? "visible" : "pending";
  }
  accept(view) {
    const b = this.bound;
    const s = b?.tab.tabCompletionSuggestion;
    if (!b || !s || this.statusOf(view) !== "visible") return false;
    const text = s.candidates[s.selectedIndex].text;
    const to = s.cursorOffset;
    const from = s.replaceFromOffset ?? to;
    if (from > to) return false;
    b.tab.cancelRequest();
    b.inline.clearInlineSuggestion();
    view.dispatch({
      changes: { from, to, insert: text },
      selection: { anchor: from + text.length },
      scrollIntoView: true,
      userEvent: "input.complete.ai"
    });
    return true;
  }
  remount(entry) {
    const b = this.current();
    entry.mounted = b?.plugin ?? null;
    this.later(() => {
      if (!entry.destroyed) entry.view.dispatch({ effects: entry.compartment.reconfigure(b ? b.render : []) });
    });
  }
  shim(view) {
    let s = this.shims.get(view);
    if (!s) this.shims.set(view, s = new YoloEditorShim(view));
    return s;
  }
  later(f) {
    queueMicrotask(() => this.guard(void 0, f));
  }
  guard(fallback, f) {
    if (this.broken) return fallback;
    try {
      return f();
    } catch (err) {
      this.broken = err instanceof Error ? err.message : String(err);
      console.error(`[${this.opts.name}] YOLO bridge disabled:`, err);
      const b = this.bound;
      this.bound = null;
      b?.untitle();
      for (const e of this.entries) {
        e.mounted = null;
        queueMicrotask(() => {
          if (!e.destroyed) e.view.dispatch({ effects: e.compartment.reconfigure([]) });
        });
      }
      return fallback;
    }
  }
  warnOnce(msg) {
    if (this.warned.has(msg)) return;
    this.warned.add(msg);
    console.warn(`[${this.opts.name}] ${msg}`);
  }
};

// src/editor/typstRender.ts
var import_path4 = require("path");

// src/lsp/fragmentRenderer.ts
var import_path = require("path");

// src/lsp/client.ts
var import_child_process = require("child_process");
var import_url = require("url");
function pathToUri(p) {
  return (0, import_url.pathToFileURL)(p).href;
}
function uriToPath(uri) {
  return (0, import_url.fileURLToPath)(uri);
}
function canonicalUri(uri) {
  try {
    return pathToUri(uriToPath(uri));
  } catch {
    return uri;
  }
}
var LspClient = class {
  constructor(binPath, rootPath, onDiagnostics) {
    this.binPath = binPath;
    this.rootPath = rootPath;
    this.onDiagnostics = onDiagnostics;
  }
  status = "stopped";
  onStatusChange = null;
  proc = null;
  buf = Buffer.alloc(0);
  nextId = 1;
  pending = /* @__PURE__ */ new Map();
  versions = /* @__PURE__ */ new Map();
  diagnosticsByUri = /* @__PURE__ */ new Map();
  notificationHandlers = /* @__PURE__ */ new Map();
  /** Raw server capabilities from the initialize response. */
  serverCapabilities = null;
  /** The file tinymist compiles as main (null: whichever file is focused). */
  mainFile = null;
  configuration = {
    exportPdf: "never",
    formatterMode: "typstyle",
    customizedShowDocument: true,
    typstExtraArgs: []
  };
  diagnostics(uri) {
    return this.diagnosticsByUri.get(uri) ?? [];
  }
  /** The server's process id while it runs. */
  get pid() {
    return this.proc?.pid ?? null;
  }
  async start() {
    this.setStatus("starting");
    this.proc = (0, import_child_process.spawn)(this.binPath, ["lsp"], {
      cwd: this.rootPath,
      stdio: ["pipe", "pipe", "pipe"]
    });
    this.proc.on("error", (err) => {
      console.error("[tinymist] spawn failed:", err);
      this.setStatus("failed");
      this.rejectAll(new Error(`could not start tinymist: ${err.message}`));
    });
    this.proc.on("exit", (code) => {
      if (this.status !== "stopped") {
        console.error(`[tinymist] lsp exited with code ${code}`);
        this.setStatus("failed");
      }
      this.rejectAll(new Error("language server exited"));
    });
    this.proc.stdout?.on("data", (chunk) => this.onData(chunk));
    this.proc.stderr?.on("data", (chunk) => {
      console.debug("[tinymist:lsp]", String(chunk).trimEnd());
    });
    try {
      const initResult = await this.request(
        "initialize",
        {
          processId: process.pid,
          rootUri: pathToUri(this.rootPath),
          workspaceFolders: [
            { uri: pathToUri(this.rootPath), name: "vault" }
          ],
          capabilities: {
            textDocument: {
              synchronization: { didSave: true },
              publishDiagnostics: { relatedInformation: false },
              // What src/editor/shared/lspCompletion.ts handles: contexts,
              // numbered snippets, labelDetails, InsertReplaceEdit ranges and
              // additionalTextEdits (always applied), list item defaults.
              completion: {
                contextSupport: true,
                completionItem: {
                  snippetSupport: true,
                  labelDetailsSupport: true,
                  insertReplaceSupport: true,
                  deprecatedSupport: true,
                  preselectSupport: true,
                  tagSupport: { valueSet: [1] },
                  documentationFormat: ["markdown", "plaintext"]
                },
                completionList: {
                  itemDefaults: [
                    "editRange",
                    "insertTextFormat",
                    "data"
                  ]
                }
              },
              hover: { contentFormat: ["markdown", "plaintext"] },
              definition: {},
              rename: { prepareSupport: false },
              formatting: {},
              semanticTokens: {
                requests: { full: true },
                tokenTypes: [
                  "namespace",
                  "type",
                  "class",
                  "enum",
                  "interface",
                  "struct",
                  "typeParameter",
                  "parameter",
                  "variable",
                  "property",
                  "enumMember",
                  "event",
                  "function",
                  "method",
                  "macro",
                  "keyword",
                  "modifier",
                  "comment",
                  "string",
                  "number",
                  "regexp",
                  "operator",
                  "decorator",
                  "bool",
                  "punct",
                  "escape",
                  "link",
                  "raw",
                  "label",
                  "ref",
                  "heading",
                  "marker",
                  "term",
                  "delim",
                  "pol",
                  "error",
                  "text"
                ],
                tokenModifiers: [
                  "declaration",
                  "definition",
                  "readonly",
                  "static",
                  "deprecated",
                  "abstract",
                  "async",
                  "modification",
                  "documentation",
                  "defaultLibrary",
                  "math",
                  "strong",
                  "emph"
                ],
                formats: ["relative"],
                multilineTokenSupport: false,
                overlappingTokenSupport: false
              }
            },
            workspace: {
              configuration: true,
              workspaceEdit: { documentChanges: true }
            }
          },
          initializationOptions: this.configuration
        },
        2e4
      );
      this.serverCapabilities = initResult?.capabilities ?? null;
      this.notify("initialized", {});
      this.setStatus("running");
    } catch (err) {
      if (this.status !== "stopped") this.setStatus("failed");
      const proc = this.proc;
      this.proc = null;
      if (proc && !proc.killed) proc.kill();
      throw err;
    }
  }
  /** Register a handler for a server->client notification method. */
  onNotification(method, cb) {
    this.notificationHandlers.set(method, cb);
  }
  /** LSP previews use compiler configuration, not the CLI preview inputs. */
  setPreviewSource(source) {
    const args = source ? ["--root", this.rootPath, "--input", `preview-source=${source}`] : [];
    if (JSON.stringify(args) === JSON.stringify(this.configuration.typstExtraArgs)) return;
    this.configuration.typstExtraArgs = args;
    this.notify("workspace/didChangeConfiguration", { settings: this.configuration });
    this.pinMain(this.mainFile);
  }
  /** Pin tinymist's main file (null: follow the focused file again). */
  pinMain(path) {
    this.mainFile = path;
    this.executeCommand("tinymist.pinMain", [path]).catch((err) => {
      console.warn("[tinymist] pinMain failed:", err);
    });
  }
  stop() {
    const proc = this.proc;
    this.setStatus("stopped");
    this.rejectAll(new Error("client stopped"));
    if (!proc) return;
    this.proc = null;
    try {
      this.sendRaw({ jsonrpc: "2.0", id: this.nextId++, method: "shutdown" }, proc);
      this.sendRaw({ jsonrpc: "2.0", method: "exit" }, proc);
    } catch {
    }
    setTimeout(() => {
      if (!proc.killed) proc.kill();
    }, 500);
  }
  didOpen(path, text) {
    const uri = pathToUri(path);
    this.versions.set(uri, 1);
    this.notify("textDocument/didOpen", {
      textDocument: { uri, languageId: "typst", version: 1, text }
    });
  }
  didChange(path, text) {
    this.sendChanges(path, [{ text }]);
  }
  /** Incremental sync: `changes` apply in order, each to the result of the previous. */
  didChangeRanges(path, changes) {
    if (changes.length) this.sendChanges(path, changes);
  }
  sendChanges(path, contentChanges) {
    const uri = pathToUri(path);
    const version = (this.versions.get(uri) ?? 1) + 1;
    this.versions.set(uri, version);
    this.notify("textDocument/didChange", {
      textDocument: { uri, version },
      contentChanges
    });
  }
  didSave(path) {
    this.notify("textDocument/didSave", {
      textDocument: { uri: pathToUri(path) }
    });
  }
  didClose(path) {
    const uri = pathToUri(path);
    this.versions.delete(uri);
    this.notify("textDocument/didClose", { textDocument: { uri } });
  }
  completion(path, pos, context) {
    return this.request(
      "textDocument/completion",
      { textDocument: { uri: pathToUri(path) }, position: pos, context },
      5e3
    );
  }
  /** completionProvider.triggerCharacters from the initialize result. */
  completionTriggerCharacters() {
    const provider = this.serverCapabilities?.completionProvider;
    return provider?.triggerCharacters ?? [];
  }
  hover(path, pos) {
    return this.request(
      "textDocument/hover",
      { textDocument: { uri: pathToUri(path) }, position: pos },
      5e3
    );
  }
  definition(path, pos) {
    return this.request(
      "textDocument/definition",
      { textDocument: { uri: pathToUri(path) }, position: pos },
      5e3
    );
  }
  rename(path, pos, newName) {
    return this.request(
      "textDocument/rename",
      { textDocument: { uri: pathToUri(path) }, position: pos, newName },
      1e4
    );
  }
  formatting(path) {
    return this.request(
      "textDocument/formatting",
      {
        textDocument: { uri: pathToUri(path) },
        options: { tabSize: 2, insertSpaces: true }
      },
      1e4
    );
  }
  semanticTokensFull(path) {
    return this.request(
      "textDocument/semanticTokens/full",
      { textDocument: { uri: pathToUri(path) } },
      1e4
    );
  }
  /**
   * Compile `path` (an open document's text) and return its pages as SVG, never
   * writing a file. The actions object `{write: false}` must be the THIRD argument:
   * as the second it is ignored, `data` comes back null and tinymist writes
   * `<name>.svg` next to the source.
   */
  exportSvg(path, opts = {}, timeoutMs = 15e3) {
    return this.executeCommand("tinymist.exportSvg", [path, opts, { write: false }], timeoutMs);
  }
  executeCommand(command, args, timeoutMs = 15e3) {
    return this.request(
      "workspace/executeCommand",
      { command, arguments: args },
      timeoutMs
    );
  }
  setStatus(s) {
    this.status = s;
    this.onStatusChange?.(s);
  }
  rejectAll(err) {
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    this.pending.clear();
  }
  onData(chunk) {
    this.buf = Buffer.concat([this.buf, chunk]);
    for (; ; ) {
      const headerEnd = this.buf.indexOf("\r\n\r\n");
      if (headerEnd < 0) return;
      const header = this.buf.subarray(0, headerEnd).toString("utf8");
      const m = /Content-Length:\s*(\d+)/i.exec(header);
      if (!m) {
        this.buf = this.buf.subarray(headerEnd + 4);
        continue;
      }
      const len = parseInt(m[1], 10);
      const start = headerEnd + 4;
      if (this.buf.length < start + len) return;
      const body = this.buf.subarray(start, start + len).toString("utf8");
      this.buf = this.buf.subarray(start + len);
      try {
        this.handleMessage(JSON.parse(body));
      } catch (err) {
        console.error("[tinymist] bad message:", err);
      }
    }
  }
  handleMessage(msg) {
    if (msg.method !== void 0 && msg.id !== void 0) {
      let result = null;
      if (msg.method === "workspace/configuration") {
        const items = msg.params?.items ?? [];
        result = items.map(({ section: section2 }) => {
          if (section2 === "tinymist") return this.configuration;
          const key = section2?.replace(/^tinymist\./, "");
          return key && Object.hasOwn(this.configuration, key) ? this.configuration[key] : null;
        });
      } else if (msg.method === "workspace/applyEdit") {
        result = { applied: false };
      }
      this.send({ jsonrpc: "2.0", id: msg.id, result });
      return;
    }
    if (msg.method !== void 0) {
      if (msg.method === "textDocument/publishDiagnostics") {
        const params = msg.params;
        const uri = canonicalUri(params.uri);
        this.diagnosticsByUri.set(uri, params.diagnostics ?? []);
        this.onDiagnostics(uri);
        return;
      }
      const handler = this.notificationHandlers.get(msg.method);
      if (handler) {
        try {
          handler(msg.params);
        } catch (err) {
          console.error(`[tinymist] ${msg.method} handler failed:`, err);
        }
      }
      return;
    }
    if (msg.id !== void 0) {
      const p = this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.error) p.reject(new Error(msg.error.message ?? "LSP error"));
      else p.resolve(msg.result);
    }
  }
  request(method, params, timeoutMs) {
    if (!this.proc) return Promise.reject(new Error("not started"));
    const id = this.nextId++;
    return new Promise((resolve4, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${method} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      this.pending.set(id, { resolve: resolve4, reject, timer });
      this.send({ jsonrpc: "2.0", id, method, params });
    });
  }
  notify(method, params) {
    this.send({ jsonrpc: "2.0", method, params });
  }
  send(msg) {
    if (!this.proc) return;
    this.sendRaw(msg, this.proc);
  }
  sendRaw(msg, proc) {
    const json = JSON.stringify(msg);
    proc.stdin?.write(
      `Content-Length: ${Buffer.byteLength(json, "utf8")}\r
\r
${json}`
    );
  }
};

// src/lsp/fragmentRenderer.ts
var FRAGMENT_DOC = ".obsidian-tinymist-fragment.typ";
var FRAGMENT_MARK = "#010203";
var FragmentError = class extends Error {
  constructor(message, line = null) {
    super(message);
    this.line = line;
  }
};
var TypstFragmentRenderer = class {
  constructor(opts) {
    this.opts = opts;
    this.idleMs = opts.idleMs ?? 5 * 60 * 1e3;
    this.timeoutMs = opts.timeoutMs ?? 5e3;
  }
  client = null;
  clientBin = null;
  starting = null;
  /** Virtual documents the running process has open. */
  opened = /* @__PURE__ */ new Set();
  /** The last render queued per virtual document: change+export pairs never interleave. */
  queues = /* @__PURE__ */ new Map();
  inFlight = 0;
  /** Calls of `stop`: a render they interrupt runs once more. */
  stops = 0;
  idleTimer = null;
  disposed = false;
  idleMs;
  timeoutMs;
  /** The renderer process id while one runs. */
  get pid() {
    return this.client?.pid ?? null;
  }
  /**
   * The fragment's page of `source` compiled as the virtual document of folder `dir`, as SVG
   * text. Rejects with a FragmentError carrying Typst's message when the source fails,
   * with a plain Error when rendering is not possible (no binary, a timeout, a crash).
   */
  render(dir, source) {
    if (this.disposed) return Promise.reject(new Error("the fragment renderer was disposed"));
    const path = (0, import_path.join)(dir, FRAGMENT_DOC);
    const prev = this.queues.get(path) ?? Promise.resolve();
    const run = prev.then(
      () => this.exportRetried(path, source),
      () => this.exportRetried(path, source)
    );
    this.queues.set(path, run);
    const done = () => {
      if (this.queues.get(path) === run) this.queues.delete(path);
    };
    run.then(done, done);
    return run;
  }
  /**
   * Kill the process (a settings save); the next render starts a new one, and renders it
   * interrupted run once more there.
   */
  stop() {
    this.stops++;
    this.shutdown();
  }
  /** Kill the process for good (plugin unload): later renders reject. */
  dispose() {
    this.disposed = true;
    this.shutdown();
  }
  shutdown() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    const client = this.client;
    this.client = null;
    this.clientBin = null;
    this.starting = null;
    this.opened.clear();
    client?.stop();
  }
  /** exportOne, once more when `stop` interrupted it: that says nothing about the formula. */
  async exportRetried(path, source) {
    const stops = this.stops;
    try {
      return await this.exportOne(path, source);
    } catch (err) {
      if (this.stops === stops || this.disposed || err instanceof FragmentError) throw err;
      return this.exportOne(path, source);
    }
  }
  async exportOne(path, source) {
    this.inFlight++;
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    const deadline = Date.now() + this.timeoutMs;
    try {
      const lsp = await this.started(deadline);
      if (!this.opened.has(path)) {
        this.opened.add(path);
        lsp.didOpen(path, source);
      }
      lsp.didChange(path, source);
      let res;
      try {
        res = await lsp.exportSvg(path, {}, Math.max(deadline - Date.now(), 1));
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const typst = typstExportError(message, this.opts.root);
        if (typst) throw typst;
        if (!/timed out/.test(message)) throw new Error(message);
        if (this.client === lsp) this.shutdown();
        throw this.tooLong();
      }
      const pages = (res?.items ?? []).map((item) => item.data ? Buffer.from(item.data, "base64").toString("utf8") : "");
      const svg = pages.filter((page) => page.includes(`fill="${FRAGMENT_MARK}"`)).at(-1) ?? pages.at(-1);
      if (!svg) throw new Error("tinymist returned no SVG");
      return svg;
    } finally {
      this.inFlight--;
      this.armIdle();
    }
  }
  tooLong() {
    return new Error(`rendering took longer than ${this.timeoutMs / 1e3} s`);
  }
  /**
   * The running process, once started within the render's time. A slower start goes on
   * for the next render (the first launch of a binary can be slow); one that never
   * answers ends at LspClient's initialize timeout.
   */
  async started(deadline) {
    let timer;
    const late = new Promise((resolve4) => timer = setTimeout(() => resolve4(null), deadline - Date.now()));
    try {
      const lsp = await Promise.race([this.ensureClient(), late]);
      if (lsp) return lsp;
    } finally {
      clearTimeout(timer);
    }
    throw this.tooLong();
  }
  ensureClient() {
    if (this.disposed) return Promise.reject(new Error("the fragment renderer was disposed"));
    const bin = this.opts.bin();
    if (!bin) return Promise.reject(new Error("tinymist binary not found"));
    if (this.client && (this.clientBin !== bin || this.client.status === "failed")) this.shutdown();
    const client = this.client;
    if (client?.status === "running") return Promise.resolve(client);
    if (!this.starting) {
      const next = new LspClient(bin, this.opts.root, () => {
      });
      this.client = next;
      this.clientBin = bin;
      this.opened.clear();
      this.starting = next.start().then(
        () => {
          if (this.client === next) this.starting = null;
          return next;
        },
        (err) => {
          if (this.client === next) this.shutdown();
          throw err;
        }
      );
    }
    return this.starting;
  }
  armIdle() {
    if (this.inFlight > 0 || !this.client) return;
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      if (this.inFlight === 0) this.shutdown();
    }, this.idleMs);
  }
};
function typstExportError(message, root) {
  const m = /not available for export: "([\s\S]*)"\s*$/.exec(message);
  if (!m) return null;
  const text = m[1].replace(
    /\\(u\{([0-9a-fA-F]+)\}|.)/g,
    (_, c, hex) => hex ? String.fromCodePoint(parseInt(hex, 16)) : c === "n" ? "\n" : c === "t" ? "	" : c
  );
  const out = [];
  let line = null;
  let errors = 0;
  for (const row of text.split("\n")) {
    const error = /^error: (.*)$/.exec(row);
    const at = /^\s*┌─ (.*?):(\d+):\d+\s*$/.exec(row);
    const hint = /^\s*= hint: (.*)$/.exec(row);
    if (error) {
      out.push(error[1]);
      errors++;
    } else if (hint) out.push(`hint: ${hint[1]}`);
    else if (at && out.length) {
      if ((0, import_path.basename)(at[1]) === FRAGMENT_DOC) {
        if (line === null && errors === 1) line = +at[2];
      } else {
        out[out.length - 1] += ` (${vaultPath(at[1], root)}:${at[2]})`;
      }
    }
  }
  return out.length ? new FragmentError([...new Set(out)].join("\n"), line) : null;
}
function vaultPath(file, root) {
  const rel = (0, import_path.relative)(root, file);
  return rel.startsWith("..") || (0, import_path.isAbsolute)(rel) ? (0, import_path.basename)(file) : rel.split(import_path.sep).join("/");
}

// src/editor/shared/livePreview.ts
var import_lint2 = require("@codemirror/lint");
var import_search2 = require("@codemirror/search");
var import_state5 = require("@codemirror/state");
var import_view4 = require("@codemirror/view");
var LIVE_MAX_LINES = 1e4;
var livePreviewCompartment = new import_state5.Compartment();
var refreshLive = import_state5.StateEffect.define();
var NO_INPUT = { focused: false, mouse: false };
var setFocus = import_state5.StateEffect.define();
var setMouse = import_state5.StateEffect.define();
var inputField = import_state5.StateField.define({
  create: () => NO_INPUT,
  update(v, tr) {
    for (const e of tr.effects) {
      if (e.is(setFocus) && e.value !== v.focused) v = { ...v, focused: e.value };
      else if (e.is(setMouse) && e.value !== v.mouse) v = { ...v, mouse: e.value };
    }
    return v;
  }
});
var inputOf = (state) => state.field(inputField, false) ?? NO_INPUT;
var revealing = (state) => inputOf(state).focused || (0, import_search2.searchPanelOpen)(state);
var InputPlugin = class {
  constructor(view) {
    this.view = view;
    this.win = view.dom.ownerDocument.defaultView ?? window;
    this.win.addEventListener("mouseup", this.up, true);
    this.win.addEventListener("dragend", this.up, true);
    this.win.addEventListener("blur", this.up);
    this.syncFocus();
  }
  win;
  destroyed = false;
  focusSyncPending = false;
  update() {
    if (this.view.hasFocus !== inputOf(this.view.state).focused) this.syncFocus();
  }
  syncFocus() {
    if (this.focusSyncPending) return;
    this.focusSyncPending = true;
    queueMicrotask(() => {
      this.focusSyncPending = false;
      const { view } = this;
      if (view.composing) return;
      if (!this.destroyed && view.hasFocus !== inputOf(view.state).focused) {
        const state = view.state;
        const effects = state.facet(import_view4.EditorView.focusChangeEffect).flatMap((f) => f(state, view.hasFocus) ?? []);
        view.dispatch({ effects });
      }
    });
  }
  up = () => {
    setTimeout(() => {
      const { view } = this;
      if (this.destroyed || !inputOf(view.state).mouse) return;
      view.dispatch({ effects: setMouse.of(false) });
      if (isLive(view.state)) keepHeadInView(view);
    });
  };
  destroy() {
    this.destroyed = true;
    this.win.removeEventListener("mouseup", this.up, true);
    this.win.removeEventListener("dragend", this.up, true);
    this.win.removeEventListener("blur", this.up);
  }
};
var inputPlugin = import_view4.ViewPlugin.fromClass(InputPlugin, {
  eventHandlers: {
    // Runs before CodeMirror's own mousedown, so the selection it sets is already frozen.
    mousedown(e, view) {
      if (e.button === 0 && isLive(view.state) && !inputOf(view.state).mouse) {
        view.dispatch({ effects: setMouse.of(true) });
      }
      return false;
    },
    compositionend(_e, view) {
      setTimeout(() => {
        if (isLive(view.state)) view.dispatch({ effects: refreshLive.of(null) });
      });
      return false;
    }
  }
});
var keepHeadKey = {};
function keepHeadInView(view) {
  const head = view.state.selection.main.head;
  view.requestMeasure({
    key: keepHeadKey,
    read(v) {
      const at = v.coordsAtPos(head);
      const box = v.scrollDOM.getBoundingClientRect();
      return !at || at.top < box.top || at.bottom > box.bottom;
    },
    write(off, v) {
      if (!off || v.state.selection.main.head !== head) return;
      queueMicrotask(() => v.dispatch({ effects: import_view4.EditorView.scrollIntoView(head, { y: "nearest" }) }));
    }
  });
}
var INPUT = [
  inputField,
  inputPlugin,
  import_view4.EditorView.focusChangeEffect.of((_state, focusing) => setFocus.of(focusing))
];
function liveInput() {
  return INPUT;
}
var CACHE_SIZE = 2e3;
var CACHE_SLACK = 200;
var BUDGET_MS = 8;
var PREFETCH_CHUNK = 50;
var IDLE_TIMEOUT_MS = 200;
var SAMPLES = 1e3;
var now = () => performance.now();
function land(landed, job) {
  let keys = landed.get(job.view);
  if (!keys) landed.set(job.view, keys = /* @__PURE__ */ new Set());
  keys.add(job.req.key);
}
function frame(win, f) {
  if (typeof win.requestAnimationFrame === "function") win.requestAnimationFrame(() => f());
  else setTimeout(f, 16);
}
function idle(win, f) {
  const ric = win.requestIdleCallback;
  if (typeof ric === "function") ric.call(win, f, { timeout: IDLE_TIMEOUT_MS });
  else setTimeout(() => f({ didTimeout: true, timeRemaining: () => 0 }), 50);
}
function record(samples, ms) {
  samples.push(ms);
  if (samples.length > SAMPLES) samples.splice(0, samples.length - SAMPLES);
}
function percentile(samples, p) {
  if (!samples.length) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  return +sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))].toFixed(2);
}
var messageOf = (e) => e instanceof Error ? e.message : String(e);
var isPromise = (v) => typeof v?.then === "function";
var SHOWN = "~";
var EPOCH_FREE = "*|";
var RenderStore = class {
  constructor(renderer) {
    this.renderer = renderer;
    this.epoch = renderer.epoch;
  }
  epoch;
  cache = /* @__PURE__ */ new Map();
  /**
   * Successful renders of earlier epochs by request identity (the key without its epoch),
   * oldest first: shown in place of a request of this epoch until its own result is cached.
   */
  previous = /* @__PURE__ */ new Map();
  views = /* @__PURE__ */ new Set();
  /**
   * The keys of the asynchronous renders in flight: one, except when a kind answers with a
   * promise for the first time while another is in flight (at most one more per kind).
   */
  inflight = /* @__PURE__ */ new Set();
  /**
   * Per request kind: it has answered with a promise (true: one at a time) or only
   * synchronously (false: renders while another is in flight, as a kind not seen yet does).
   */
  kinds = /* @__PURE__ */ new Map();
  pumpQueued = false;
  /** A run went over its budget: the next frame goes on with it. */
  frameQueued = false;
  idleQueued = false;
  /** Size at which the next eviction pass runs. */
  limit = CACHE_SIZE + CACHE_SLACK;
  /** Prefetch renders left in the current idle chunk (async renders continue it). */
  chunkLeft = 0;
  unsubscribe = null;
  renders = 0;
  hits = 0;
  misses = 0;
  renderTimes = [];
  builds = 0;
  buildTimes = [];
  /**
   * When the renderer moved to a new epoch: empty the cache but for epoch-free requests,
   * keeping its successful renders (and those of earlier epochs not rendered again yet) to
   * show until the new ones land.
   */
  sync() {
    if (this.renderer.epoch === this.epoch) return;
    const prefix = `${this.epoch}|`;
    for (const [key, result] of this.cache) {
      if (key.startsWith(EPOCH_FREE)) continue;
      this.cache.delete(key);
      if (!result.ok || !key.startsWith(prefix)) continue;
      const id = key.slice(prefix.length);
      this.previous.delete(id);
      this.previous.set(id, result);
    }
    this.epoch = this.renderer.epoch;
    if (this.size > this.limit) this.evict();
  }
  /** Renders held: this epoch's and earlier ones still waiting to be shown again. */
  get size() {
    return this.cache.size + this.previous.size;
  }
  get(key) {
    return this.cache.get(key);
  }
  /**
   * The request's identity: its key without this epoch (null for a key of another epoch, and
   * for an epoch-free one, which a new epoch keeps as it is).
   */
  identity(key) {
    const prefix = `${this.epoch}|`;
    return key.startsWith(prefix) ? key.slice(prefix.length) : null;
  }
  /**
   * The rendering an earlier epoch made for `key`'s request, to show while its own render is
   * pending; `used` records it (kept from eviction while shown).
   */
  shown(key, used) {
    const id = this.identity(key);
    const result = id === null ? void 0 : this.previous.get(id);
    if (result) used.add(SHOWN + id);
    return result;
  }
  put(key, result) {
    this.cache.delete(key);
    this.cache.set(key, result);
    const id = this.identity(key);
    if (id !== null) this.previous.delete(id);
    if (this.size > this.limit) this.evict();
  }
  /**
   * Drop the oldest renders no attached view's last build used, earlier epochs' first (losing
   * one only shows a construct's source until its new render lands).
   */
  evict() {
    const used = [];
    for (const view of this.views) {
      const value = view.state.field(liveField, false);
      if (value) used.push(value.used);
    }
    for (const id of this.previous.keys()) {
      if (this.size <= CACHE_SIZE) break;
      if (!used.some((u) => u.has(SHOWN + id))) this.previous.delete(id);
    }
    for (const key of this.cache.keys()) {
      if (this.size <= CACHE_SIZE) break;
      if (!used.some((u) => u.has(key))) this.cache.delete(key);
    }
    this.limit = Math.max(CACHE_SIZE, this.size) + CACHE_SLACK;
  }
  get pending() {
    let n = 0;
    for (const view of this.views) n += view.state.field(liveField, false)?.missing.size ?? 0;
    return n;
  }
  attach(view) {
    this.views.add(view);
    if (this.views.size === 1 && this.renderer.subscribe) {
      this.unsubscribe = this.renderer.subscribe(() => {
        this.sync();
        for (const v of this.views) refreshSoon(v, null);
      });
    }
  }
  detach(view) {
    this.views.delete(view);
    this.limit = CACHE_SIZE + CACHE_SLACK;
    if (this.views.size) return;
    this.unsubscribe?.();
    this.unsubscribe = null;
  }
  get win() {
    const first = this.views.values().next().value;
    return first?.dom.ownerDocument.defaultView ?? window;
  }
  /** Render what the attached views miss (in a microtask: before the next paint). */
  schedule() {
    if (this.pumpQueued || this.frameQueued) return;
    this.pumpQueued = true;
    queueMicrotask(() => {
      this.pumpQueued = false;
      this.pump();
    });
  }
  /**
   * Every attached view's misses: those in its viewport in document order, then the rest,
   * nearest to the viewport first.
   */
  collect() {
    const visible = [];
    const rest = [];
    for (const view of this.views) {
      const value = view.state.field(liveField, false);
      if (!value?.missing.size || value.epoch !== this.epoch) continue;
      const { from, to } = view.viewport;
      for (const { req } of value.missing.values()) {
        if (this.inflight.has(req.key)) continue;
        if (req.pos >= from && req.pos <= to) visible.push({ req, view });
        else rest.push({ req, view, dist: req.pos < from ? from - req.pos : req.pos - to });
      }
    }
    rest.sort((a, b) => a.dist - b.dist);
    return { visible, rest };
  }
  /** `job` waits for the asynchronous render in flight: its kind has answered with a promise. */
  waits(job) {
    return this.inflight.size > 0 && this.kinds.get(job.req.kind) === true;
  }
  /**
   * An asynchronous render is in flight and no kind is known to answer synchronously (Typst):
   * nothing to do before it lands.
   */
  get blocked() {
    if (!this.inflight.size) return false;
    for (const async of this.kinds.values()) if (!async) return false;
    return true;
  }
  pump() {
    if (this.blocked || !this.views.size) return;
    const start = now();
    const landed = /* @__PURE__ */ new Map();
    const { visible, rest } = this.collect();
    for (const job of visible) {
      if (this.cache.has(job.req.key)) {
        land(landed, job);
        continue;
      }
      if (this.waits(job)) continue;
      if (now() - start > BUDGET_MS) {
        this.frameQueued = true;
        frame(this.win, () => {
          this.frameQueued = false;
          this.pump();
        });
        this.landed(landed, false);
        return;
      }
      this.start(job, landed);
    }
    this.landed(landed, false);
    if (this.blocked || !rest.length) return;
    if (this.chunkLeft > 0) this.prefetch(null);
    else this.prefetchIdle();
  }
  prefetchIdle() {
    if (this.idleQueued) return;
    this.idleQueued = true;
    idle(this.win, (deadline) => {
      this.idleQueued = false;
      this.chunkLeft = PREFETCH_CHUNK;
      this.prefetch(deadline);
    });
  }
  /** Render part of what is out of view (chunks of PREFETCH_CHUNK per idle callback). */
  prefetch(deadline) {
    if (this.blocked || !this.views.size) return;
    const { visible, rest } = this.collect();
    if (visible.some((j) => !this.cache.has(j.req.key) && !this.waits(j))) return this.schedule();
    const landed = /* @__PURE__ */ new Map();
    let more = false;
    for (const job of rest) {
      if (this.cache.has(job.req.key)) {
        land(landed, job);
        continue;
      }
      if (this.waits(job)) continue;
      if (this.chunkLeft <= 0 || deadline && !deadline.didTimeout && deadline.timeRemaining() <= 0) {
        more = true;
        break;
      }
      this.chunkLeft--;
      this.start(job, landed);
    }
    this.landed(landed, true);
    if (more) {
      this.chunkLeft = 0;
      this.prefetchIdle();
    } else if (!this.inflight.size) this.chunkLeft = 0;
  }
  /**
   * Render one request. One that goes asynchronous is in flight until it lands (then the
   * scheduler runs again); its kind waits for it from then on.
   */
  start(job, landed) {
    const { req } = job;
    const epoch = this.epoch;
    const t0 = now();
    let out;
    try {
      out = this.renderer.render(req);
    } catch (e) {
      out = { ok: false, message: messageOf(e) };
    }
    this.renders++;
    if (!isPromise(out)) {
      if (!this.kinds.has(req.kind)) this.kinds.set(req.kind, false);
      record(this.renderTimes, now() - t0);
      this.put(req.key, out);
      land(landed, job);
      return;
    }
    this.kinds.set(req.kind, true);
    this.inflight.add(req.key);
    void out.then(
      (r) => r,
      (e) => ({ ok: false, message: messageOf(e) })
    ).then((r) => {
      this.inflight.delete(req.key);
      record(this.renderTimes, now() - t0);
      if (req.key.startsWith(EPOCH_FREE) || epoch === this.renderer.epoch && epoch === this.epoch) {
        this.put(req.key, r);
        this.renderer.flush?.();
        for (const view of this.views) {
          if (view.state.field(liveField, false)?.missing.has(req.key)) refreshSoon(view, [req.key]);
        }
      }
      this.schedule();
    });
  }
  /** Renders of this batch landed: flush, then one refresh per view (now, or next frame). */
  landed(landed, soon) {
    if (!landed.size) return;
    this.renderer.flush?.();
    for (const [view, keys] of landed) {
      if (soon) refreshSoon(view, keys);
      else refreshNow(view, keys);
    }
  }
};
var stores = /* @__PURE__ */ new WeakMap();
function storeFor(renderer) {
  let store = stores.get(renderer);
  if (!store) stores.set(renderer, store = new RenderStore(renderer));
  return store;
}
var refreshQueue = /* @__PURE__ */ new WeakMap();
function refreshNow(view, keys) {
  if (!view.state.field(liveField, false)) return;
  if (inputOf(view.state).mouse || view.composing) return;
  view.dispatch({ effects: refreshLive.of(keys ? [...keys] : null) });
}
function refreshSoon(view, keys) {
  const queued = refreshQueue.get(view);
  if (queued) {
    if (!keys) queued.keys = null;
    else if (queued.keys) for (const key of keys) queued.keys.add(key);
    return;
  }
  refreshQueue.set(view, { keys: keys ? new Set(keys) : null });
  frame(view.dom.ownerDocument.defaultView ?? window, () => {
    const q = refreshQueue.get(view);
    refreshQueue.delete(view);
    refreshNow(view, q?.keys ?? null);
  });
}
var liveConfig = import_state5.Facet.define({
  combine: (values) => values[0] ?? null
});
var Intervals = class {
  constructor(items) {
    this.items = items;
    this.order = items.map((_c, i) => i);
    if (!items.every((c, i) => i === 0 || items[i - 1].from <= c.from)) {
      this.order.sort((a, b) => items[a].from - items[b].from);
    }
    this.froms = this.order.map((i) => items[i].from);
    this.maxTo = [];
    let max = -1;
    for (const i of this.order) this.maxTo.push(max = Math.max(max, items[i].to));
  }
  /** Indices into the items given, sorted by `from`. */
  order;
  froms;
  maxTo;
  /** How many sorted items start at or before `pos`. */
  upTo(pos) {
    let lo = 0;
    let hi = this.froms.length;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      if (this.froms[mid] <= pos) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  /** Some item intersects [from, to] (inclusive). */
  touches(from, to) {
    const n = this.upTo(to);
    return n > 0 && this.maxTo[n - 1] >= from;
  }
  /** The indices (into the items given) of those intersecting [from, to]. */
  each(from, to, f) {
    for (let k = this.upTo(to) - 1; k >= 0 && this.maxTo[k] >= from; k--) {
      if (this.items[this.order[k]].to >= from) f(this.order[k]);
    }
  }
};
var scans = /* @__PURE__ */ new WeakMap();
var failedScans = /* @__PURE__ */ new WeakSet();
function scanOf(language, state) {
  const { doc } = state;
  let perDoc = scans.get(language);
  if (!perDoc) scans.set(language, perDoc = /* @__PURE__ */ new WeakMap());
  let scan = perDoc.get(doc);
  if (!scan) {
    let constructs;
    try {
      constructs = language.scan(doc);
    } catch (e) {
      if (!failedScans.has(language)) (0, import_view4.logException)(state, e, "live preview scan");
      failedScans.add(language);
      constructs = [];
    }
    let spans = constructs;
    let of = constructs.map((_c, i) => i);
    if (language.reveals) {
      const narrowed = [];
      of = [];
      try {
        constructs.forEach((c, i) => {
          for (const [from, to] of language.reveals(c) ?? [[c.from, c.to]]) {
            narrowed.push({ from, to });
            of.push(i);
          }
        });
        spans = narrowed;
      } catch (e) {
        if (!failedScans.has(language)) (0, import_view4.logException)(state, e, "live preview reveals");
        failedScans.add(language);
        of = constructs.map((_c, i) => i);
      }
    }
    perDoc.set(doc, scan = { constructs, touched: new Intervals(spans), of });
  }
  return scan;
}
var touchesRanges = (ranges, from, to) => ranges.some((r) => r.from <= to && r.to >= from);
var EMPTY_MISSING = /* @__PURE__ */ new Map();
var EMPTY_USED = /* @__PURE__ */ new Set();
function emptyValue(focused, active) {
  return {
    focused,
    blocks: import_view4.Decoration.none,
    inline: import_view4.Decoration.none,
    marks: import_view4.Decoration.none,
    wraps: import_state5.RangeSet.empty,
    missing: EMPTY_MISSING,
    used: EMPTY_USED,
    active,
    stale: false,
    epoch: -1
  };
}
function decorateAll(state, cfg, store, focused, constructs, used) {
  const { doc } = state;
  const ranges = focused ? state.selection.ranges : [];
  const touch = (from, to) => touchesRanges(ranges, from, to);
  let errors = null;
  const kept = [];
  const marks = [];
  const wraps = [];
  const missing = /* @__PURE__ */ new Map();
  let current = 0;
  const ctx = {
    state,
    touch,
    touchLines: (from, to) => touch(doc.lineAt(from).from, doc.lineAt(to).to),
    hasError(from, to) {
      if (!errors) {
        const spans2 = [];
        (0, import_lint2.forEachDiagnostic)(state, (d, dFrom, dTo) => {
          if (d.severity === "error") spans2.push({ from: dFrom, to: dTo });
        });
        errors = { spans: spans2, index: new Intervals(spans2) };
      }
      const { spans } = errors;
      let found = false;
      errors.index.each(from, to, (i) => {
        const d = spans[i];
        if (d.from === d.to || d.to > from && d.from < to) found = true;
      });
      return found;
    },
    request: (kind, src, display, pos, epochFree) => ({
      key: `${epochFree ? EPOCH_FREE : `${store.epoch}|`}${kind}|${display ? 1 : 0}|${src}`,
      src,
      display,
      kind,
      pos
    }),
    result(req) {
      used.add(req.key);
      const hit = store.get(req.key);
      if (hit) {
        store.hits++;
        return hit;
      }
      store.misses++;
      const miss = missing.get(req.key);
      if (miss) miss.at.push(current);
      else missing.set(req.key, { req, at: [current] });
      return store.shown(req.key, used);
    },
    peek(req) {
      used.add(req.key);
      return store.get(req.key);
    },
    replace(from, to, deco) {
      let lo = 0;
      let hi = kept.length;
      while (lo < hi) {
        const mid = lo + hi >> 1;
        if (kept[mid].from < from) lo = mid + 1;
        else hi = mid;
      }
      if (lo > 0 && kept[lo - 1].to > from && kept[lo - 1].from < to) return;
      for (let i = lo; i < kept.length && kept[i].from < to; i++) {
        if (kept[i].to > from) return;
      }
      kept.splice(lo, 0, { from, to, deco });
    },
    mark: (from, to, deco) => void marks.push(deco.range(from, to)),
    point: (pos, deco) => void marks.push(deco.range(pos)),
    wrap: (from, to, spec) => void wraps.push(import_view4.BlockWrapper.create(spec).range(from, to))
  };
  let failed = false;
  for (const c of constructs) {
    current = c.from;
    try {
      cfg.language.decorate(c, ctx);
    } catch (e) {
      if (!failed) (0, import_view4.logException)(state, e, "live preview");
      failed = true;
    }
  }
  const blocks = [];
  const inline = [];
  let lineEnd2 = -1;
  for (const k of kept) {
    const range = k.deco.range(k.from, k.to);
    if (k.from > lineEnd2) lineEnd2 = doc.lineAt(k.from).to;
    if (k.deco.spec.block || k.to > lineEnd2) blocks.push(range);
    else inline.push(range);
  }
  return { blocks, inline, marks, wraps, missing };
}
function build(state, cfg, focused) {
  const t0 = now();
  const store = storeFor(cfg.renderer);
  store.sync();
  if (state.doc.lines > (cfg.maxLines ?? LIVE_MAX_LINES)) return emptyValue(focused, false);
  const used = /* @__PURE__ */ new Set();
  const out = decorateAll(state, cfg, store, focused, scanOf(cfg.language, state).constructs, used);
  store.builds++;
  record(store.buildTimes, now() - t0);
  return {
    focused,
    blocks: import_view4.Decoration.set(out.blocks, true),
    inline: import_view4.Decoration.set(out.inline, true),
    marks: import_view4.Decoration.set(out.marks, true),
    wraps: out.wraps.length ? import_view4.BlockWrapper.set(out.wraps, true) : import_state5.RangeSet.empty,
    missing: out.missing,
    used,
    active: true,
    stale: false,
    epoch: store.epoch
  };
}
var PATCH_MAX = 400;
function merge(spans) {
  spans.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [from, to] of spans) {
    const last = out[out.length - 1];
    if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
  }
  return out;
}
function patch(value, state, cfg, focused, spans) {
  const store = storeFor(cfg.renderer);
  if (!value.active || value.epoch !== store.epoch || cfg.renderer.epoch !== store.epoch) return null;
  const t0 = now();
  const { doc } = state;
  const scan = scanOf(cfg.language, state);
  const lines = (from, to) => [doc.lineAt(from).from, doc.lineAt(to).to];
  let region = merge(spans.map(([from, to]) => lines(from, to)));
  const picked = /* @__PURE__ */ new Set();
  for (let grew = true; grew; ) {
    grew = false;
    const spans2 = [...region];
    for (const [from, to] of region) {
      scan.touched.each(from, to, (k) => {
        const i = scan.of[k];
        if (picked.has(i)) return;
        picked.add(i);
        grew = true;
        spans2.push(lines(scan.constructs[i].from, scan.constructs[i].to));
      });
    }
    if (picked.size > PATCH_MAX) return null;
    region = merge(spans2);
  }
  const constructs = [...picked].sort((a, b) => a - b).map((i) => scan.constructs[i]);
  const used = value.used;
  const out = decorateAll(state, cfg, store, focused, constructs, used);
  const inside = (from, to) => region.some(([f, t]) => f <= from && to <= t);
  const drop = {
    sort: true,
    filter: (from, to) => !inside(from, to),
    filterFrom: region[0][0],
    filterTo: region[region.length - 1][1]
  };
  const missing = /* @__PURE__ */ new Map();
  for (const [key, miss] of value.missing) {
    const at = miss.at.filter((p) => !inside(p, p));
    if (at.length) missing.set(key, at.length === miss.at.length ? miss : { req: miss.req, at });
  }
  for (const [key, miss] of out.missing) {
    const had = missing.get(key);
    missing.set(key, had ? { req: had.req, at: [...had.at, ...miss.at] } : miss);
  }
  store.builds++;
  record(store.buildTimes, now() - t0);
  return {
    ...value,
    blocks: value.blocks.update({ add: out.blocks, ...drop }),
    inline: value.inline.update({ add: out.inline, ...drop }),
    marks: value.marks.update({ add: out.marks, ...drop }),
    wraps: value.wraps.update({ add: out.wraps, ...drop }),
    missing
  };
}
function patchLanded(value, state, cfg, keys) {
  const spans = [];
  for (const key of keys) for (const p of value.missing.get(key)?.at ?? []) spans.push([p, p]);
  if (!spans.length) return value;
  return patch(value, state, cfg, value.focused, spans);
}
function mapValue(value, changes) {
  return {
    ...value,
    blocks: value.blocks.map(changes),
    inline: value.inline.map(changes),
    marks: value.marks.map(changes),
    wraps: value.wraps.map(changes),
    stale: true
  };
}
function onConstruct(state, cfg, sel) {
  const { doc } = state;
  const { touched } = scanOf(cfg.language, state);
  return sel.ranges.some((r) => touched.touches(doc.lineAt(r.from).from, doc.lineAt(r.to).to));
}
var liveField = import_state5.StateField.define({
  create(state) {
    const cfg = state.facet(liveConfig);
    return cfg ? build(state, cfg, revealing(state)) : emptyValue(false, false);
  },
  update(value, tr) {
    const cfg = tr.state.facet(liveConfig);
    if (!cfg) return value;
    const focused = revealing(tr.state);
    let full = false;
    let landed = null;
    for (const e of tr.effects) {
      if (!e.is(refreshLive)) continue;
      if (e.value) (landed ??= []).push(...e.value);
      else full = true;
    }
    const refresh = full || landed !== null;
    if (!refresh && !tr.reconfigured && (inputOf(tr.state).mouse || tr.isUserEvent("input.type.compose"))) {
      return tr.docChanged ? mapValue(value, tr.changes) : value;
    }
    const rebuild = full || tr.docChanged || tr.reconfigured || value.stale || focused !== value.focused || inputOf(tr.startState).mouse || tr.effects.some((e) => e.is(import_lint2.setDiagnosticsEffect)) || landed !== null && !!tr.selection;
    if (rebuild) return build(tr.state, cfg, focused);
    if (landed) return patchLanded(value, tr.state, cfg, landed) ?? build(tr.state, cfg, focused);
    if (!tr.selection || !focused || !value.active) return value;
    if (!onConstruct(tr.startState, cfg, tr.startState.selection) && !onConstruct(tr.state, cfg, tr.selection)) {
      return value;
    }
    const moved = [...tr.startState.selection.ranges, ...tr.selection.ranges].map((r) => [r.from, r.to]);
    return patch(value, tr.state, cfg, true, moved) ?? build(tr.state, cfg, focused);
  },
  provide: (f) => [
    import_view4.EditorView.decorations.from(f, (v) => v.blocks),
    import_view4.EditorView.decorations.of((view) => inlineNearViewport(view, view.state.field(f, false))),
    import_view4.EditorView.decorations.from(f, (v) => v.marks),
    import_view4.EditorView.blockWrappers.from(f, (v) => v.wraps),
    // Replaced ranges are atomic: arrows, Backspace and clicks step over them instead of
    // landing in hidden positions. Marks and point widgets are not.
    import_view4.EditorView.atomicRanges.of((view) => view.state.field(f, false)?.blocks ?? import_view4.Decoration.none),
    import_view4.EditorView.atomicRanges.of((view) => view.state.field(f, false)?.inline ?? import_view4.Decoration.none)
  ]
});
var INLINE_MARGIN = 4e3;
var inlineWindows = /* @__PURE__ */ new WeakMap();
function inlineNearViewport(view, value) {
  if (!value?.inline.size) return import_view4.Decoration.none;
  const { doc, selection } = view.state;
  const { from, to } = view.viewport;
  const ends = [selection.main.anchor, selection.main.head];
  const within = (spans2, pos) => spans2.some(([f, t]) => f <= pos && pos <= t);
  const last = inlineWindows.get(view);
  if (last && last.value === value && last.spans[0][0] <= from && to <= last.spans[0][1] && ends.every((p) => within(last.spans, p))) {
    return last.set;
  }
  const spans = [[Math.max(0, from - INLINE_MARGIN), Math.min(doc.length, to + INLINE_MARGIN)]];
  for (const p of ends) {
    if (within(spans, p)) continue;
    const line = doc.lineAt(p);
    spans.push([line.from, line.to]);
  }
  const ranges = [];
  for (const [f, t] of merge(spans.map(([a, b]) => [a, b]))) {
    value.inline.between(f, t, (a, b, deco) => {
      if (a >= f && a <= t) ranges.push(deco.range(a, b));
    });
  }
  const set = import_view4.Decoration.set(ranges, true);
  inlineWindows.set(view, { value, spans, set });
  return set;
}
var drawn = /* @__PURE__ */ new WeakMap();
var drawnViewport = import_view4.ViewPlugin.define((view) => {
  drawn.set(view.state, view.viewport);
  return { update: (u) => void drawn.set(u.state, u.view.viewport) };
});
function hiddenRun(deco, doc, lo, hi) {
  const from = doc.line(lo).from;
  const to = doc.line(hi).to;
  const blocks = [];
  deco.between(from, to, (f, t, d) => {
    if (d.spec.block) blocks.push({ from: f, to: t });
  });
  if (!blocks.length) return null;
  blocks.sort((x, y) => x.from - y.from);
  let covered = from - 1;
  for (const blk of blocks) {
    if (blk.from > covered + 1) return null;
    covered = Math.max(covered, blk.to);
  }
  return covered < to ? null : { from: blocks[0].from, to: covered };
}
function blockStop(deco, doc, oldHead, newHead, viewport) {
  const a = doc.lineAt(oldHead).number;
  const b = doc.lineAt(newHead).number;
  if (Math.abs(b - a) < 2) return null;
  const down = b > a;
  let run = down ? hiddenRun(deco, doc, a + 1, b - 1) : hiddenRun(deco, doc, b + 1, a - 1);
  if (!run && viewport && Math.abs(b - a) >= 3) {
    const skipped = doc.line(down ? b - 1 : b + 1);
    if (down ? skipped.from > viewport.to : skipped.to < viewport.from) {
      run = down ? hiddenRun(deco, doc, a + 1, b - 2) : hiddenRun(deco, doc, b + 2, a - 1);
    }
  }
  if (!run) return null;
  return down ? run.from : run.to;
}
var enterBlocks = import_state5.EditorState.transactionFilter.of((tr) => {
  if (!tr.selection || tr.docChanged || tr.annotation(import_state5.Transaction.userEvent) !== "select") return tr;
  const value = tr.startState.field(liveField, false);
  if (!value?.active || !value.blocks.size) return tr;
  const old = tr.startState.selection.ranges;
  if (old.length !== tr.selection.ranges.length) return tr;
  const viewport = drawn.get(tr.startState);
  let changed = false;
  const ranges = tr.selection.ranges.map((r, i) => {
    if (r.goalColumn === void 0) return r;
    const stop = blockStop(value.blocks, tr.startState.doc, old[i].head, r.head, viewport);
    if (stop === null) return r;
    changed = true;
    return r.empty ? import_state5.EditorSelection.cursor(stop, 0, void 0, r.goalColumn) : import_state5.EditorSelection.range(r.anchor, stop, r.goalColumn);
  });
  return changed ? [tr, { selection: import_state5.EditorSelection.create(ranges, tr.selection.mainIndex), sequential: true }] : tr;
});
var heights = /* @__PURE__ */ new Map();
function setHeight(key, h) {
  heights.delete(key);
  heights.set(key, h);
  if (heights.size > CACHE_SIZE) heights.delete(heights.keys().next().value);
}
var remeasure = import_state5.StateEffect.define();
var generation = import_state5.StateField.define({
  create: () => 0,
  update: (n, tr) => tr.effects.some((e) => e.is(remeasure)) ? n + 1 : n,
  provide: (f) => import_view4.EditorView.decorations.compute(
    [f],
    (state) => import_view4.Decoration.set(import_view4.Decoration.line({ attributes: { "data-lp-gen": String(state.field(f)) } }).range(0))
  )
});
var remeasureFrames = /* @__PURE__ */ new WeakSet();
function scheduleRemeasure(view) {
  if (remeasureFrames.has(view)) return;
  remeasureFrames.add(view);
  frame(view.dom.ownerDocument.defaultView ?? window, () => {
    remeasureFrames.delete(view);
    if (view.state.field(generation, false) === void 0) return;
    if (view.composing) scheduleRemeasure(view);
    else view.dispatch({ effects: remeasure.of(null) });
  });
}
var widgetDoms = /* @__PURE__ */ new WeakMap();
var RenderWidget = class _RenderWidget extends import_view4.WidgetType {
  constructor(req, result, mode) {
    super();
    this.req = req;
    this.result = result;
    this.mode = mode;
  }
  eq(other) {
    return other.req.key === this.req.key && other.mode === this.mode && other.result === this.result;
  }
  get tag() {
    return this.mode === "inline" ? "SPAN" : "DIV";
  }
  toDOM(view) {
    const dom = view.dom.ownerDocument.createElement(this.tag.toLowerCase());
    const state = { key: this.req.key, rendered: false, ro: null, height: -1 };
    widgetDoms.set(dom, state);
    this.sync(dom, state, view);
    return dom;
  }
  /**
   * CodeMirror hands over the DOM of any widget of this class it dropped (`from` is the widget
   * it showed). A pending or failed result keeps what is shown, so it takes only this
   * construct's own DOM: the same request, or the preview below the block being edited.
   * Another construct's rendering (a block that went back to source) would show under this one.
   */
  updateDOM(dom, view, from) {
    const state = widgetDoms.get(dom);
    if (!state || dom.tagName !== this.tag) return false;
    if (!this.result?.ok) {
      const own = from instanceof _RenderWidget && (from.req.key === this.req.key || from.mode === "below" && this.mode === "below");
      if (!own) return false;
    }
    this.sync(dom, state, view);
    return true;
  }
  /** Classes, attributes and content from this widget, whatever the element showed before. */
  sync(dom, state, view) {
    const { req, result, mode } = this;
    state.key = req.key;
    let cls = `lsp-lp-render lsp-lp-${req.kind}`;
    if (req.display) cls += " is-display";
    if (mode !== "inline") cls += " is-block";
    if (mode === "below") cls += " is-below";
    const loud = !!result && !result.ok && !result.quiet;
    if (!result) cls += " is-pending";
    else if (loud) cls += " is-error";
    dom.className = cls;
    if (loud) dom.title = result.message;
    else dom.removeAttribute("title");
    if (result?.ok) {
      dom.replaceChildren(result.node.cloneNode(true));
      state.rendered = true;
    } else if (loud && !state.rendered) {
      const msg = dom.ownerDocument.createElement("span");
      msg.className = "lsp-lp-message";
      msg.textContent = result.message;
      dom.replaceChildren(msg);
    }
    if (mode === "inline") {
      state.ro?.disconnect();
      state.ro = null;
    } else if (!state.ro) {
      observe(dom, state, view);
    }
  }
  destroy(dom) {
    widgetDoms.get(dom)?.ro?.disconnect();
  }
  get estimatedHeight() {
    if (this.mode === "inline") return -1;
    return heights.get(this.req.key) ?? 40 * this.req.src.split("\n").length;
  }
  ignoreEvent() {
    return false;
  }
};
function observe(dom, state, view) {
  const RO = view.dom.ownerDocument.defaultView?.ResizeObserver;
  if (typeof RO !== "function") return;
  state.ro = new RO(() => {
    const h = dom.getBoundingClientRect().height;
    if (h <= 0) return;
    setHeight(state.key, h);
    const changed = state.height >= 0 && Math.abs(h - state.height) > 0.5;
    state.height = h;
    if (changed) scheduleRemeasure(view);
  });
  state.ro.observe(dom);
}
var TextWidget = class extends import_view4.WidgetType {
  constructor(text, cls, title) {
    super();
    this.text = text;
    this.cls = cls;
    this.title = title;
  }
  eq(other) {
    return other.text === this.text && other.cls === this.cls && other.title === this.title;
  }
  toDOM(view) {
    const dom = view.dom.ownerDocument.createElement("span");
    this.updateDOM(dom);
    return dom;
  }
  updateDOM(dom) {
    dom.className = this.cls;
    dom.textContent = this.text;
    if (this.title) dom.title = this.title;
    else dom.removeAttribute("title");
    return true;
  }
  ignoreEvent() {
    return false;
  }
};
var errorMark = import_view4.Decoration.mark({ class: "lsp-lp-error" });
function renderConstruct(ctx, c, req, opts = {}) {
  const error = ctx.hasError(c.from, c.to);
  const { doc } = ctx.state;
  if (c.block) {
    const from = doc.lineAt(c.from).from;
    const to = doc.lineAt(c.to).to;
    const revealed2 = ctx.touch(from, to);
    if (error && !revealed2) return;
    const r2 = revealed2 && opts.below === false ? ctx.peek(req) : ctx.result(req);
    if (r2 && !r2.ok && !r2.quiet && !error) ctx.mark(c.from, c.to, errorMark);
    if (revealed2) {
      if (opts.below !== false) {
        ctx.point(to, import_view4.Decoration.widget({ widget: new RenderWidget(req, r2, "below"), block: true, side: 1 }));
      }
    } else if (r2?.ok) {
      ctx.replace(from, to, import_view4.Decoration.replace({ widget: new RenderWidget(req, r2, "block"), block: true }));
    }
    return;
  }
  if (error) return;
  const revealed = ctx.touch(c.from, c.to);
  const r = revealed ? ctx.peek(req) : ctx.result(req);
  if (r && !r.ok) {
    if (!r.quiet) ctx.mark(c.from, c.to, errorMark);
  } else if (r && !revealed) {
    ctx.replace(c.from, c.to, import_view4.Decoration.replace({ widget: new RenderWidget(req, r, "inline") }));
  }
}
var SchedulerPlugin = class {
  constructor(view) {
    this.view = view;
    this.attach();
    if (view.state.field(liveField, false)?.missing.size) this.store?.schedule();
  }
  store = null;
  update(u) {
    this.attach();
    const value = u.state.field(liveField, false);
    if (!value?.missing.size) return;
    if (value !== u.startState.field(liveField, false) || u.viewportChanged) this.store?.schedule();
  }
  /** Follow the renderer through reconfigurations. */
  attach() {
    const cfg = this.view.state.facet(liveConfig);
    const store = cfg ? storeFor(cfg.renderer) : null;
    if (store === this.store) return;
    this.store?.detach(this.view);
    this.store = store;
    store?.attach(this.view);
  }
  destroy() {
    this.store?.detach(this.view);
    this.store = null;
  }
};
var scheduler = import_view4.ViewPlugin.fromClass(SchedulerPlugin);
function livePreview(cfg) {
  return [
    liveConfig.of(cfg),
    liveField,
    enterBlocks,
    drawnViewport,
    generation,
    scheduler,
    import_view4.EditorView.editorAttributes.of({ class: "lsp-lp-live" })
  ];
}
function isLive(state) {
  return state.field(liveField, false) !== void 0;
}
function liveActive(state) {
  return state.field(liveField, false)?.active === true;
}
function replacedAt(state, pos) {
  const value = state.field(liveField, false);
  if (!value) return false;
  let found = false;
  const check = (from, to, d) => {
    if (d.spec.widget && from <= pos && to >= pos) found = true;
    return found ? false : void 0;
  };
  value.inline.between(pos, pos, check);
  if (!found) value.blocks.between(pos, pos, check);
  return found;
}
function renderStats(view) {
  const cfg = view.state.field(liveField, false) ? view.state.facet(liveConfig) : null;
  const s = cfg ? stores.get(cfg.renderer) : void 0;
  if (!s) return { renders: 0, cached: 0, hits: 0, misses: 0, pending: 0, p50: 0, p95: 0, builds: 0, buildP50: 0, buildP95: 0 };
  return {
    renders: s.renders,
    cached: s.size,
    hits: s.hits,
    misses: s.misses,
    pending: s.pending,
    p50: percentile(s.renderTimes, 0.5),
    p95: percentile(s.renderTimes, 0.95),
    builds: s.builds,
    buildP50: percentile(s.buildTimes, 0.5),
    buildP95: percentile(s.buildTimes, 0.95)
  };
}

// src/editor/shared/renderHover.ts
var import_autocomplete4 = require("@codemirror/autocomplete");
var import_state6 = require("@codemirror/state");
var import_view5 = require("@codemirror/view");
function renderHover(cfg) {
  const hoverTime = cfg.hoverTime ?? 300;
  const spinnerDelay = Math.max(0, (cfg.spinnerTime ?? 400) - hoverTime);
  const jobs = /* @__PURE__ */ new WeakMap();
  const source = (view, pos, side) => {
    const { state } = view;
    if (!cfg.enabled() || replacedAt(state, pos) || cfg.replacedAt?.(state, pos)) return null;
    const t = cfg.target(state, pos);
    if (!t || side < 0 && pos <= t.from || side > 0 && pos >= t.to) return null;
    const at = Math.min(Math.max(state.doc.lineAt(pos).from, t.from), t.to);
    let job = jobs.get(view);
    if (!job || job.doc !== state.doc || job.from !== t.from || job.to !== t.to) {
      let out;
      try {
        out = cfg.render(t, view);
      } catch (e) {
        (0, import_view5.logException)(state, e, "render hover");
        return null;
      }
      if (!out || !("then" in out)) {
        const el = out;
        return el && tooltip(t, at, () => section(view, el));
      }
      const result = out.then(
        (el) => el,
        (e) => {
          (0, import_view5.logException)(view.state, e, "render hover");
          return null;
        }
      );
      const started = { doc: state.doc, from: t.from, to: t.to, result, spinAt: Date.now() + spinnerDelay };
      jobs.set(view, job = started);
      void result.then(() => {
        if (jobs.get(view) === started) jobs.delete(view);
      });
    }
    return waitFor(view, t, at, job);
  };
  const waitFor = (view, t, at, job) => new Promise((resolve4) => {
    let spun = false;
    let shown2 = null;
    const settle = (tip) => {
      clearTimeout(timer);
      view.dom.removeEventListener("mouseleave", left);
      resolve4(tip);
    };
    const left = () => settle(null);
    view.dom.addEventListener("mouseleave", left);
    const timer = setTimeout(
      () => {
        spun = true;
        settle(tooltip(t, at, () => shown2 = section(view, null)));
      },
      Math.max(0, job.spinAt - Date.now())
    );
    void job.result.then((el) => {
      if (!spun) {
        settle(el && tooltip(t, at, () => section(view, el)));
        return;
      }
      setTimeout(() => {
        if (!shown2?.isConnected) return;
        if (el) fill(shown2, el);
        else view.dispatch({ effects: (0, import_view5.closeHoverTooltip)(hover) });
      });
    });
  });
  const hover = (0, import_view5.hoverTooltip)(source, { hoverTime, hideOnChange: true });
  return import_state6.Prec.high(hover);
}
function tooltip(t, at, create) {
  return { pos: at, end: t.to, above: true, create: () => ({ dom: create() }) };
}
function section(view, content) {
  const doc = view.dom.ownerDocument;
  const dom = doc.createElement("div");
  dom.className = "lsp-render-hover";
  if (content) {
    dom.append(content);
    return dom;
  }
  dom.classList.add("is-pending");
  dom.setAttribute("aria-busy", "true");
  dom.appendChild(doc.createElement("span")).className = "lsp-render-hover-spinner";
  dom.append("Rendering\u2026");
  return dom;
}
function fill(dom, content) {
  dom.classList.remove("is-pending");
  dom.removeAttribute("aria-busy");
  dom.replaceChildren(content);
}
var previewFocus = import_state6.StateEffect.define();
function cursorPreview(cfg) {
  const field2 = import_state6.StateField.define({
    create: () => ({ focused: false, target: null, tooltip: null }),
    update(value, tr) {
      let focused = value.focused;
      for (const e of tr.effects) if (e.is(previewFocus)) focused = e.value;
      if (focused === value.focused && !tr.docChanged && !tr.selection && !tr.reconfigured) return value;
      const target = focused && cfg.enabled() ? cfg.target(tr.state) : null;
      if (!target) return value.tooltip || focused !== value.focused ? { focused, target: null, tooltip: null } : value;
      const old = value.target;
      const same = !!old && !!value.tooltip && tr.changes.mapPos(old.from) === target.from;
      if (same && !tr.docChanged && old.to === target.to) return value;
      const { doc } = tr.state;
      const pos = Math.min(Math.max(doc.lineAt(target.to).from, target.from), target.to);
      const create = same ? value.tooltip.create : (view) => previewView(view, cfg, field2);
      return { focused, target, tooltip: { pos, above: false, create } };
    },
    provide: (f) => import_view5.showTooltip.from(f, (v) => v.tooltip)
  });
  const focusSync = import_view5.ViewPlugin.fromClass(
    class {
      destroyed = false;
      constructor(view) {
        queueMicrotask(() => {
          if (!this.destroyed && view.hasFocus !== view.state.field(field2, false)?.focused) {
            view.dispatch({ effects: previewFocus.of(view.hasFocus) });
          }
        });
      }
      destroy() {
        this.destroyed = true;
      }
    }
  );
  return [field2, focusSync, import_view5.EditorView.focusChangeEffect.of((_state, focusing) => previewFocus.of(focusing))];
}
function previewView(view, cfg, field2) {
  const doc = view.dom.ownerDocument;
  const dom = doc.createElement("div");
  dom.className = "lsp-cursor-preview is-empty";
  const body = dom.appendChild(doc.createElement("div"));
  body.className = "lsp-render-hover";
  let last = null;
  let asked = 0;
  let shown2 = 0;
  let rendered = false;
  const show = (el) => {
    const failed = !!el?.classList.contains("lsp-render-hover-error");
    dom.classList.toggle("is-error", failed && rendered);
    if (failed && rendered) return;
    rendered = !!el && !failed;
    body.replaceChildren(...el ? [el] : []);
    dom.classList.toggle("is-empty", !el);
  };
  const render = (state) => {
    const t = state.field(field2, false)?.target;
    if (!t || last && last.doc === state.doc && last.from === t.from && last.to === t.to) return;
    last = { doc: state.doc, from: t.from, to: t.to };
    const n = ++asked;
    let out;
    try {
      out = cfg.render(t, view);
    } catch (e) {
      (0, import_view5.logException)(state, e, "cursor preview");
      out = null;
    }
    const land2 = (el) => {
      if (n <= shown2) return;
      shown2 = n;
      show(el);
    };
    if (!out || !("then" in out)) return land2(out);
    out.then(land2, (e) => {
      (0, import_view5.logException)(view.state, e, "cursor preview");
      land2(null);
    });
  };
  const cover = (state) => dom.classList.toggle("is-covered", (0, import_autocomplete4.completionStatus)(state) === "active");
  cover(view.state);
  render(view.state);
  return {
    dom,
    // The construct's rows, not its anchor's: below its last row, or, flipped for want of room
    // near the pane's bottom, above its first (a formula that soft-wraps, or a display, would
    // otherwise have the row being typed covered). The left edge stays at the anchor (the end
    // would push a wide rendering past the editor's right edge).
    getCoords(pos) {
      const t = view.state.field(field2, false)?.target;
      const at = view.coordsAtPos(pos);
      const first = t && view.coordsAtPos(t.from, 1);
      const end = t && view.coordsAtPos(t.to, -1);
      return at && end ? { left: at.left, right: at.right, top: first ? first.top : end.top, bottom: end.bottom } : at;
    },
    update(u) {
      cover(u.state);
      render(u.state);
    },
    destroy() {
      shown2 = Infinity;
    }
  };
}
function hoverError(message, source, doc = document) {
  const dom = doc.createElement("div");
  dom.className = "lsp-render-hover-error";
  const text = dom.appendChild(doc.createElement("div"));
  text.className = "lsp-render-hover-message";
  text.textContent = message;
  if (source) {
    const pre = dom.appendChild(doc.createElement("pre"));
    pre.className = "lsp-render-hover-source";
    pre.textContent = source;
  }
  return dom;
}

// src/editor/typstFragment.ts
var import_fs2 = require("fs");
var import_path3 = require("path");

// src/preview/previewEntry.ts
var import_fs = require("fs");
var import_path2 = require("path");
var PREVIEW_TEMPLATE = ".tinymist-preview.typ";
function previewEntry(filePath, vaultRoot) {
  const root = (0, import_path2.resolve)(vaultRoot);
  const source = (0, import_path2.resolve)(filePath);
  const rel = (0, import_path2.relative)(root, source);
  if (!rel || rel === ".." || rel.startsWith(".." + import_path2.sep) || (0, import_path2.isAbsolute)(rel)) {
    throw new Error("preview source must be inside the vault");
  }
  if ((0, import_path2.basename)(source) !== PREVIEW_TEMPLATE) {
    for (let dir = (0, import_path2.dirname)(source); ; dir = (0, import_path2.dirname)(dir)) {
      const template2 = (0, import_path2.join)(dir, PREVIEW_TEMPLATE);
      if ((0, import_fs.existsSync)(template2)) {
        return { filePath: template2, sourceInput: `/${rel.split(import_path2.sep).join("/")}` };
      }
      if (dir === root) break;
    }
  }
  return { filePath: source };
}
function bookMain(filePath, vaultRoot) {
  const root = (0, import_path2.resolve)(vaultRoot);
  const source = (0, import_path2.resolve)(filePath);
  const rel = (0, import_path2.relative)(root, source);
  if (!rel || rel === ".." || rel.startsWith(".." + import_path2.sep) || (0, import_path2.isAbsolute)(rel)) return null;
  for (let dir = (0, import_path2.dirname)(source); ; dir = (0, import_path2.dirname)(dir)) {
    const main = (0, import_path2.join)(dir, "main.typ");
    if (main !== source && (0, import_fs.existsSync)(main)) {
      let text = "";
      try {
        text = (0, import_fs.readFileSync)(main, "utf8");
      } catch {
      }
      const code = text.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g, "");
      for (const [, path] of code.matchAll(/\binclude\s+"([^"\n]+)"/g)) {
        if ((0, import_path2.resolve)(path.startsWith("/") ? root : dir, path.replace(/^\/+/, "")) === source) return main;
      }
    }
    if (dir === root || (0, import_path2.dirname)(dir) === dir) return null;
  }
}

// src/editor/typstEditor.ts
var import_autocomplete5 = require("@codemirror/autocomplete");
var import_commands2 = require("@codemirror/commands");
var import_language3 = require("@codemirror/language");
var import_lint3 = require("@codemirror/lint");
var import_search3 = require("@codemirror/search");
var import_state10 = require("@codemirror/state");
var import_view8 = require("@codemirror/view");

// src/editor/highlightPlugin.ts
var import_state9 = require("@codemirror/state");
var import_view7 = require("@codemirror/view");

// src/editor/semanticTokens.ts
var import_state7 = require("@codemirror/state");
var import_state8 = require("@codemirror/state");
var import_view6 = require("@codemirror/view");
var setSemanticTokens = import_state7.StateEffect.define();
var setSemanticActive = import_state7.StateEffect.define();
var markSemanticStale = import_state7.StateEffect.define();
var semanticActiveField = import_state7.StateField.define({
  create: () => false,
  update(value, tr) {
    for (const e of tr.effects) if (e.is(setSemanticActive)) value = e.value;
    return value;
  }
});
var semanticTokensField = import_state7.StateField.define({
  create: () => import_view6.Decoration.none,
  update(value, tr) {
    value = value.map(tr.changes);
    for (const e of tr.effects) if (e.is(setSemanticTokens)) value = e.value;
    return value;
  }
});
var semanticStaleField = import_state7.StateField.define({
  create: () => [],
  update(value, tr) {
    let next = tr.docChanged ? value.map((r) => ({ from: tr.changes.mapPos(r.from, -1), to: tr.changes.mapPos(r.to, 1) })) : value;
    for (const e of tr.effects) {
      if (e.is(setSemanticTokens)) next = [];
      else if (e.is(markSemanticStale)) next = next.concat(e.value);
    }
    if (tr.docChanged) {
      const added = [];
      tr.changes.iterChangedRanges((_fA, _tA, fromB, toB) => added.push({ from: fromB, to: toB }));
      next = next.concat(added);
    }
    return next === value ? value : wholeLines(tr.state.doc, next);
  }
});
function wholeLines(doc, ranges) {
  const lines = ranges.map((r) => ({
    from: doc.lineAt(Math.min(r.from, doc.length)).from,
    to: doc.lineAt(Math.min(r.to, doc.length)).to
  })).sort((a, b) => a.from - b.from);
  const out = [];
  for (const r of lines) {
    const last = out[out.length - 1];
    if (last && r.from <= last.to + 1) last.to = Math.max(last.to, r.to);
    else out.push(r);
  }
  return out;
}
function overlapsStale(stale, from, to) {
  return stale.some((r) => from <= r.to && r.from <= to);
}
var semanticDecorations = import_view6.EditorView.decorations.compute(
  [semanticTokensField, semanticStaleField],
  (state) => {
    const tokens = state.field(semanticTokensField);
    const stale = state.field(semanticStaleField);
    if (!stale.length) return tokens;
    return tokens.update({
      filter: (from, to) => !overlapsStale(stale, from, to),
      filterFrom: stale[0].from,
      filterTo: stale[stale.length - 1].to
    });
  }
);
var semanticTokensExtension = [
  semanticActiveField,
  semanticTokensField,
  semanticStaleField,
  semanticDecorations
];
function decodeSemanticTokens(doc, data, legend) {
  const builder = new import_state8.RangeSetBuilder();
  let line = 0;
  let char = 0;
  for (let i = 0; i + 4 < data.length; i += 5) {
    const deltaLine = data[i];
    const deltaChar = data[i + 1];
    const length = data[i + 2];
    const typeIdx = data[i + 3];
    const modBits = data[i + 4];
    if (deltaLine > 0) {
      line += deltaLine;
      char = deltaChar;
    } else {
      char += deltaChar;
    }
    if (line >= doc.lines) break;
    const docLine = doc.line(line + 1);
    const from = Math.min(docLine.from + char, docLine.to);
    const to = Math.min(from + length, docLine.to);
    if (to <= from) continue;
    let cls = "tym-sem-" + (legend.tokenTypes[typeIdx] ?? "text");
    for (let b = 0; b < legend.tokenModifiers.length; b++) {
      if (modBits & 1 << b) cls += " tym-mod-" + legend.tokenModifiers[b];
    }
    builder.add(from, to, import_view6.Decoration.mark({ class: cls }));
  }
  return builder.finish();
}

// src/editor/highlightPlugin.ts
var TRIGGER = /[\\#@<"`*_$/=]/;
var WORDY = /(?![\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}])[\p{Alphabetic}\p{N}]/u;
function wordy(s, at) {
  const cp = s.codePointAt(at);
  return cp !== void 0 && WORDY.test(String.fromCodePoint(cp));
}
function inWord(s, i) {
  let p = i - 1;
  if (p > 0 && (s.charCodeAt(p) & 64512) === 56320) p--;
  return p >= 0 && wordy(s, p) && wordy(s, i + 1);
}
function mathEnd(text, i) {
  while (i < text.length && text[i] !== "$") i += text[i] === "\\" ? 2 : 1;
  return i < text.length ? i + 1 : -1;
}
function style(text, lineStart2, i, push) {
  const d = text[i];
  if (inWord(text, i)) return i + 1;
  const maths = [];
  let j = i + 1;
  for (; ; ) {
    if (j >= text.length) return i + 1;
    const c = text[j];
    if (c === "\\") j += 2;
    else if (c === "$") {
      const end = mathEnd(text, j + 1);
      if (end < 0) return i + 1;
      maths.push([j, end]);
      j = end;
    } else if (c === d && !inWord(text, j)) break;
    else j++;
  }
  if (j === i + 1) return j + 1;
  push(lineStart2 + i, lineStart2 + j + 1, d === "*" ? "tym-strong" : "tym-emphasis");
  for (const [from, to] of maths) {
    push(lineStart2 + from, lineStart2 + from + 1, "tym-keyword");
    if (to - 1 > from + 1) push(lineStart2 + from + 1, lineStart2 + to - 1, "tym-math");
    push(lineStart2 + to - 1, lineStart2 + to, "tym-keyword");
  }
  return j + 1;
}
function tokenizeLine(text, lineStart2, atDocLineStart, s, push) {
  const n = text.length;
  let i = 0;
  if (atDocLineStart && s.blockComment === 0 && !s.inMath) {
    const heading = /^=+\s/.exec(text);
    if (heading) {
      push(lineStart2, lineStart2 + n, "tym-heading");
      return;
    }
  }
  while (i < n) {
    if (s.blockComment > 0) {
      const start = i;
      while (i < n && s.blockComment > 0) {
        if (text.startsWith("/*", i)) {
          s.blockComment++;
          i += 2;
        } else if (text.startsWith("*/", i)) {
          s.blockComment--;
          i += 2;
        } else {
          i++;
        }
      }
      push(lineStart2 + start, lineStart2 + i, "tym-comment");
      continue;
    }
    if (s.inMath) {
      const start = i;
      while (i < n && text[i] !== "$") i = Math.min(n, i + (text[i] === "\\" ? 2 : 1));
      if (i > start) push(lineStart2 + start, lineStart2 + i, "tym-math");
      if (i < n) {
        push(lineStart2 + i, lineStart2 + i + 1, "tym-keyword");
        s.inMath = false;
        i++;
      }
      continue;
    }
    const ch = text[i];
    if (!TRIGGER.test(ch)) {
      i++;
      continue;
    }
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (text.startsWith("//", i)) {
      push(lineStart2 + i, lineStart2 + n, "tym-comment");
      return;
    }
    if (text.startsWith("/*", i)) {
      s.blockComment = 1;
      continue;
    }
    if (ch === "$") {
      push(lineStart2 + i, lineStart2 + i + 1, "tym-keyword");
      s.inMath = true;
      i++;
      continue;
    }
    if (ch === "*" || ch === "_") {
      i = style(text, lineStart2, i, push);
      continue;
    }
    const rest = text.slice(i);
    let m;
    if (m = /^#[A-Za-z_][A-Za-z0-9_.-]*/.exec(rest)) {
      push(lineStart2 + i, lineStart2 + i + m[0].length, "tym-keyword");
    } else if (m = /^@[A-Za-z_][A-Za-z0-9_:.-]*/.exec(rest)) {
      push(lineStart2 + i, lineStart2 + i + m[0].length, "tym-ref");
    } else if (m = /^<[A-Za-z_][A-Za-z0-9_:.-]*>/.exec(rest)) {
      push(lineStart2 + i, lineStart2 + i + m[0].length, "tym-label");
    } else if (m = /^"(?:[^"\\]|\\.)*"/.exec(rest)) {
      push(lineStart2 + i, lineStart2 + i + m[0].length, "tym-string");
    } else if (m = /^`(?:[^`\\]|\\.)*`/.exec(rest)) {
      push(lineStart2 + i, lineStart2 + i + m[0].length, "tym-raw");
    }
    i += m ? m[0].length : 1;
  }
}
var MAX_TOKENIZE_LENGTH = 5e5;
function buildDecorations(view) {
  const doc = view.state.doc;
  const semantic = view.state.field(semanticActiveField, false) ?? false;
  const stale = view.state.field(semanticStaleField, false) ?? [];
  if (semantic && !stale.length) return import_view7.Decoration.none;
  if (doc.length > MAX_TOKENIZE_LENGTH) return import_view7.Decoration.none;
  const end = view.visibleRanges.length ? view.visibleRanges[view.visibleRanges.length - 1].to : doc.length;
  const builder = new import_state9.RangeSetBuilder();
  const state = { blockComment: 0, inMath: false };
  for (let lineNo = 1; lineNo <= doc.lines; lineNo++) {
    const line = doc.line(lineNo);
    if (line.from > end) break;
    const draw = !semantic || overlapsStale(stale, line.from, line.to);
    tokenizeLine(line.text, line.from, true, state, (from, to, cls) => {
      if (draw) builder.add(from, to, import_view7.Decoration.mark({ class: cls }));
    });
  }
  return builder.finish();
}
var typstHighlightPlugin = import_view7.ViewPlugin.fromClass(
  class {
    decorations;
    constructor(view) {
      this.decorations = buildDecorations(view);
    }
    update(update) {
      const semanticChanged = update.transactions.some(
        (tr) => tr.effects.some(
          (e) => e.is(setSemanticActive) || e.is(setSemanticTokens) || e.is(markSemanticStale)
        )
      );
      if (update.docChanged || update.viewportChanged || semanticChanged) {
        this.decorations = buildDecorations(update.view);
      }
    }
  },
  { decorations: (v) => v.decorations }
);

// src/editor/typstLanguage.ts
var import_language2 = require("@codemirror/language");
var typstLanguage = import_language2.StreamLanguage.define({
  name: "typst",
  startState: () => ({ blockComment: 0, inMath: false }),
  token(stream, state) {
    if (state.blockComment > 0) {
      while (!stream.eol()) {
        if (stream.match("/*")) {
          state.blockComment++;
          continue;
        }
        if (stream.match("*/")) {
          state.blockComment--;
          if (state.blockComment === 0) return "comment";
          continue;
        }
        stream.next();
      }
      return "comment";
    }
    if (stream.match("//")) {
      stream.skipToEnd();
      return "lineComment";
    }
    if (stream.match("/*")) {
      state.blockComment = 1;
      return "comment";
    }
    if (state.inMath) {
      if (stream.eat("$")) {
        state.inMath = false;
        return "keyword";
      }
      while (!stream.eol() && stream.peek() !== "$") stream.next();
      return "number";
    }
    if (stream.eat("$")) {
      state.inMath = true;
      return "keyword";
    }
    if (stream.sol() && stream.match(/^=+\s/)) {
      stream.skipToEnd();
      return "heading";
    }
    if (stream.match(/^#[A-Za-z_][A-Za-z0-9_-]*/)) return "keyword";
    if (stream.match(/^@[A-Za-z_][A-Za-z0-9_:.-]*/)) return "link";
    if (stream.match(/^<[A-Za-z_][A-Za-z0-9_:.-]*>/)) return "labelName";
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/)) return "string";
    if (stream.match(/^`(?:[^`\\]|\\.)*`?/)) return "monospace";
    if (stream.match(/^\*(?:[^*\n]|\\\*)+\*/)) return "strong";
    if (stream.match(/^_(?:[^_\n]|\\_)+_/)) return "emphasis";
    stream.next();
    return null;
  }
});

// src/editor/typstEditor.ts
function typstEditorExtensions(host, text) {
  const gotoDefinition = (view) => {
    if (!host.gotoDefinition) return false;
    host.gotoDefinition(view);
    return true;
  };
  return [
    // Owns Tab/Enter/Escape/arrows; must come first (see its header).
    keyArbiter({ inline: host.inline, enter: typstListEnter, tabFallback: typstTab }),
    host.yolo ?? [],
    import_state10.EditorState.allowMultipleSelections.of(true),
    darkThemeExtension(),
    // Brackets pair before Chinese punctuation too (`设(|)，`); mathInput pairs `$` after
    // Chinese text (`设$|$，则`) with the same CLOSE_BEFORE set (UX-07).
    languageData({
      brackets: ["(", "[", "{", '"', "$"],
      before: CLOSE_BEFORE,
      lineComment: "//",
      blockComment: { open: "/*", close: "*/" }
    }),
    indentUnitFor(text, "  "),
    typstIndent,
    (0, import_view8.lineNumbers)(),
    (0, import_view8.highlightSpecialChars)(),
    (0, import_commands2.history)(),
    (0, import_view8.drawSelection)(),
    (0, import_view8.dropCursor)(),
    (0, import_view8.rectangularSelection)(),
    (0, import_view8.crosshairCursor)(),
    (0, import_view8.highlightActiveLine)(),
    (0, import_search3.highlightSelectionMatches)(),
    (0, import_language3.bracketMatching)(),
    (0, import_autocomplete5.closeBrackets)(),
    mathInput({ display: ["$ ", " $"] }),
    typstSurround,
    import_view8.EditorView.lineWrapping,
    typstLanguage,
    typstHighlightPlugin,
    semanticTokensExtension,
    // Mounted in both modes: a field added by a reconfiguration misses that transaction.
    liveInput(),
    livePreviewCompartment.of(host.live ?? []),
    (0, import_lint3.lintGutter)(),
    // tinymist publishes per keystroke: new diagnostics on the line being typed wait for a
    // pause (TypstView sets them through setTypingDiagnostics).
    typingDiagnostics(),
    // Its own keymap stays (Ctrl-Space, Alt-`, PageUp/Down); keyArbiter runs first.
    (0, import_autocomplete5.autocompletion)({
      override: [typstCompletionSource(host.completion, host.renderInfo)],
      addToOptions: [lspGlyphColumn]
    }),
    host.hover ?? [],
    import_view8.keymap.of([
      { key: "F12", run: gotoDefinition },
      ...import_autocomplete5.closeBracketsKeymap,
      ...import_commands2.defaultKeymap,
      ...import_search3.searchKeymap,
      ...import_commands2.historyKeymap,
      { ...indentTabBinding, run: typstTab }
    ]),
    import_view8.EditorView.domEventHandlers({
      mousedown: (event, view) => {
        if (!(event.metaKey || event.ctrlKey) || !host.gotoDefinition) return false;
        const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
        if (pos == null) return false;
        view.dispatch({ selection: { anchor: pos } });
        return gotoDefinition(view);
      }
    }),
    host.onEdit ? editNotifier(host.onEdit) : [],
    host.onUpdate ? import_view8.EditorView.updateListener.of(host.onUpdate) : []
  ];
}
function tinymistBackend(getLsp, getPath, sync) {
  return {
    triggerCharacters: () => getLsp()?.completionTriggerCharacters() ?? [],
    async request(pos, context, state) {
      const lsp = getLsp();
      const path = getPath();
      if (!lsp || lsp.status !== "running" || !path) return null;
      sync(state);
      return lsp.completion(path, pos, context);
    }
  };
}
var serverDocs = /* @__PURE__ */ new WeakMap();
var LspDocument = class {
  constructor(getLsp) {
    this.getLsp = getLsp;
  }
  path = null;
  lsp = null;
  /** Attach to `path`, releasing the previous file; false when nothing was attached. */
  open(path, doc) {
    const lsp = this.getLsp();
    if (lsp?.status !== "running") return false;
    if (this.path === path && this.lsp === lsp) {
      this.sync(doc);
      return false;
    }
    this.close();
    let docs = serverDocs.get(lsp);
    if (!docs) serverDocs.set(lsp, docs = /* @__PURE__ */ new Map());
    const shared = docs.get(path);
    this.path = path;
    this.lsp = lsp;
    if (shared) {
      shared.refs++;
      this.sync(doc);
    } else {
      docs.set(path, { refs: 1, synced: doc });
      lsp.didOpen(path, doc.toString());
    }
    return true;
  }
  sync(doc, edit) {
    const lsp = this.getLsp();
    if (!lsp || lsp !== this.lsp || !this.path || lsp.status !== "running") return;
    const shared = serverDocs.get(lsp)?.get(this.path);
    if (!shared || shared.synced === doc) return;
    if (edit && (shared.synced === edit.startDoc || shared.synced.eq(edit.startDoc))) {
      lsp.didChangeRanges(this.path, lspContentChanges(edit.changes, edit.startDoc));
    } else if (shared.synced.eq(doc)) {
      return;
    } else {
      lsp.didChange(this.path, doc.toString());
    }
    shared.synced = doc;
  }
  close() {
    const docs = this.lsp && serverDocs.get(this.lsp);
    const shared = this.path ? docs?.get(this.path) : void 0;
    if (docs && shared && --shared.refs === 0) {
      docs.delete(this.path);
      this.lsp.didClose(this.path);
    }
    this.path = null;
    this.lsp = null;
  }
  /** Forget the file without didClose (the server restarted). */
  reset() {
    this.path = null;
    this.lsp = null;
  }
};
function lspContentChanges(changes, startDoc) {
  const out = [];
  changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
    out.push({
      range: { start: offsetToLspPos(startDoc, fromA), end: offsetToLspPos(startDoc, toA) },
      text: inserted.toString()
    });
  });
  return out.reverse();
}
var spanCache = /* @__PURE__ */ new WeakMap();
function codeQuote(s, i) {
  if (s[i - 1] === "#") return true;
  let j = i - 1;
  while (j >= 0 && (s[j] === " " || s[j] === "	")) j--;
  if (j >= 0 && "(,:={+".includes(s[j])) return true;
  return /(?:^|[^\w-])(?:import|include)$/.test(s.slice(Math.max(0, j - 8), j + 1));
}
function commentEnd(s, i) {
  if (s[i] !== "/") return -1;
  if (s[i + 1] === "/" && s[i - 1] !== ":") {
    const at = s.indexOf("\n", i);
    return at < 0 ? s.length : at;
  }
  if (s[i + 1] !== "*") return -1;
  let depth = 1;
  i += 2;
  while (i < s.length && depth > 0) {
    if (s.startsWith("/*", i)) depth++, i += 2;
    else if (s.startsWith("*/", i)) depth--, i += 2;
    else i++;
  }
  return i;
}
function stringEnd(s, i) {
  i++;
  while (i < s.length && s[i] !== '"' && s[i] !== "\n") i += s[i] === "\\" ? 2 : 1;
  return i + 1;
}
function mathClose(s, i) {
  while (i < s.length) {
    const ch = s[i];
    if (ch === "$") return i;
    if (ch === "\\") i += 2;
    else if (ch === '"') i = stringEnd(s, i);
    else {
      const end = commentEnd(s, i);
      i = end < 0 ? i + 1 : end;
    }
  }
  return s.length;
}
function typstMathSpans(doc) {
  const cached = spanCache.get(doc);
  if (cached) return cached;
  const spans = [];
  const s = doc.toString();
  const n = s.length;
  let i = 0;
  while (i < n) {
    const ch = s[i];
    const comment = commentEnd(s, i);
    if (ch === "\\") {
      i += 2;
    } else if (comment >= 0) {
      i = comment;
    } else if (ch === "`") {
      let k = 1;
      while (s[i + k] === "`") k++;
      if (k === 2) i += 2;
      else {
        const close2 = k >= 3 ? "`".repeat(k) : "`";
        const at = s.indexOf(close2, i + k);
        i = at < 0 ? n : at + close2.length;
      }
    } else if (ch === '"' && codeQuote(s, i)) {
      i = stringEnd(s, i);
    } else if (ch === "$") {
      const close2 = mathClose(s, i + 1);
      spans.push(i + 1, close2);
      i = close2 + 1;
    } else {
      i++;
    }
  }
  spanCache.set(doc, spans);
  return spans;
}
function inTypstMath(doc, pos) {
  const spans = typstMathSpans(doc);
  let lo = 0;
  let hi = spans.length / 2 - 1;
  while (lo <= hi) {
    const mid = lo + hi >> 1;
    if (spans[2 * mid] > pos) hi = mid - 1;
    else if (spans[2 * mid + 1] < pos) lo = mid + 1;
    else return true;
  }
  return false;
}
var usageCache = /* @__PURE__ */ new WeakMap();
function mathUsage(doc) {
  const cached = usageCache.get(doc);
  if (cached) return cached;
  const usage = /* @__PURE__ */ new Map();
  const spans = typstMathSpans(doc);
  for (let i = 0; i < spans.length; i += 2) {
    for (const [w] of doc.sliceString(spans[i], spans[i + 1]).matchAll(/[A-Za-z]{2,}/g)) {
      usage.set(w, (usage.get(w) ?? 0) + 1);
    }
  }
  usageCache.set(doc, usage);
  return usage;
}
function typstActivate(ctx, info) {
  const before = ctx.state.sliceDoc(Math.max(0, ctx.pos - 2), ctx.pos);
  if (info.trigger) return !(info.trigger === "." && /\d\.$/.test(before));
  if (inTypstMath(ctx.state.doc, ctx.pos)) {
    return (ctx.matchBefore(/[A-Za-z]+$/)?.text.length ?? 0) >= 2;
  }
  if (info.word.length >= 2) return true;
  if (info.word.length !== 1) return false;
  const line = ctx.state.doc.lineAt(ctx.pos);
  return /[(,:={]\s*$/.test(ctx.state.sliceDoc(line.from, ctx.pos - 1));
}
function typstValidFor(ctx, from) {
  if (quoteAnchored.has(ctx) && ctx.state.sliceDoc(from, from + 1) === '"') return /^"[^"\n]*$/;
  return inTypstMath(ctx.state.doc, ctx.pos) ? /^[A-Za-z0-9]*$/ : /^[A-Za-z0-9_-]*$/;
}
var quoteAnchored = /* @__PURE__ */ new WeakSet();
var symbols = /* @__PURE__ */ new WeakSet();
function anchorAtQuote(item, edit, ctx) {
  if (!item.label.startsWith('"') || edit.from !== ctx.pos || edit.to !== ctx.pos) return false;
  const line = ctx.state.doc.lineAt(ctx.pos);
  const before = ctx.state.sliceDoc(line.from, ctx.pos);
  const at = before.lastIndexOf('"');
  if (at < 0 || before.split('"').length % 2 === 1 || !codeQuote(before, at)) return false;
  const quote = line.from + at;
  if (edit.text.startsWith('"')) {
    edit.from = quote;
  } else if (quote === ctx.pos - 1) {
    edit.from = quote;
    edit.text = '"' + edit.text;
  } else {
    return false;
  }
  return true;
}
function typstAugment(item, option, edit, ctx) {
  if (defaultGlyph(item)) symbols.add(option);
  if (anchorAtQuote(item, edit, ctx)) quoteAnchored.add(ctx);
}
var GREEK = new Set(
  "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega".split(" ").flatMap((g) => [g, g[0].toUpperCase() + g.slice(1)])
);
function typstRank(options, ctx, from) {
  if (!options.some((o) => o.sortText != null)) {
    options.forEach((o, i) => o.sortText = String(i).padStart(5, "0"));
  }
  if (from === ctx.pos || !inTypstMath(ctx.state.doc, ctx.pos)) return options;
  const usage = mathUsage(ctx.state.doc);
  for (const option of options) {
    const n = usage.get(option.label) ?? 0;
    let boost = n > 0 ? Math.min(12, 4 + 2 * Math.floor(Math.log2(n))) : 0;
    if (symbols.has(option)) boost += GREEK.has(option.label) ? 2 : 1;
    if (boost) option.boost = (option.boost ?? 0) + boost;
  }
  return options;
}
function typstCompletionSource(backend, renderInfo) {
  return lspCompletionSource(backend, {
    activate: typstActivate,
    validFor: typstValidFor,
    augment: typstAugment,
    rank: typstRank,
    renderInfo
  });
}
var typstSurround = import_view8.EditorView.inputHandler.of((view, _from, _to, text) => {
  const { state } = view;
  if (text !== "*" && text !== "_" || state.readOnly || view.compositionStarted) return false;
  if (state.selection.ranges.some((r) => r.empty) || inTypstMath(state.doc, state.selection.main.from)) {
    return false;
  }
  view.dispatch(
    state.changeByRange((r) => ({
      changes: [
        { from: r.from, insert: text },
        { from: r.to, insert: text }
      ],
      range: import_state10.EditorSelection.range(r.anchor + 1, r.head + 1)
    })),
    { userEvent: "input.type", scrollIntoView: true }
  );
  return true;
});
function opensBlock(text) {
  let last = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\\") {
      i++;
      last = ch;
    } else if (ch === "/" && text[i + 1] === "/" && text[i - 1] !== ":") {
      break;
    } else if (ch === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) break;
      i = end + 1;
    } else if (ch === '"' || ch === "`") {
      const end = text.indexOf(ch, i + 1);
      if (end < 0) return false;
      i = end;
      last = ch;
    } else if (ch !== " " && ch !== "	") {
      last = ch;
    }
  }
  return last !== "" && "([{".includes(last);
}
var typstIndent = import_language3.indentService.of((cx, pos) => {
  if (pos === 0) return void 0;
  let prev = cx.lineAt(pos - 1, -1);
  while (!prev.text.trim() && prev.from > 0) prev = cx.lineAt(prev.from - 1, -1);
  if (!opensBlock(prev.text) || /^\s*[)\]}]/.test(cx.textAfterPos(pos))) return void 0;
  return cx.lineIndent(prev.from, -1) + cx.unit;
});
var LIST_ITEM = /^([ \t]*)([-+]|\d+\.)([ \t]+)/;
var typstListTab = (view) => {
  const { state } = view;
  const range = state.selection.main;
  if (state.selection.ranges.length > 1 || !range.empty || state.readOnly) return false;
  const line = state.doc.lineAt(range.head);
  const m = LIST_ITEM.exec(line.text);
  if (!m || range.head < line.from + m[0].length || inTypstMath(state.doc, range.head)) return false;
  return (0, import_commands2.indentMore)(view);
};
var typstTab = (view) => typstListTab(view) || indentOrInsertTab(view);
var typstListEnter = (view) => {
  const { state } = view;
  const range = state.selection.main;
  if (state.selection.ranges.length > 1 || !range.empty || state.readOnly) return false;
  const pos = range.head;
  const line = state.doc.lineAt(pos);
  const m = LIST_ITEM.exec(line.text);
  if (!m || pos < line.from + m[0].length || inTypstMath(state.doc, pos)) return false;
  const [marker, indent, bullet] = m;
  if (!line.text.slice(marker.length).trim()) {
    if (!indent) {
      view.dispatch({
        changes: { from: line.from, to: line.to },
        selection: { anchor: line.from },
        userEvent: "delete"
      });
      return true;
    }
    const unit = state.facet(import_language3.indentUnit);
    const width = indent.endsWith(unit) ? unit.length : Math.min(indent.length, (0, import_language3.getIndentUnit)(state));
    view.dispatch({
      changes: { from: line.from + indent.length - width, to: line.from + indent.length },
      userEvent: "delete"
    });
    return true;
  }
  const next = bullet.endsWith(".") ? `${parseInt(bullet, 10) + 1}.` : bullet;
  const insert = `
${indent}${next} `;
  const rest = /^[ \t]*/.exec(state.sliceDoc(pos, line.to))[0].length;
  view.dispatch({
    changes: { from: pos, to: pos + rest, insert },
    selection: { anchor: pos + insert.length },
    userEvent: "input",
    scrollIntoView: true
  });
  return true;
};

// src/editor/typstFragment.ts
var FRAGMENT_PREAMBLE = ".tinymist-fragment.typ";
var FRAGMENT_PT = 16;
var INK = "#0a0b0c";
var MARK = FRAGMENT_MARK;
var FRAME = [
  "#set page(width: auto, height: auto, margin: 0pt, fill: none, header: none, footer: none, background: none, foreground: none, numbering: none)",
  // Page edges at the ink bounds; the default edges clip subscripts and limits.
  `#set text(fill: rgb("${INK}"), size: ${FRAGMENT_PT}pt, top-edge: "bounds", bottom-edge: "bounds")`,
  "#set math.equation(numbering: none)"
].join("\n");
var MARKER = `#box(width: 0pt, height: 0pt, place(rect(width: 0.1pt, height: 0.1pt, fill: rgb("${MARK}"))))`;
var PAPER_WIDTH_PT = 400;
var PAPER_PT = 12;
var PAPER_MAX_IMAGE_BYTES = 10 * 2 ** 20;
var REF_INK = "#2a5db0";
var PAPER_FRAME = [
  `#set page(width: ${PAPER_WIDTH_PT}pt, height: auto, margin: 6pt, fill: white, header: none, footer: none, background: none, foreground: place(rect(width: 0.1pt, height: 0.1pt, fill: rgb("${MARK}"))), numbering: none)`,
  `#show ref: it => if it.element == none or it.element.at("numbering", default: none) == none { text(fill: rgb("${REF_INK}"))[\\@#str(it.target)] } else { it }`,
  `#show cite: it => text(fill: rgb("${REF_INK}"))[\\[#str(it.key)\\]]`
].join("\n");
var STATEMENT = /#(import|include|let|set|show)(?![\w-])/y;
var IDENT = /[A-Za-z_][\w-]*/y;
var LINE_KEYWORDS = /* @__PURE__ */ new Set([
  "let",
  "set",
  "show",
  "import",
  "include",
  "if",
  "for",
  "while",
  "context",
  "return"
]);
var lineEnd = (s, i) => {
  const at = s.indexOf("\n", i);
  return at < 0 ? s.length : at;
};
function blockCommentEnd(s, i) {
  let depth = 0;
  while (i < s.length) {
    if (s.startsWith("/*", i)) depth++, i += 2;
    else if (s.startsWith("*/", i)) {
      i += 2;
      if (--depth === 0) return i;
    } else i++;
  }
  return i;
}
function skipTrivia(s, i) {
  const c = s[i];
  if (c === "/" && s[i + 1] === "/" && s[i - 1] !== ":") return lineEnd(s, i);
  if (c === "/" && s[i + 1] === "*") return blockCommentEnd(s, i);
  if (c === "`") {
    let k = 1;
    while (s[i + k] === "`") k++;
    if (k === 2) return i + 2;
    const close2 = k >= 3 ? "`".repeat(k) : "`";
    const at = s.indexOf(close2, i + k);
    return at < 0 ? s.length : at + close2.length;
  }
  return -1;
}
function skipString(s, i) {
  i++;
  while (i < s.length && s[i] !== '"' && s[i] !== "\n") i += s[i] === "\\" ? 2 : 1;
  return i + 1;
}
var MAX_NESTING = 100;
var endsOf = "";
var groupEnds = /* @__PURE__ */ new Map();
function skipGroup(s, i, depth = 0) {
  if (s !== endsOf) groupEnds.clear();
  endsOf = s;
  let end = groupEnds.get(i);
  if (end === void 0) groupEnds.set(i, end = groupEnd(s, i, depth));
  return end;
}
function groupEnd(s, i, depth) {
  const stack = [s[i]];
  i++;
  while (i < s.length) {
    const mode = stack[stack.length - 1];
    const c = s[i];
    if (mode !== "$") {
      const t = skipTrivia(s, i);
      if (t >= 0) {
        i = t;
        continue;
      }
    }
    if (mode === "[" || mode === "$") {
      if (c === "\\") i += 2;
      else if (c === "#" && depth < MAX_NESTING) i = Math.max(skipEmbedded(s, i + 1, mode === "$", depth + 1), i + 1);
      else if (mode === "$" && c === '"') i = skipString(s, i);
      else if (c === "$" && mode === "$") {
        stack.pop();
        i++;
      } else if (c === "$" || c === "[" && mode === "[") {
        stack.push(c);
        i++;
      } else if (c === "]" && mode === "[") {
        stack.pop();
        i++;
      } else i++;
    } else if (c === '"') {
      i = skipString(s, i);
    } else if ("([{$".includes(c)) {
      stack.push(c);
      i++;
    } else if (c === ")" || c === "}") {
      stack.pop();
      i++;
    } else i++;
    if (!stack.length) return i;
  }
  return -1;
}
function codeLineEnd(s, i, inMath = false, depth = 0) {
  while (i < s.length) {
    const c = s[i];
    if (c === "\n" || c === "]" || c === ")" || c === "}" || inMath && c === "$") return i;
    if (c === ";") return i + 1;
    if (c === "/" && s[i + 1] === "/") return i;
    const t = skipTrivia(s, i);
    if (t >= 0) i = t;
    else if (c === '"') i = skipString(s, i);
    else if ("([{$".includes(c)) {
      const end = skipGroup(s, i, depth);
      if (end < 0) return lineEnd(s, i);
      i = end;
    } else i++;
  }
  return s.length;
}
function skipEmbedded(s, i, inMath = false, depth = 0) {
  const c = s[i];
  let j;
  if (c === "(" || c === "[" || c === "{") {
    j = skipGroup(s, i, depth);
    if (j < 0) return lineEnd(s, i);
  } else if (c === '"') {
    j = skipString(s, i);
  } else {
    IDENT.lastIndex = i;
    const id = IDENT.exec(s);
    if (!id) return i;
    if (LINE_KEYWORDS.has(id[0])) return codeLineEnd(s, i + id[0].length, inMath, depth);
    j = i + id[0].length;
  }
  for (; ; ) {
    if (s[j] === "(" || s[j] === "[") {
      const end = skipGroup(s, j, depth);
      if (end < 0) return lineEnd(s, j);
      j = end;
      continue;
    }
    IDENT.lastIndex = j + 1;
    const field2 = s[j] === "." && IDENT.exec(s);
    if (!field2) return j;
    j += 1 + field2[0].length;
  }
}
var TOP_LEVEL_SPECIAL = /[\\/`$#]/g;
function topLevelStatements(text, code) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    TOP_LEVEL_SPECIAL.lastIndex = i;
    const next = TOP_LEVEL_SPECIAL.exec(text);
    if (!next) break;
    i = next.index;
    const c = text[i];
    const t = skipTrivia(text, i);
    if (c === "\\") {
      i += 2;
    } else if (t >= 0) {
      i = t;
    } else if (c === "$") {
      const end = skipGroup(text, i);
      i = end < 0 ? i + 1 : end;
    } else if (c === "#") {
      const stmt = statementAt(text, i);
      if (stmt) {
        out.push(stmt.statement);
        i = stmt.next;
      } else {
        const end = Math.max(skipEmbedded(text, i + 1), i + 1);
        code?.push({ from: i, to: end });
        i = end;
      }
    } else {
      i++;
    }
  }
  return out;
}
function statementAt(text, i) {
  STATEMENT.lastIndex = i;
  const m = STATEMENT.exec(text);
  if (!m) return null;
  const end = codeLineEnd(text, i + m[0].length);
  const stmt = text.slice(i, end).trimEnd();
  return {
    statement: { kind: m[1], text: stmt, from: i, to: i + stmt.length },
    next: Math.max(end, i + 1)
  };
}
var topLevelCache = /* @__PURE__ */ new WeakMap();
function documentTopLevel(doc) {
  let top = topLevelCache.get(doc);
  if (!top) {
    const code = [];
    topLevelCache.set(doc, top = { statements: topLevelStatements(doc.toString(), code), code });
  }
  return top;
}
function documentStatements(doc) {
  return documentTopLevel(doc).statements;
}
var templateRule = (s) => s.kind === "show" && /^#show\s*:/.test(s.text);
var inChapterPreamble = (s) => s.kind !== "include" && !templateRule(s);
var insideRoot = (rel) => !!rel && rel !== ".." && !rel.startsWith(".." + import_path3.sep) && !(0, import_path3.isAbsolute)(rel);
var RELATIVE_PATH = /(#(?:import|include)\s+|(?<![\w.-])(?:image|read|json|yaml|toml|csv|xml|cbor|plugin|bibliography)\(\s*)"([^"@/\n][^"\n]*)"/g;
function rootAbsolute(stmt, dir, root) {
  return stmt.text.replace(RELATIVE_PATH, (whole, head, path) => {
    const rel = (0, import_path3.relative)(root, (0, import_path3.resolve)(dir, path));
    return insideRoot(rel) ? `${head}"/${rel.split(import_path3.sep).join("/")}"` : whole;
  });
}
function lineCounter(text) {
  let at = 0;
  let line = 1;
  return (offset) => {
    for (; at < offset; at++) if (text.charCodeAt(at) === 10) line++;
    return line;
  };
}
function readText(path) {
  try {
    return (0, import_fs2.readFileSync)(path, "utf8");
  } catch {
    return "";
  }
}
function fragmentOverride(filePath, root) {
  const top = (0, import_path3.resolve)(root);
  if (!insideRoot((0, import_path3.relative)(top, (0, import_path3.resolve)(filePath)))) return null;
  for (let dir = (0, import_path3.dirname)((0, import_path3.resolve)(filePath)); ; dir = (0, import_path3.dirname)(dir)) {
    const candidate = (0, import_path3.join)(dir, FRAGMENT_PREAMBLE);
    if ((0, import_fs2.existsSync)(candidate)) return candidate;
    if (dir === top || (0, import_path3.dirname)(dir) === dir) return null;
  }
}
function projectStatements(filePath, root, templates = false) {
  const override = fragmentOverride(filePath, root);
  if (override) {
    const text2 = readText(override);
    const lineAt2 = lineCounter(text2);
    return topLevelStatements(text2).filter((s) => s.kind !== "include").map((s) => ({ text: rootAbsolute(s, (0, import_path3.dirname)(override), root), file: override, line: lineAt2(s.from) }));
  }
  const main = bookMain(filePath, root);
  if (!main) return [];
  const dir = (0, import_path3.dirname)(main);
  const source = (0, import_path3.resolve)(filePath);
  const text = readText(main);
  const lineAt = lineCounter(text);
  const out = [];
  for (const s of topLevelStatements(text)) {
    if (s.kind === "include") {
      const path = /^#include\s+"([^"\n]+)"/.exec(s.text)?.[1];
      if (path && (0, import_path3.resolve)(path.startsWith("/") ? root : dir, path.replace(/^\/+/, "")) === source) break;
    } else if (templates || !templateRule(s)) {
      out.push({ text: rootAbsolute(s, dir, root), file: main, line: lineAt(s.from) });
    }
  }
  return out;
}
var IMAGE_PATH = /(?<![\w.-])image\(\s*"([^"@\n][^"\n]*)"/g;
function imageBytes(call, dir, root) {
  let bytes = 0;
  for (const [, path] of call.matchAll(IMAGE_PATH)) {
    try {
      bytes += (0, import_fs2.statSync)(path.startsWith("/") ? (0, import_path3.join)(root, path) : (0, import_path3.resolve)(dir, path)).size;
    } catch {
    }
  }
  return bytes;
}
var TYP_PATH = /"([^"@\n][^"\n]*\.typ)"/g;
function typFilesNamed(text, dir, root) {
  return [...text.matchAll(TYP_PATH)].map(([, path]) => path.startsWith("/") ? (0, import_path3.join)(root, path) : (0, import_path3.resolve)(dir, path));
}
function typFilesNamedIn(path, root) {
  return typFilesNamed(readText(path), (0, import_path3.dirname)(path), root);
}
function chapterStatements(statements, offset, templates = false) {
  const out = [];
  for (const s of statements) {
    if (s.to > offset) break;
    if (templates ? s.kind !== "include" : inChapterPreamble(s)) out.push(s);
  }
  return out;
}
function hash(s) {
  let h1 = 3735928559;
  let h2 = 1103547991;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
  h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
function preambleLine(statements, line) {
  let first = 1;
  for (const s of statements) {
    const lines = s.text.split("\n");
    if (line < first + lines.length) {
      const k = line - first;
      return k < 0 ? null : { file: s.file, line: s.line + k, text: lines[k].trim() };
    }
    first += lines.length;
  }
  return null;
}
function typstMathAt(doc, pos) {
  const spans = typstMathSpans(doc);
  let lo = 0;
  let hi = spans.length / 2 - 1;
  let k = -1;
  while (lo <= hi) {
    const mid = lo + hi >> 1;
    if (spans[2 * mid] - 1 <= pos) k = mid, lo = mid + 1;
    else hi = mid - 1;
  }
  if (k < 0) return null;
  const open2 = spans[2 * k];
  const close2 = spans[2 * k + 1];
  if (close2 >= doc.length || pos > close2 + 1) return null;
  const from = open2 - 1;
  const to = close2 + 1;
  if (documentStatements(doc).some((s) => s.from <= from && to <= s.to)) return null;
  const inner = doc.sliceString(open2, close2);
  if (!inner.trim()) return null;
  return { from, to, body: doc.sliceString(from, to), display: /^\s/.test(inner) && /\s$/.test(inner) };
}
function needsEnclosingCode(doc, m, message) {
  const name = /^unknown variable: ([\p{L}\p{N}_-]+)/u.exec(message)?.[1] ?? (/^can only be used when context is known/.test(message) ? "context" : null);
  const scope = name && documentTopLevel(doc).code.find((c) => c.from < m.from && m.to <= c.to);
  if (!scope) return false;
  const word = new RegExp(`(?<![\\p{L}\\p{N}_-])${name}(?![\\p{L}\\p{N}_-])`, "u");
  return word.test(doc.sliceString(scope.from, m.from));
}
function fragmentSource(preamble, math2) {
  return `${preamble ? `${preamble}
` : ""}${FRAME}
${math2.display ? "" : MARKER}${math2.body}
`;
}
function paperSource(preamble, call) {
  return `${preamble ? `${preamble}
` : ""}${PAPER_FRAME}
${call}
`;
}
function readSvg(svg, idPrefix) {
  const size = /^<svg\b[^>]*?\swidth="([\d.]+)pt"\s+height="([\d.]+)pt"/.exec(svg);
  if (!size) return null;
  const marker = new RegExp(`<g transform="translate\\(([-\\d.e]+) ([-\\d.e]+)\\)"><path fill="${MARK}"[^>]*/></g>`).exec(svg);
  const out = (marker ? svg.replace(marker[0], "") : svg).replace(new RegExp(`<path fill="${MARK}"[^>]*/>`, "g"), "").replace(new RegExp(`\\b(fill|stroke)="${INK}"`, "g"), '$1="currentColor"').replace(/\bid="([^"]+)"/g, `id="${idPrefix}$1"`).replace(/href="#([^"]+)"/g, `href="#${idPrefix}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${idPrefix}$1)`);
  return { svg: out, width: +size[1], height: +size[2], baseline: marker ? +marker[2] : null };
}

// src/editor/typstLive.ts
var import_view9 = require("@codemirror/view");

// src/editor/typstScan.ts
var IDENT2 = /[A-Za-z_][\w-]*/y;
var LABEL = /[ \t]*<([\p{L}\p{N}_][\p{L}\p{N}_:.-]*)>/uy;
var REF = /@[\p{XID_Continue}_-][\p{XID_Continue}_\-.:]*/uy;
var TAG = /<([\p{XID_Continue}_-][\p{XID_Continue}_\-.:]*)>/uy;
var NUMBER = /(\d+)\.(?=\s|$)/y;
var NEUTRAL = /#(?:let|set|show|import)(?![\w-])/y;
var URL_CHAR = /[0-9A-Za-z!#$%&*+,\-./:;=?@_~']/;
var MAX_DEPTH = 64;
var PAPER_MAX_CHARS = 4e3;
var BULLETS = ["\u2022", "\u2023", "\u2013"];
var SPECIAL = /[\\/`$#*_@<\n]/g;
var SPACE = /\s/;
function blank(s, from, to) {
  for (let i = from; i < to; i++) if (!SPACE.test(s[i])) return false;
  return true;
}
function lineEndAt(s, i) {
  const at = s.indexOf("\n", i);
  return at < 0 ? s.length : at;
}
var cache = /* @__PURE__ */ new WeakMap();
function scanned(doc) {
  let out = cache.get(doc);
  if (!out) cache.set(doc, out = scanText(doc.toString()));
  return out;
}
function scanTypst(doc) {
  return scanned(doc).constructs;
}
function scanTypstText(s) {
  return scanText(s).constructs;
}
function scanText(s) {
  const scan = { s, out: [], calls: [], preamble: "", key: null, seen: /* @__PURE__ */ new Map(), link: -1 };
  markup2(scan, 0, s.length, true, false, 0);
  return { constructs: scan.out, calls: scan.calls };
}
function typstCallAt(doc, pos) {
  for (const c of scanned(doc).calls) {
    if (pos < c.from || pos > c.nameTo) continue;
    const paper = c.content || c.name === "figure" || c.name === "image";
    return paper && c.to - c.from <= PAPER_MAX_CHARS ? c : null;
  }
  return null;
}
function markup2(scan, from, to, top, block, depth) {
  const { s } = scan;
  const runs = [];
  let i = from;
  if (from === 0 || s[from - 1] === "\n") i = lineStart(scan, runs, from, to, true);
  else if (block) i = lineStart(scan, runs, from, to, false);
  while (i < to) {
    SPECIAL.lastIndex = i;
    const m = SPECIAL.exec(s);
    if (!m || m.index >= to) return;
    i = m.index;
    const c = s[i];
    if (c === "\n") {
      i = lineStart(scan, runs, i + 1, to, true);
    } else if (c === "\\") {
      i += s[i + 1] === "\n" ? 1 : 2;
    } else if (c === "$") {
      i = math(scan, i, to);
    } else if (c === "#") {
      const stmt = top ? statementAt(s, i) : null;
      if (stmt) {
        if (inChapterPreamble(stmt.statement)) {
          scan.preamble += (scan.preamble ? "\n" : "") + stmt.statement.text;
          scan.key = null;
        }
        i = stmt.next;
      } else {
        i = embedded(scan, i + 1, depth);
      }
    } else if (c === "*" || c === "_") {
      i = style2(scan, i, to, top, depth);
    } else if (c === "@") {
      i = ref(scan, i, to);
    } else if (c === "<") {
      i = label(scan, i);
    } else {
      if (c === "/" && s[i + 1] === "/") {
        const start = linkStart(s, i);
        if (start >= 0) scan.link = Math.max(scan.link, linkEnd(s, start));
      }
      const end = skipTrivia(s, i);
      i = end < 0 ? i + 1 : end;
    }
  }
}
function lineStart(scan, runs, i, to, line) {
  const { s, out } = scan;
  let q = i;
  while (q < to && (s[q] === " " || s[q] === "	")) q++;
  if (q >= to || s[q] === "\n") return q;
  const c = s[q];
  const spaced = q + 1 >= s.length || SPACE.test(s[q + 1]);
  if (c === "/" && (s[q + 1] === "/" || s[q + 1] === "*")) return q;
  if (c === "#") {
    NEUTRAL.lastIndex = q;
    if (NEUTRAL.test(s)) return q;
  }
  const indent = line ? q - i : q - (s.lastIndexOf("\n", q - 1) + 1);
  if (c === "=") {
    let r = q + 1;
    while (s[r] === "=") r++;
    if (r >= s.length || SPACE.test(s[r])) {
      let markerTo = r;
      while (s[markerTo] === " " || s[markerTo] === "	") markerTo++;
      close(runs, indent);
      out.push({ kind: "heading", from: q, to: Math.min(lineEndAt(s, q), to), markerTo, level: r - q });
      return markerTo;
    }
  } else if ((c === "-" || c === "+") && spaced) {
    const run = open(runs, indent, c);
    const depth = runs.reduce((n, r) => r.kind === "-" ? n + 1 : n, 0);
    out.push({ kind: "item", from: q, to: q + 1, marker: c === "+" ? `${run.n}.` : BULLETS[(depth - 1) % BULLETS.length] });
    return q + 1;
  } else if (c === "/" && spaced) {
    const colon = find(s, q + 1, Math.min(lineEndAt(s, q), to), (at) => s[at] === ":");
    if (colon >= 0) {
      open(runs, indent, "/");
      let termFrom = q + 1;
      while (s[termFrom] === " " || s[termFrom] === "	") termFrom++;
      out.push({ kind: "term", from: q, to: colon + 1, termFrom, termTo: colon });
      return q + 1;
    }
  } else if (c >= "0" && c <= "9") {
    NUMBER.lastIndex = q;
    const n = NUMBER.exec(s);
    if (n) {
      open(runs, indent, "+", parseInt(n[1], 10));
      return q + n[0].length;
    }
  }
  close(runs, indent);
  return q;
}
function open(runs, indent, kind, n) {
  while (runs.length && runs[runs.length - 1].parent >= indent) runs.pop();
  let top = runs[runs.length - 1];
  if (top && top.indent >= indent) {
    if (top.kind === kind) {
      top.n = n ?? top.n + 1;
      top.indent = indent;
      return top;
    }
    runs.pop();
    runs.push(top = { indent, parent: top.parent, kind, n: n ?? 1 });
    return top;
  }
  runs.push(top = { indent, parent: top ? top.indent : -1, kind, n: n ?? 1 });
  return top;
}
function close(runs, indent) {
  while (runs.length && runs[runs.length - 1].indent >= indent) runs.pop();
}
function math(scan, i, to) {
  const { s } = scan;
  const close2 = mathClose(s, i + 1);
  if (close2 >= to) return i + 1;
  const mathTo = close2 + 1;
  if (blank(s, i + 1, close2)) return mathTo;
  const display = SPACE.test(s[i + 1]) && SPACE.test(s[close2 - 1]);
  let end = mathTo;
  let label2 = null;
  if (display) {
    LABEL.lastIndex = mathTo;
    const l = LABEL.exec(s);
    if (l && mathTo + l[0].length <= to) {
      label2 = l[1];
      end = mathTo + l[0].length;
    }
  }
  const block = display && blank(s, s.lastIndexOf("\n", i - 1) + 1, i) && blank(s, end, lineEndAt(s, end));
  scan.key ??= hash(scan.preamble);
  const body = s.slice(i, mathTo);
  const nth = scan.seen.get(body) ?? 0;
  scan.seen.set(body, nth + 1);
  scan.out.push({ kind: "math", from: i, to: end, mathTo, body, display, block, label: label2, preamble: scan.key, nth });
  return end;
}
function style2(scan, i, to, top, depth) {
  const { s } = scan;
  const d = s[i];
  if (i < scan.link || inWord(s, i)) return i + 1;
  const close2 = find(s, i + 1, Math.min(lineEndAt(s, i), to), (at) => s[at] === d && !inWord(s, at));
  if (close2 < 0) return i + 1;
  if (close2 > i + 1) scan.out.push({ kind: d === "*" ? "strong" : "emph", from: i, to: close2 + 1 });
  if (depth < MAX_DEPTH) markup2(scan, i + 1, close2, top, false, depth + 1);
  return close2 + 1;
}
function ref(scan, i, to) {
  const { s } = scan;
  const end = i < scan.link ? -1 : refEnd(s, i);
  if (end < 0) return i + 1;
  let stop = end;
  let supplement = null;
  if (s[end] === "[") {
    const close2 = skipGroup(s, end);
    if (close2 > end && close2 <= to && !/[\n#$]/.test(s.slice(end, close2))) {
      supplement = s.slice(end + 1, close2 - 1);
      stop = close2;
    }
  }
  scan.out.push({ kind: "ref", from: i, to: stop, key: s.slice(i + 1, end), supplement });
  return stop;
}
function label(scan, i) {
  const end = i < scan.link ? -1 : tagEnd(scan.s, i);
  if (end < 0) return i + 1;
  scan.out.push({ kind: "label", from: i, to: end, key: scan.s.slice(i + 1, end - 1) });
  return end;
}
function refEnd(s, i) {
  REF.lastIndex = i;
  const m = REF.exec(s);
  if (!m) return -1;
  let end = i + m[0].length;
  while (s[end - 1] === "." || s[end - 1] === ":") end--;
  return end;
}
function tagEnd(s, i) {
  TAG.lastIndex = i;
  const m = TAG.exec(s);
  return m ? i + m[0].length : -1;
}
function linkStart(s, i) {
  if (s.startsWith("https:", i - 6)) return i - 6;
  if (s.startsWith("http:", i - 5)) return i - 5;
  return -1;
}
function linkEnd(s, i) {
  const open2 = [];
  let j = i;
  for (; j < s.length; j++) {
    const c = s[j];
    if (c === "(" || c === "[") open2.push(c);
    else if (c === ")" || c === "]") {
      if (open2.pop() !== (c === ")" ? "(" : "[")) break;
    } else if (!URL_CHAR.test(c)) break;
  }
  while (j > i && "!,.:;?'".includes(s[j - 1])) j--;
  return j;
}
function find(s, i, end, hit) {
  let depth = 0;
  let link = -1;
  while (i < end) {
    const c = s[i];
    if (c === ":" && s[i + 1] === "/" && s[i + 2] === "/" && i >= link) {
      const start = linkStart(s, i + 1);
      if (start >= 0) link = linkEnd(s, start);
    }
    if (i >= link) {
      if (hit(i)) return i;
      const after = c === "@" ? refEnd(s, i) : c === "<" ? tagEnd(s, i) : -1;
      if (after >= 0) {
        i = c === "@" && s[after] === "[" ? Math.max(skipGroup(s, after), after) : after;
        continue;
      }
    }
    if (c === "\\") i += 2;
    else if (c === "$") i = mathClose(s, i + 1) + 1;
    else if (c === "#") i = Math.max(skipEmbedded(s, i + 1), i + 1);
    else if (c === "[") depth++, i++;
    else if (c === "]") {
      if (depth-- === 0) return -1;
      i++;
    } else {
      const t = skipTrivia(s, i);
      i = t < 0 ? i + 1 : t;
    }
  }
  return -1;
}
function embedded(scan, i, depth) {
  const { s } = scan;
  let j;
  const c = s[i];
  if (c === "[") {
    j = i;
  } else if (c === "(" || c === "{" || c === '"') {
    return Math.max(skipEmbedded(s, i), i);
  } else {
    IDENT2.lastIndex = i;
    const id = IDENT2.exec(s);
    if (!id) return i;
    if (LINE_KEYWORDS.has(id[0])) return Math.max(skipEmbedded(s, i), i);
    j = i + id[0].length;
  }
  let nameTo = -1;
  let content = false;
  for (; ; ) {
    if (s[j] === "(" || s[j] === "[") {
      if (nameTo < 0) nameTo = j;
      const end = skipGroup(s, j);
      if (end < 0) return lineEndAt(s, j);
      if (s[j] === "[") {
        content = true;
        if (depth < MAX_DEPTH) markup2(scan, j + 1, end - 1, false, true, depth + 1);
      }
      j = end;
      continue;
    }
    if (s[j] === ".") {
      IDENT2.lastIndex = j + 1;
      const field2 = IDENT2.exec(s);
      if (field2) {
        j += 1 + field2[0].length;
        continue;
      }
    }
    if (c !== "[" && nameTo > i) scan.calls.push({ from: i - 1, nameTo, to: j, name: s.slice(i, nameTo), content });
    return j;
  }
}

// src/editor/typstLive.ts
var isTypstMathRequest = (req) => req.math !== void 0 && req.doc !== void 0;
var isPreambleFailure = (r) => !r.ok && r.preamble === true;
function mathRequest(ctx, m, formula) {
  return {
    ...formula,
    key: `${formula.key}
${m.preamble}`,
    doc: ctx.state.doc,
    math: { from: m.from, to: m.mathTo, body: m.body, display: m.display }
  };
}
var REMEMBERED = 2e3;
var occurrence = (m) => `${m.nth}
${m.body}`;
var LastRendered = class {
  keys = /* @__PURE__ */ new Map();
  limit = REMEMBERED;
  get(m) {
    return this.keys.get(occurrence(m));
  }
  remember(m, key, doc) {
    const at = occurrence(m);
    if (this.keys.get(at) === key) return;
    this.keys.set(at, key);
    if (this.keys.size <= this.limit) return;
    const kept = /* @__PURE__ */ new Set();
    for (const c of scanTypst(doc)) if (c.kind === "math") kept.add(occurrence(c));
    for (const k of this.keys.keys()) if (!kept.has(k)) this.keys.delete(k);
    this.limit = Math.max(REMEMBERED, 2 * this.keys.size);
  }
};
function shown(ctx, last, m, req) {
  const r = ctx.peek(req);
  if (r?.ok) last.remember(m, req.key, ctx.state.doc);
  if (r && !isPreambleFailure(r)) return req;
  const key = last.get(m);
  if (key === void 0 || key === req.key) return req;
  const stale = { ...req, key };
  if (ctx.peek(stale)?.ok !== true) return req;
  if (!r) ctx.result(req);
  return stale;
}
var hidden = import_view9.Decoration.replace({});
var strong = import_view9.Decoration.mark({ class: "lsp-lp-strong" });
var emph = import_view9.Decoration.mark({ class: "lsp-lp-em" });
var headings = [1, 2, 3, 4, 5, 6].map((n) => import_view9.Decoration.line({ class: `lsp-lp-h${n}` }));
var chip = (text, cls, title) => import_view9.Decoration.replace({ widget: new TextWidget(text, cls, title) });
function supplementText(src) {
  if (src.includes("`")) return null;
  const delimiters = /* @__PURE__ */ new Set();
  for (const c of scanTypstText(src)) {
    if (c.kind !== "strong" && c.kind !== "emph") return null;
    delimiters.add(c.from).add(c.to - 1);
  }
  let out = "";
  for (let i = 0; i < src.length; i++) {
    if (delimiters.has(i)) continue;
    if (src[i] === "\\" && i + 1 < src.length) i++;
    out += src[i];
  }
  return out.trim() || null;
}
function decorate(c, ctx, last) {
  if (c.kind === "math") {
    const formula = ctx.request("math", c.body, c.display, c.from);
    renderConstruct(ctx, c, shown(ctx, last, c, mathRequest(ctx, c, formula)));
    return;
  }
  if (c.kind === "heading") {
    const line = ctx.state.doc.lineAt(c.from).from;
    ctx.mark(line, line, headings[Math.min(c.level, 6) - 1]);
  } else if (c.kind === "strong" || c.kind === "emph") {
    ctx.mark(c.from + 1, c.to - 1, c.kind === "strong" ? strong : emph);
  } else if (c.kind === "term" && c.termTo > c.termFrom) {
    ctx.mark(c.termFrom, c.termTo, strong);
  }
  const revealed = c.kind === "heading" ? ctx.touchLines(c.from, c.from) : ctx.touch(c.from, c.to);
  if (revealed || ctx.hasError(c.from, c.to)) return;
  switch (c.kind) {
    case "heading":
      ctx.replace(c.from, c.markerTo, hidden);
      break;
    case "strong":
    case "emph":
      ctx.replace(c.from, c.from + 1, hidden);
      ctx.replace(c.to - 1, c.to, hidden);
      break;
    case "item":
      ctx.replace(c.from, c.to, import_view9.Decoration.replace({ widget: new TextWidget(c.marker, "lsp-lp-bullet") }));
      break;
    case "term":
      ctx.replace(c.from, c.termFrom, hidden);
      ctx.replace(c.termTo, c.to, hidden);
      break;
    case "ref": {
      const supplement = c.supplement === null ? null : supplementText(c.supplement);
      const text = supplement ? `${supplement} @${c.key}` : `@${c.key}`;
      ctx.replace(c.from, c.to, chip(text, "lsp-lp-chip is-ref", ctx.state.sliceDoc(c.from, c.to)));
      break;
    }
    case "label":
      ctx.replace(c.from, c.to, chip(c.key, "lsp-lp-chip is-label", `<${c.key}>`));
      break;
  }
}
function typstLiveLanguage() {
  const last = new LastRendered();
  return { scan: scanTypst, decorate: (c, ctx) => decorate(c, ctx, last) };
}

// src/editor/typstRender.ts
function typstPaperAt(doc, pos) {
  const c = typstCallAt(doc, pos);
  return c && { from: c.from, to: c.nameTo, callTo: c.to, body: doc.sliceString(c.from, c.to) };
}
var CACHE_SIZE2 = 2e3;
var CHANGE_DEBOUNCE_MS = 300;
var TypstRender = class {
  constructor(backend, root) {
    this.backend = backend;
    this.root = root;
  }
  /** Per file, the times its renders were dropped or its failures retried. */
  epochs = /* @__PURE__ */ new Map();
  /** Per file rendered, the .typ files its preambles may read (dependencies). */
  reads = /* @__PURE__ */ new Map();
  /** Per .typ file read for `reads`, the .typ files it names (until it changes). */
  named = /* @__PURE__ */ new Map();
  /**
   * Renders that failed for want of the renderer (not cached), by file and key, and whether
   * they were already tried again when the renderer answered another render.
   */
  failed = /* @__PURE__ */ new Map();
  /** Per formula of a file under its own statements above it, its last rendering. */
  last = /* @__PURE__ */ new Map();
  listeners = /* @__PURE__ */ new Set();
  cache = /* @__PURE__ */ new Map();
  /** The paths changed since the last batch, and whether one came, went or moved. */
  changed = /* @__PURE__ */ new Map();
  changeTimer = null;
  /**
   * Bumped when the renders of `file` were dropped (a file its preambles read changed; its
   * own saves are keyed through the buffer) or its renderer failures are tried again;
   * results computed across a bump are not cached.
   */
  epoch(file) {
    return this.epochs.get(file) ?? 0;
  }
  /** Called after epochs may have changed (a batch of .typ changes, a retry). */
  onChange(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  /**
   * After the renderer may have been fixed (a settings save, live mode switched on): the
   * files with renders that failed for want of it get a new epoch, so live views that keep
   * those failures render them again.
   */
  retryFailed() {
    this.retry(() => true);
    this.failed.clear();
  }
  /**
   * Bump the epochs of the files with a renderer failure `which` selects (marked retried).
   * When the renderer answers a render, each failure not retried yet is tried once more (it
   * came back from a slow start or a restart); one that fails again (its own compile passes
   * the timeout) waits for retryFailed, so retries never loop.
   */
  retry(which) {
    const files = /* @__PURE__ */ new Set();
    for (const f of this.failed.values()) {
      if (!which(f)) continue;
      f.retried = true;
      files.add(f.file);
    }
    if (!files.size) return;
    for (const file of files) this.epochs.set(file, this.epoch(file) + 1);
    this.notify();
  }
  notify() {
    for (const listener of [...this.listeners]) listener();
  }
  /** The render of formula `m` of `file`, whose editor text is `doc`. */
  math(file, doc, m) {
    return this.fragment(file, doc, m.from, m.body, m.display ? "display" : "inline");
  }
  /**
   * The paper render of call `c` of `file` (the paper hover): a page PAPER_WIDTH_PT wide, as
   * tall as the call, in the book's own styles: its document template rules apply too (a
   * theorem's box, captions; the pages they add around the call are not shown). A template
   * that holds its body in a container allows the call no page of its own there: on any
   * Typst error the call renders again without them (a call's own error shows from there).
   * A call naming more than PAPER_MAX_IMAGE_BYTES of images is not rendered (a failure
   * saying so).
   */
  async paper(file, doc, c) {
    const bytes = imageBytes(c.body, (0, import_path4.dirname)(file), this.root);
    if (bytes > PAPER_MAX_IMAGE_BYTES) {
      const mb = (n) => `${(n / 2 ** 20).toFixed(1)} MB`;
      return { ok: false, message: `not rendered on hover: its images take ${mb(bytes)} (at most ${mb(PAPER_MAX_IMAGE_BYTES)})` };
    }
    const styled = await this.fragment(file, doc, c.from, c.body, "paper", true);
    if (styled.ok || styled.transient) return styled;
    return this.fragment(file, doc, c.from, c.body, "paper");
  }
  /**
   * The render of `body`, which starts at `from` in `file` (editor text `doc`), in `mode`;
   * with `templates`, the preamble keeps the document template rules (bare `#show:`).
   */
  async fragment(file, doc, from, body, mode, templates = false) {
    const epoch = this.epoch(file);
    const project = projectStatements(file, this.root, templates);
    const own = documentStatements(doc);
    this.reads.set(file, this.dependencies(file, project, own));
    const chapter = chapterStatements(own, from, templates);
    const statements = [
      ...project,
      ...chapter.map((s) => ({ text: s.text, file, line: doc.lineAt(s.from).number }))
    ];
    const preamble = statements.map((s) => s.text).join("\n");
    const dir = (0, import_path4.dirname)(file);
    const key = `${dir}
${hash(preamble)}
${mode}
${body}`;
    const formula = `${file}
${hash(chapter.map((s) => s.text).join("\n"))}
${mode}
${body}`;
    const kept = mode !== "paper";
    const hit = kept ? this.cache.get(key) : void 0;
    let outcome;
    if (hit) {
      this.cache.delete(key);
      this.cache.set(key, hit);
      outcome = hit.outcome;
    } else {
      const id = `${file}
${key}`;
      const source = mode === "paper" ? paperSource(preamble, body) : fragmentSource(preamble, { body, display: mode === "display" });
      const pt = mode === "paper" ? PAPER_PT : FRAGMENT_PT;
      try {
        const svg = readSvg(await this.backend.render(dir, source), `f${hash(key)}-`);
        outcome = svg ? {
          ok: true,
          svg: svg.svg,
          display: mode !== "inline",
          wEm: svg.width / pt,
          hEm: svg.height / pt,
          vaEm: svg.baseline === null ? 0 : -(svg.height - svg.baseline) / pt
        } : { ok: false, message: "tinymist returned an unreadable SVG", line: null };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (!(err instanceof FragmentError)) {
          if (kept && !this.failed.has(id)) this.failed.set(id, { file, retried: false });
          return { ok: false, message, transient: true };
        }
        outcome = { ok: false, message, line: err.line };
      }
      if (kept && epoch === this.epoch(file)) {
        this.cache.set(key, { file, outcome });
        if (this.cache.size > CACHE_SIZE2) this.cache.delete(this.cache.keys().next().value);
      }
      this.retry((f) => !f.retried);
      this.failed.delete(id);
    }
    if (outcome.ok) {
      if (!kept) return outcome;
      this.last.delete(formula);
      this.last.set(formula, outcome);
      if (this.last.size > CACHE_SIZE2) this.last.delete(this.last.keys().next().value);
      return outcome;
    }
    const at = outcome.line === null ? null : preambleLine(statements, outcome.line);
    if (!at) return { ok: false, message: outcome.message };
    const where = `${vaultPath(at.file, this.root)}:${at.line}: ${at.text}`;
    const last = this.last.get(formula);
    const failure = { ok: false, message: outcome.message, at: where };
    return last ? { ...failure, last } : failure;
  }
  /**
   * The .typ files the preambles of `file`'s formulas may read: the book mains bookMain may
   * find (a `main.typ` in its folder and each one above: one may start including it), the
   * files the project statements come from, and the .typ files those statements and the
   * file's own preamble statements name, followed through the text of each file named.
   */
  dependencies(file, project, own) {
    const out = /* @__PURE__ */ new Set();
    const queue = [];
    const add = (path, follow) => {
      if (path === file || out.has(path)) return;
      out.add(path);
      if (follow) queue.push(path);
    };
    const top = (0, import_path4.resolve)(this.root);
    for (let dir = (0, import_path4.dirname)(file); ; dir = (0, import_path4.dirname)(dir)) {
      add((0, import_path4.join)(dir, "main.typ"), false);
      if (dir === top || (0, import_path4.dirname)(dir) === dir) break;
    }
    for (const s of project) {
      add(s.file, false);
      for (const path of typFilesNamed(s.text, (0, import_path4.dirname)(s.file), this.root)) add(path, true);
    }
    for (const s of own) {
      if (!inChapterPreamble(s)) continue;
      for (const path of typFilesNamed(s.text, (0, import_path4.dirname)(file), this.root)) add(path, true);
    }
    for (let path = queue.pop(); path !== void 0; path = queue.pop()) {
      let named = this.named.get(path);
      if (!named) this.named.set(path, named = typFilesNamedIn(path, this.root));
      for (const next of named) add(next, true);
    }
    return out;
  }
  /**
   * A .typ file (absolute path) changed, or a folder moved or went. Batched: 300 ms after
   * the last change, a modified file drops the renders of the files whose preambles read
   * it; any other change drops those of every other file.
   */
  fileChanged(path, event) {
    this.named.delete(path);
    this.changed.set(path, this.changed.get(path) === true || event !== "modify");
    if (this.changeTimer) clearTimeout(this.changeTimer);
    this.changeTimer = setTimeout(() => {
      this.changeTimer = null;
      const changed = [...this.changed];
      this.changed.clear();
      if (changed.some(([, moved]) => moved)) this.named.clear();
      const dropped = /* @__PURE__ */ new Set();
      for (const [file, reads] of this.reads) {
        if (changed.some(([p, moved]) => p !== file && (moved || reads.has(p)))) dropped.add(file);
      }
      if (!dropped.size) return;
      for (const file of dropped) this.epochs.set(file, this.epoch(file) + 1);
      for (const [key, entry] of this.cache) {
        if (dropped.has(entry.file)) this.cache.delete(key);
      }
      this.notify();
    }, CHANGE_DEBOUNCE_MS);
  }
  dispose() {
    if (this.changeTimer) clearTimeout(this.changeTimer);
    this.changeTimer = null;
    this.cache.clear();
    this.last.clear();
    this.failed.clear();
    this.reads.clear();
    this.named.clear();
    this.listeners.clear();
  }
};
var TypstLiveRenderer = class {
  constructor(typst, file, doc) {
    this.typst = typst;
    this.file = file;
    this.doc = doc;
  }
  get epoch() {
    return this.typst.epoch(this.file);
  }
  async render(req) {
    if (!isTypstMathRequest(req)) return { ok: false, message: `no Typst renderer for ${req.kind}` };
    const r = await this.typst.math(this.file, req.doc, req.math);
    if (r.ok) {
      const node = fragmentElement(r, this.doc());
      return node ? { ok: true, node } : { ok: false, message: "tinymist returned an unreadable SVG" };
    }
    if (r.at) {
      const last = r.last && fragmentElement(r.last, this.doc());
      if (last) return { ok: true, node: last };
      const failure = { ok: false, message: `${r.message}
${r.at}`, preamble: true };
      return failure;
    }
    if (r.transient || needsEnclosingCode(req.doc, req.math, r.message)) {
      return { ok: false, message: r.message, quiet: true };
    }
    return { ok: false, message: r.message };
  }
  subscribe(onChange) {
    let epoch = this.epoch;
    return this.typst.onChange(() => {
      if (this.epoch === epoch) return;
      epoch = this.epoch;
      onChange();
    });
  }
};
function fragmentElement(r, doc) {
  const Parser = doc.defaultView?.DOMParser ?? DOMParser;
  const parsed = new Parser().parseFromString(r.svg, "image/svg+xml").documentElement;
  if (parsed.nodeName !== "svg") return null;
  const svg = doc.importNode(parsed, true);
  svg.querySelectorAll("script").forEach((el) => el.remove());
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.style.width = `${r.wEm}em`;
  svg.style.height = `${r.hEm}em`;
  if (!r.display) svg.style.verticalAlign = `${r.vaEm}em`;
  const box = doc.createElement(r.display ? "div" : "span");
  box.className = r.display ? "tym-fragment is-display" : "tym-fragment";
  box.append(svg);
  return box;
}
function paperElement(r, doc, inverted) {
  const el = fragmentElement(r, doc);
  if (!el) return null;
  el.classList.add("is-paper", "lsp-lp-paper");
  el.classList.toggle("is-inverted", inverted);
  return el;
}
function renderFragment(host, t, view) {
  const renderer = host.renderer();
  const path = host.path();
  if (!renderer || !path) return null;
  const doc = view.dom.ownerDocument;
  const text = view.state.doc;
  const paper = "callTo" in t;
  const source = paper ? t.body.split("\n", 1)[0] : t.body;
  return (paper ? renderer.paper(path, text, t) : renderer.math(path, text, t)).then((r) => {
    if (!r.ok) {
      if (!r.at && needsEnclosingCode(text, { from: t.from, to: paper ? t.callTo : t.to }, r.message)) return null;
      return hoverError(r.message, r.at ?? source, doc);
    }
    const el = paper ? paperElement(r, doc, host.inverted?.() ?? false) : fragmentElement(r, doc);
    return el ?? hoverError("tinymist returned an unreadable SVG", source, doc);
  });
}
function typstRenderHover(host) {
  return renderHover({
    enabled: host.enabled,
    target: (state, pos) => typstMathAt(state.doc, pos) ?? typstPaperAt(state.doc, pos),
    render: (t, view) => renderFragment(host, t, view)
  });
}
function typstCursorPreview(host) {
  return cursorPreview({
    enabled: host.enabled,
    target: (state) => {
      const m = typstMathAt(state.doc, state.selection.main.head);
      if (!m?.display || !liveActive(state)) return m;
      return scanTypst(state.doc).some((c) => c.kind === "math" && c.from === m.from && c.block) ? null : m;
    },
    render: (m, view) => renderFragment(host, m, view)
  });
}

// src/editor/typstView.ts
var import_state11 = require("@codemirror/state");
var import_view11 = require("@codemirror/view");
var import_path5 = require("path");
var import_obsidian2 = require("obsidian");

// src/editor/lspExtensions.ts
var import_view10 = require("@codemirror/view");
var import_obsidian = require("obsidian");
function posToOffset(doc, pos) {
  const lineNo = Math.min(pos.line + 1, doc.lines);
  const line = doc.line(lineNo);
  return Math.min(line.from + pos.character, line.to);
}
function offsetToPos(doc, offset) {
  const line = doc.lineAt(offset);
  return { line: line.number - 1, character: offset - line.from };
}
function lspDiagnosticsToCm(state, diags) {
  return diags.map((d) => {
    let from = posToOffset(state.doc, d.range.start);
    let to = posToOffset(state.doc, d.range.end);
    if (to < from) [from, to] = [to, from];
    if (from === to && to < state.doc.length) to++;
    const severity = d.severity === 1 ? "error" : d.severity === 2 ? "warning" : "info";
    return { from, to, severity, message: d.message, source: d.source };
  });
}
function hoverToMarkdown(contents) {
  const one = (c) => typeof c === "string" ? c : c.language ? "```" + c.language + "\n" + c.value + "\n```" : c.value;
  return Array.isArray(contents) ? contents.map(one).join("\n\n") : one(contents);
}
function lspHoverTooltip(app, getLsp, getPath, skip) {
  return (0, import_view10.hoverTooltip)(
    async (view, pos) => {
      const lsp = getLsp();
      const path = getPath();
      if (!lsp || lsp.status !== "running" || !path) return null;
      let hv;
      try {
        hv = await lsp.hover(
          path,
          offsetToPos(view.state.doc, pos)
        );
      } catch {
        return null;
      }
      if (!hv?.contents) return null;
      const md = hoverToMarkdown(hv.contents);
      if (!md.trim() || skip?.(view.state, pos, md)) return null;
      let from = pos;
      let to = pos;
      if (hv.range) {
        from = posToOffset(view.state.doc, hv.range.start);
        to = posToOffset(view.state.doc, hv.range.end);
      }
      return {
        pos: from,
        end: to,
        above: true,
        create: () => {
          const dom = document.createElement("div");
          dom.className = "tym-hover markdown-rendered";
          const component = new import_obsidian.Component();
          component.load();
          void import_obsidian.MarkdownRenderer.render(app, md, dom, path, component);
          return { dom, destroy: () => component.unload() };
        }
      };
    },
    { hoverTime: 300, hideOnChange: true }
  );
}
function markdownInfoRenderer(app, getPath) {
  return (doc) => {
    const dom = document.createElement("div");
    if (doc.kind === "plaintext") {
      dom.className = "lsp-completion-info";
      dom.textContent = doc.value;
      return dom;
    }
    dom.className = "tym-completion-doc markdown-rendered";
    const component = new import_obsidian.Component();
    component.load();
    void import_obsidian.MarkdownRenderer.render(app, doc.value, dom, getPath() ?? "", component);
    return { dom, destroy: () => component.unload() };
  };
}

// src/editor/typstView.ts
var VIEW_TYPE_TYPST = "tinymist-typst";
function linesUpTo(text, max) {
  let n = 1;
  for (let at = text.indexOf("\n"); at >= 0 && n <= max; at = text.indexOf("\n", at + 1)) n++;
  return n;
}
var TypstView = class extends import_obsidian2.TextFileView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.lspFile = new LspDocument(() => this.plugin.lsp);
    this.detachDiagListener = plugin.onDiagnostics(
      (uri) => this.applyDiagnostics(uri)
    );
    this.mode = this.defaultMode();
    this.modeAction = this.addAction("book-open", "Switch to live preview", () => this.toggleMode());
    this.addAction("eye", "Open preview", () => {
      void this.plugin.openPreview(this);
    });
    this.syncModeUi();
    this.scope = new import_obsidian2.Scope(this.app.scope);
    registerEditorScope(this.scope, () => this.editor, {
      bold: ["*", "*"],
      italic: ["_", "_"],
      togglePreview: () => void this.plugin.togglePreview(this)
    });
    this.registerEvent(
      this.app.workspace.on("css-change", () => {
        if (this.editor) syncDarkTheme(this.editor);
      })
    );
  }
  editor = null;
  saveTimer = null;
  cursorTimer = null;
  semanticTimer = null;
  semanticGeneration = 0;
  /** Edits since the in-flight semantic-token request; its response is mapped through them. */
  semanticEdits = null;
  detachDiagListener = null;
  /** The server's copy of the open file. */
  lspFile;
  /** A save was skipped because an IME composition was open; compositionend reschedules it. */
  saveAfterComposition = false;
  /** The file uses CRLF line breaks (CodeMirror keeps LF); saves write them back. */
  crlf = false;
  /** Ephemeral state that arrived before the editor existed. */
  pendingEState = null;
  /** Kept in the view state (getState/setState), as Markdown views keep theirs. */
  mode;
  /** The header action that switches the mode. */
  modeAction;
  /** Live preview's renderer for the open file (its renders survive mode switches). */
  liveRenderer = null;
  getViewType() {
    return VIEW_TYPE_TYPST;
  }
  getDisplayText() {
    return this.file?.basename ?? "Typst";
  }
  getIcon() {
    return "sigma";
  }
  /** The CodeMirror view, for plugin commands. */
  get cm() {
    return this.editor;
  }
  get editingMode() {
    return this.mode;
  }
  /** The view state with the editing mode: it survives a restart through workspace.json. */
  getState() {
    return { ...super.getState(), mode: this.mode };
  }
  /**
   * A state's mode applies (a restored leaf, history navigation); a state without one (a
   * file opened in this leaf) keeps the leaf's, as Markdown views do. A new view starts in
   * the default mode.
   */
  async setState(state, result) {
    const mode = state?.mode;
    if (mode === "live" || mode === "source") this.mode = mode;
    await super.setState(state, result);
    this.applyMode();
  }
  /**
   * Switch between source and live preview: the header action and the command "Toggle live
   * preview". Only the compartment changes, so the document, selection, undo history and
   * scroll stay. Live preview is refused for files over LIVE_MAX_LINES lines (a Notice).
   */
  setMode(mode) {
    if (mode === "live") {
      const typst = this.plugin.typstRender;
      if (!typst) {
        new import_obsidian2.Notice("Tinymist: live preview needs a vault on the local file system.");
        return false;
      }
      const lines = this.editor?.state.doc.lines ?? 0;
      if (lines > LIVE_MAX_LINES) {
        new import_obsidian2.Notice(
          `Tinymist: live preview is limited to ${LIVE_MAX_LINES.toLocaleString("en-US")} lines (this file has ${lines.toLocaleString("en-US")}).`
        );
        return false;
      }
      typst.retryFailed();
    }
    if (mode === this.mode) return true;
    this.mode = mode;
    this.applyMode();
    this.app.workspace.requestSaveLayout();
    return true;
  }
  toggleMode() {
    this.setMode(this.mode === "live" ? "source" : "live");
  }
  defaultMode() {
    return this.plugin.settings.editingMode === "live" && this.plugin.typstRender ? "live" : "source";
  }
  /** "Show render statistics": the live renderer's numbers, or null in source mode. */
  renderStatistics() {
    if (!this.editor || !isLive(this.editor.state)) return null;
    const s = renderStats(this.editor);
    return `${s.renders} renders (p50 ${s.p50} ms, p95 ${s.p95} ms), ${s.pending} pending; cache ${s.cached} held, ${s.hits} hits, ${s.misses} misses; ${s.builds} decoration builds (p50 ${s.buildP50} ms, p95 ${s.buildP95} ms)`;
  }
  getViewData() {
    if (!this.editor) return this.data;
    const text = this.editor.state.doc.toString();
    return this.crlf ? text.replace(/\n/g, "\r\n") : text;
  }
  setViewData(data, clear) {
    this.crlf = /^[^\n]*\r\n/.test(data);
    if (clear && this.mode === "live" && linesUpTo(data, LIVE_MAX_LINES) > LIVE_MAX_LINES) this.mode = "source";
    if (!this.editor) {
      this.contentEl.addClasses(["tym-editor-content", "lsp-cm-view"]);
      this.editor = new import_view11.EditorView({
        state: this.stateFor(data),
        parent: this.contentEl
      });
    } else if (clear) {
      this.dropSemanticRequest();
      this.editor.setState(this.stateFor(data));
    } else {
      setDocText(this.editor, data);
    }
    if (clear && this.pendingEState) {
      applyEphemeralState(this.editor, this.pendingEState);
      this.pendingEState = null;
    }
    if (clear) this.syncModeUi();
    this.syncLspOpen();
    if (clear) this.plugin.syncPinnedMain();
  }
  async onUnloadFile(file) {
    if (this.editor) this.plugin.history.save(file.path, this.editor.state);
    this.clearTimers();
    await super.onUnloadFile(file);
    this.lspFile.close();
  }
  async onRename(file) {
    await super.onRename(file);
    this.syncLspOpen();
    if (this.editor && this.mode === "live") {
      this.editor.dispatch({ effects: livePreviewCompartment.reconfigure(this.liveExtension()) });
    }
  }
  clear() {
    this.clearTimers();
    this.lspFile.close();
  }
  async onClose() {
    this.clearTimers();
    await super.onClose();
    this.detachDiagListener?.();
    this.detachDiagListener = null;
    this.editor?.destroy();
    this.editor = null;
  }
  getEphemeralState() {
    const state = super.getEphemeralState();
    return this.editor ? { ...state, ...getEphemeralState(this.editor) } : state;
  }
  /** Cursor/scroll round trip and `{focus: true}` when Obsidian activates the leaf. */
  setEphemeralState(state) {
    super.setEphemeralState(state);
    if (!state || typeof state !== "object") return;
    if (this.editor) applyEphemeralState(this.editor, state);
    else this.pendingEState = state;
  }
  /** Obsidian's "Search current file" (Mod-F) calls this. */
  showSearch(replace = false) {
    if (this.editor) showSearch(this.editor, replace);
  }
  /** Absolute filesystem path of the open file, or null. */
  absolutePath() {
    const base = this.plugin.vaultBasePath();
    if (!base || !this.file) return null;
    return (0, import_path5.join)(base, this.file.path);
  }
  /** Re-announce the open buffer, e.g. after a language-server restart. */
  reannounce() {
    this.lspFile.reset();
    this.syncLspOpen();
  }
  /** Bring the server's copy of the file up to the editor (before a request). */
  syncLsp() {
    if (this.editor) this.syncLspDoc(this.editor.state.doc);
  }
  /**
   * Never writes uncommitted IME text (Pinyin before a candidate is picked): a second
   * pane, sync and git would see it. The save debounce below and Obsidian's own
   * requestSave both come here; closing the file (`clear`) still writes.
   */
  async save(clear) {
    if (!clear && this.editor?.compositionStarted) {
      this.saveAfterComposition = true;
      return;
    }
    this.saveAfterComposition = false;
    await super.save(clear);
  }
  /** A state for `data`: the cached one when this file was open before (undo history). */
  stateFor(data) {
    const extensions = [
      typstEditorExtensions(
        {
          completion: tinymistBackend(
            () => this.plugin.lsp,
            () => this.absolutePath(),
            (state) => this.syncLspDoc(state.doc)
          ),
          inline: () => this.plugin.yolo.inline,
          yolo: this.plugin.yolo.extension(() => this.file?.name ?? null),
          // The formula's (or a call's page) render first, then tinymist's text hover
          // (signatures of aliases); the cursor preview floats below the formula being typed.
          hover: [
            typstRenderHover(this.renderHost(() => this.plugin.settings.hoverRender)),
            typstCursorPreview(this.renderHost(() => this.plugin.settings.cursorPreview)),
            lspHoverTooltip(
              this.plugin.app,
              () => this.plugin.lsp,
              () => this.absolutePath(),
              // In a rendered formula a symbol's sampled values only repeat the render.
              (state, pos, md) => this.plugin.settings.hoverRender && md.startsWith("### Sampled Values") && typstMathAt(state.doc, pos) !== null
            )
          ],
          live: this.liveExtension(),
          renderInfo: markdownInfoRenderer(
            this.plugin.app,
            () => this.file?.path ?? null
          ),
          onEdit: (_view, changes, startDoc) => this.onEdited(changes, startDoc),
          onUpdate: (update) => this.onUpdate(update),
          gotoDefinition: () => void this.gotoDefinition()
        },
        data
      ),
      // After the editor stack, so keyArbiter stays the first extension.
      import_view11.EditorView.domEventHandlers({
        compositionend: () => {
          if (this.saveAfterComposition) this.scheduleSave();
          return false;
        }
      })
    ];
    const key = this.file?.path;
    return key && this.plugin.history.restore(key, data, { extensions }) || import_state11.EditorState.create({ doc: data, extensions });
  }
  /**
   * The render hover's and cursor preview's view of this file, gated by `enabled`. Paper
   * renders invert as the preview does: with "Invert preview colors" auto, in a dark theme.
   */
  renderHost(enabled) {
    return {
      renderer: () => this.plugin.typstRender,
      path: () => this.absolutePath(),
      enabled,
      inverted: () => this.plugin.settings.invertPreviewColors === "auto" && this.contentEl.ownerDocument.body.classList.contains("theme-dark")
    };
  }
  /**
   * The content of livePreviewCompartment for the mode (also what HistoryCache.restore
   * gets): live preview with this file's renderer, or nothing.
   */
  liveExtension() {
    const typst = this.plugin.typstRender;
    const path = this.absolutePath();
    if (this.mode !== "live" || !typst || !path) return [];
    if (this.liveRenderer?.file !== path) {
      this.liveRenderer = new TypstLiveRenderer(typst, path, () => this.contentEl.ownerDocument);
    }
    return livePreview({ language: typstLiveLanguage(), renderer: this.liveRenderer });
  }
  /** The editor's compartment and the header action as the mode says. */
  applyMode() {
    const editor = this.editor;
    if (editor && this.mode === "live" && editor.state.doc.lines > LIVE_MAX_LINES) this.mode = "source";
    if (editor && isLive(editor.state) !== (this.mode === "live")) {
      editor.dispatch({ effects: livePreviewCompartment.reconfigure(this.liveExtension()) });
    }
    this.syncModeUi();
  }
  syncModeUi() {
    const live = this.mode === "live";
    (0, import_obsidian2.setIcon)(this.modeAction, live ? "code" : "book-open");
    this.modeAction.setAttribute("aria-label", live ? "Switch to source mode" : "Switch to live preview");
    this.contentEl.classList.toggle("is-live-preview", live);
  }
  /** A committed edit (never mid-composition): sync the server, save, re-highlight. */
  onEdited(changes, startDoc) {
    if (!this.editor) return;
    this.syncLspDoc(this.editor.state.doc, { changes, startDoc });
    this.scheduleSemanticTokens();
    this.requestSave();
    this.scheduleSave();
  }
  scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.save().then(() => {
        const path = this.absolutePath();
        if (path && !this.saveAfterComposition) this.plugin.lsp?.didSave(path);
      });
    }, this.plugin.settings.saveDebounceMs);
  }
  onUpdate(update) {
    const edits = this.semanticEdits;
    if (update.docChanged && edits) {
      this.semanticEdits = edits.newLength === update.changes.length ? edits.compose(update.changes) : null;
    }
    if (update.selectionSet || update.docChanged) this.onCursorMoved();
  }
  onCursorMoved() {
    if (this.cursorTimer) clearTimeout(this.cursorTimer);
    this.cursorTimer = setTimeout(() => {
      this.cursorTimer = null;
      const path = this.absolutePath();
      if (!path || !this.editor) return;
      const pos = offsetToPos(
        this.editor.state.doc,
        this.editor.state.selection.main.head
      );
      this.plugin.preview.cursorMoved(path, pos.line, pos.character);
    }, 300);
  }
  /** Current cursor position in LSP line/character terms. */
  cursorPosition() {
    if (!this.editor) return null;
    return offsetToPos(
      this.editor.state.doc,
      this.editor.state.selection.main.head
    );
  }
  /** Place the cursor, scroll it into view, and focus the editor. */
  setCursor(line, character) {
    if (!this.editor) return;
    const pos = posToOffset(this.editor.state.doc, { line, character });
    this.editor.dispatch({
      selection: { anchor: pos },
      effects: import_view11.EditorView.scrollIntoView(pos, { y: "center" })
    });
    this.editor.focus();
  }
  /** Apply LSP text edits (offsets resolved against the current doc). */
  applyTextEdits(edits) {
    if (!this.editor || !edits.length) return;
    const doc = this.editor.state.doc;
    this.editor.dispatch({
      changes: edits.map((e) => ({
        from: posToOffset(doc, e.range.start),
        to: posToOffset(doc, e.range.end),
        insert: e.newText
      }))
    });
  }
  async gotoDefinition() {
    const path = this.absolutePath();
    const lsp = this.plugin.lsp;
    if (!path || !this.editor || lsp?.status !== "running") return;
    this.syncLsp();
    const pos = offsetToPos(
      this.editor.state.doc,
      this.editor.state.selection.main.head
    );
    let raw;
    try {
      raw = await lsp.definition(path, pos);
    } catch {
      return;
    }
    const first = Array.isArray(raw) ? raw[0] : raw;
    if (!first) return;
    const loc = first;
    const uri = loc.uri ?? loc.targetUri;
    const range = loc.range ?? loc.targetSelectionRange ?? loc.targetRange;
    if (!uri || !range) return;
    let targetPath;
    try {
      targetPath = uriToPath(uri);
    } catch {
      return;
    }
    await this.plugin.openAndPlaceCursor(
      targetPath,
      range.start.line,
      range.start.character
    );
  }
  async formatDocument() {
    const path = this.absolutePath();
    const lsp = this.plugin.lsp;
    if (!path || !this.editor || lsp?.status !== "running") return;
    this.syncLsp();
    const requestDoc = this.editor.state.doc;
    let edits;
    try {
      edits = await lsp.formatting(path);
    } catch {
      return;
    }
    if (this.editor?.state.doc !== requestDoc) return;
    if (Array.isArray(edits) && edits.length) {
      this.applyTextEdits(edits);
    }
  }
  scheduleSemanticTokens() {
    if (this.semanticTimer) clearTimeout(this.semanticTimer);
    this.semanticTimer = setTimeout(() => {
      this.semanticTimer = null;
      void this.fetchSemanticTokens();
    }, 150);
  }
  async fetchSemanticTokens() {
    const path = this.absolutePath();
    const lsp = this.plugin.lsp;
    const editor = this.editor;
    if (!path || !editor || lsp?.status !== "running" || editor.compositionStarted) {
      return;
    }
    const provider = lsp.serverCapabilities?.semanticTokensProvider;
    const legend = provider?.legend;
    if (!legend?.tokenTypes?.length) return;
    this.syncLspDoc(editor.state.doc);
    const generation2 = ++this.semanticGeneration;
    const requestDoc = editor.state.doc;
    this.semanticEdits = import_state11.ChangeSet.empty(requestDoc.length);
    let res;
    try {
      res = await lsp.semanticTokensFull(path);
    } catch {
      return;
    }
    const data = res?.data;
    const edits = this.semanticEdits;
    if (!data || !edits || generation2 !== this.semanticGeneration || this.editor !== editor) {
      return;
    }
    this.semanticEdits = null;
    const stale = [];
    edits.iterChangedRanges((_fA, _tA, fromB, toB) => stale.push({ from: fromB, to: toB }));
    editor.dispatch({
      effects: [
        setSemanticActive.of(true),
        setSemanticTokens.of(
          decodeSemanticTokens(requestDoc, data, legend).map(edits)
        ),
        markSemanticStale.of(stale)
      ]
    });
  }
  dropSemanticRequest() {
    this.semanticGeneration++;
    this.semanticEdits = null;
  }
  clearTimers() {
    for (const timer of [this.cursorTimer, this.semanticTimer, this.saveTimer]) {
      if (timer) clearTimeout(timer);
    }
    this.cursorTimer = this.semanticTimer = this.saveTimer = null;
    this.dropSemanticRequest();
  }
  syncLspOpen() {
    const path = this.absolutePath();
    if (!path || !this.editor) return;
    if (this.lspFile.open(path, this.editor.state.doc)) {
      this.applyDiagnostics(pathToUri(path));
      this.scheduleSemanticTokens();
    }
  }
  syncLspDoc(doc, edit) {
    if (this.lspFile.path === this.absolutePath()) this.lspFile.sync(doc, edit);
  }
  /**
   * The server's current diagnostics for the open file, into the editor's lint layer only
   * (never `setDiagnostics` directly): new ones on the line being typed wait for a pause
   * or for the cursor to leave the line (typingDiagnostics), so tinymist's per-keystroke
   * publishes do not flash while typing.
   */
  applyDiagnostics(uri) {
    const path = this.absolutePath();
    if (!path || !this.editor) return;
    if (uri !== pathToUri(path)) return;
    const diags = this.plugin.lsp?.diagnostics(uri) ?? [];
    setTypingDiagnostics(this.editor, lspDiagnosticsToCm(this.editor.state, diags));
  }
};

// src/preview/previewManager.ts
var import_path6 = require("path");
var PreviewManager = class {
  constructor(plugin) {
    this.plugin = plugin;
  }
  url = null;
  filePath = null;
  taskId = null;
  handlersRegistered = false;
  registerHandlers() {
    const lsp = this.plugin.lsp;
    if (!lsp) return;
    lsp.onNotification("tinymist/preview/dispose", (params) => {
      const { taskId } = params ?? {};
      if (taskId && taskId === this.taskId) {
        this.taskId = null;
        this.url = null;
        this.filePath = null;
      }
    });
    lsp.onNotification("tinymist/preview/scrollSource", (params) => {
      this.plugin.jumpToSource(params);
    });
    this.handlersRegistered = true;
  }
  /** Called by the plugin after a language-server (re)start. */
  onLspRestart() {
    this.handlersRegistered = false;
    this.taskId = null;
    this.url = null;
    this.filePath = null;
  }
  async start(filePath) {
    const lsp = this.plugin.lsp;
    if (!lsp || lsp.status !== "running") {
      throw new Error("language server is not running");
    }
    if (this.taskId && this.filePath === filePath && this.url) {
      return this.url;
    }
    await this.stop();
    if (!this.handlersRegistered) this.registerHandlers();
    const taskId = Math.random().toString(36).slice(2, 9);
    const args = [
      "--task-id",
      taskId,
      "--data-plane-host",
      "127.0.0.1:0",
      // SVG in-window rendering keeps real page elements in the DOM, which
      // click-to-source jumping needs (canvas pages are not clickable).
      "--partial-rendering=true"
    ];
    if (this.plugin.settings.invertPreviewColors !== "never") {
      args.push(`--invert-colors=${this.plugin.settings.invertPreviewColors}`);
    }
    const root = this.plugin.vaultBasePath();
    if (!root) throw new Error("preview requires a local vault");
    const entry = previewEntry(filePath, root);
    lsp.setPreviewSource(entry.sourceInput);
    args.push("--page-title", (0, import_path6.basename)(filePath), entry.filePath);
    let result;
    try {
      result = await lsp.executeCommand(
        "tinymist.doStartPreview",
        [args],
        2e4
      );
    } catch (error) {
      lsp.setPreviewSource();
      throw error;
    }
    const port = result?.staticServerPort;
    if (!port) {
      await lsp.executeCommand("tinymist.doKillPreview", [taskId], 5e3).catch(() => {
      });
      lsp.setPreviewSource();
      throw new Error("preview did not report a server port");
    }
    this.taskId = taskId;
    this.filePath = filePath;
    this.url = `http://127.0.0.1:${port}`;
    return this.url;
  }
  /** Editor cursor moved: scroll the preview to the source position. */
  cursorMoved(filepath, line, character) {
    const lsp = this.plugin.lsp;
    if (!lsp || lsp.status !== "running" || !this.taskId) return;
    void lsp.executeCommand("tinymist.scrollPreview", [
      this.taskId,
      { event: "panelScrollTo", filepath, line, character }
    ]).catch(() => {
    });
  }
  async stop() {
    const taskId = this.taskId;
    this.taskId = null;
    this.url = null;
    this.filePath = null;
    if (!taskId) return;
    const lsp = this.plugin.lsp;
    if (lsp && lsp.status === "running") {
      await lsp.executeCommand("tinymist.doKillPreview", [taskId], 5e3).catch(() => {
      });
      lsp.setPreviewSource();
      lsp.pinMain(lsp.mainFile);
    }
  }
};

// src/preview/previewView.ts
var import_obsidian3 = require("obsidian");
var VIEW_TYPE_TYPST_PREVIEW = "tinymist-preview";
var PreviewView = class extends import_obsidian3.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  iframe = null;
  getViewType() {
    return VIEW_TYPE_TYPST_PREVIEW;
  }
  getDisplayText() {
    return "Typst preview";
  }
  getIcon() {
    return "eye";
  }
  setUrl(url) {
    if (!this.iframe) {
      this.contentEl.addClass("tym-preview-content");
      this.iframe = this.contentEl.createEl("iframe", {
        cls: "tym-preview-frame"
      });
    }
    if (this.iframe.src !== url) this.iframe.src = url;
  }
  async onClose() {
    void this.plugin.preview.stop();
    this.iframe = null;
    await super.onClose();
  }
};

// src/settings.ts
var import_obsidian4 = require("obsidian");
var DEFAULT_SETTINGS = {
  binaryPath: "",
  saveDebounceMs: 500,
  invertPreviewColors: "never",
  yoloTabCompletion: false,
  pinBookMain: true,
  hoverRender: true,
  cursorPreview: false,
  editingMode: "source"
};
var TinymistSettingTab = class extends import_obsidian4.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    new import_obsidian4.Setting(containerEl).setName("Tinymist binary path").setDesc(
      "Absolute path to the tinymist executable. Leave empty to auto-detect from common install locations and the login shell PATH."
    ).addText(
      (text) => text.setPlaceholder("/opt/homebrew/bin/tinymist").setValue(this.plugin.settings.binaryPath).onChange(async (value) => {
        this.plugin.settings.binaryPath = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian4.Setting(containerEl).setName("Save debounce (ms)").setDesc(
      "How long to wait after an edit before writing the file to disk. Disk writes trigger the live preview refresh."
    ).addText(
      (text) => text.setValue(String(this.plugin.settings.saveDebounceMs)).onChange(async (value) => {
        const n = Number(value);
        if (Number.isFinite(n) && n >= 100 && n <= 1e4) {
          this.plugin.settings.saveDebounceMs = n;
          await this.plugin.saveSettings();
        }
      })
    );
    new import_obsidian4.Setting(containerEl).setName("Compile chapters through their book").setDesc(
      "When a chapter is included by a main.typ above it, compile it through that file, so @ completes labels from every chapter and diagnostics see the book's imports."
    ).addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.pinBookMain).onChange(async (value) => {
        this.plugin.settings.pinBookMain = value;
        await this.plugin.saveSettings();
        this.plugin.syncPinnedMain();
      })
    );
    const yoloDesc = () => "Show the YOLO plugin's AI completion (ghost text) in Typst files: Tab accepts, Shift-Tab or Escape dismisses, and the completion popup always wins. Uses YOLO's own triggers and its tab-completion toggle. May break when YOLO updates. Status: " + (this.plugin.settings.yoloTabCompletion ? this.plugin.yolo.describe() : "off") + ".";
    const yolo = new import_obsidian4.Setting(containerEl).setName("YOLO tab completion (experimental)").setDesc(yoloDesc()).addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.yoloTabCompletion).onChange(async (value) => {
        this.plugin.settings.yoloTabCompletion = value;
        await this.plugin.saveSettings();
        this.plugin.yolo.refresh();
        yolo.setDesc(yoloDesc());
      })
    );
    new import_obsidian4.Setting(containerEl).setName("Invert preview colors").setDesc("Useful for dark themes; 'auto' follows the system scheme.").addDropdown(
      (dd) => dd.addOptions({ never: "never", auto: "auto" }).setValue(this.plugin.settings.invertPreviewColors).onChange(async (value) => {
        this.plugin.settings.invertPreviewColors = value === "auto" ? "auto" : "never";
        await this.plugin.saveSettings();
        this.plugin.preview.stop();
      })
    );
    new import_obsidian4.Setting(containerEl).setName("Rendering").setHeading();
    new import_obsidian4.Setting(containerEl).setName("Render formulas on hover").setDesc(
      `When the pointer rests on math, show the rendered formula above tinymist's hover; on the #name of a call with a content body (#theorem[\u2026]), or of #figure or #image, show the call on a page 400pt wide (inverted in a dark theme when "Invert preview colors" is auto). A second tinymist process renders it from the unsaved text with the book main's imports and rules (the lines before it includes the chapter) and the file's own definitions above it. A .tinymist-fragment.typ file in the file's folder or above replaces the book main's part, e.g. to set the fonts a template applies inside its #show rule.`
    ).addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.hoverRender).onChange(async (value) => {
        this.plugin.settings.hoverRender = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian4.Setting(containerEl).setName("Preview the formula at the cursor").setDesc(
      "While the cursor is in a formula, show its rendering below it and update it as you type (inline math in both modes, display math in source mode). Hidden while the completion list is open."
    ).addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.cursorPreview).onChange(async (value) => {
        this.plugin.settings.cursorPreview = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian4.Setting(containerEl).setName("Default editing mode").setDesc(
      'The mode newly opened Typst files start in. In live preview, formulas render in place (by the same renderer as the hover) and show their source while the cursor is on them; a formula that fails keeps its source. Each tab keeps its own mode: switch it with the header button or the command "Toggle live preview". Files over 10,000 lines stay in source mode.'
    ).addDropdown(
      (dd) => dd.addOptions({ source: "Source", live: "Live preview" }).setValue(this.plugin.settings.editingMode).onChange(async (value) => {
        this.plugin.settings.editingMode = value === "live" ? "live" : "source";
        await this.plugin.saveSettings();
      })
    );
  }
};

// src/main.ts
var TinymistPlugin = class extends import_obsidian5.Plugin {
  settings = DEFAULT_SETTINGS;
  lsp = null;
  preview = new PreviewManager(this);
  /** Undo history of recently closed .typ files, restored on reopen. */
  history = new HistoryCache();
  /** YOLO AI completion in our editors; one per plugin, shared by every view. */
  yolo;
  /** The second `tinymist lsp` that renders formulas (null without a vault folder). */
  fragments = null;
  /** Formula renders for the hover, cached across views. */
  typstRender = null;
  diagListeners = /* @__PURE__ */ new Set();
  statusBarEl = null;
  resolvedBinary;
  async onload() {
    await this.loadSettings();
    this.yolo = new YoloBridge(this.app, {
      name: "tinymist",
      enabled: () => this.settings.yoloTabCompletion
    });
    const root = this.vaultBasePath();
    if (root) {
      this.fragments = new TypstFragmentRenderer({ bin: () => this.resolveBinary(), root });
      this.typstRender = new TypstRender(this.fragments, root);
    }
    this.registerView(VIEW_TYPE_TYPST, (leaf) => new TypstView(leaf, this));
    this.registerView(
      VIEW_TYPE_TYPST_PREVIEW,
      (leaf) => new PreviewView(leaf, this)
    );
    this.registerExtensions(["typ"], VIEW_TYPE_TYPST);
    this.statusBarEl = this.addStatusBarItem();
    this.setStatusBar("stopped");
    this.addCommand({
      id: "open-preview",
      name: "Open preview",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(TypstView);
        if (!view?.absolutePath()) return false;
        if (!checking) void this.openPreview(view);
        return true;
      }
    });
    this.addCommand({
      id: "toggle-live-preview",
      name: "Toggle live preview",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(TypstView);
        if (!view) return false;
        if (!checking) view.toggleMode();
        return true;
      }
    });
    this.addCommand({
      id: "show-render-statistics",
      name: "Show render statistics",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(TypstView);
        if (view?.editingMode !== "live") return false;
        if (!checking) new import_obsidian5.Notice(`Tinymist live preview: ${view.renderStatistics() ?? "not rendering"}`, 1e4);
        return true;
      }
    });
    this.addCommand({
      id: "restart-language-server",
      name: "Restart language server",
      callback: () => void this.startLsp(true)
    });
    this.addCommand({
      id: "goto-definition",
      name: "Go to definition",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(TypstView);
        if (!view) return false;
        if (!checking) void view.gotoDefinition();
        return true;
      }
    });
    this.addCommand({
      id: "format-document",
      name: "Format document",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(TypstView);
        if (!view) return false;
        if (!checking) void view.formatDocument();
        return true;
      }
    });
    this.addCommand({
      id: "rename-symbol",
      name: "Rename symbol at cursor",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(TypstView);
        if (!view || this.lsp?.status !== "running") return false;
        if (!checking) new RenameModal(this.app, this, view).open();
        return true;
      }
    });
    this.addCommand({
      id: "trigger-completion",
      name: "Trigger completion",
      checkCallback: (checking) => {
        const cm = this.app.workspace.getActiveViewOfType(TypstView)?.cm;
        if (!cm) return false;
        if (!checking) (0, import_autocomplete6.startCompletion)(cm);
        return true;
      }
    });
    this.addCommand({
      id: "trigger-ai-completion",
      name: "Trigger AI completion (YOLO)",
      checkCallback: (checking) => {
        const cm = this.app.workspace.getActiveViewOfType(TypstView)?.cm;
        if (!cm || !this.settings.yoloTabCompletion) return false;
        if (!checking && !this.yolo.triggerNow(cm)) {
          new import_obsidian5.Notice(`Tinymist: no AI completion here (${this.yolo.describe()}).`);
        }
        return true;
      }
    });
    this.addSettingTab(new TinymistSettingTab(this.app, this));
    this.registerEvent(
      this.app.vault.on(
        "rename",
        (file, oldPath) => this.history.rename(oldPath, file.path)
      )
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => this.history.delete(file.path))
    );
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => this.syncPinnedMain())
    );
    this.app.workspace.onLayoutReady(() => {
      void this.startLsp(false);
      const typ = (file) => !(file instanceof import_obsidian5.TFile) || file.extension === "typ";
      const changed = (event, ...paths) => {
        const root2 = this.vaultBasePath();
        if (root2) for (const p of paths) this.typstRender?.fileChanged((0, import_path7.join)(root2, p), event);
      };
      this.registerEvent(
        this.app.vault.on("modify", (file) => file instanceof import_obsidian5.TFile && typ(file) && changed("modify", file.path))
      );
      this.registerEvent(
        this.app.vault.on("create", (file) => file instanceof import_obsidian5.TFile && typ(file) && changed("create", file.path))
      );
      this.registerEvent(this.app.vault.on("delete", (file) => typ(file) && changed("delete", file.path)));
      this.registerEvent(
        this.app.vault.on(
          "rename",
          (file, oldPath) => (typ(file) || oldPath.endsWith(".typ")) && changed("rename", file.path, oldPath)
        )
      );
    });
  }
  onunload() {
    this.yolo.destroy();
    this.lsp?.stop();
    this.lsp = null;
    this.preview.stop();
    this.fragments?.dispose();
    this.typstRender?.dispose();
  }
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() {
    this.resolvedBinary = void 0;
    this.fragments?.stop();
    this.typstRender?.retryFailed();
    await this.saveData(this.settings);
  }
  vaultBasePath() {
    const adapter = this.app.vault.adapter;
    return adapter instanceof import_obsidian5.FileSystemAdapter ? adapter.getBasePath() : null;
  }
  resolveBinary() {
    if (this.resolvedBinary !== void 0) return this.resolvedBinary;
    const candidates = [];
    if (this.settings.binaryPath.trim()) {
      candidates.push(this.settings.binaryPath.trim());
    }
    if (process.platform === "win32") {
      candidates.push(
        (0, import_path7.join)((0, import_os.homedir)(), ".cargo", "bin", "tinymist.exe"),
        (0, import_path7.join)(
          process.env.LOCALAPPDATA ?? (0, import_path7.join)((0, import_os.homedir)(), "AppData", "Local"),
          "Microsoft",
          "WinGet",
          "Links",
          "tinymist.exe"
        )
      );
    } else {
      candidates.push(
        "/opt/homebrew/bin/tinymist",
        "/usr/local/bin/tinymist",
        (0, import_path7.join)((0, import_os.homedir)(), ".cargo", "bin", "tinymist")
      );
    }
    for (const c of candidates) {
      if ((0, import_fs3.existsSync)(c)) {
        this.resolvedBinary = c;
        return c;
      }
    }
    const probe = (0, import_child_process2.spawnSync)(
      process.platform === "win32" ? "where.exe" : "/bin/sh",
      process.platform === "win32" ? ["tinymist"] : ["-lc", "command -v tinymist"],
      {
        encoding: "utf8",
        timeout: 4e3
      }
    );
    const found = probe.status === 0 ? probe.stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean) ?? "" : "";
    this.resolvedBinary = found || null;
    return this.resolvedBinary;
  }
  onDiagnostics(cb) {
    this.diagListeners.add(cb);
    return () => this.diagListeners.delete(cb);
  }
  async startLsp(restart) {
    if (this.lsp) {
      if (!restart && this.lsp.status === "running") return;
      this.lsp.stop();
      this.lsp = null;
    }
    const bin = this.resolveBinary();
    const root = this.vaultBasePath();
    if (!root) return;
    if (!bin) {
      this.setStatusBar("failed");
      new import_obsidian5.Notice(
        "Tinymist: binary not found. Install tinymist (brew install tinymist) or set its path in the plugin settings.",
        1e4
      );
      return;
    }
    const lsp = new LspClient(bin, root, (uri) => {
      for (const cb of this.diagListeners) cb(uri);
    });
    lsp.onStatusChange = (s) => this.setStatusBar(s);
    this.lsp = lsp;
    try {
      await lsp.start();
    } catch (err) {
      console.error("[tinymist] failed to start language server:", err);
      new import_obsidian5.Notice("Tinymist: failed to start language server. See console.");
      return;
    }
    this.preview.onLspRestart();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_TYPST)) {
      if (leaf.view instanceof TypstView) leaf.view.reannounce();
    }
    this.syncPinnedMain();
  }
  /**
   * Compile the active chapter through its book's main.typ (see bookMain), so `@`
   * completes labels from every chapter; standalone files compile on their own.
   * Only the active Typst editor decides; other leaves leave the pin alone. A
   * running preview owns tinymist's main until it stops (PreviewManager.stop).
   */
  syncPinnedMain() {
    const lsp = this.lsp;
    const path = this.app.workspace.getActiveViewOfType(TypstView)?.absolutePath();
    const root = this.vaultBasePath();
    if (!lsp || lsp.status !== "running" || !path || !root) return;
    const main = this.settings.pinBookMain ? bookMain(path, root) : null;
    if (main === lsp.mainFile) return;
    if (this.preview.url) lsp.mainFile = main;
    else lsp.pinMain(main);
  }
  /** Handle a preview-click jump pushed by the language server. */
  jumpToSource(jump) {
    if (!jump?.filepath || !jump.start) return;
    void this.openAndPlaceCursor(jump.filepath, jump.start[0], jump.start[1]);
  }
  /** Open an absolute vault file path and place the cursor. */
  async openAndPlaceCursor(absPath, line, character) {
    const rel = this.vaultRelativePath(absPath);
    if (!rel) return;
    const file = this.app.vault.getAbstractFileByPath(rel);
    if (!(file instanceof import_obsidian5.TFile)) return;
    let leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_TYPST).find(
      (l) => l.view instanceof TypstView && l.view.file?.path === rel
    ) ?? null;
    if (leaf) {
      this.app.workspace.setActiveLeaf(leaf, { focus: true });
    } else {
      leaf = this.app.workspace.getLeaf(false);
      await leaf.openFile(file);
    }
    if (leaf.view instanceof TypstView) leaf.view.setCursor(line, character);
  }
  /** Apply an LSP WorkspaceEdit across open views and on-disk files. */
  async applyWorkspaceEdit(edit) {
    const perFile = /* @__PURE__ */ new Map();
    const e = edit;
    if (e?.changes) {
      for (const [uri, edits] of Object.entries(e.changes)) {
        perFile.set(uriToPath(uri), edits);
      }
    } else if (e?.documentChanges) {
      for (const dc of e.documentChanges) {
        if (dc.textDocument?.uri && dc.edits) {
          perFile.set(uriToPath(dc.textDocument.uri), dc.edits);
        }
      }
    }
    let count = 0;
    for (const [absPath, edits] of perFile) {
      if (!edits.length) continue;
      count += edits.length;
      const view = this.app.workspace.getLeavesOfType(VIEW_TYPE_TYPST).map((l) => l.view).find(
        (v) => v instanceof TypstView && v.absolutePath() === absPath
      );
      if (view) {
        view.applyTextEdits(edits);
      } else {
        await this.applyEditsToFile(absPath, edits);
      }
    }
    return count;
  }
  async applyEditsToFile(absPath, edits) {
    const rel = this.vaultRelativePath(absPath);
    if (!rel) return;
    const adapter = this.app.vault.adapter;
    let text;
    try {
      text = await adapter.read(rel);
    } catch {
      return;
    }
    const starts = [0];
    for (let i = 0; i < text.length; i++) {
      if (text[i] === "\n") starts.push(i + 1);
    }
    const toOffset = (p) => {
      const lineStart2 = starts[Math.min(p.line, starts.length - 1)];
      const lineEnd2 = p.line + 1 < starts.length ? starts[p.line + 1] - 1 : text.length;
      return Math.min(lineStart2 + p.character, lineEnd2);
    };
    const resolved = edits.map((e2) => ({
      from: toOffset(e2.range.start),
      to: toOffset(e2.range.end),
      insert: e2.newText
    })).sort((a, b) => b.from - a.from);
    for (const r of resolved) {
      text = text.slice(0, r.from) + r.insert + text.slice(r.to);
    }
    await adapter.write(rel, text);
  }
  vaultRelativePath(absPath) {
    const base = this.vaultBasePath();
    if (!base) return null;
    const rel = (0, import_path7.relative)(base, absPath);
    if (!rel || rel === ".." || rel.startsWith(`..${import_path7.sep}`) || (0, import_path7.isAbsolute)(rel)) {
      return null;
    }
    return rel.split(import_path7.sep).join("/");
  }
  /** Mod-E: close the preview of this file, or open one. */
  async togglePreview(view) {
    const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_TYPST_PREVIEW)[0];
    const path = view.absolutePath();
    if (leaf && path && this.preview.filePath === path) {
      leaf.detach();
      return;
    }
    await this.openPreview(view);
  }
  async openPreview(view) {
    const path = view.absolutePath();
    if (!path) return;
    let url;
    try {
      url = await this.preview.start(path);
    } catch (err) {
      console.error("[tinymist] preview failed:", err);
      new import_obsidian5.Notice(`Tinymist preview failed: ${String(err)}`, 8e3);
      return;
    }
    let leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_TYPST_PREVIEW)[0] ?? null;
    if (!leaf) {
      leaf = this.app.workspace.getLeaf("split", "vertical");
      await leaf.setViewState({ type: VIEW_TYPE_TYPST_PREVIEW, active: false });
    }
    if (leaf.view instanceof PreviewView) leaf.view.setUrl(url);
    void this.app.workspace.revealLeaf(leaf);
  }
  setStatusBar(status) {
    this.statusBarEl?.setText(`Tinymist: ${status}`);
  }
};
var RenameModal = class extends import_obsidian5.Modal {
  constructor(app, plugin, view) {
    super(app);
    this.plugin = plugin;
    this.view = view;
  }
  input = null;
  onOpen() {
    this.titleEl.setText("Rename symbol");
    this.input = this.contentEl.createEl("input", {
      type: "text",
      cls: "tym-rename-input",
      attr: { placeholder: "New name" }
    });
    this.input.focus();
    this.input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        void this.submit();
      }
    });
  }
  async submit() {
    const newName = this.input?.value.trim();
    this.view.syncLsp();
    const pos = this.view.cursorPosition();
    const path = this.view.absolutePath();
    this.close();
    if (!newName || !pos || !path) return;
    const lsp = this.plugin.lsp;
    if (lsp?.status !== "running") return;
    try {
      const edit = await lsp.rename(path, pos, newName);
      if (!edit) {
        new import_obsidian5.Notice("Tinymist: nothing to rename here.");
        return;
      }
      const count = await this.plugin.applyWorkspaceEdit(edit);
      new import_obsidian5.Notice(`Tinymist: renamed ${count} occurrence(s).`);
    } catch (err) {
      new import_obsidian5.Notice(`Tinymist rename failed: ${String(err)}`, 6e3);
    }
  }
  onClose() {
    this.contentEl.empty();
  }
};
