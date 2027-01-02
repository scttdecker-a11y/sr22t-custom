// The SR22T breaker panel as an app on the MSFS 2024 tablet (EFB). Bundled by build-efb.mjs with Microsoft's EFB library.
// The tablet cannot operate the airplane's circuits itself: a click only writes a request, the MFD does the switching (module 49).
import { App, AppView, AppBootMode, AppSuspendMode, Efb } from '@microsoft/msfs-efb-api';
import { FSComponent } from '@microsoft/msfs-sdk';
import { PANEL } from 'sr22t-panel';          // the breaker table of module 27, inserted by the build
import CSS from './breakers-app.css';

const WORD = 30, RESET_ALL = 900, FACE = { w: 1000, h: 700 };
const read = (n) => Number(SimVar.GetSimVarValue('L:SR22T_CB_' + n, 'number')) || 0;
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e; };

/** The panel itself, kept apart from the tablet's classes so it can be tested in a browser. */
export class BreakerPanel {
    constructor(root) {
        this.root = root;
        this.caps = [];
        this.queue = [];          // clicks waiting for the MFD to take the one before
        this.beat = NaN; this.beatAt = 0; this.asked = 0; this.size = '';
        this.seq = Math.floor(Math.random() * 9000);   // a reopened panel must not repeat the last request's number
        const face = this.face = el('div', 'cbp-face', root);
        PANEL.forEach((column) => {
            const col = el('div', 'cbp-col', face);
            column.forEach(([bus, rows]) => {
                const group = el('div', 'cbp-bus', col);
                el('div', 'cbp-busname', group, bus);
                rows.forEach(([name, amps]) => {
                    const i = this.caps.length, row = el('div', 'cbp-row', group);
                    const cap = el('div', 'cbp-cap', row);
                    el('div', 'cbp-collar', cap);
                    el('div', 'cbp-button', cap, amps === null ? '' : String(amps));
                    el('div', 'cbp-name', row, name);
                    row.addEventListener('click', () => this.click(i + 1));
                    this.caps.push({ row, state: '' });
                });
            });
        });
        const foot = el('div', 'cbp-foot', face);
        this.status = el('div', 'cbp-status', foot, '');
        el('div', 'cbp-reset', foot, 'Reset all').addEventListener('click', () => this.click(RESET_ALL));
        this.timer = setInterval(() => this.update(), 100);
        this.update();
    }

    click(request) { if (this.live) { this.queue.push(request); this.update(); } }

    update() {
        const now = Date.now(), beat = read('BEAT');
        if (beat !== this.beat) { this.live = this.beat === this.beat && beat > 0; this.beat = beat; this.beatAt = now; }
        if (now - this.beatAt > 3000 || read('COUNT') !== this.caps.length) this.live = false;
        // A request stays in the variable until the MFD has taken it, so quick clicks are sent one by one.
        if (!this.live) this.queue = [];
        else if (this.queue.length && !read('REQ') && now - this.asked > 250) { this.asked = now; this.seq = this.seq % 9000 + 1; SimVar.SetSimVarValue('L:SR22T_CB_REQ', 'number', this.seq * 1000 + this.queue.shift()); }
        const bits = (n) => [read(n + 0), read(n + 1)], has = (w, i) => (w[Math.floor(i / WORD)] & (1 << (i % WORD))) !== 0;
        const P = bits('P'), D = bits('D'), F = bits('F');
        let pulled = 0;
        this.caps.forEach((c, i) => {
            const s = !this.live ? '' : has(P, i) ? 'pulled' : has(F, i) ? 'stuck' : has(D, i) ? 'dead' : '';
            if (s === 'pulled') pulled++;
            if (s !== c.state) { c.state = s; c.row.className = 'cbp-row ' + s; }
        });
        const text = !this.live ? 'Waiting for the SR22T G6 Custom\u2019s MFD. This panel works only in that airplane.' : (pulled ? pulled + ' pulled' : 'All in') + '. Click a breaker to pull or reset it. Grey name: its bus has no power.';
        if (this.status.textContent !== text) this.status.textContent = text;
        this.root.classList.toggle('off', !this.live);
        this.fit();
    }

    /** Scales the fixed-size panel to whatever size the tablet window has. */
    fit() {
        const w = this.root.clientWidth, h = this.root.clientHeight, size = w + 'x' + h;
        if (!w || !h || size === this.size) return;
        this.size = size;
        const k = Math.min(w / FACE.w, h / FACE.h);
        this.face.style.transform = 'translate(' + ((w - FACE.w * k) / 2).toFixed(1) + 'px,' + ((h - FACE.h * k) / 2).toFixed(1) + 'px) scale(' + k.toFixed(4) + ')';
    }

    destroy() { clearInterval(this.timer); this.queue = []; this.live = false; }
}

class BreakersView extends AppView {
    constructor(props) { super(props); this.root = FSComponent.createRef(); }
    render() { return FSComponent.buildComponent('div', { ref: this.root, class: 'cbp-root' }); }
    onAfterRender(node) {
        super.onAfterRender(node);
        this.panel = new BreakerPanel(this.root.instance);
    }
    destroy() { if (this.panel) { this.panel.destroy(); this.panel = null; } super.destroy(); }
}

class Sr22tBreakersApp extends App {
    constructor() { super(); this.BootMode = AppBootMode.COLD; this.SuspendMode = AppSuspendMode.SLEEP; }
    get name() { return 'SR22T Breakers'; }
    get internalName() { return 'Sr22tBreakersApp'; }
    get icon() { return 'coui://html_ui/efb_ui/efb_apps/SR22TBreakers/icon.svg'; }
    async install() {
        const style = document.createElement('style');
        style.textContent = CSS;
        document.head.appendChild(style);
    }
    render() { return FSComponent.buildComponent(BreakersView, { bus: this.bus }); }
}

Efb.use(Sr22tBreakersApp);
