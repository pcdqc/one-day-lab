import { readStateChecked, readFamilySnapshot, childBudget, familyClearEpoch, waterSharePrepared, prepareWaterShare } from '../../../lib/family-runtime.ts';
import { WATER_LEVELS, WATER_NAMES, WATER_METADATA, createWaterSession, waterDefinition, waterSessionValid, waterSolved, waterTransition, waterCommit, waterUndo, waterRecall, waterReason, type WaterSession, type WaterVariant } from '../../../../../packages/family/water-share.ts';
type Touch = {
    identifier: number;
    clientX?: number;
    clientY?: number;
};
type Input = {
    currentTarget: {
        dataset: Record<string, unknown>;
    };
    touches?: Touch[];
    changedTouches?: Touch[];
};
type Rect = {
    left: number;
    top: number;
    width: number;
    height: number;
};
type Gesture = {
    id: number;
    source: string;
    session: number;
    layout: number;
    revision: number;
    x: number;
    y: number;
    moved: boolean;
    ending: boolean;
};
type PendingDrop = {
    gesture: Gesture;
    source: string;
    finger: number;
    x: number;
    y: number;
    session: number;
    revision: number;
    layout: number;
    epoch: number;
    generation: number;
    variant: WaterVariant;
    game: WaterSession;
    render: number;
    deadline: number;
    measuring: boolean;
};
type Preview = {
    action: string;
    revision: number;
};
// A visibility lease for instances of this Page; budget remains owned by family-runtime.
let shownWaterPage: { shortState(): void } | null = null;
// Proven forward-dead region after early delivery of 3; recovery still uses each session's own checkpoint.
const WATER_GRIP = { gap: 8, height: 56 };
const oneCellDeadVolumes = new Set(['5,0,0', '0,5,0', '2,0,3', '0,2,3', '2,3,0', '3,2,0', '0,3,2', '3,0,2']);
Page({
    _epoch: -1, _showGeneration: 0, _session: 0, _revision: 0, _layout: 0, _renderId: 0, _visible: false, _leaving: false, _leaveRequest: 0,
    _view: 'prepare', _tools: false, _about: false, _pending: 'L1' as WaterVariant, _current: 'L1' as WaterVariant,
    _games: {} as Partial<Record<WaterVariant, WaterSession>>, _selected: '', _preview: null as Preview | null, _gesture: null as Gesture | null, _drop: null as PendingDrop | null,
    _rects: null as Rect[] | null, _query: 0, _numeric: false, _fault: false, _rendering: false, _notice: [] as string[], _exitNotice: '', _prepareNotice: '', _readReason: '', _large: false, _storageUnsaved: false, _confirm: '',
    _timer: null as ReturnType<typeof setInterval> | null, _ack: null as ReturnType<typeof setTimeout> | null, _dropTimer: null as ReturnType<typeof setTimeout> | null,
    data: { view: 'prepare', token: 0, large: false, safe: 0, tools: false, about: false, numeric: false, artError: false, gripGap: WATER_GRIP.gap, gripHeight: WATER_GRIP.height, glassWidth: 68, rimTop: 14.639, rimBottom: 13.222, vesselHeight: 120, previewLabelHeight: 30, busy: false, broken: false, level: 1, title: '', task: '', rule: '', total: '', selected: '', dragging: false, hover: '', solved: false, ever: false, completed: 0, canUndo: false, canRecall: false, canConfirm: false, restSeconds: 0, previewing: false, previewLines: [] as string[], feedback: [] as string[], exitNotice: '', prepareNotice: '', readIssue: '', storageUnsaved: false, hasFormal: false, actionHint: '', recoveryHint: '', nextLabel: '', commissionProgress: '', comparisonText: '', vessels: [] as Array<{
            id: string;
            name: string;
            amount: number;
            capacity: number;
            cup: string;
            fill: string;
            ghost: string;
            previewAmount: number;
            reserve: string;
            selected: boolean;
        }>, boxes: [] as Array<{
            id: string;
            need: number;
            delivered: number;
            name: string;
        }>, levels: [] as Array<{
            id: string;
            title: string;
            status: string;
            chosen: boolean;
        }>, commission: false, commissionName: '', pendingName: '', confirmation: '', recallText: '', metadata: WATER_METADATA },
    game() { return this._games[this._current]; },
    stopClock() { if (this._timer !== null)
        clearInterval(this._timer); this._timer = null; },
    stopAck() { if (this._ack !== null)
        clearTimeout(this._ack); this._ack = null; },
    shortState() { if (this._dropTimer !== null)
        clearTimeout(this._dropTimer); this._dropTimer = null; this._drop = null; this._selected = ''; this._preview = null; this._gesture = null; this._rects = null; ++this._query; },
    invalidate() { this.shortState(); this._notice = []; ++this._session; ++this._revision; },
    clearGames() { this._games = {}; this._current = 'L1'; this._pending = 'L1'; this._confirm = ''; this._tools = false; this._about = false; this._exitNotice = ''; this.invalidate(); },
    onLoad() { this.clearGames(); this._prepareNotice=''; this._epoch = familyClearEpoch(); },
    dimensions() { const api = wx as typeof wx & {
        getWindowInfo?: () => WechatMiniprogram.SystemInfo & {
            screenTop?: number;
        };
    }; const i = api.getWindowInfo ? api.getWindowInfo() : wx.getSystemInfoSync(); const top = 'screenTop' in i ? Number(i.screenTop) : (i.statusBarHeight || 0) + 44; const width=Math.max(240,Math.min(584,i.windowWidth||375)),col=(width-48)/3,glassWidth=Math.min(68,col-8),line=this._large?30:26; return { glassWidth, rimTop:glassWidth*31/144, rimBottom:glassWidth*28/144, previewLabelHeight:line*(col-4<(this._large?66:54)?2:1), large: this._large, safe: Math.max(0, Math.min(34, Math.min(i.screenHeight, top + i.windowHeight) - (i.safeArea?.bottom ?? i.screenHeight))) }; },
    artFailed(e:Input){if(!this.valid(e)||this.data.artError)return;try{this.setData({artError:true});}catch{/* Decoration does not own the display acknowledgement or input lease. */}},
    shown(){return this._visible&&shownWaterPage===this;},
    alive() { return this.shown() && !this._leaving && this._epoch === familyClearEpoch(); },
    expireLocal(){this.stopClock();this.stopAck();++this._renderId;this.clearGames();this._leaving=false;this._readReason='';this._storageUnsaved=false;this._view='expired';},
    storageFailed(reason:string){if(this._view!=='unavailable'){this.invalidate();this._tools=false;this._confirm='';this._pending=this._current;}this._readReason=reason;this._view='unavailable';this._storageUnsaved=false;},
    startClock(){this.stopClock();const generation=this._showGeneration,epoch=this._epoch;this._timer=setInterval(()=>this.tick(generation,epoch),1000);},
    checked(){
        if(!this.alive()||this._view!=='play')return false;
        const read=readStateChecked();
        if(!read.ok||read.epoch!==this._epoch||this._epoch!==familyClearEpoch()){
            if(this._epoch!==familyClearEpoch())this.expireLocal();else this.storageFailed(read.ok?'conflict':read.reason);
            this.render();return false;
        }
        if(!waterSharePrepared()){this.clearGames();this._view='prepare';this.render();return false;}
        if(this._large!==read.state.large){this._large=read.state.large;++this._layout;this.invalidate();this.render();return false;}
        const seconds=Math.max(0,Math.ceil((read.state.budget.restUntil-Date.now())/1000));
        if(seconds){this.invalidate();this._tools=false;this._view='rest';this.data.restSeconds=seconds;this.render();return false;}
        return true;
    },
    // Authority, preferences and budget come from one complete checked snapshot.
    permit() {
        if(!this.alive())return false;
        const active=this._view==='play' && !!this.game() && waterSharePrepared();
        let snapshot=readFamilySnapshot(active);
        if(snapshot.ok&&!active&&snapshot.epoch===this._epoch&&this._epoch===familyClearEpoch()&&waterSharePrepared()&&snapshot.budget.restUntil<=Date.now())snapshot=readFamilySnapshot(true);
        if(!snapshot.ok || snapshot.epoch!==this._epoch || snapshot.epoch!==familyClearEpoch()){
            if(this._epoch!==familyClearEpoch())this.expireLocal();else this.storageFailed(snapshot.ok?'conflict':snapshot.reason);
            return false;
        }
        this._readReason='';
        this._storageUnsaved=!snapshot.persisted;
        if(this._large!==snapshot.state.large){this._large=snapshot.state.large;++this._layout;this.invalidate();}
        // The session marker is only consumed after the current read is known.
        const prepared=waterSharePrepared();
        if(!prepared){if(Object.keys(this._games).length)this.clearGames();this._view='prepare';}
        const seconds=Math.max(0,Math.ceil((snapshot.budget.restUntil-Date.now())/1000));
        this.data.restSeconds=seconds;
        if(seconds){
            if(this._view!=='rest'){this.invalidate();this._tools=false;this._confirm='';}
            this._view='rest';return false;
        }
        if(prepared){
            if(!this.game())this._games[this._current]=createWaterSession(this._current);
            if(this._view!=='play')this.invalidate();
            this._view='play';return true;
        }
        this._view='prepare';return false;
    },
    valid(e: Input) { return this.alive() && String(e.currentTarget.dataset.token) === String(this._session); },
    input(e: Input) {
        if(!this.valid(e))return false;
        const before=this._view,epoch=this._epoch,session=this._session;
        const allowed=this.permit();
        if(before!==this._view||epoch!==this._epoch||session!==this._session){this.render();return false;}
        const accepted=allowed&&this.valid(e)&&!this._rendering&&!this._fault;
        if(accepted)this._exitNotice='';
        return accepted;
    },
    onShow() {
        if(shownWaterPage!==this)shownWaterPage?.shortState();
        shownWaterPage=this;this._visible=true;++this._showGeneration;this._leaving=false;++this._leaveRequest;this.stopClock();this.invalidate();this._tools=false;this._about=false;this._confirm='';this._exitNotice='';
        if(this._epoch!==familyClearEpoch()){this.expireLocal();this.render();return;}
        this.permit();this.render();this.startClock();
    },
    onHide() {
        const settle=this.alive()&&this._view==='play'&&!!this.game();
        const epoch=this._epoch;
        this._visible=false;if(shownWaterPage===this)shownWaterPage=null;++this._showGeneration;++this._leaveRequest;this.stopClock();this.stopAck();++this._renderId;this._rendering=false;this.invalidate();
        if(settle&&epoch===familyClearEpoch()&&shownWaterPage===null)childBudget(false);
    },
    onUnload(){this.onHide();this.clearGames();},
    onResize(){if(!this.alive())return;++this._layout;this.invalidate();this._notice=['布局更新了，试倒已取消','正式水量保持不变'];if(this._view==='play'&&!this.checked())return;this.render();},
    onPageScroll() { if (!this.alive())
        return; this._rects = null; ++this._query; if (this._gesture) {
        this.invalidate();
        this._notice = ['没有倒水，正式水量保持不变'];
        this.render();
    }
    else
        this.measure(); },
    tick(generation?:number,epochToken?:number) {
        if(!this.shown()||this._leaving||(generation!==undefined&&generation!==this._showGeneration)||(epochToken!==undefined&&epochToken!==this._epoch))return;
        if(this._epoch!==familyClearEpoch()){this.expireLocal();this.render();return;}
        const before=this._view,epoch=this._epoch,rest=this.data.restSeconds,large=this._large,reason=this._readReason,unsaved=this._storageUnsaved;
        this.permit();
        if(before!==this._view||epoch!==this._epoch||rest!==this.data.restSeconds||large!==this._large||reason!==this._readReason||unsaved!==this._storageUnsaved)this.render();
    },
    retryRead(e:Input){
        if(!this.valid(e)||this._rendering||this._view!=='unavailable')return;
        this.permit();this.render();
    },
    projection() {
        const g = this.game(), l = waterDefinition(this._current)!;
        const broken = !!g && !waterSessionValid(g);
        const s = !broken && g ? g.state : createWaterSession(this._current).state;
        const r = this._preview && this._preview.revision === this._revision ? waterTransition(s, this._preview.action) : null;
        const lines: string[] = [];
        if (r?.ok && this._preview) {
            const a = this._preview.action, i = 'SAB'.indexOf(a[0]), j = 'SAB'.indexOf(a[2]);
            lines.push(`试倒：${WATER_NAMES[a[0]]}给${WATER_NAMES[a[2]]}${r.amount}格`);
            lines.push(j >= 0 ? `${WATER_NAMES[a[0]]}${s.v[i]}→${r.state.v[i]}，${WATER_NAMES[a[2]]}${s.v[j]}→${r.state.v[j]}` : `杯中${s.v[i]}→0，盒中0→${r.amount}`);
        }
        const ever = (id: WaterVariant) => !!this._games[id]?.ever;
        const completed = ['L1', 'L2', 'L3', 'L4', 'L5'].filter(id => ever(id as WaterVariant)).length + (ever('L6a') && ever('L6b') ? 1 : 0);
        const ledger = `桌上${s.v.reduce((a,b)=>a+b,0)}格，已交${s.d.reduce((a,b)=>a+b,0)}格，共${l.initial.reduce((a,b)=>a+b,0)}格`;
        const other = this._current==='L6a'?'L6b':'L6a';
        const otherName = other==='L6a'?'分完':'留四';
        const nextLabel = l.level===6 ? (ever('L6a')&&ever('L6b')?'再玩另一份委托':`试试${otherName}委托`) : `下一关：${WATER_LEVELS.find(x=>x.level===l.level+1)!.title}`;
        const actionHint = this._gesture ? `握住${WATER_NAMES[this._gesture.source]}，松手只会试倒` : this._selected ? `已选${WATER_NAMES[this._selected]}；点去处试倒` : l.level===1&&s.v.every((n,i)=>n===l.initial[i]) ? '先点水罐，再点杯子' : '点有水的容器，再点去处';
        const recoveryHint = !broken && !!g && (s.variant==='L5'||s.variant==='L6b') && s.d[0]===0 && s.d[1]===3 && oneCellDeadVolumes.has(s.v.join(',')) ? '照现在的分法量不出1格；可在“操作”里退回最近交付前。' : '';
        const comparisonText = !broken && l.level===6 && ever('L6a') && ever('L6b') ? '曾完成的两份对照：每份8格。分完交8、留0；留四交4、留4。' : '';

        return { ...this.dimensions(), vesselHeight:Math.max(...l.capacity)*12, view: this._view, token: this._session, tools: this._tools, about: this._about, numeric: this._numeric, busy: false, broken, level: l.level, title: l.title, task: l.task, rule: l.reserve ? '倒空或装满就停；不足保留量整次不倒' : '倒空或装满就停', total: `本份共${l.initial.reduce((a, b) => a + b, 0)}格`, selected: this._selected, dragging: !!this._gesture, solved: !broken && !!g && waterSolved(s), ever: !!g?.ever, completed, canUndo: !broken && !!g?.previous, canRecall: !broken && !!g?.deliveries.length, canConfirm: !!r?.ok && !broken, restSeconds: this.data.restSeconds, previewing: !!r?.ok, previewLines: lines,
            hasFormal: Object.keys(this._games).length>0, exitNotice: this._exitNotice, prepareNotice: this._prepareNotice, storageUnsaved: this._storageUnsaved, readIssue: this._readReason==='invalid'?'本机状态暂时无法确认。':this._readReason==='conflict'?'本机计时状态暂时无法确认。':'暂时无法读取本机状态。', actionHint, recoveryHint, comparisonText, nextLabel, commissionProgress: l.level===6?`分完：${ever('L6a')?'曾完成':'尚未完成'}；留四：${ever('L6b')?'曾完成':'尚未完成'}`:'', feedback: broken ? ['这份状态无法继续', '可在操作中重新摆本份'] : [...this._notice, ledger],
            vessels: ['S', 'A', 'B'].map((id, i) => ({ id, name: WATER_NAMES[id], amount: s.v[i], capacity: l.capacity[i], cup: `height:${l.capacity[i] * 12}px`, fill: `height:${s.v[i] * 12}px;display:${s.v[i] ? 'block' : 'none'}`, ghost: r?.ok ? `bottom:${r.state.v[i] * 12}px` : '', previewAmount:r?.ok?r.state.v[i]:s.v[i], reserve:i===0&&l.reserve?`bottom:${l.reserve*12}px`:'', selected: id === this._selected })),
            boxes: l.targets.map((need, k) => ({ id: 'PQ'[k], need, delivered: s.d[k], name: WATER_NAMES['PQ'[k]] })),
            levels: WATER_LEVELS.filter(x => x.id !== 'L6b').map(x => ({ id: x.id, title: `${x.level} ${x.title}`, status: x.level === 6 ? (ever('L6a') && ever('L6b') ? '两份曾完成' : '两份不同委托') : (ever(x.id) ? '本次曾完成' : this._games[x.id] ? '进度保留' : '尚未开始'), chosen: this._pending === x.id || (x.id === 'L6a' && this._pending === 'L6b') })),
            commission: l.level === 6, commissionName: this._current === 'L6b' ? '留四' : '分完', pendingName: waterDefinition(this._pending)!.title + (this._pending === 'L6a' ? ' · 分完' : this._pending === 'L6b' ? ' · 留四' : ''), confirmation: this._confirm,
            recallText: !broken && g?.deliveries.length ? `退回${WATER_NAMES['PQ'[g.state.d.findIndex((n, k) => n > 0 && g.deliveries[g.deliveries.length - 1].d[k] === 0)]] || '最近一盒'}交付前；之后的量取也会撤回。` : '还没有交付', metadata: WATER_METADATA };
    },
    render() {
        // A final point belongs to one render only; never transfer it to a new view.
        if (this._drop) {
            this.shortState();
            this._notice = ['没有倒水，正式水量保持不变'];
        }
        this.stopAck();
        const id = ++this._renderId, epoch = this._epoch, session = this._session,generation=this._showGeneration;
        this._rendering = true;
        let patch = this.projection();
        let attemptId = 0;
        const attempt = (fallback: boolean) => {
            if (id !== this._renderId)
                return;
            const serial = ++attemptId;
            const current = () => id === this._renderId && serial === attemptId && session === this._session && epoch === this._epoch && generation===this._showGeneration && this.shown()&&!this._leaving&&(patch.view==='expired'||epoch===familyClearEpoch());
            const abandon = () => { if (this._drop?.render === id) this.shortState(); };
            const recover = () => { if (!current()) { abandon(); return; } this.stopAck(); if (!fallback) {
                const hadGesture = !!this._gesture;
                this.shortState();
                if (hadGesture) this._notice = ['没有倒水，正式水量保持不变'];
                this._numeric = true;
                patch = this.projection();
                attempt(true);
            }
            else
                this.failedDisplay(); };
            const release = () => { if (!current()) { abandon(); return; } this.stopAck(); if(patch.view==='play'&&!patch.tools&&!this.checked())return; if(this._view!==patch.view || session!==this._session || epoch!==this._epoch||this._storageUnsaved!==patch.storageUnsaved){this.render();return;} this._rendering = false; this._fault = false;
                const drop = this._drop;
                if (drop) this.finishDrop(drop); else this.measure(); };
            const ack = () => { if (!current()) { abandon(); return; } try {
                this.setData({ busy: false }, release);
            }
            catch {
                recover();
            } };
            this._ack = setTimeout(recover, 1500);
            try {
                this.setData(fallback ? { ...patch, busy: true, numeric: true } : { ...patch, busy: true }, ack);
            }
            catch {
                recover();
            }
        };
        attempt(this._numeric);
    },
    failedDisplay() { this.stopAck(); ++this._renderId; this._fault = true; this._rendering = true; this.shortState(); try {
        wx.showToast({ title: '显示未更新，可点操作重试或退出', icon: 'none', duration: 2500 });
    }
    catch { /* input remains frozen */ } },
    prepare(e: Input) {
        if(this._fault&&this.alive()){this._numeric=true;this._tools=true;this.render();return;}
        if(!this.valid(e)||this._rendering)return;
        this.permit();
        if(this._view!=='prepare'||this.data.restSeconds>0){this.render();return;}
        if(!prepareWaterShare(this._epoch)){
            this._prepareNotice='尚未准备好，请重试开始量水。';this.permit();this.render();return;
        }
        this._prepareNotice='';this._exitNotice='';this.permit();this.render();
    },
    selectSource(id: string) { if(this._drop)this.shortState(); const s = this.game()!.state; if (!'SAB'.includes(id) || id.length !== 1)
        return; if (!s.v['SAB'.indexOf(id)]) {
        this._notice = ['这里没有水，先选有水的容器'];
        this.render();
        return;
    } this._selected = id; this._preview = null; ++this._session; this._notice = []; this.render(); },
    choose(e: Input) { if (!this.input(e) || this._tools || !waterSessionValid(this.game()!))
        return; const id = String(e.currentTarget.dataset.id); if (this._preview) {
        this._notice = ['先确认或取消这次试倒'];
        this.render();
        return;
    } if (!this._selected) {
        this.selectSource(id);
        return;
    } if (id === this._selected) {
        this.invalidate();
        this._notice = ['已取消选择，水还在原处'];
        this.render();
        return;
    } this.preview(this._selected + '>' + id); },
    preview(action: string) { if(this._drop)this.shortState(); const r = waterTransition(this.game()!.state, action); if (!r.ok) {
        this._notice = [waterReason(this.game()!.state, action, r.reason)];
        this.render();
        return;
    } this._preview = { action, revision: this._revision }; ++this._session; this._notice = ['试倒还没生效，确认后才移水']; this.render(); try {
        wx.pageScrollTo({ selector: '#waterPreview', duration: 150 });
    }
    catch { /* normal scrolling remains available */ } },
    commit() { const p = this._preview, g = this.game(); if (!p || !g || p.revision !== this._revision)
        return; const { session, result } = waterCommit(g, p.action); if (!result.ok) {
        this._notice = [waterReason(g.state, p.action, result.reason)];
        this._preview = null;
        this.render();
        return;
    } this._games[this._current] = session; this.invalidate(); this._notice = [`${WATER_NAMES[p.action[0]]}向${WATER_NAMES[p.action[2]]}${'PQ'.includes(p.action[2])?'交':'倒'}${result.amount}格`]; this.render(); },
    action(e: Input) {
        // Recovery and exit stay reachable even if the failed old view has an old token.
        if (this._fault && e.currentTarget.dataset.action === 'tools' && this.alive()) {
            this._numeric = true;
            this._tools = true;
            this.render();
            return;
        }
        if (!this.input(e))
            return;
        const a = String(e.currentTarget.dataset.action), g = this.game();
        if (!g)
            return;
        if (a === 'tools') {
            this.invalidate();
            this._tools = !this._tools;
            this._pending = this._current;
            this._confirm = '';
            this.render();
            return;
        }
        if (a === 'cancel') {
            this.invalidate();
            this._notice = ['已取消试倒，正式水量保持不变'];
            this.render();
            return;
        }
        if (a === 'confirm' && !this._tools) {
            this.commit();
            return;
        }
        if (a === 'undo' && !this._tools) {
            const next = waterUndo(g);
            if (next === g) {
                this._notice = ['还没有可撤回的一步'];
                this.render();
                return;
            }
            this._games[this._current] = next;
            this.invalidate();
            this._notice = ['已撤回这一步'];
            this.render();
            return;
        }
        if (a === 'about' && this._tools) {
            this._about = !this._about;
            this.render();
            return;
        }
        if (a === 'graphics' && this._tools) {
            this._numeric = false;
            this.invalidate();
            this._tools = false;
            this._notice = ['正在重试图形显示'];
            this.render();
            return;
        }
        if (a === 'recall' && this._tools && g.deliveries.length) {
            this._confirm = 'recall';
            this.render();
            return;
        }
        if (a === 'reset' && this._tools) {
            this._confirm = 'reset';
            this.render();
            return;
        }
        if (a === 'cancel-confirm' && this._tools) {
            this._confirm = '';
            this.render();
            return;
        }
        if (a === 'apply-confirm' && this._tools) {
            let event = '';
            if (this._confirm === 'recall') {
                const checkpoint=g.deliveries[g.deliveries.length-1];
                if(!checkpoint)return;
                const index=g.state.d.findIndex((n,k)=>n>0&&checkpoint.d[k]===0);
                this._games[this._current] = waterRecall(g);
                event=`已退回${WATER_NAMES['PQ'[index]]}交付前；之后的量取已撤回`;
            } else if (this._confirm === 'reset') {
                this._games[this._current] = { ...createWaterSession(this._current), ever: g.ever === true };
                event='已重新摆本份，交付回到开局';
            } else return;
            this.invalidate();
            this._confirm = '';
            this._tools = false;
            this._notice = [event];
            this.render();
            return;
        }
        if (a === 'switch' && this._tools) {
            this.change(this._pending);
            return;
        }
        if (a === 'next' && !this._tools && waterSolved(g.state)) {
            const l = waterDefinition(this._current)!;
            this.change(l.level < 6 ? WATER_LEVELS.find(x => x.level === l.level + 1)!.id : this._current === 'L6a' ? 'L6b' : 'L6a');
        }
    },
    chooseLevel(e: Input) { if (!this.input(e) || !this._tools)
        return; const id = String(e.currentTarget.dataset.id); if (!waterDefinition(id))
        return; this._pending = id as WaterVariant; this._confirm = ''; this.render(); },
    change(id: WaterVariant) { if (!waterDefinition(id))
        return; this.invalidate(); this._current = id; this._games[id] ??= createWaterSession(id); this._tools = false; this._confirm = ''; this._notice = []; this.render(); try {
        wx.pageScrollTo({ scrollTop: 0, duration: 0 });
    }
    catch { /* scroll manually */ } },
    measure(done?: (rects: Rect[]) => void) {
        if (!this.alive() || this._view !== 'play' || this._numeric || this._tools || this._rendering || (this._drop && !done))
            return;
        if(!this.checked())return;
        const query = ++this._query, session = this._session, layout = this._layout, epoch = this._epoch, revision = this._revision, generation=this._showGeneration, owner = done ? this._drop : null;
        const current=()=>this.alive()&&session===this._session&&layout===this._layout&&epoch===this._epoch&&revision===this._revision&&query===this._query&&generation===this._showGeneration&&!this._tools&&!this._numeric;
        const fallback=()=>{if(!current())return;this.invalidate();this._numeric=true;this._notice=['位置没有更新好，已切到数字工作台','点有水的容器，再点去处试倒'];this.render();};
        try {
            wx.createSelectorQuery().selectAll('.vessel-tap').boundingClientRect((values: unknown) => {
                if (!current()) {
                    if (owner && this._drop === owner && !this.currentDrop(owner)) this.shortState();
                    return;
                }
                const r = values as Rect[];
                if (!Array.isArray(r) || r.length !== 3 || r.some(x => !x || ![x.left, x.top, x.width, x.height].every(Number.isFinite) || x.width < 48 || x.height < 48)) {
                    fallback();
                    return;
                }
                this._rects = r;
                if (done)
                    done(r);
            }).exec();
        }
        catch {
            fallback();
        }
    },
    surfaceTouch(e: Input) { if(!this.valid(e))return; if ((this._gesture || this._preview || this._selected) && (e.touches?.length ?? 0) > 1)
        this.cancelDrag('多指操作已取消，水还在原处'); },
    touchStart(e: Input) { if(!this.valid(e))return; if ((e.touches?.length ?? 0) !== 1) {
        if (this._gesture)
            this.cancelDrag('多指操作已取消，水还在原处');
        return;
    } if(this._drop){this.cancelDrag('没有倒水，正式水量保持不变');return;}
        if (!this.input(e) || this._numeric || this._tools || this._preview || !waterSessionValid(this.game()!))
        return; const t = e.touches![0], source = String(e.currentTarget.dataset.id); if (!['S', 'A', 'B'].includes(source) || !Number.isFinite(t.clientX) || !Number.isFinite(t.clientY))
        return; if (!this.game()!.state.v['SAB'.indexOf(source)]) {
        this._notice = ['这里没有水，先选有水的容器'];
        this.render();
        return;
    } if (!this._rects) {
        this.measure();
        this._notice = ['位置正在更新，可用点按选择'];
        this.render();
        return;
    } this._selected = source; this._gesture = { id: t.identifier, source, session: this._session, layout: this._layout, revision: this._revision, x: t.clientX!, y: t.clientY!, moved: false, ending: false }; this._notice = []; this.render(); },
    touchMove(e: Input) { if(!this.valid(e))return; const g = this._gesture; if (!g)
        return; if ((e.touches?.length ?? 0) !== 1 || e.touches![0].identifier !== g.id) {
        this.cancelDrag('多指操作已取消，水还在原处');
        return;
    } if (!this.checked() || g.session !== this._session || g.layout !== this._layout || g.ending)
        return; const t = e.touches![0]; if (Number.isFinite(t.clientX) && Number.isFinite(t.clientY) && Math.hypot(t.clientX! - g.x, t.clientY! - g.y) >= 8)
        g.moved = true; },
    touchEnd(e: Input) {
        if (!this.valid(e)) return;
        const g = this._gesture;
        if (!g || g.ending) return;
        if (this._view !== 'play' || this._tools || this._fault || e.currentTarget.dataset.id !== g.source || g.session !== this._session || g.layout !== this._layout || g.revision !== this._revision || (e.touches?.length ?? 0) > 0) {
            this.cancelDrag('没有倒水，正式水量保持不变');
            return;
        }
        const t = e.changedTouches?.find(x => x.identifier === g.id);
        if (!t || !Number.isFinite(t.clientX) || !Number.isFinite(t.clientY)) {
            this.cancelDrag('没有倒水，正式水量保持不变');
            return;
        }
        const deadline = Date.now() + 1500;
        // Settle/authorize this physical end once, even when its own view release is pending.
        // Ordinary input() still refuses every busy button; continuation uses readonly checked().
        const view = this._view, epoch = this._epoch, session = this._session;
        const allowed = this.permit();
        if (view !== this._view || epoch !== this._epoch || session !== this._session || this._gesture !== g) {
            this.render();
            return;
        }
        if (!allowed || !this.valid(e) || this._fault || !waterSessionValid(this.game()!)) {
            this.cancelDrag('没有倒水，正式水量保持不变');
            return;
        }
        if (Date.now() >= deadline) { this.cancelDrag('位置没有及时更新，请用点按试倒'); return; }
        const drop: PendingDrop = { gesture: g, source: g.source, finger: g.id, x: t.clientX!, y: t.clientY!, session, revision: this._revision, layout: this._layout, epoch, generation: this._showGeneration, variant: this._current, game: this.game()!, render: this._renderId, deadline, measuring: false };
        this._drop = drop;
        g.ending = true;
        this._dropTimer = setTimeout(() => {
            if (this._drop !== drop) return;
            if (!this.shown()) { this.shortState(); return; }
            this.cancelDrag('位置没有及时更新，请用点按试倒');
        }, Math.max(0, deadline - Date.now()));
        if (!this._rendering) this.finishDrop(drop);
    },
    currentDrop(drop: PendingDrop) {
        return this._drop === drop && this._gesture === drop.gesture && this.alive() && this._view === 'play' && !this._tools && !this._fault && this._epoch === drop.epoch && this._showGeneration === drop.generation && this._session === drop.session && this._revision === drop.revision && this._layout === drop.layout && this._current === drop.variant && this.game() === drop.game && waterSessionValid(drop.game) && this._renderId === drop.render && drop.gesture.source === drop.source && drop.gesture.id === drop.finger;
    },
    finishDrop(drop: PendingDrop) {
        if (!this.currentDrop(drop)) {
            if (this._drop === drop) { this.shortState(); if (this.shown()) this.render(); }
            return;
        }
        if (Date.now() >= drop.deadline) { this.cancelDrag('位置没有及时更新，请用点按试倒'); return; }
        if (this._rendering || drop.measuring || !this.checked() || !this.currentDrop(drop)) return;
        if (Date.now() >= drop.deadline) { this.cancelDrag('位置没有及时更新，请用点按试倒'); return; }
        drop.measuring = true;
        this.measure(rects => {
            if (!this.currentDrop(drop)) return;
            if (Date.now() >= drop.deadline) { this.cancelDrag('位置没有及时更新，请用点按试倒'); return; }
            if (!this.checked() || !this.currentDrop(drop)) return;
            if (Date.now() >= drop.deadline) { this.cancelDrag('位置没有及时更新，请用点按试倒'); return; }
            // Consume before any projection, so duplicate/late callbacks cannot create another preview.
            this._drop = null;
            if (this._dropTimer !== null) clearTimeout(this._dropTimer);
            this._dropTimer = null;
            this._gesture = null;
            const target = rects.findIndex(r => drop.x >= r.left && drop.x < r.left + r.width && drop.y >= r.top && drop.y < r.top + r.height);
            const sourceRect = rects['SAB'.indexOf(drop.source)], g = drop.gesture;
            const gripTap = !g.moved && drop.x >= sourceRect.left && drop.x < sourceRect.left + sourceRect.width && drop.y >= sourceRect.top + sourceRect.height + WATER_GRIP.gap && drop.y < sourceRect.top + sourceRect.height + WATER_GRIP.gap + WATER_GRIP.height;
            if (gripTap || (!g.moved && target === 'SAB'.indexOf(drop.source))) { this.selectSource(drop.source); return; }
            if (target < 0 || target === 'SAB'.indexOf(drop.source)) { this.cancelDrag('没有倒水，可以重新试倒'); return; }
            this.preview(drop.source + '>' + 'SAB'[target]);
        });
    },
    cancelDrag(note = '已取消拖动，水还在原处') { this.invalidate(); this._notice = [note]; this.render(); },
    touchCancel(e: Input) {
        if(!this.valid(e))return;
        const g = this._gesture;
        if(!g || g.session!==this._session || g.layout!==this._layout || e.currentTarget.dataset.id!==g.source)return;
        if(e.changedTouches?.length && !e.changedTouches.some(t=>t.identifier===g.id))return;
        // Cancellation changes no water and must also interrupt an unacknowledged draw.
        if(!this.checked())return;
        if(this._gesture!==g)return;
        this.cancelDrag();
    },
    noop() { },
    home(e:Input) {
        if(!this.shown()||this._leaving)return;
        const token=String(e?.currentTarget?.dataset.token);
        if(token!==String(this._session)&&!(this._fault&&token===String(this.data.token)))return;
        const settle=this.alive()&&this._view==='play'&&!!this.game();
        const epoch=this._epoch,generation=this._showGeneration,request=++this._leaveRequest;
        this._exitNotice='';this._leaving=true;this.stopClock();this.stopAck();++this._renderId;this.invalidate();
        if(settle&&epoch===familyClearEpoch())childBudget(false);
        try{wx.reLaunch({url:'/pages/family-home/family-home',fail:()=>this.exitFailed(request,epoch,generation)});}catch{this.exitFailed(request,epoch,generation);}
    },
    exitFailed(request:number,epoch:number,generation:number){
        if(!this.shown()||!this._leaving||request!==this._leaveRequest||generation!==this._showGeneration||epoch!==this._epoch)return;
        this._leaving=false;
        if(epoch!==familyClearEpoch()){this.expireLocal();this._exitNotice='未退出，本次会话已结束，可以再点“退出”重试';this.render();return;}
        this.invalidate();this.permit();this._exitNotice='未退出，可以再点“退出”重试';this.render();this.startClock();
    },
});
