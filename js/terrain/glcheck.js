// Почему карта осталась без WebGL: причина для /map?debug и /map?speed. На телефоне консоли нет, поэтому её видно
// на странице. Ничего никуда не отправляет. Подробно: docs/glcheck.md.

let reason = '';
/** Запоминает первую причину отказа ландшафта; stage — на каком шаге. */
export function glFailed(stage, err, gl = null) {
  reason ||= `${stage}: ${String((err && err.message) || err || 'без объяснения')}${gl?.isContextLost() ? ' (видеокарта отключилась)' : ''}`;
}
export const glReason = () => reason;

/** Что браузер отвечает на просьбу о WebGL. Холсты пробные, свои, и сразу освобождаются. */
export function probeGL(make = () => document.createElement('canvas')) {
  const one = (kind) => {
    const c = make(); let why = '';
    c.addEventListener('webglcontextcreationerror', (e) => { why = e.statusMessage || ''; });
    let gl = null;
    try { gl = c.getContext(kind); } catch (e) { why = e.message; }
    if (!gl) return { ok: false, why };
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const r = { ok: true, gpu: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return r;
  };
  return { gl2: one('webgl2'), gl1: one('webgl') };
}

/** Те же ответы строками отчёта. */
export function probeText({ gl2, gl1 }) {
  const line = (name, r) => `${name}: ${r.ok ? `есть (${r.gpu}, текстуры до ${r.maxTex})` : `нет${r.why ? ` (${r.why})` : ''}`}`;
  return [line('WebGL2', gl2), line('WebGL1', gl1)];
}
