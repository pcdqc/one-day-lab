// All lengths are measured before cloning or final serialization. Byte counts include safe escaping, indentation, and the final newline.
const COMPARE_LIMITS = Object.freeze({ sources: 512, entries: 4096, nodes: 2e5, depth: 64, strings: 4194304, associations: 8192, seeds: 128, work: 25e4, results: 5e4, reportNodes: 2e5, outputBytes: 8388608 });
function comparisonError(code, details = {}) {
  return Object.assign(new Error(code), { code, ...details });
}
function counter(limit, maximum, side) {
  let used = 0;
  return { check(n = 1) {
    if (n > maximum - used) throw comparisonError("COMPARE_LIMIT", { limit, maximum, ...side ? { side } : {} });
  }, take(n = 1) {
    if (n > maximum - used) throw comparisonError("COMPARE_LIMIT", { limit, maximum, ...side ? { side } : {} });
    used += n;
  }, get used() {
    return used;
  } };
}
function codepointCompare(a, b) {
  const aa = Array.from(a), bb = Array.from(b);
  for (let i = 0; i < Math.min(aa.length, bb.length); i++) {
    const d = aa[i].codePointAt(0) - bb[i].codePointAt(0);
    if (d) return d;
  }
  return aa.length - bb.length;
}
const sorted = (values) => [...values].sort(codepointCompare);
const escaped = (c) => c < 32 || c >= 127 && c <= 159 || c === 1564 || c === 8206 || c === 8207 || c >= 8234 && c <= 8238 || c >= 8294 && c <= 8297;
function stringBytes(s, take) {
  take(2);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (escaped(c)) {
      take(c === 8 || c === 9 || c === 10 || c === 12 || c === 13 ? 2 : 6);
    } else if (c === 34 || c === 92) take(2);
    else if (c < 128) take(1);
    else if (c < 2048) take(2);
    else if (c >= 55296 && c <= 56319 && i + 1 < s.length && s.charCodeAt(i + 1) >= 56320 && s.charCodeAt(i + 1) <= 57343) {
      take(4);
      i++;
    } else take(c >= 55296 && c <= 57343 ? 6 : 3);
  }
}
// Realm-independent JSON-object check without invoking a user-controlled toString/getter.
const nativeObjectSource = Function.prototype.toString.call(Object);
function jsonObject(value) {
  const prototype = Object.getPrototypeOf(value);
  if (prototype === null) return true;
  if (Object.getPrototypeOf(prototype) !== null) return false;
  const ctor = Object.getOwnPropertyDescriptor(prototype, "constructor");
  return !!ctor && "value" in ctor && typeof ctor.value === "function"
    && Object.getOwnPropertyDescriptor(ctor.value, "prototype")?.value === prototype
    && Function.prototype.toString.call(ctor.value) === nativeObjectSource;
}
function inspectJSON(value, { side, nodes = counter("nodes", COMPARE_LIMITS.nodes, side), strings = counter("strings", COMPARE_LIMITS.strings, side), depth = 0, maxDepth = COMPARE_LIMITS.depth, bytes } = {}) {
  const seen = /* @__PURE__ */ new Set(), stack = [{ v: value, d: depth }];
  while (stack.length) {
    const { v, d, leave } = stack.pop();
    if (leave) {
      seen.delete(v);
      continue;
    }
    if (d > maxDepth) throw comparisonError("COMPARE_LIMIT", { limit: "depth", maximum: COMPARE_LIMITS.depth, ...side ? { side } : {} });
    nodes.take();
    if (typeof v === "string") {
      strings.take(v.length);
      if (bytes) stringBytes(v, (n) => bytes.take(n));
      continue;
    }
    if (v === null || typeof v === "boolean" || typeof v === "number" && Number.isFinite(v)) {
      if (bytes) bytes.take(v === null ? 4 : String(v).length);
      continue;
    }
    if (!v || typeof v !== "object" || seen.has(v) || !Array.isArray(v) && !jsonObject(v)) throw comparisonError("INVALID_LIBRARY", { side });
    seen.add(v);
    stack.push({ v, leave: true });
    const keys = Reflect.ownKeys(v);
    const count = Array.isArray(v) ? v.length : keys.length;
    if (Array.isArray(v) && keys.length !== v.length + 1) throw comparisonError("INVALID_LIBRARY", { side });
    if (bytes) bytes.take(2 + (count ? 2 + 2 * d + count * (2 * (d + 1)) + (count - 1) * 2 : 0));
    for (let i = keys.length - 1; i >= 0; i--) {
      const k = keys[i];
      if (Array.isArray(v) && k === "length") continue;
      if (Array.isArray(v) && (!/^(0|[1-9][0-9]*)$/.test(String(k)) || Number(k) >= v.length)) throw comparisonError("INVALID_LIBRARY", { side });
      if (typeof k !== "string") throw comparisonError("INVALID_LIBRARY", { side });
      const p = Object.getOwnPropertyDescriptor(v, k);
      if (!p || !("value" in p) || !p.enumerable) throw comparisonError("INVALID_LIBRARY", { side });
      if (!Array.isArray(v)) {
        strings.take(k.length);
        if (bytes) {
          stringBytes(k, (n) => bytes.take(n));
          bytes.take(2);
        }
      }
      if (stack.length >= COMPARE_LIMITS.nodes) throw comparisonError("COMPARE_LIMIT", { limit: "nodes", maximum: COMPARE_LIMITS.nodes, ...side ? { side } : {} });
      stack.push({ v: p.value, d: d + 1 });
    }
  }
}
function cloneJSON(v) {
  if (Array.isArray(v)) return v.map(cloneJSON);
  if (v && typeof v === "object") {
    const out = {};
    for (const k of sorted(Object.keys(v))) Object.defineProperty(out, k, { value: cloneJSON(v[k]), enumerable: true, writable: true, configurable: true });
    return out;
  }
  return v;
}
function safeStringify(v) {
  return JSON.stringify(v, null, 2).replace(/[\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0")) + "\n";
}
const ownLimit = (k) => Object.prototype.hasOwnProperty.call(COMPARE_LIMITS, k);
// Small internal limits support exact reservation boundary tests. The public comparator never overrides them.
function reportBuilder({nodeMaximum = COMPARE_LIMITS.reportNodes, byteMaximum = COMPARE_LIMITS.outputBytes} = {}) {
  const nodes = counter("reportNodes", Math.min(nodeMaximum, COMPARE_LIMITS.reportNodes)), bytes = counter("outputBytes", Math.min(byteMaximum, COMPARE_LIMITS.outputBytes));
  nodes.take();
  bytes.take(3);
  const root = {};
  function add(parent, key, value, depth) {
    try {
      const count = Array.isArray(parent) ? parent.length : Object.keys(parent).length;
      const n = counter("reportNodes", Math.min(nodeMaximum, COMPARE_LIMITS.reportNodes) - nodes.used), b = counter("outputBytes", Math.min(byteMaximum, COMPARE_LIMITS.outputBytes) - bytes.used);
      inspectJSON(value, { nodes: n, strings: counter("strings", Infinity), depth: depth + 1, maxDepth: Infinity, bytes: b });
      const extra = counter("outputBytes", Math.min(byteMaximum, COMPARE_LIMITS.outputBytes) - bytes.used - b.used);
      extra.take(count ? 2 + 2 * (depth + 1) : 2 + 2 * depth + 2 * (depth + 1));
      if (!Array.isArray(parent)) {
        stringBytes(String(key), (x) => extra.take(x));
        extra.take(2);
      }
      nodes.take(n.used);
      bytes.take(b.used + extra.used);
      const copy = cloneJSON(value);
      Object.defineProperty(parent, key, { value: copy, enumerable: true, writable: true, configurable: true });
      return copy;
    } catch (e) {
      if (e.code === "COMPARE_LIMIT" && ownLimit(e.limit)) e.maximum = COMPARE_LIMITS[e.limit];
      throw e;
    }
  }
  return { root, add };
}
function serializeComparison(report) {
  const bytes = counter("outputBytes", COMPARE_LIMITS.outputBytes);
  inspectJSON(report, { nodes: counter("reportNodes", COMPARE_LIMITS.reportNodes), strings: counter("strings", Infinity), maxDepth: Infinity, bytes });
  bytes.take();
  return safeStringify(report);
}
export {
  COMPARE_LIMITS,
  cloneJSON,
  codepointCompare,
  comparisonError,
  counter,
  inspectJSON,
  reportBuilder,
  safeStringify,
  serializeComparison,
  sorted,
  stringBytes
};
