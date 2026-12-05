export function createInputTracker({onChange = () => {}, onSubmit = () => {}, onInterrupt = () => {}} = {}) {
  const state = {buffer: '', cursor: 0, history: [], historyIndex: null, paste: false, pasteBuffer: ''};

  const emitChange = () => onChange(state.buffer);
  const replaceBuffer = value => {
    state.buffer = value;
    state.cursor = value.length;
    emitChange();
  };
  const submit = () => {
    const value = state.buffer;
    if (value.length) state.history.push(value);
    state.buffer = '';
    state.cursor = 0;
    state.historyIndex = null;
    onSubmit(value);
    emitChange();
  };
  const insert = value => {
    state.buffer = state.buffer.slice(0, state.cursor) + value + state.buffer.slice(state.cursor);
    state.cursor += value.length;
    state.historyIndex = null;
    emitChange();
  };
  const handleEscape = sequence => {
    if (sequence === '[A') {
      if (!state.history.length) return;
      state.historyIndex = state.historyIndex === null ? state.history.length - 1 : Math.max(0, state.historyIndex - 1);
      replaceBuffer(state.history[state.historyIndex]);
    } else if (sequence === '[B') {
      if (state.historyIndex === null) return;
      state.historyIndex += 1;
      if (state.historyIndex >= state.history.length) {
        state.historyIndex = null;
        replaceBuffer('');
      } else replaceBuffer(state.history[state.historyIndex]);
    } else if (sequence === '[C') {
      state.cursor = Math.min(state.buffer.length, state.cursor + 1);
      emitChange();
    } else if (sequence === '[D') {
      state.cursor = Math.max(0, state.cursor - 1);
      emitChange();
    } else if (sequence === '[H' || sequence === 'OH') {
      state.cursor = 0;
      emitChange();
    } else if (sequence === '[F' || sequence === 'OF') {
      state.cursor = state.buffer.length;
      emitChange();
    }
  };

  const feed = input => {
    const text = Buffer.isBuffer(input) ? input.toString('utf8') : input;
    for (let index = 0; index < text.length;) {
      if (state.paste) {
        const end = text.indexOf('\x1b[201~', index);
        if (end === -1) {
          state.pasteBuffer += text.slice(index);
          return;
        }
        state.pasteBuffer += text.slice(index, end);
        insert(state.pasteBuffer.replace(/\r\n?/g, '\n'));
        state.pasteBuffer = '';
        state.paste = false;
        index = end + 6;
        continue;
      }
      if (text.startsWith('\x1b[200~', index)) {
        state.paste = true;
        index += 6;
      } else if (text[index] === '\x1b') {
        const match = text.slice(index + 1).match(/^(?:\[[0-9;?]*[A-Za-z]|O[A-Za-z])/);
        if (match) {
          handleEscape(match[0]);
          index += match[0].length + 1;
        } else index += 1;
      } else {
        const code = text.charCodeAt(index);
        if (code === 3) onInterrupt();
        else if (code === 4) onInterrupt();
        else if (code === 8 || code === 127) {
          if (state.cursor > 0) {
            state.buffer = state.buffer.slice(0, state.cursor - 1) + state.buffer.slice(state.cursor);
            state.cursor -= 1;
            state.historyIndex = null;
            emitChange();
          }
        } else if (code === 21) {
          state.buffer = state.buffer.slice(state.cursor);
          state.cursor = 0;
          state.historyIndex = null;
          emitChange();
        } else if (code === 23) {
          const before = state.buffer.slice(0, state.cursor).replace(/\s+$/, '');
          const cut = before.lastIndexOf(' ') + 1;
          state.buffer = state.buffer.slice(0, cut) + state.buffer.slice(state.cursor);
          state.cursor = cut;
          state.historyIndex = null;
          emitChange();
        } else if (code === 13 || code === 10) submit();
        else if (code >= 32 || code === 9) insert(text[index]);
        index += 1;
      }
    }
  };

  return {feed, getState: () => ({...state}), reset: () => replaceBuffer('')};
}
