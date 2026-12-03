import { executeSlashCommandsWithOptions } from '../../../slash-commands.js';

function mount() {
    if (document.getElementById('tt-sync-orb-track')) return;
    const key = 'tt-sync-orb.position.v1';
    let position = { right: false, height: 0.58 };
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (typeof saved?.right === 'boolean' && Number.isFinite(saved.height)) {
            position = { right: saved.right, height: Math.max(0, Math.min(1, saved.height)) };
        }
    } catch { /* Storage may be unavailable. */ }
    const track = document.createElement('div');
    track.id = 'tt-sync-orb-track';
    const button = document.createElement('button');
    button.id = 'tt-sync-orb';
    button.type = 'button';
    button.title = '打开 TT 同步面板 · 拖动可移位';
    button.setAttribute('aria-label', '打开 TT 同步面板');
    button.innerHTML = '<span class="fa-solid fa-arrows-rotate" aria-hidden="true"></span>';
    track.append(button);
    document.body.append(track);

    const maxX = () => Math.max(0, track.clientWidth - button.offsetWidth);
    const maxY = () => Math.max(0, track.clientHeight - button.offsetHeight);
    function dock() {
        button.style.left = (position.right ? maxX() : 0) + 'px';
        button.style.top = Math.round(position.height * maxY()) + 'px';
    }
    dock();
    new ResizeObserver(dock).observe(track);
    let drag;
    let suppressClick = false;
    button.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0) return;
        suppressClick = false;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: button.offsetLeft, top: button.offsetTop };
        button.setPointerCapture(e.pointerId);
    });
    button.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!suppressClick && Math.hypot(dx, dy) < 6) return;
        suppressClick = true;
        button.style.left = Math.max(0, Math.min(maxX(), drag.left + dx)) + 'px';
        button.style.top = Math.max(0, Math.min(maxY(), drag.top + dy)) + 'px';
    });
    button.addEventListener('pointerup', e => {
        if (drag?.id !== e.pointerId) return;
        if (suppressClick) {
            position = { right: button.offsetLeft > maxX() / 2, height: button.offsetTop / (maxY() || 1) };
            try { localStorage.setItem(key, JSON.stringify(position)); } catch { /* Session only. */ }
        }
        drag = null;
        dock();
    });
    button.addEventListener('lostpointercapture', () => {
        if (drag) { drag = null; dock(); }
    });
    let opening = false;
    button.addEventListener('click', async e => {
        if (suppressClick && e.detail !== 0 || opening) return;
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
