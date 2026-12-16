import path from 'node:path';
export const PACKAGE_BUDGETS = Object.freeze({ main: 1.5 * 1024 * 1024, subpackage: 1.5 * 1024 * 1024, total: 5 * 1024 * 1024 });
const safe = value => typeof value === 'string' && /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(value);
export function packageLayout(app) {
  if (!app || !Array.isArray(app.pages) || !app.pages.length) throw Error('Main pages required');
  const subs = app.subPackages ?? app.subpackages ?? [];
  if (!Array.isArray(subs) || (app.subPackages && app.subpackages)) throw Error('Ambiguous subpackages');
  const packages = [{ root: '', pages: app.pages }];
  for (const sub of subs) {
    if (!sub || !safe(sub.root) || sub.independent || !Array.isArray(sub.pages) || !sub.pages.length) throw Error('Only normal subpackages with safe routes are supported');
    if (packages.some(p => p.root && (p.root === sub.root || p.root.startsWith(sub.root + '/') || sub.root.startsWith(p.root + '/')))) throw Error('Overlapping package roots');
    packages.push({ root: sub.root, pages: sub.pages });
  }
  const seen = new Set();
  for (const p of packages) {
    p.routes = p.pages.map(page => {
      if (!safe(page)) throw Error('Unsafe page route');
      const route = p.root ? `${p.root}/${page}` : page;
      if (seen.has(route) || (!p.root && packages.some(s => s.root && route.startsWith(s.root + '/')))) throw Error('Duplicate/cross-package route');
      seen.add(route); return route;
    });
  }
  for (const tab of app.tabBar?.list ?? []) if (!app.pages.includes(tab.pagePath)) throw Error('Tab must belong to main package');
  return packages;
}
export function packageSizes(files, layout) {
  const groups = layout.map(p => ({ root: p.root, bytes: 0, limit: p.root ? PACKAGE_BUDGETS.subpackage : PACKAGE_BUDGETS.main }));
  for (const file of files) {
    const name = file.path.split(path.sep).join('/');
    const group = groups.find(p => p.root && name.startsWith(p.root + '/')) ?? groups[0];
    group.bytes += file.bytes;
  }
  const total = groups.reduce((n, p) => n + p.bytes, 0);
  if (groups.some(p => p.bytes > p.limit) || total > PACKAGE_BUDGETS.total) throw Error('Package exceeds per-package/total project budget');
  return { packages: groups.map(p => ({ ...p, remaining: p.limit - p.bytes })), total, totalLimit: PACKAGE_BUDGETS.total, remaining: PACKAGE_BUDGETS.total - total };
}
