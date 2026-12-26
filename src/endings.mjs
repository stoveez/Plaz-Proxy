// Repairs how a streamed answer ends, so apps don't wait forever or give up on a finished one.
const FINISHED = /"finish_?[rR]eason"\s*:\s*"[^"]|"type"\s*:\s*"(?:message_stop|response\.(?:completed|incomplete|failed|done))"/;
const LAST = /^data:\s*\[DONE\]/m;
const REASONS = { end_turn: 'stop', stop_sequence: 'stop', eos: 'stop', eos_token: 'stop', completed: 'stop', complete: 'stop', done: 'stop', finished: 'stop', end: 'stop', tool_use: 'tool_calls', tool_call: 'tool_calls', 'tool-calls': 'tool_calls', max_tokens: 'length', max_output_tokens: 'length', model_length: 'length', safety: 'content_filter' };
const newCallId = () => `call_${Math.random().toString(36).slice(2, 14).padEnd(12, '0')}`;

export function settledReader(inner, { afterFinish = 2500, afterLast = 150, limit = () => 0 } = {}) {
  const decoder = new TextDecoder('utf-8');
  let tail = '';
  let state = '';
  let pending = null;
  let ended = false;
  return {
    async read() {
      if (ended) return { value: undefined, done: true };
      pending ||= inner.read();
      const wait = state === 'last' ? afterLast : state === 'finished' ? afterFinish : limit();
      let timer;
      const late = wait > 0 && new Promise((resolve) => {
        timer = setTimeout(resolve, wait, 'late');
      });
      const result = await Promise.race(late ? [pending, late] : [pending]).finally(() => clearTimeout(timer));
      if (result === 'late') {
        ended = true;
        pending.catch(() => {});
        Promise.resolve(inner.cancel()).catch(() => {});
        if (state) return { value: undefined, done: true };
        throw Object.assign(new Error('the provider stopped sending in the middle of an answer'), { code: 'ANSWER_STALLED' });
      }
      pending = null;
      if (result.done) ended = true;
      else {
        const text = tail + decoder.decode(result.value, { stream: true });
        if (LAST.test(text)) state = 'last';
        else if (FINISHED.test(text)) state = 'finished';
        tail = text.slice(-80);
      }
      return result;
    },
    cancel(reason) {
      ended = true;
      return inner.cancel(reason);
    },
  };
}

export function tidyReason(reason, called) {
  if (!reason) return null;
  const known = REASONS[String(reason).toLowerCase()] || (/^(stop|length|content_filter)$/i.test(reason) ? String(reason).toLowerCase() : reason);
  return called && known === 'stop' ? 'tool_calls' : known;
}

export function tidyChatReply(reply) {
  if (!Array.isArray(reply?.choices)) return false;
  let changed = false;
  for (const choice of reply.choices) {
    const calls = Array.isArray(choice?.message?.tool_calls) ? choice.message.tool_calls : [];
    for (const call of calls) {
      if (!call || call.id) continue;
      call.id = newCallId();
      changed = true;
    }
    const reason = tidyReason(choice?.finish_reason, calls.length > 0) || (choice?.message ? (calls.length ? 'tool_calls' : 'stop') : null);
    if (!choice || reason === choice.finish_reason) continue;
    choice.finish_reason = reason;
    changed = true;
  }
  return changed;
}

export function chatTidier() {
  let buffer = '';
  let held = null;
  let base = null;
  let spoke = false;
  let sentFinish = false;
  let several = false;
  let last = false;
  const calls = new Map();
  const line = (json) => `data: ${JSON.stringify(json)}\n\n`;
  const whole = () => [...calls.values()].every((c) => {
    try {
      JSON.parse(c.args || '{}');
      return true;
    } catch {
      return false;
    }
  });
  const release = () => {
    if (!held) return '';
    const { raw, json } = held;
    held = null;
    sentFinish = true;
    const reason = tidyReason(json.choices[0].finish_reason, calls.size > 0);
    if (reason === json.choices[0].finish_reason) return raw;
    return line({ ...json, choices: [{ ...json.choices[0], finish_reason: reason }] });
  };
  const close = () => {
    const out = release();
    if (out || sentFinish || several || !base || !spoke || !whole()) return out;
    sentFinish = true;
    return line({ ...base, choices: [{ index: 0, delta: {}, finish_reason: calls.size ? 'tool_calls' : 'stop' }] });
  };
  const readEvent = (raw) => {
    const data = raw.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n');
    if (data === '[DONE]') {
      last = true;
      return close() + raw;
    }
    let json = null;
    try {
      json = JSON.parse(data);
    } catch {}
    if (!json || typeof json !== 'object' || several) return raw;
    const choices = Array.isArray(json.choices) ? json.choices : null;
    if (!choices) return raw;
    if (!choices.length) return json.usage ? release() + raw : raw;
    if (choices.length > 1 || choices[0]?.index > 0) {
      several = true;
      return release() + raw;
    }
    const { choices: _, usage: __, error: ___, ...rest } = json;
    base = rest;
    const [choice] = choices;
    if (!choice) return raw;
    const delta = choice.delta || {};
    let changed = false;
    for (const [at, part] of (Array.isArray(delta.tool_calls) ? delta.tool_calls : []).entries()) {
      if (!part) continue;
      const key = part.index ?? at;
      if (part.function?.name && !calls.has(key)) {
        if (!part.id) {
          part.id = newCallId();
          changed = true;
        }
        calls.set(key, { args: '' });
      }
      if (calls.has(key) && typeof part.function?.arguments === 'string') calls.get(key).args += part.function.arguments;
    }
    const says = !!(delta.content || delta.refusal || delta.tool_calls?.length || delta.reasoning_content || delta.reasoning);
    if (says) spoke = true;
    let before = '';
    if (held && (says || choice.finish_reason)) {
      const early = held;
      held = null;
      if (early.says) before = line({ ...early.json, choices: [{ ...early.json.choices[0], finish_reason: null }] });
    }
    if (choice.finish_reason === '') {
      choice.finish_reason = null;
      changed = true;
    }
    const text = changed ? line(json) : raw;
    if (!choice.finish_reason) return before + text;
    if (sentFinish) return before;
    held = { raw: text, json, says };
    return before;
  };
  return {
    push(text) {
      buffer += text;
      let out = '';
      for (let m; (m = /\r?\n\r?\n/.exec(buffer)); ) {
        const end = m.index + m[0].length;
        const raw = buffer.slice(0, end);
        buffer = buffer.slice(end);
        out += readEvent(raw);
      }
      return out;
    },
    end() {
      let out = '';
      if (buffer.trim()) out += readEvent(`${buffer.replace(/[\r\n]+$/, '')}\n\n`);
      buffer = '';
      const finish = release();
      out += finish;
      if (sentFinish && !last) out += 'data: [DONE]\n\n';
      last = true;
      return out;
    },
  };
}
