export type CopyTree = Record<string, unknown>;

export function text(copy: CopyTree, path: string, vars?: Record<string, string | number>): string {
  let node: unknown = copy;
  for (const key of path.split('.')) {
    if (!node || typeof node !== 'object' || !(key in (node as CopyTree))) {
      return '';
    }
    node = (node as CopyTree)[key];
  }
  if (typeof node !== 'string') {
    return '';
  }
  if (!vars) {
    return node;
  }
  return node.replace(/\{(\w+)\}/g, (_match, key: string) => (vars[key] === undefined ? '' : String(vars[key])));
}

export function list(copy: CopyTree, path: string): string[] {
  let node: unknown = copy;
  for (const key of path.split('.')) {
    if (!node || typeof node !== 'object' || !(key in (node as CopyTree))) {
      return [];
    }
    node = (node as CopyTree)[key];
  }
  return Array.isArray(node) ? node.filter((item): item is string => typeof item === 'string') : [];
}
