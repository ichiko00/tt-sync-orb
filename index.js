import { executeSlashCommandsWithOptions } from '../../../slash-commands.js';

function mount() {
    if (document.getElementById('tt-sync-orb')) return;
    const key = 'tt-sync-orb.position.v2';
    const clamp = (n, max = 1) => Math.max(0, Math.min(max, n));
    let position = { x: 0.12, y: 0.58, edge: '' };
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (Number.isFinite(saved?.x) && Number.isFinite(saved.y) && ['', 'left', 'right'].includes(saved.edge)) {
            position = { x: clamp(saved.x), y: clamp(saved.y), edge: saved.edge };
        } else {
            const old = JSON.parse(localStorage.getItem('tt-sync-orb.position.v1'));
            if (typeof old?.right === 'boolean' && Number.isFinite(old.height)) {
                position = { x: old.right ? 1 : 0, y: clamp(old.height), edge: old.right ? 'right' : 'left' };
            }
        }
    } catch { /* Storage may be unavailable. */ }

    const button = document.createElement('button');
    button.id = 'tt-sync-orb';
    button.type = 'button';
    button.title = '打开 TT 同步面板 · 拖到边缘可收起';
    button.setAttribute('aria-label', '打开 TT 同步面板');
    button.innerHTML = '<span class="fa-solid fa-arrows-rotate" aria-hidden="true"></span>';
    document.body.append(button);

    let drag;
    const viewport = window.visualViewport;
    function bounds() {
        const style = getComputedStyle(button);
        const inset = side => parseFloat(style.getPropertyValue('--tt-orb-' + side)) || 0;
        return {
            left: (viewport?.offsetLeft || 0) + inset('left'),
            top: (viewport?.offsetTop || 0) + inset('top'),
            width: Math.max(0, (viewport?.width ?? window.innerWidth) - inset('left') - inset('right') - button.offsetWidth),
            height: Math.max(0, (viewport?.height ?? window.innerHeight) - inset('top') - inset('bottom') - button.offsetHeight),
        };
    }
    function place(x, y) {
        button.style.left = x + 'px';
        button.style.top = y + 'px';
    }
    function restore() {
        if (drag) return;
        button.dataset.edge = position.edge;
        const b = bounds();
        place(b.left + position.x * b.width, b.top + position.y * b.height);
    }
    restore();
    window.addEventListener('resize', restore);
    viewport?.addEventListener('resize', restore);
    viewport?.addEventListener('scroll', restore);

    let suppressClick = false;
    button.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0) return;
        suppressClick = false;
        const rect = button.getBoundingClientRect();
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: rect.left, top: rect.top };
        button.setPointerCapture(e.pointerId);
    });
    function move(e) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!suppressClick && Math.hypot(dx, dy) < 6) return;
        suppressClick = true;
        button.dataset.edge = '';
        const b = bounds();
        place(b.left + clamp(drag.left + dx - b.left, b.width), b.top + clamp(drag.top + dy - b.top, b.height));
    }
    button.addEventListener('pointermove', e => {
        if (drag?.id === e.pointerId) move(e);
    });
    button.addEventListener('pointerup', e => {
        if (drag?.id !== e.pointerId) return;
        move(e);
        if (suppressClick) {
            const b = bounds();
            const x = parseFloat(button.style.left) - b.left;
            const y = parseFloat(button.style.top) - b.top;
            const edge = x <= 10 ? 'left' : b.width - x <= 10 ? 'right' : '';
            position = { x: edge === 'left' ? 0 : edge === 'right' ? 1 : x / (b.width || 1), y: y / (b.height || 1), edge };
            try { localStorage.setItem(key, JSON.stringify(position)); } catch { /* Session only. */ }
        }
        drag = null;
        restore();
    });
    button.addEventListener('lostpointercapture', () => {
        if (drag) { drag = null; restore(); }
    });

    let opening = false;
    button.addEventListener('click', async e => {
        if ((suppressClick && e.detail !== 0) || opening) return;
        opening = true;
        try {
            const result = await executeSlashCommandsWithOptions('/syncpanel');
            if (result?.isError) throw new Error(result.errorMessage);
        } catch (error) {
            console.warn('[TT 同步悬浮球]', error);
            window.toastr?.error('打开同步面板失败，请检查 TT 是否支持 /syncpanel。');
        } finally {
            opening = false;
        }
    });
}

mount();
