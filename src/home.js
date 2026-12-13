(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core'));
  else root.MyThinoUI = factory(root.MyThinoCore);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';

  const paths = {
    feather: 'M20 4c-5-2-12 3-12 8v3h3c5 0 10-7 9-11ZM4 20l10-10M8 15l-1 3',
    plus: 'M12 5v14M5 12h14',
    arrow: 'm5 12 7-7 7 7M12 5v14',
    left: 'm14 6-6 6 6 6',
    right: 'm10 6 6 6-6 6',
    chevronsLeft: 'm11 17-5-5 5-5M18 17l-5-5 5-5',
    chevronsRight: 'm6 17 5-5-5-5M13 17l5-5-5-5',
    settings: 'M4 7h16M4 17h16M9 4v6M15 14v6',
    zap: 'm13 2-8 12h7l-1 8 8-12h-7l1-8Z',
    sun: 'M12 3V1M12 23v-2M3 12H1M23 12h-2M5 5 3 3M21 21l-2-2M5 19l-2 2M21 3l-2 2M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    sunrise: 'M3 18h18M2 22h20M7 14a5 5 0 0 1 10 0M12 2v5M4 7l3 3M20 7l-3 3',
    moon: 'M20 14A8.5 8.5 0 0 1 10 4 8.5 8.5 0 1 0 20 14Z',
    clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    note: 'M14 2H5v20h14V7l-5-5ZM14 2v6h5M8 12h8M8 16h6',
    edit: 'm16 3 5 5-12 12-6 1 1-6L16 3ZM13 6l5 5',
    trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6',
    check: 'm5 12 4 4L19 6',
    calendar: 'M3 8h18M8 2v4M16 2v4M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
    search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    x: 'm6 6 12 12M6 18 18 6',
    book: 'M4 3h7a3 3 0 0 1 3 3v15a3 3 0 0 0-3-3H4V3ZM14 6a3 3 0 0 1 3-3h4v15h-4a3 3 0 0 0-3 3',
    chevronDown: 'm6 9 6 6 6-6'
  };

  function el(tag, cls, text, doc = document) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function icon(name, doc = document) {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [key, value] of Object.entries({
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.7',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    })) {
      svg.setAttribute(key, value);
    }
    const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', paths[name] || paths.note);
    svg.append(path);
    return svg;
  }

  function button(text, name, cls = '') {
    const b = el('button', 'mh-button ' + cls);
    b.type = 'button';
    if (name) b.append(icon(name));
    if (text) b.append(el('span', '', text));
    else if (name) b.setAttribute('aria-label', name);
    return b;
  }

  function iconButton(label, name, extraCls = '') {
    const b = button('', name, 'mh-icon-button ' + extraCls);
    b.setAttribute('aria-label', label);
    b.title = label;
    return b;
  }

  function field(label, input, hint) {
    const wrap = el('label', 'mh-field');
    wrap.append(el('span', 'mh-field-name', label), input);
    if (hint) wrap.append(el('small', 'mh-muted', hint));
    return wrap;
  }

  function textInput(value = '', placeholder = '') {
    const input = el('input', 'mh-input');
    input.type = 'text';
    input.value = value;
    input.placeholder = placeholder;
    return input;
  }

  function periodIcon(index) {
    return ['sunrise', 'sun', 'moon'][index] || 'clock';
  }

  function status(node, text, error = false) {
    node.textContent = text;
    node.classList.toggle('is-error', error);
  }

  function showError(host, node, error) {
    status(node, error?.message || '操作失败，请再试一次。', true);
  }

  // Caret coordinate calculator for <textarea> and <input> using hidden mirror div
  function getCaretViewportRect(inputEl, index) {
    const doc = inputEl.ownerDocument;
    const win = doc.defaultView;
    const rect = inputEl.getBoundingClientRect();
    const style = win.getComputedStyle(inputEl);
    const isTextarea = inputEl.tagName === 'TEXTAREA';

    const mirror = doc.createElement('div');
    const props = [
      'boxSizing', 'width', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle',
      'letterSpacing', 'lineHeight', 'textTransform', 'wordSpacing', 'textIndent',
      'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
      'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'
    ];
    mirror.style.position = 'fixed';
    mirror.style.visibility = 'hidden';
    mirror.style.pointerEvents = 'none';
    mirror.style.top = '-9999px';
    mirror.style.left = '-9999px';
    mirror.style.whiteSpace = isTextarea ? 'pre-wrap' : 'pre';
    mirror.style.wordWrap = isTextarea ? 'break-word' : 'normal';
    mirror.style.overflowWrap = isTextarea ? 'break-word' : 'normal';
    for (const p of props) mirror.style[p] = style[p];
    if (isTextarea) mirror.style.width = `${inputEl.clientWidth}px`;

    const beforeText = inputEl.value.slice(0, index);
    mirror.textContent = beforeText;
    const marker = doc.createElement('span');
    marker.textContent = inputEl.value.slice(index, index + 1) || '\u200b';
    mirror.append(marker);
    doc.body.append(mirror);

    const markerLeft = marker.offsetLeft;
    const markerTop = marker.offsetTop;
    const lineHeight = parseFloat(style.lineHeight) || (parseFloat(style.fontSize) * 1.5) || 22;
    mirror.remove();

    const left = rect.left + markerLeft - inputEl.scrollLeft;
    const top = rect.top + markerTop - inputEl.scrollTop;
    return {
      left: Math.max(rect.left, Math.min(left, rect.right - 20)),
      top: Math.max(rect.top, Math.min(top, rect.bottom - lineHeight)),
      lineHeight
    };
  }

  function renderHighlightedText(container, text, matches, doc) {
    if (!matches || !matches.length) {
      container.textContent = text;
      return;
    }
    const sorted = [...matches].sort((a, b) => a[0] - b[0]);
    let cursor = 0;
    for (const [start, end] of sorted) {
      if (start < cursor) continue;
      if (start > cursor) container.append(doc.createTextNode(text.slice(cursor, start)));
      const strong = el('strong', 'mh-suggest-match', text.slice(start, end), doc);
      container.append(strong);
      cursor = end;
    }
    if (cursor < text.length) container.append(doc.createTextNode(text.slice(cursor)));
  }

  function findSuggestTrigger(value, caret) {
    const lineStart = value.lastIndexOf('\n', Math.max(0, caret - 1)) + 1;
    const before = value.slice(lineStart, caret);

    // 1. Wikilink trigger `[[`
    const linkIdx = before.lastIndexOf('[[');
    if (linkIdx >= 0) {
      const inside = before.slice(linkIdx + 2);
      if (!inside.includes(']]') && !inside.includes('|') && !inside.includes('[')) {
        const hashIdx = inside.indexOf('#');
        if (hashIdx >= 0) {
          return {
            type: 'heading',
            start: lineStart + linkIdx + 2,
            end: caret,
            noteQuery: inside.slice(0, hashIdx),
            headingQuery: inside.slice(hashIdx + 1)
          };
        }
        return {
          type: 'note',
          start: lineStart + linkIdx + 2,
          end: caret,
          query: inside
        };
      }
    }

    // 2. Tag trigger `#` (only when followed by at least 1 valid tag character so headings `## ` never trigger)
    const tagMatch = before.match(/(?:^|\s)(#(?![0-9]+(?:\s|$))[\p{L}\p{N}_\/-]+)$/u);
    if (tagMatch) {
      const token = tagMatch[1];
      return {
        type: 'tag',
        start: caret - token.length,
        end: caret,
        query: token
      };
    }

    return null;
  }

  // Native-grade Obsidian `[[` wikilink + `【【` Chinese IME auto-convert + `#` tag autocomplete
  function attachSuggest(inputEl, host, getSourcePath = () => '') {
    if (!inputEl || (!host.suggestNotes && !host.suggestTags)) return () => {};
    const doc = inputEl.ownerDocument;
    const win = doc.defaultView;

    let popup = null;
    let items = [];
    let selectedIdx = 0;
    let currentTrigger = null;
    let isOpen = false;

    function close() {
      isOpen = false;
      currentTrigger = null;
      items = [];
      if (popup) {
        popup.remove();
        popup = null;
      }
    }

    function ensurePopup() {
      if (popup && popup.isConnected) return popup;
      popup = el('div', 'mh-suggest', undefined, doc);
      popup.setAttribute('role', 'listbox');
      const mountRoot = inputEl.closest('dialog') || doc.body;
      mountRoot.append(popup);
      return popup;
    }

    function positionPopup() {
      if (!popup || !currentTrigger) return;
      const caret = getCaretViewportRect(inputEl, currentTrigger.start);
      const vw = win.innerWidth;
      const vh = win.innerHeight;
      const pw = Math.min(380, vw - 24);
      popup.style.width = `${pw}px`;
      const ph = popup.offsetHeight || 260;

      let left = caret.left;
      if (left + pw > vw - 12) left = Math.max(12, vw - pw - 12);
      if (left < 12) left = 12;

      let top = caret.top + caret.lineHeight + 6;
      if (top + ph > vh - 12 && caret.top - ph - 6 > 12) {
        top = caret.top - ph - 6;
      }
      popup.style.left = `${Math.round(left)}px`;
      popup.style.top = `${Math.round(top)}px`;
    }

    function accept(item) {
      if (!currentTrigger || !item) return;
      const value = inputEl.value;
      const { start, end, type } = currentTrigger;
      const before = value.slice(0, start);
      const after = value.slice(end);
      let nextVal;
      let nextCaret;

      if (type === 'note' || type === 'heading') {
        const insertText = type === 'heading' ? item.insert : item.linktext;
        if (after.startsWith(']]')) {
          nextVal = before + insertText + after;
          nextCaret = (before + insertText).length + 2;
        } else {
          nextVal = before + insertText + ']]' + after;
          nextCaret = (before + insertText + ']]').length;
        }
      } else {
        const insertText = item.insert || item.title;
        const spacer = after.startsWith(' ') ? '' : ' ';
        nextVal = before + insertText + spacer + after;
        nextCaret = (before + insertText + spacer).length;
      }

      inputEl.value = nextVal;
      inputEl.setSelectionRange(nextCaret, nextCaret);
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      close();
      inputEl.focus();
    }

    function renderPopup() {
      const box = ensurePopup();
      box.replaceChildren();

      const list = el('div', 'mh-suggest-list', undefined, doc);
      if (!items.length) {
        const empty = el(
          'div',
          'mh-suggest-empty',
          currentTrigger.type === 'note'
            ? `未找到匹配笔记，可直接创建 [[${currentTrigger.query}]]`
            : '没有匹配项',
          doc
        );
        list.append(empty);
      } else {
        items.forEach((item, idx) => {
          const row = el('div', 'mh-suggest-item' + (idx === selectedIdx ? ' is-selected' : ''), undefined, doc);
          row.setAttribute('role', 'option');
          row.setAttribute('aria-selected', String(idx === selectedIdx));
          const titleEl = el('div', 'mh-suggest-title', undefined, doc);
          renderHighlightedText(titleEl, item.title, item.matches, doc);
          row.append(titleEl);
          if (item.folder) {
            row.append(el('div', 'mh-suggest-sub', item.folder, doc));
          }
          row.addEventListener('mouseenter', () => {
            if (selectedIdx === idx) return;
            selectedIdx = idx;
            updateActiveHighlight();
          });
          row.addEventListener('mousedown', event => {
            event.preventDefault();
            accept(item);
          });
          list.append(row);
        });
      }
      box.append(list);

      if (currentTrigger.type === 'note' || currentTrigger.type === 'heading') {
        const foot = el('div', 'mh-suggest-footer', undefined, doc);
        foot.append(
          el('span', '', '# 链接标题', doc),
          el('span', '', '| 自定义显示文本', doc),
          el('span', '', 'Enter 选择', doc)
        );
        box.append(foot);
      }

      isOpen = true;
      positionPopup();
      updateActiveHighlight();
    }

    function updateActiveHighlight() {
      if (!popup) return;
      const rows = popup.querySelectorAll('.mh-suggest-item');
      rows.forEach((row, idx) => {
        const active = idx === selectedIdx;
        row.classList.toggle('is-selected', active);
        row.setAttribute('aria-selected', String(active));
        if (active) row.scrollIntoView({ block: 'nearest' });
      });
    }

    function convertChineseBrackets() {
      const pos = inputEl.selectionStart;
      if (pos !== inputEl.selectionEnd || pos < 2) return false;
      const val = inputEl.value;
      if (val.slice(pos - 2, pos) !== '【【') return false;

      const before = val.slice(0, pos - 2);
      const after = val.slice(pos);
      let nextAfter = after;
      if (after.startsWith('】】')) nextAfter = after.slice(2);
      else if (after.startsWith('】')) nextAfter = after.slice(1);

      inputEl.value = before + '[[' + nextAfter;
      const nextPos = before.length + 2;
      inputEl.setSelectionRange(nextPos, nextPos);
      return true;
    }

    function refreshSuggest() {
      const pos = inputEl.selectionStart;
      if (pos !== inputEl.selectionEnd) {
        close();
        return;
      }
      const trigger = findSuggestTrigger(inputEl.value, pos);
      if (!trigger) {
        close();
        return;
      }

      const sourcePath = getSourcePath() || '';
      let nextItems = [];
      if (trigger.type === 'note' && host.suggestNotes) {
        nextItems = host.suggestNotes(trigger.query, sourcePath) || [];
      } else if (trigger.type === 'heading' && host.suggestHeadings) {
        nextItems = host.suggestHeadings(trigger.noteQuery, trigger.headingQuery, sourcePath) || [];
      } else if (trigger.type === 'tag' && host.suggestTags) {
        nextItems = host.suggestTags(trigger.query) || [];
        if (!nextItems.length) {
          close();
          return;
        }
      } else {
        close();
        return;
      }

      currentTrigger = trigger;
      items = nextItems;
      selectedIdx = 0;
      renderPopup();
    }

    const onInput = event => {
      if (event.isComposing) return;
      convertChineseBrackets();
      refreshSuggest();
    };

    const onCompositionEnd = () => {
      const converted = convertChineseBrackets();
      if (converted) inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      else refreshSuggest();
    };

    const onKeyDown = event => {
      if (!isOpen || event.isComposing || event.keyCode === 229) return;
      if (event.key === 'ArrowDown') {
        if (!items.length) return;
        event.preventDefault();
        event.stopPropagation();
        selectedIdx = (selectedIdx + 1) % items.length;
        updateActiveHighlight();
      } else if (event.key === 'ArrowUp') {
        if (!items.length) return;
        event.preventDefault();
        event.stopPropagation();
        selectedIdx = (selectedIdx - 1 + items.length) % items.length;
        updateActiveHighlight();
      } else if ((event.key === 'Enter' || event.key === 'Tab') && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        if (items.length && items[selectedIdx]) {
          event.preventDefault();
          event.stopPropagation();
          accept(items[selectedIdx]);
        } else if (event.key === 'Tab') {
          close();
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    };

    const onKeyUp = event => {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        refreshSuggest();
      }
    };

    const onBlur = () => {
      win.setTimeout(() => close(), 120);
    };

    const onScrollOrResize = () => {
      if (isOpen) positionPopup();
    };

    inputEl.addEventListener('input', onInput);
    inputEl.addEventListener('compositionend', onCompositionEnd);
    inputEl.addEventListener('keydown', onKeyDown, true);
    inputEl.addEventListener('keyup', onKeyUp);
    inputEl.addEventListener('blur', onBlur);
    win.addEventListener('resize', onScrollOrResize);
    win.addEventListener('scroll', onScrollOrResize, true);

    return () => {
      close();
      inputEl.removeEventListener('input', onInput);
      inputEl.removeEventListener('compositionend', onCompositionEnd);
      inputEl.removeEventListener('keydown', onKeyDown, true);
      inputEl.removeEventListener('keyup', onKeyUp);
      inputEl.removeEventListener('blur', onBlur);
      win.removeEventListener('resize', onScrollOrResize);
      win.removeEventListener('scroll', onScrollOrResize, true);
    };
  }

  // Reusable Month-View Calendar Grid Renderer (used in both Top Date Picker Popover & Sidebar Card)
  function renderMonthGrid(gridEl, yearMonth, selectedDate, daysMap, onPickDate) {
    const [year, month] = yearMonth.split('-').map(Number);
    gridEl.replaceChildren();

    for (const wd of ['一', '二', '三', '四', '五', '六', '日']) {
      gridEl.append(el('span', 'mh-cal-weekday', wd));
    }

    const firstDow = new Date(year, month - 1, 1, 12).getDay();
    const blanks = (firstDow + 6) % 7;
    for (let i = 0; i < blanks; i++) {
      gridEl.append(el('span', 'mh-cal-blank'));
    }

    const daysInMonth = new Date(year, month, 0, 12).getDate();
    const todayKey = C.dateKey();
    const mm = String(month).padStart(2, '0');

    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${mm}-${String(d).padStart(2, '0')}`;
      const info = daysMap.get(key);
      const count = info?.memoCount || 0;
      const level = count >= 7 ? 3 : count >= 3 ? 2 : (count >= 1 || info?.periodCount || info?.taskTotal) ? 1 : 0;
      const cell = el('button', `mh-cal-day mh-heat-${level}`);
      cell.type = 'button';
      cell.textContent = String(d);
      cell.dataset.date = key;
      if (key === selectedDate) cell.classList.add('is-selected');
      if (key === todayKey) cell.classList.add('is-today');

      const tipParts = [key];
      if (count) tipParts.push(`${count} 条记录`);
      if (info?.taskTotal) tipParts.push(`事项 ${info.taskDone}/${info.taskTotal}`);
      if (info?.periodCount) tipParts.push(`${info.periodCount} 条时段`);
      cell.title = tipParts.join(' · ');
      cell.addEventListener('click', () => onPickDate(key));
      gridEl.append(cell);
    }
  }

  function dialog(root, title, render) {
    const doc = root.ownerDocument;
    const win = doc.defaultView;
    const box = el('dialog', 'my-thino-dialog', undefined, doc);
    const panel = el('div', 'mh-dialog-panel', undefined, doc);
    const head = el('div', 'mh-dialog-heading', undefined, doc);
    const id = C.uid('dialog');
    const heading = el('h2', '', title, doc);
    heading.id = id;
    box.setAttribute('aria-labelledby', id);
    const close = iconButton('关闭', 'x');
    head.append(heading, close);
    panel.append(head);
    box.append(panel);
    root.append(box);
    let cleanup;
    const finish = () => {
      if (cleanup) cleanup();
      box.remove();
    };
    close.addEventListener('click', () => box.close());
    box.addEventListener('close', finish, { once: true });
    cleanup = render(panel, () => box.close());
    box.addEventListener('click', event => {
      if (event.target === box) box.close();
    });
    box.showModal();
    win.setTimeout(() => panel.querySelector('textarea,input,select,button')?.focus(), 0);
    return () => {
      if (box.open) box.close();
    };
  }

  function mountCapture(root, host, options = {}, onDone = () => {}) {
    const settings = host.settings();
    const mode = options.kind || 'memo';
    const date = options.entry?.date || options.date || C.dateKey();
    const action = settings.actions.find(a => a.id === options.actionId);
    const form = el('form', 'mh-capture-form');
    const context = el('div', 'mh-capture-context', `${date} · ${C.prettyDate(date)}`);
    let selected = options.periodId || C.currentPeriod(settings.periods).id;
    let expected = '';
    let active = true;

    const periodSelect = el('select', 'mh-select');
    const drafts = new Map();
    settings.periods.forEach(p => {
      const o = el('option', '', `${p.name}（${p.start}–${p.end}）`);
      o.value = p.id;
      periodSelect.append(o);
    });
    periodSelect.value = selected;

    const textarea = el('textarea', 'mh-textarea');
    textarea.rows = mode === 'period' ? 3 : 6;
    textarea.maxLength = 30000;
    textarea.placeholder = mode === 'period'
      ? '写下这段时间做了什么…'
      : '写下此刻的想法…';
    textarea.value = options.entry?.text || '';

    const detachSuggest = attachSuggest(textarea, host, () => options.entry?.path || '');

    const message = el('div', 'mh-feedback');
    message.setAttribute('role', 'status');
    const footer = el('div', 'mh-capture-footer');
    const save = button(
      options.entry ? '保存修改' : mode === 'period' ? '保存' : '记下来',
      'check',
      'mh-primary'
    );
    save.type = 'submit';
    footer.append(
      el('span', 'mh-muted', action ? `快捷录入 · ${action.name}` : 'Ctrl / ⌘ + Enter 保存'),
      save
    );

    form.append(context);
    if (mode === 'period') form.append(field('所属时段', periodSelect));
    form.append(textarea, message, footer);
    root.append(form);

    async function loadPeriod() {
      save.disabled = true;
      status(message, '正在读取…');
      try {
        const entries = await host.store.day(date);
        if (!active) return;
        const record = entries.find(e => e.kind === 'period' && e.periodId === selected);
        const draft = drafts.get(selected);
        expected = draft ? draft.expected : (record?.text || '');
        textarea.value = draft ? draft.text : expected;
        status(message, '');
      } catch (error) {
        if (active) showError(host, message, error);
      } finally {
        if (active) save.disabled = false;
      }
    }

    periodSelect.addEventListener('change', () => {
      drafts.set(selected, { text: textarea.value, expected });
      selected = periodSelect.value;
      loadPeriod();
    });
    if (mode === 'period') loadPeriod();

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (save.disabled) return;
      save.disabled = true;
      status(message, '正在保存…');
      try {
        if (mode === 'period') {
          await host.store.savePeriod(date, selected, textarea.value, expected);
        } else {
          let text = C.validText(textarea.value);
          if (action && !options.entry) text = C.applyTemplate(action.template, text, date);
          const saveOpts = options.entry
            ? { entry: options.entry, id: options.entry.id, expectedText: options.entry.text }
            : {};
          await host.store.saveMemo(date, text, saveOpts);
        }
        host.changed();
        host.notify('已保存');
        onDone();
      } catch (error) {
        if (active) showError(host, message, error);
      } finally {
        if (active) save.disabled = false;
      }
    });

    const key = event => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        form.requestSubmit();
      }
    };
    textarea.addEventListener('keydown', key);
    return () => {
      active = false;
      detachSuggest();
      textarea.removeEventListener('keydown', key);
    };
  }

  function mountSettings(root, host, onDone = () => {}) {
    const settings = C.clone(host.settings());
    const form = el('form', 'mh-settings');

    const folder = textInput(settings.dailyFolder, '例如 98工具箱/日记/Daily');
    form.append(field(
      '日记文件夹',
      folder,
      '自动读取该文件夹（含子目录）下的全部历史日记，兼容 YYYY-MM-DD.md 和 YYYY-MM-DD 周X.md。'
    ));

    const formatSelect = el('select', 'mh-select mh-select-full');
    for (const [value, label] of [
      ['auto', '自动跟随目录已有命名（推荐）'],
      ['YYYY-MM-DD 周X', 'YYYY-MM-DD 周X（如 2026-12-13 周日.md）'],
      ['YYYY-MM-DD', 'YYYY-MM-DD（如 2026-12-13.md）']
    ]) {
      const opt = el('option', '', label);
      opt.value = value;
      formatSelect.append(opt);
    }
    formatSelect.value = settings.fileNameFormat || 'auto';
    form.append(field('新建日记命名格式', formatSelect, '已有日记始终按原文件读写，此项仅用于新建空白日记。'));

    const memoHeading = textInput(settings.memoHeading || '', '留空自动识别 #### Meme / ## 随手记');
    form.append(field('随手记写入章节（可选）', memoHeading, '如填写 #### Meme，新随手记将精准插入该标题下。'));

    const taskHeading = textInput(settings.taskHeading || '', '留空自动识别 #### 做的事情 / #### 任务');
    form.append(field('每日事项章节（可选）', taskHeading, '首页「今天做的事情」及「上午/下午/晚上」行内记录将同步到此标题下。'));

    const templatePath = textInput(settings.templatePath || '', '例如 98工具箱/Templates/日记模板.md');
    form.append(field('新日记模板路径（可选）', templatePath, '填写后，当天尚未建日记时会先按模板初始化。'));

    const startup = el('input', '');
    startup.type = 'checkbox';
    startup.checked = settings.openOnStartup;
    const startupLabel = el('label', 'mh-toggle');
    startupLabel.append(startup, el('span', '', '打开 Obsidian 时自动显示首页'));
    form.append(startupLabel);

    const periodsSection = el('section', 'mh-settings-section');
    periodsSection.append(
      el('h3', '', '每日时段（显示在「今天做的事情」中）'),
      el('p', 'mh-muted', '以简洁的「- 上午：内容」格式保存在每日事项章节中，名称与时间可自定义。')
    );
    const periodList = el('div', 'mh-setting-list');
    periodsSection.append(periodList);
    function periodRow(p) {
      const row = el('div', 'mh-period-setting');
      row.dataset.id = p.id;
      const name = textInput(p.name, '时段名称');
      name.maxLength = 30;
      const start = el('input', 'mh-input');
      start.type = 'time';
      start.value = p.start;
      const end = el('input', 'mh-input');
      end.type = 'time';
      end.value = p.end;
      const remove = iconButton('移除此时段', 'x');
      remove.addEventListener('click', () => row.remove());
      row.append(name, start, el('span', 'mh-muted', '至'), end, remove);
      periodList.append(row);
    }
    settings.periods.forEach(periodRow);
    const addPeriod = button('添加时段', 'plus', 'mh-quiet');
    addPeriod.addEventListener('click', () => {
      if (periodList.children.length < 8) {
        periodRow({ id: C.uid('slot'), name: '', start: '00:00', end: '01:00' });
      }
    });
    periodsSection.append(addPeriod);
    form.append(periodsSection);

    const actionsSection = el('section', 'mh-settings-section');
    actionsSection.append(
      el('h3', '', '快捷录入'),
      el('p', 'mh-muted', '模板支持 {{content}}、{{date}}、{{time}}。保存后可在 Obsidian「设置 → 快捷键」中为每个动作绑定按键。')
    );
    const actionList = el('div', 'mh-setting-list');
    actionsSection.append(actionList);
    function actionRow(a) {
      const row = el('div', 'mh-action-setting');
      row.dataset.id = a.id;
      const top = el('div', 'mh-action-setting-top');
      const name = textInput(a.name, '动作名称');
      name.maxLength = 30;
      const remove = iconButton('移除此动作', 'x');
      remove.addEventListener('click', () => row.remove());
      top.append(name, remove);
      const template = el('textarea', 'mh-input');
      template.rows = 3;
      template.value = a.template;
      template.maxLength = 4000;
      row.append(top, template);
      actionList.append(row);
    }
    settings.actions.forEach(actionRow);
    const addAction = button('添加快捷录入', 'plus', 'mh-quiet');
    addAction.addEventListener('click', () => {
      if (actionList.children.length < 8) {
        actionRow({ id: C.uid('action'), name: '', template: '{{content}}' });
      }
    });
    actionsSection.append(addAction);
    form.append(actionsSection);

    const message = el('div', 'mh-feedback');
    message.setAttribute('role', 'status');
    const footer = el('div', 'mh-settings-footer');
    const save = button('保存设置', 'check', 'mh-primary');
    save.type = 'submit';
    footer.append(save);
    form.append(message, footer);
    root.append(form);

    let active = true;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (save.disabled) return;
      save.disabled = true;
      status(message, '');
      try {
        settings.dailyFolder = folder.value;
        settings.fileNameFormat = formatSelect.value;
        settings.memoHeading = memoHeading.value;
        settings.taskHeading = taskHeading.value;
        settings.templatePath = templatePath.value;
        settings.openOnStartup = startup.checked;
        settings.periods = [...periodList.children].map(row => {
          const inputs = row.querySelectorAll('input');
          return { id: row.dataset.id, name: inputs[0].value, start: inputs[1].value, end: inputs[2].value };
        });
        settings.actions = [...actionList.children].map(row => ({
          id: row.dataset.id,
          name: row.querySelector('input').value,
          template: row.querySelector('textarea').value
        }));
        await host.saveSettings(C.validateSettings(settings));
        host.notify('设置已保存');
        onDone();
      } catch (error) {
        if (active) showError(host, message, error);
      } finally {
        if (active) save.disabled = false;
      }
    });
    return () => { active = false; };
  }

  class Home {
    constructor(container, host) {
      this.container = container;
      this.host = host;
      this.date = C.dateKey();
      this.calendarMonth = this.date.slice(0, 7);
      this.pickerMonth = this.date.slice(0, 7);
      this.pickerOpen = false;
      this.editingPeriodId = null;
      this.actionId = '';
      this.drafts = new Map();
      this.dayEntries = [];
      this.dayTasks = [];
      this.entries = [];
      this.days = new Map();
      this.selectedPath = '';
      this.scope = 'all';
      this.sourceFilter = 'all';
      this.search = '';
      this.tag = '';
      this.showAllTags = false;
      this.limit = 30;
      this.disposers = [];
      this.taskDisposers = [];
      this.staticDisposers = [];
      this.dialogs = new Set();
      this.generation = 0;
      this.feedbackTimer = null;
      this.disposed = false;
      this.build();
      this.unsubscribe = host.subscribe?.(() => this.refresh());
      this.refresh();
    }

    build() {
      this.container.replaceChildren();
      this.root = el('div', 'my-thino');
      this.container.append(this.root);

      const doc = this.root.ownerDocument;
      const win = doc.defaultView;

      // 1. Compact Header Bar with Month-View Date Picker Popover
      const top = el('header', 'mh-topbar');
      const titleGroup = el('div', 'mh-brand-group');
      const mark = el('span', 'mh-brand-mark');
      mark.append(icon('feather'));
      const titleMeta = el('div', 'mh-brand-meta');
      this.dateHeading = el('h1', 'mh-date-heading', '');
      this.statsLine = el('div', 'mh-stats-line', '正在读取日记…');
      titleMeta.append(this.dateHeading, this.statsLine);
      titleGroup.append(mark, titleMeta);

      const controls = el('div', 'mh-top-controls');

      // Date nav + clickable Month-View Calendar trigger
      this.dateNavWrap = el('div', 'mh-date-picker-wrap');
      const dateNav = el('div', 'mh-date-nav');
      const previous = iconButton('前一天', 'left');
      const next = iconButton('后一天', 'right');
      const today = button('今天', null, 'mh-quiet mh-today');
      this.dateTrigger = button(this.date.replace(/-/g, '/'), 'calendar', 'mh-quiet mh-date-trigger');
      this.dateTrigger.setAttribute('aria-expanded', 'false');
      this.dateTrigger.setAttribute('aria-haspopup', 'dialog');
      this.dateTrigger.title = '打开月视图日历选择日期';

      previous.addEventListener('click', () => {
        this.closeDatePicker();
        this.changeDate(C.shiftDate(this.date, -1));
      });
      next.addEventListener('click', () => {
        this.closeDatePicker();
        this.changeDate(C.shiftDate(this.date, 1));
      });
      today.addEventListener('click', () => {
        this.closeDatePicker();
        this.changeDate(C.dateKey());
      });
      this.dateTrigger.addEventListener('click', event => {
        event.stopPropagation();
        this.toggleDatePicker();
      });

      dateNav.append(previous, this.dateTrigger, next, today);
      this.dateNavWrap.append(dateNav);

      // Month-view calendar popover anchored under dateNav
      this.datePopover = el('div', 'mh-date-popover');
      this.datePopover.hidden = true;
      const popHead = el('div', 'mh-pop-head');
      const prevYearBtn = iconButton('上一年', 'chevronsLeft');
      const prevMonBtn = iconButton('上个月', 'left');
      this.pickerMonthLabel = el('span', 'mh-cal-month-label', '');
      const nextMonBtn = iconButton('下个月', 'right');
      const nextYearBtn = iconButton('下一年', 'chevronsRight');
      prevYearBtn.addEventListener('click', () => this.shiftPickerMonth(-12));
      prevMonBtn.addEventListener('click', () => this.shiftPickerMonth(-1));
      nextMonBtn.addEventListener('click', () => this.shiftPickerMonth(1));
      nextYearBtn.addEventListener('click', () => this.shiftPickerMonth(12));
      popHead.append(prevYearBtn, prevMonBtn, this.pickerMonthLabel, nextMonBtn, nextYearBtn);

      this.pickerGrid = el('div', 'mh-cal-grid');
      const popFoot = el('div', 'mh-pop-foot');
      const popToday = button('回到今天', null, 'mh-quiet mh-pop-action');
      popToday.addEventListener('click', () => {
        this.closeDatePicker();
        this.changeDate(C.dateKey(), { scope: 'all' });
      });
      const popAll = button('查看全部日记', null, 'mh-quiet mh-pop-action');
      popAll.addEventListener('click', () => {
        this.scope = 'all';
        this.closeDatePicker();
        this.renderTimeline();
      });
      popFoot.append(popToday, popAll);
      this.datePopover.append(popHead, this.pickerGrid, popFoot);
      this.dateNavWrap.append(this.datePopover);

      const onDocClick = event => {
        if (this.pickerOpen && !this.dateNavWrap.contains(event.target)) {
          this.closeDatePicker();
        }
      };
      const onDocKey = event => {
        if (this.pickerOpen && event.key === 'Escape') {
          this.closeDatePicker();
        }
      };
      doc.addEventListener('click', onDocClick);
      doc.addEventListener('keydown', onDocKey);
      this.staticDisposers.push(() => {
        doc.removeEventListener('click', onDocClick);
        doc.removeEventListener('keydown', onDocKey);
      });

      const toolbar = el('div', 'mh-toolbar');
      const quick = button('快捷录入', 'zap', 'mh-quiet');
      quick.addEventListener('click', () => this.quickMenu());
      const openNoteBtn = iconButton('打开这一天的日记', 'book');
      openNoteBtn.addEventListener('click', () => this.openNote());
      const settingsBtn = iconButton('首页设置', 'settings');
      settingsBtn.addEventListener('click', () => this.settings());
      toolbar.append(quick, openNoteBtn, settingsBtn);

      controls.append(this.dateNavWrap, toolbar);
      top.append(titleGroup, controls);
      this.root.append(top);

      // 2. Main Two-Column Grid
      const grid = el('div', 'mh-grid');
      const main = el('div', 'mh-main-column');

      // Pure Memos Composer (completely decoupled from period focus!)
      this.composer = el('section', 'mh-composer');
      const composerTop = el('div', 'mh-composer-top');
      const composerTag = el('div', 'mh-composer-badge');
      composerTag.append(icon('feather'), el('span', '', '随手记'));
      this.actionLabel = el('span', 'mh-composer-label');
      composerTop.append(composerTag, this.actionLabel);
      this.composer.append(composerTop);

      this.textarea = el('textarea', 'mh-composer-input');
      this.textarea.rows = 3;
      this.textarea.maxLength = 30000;
      this.textarea.placeholder = '有什么想法，先记下来…';
      this.textarea.addEventListener('input', () => {
        this.saveDraft();
        this.updateCount();
      });
      this.textarea.addEventListener('keydown', event => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          event.preventDefault();
          this.save();
        }
      });
      this.composer.append(this.textarea);
      this.staticDisposers.push(attachSuggest(this.textarea, this.host, () => this.selectedPath));

      const composeFooter = el('div', 'mh-composer-footer');
      this.actionBar = el('div', 'mh-action-bar');
      this.saveButton = button('记下来', 'arrow', 'mh-primary');
      this.saveButton.addEventListener('click', () => this.save());
      this.count = el('span', 'mh-char-count');
      const right = el('div', 'mh-compose-submit');
      right.append(this.count, this.saveButton);
      composeFooter.append(this.actionBar, right);
      this.composer.append(composeFooter);

      this.feedback = el('div', 'mh-feedback');
      this.feedback.setAttribute('role', 'status');
      this.feedback.setAttribute('aria-live', 'polite');
      this.composer.append(this.feedback);
      main.append(this.composer);

      // Full Historical Feed
      const journal = el('section', 'mh-journal');
      const journalHeader = el('div', 'mh-journal-header');
      const heading = el('div', 'mh-section-heading');
      const journalTitle = el('h2', '', '全部记录');
      journalTitle.id = C.uid('journal-title');
      journal.setAttribute('aria-labelledby', journalTitle.id);
      heading.append(journalTitle);
      this.resultCount = el('span', 'mh-note-count', '0');
      heading.append(this.resultCount);

      const searchWrap = el('div', 'mh-search-wrap');
      this.searchInput = el('input', 'mh-search');
      this.searchInput.type = 'search';
      this.searchInput.placeholder = '搜索全部历史记录…';
      this.searchInput.addEventListener('input', () => {
        this.search = this.searchInput.value;
        this.limit = 30;
        this.renderTimeline();
      });
      searchWrap.append(icon('search'), this.searchInput);
      journalHeader.append(heading, searchWrap);
      journal.append(journalHeader);

      const filterRow = el('div', 'mh-filter-row');
      const scopes = el('div', 'mh-scope-buttons');
      this.allScope = button('全部日记', null, 'mh-scope');
      this.dayScope = button('仅看所选日期', null, 'mh-scope');
      for (const [b, scope] of [[this.allScope, 'all'], [this.dayScope, 'day']]) {
        b.addEventListener('click', () => {
          this.scope = scope;
          this.limit = 30;
          this.renderTimeline();
        });
      }
      scopes.append(this.allScope, this.dayScope);

      this.sourceFilters = el('div', 'mh-source-filters');
      filterRow.append(scopes, this.sourceFilters);
      journal.append(filterRow);

      this.activeFilterBar = el('div', 'mh-active-filters');
      journal.append(this.activeFilterBar);

      this.tagsWrap = el('div', 'mh-tags');
      journal.append(this.tagsWrap);

      this.timeline = el('div', 'mh-timeline');
      journal.append(this.timeline);
      main.append(journal);
      grid.append(main);

      // 3. Right Sticky Sidebar: Unified "今天做的事情" (Tasks + Inline Periods) + Compact Calendar
      this.aside = el('aside', 'mh-aside');

      this.tasksCard = el('section', 'mh-side-card mh-tasks-card');
      const taskHead = el('div', 'mh-side-head');
      const taskTitleWrap = el('div', '');
      this.taskTitle = el('h2', '', '今天做的事情');
      this.taskTitle.id = C.uid('tasks-title');
      this.tasksCard.setAttribute('aria-labelledby', this.taskTitle.id);
      taskTitleWrap.append(el('div', 'mh-eyebrow', 'DAILY TASKS'), this.taskTitle);

      const taskHeadRight = el('div', 'mh-side-head-actions');
      this.taskBadge = el('span', 'mh-progress-badge', '');
      const customizePeriods = iconButton('自定义时段与设置', 'settings');
      customizePeriods.addEventListener('click', () => this.settings());
      taskHeadRight.append(this.taskBadge, customizePeriods);
      taskHead.append(taskTitleWrap, taskHeadRight);

      this.taskBarTrack = el('div', 'mh-progress-track');
      this.taskBarFill = el('div', 'mh-progress-fill');
      this.taskBarTrack.append(this.taskBarFill);

      this.taskList = el('div', 'mh-task-list');
      this.periodList = el('div', 'mh-inline-periods');

      const taskForm = el('form', 'mh-task-add-form');
      this.taskInput = el('input', 'mh-task-add-input');
      this.taskInput.type = 'text';
      this.taskInput.maxLength = 500;
      this.taskInput.placeholder = '添加一件今天要做的事…';
      this.staticDisposers.push(attachSuggest(this.taskInput, this.host, () => this.selectedPath));
      this.taskAddBtn = iconButton('添加事项', 'plus', 'mh-task-add-btn');
      this.taskAddBtn.type = 'submit';
      taskForm.append(this.taskInput, this.taskAddBtn);
      taskForm.addEventListener('submit', event => {
        event.preventDefault();
        this.addTask();
      });

      this.tasksCard.append(taskHead, this.taskBarTrack, this.taskList, this.periodList, taskForm);
      this.aside.append(this.tasksCard);

      // Sidebar Month Calendar + Open Note
      this.calendarCard = el('section', 'mh-side-card mh-calendar-card');
      const calHead = el('div', 'mh-cal-head');
      const prevMonth = iconButton('上个月', 'left');
      const nextMonth = iconButton('下个月', 'right');
      this.calMonthLabel = el('span', 'mh-cal-month-label', '');
      prevMonth.addEventListener('click', () => this.shiftMonth(-1));
      nextMonth.addEventListener('click', () => this.shiftMonth(1));
      const calNav = el('div', 'mh-cal-nav');
      calNav.append(prevMonth, this.calMonthLabel, nextMonth);
      calHead.append(el('div', 'mh-eyebrow', 'CALENDAR'), calNav);
      this.calGrid = el('div', 'mh-cal-grid');
      const noteLink = button('打开这一天的日记', 'book', 'mh-open-note');
      noteLink.addEventListener('click', () => this.openNote());
      this.calendarCard.append(calHead, this.calGrid, noteLink);
      this.aside.append(this.calendarCard);

      grid.append(this.aside);
      this.root.append(grid);
      this.restoreComposer();

      if (win) {
        this.staticDisposers.push(() => win.clearTimeout(this.feedbackTimer));
      }
    }

    toggleDatePicker() {
      if (this.pickerOpen) this.closeDatePicker();
      else this.openDatePicker();
    }

    openDatePicker() {
      this.pickerMonth = this.date.slice(0, 7);
      this.pickerOpen = true;
      this.datePopover.hidden = false;
      this.dateTrigger.setAttribute('aria-expanded', 'true');
      this.renderDatePicker();
    }

    closeDatePicker() {
      if (!this.pickerOpen) return;
      this.pickerOpen = false;
      this.datePopover.hidden = true;
      this.dateTrigger.setAttribute('aria-expanded', 'false');
    }

    shiftPickerMonth(delta) {
      const [y, m] = this.pickerMonth.split('-').map(Number);
      const next = new Date(y, m - 1 + delta, 1, 12);
      this.pickerMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
      this.renderDatePicker();
    }

    renderDatePicker() {
      const [year, month] = this.pickerMonth.split('-').map(Number);
      this.pickerMonthLabel.textContent = `${year} 年 ${month} 月`;
      renderMonthGrid(this.pickerGrid, this.pickerMonth, this.date, this.days, key => {
        this.closeDatePicker();
        this.changeDate(key, { scope: 'day' });
      });
    }

    draftKey() {
      return `${this.host.settings().dailyFolder}|${this.date}|memo|${this.actionId}`;
    }

    saveDraft() {
      this.drafts.set(this.activeDraftKey || this.draftKey(), this.textarea.value);
    }

    updateCount() {
      this.count.textContent = this.textarea.value.length ? `${this.textarea.value.length} 字` : '';
    }

    setFeedback(text, error = false) {
      const win = this.root.ownerDocument.defaultView;
      if (win) win.clearTimeout(this.feedbackTimer);
      status(this.feedback, text, error);
      if (text && !error && win) {
        this.feedbackTimer = win.setTimeout(() => {
          if (!this.disposed && !this.feedback.classList.contains('is-error')) {
            status(this.feedback, '');
          }
        }, 2800);
      }
    }

    restoreComposer() {
      const settings = this.host.settings();
      if (this.actionId && !settings.actions.some(a => a.id === this.actionId)) {
        this.actionId = '';
      }
      const draft = this.drafts.get(this.draftKey());
      this.textarea.value = draft !== undefined ? draft : '';
      this.activeDraftKey = this.draftKey();

      const action = settings.actions.find(a => a.id === this.actionId);
      const targetHint = `${this.date} ${C.weekdayZh(this.date)}`;
      this.actionLabel.textContent = action ? `模板：${action.name} · ${targetHint}` : `写入 ${targetHint}`;
      this.updateCount();
    }

    selectAction(actionId) {
      this.saveDraft();
      this.actionId = this.actionId === actionId ? '' : actionId;
      this.restoreComposer();
      this.renderActions();
      this.setFeedback('');
      this.textarea.focus();
    }

    changeDate(date, options = {}) {
      if (this.saveButton.disabled) return;
      this.saveDraft();
      this.date = date;
      this.calendarMonth = date.slice(0, 7);
      this.pickerMonth = date.slice(0, 7);
      this.editingPeriodId = null;
      this.dateTrigger.querySelector('span').textContent = date.replace(/-/g, '/');
      if (options.scope) this.scope = options.scope;
      this.dayEntries = [];
      this.dayTasks = [];
      this.restoreComposer();
      this.setFeedback('');
      this.refresh();
    }

    shiftMonth(delta) {
      const [y, m] = this.calendarMonth.split('-').map(Number);
      const next = new Date(y, m - 1 + delta, 1, 12);
      this.calendarMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
      this.renderCalendar();
    }

    async refresh() {
      const generation = ++this.generation;
      const date = this.date;
      const isToday = date === C.dateKey();
      this.dateHeading.textContent = `${date.slice(0, 4)} 年 ${C.prettyDate(date)}`;
      this.dateTrigger.querySelector('span').textContent = date.replace(/-/g, '/');
      this.taskTitle.textContent = isToday ? '今天做的事情' : `${C.shortDate(date)} 做的事情`;
      this.dayScope.querySelector('span').textContent = isToday ? '仅看今天' : `仅看 ${date.slice(5)}`;

      try {
        const data = await this.host.store.all(date);
        if (this.disposed || generation !== this.generation) return;
        this.entries = data.entries;
        this.days = data.days;
        this.selectedPath = data.selectedPath;
        this.dayTasks = data.selectedTasks;
        this.dayEntries = data.entries.filter(e => e.date === date);

        const memoTotal = this.entries.filter(e => e.kind === 'memo').length;
        const folder = this.host.settings().dailyFolder;
        this.statsLine.textContent = `${data.totalDays} 篇日记 · ${memoTotal} 条随手记 · ${folder}`;

        this.renderTasks();
        this.renderCalendar();
        if (this.pickerOpen) this.renderDatePicker();
        this.renderActions();
        this.renderTimeline();

        const signature = JSON.stringify(this.host.settings());
        if (this.settingsSignature !== signature) {
          this.saveDraft();
          this.settingsSignature = signature;
          this.restoreComposer();
        }
      } catch (error) {
        if (!this.disposed && generation === this.generation) {
          showError(this.host, this.feedback, error);
        }
      }
    }

    renderActions() {
      this.actionBar.replaceChildren();
      for (const action of this.host.settings().actions) {
        const b = button(action.name, 'zap', 'mh-action-chip');
        b.classList.toggle('is-active', this.actionId === action.id);
        b.addEventListener('click', () => this.selectAction(action.id));
        this.actionBar.append(b);
      }
      if (!this.host.settings().actions.length) {
        const b = button('添加快捷模板', 'plus', 'mh-action-chip');
        b.addEventListener('click', () => this.settings());
        this.actionBar.append(b);
      }
    }

    renderTasks() {
      this.taskDisposers.forEach(fn => fn());
      this.taskDisposers = [];
      this.taskList.replaceChildren();
      this.periodList.replaceChildren();

      const checkable = this.dayTasks.filter(t => t.kind === 'task');
      const doneCount = checkable.filter(t => t.checked).length;
      if (checkable.length) {
        this.taskBadge.textContent = `${doneCount} / ${checkable.length}`;
        this.taskBadge.hidden = false;
        this.taskBarTrack.hidden = false;
        this.taskBarFill.style.width = `${Math.round((doneCount / checkable.length) * 100)}%`;
      } else {
        this.taskBadge.textContent = this.dayTasks.length ? `${this.dayTasks.length} 项` : '';
        this.taskBadge.hidden = !this.dayTasks.length;
        this.taskBarTrack.hidden = true;
      }

      if (!this.dayTasks.length) {
        this.taskList.append(el('div', 'mh-task-empty', '这一天还没有待办项，可在下方直接添加。'));
      } else {
        for (const task of this.dayTasks) {
          const row = el('div', 'mh-task-row' + (task.checked ? ' is-done' : ''));
          if (task.kind === 'task') {
            const check = el('input', 'mh-task-checkbox');
            check.type = 'checkbox';
            check.checked = Boolean(task.checked);
            check.addEventListener('change', async () => {
              check.disabled = true;
              try {
                await this.host.store.toggleTask(this.date, task);
                this.host.changed();
                await this.refresh();
              } catch (error) {
                check.checked = Boolean(task.checked);
                showError(this.host, this.feedback, error);
              } finally {
                check.disabled = false;
              }
            });
            row.append(check);
          } else {
            row.append(el('span', 'mh-task-bullet'));
          }

          const body = el('div', 'mh-task-body');
          const label = el('div', 'mh-task-text mh-markdown-inline');
          const dispose = this.host.renderMarkdown?.(label, task.text, task.path, {
            onTagClick: tag => this.selectTag(tag)
          });
          if (typeof dispose === 'function') this.taskDisposers.push(dispose);
          else if (!this.host.renderMarkdown) label.textContent = task.text;
          body.append(label);
          if (task.notes) {
            body.append(el('div', 'mh-task-notes', task.notes));
          }
          row.append(body);
          this.taskList.append(row);
        }
      }

      // Lightweight Inline Period Records (`上午：看电影` / `下午：...` / `晚上：...`) right inside "今天做的事情"!
      const periods = this.host.settings().periods;
      const periodHeader = el('div', 'mh-inline-periods-head');
      periodHeader.append(el('span', 'mh-inline-periods-title', '时段记录'));
      this.periodList.append(periodHeader);

      periods.forEach((period, index) => {
        const record = this.dayEntries.find(e => e.kind === 'period' && e.periodId === period.id);
        const isEditing = this.editingPeriodId === period.id;

        if (isEditing) {
          const editForm = el('form', 'mh-period-inline-form');
          editForm.dataset.periodId = period.id;
          const label = el('span', 'mh-period-tag');
          const sym = el('span', `mh-slot-symbol mh-slot-${index % 3}`);
          sym.append(icon(periodIcon(index)));
          label.append(sym, el('span', '', `${period.name}：`));

          const input = el('input', 'mh-period-inline-input');
          input.type = 'text';
          input.maxLength = 2000;
          input.value = record?.text || '';
          input.placeholder = `记录${period.name}做了什么…（留空可清除）`;
          const detach = attachSuggest(input, this.host, () => this.selectedPath);
          this.taskDisposers.push(detach);

          const ok = iconButton('保存', 'check', 'mh-period-inline-ok');
          ok.type = 'submit';
          const cancel = iconButton('取消', 'x', 'mh-period-inline-cancel');
          cancel.addEventListener('click', () => {
            this.editingPeriodId = null;
            this.renderTasks();
          });

          input.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
              event.preventDefault();
              this.editingPeriodId = null;
              this.renderTasks();
            }
          });

          editForm.addEventListener('submit', async event => {
            event.preventDefault();
            if (ok.disabled) return;
            ok.disabled = true;
            try {
              await this.host.store.savePeriod(this.date, period.id, input.value, record?.text || '');
              this.editingPeriodId = null;
              this.host.changed();
              await this.refresh();
              this.host.notify(input.value.trim() ? `已记录${period.name}` : `已清除${period.name}记录`);
            } catch (error) {
              showError(this.host, this.feedback, error);
              ok.disabled = false;
            }
          });

          editForm.append(label, input, ok, cancel);
          this.periodList.append(editForm);
          const win = this.root.ownerDocument.defaultView;
          win?.setTimeout(() => {
            if (input.isConnected) {
              input.focus();
              input.setSelectionRange(input.value.length, input.value.length);
            }
          }, 0);
          return;
        }

        const row = el('div', 'mh-period-inline-row' + (record ? ' is-filled' : ''));
        row.dataset.periodId = period.id;
        row.tabIndex = 0;
        row.setAttribute('role', 'button');
        row.title = `点击记录或修改「${period.name}」做了什么（${period.start}–${period.end}）`;

        const sym = el('span', `mh-slot-symbol mh-slot-${index % 3}`);
        sym.append(icon(periodIcon(index)));
        const nameEl = el('span', 'mh-period-inline-name', `${period.name}：`);
        const valEl = el('div', 'mh-period-inline-val' + (record ? ' mh-markdown-inline' : ' is-empty'));
        if (record) {
          const dispose = this.host.renderMarkdown?.(valEl, record.text, record.path, {
            onTagClick: tag => this.selectTag(tag)
          });
          if (typeof dispose === 'function') this.taskDisposers.push(dispose);
          else if (!this.host.renderMarkdown) valEl.textContent = record.text;
        } else {
          valEl.textContent = '点一下记下做了什么…';
        }

        const editHint = el('span', 'mh-period-inline-edit');
        editHint.append(icon('edit'));

        const startEdit = event => {
          if (event.target?.closest?.('a')) return;
          this.editingPeriodId = period.id;
          this.renderTasks();
        };
        row.addEventListener('click', startEdit);
        row.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            startEdit(event);
          }
        });

        row.append(sym, nameEl, valEl, editHint);
        this.periodList.append(row);
      });
    }

    async addTask() {
      const value = this.taskInput.value.trim();
      if (!value || this.taskAddBtn.disabled) return;
      this.taskAddBtn.disabled = true;
      try {
        await this.host.store.addTask(this.date, value);
        this.taskInput.value = '';
        this.host.changed();
        await this.refresh();
        this.host.notify('已添加到今日事项');
      } catch (error) {
        showError(this.host, this.feedback, error);
      } finally {
        this.taskAddBtn.disabled = false;
      }
    }

    renderCalendar() {
      const [year, month] = this.calendarMonth.split('-').map(Number);
      this.calMonthLabel.textContent = `${year} 年 ${month} 月`;
      renderMonthGrid(this.calGrid, this.calendarMonth, this.date, this.days, key => {
        const nextScope = key === this.date && this.scope === 'day' ? 'all' : 'day';
        this.changeDate(key, { scope: nextScope });
      });
    }

    selectTag(tag) {
      this.tag = this.tag === tag ? '' : tag;
      this.limit = 30;
      this.renderTimeline();
    }

    renderTimeline() {
      this.disposers.forEach(fn => fn());
      this.disposers = [];
      this.timeline.replaceChildren();
      this.tagsWrap.replaceChildren();
      this.sourceFilters.replaceChildren();
      this.activeFilterBar.replaceChildren();

      const allMemos = this.entries.filter(e => e.kind === 'memo');
      const hasArchives = allMemos.some(e => e.isArchive);
      if (!hasArchives && this.sourceFilter !== 'all') this.sourceFilter = 'all';

      if (hasArchives) {
        for (const [id, label] of [['all', '全部来源'], ['manual', '个人随手记'], ['archive', 'AI 归档']]) {
          const b = button(label, null, 'mh-source-pill');
          b.setAttribute('aria-pressed', String(this.sourceFilter === id));
          b.addEventListener('click', () => {
            this.sourceFilter = id;
            this.limit = 30;
            this.renderTimeline();
          });
          this.sourceFilters.append(b);
        }
      }

      const counts = new Map();
      for (const memo of allMemos) {
        for (const tag of C.tags(memo.text)) {
          counts.set(tag, (counts.get(tag) || 0) + 1);
        }
      }
      if (this.tag && !counts.has(this.tag)) this.tag = '';

      const sortedTags = [...counts].sort((a, b) => b[1] - a[1]);
      if (sortedTags.length) {
        const visibleTags = this.showAllTags ? sortedTags : sortedTags.slice(0, 8);
        for (const [tag, cnt] of visibleTags) {
          const b = button(tag, null, 'mh-tag');
          b.append(el('span', 'mh-tag-count', String(cnt)));
          b.setAttribute('aria-pressed', String(this.tag === tag));
          b.addEventListener('click', () => this.selectTag(tag));
          this.tagsWrap.append(b);
        }
        if (sortedTags.length > 8) {
          const toggle = button(
            this.showAllTags ? '收起标签' : `展开全部 (${sortedTags.length})`,
            null,
            'mh-tag mh-tag-more'
          );
          toggle.addEventListener('click', () => {
            this.showAllTags = !this.showAllTags;
            this.renderTimeline();
          });
          this.tagsWrap.append(toggle);
        }
      }

      this.allScope.setAttribute('aria-pressed', String(this.scope === 'all'));
      this.dayScope.setAttribute('aria-pressed', String(this.scope === 'day'));

      if (this.scope === 'day' || this.tag || this.search.trim() || this.sourceFilter !== 'all') {
        const chips = [];
        if (this.scope === 'day') chips.push(`日期：${this.date}`);
        if (this.sourceFilter === 'manual') chips.push('仅个人随手记');
        if (this.sourceFilter === 'archive') chips.push('仅 AI 归档');
        if (this.tag) chips.push(`标签：${this.tag}`);
        if (this.search.trim()) chips.push(`关键词：${this.search.trim()}`);
        this.activeFilterBar.append(el('span', 'mh-muted', `当前筛选：${chips.join(' · ')}`));
        const reset = button('清除筛选', 'x', 'mh-quiet mh-clear-filter');
        reset.addEventListener('click', () => {
          this.scope = 'all';
          this.sourceFilter = 'all';
          this.tag = '';
          this.search = '';
          this.searchInput.value = '';
          this.limit = 30;
          this.renderTimeline();
        });
        this.activeFilterBar.append(reset);
      }

      const term = this.search.trim().toLocaleLowerCase();
      const filtered = allMemos.filter(e => (
        (this.scope !== 'day' || e.date === this.date)
        && (this.sourceFilter === 'all' || (this.sourceFilter === 'archive' ? e.isArchive : !e.isArchive))
        && (!term || e.text.toLocaleLowerCase().includes(term) || e.date.includes(term))
        && (!this.tag || C.tags(e.text).includes(this.tag))
      ));

      this.resultCount.textContent = String(filtered.length);

      if (!filtered.length) {
        const empty = el('div', 'mh-empty');
        const hasFilters = Boolean(this.search || this.tag || this.scope === 'day' || this.sourceFilter !== 'all');
        empty.append(
          icon(hasFilters ? 'search' : 'feather'),
          el('h3', '', hasFilters ? '当前筛选条件下没有记录' : '留一个念头，从这里开始'),
          el(
            'p',
            '',
            hasFilters
              ? '可以切换回「全部日记」，或清除关键词/标签筛选。'
              : `当前读取目录：${this.host.settings().dailyFolder}。如果已有历史日记，请检查目录路径是否正确。`
          )
        );
        if (this.scope === 'day' && allMemos.length > 0) {
          const back = button('查看全部历史日记', null, 'mh-quiet');
          back.addEventListener('click', () => {
            this.scope = 'all';
            this.renderTimeline();
          });
          empty.append(back);
        }
        this.timeline.append(empty);
        return;
      }

      const todayKey = C.dateKey();
      const yesterdayKey = C.shiftDate(todayKey, -1);
      let previous = '';

      for (const memo of filtered.slice(0, this.limit)) {
        if (memo.date !== previous) {
          const day = el('div', 'mh-day-divider');
          const dayBtn = el('button', 'mh-day-divider-btn');
          dayBtn.type = 'button';
          const label = memo.date === todayKey
            ? `今天 · ${C.shortDate(memo.date)}`
            : memo.date === yesterdayKey
              ? `昨天 · ${C.shortDate(memo.date)}`
              : `${memo.date.slice(0, 4)} 年 · ${C.shortDate(memo.date)}`;
          dayBtn.textContent = label;
          dayBtn.title = '切换到这一天查看每日事项与时段记录';
          dayBtn.addEventListener('click', () => this.changeDate(memo.date));
          const dayOpen = iconButton('打开这一天的日记', 'note', 'mh-day-open');
          dayOpen.addEventListener('click', () => this.openNote(memo.path));
          day.append(dayBtn, el('span', 'mh-day-line'), dayOpen);
          this.timeline.append(day);
          previous = memo.date;
        }

        const card = el('article', 'mh-memo' + (memo.isArchive ? ' is-archive' : ''));
        card.dataset.entryId = memo.id;

        const top = el('div', 'mh-memo-top');
        const time = el('div', 'mh-memo-time');
        time.append(el('span', 'mh-dot'), el('time', '', memo.time));
        if (memo.isArchive) time.append(el('span', 'mh-badge', 'AI 归档'));
        if (memo.isTask) time.append(el('span', 'mh-badge', memo.done ? '已完成' : '待办'));

        const actions = el('div', 'mh-memo-actions');
        const source = iconButton('打开原文', 'note');
        source.addEventListener('click', () => this.openNote(memo.path));
        const edit = iconButton('编辑记录', 'edit');
        edit.addEventListener('click', () => this.capture({ entry: memo }));
        const del = iconButton('删除记录', 'trash', 'mh-danger-icon');
        del.addEventListener('click', () => this.confirmDelete(memo));
        actions.append(source, edit, del);

        top.append(time, actions);
        card.append(top);

        const bodyWrap = el('div', 'mh-memo-body');
        const content = el('div', 'mh-markdown');
        bodyWrap.append(content);
        card.append(bodyWrap);
        this.timeline.append(card);

        const dispose = this.host.renderMarkdown?.(content, memo.text, memo.path, {
          onTagClick: tag => this.selectTag(tag)
        });
        if (typeof dispose === 'function') this.disposers.push(dispose);
        else if (!this.host.renderMarkdown) content.textContent = memo.text;

        this.attachCollapseIfNeeded(bodyWrap, content);
      }

      if (filtered.length > this.limit) {
        const remaining = filtered.length - this.limit;
        const more = button(`继续查看（还有 ${remaining} 条）`, 'chevronDown', 'mh-load-more');
        more.addEventListener('click', () => {
          this.limit += 30;
          this.renderTimeline();
        });
        this.timeline.append(more);
      }
    }

    attachCollapseIfNeeded(bodyWrap, content) {
      const checkHeight = () => {
        if (this.disposed || !bodyWrap.isConnected || bodyWrap.dataset.collapseChecked === '1') return;
        if (content.scrollHeight > 280) {
          bodyWrap.dataset.collapseChecked = '1';
          bodyWrap.classList.add('is-clamped');
          const toggle = button('展开全文', 'chevronDown', 'mh-quiet mh-expand-btn');
          toggle.addEventListener('click', () => {
            const expanded = bodyWrap.classList.toggle('is-expanded');
            bodyWrap.classList.toggle('is-clamped', !expanded);
            toggle.querySelector('span').textContent = expanded ? '收起' : '展开全文';
          });
          bodyWrap.append(toggle);
        }
      };
      const win = this.root.ownerDocument.defaultView;
      if (win) {
        win.requestAnimationFrame(checkHeight);
        const timer = win.setTimeout(checkHeight, 120);
        this.disposers.push(() => win.clearTimeout(timer));
      }
    }

    confirmDelete(memo) {
      this.addDialog('删除这条随手记？', (panel, done) => {
        const previewText = memo.text.length > 140 ? memo.text.slice(0, 140) + '…' : memo.text;
        panel.append(
          el('p', 'mh-muted', `将从 ${memo.date} 的日记中移除该条记录，原文件其他内容不受影响。`),
          el('div', 'mh-delete-preview', previewText)
        );
        const message = el('div', 'mh-feedback');
        const footer = el('div', 'mh-capture-footer');
        const cancel = button('取消', null, 'mh-quiet');
        const confirm = button('确认删除', 'trash', 'mh-danger');
        cancel.addEventListener('click', done);
        confirm.addEventListener('click', async () => {
          confirm.disabled = true;
          try {
            await this.host.store.deleteMemo(memo.date, memo);
            this.host.changed();
            this.host.notify('已删除');
            done();
          } catch (error) {
            showError(this.host, message, error);
            confirm.disabled = false;
          }
        });
        footer.append(cancel, confirm);
        panel.append(message, footer);
      });
    }

    async save() {
      if (this.saveButton.disabled) return;
      const date = this.date;
      const actionId = this.actionId;
      const key = this.draftKey();
      const input = this.textarea.value;

      this.saveButton.disabled = true;
      this.setFeedback('正在保存…');
      try {
        let text = C.validText(input);
        const action = this.host.settings().actions.find(a => a.id === actionId);
        if (action) text = C.applyTemplate(action.template, text, date);
        await this.host.store.saveMemo(date, text);
        this.drafts.delete(key);
        if (this.draftKey() === key && this.textarea.value === input) {
          this.textarea.value = '';
        }
        this.host.changed();
        await this.refresh();
        this.updateCount();
        this.setFeedback('已记下。');
      } catch (error) {
        showError(this.host, this.feedback, error);
      } finally {
        this.saveButton.disabled = false;
      }
    }

    addDialog(title, render) {
      let close;
      close = dialog(this.root, title, (panel, done) => {
        const cleanup = render(panel, done);
        return () => {
          this.dialogs.delete(close);
          cleanup?.();
        };
      });
      this.dialogs.add(close);
      return close;
    }

    settings() {
      this.addDialog('让首页适合你的节奏', (panel, done) => mountSettings(panel, this.host, done));
    }

    capture(options = {}) {
      this.addDialog(
        options.entry ? '编辑随手记' : options.kind === 'period' ? '记录时段事项' : '快速记录',
        (panel, done) => mountCapture(panel, this.host, { date: this.date, ...options }, done)
      );
    }

    quickMenu() {
      this.addDialog('想记下什么？', (panel, done) => {
        const list = el('div', 'mh-quick-list');
        const options = [
          { name: '随手记', hint: '不打断当前思路', icon: 'feather', options: {} },
          { name: '时段记录', hint: '简单记下上午/下午/晚上做了什么', icon: 'clock', options: { kind: 'period' } },
          ...this.host.settings().actions.map(a => ({
            name: a.name,
            hint: '使用自定义模板',
            icon: 'zap',
            options: { actionId: a.id }
          }))
        ];
        for (const item of options) {
          const b = button('', null, 'mh-quick-item');
          const symbol = el('span', 'mh-quick-symbol');
          symbol.append(icon(item.icon));
          const words = el('span', 'mh-quick-words');
          words.append(el('strong', '', item.name), el('small', '', item.hint));
          b.append(symbol, words, icon('right'));
          b.addEventListener('click', () => {
            done();
            this.capture(item.options);
          });
          list.append(b);
        }
        panel.append(list);
      });
    }

    async openNote(path) {
      try {
        const target = path || this.selectedPath || await this.host.store.resolvePath(this.date);
        await this.host.openNote(target);
      } catch (error) {
        showError(this.host, this.feedback, error);
      }
    }

    destroy() {
      this.disposed = true;
      this.generation++;
      this.unsubscribe?.();
      this.dialogs.forEach(close => close());
      this.dialogs.clear();
      this.disposers.forEach(fn => fn());
      this.taskDisposers.forEach(fn => fn());
      this.staticDisposers.forEach(fn => fn());
      this.container.replaceChildren();
    }
  }

  return { Home, mountCapture, mountSettings, attachSuggest, el, icon, button };
});
