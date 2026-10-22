/** Draft ideal, lossless screen apparatus. Equal virtual cells, no real-use volumes. */
export type WaterVariant = 'L1' | 'L2' | 'L3' | 'L4' | 'L5' | 'L6a' | 'L6b';
export type WaterState = {
    variant: WaterVariant;
    v: number[];
    d: number[];
};
export type WaterDefinition = {
    id: WaterVariant;
    level: number;
    title: string;
    capacity: readonly number[];
    initial: readonly number[];
    targets: readonly number[];
    reserve: number;
    goal: readonly number[];
    task: string;
};
const definitions: WaterDefinition[] = [
    { id: 'L1', level: 1, title: '先分两杯', capacity: [6, 4, 2], initial: [6, 0, 0], targets: [], reserve: 0, goal: [0, 4, 2], task: '大杯4格，小杯2格；水罐分完。' },
    { id: 'L2', level: 2, title: '还装得下多少', capacity: [7, 5, 3], initial: [2, 5, 0], targets: [], reserve: 0, goal: [0, 4, 3], task: '大杯留4格，小杯装3格；水罐分完。' },
    { id: 'L3', level: 3, title: '两边各四格', capacity: [8, 5, 3], initial: [8, 0, 0], targets: [], reserve: 0, goal: [4, 4, 0], task: '水罐和大杯各4格，小杯空。' },
    { id: 'L4', level: 4, title: '留住罐底四格', capacity: [10, 5, 3], initial: [10, 0, 0], targets: [4], reserve: 4, goal: [6, 0, 0], task: '交4格，剩余全归水罐；每步罐中至少留4格。' },
    { id: 'L5', level: 5, title: '先量哪一份', capacity: [8, 5, 3], initial: [8, 0, 0], targets: [1, 3], reserve: 0, goal: [4, 0, 0], task: '交1格和3格，余下4格归水罐；先量哪份？' },
    { id: 'L6a', level: 6, title: '同台换委托', capacity: [8, 5, 3], initial: [4, 4, 0], targets: [4, 4], reserve: 0, goal: [0, 0, 0], task: '分完：两盒各交4格，水罐与两杯都空。' },
    { id: 'L6b', level: 6, title: '同台换委托', capacity: [8, 5, 3], initial: [4, 4, 0], targets: [1, 3], reserve: 0, goal: [4, 0, 0], task: '留四：交1格和3格，水罐留4格，两杯空。' },
];
export const WATER_LEVELS: readonly WaterDefinition[] = Object.freeze(definitions.map(l => Object.freeze({ ...l, capacity: Object.freeze(l.capacity), initial: Object.freeze(l.initial), targets: Object.freeze(l.targets), goal: Object.freeze(l.goal) })));
export const WATER_NAMES: Readonly<Record<string, string>> = Object.freeze({ S: '水罐', A: '大杯', B: '小杯', P: '一号盒', Q: '二号盒' });
export const WATER_METADATA = Object.freeze({ status: 'draft', source: 'NIST · SI Units - Volume', url: 'https://www.nist.gov/pml/owm/si-units-volume', facts: ['容量是容器最多能容纳的量。', '体积描述物体占据的三维空间。'], boundary: '这是屏内量水装置，格数不是实际用水建议。理想装置不洒漏、不蒸发；不是现实器具操作指导。' });
export function waterDefinition(id: unknown): WaterDefinition | undefined { return WATER_LEVELS.find(l => l.id === id); }
export function createWater(id: WaterVariant = 'L1'): WaterState { const l = waterDefinition(id); if (!l)
    throw Error('Unknown water variant'); return { variant: id, v: [...l.initial], d: l.targets.map(() => 0) }; }
export function waterValid(s: unknown): s is WaterState {
    if (!s || typeof s !== 'object')
        return false;
    const a = s as WaterState, l = waterDefinition(a.variant);
    return !!l && Object.keys(a).sort().join(',') === 'd,v,variant' && Array.isArray(a.v) && a.v.length === 3 && Array.isArray(a.d) && a.d.length === l.targets.length
        && a.v.every((n, i) => Number.isSafeInteger(n) && n >= 0 && n <= l.capacity[i]) && a.v[0] >= l.reserve
        && a.d.every((n, i) => n === 0 || n === l.targets[i]) && a.v.concat(a.d).reduce((x, y) => x + y, 0) === l.initial.reduce((x, y) => x + y, 0);
}
export function waterSolved(s: WaterState): boolean { if (!waterValid(s))
    return false; const l = waterDefinition(s.variant)!; return s.v.every((n, i) => n === l.goal[i]) && s.d.every((n, i) => n === l.targets[i]); }
export type WaterResult = {
    ok: true;
    state: WaterState;
    amount: number;
} | {
    ok: false;
    reason: string;
};
export function waterTransition(s: WaterState, action: unknown): WaterResult {
    const no = (reason: string): WaterResult => ({ ok: false, reason });
    if (!waterValid(s))
        return no('invalid-state');
    const l = waterDefinition(s.variant)!;
    if (typeof action !== 'string' || !/^[SAB]>[SABPQ]$/.test(action) || ('PQ'.includes(action[2]) && 'PQ'.indexOf(action[2]) >= l.targets.length))
        return no('invalid-action');
    const i = 'SAB'.indexOf(action[0]), j = 'SAB'.indexOf(action[2]);
    const next: WaterState = { variant: s.variant, v: [...s.v], d: [...s.d] };
    if (j >= 0) {
        if (i === j)
            return no('same-vessel');
        if (!s.v[i])
            return no('empty-source');
        if (s.v[j] === l.capacity[j])
            return no('full-target');
        const amount = Math.min(s.v[i], l.capacity[j] - s.v[j]);
        next.v[i] -= amount;
        next.v[j] += amount;
        if (next.v[0] < l.reserve)
            return no('reserve-floor');
        return { ok: true, state: next, amount };
    }
    const k = 'PQ'.indexOf(action[2]);
    if (i === 0)
        return no('source-not-cup');
    if (s.d[k])
        return no('already-delivered');
    if (s.v[i] !== l.targets[k])
        return no('wrong-amount');
    next.d[k] = s.v[i];
    next.v[i] = 0;
    return { ok: true, state: next, amount: s.v[i] };
}
const clone = (s: WaterState): WaterState => ({ variant: s.variant, v: [...s.v], d: [...s.d] });
export type WaterSnapshot = {
    state: WaterState;
    deliveries: WaterState[];
};
export type WaterSession = WaterSnapshot & {
    previous: WaterSnapshot | null;
    ever: boolean;
};
export function createWaterSession(id: WaterVariant = 'L1'): WaterSession { return { state: createWater(id), deliveries: [], previous: null, ever: false }; }
function snapshotValid(x: WaterSnapshot, id: WaterVariant): boolean {
    if (!x || !waterValid(x.state) || x.state.variant !== id || !Array.isArray(x.deliveries) || x.deliveries.length > 2)
        return false;
    return x.state.d.filter(n => n > 0).length === x.deliveries.length && x.deliveries.every((s, i) => waterValid(s) && s.variant === id && s.d.filter(n => n > 0).length === i && s.d.every((n, k) => n === 0 || n === x.state.d[k]));
}
export function waterSessionValid(x: WaterSession): boolean { return !!x && snapshotValid(x, x.state?.variant) && typeof x.ever === 'boolean' && (x.previous === null || snapshotValid(x.previous, x.state.variant)); }
const copySnapshot = (x: WaterSnapshot): WaterSnapshot => ({ state: clone(x.state), deliveries: x.deliveries.map(clone) });
export function waterCommit(x: WaterSession, action: unknown): {
    session: WaterSession;
    result: WaterResult;
} {
    if (!waterSessionValid(x))
        return { session: x, result: { ok: false, reason: 'invalid-state' } };
    const result = waterTransition(x.state, action);
    if (!result.ok)
        return { session: x, result };
    const deliveries = x.deliveries.map(clone);
    if (typeof action === 'string' && 'PQ'.includes(action[2]))
        deliveries.push(clone(x.state));
    return { session: { state: result.state, deliveries, previous: copySnapshot(x), ever: x.ever || waterSolved(result.state) }, result };
}
export function waterUndo(x: WaterSession): WaterSession { if (!waterSessionValid(x) || !x.previous)
    return x; return { ...copySnapshot(x.previous), previous: null, ever: x.ever }; }
export function waterRecall(x: WaterSession): WaterSession { if (!waterSessionValid(x) || !x.deliveries.length)
    return x; return { state: clone(x.deliveries[x.deliveries.length - 1]), deliveries: x.deliveries.slice(0, -1).map(clone), previous: null, ever: x.ever }; }
export function waterReset(x: WaterSession): WaterSession { return { ...createWaterSession(x.state.variant), ever: x.ever }; }
export function waterFeedback(s: WaterState): string[] {
    if (!waterValid(s))
        return ['这份状态无法继续', '可在操作中重新摆本份'];
    if (waterSolved(s))
        return ['当前这份已经合格', '可以再试不同先后，或选下一关'];
    if (s.variant === 'L5' && s.d[1] === 3 && s.d[0] === 0 && s.v[0] === 5 && s.v[1] === 0 && s.v[2] === 0)
        return ['已交3，桌上剩5；还要量1', '可以在操作中退回交付前'];
    const l = waterDefinition(s.variant)!;
    return [`桌上${s.v.reduce((x, y) => x + y, 0)}格，已交${s.d.reduce((x, y) => x + y, 0)}格，共${l.initial.reduce((x, y) => x + y, 0)}格`, l.level === 1 ? '先点水罐，再点杯子' : '点有水的容器，再点去处'];
}
export function waterReason(s: WaterState, action: string, reason: string): string {
    if (reason === 'reserve-floor') {
        const l = waterDefinition(s.variant)!;
        const i = 'SAB'.indexOf(action[0]), j = 'SAB'.indexOf(action[2]);
        const q = Math.min(s.v[i], l.capacity[j] - s.v[j]);
        return `这次会让水罐只剩${s.v[0] - q}格，至少要留4格；水还没倒`;
    }
    const text: Record<string, string> = { 'empty-source': '这里没有水，先选有水的容器', 'full-target': '目标已经满了，水还没倒', 'same-vessel': '这是同一个容器，可以重新选', 'source-not-cup': '先用量杯量好，再点盒子交付', 'already-delivered': '这盒已经交过了，不再重复交水', 'wrong-amount': '杯中水量与这盒委托不同，水还没交', 'invalid-state': '这份状态无法继续，可重新摆本份', 'invalid-action': '这个操作不可用，请重新选择' };
    return text[reason] || '这次没有倒水，请重新选择';
}
