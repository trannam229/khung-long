// Tiny event bus shared by every module. Event names + payloads: docs/CONTRACT.md §Events.
const map = new Map();
export const on = (type, fn) => { (map.get(type) ?? map.set(type, new Set()).get(type)).add(fn); return () => map.get(type).delete(fn); };
export const emit = (type, data) => { map.get(type)?.forEach((fn) => fn(data)); };
