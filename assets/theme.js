/* themes: 8 presets + custom primary colour */
(function () {
  const THEMES = [
    { id: 'plum', name: 'بنفسجي ملكي', p: '#452449', a: '#F5C518', bg: '#FBF4E6', sa: '#F0E5D1', ink: '#2B1A2E', mu: '#7A6478' },
    { id: 'caramel', name: 'كراميل دافئ', p: '#5B3A24', a: '#E9A73C', bg: '#FDF7ED', sa: '#F0E2CE', ink: '#2E2118', mu: '#8A7461' },
    { id: 'green', name: 'أخضر حديقة', p: '#17513F', a: '#7FD1A8', bg: '#F6FAF3', sa: '#E2EEDC', ink: '#16302A', mu: '#6E8A7C' },
    { id: 'navy', name: 'أزرق بحري', p: '#1B3A5C', a: '#6FC3E8', bg: '#F4F8FC', sa: '#DEE8F2', ink: '#1A283A', mu: '#6C7E92' },
    { id: 'teal', name: 'تركواز', p: '#0E4A52', a: '#7FD8D0', bg: '#F3FAFA', sa: '#DCEEEC', ink: '#122C30', mu: '#688486' },
    { id: 'brick', name: 'طوبي', p: '#7A2B2B', a: '#F0B03C', bg: '#FDF6F2', sa: '#F2E2D8', ink: '#361C1C', mu: '#967068' },
    { id: 'rose', name: 'وردي', p: '#6E2A46', a: '#F5A8BE', bg: '#FDF6F9', sa: '#F2E2EA', ink: '#3A1A28', mu: '#966E80' },
    { id: 'charcoal', name: 'فحمي', p: '#26262B', a: '#D9C9A3', bg: '#F8F7F3', sa: '#E8E6DE', ink: '#222226', mu: '#807E84' }
  ];

  function hex2rgb(h) {
    h = String(h || '').replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgb2hex(c) {
    return '#' + c.map(function (v) {
      const s = Math.max(0, Math.min(255, Math.round(v))).toString(16);
      return s.length === 1 ? '0' + s : s;
    }).join('');
  }
  function mix(a, b, t) {
    const x = hex2rgb(a), y = hex2rgb(b);
    return rgb2hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
  }
  const lighten = (c, t) => mix(c, '#ffffff', t);
  const darken = (c, t) => mix(c, '#000000', t);

  function luma(c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }

  function palette(themeId, customHex) {
    const t = THEMES.filter(function (x) { return x.id === themeId; })[0] || THEMES[0];
    let p = t.p, deep = darken(t.p, .22), bg = t.bg, sa = t.sa, ink = t.ink, mu = t.mu, a = t.a;
    const c = customHex ? hex2rgb(customHex) : null;
    // the theme always owns the page surfaces; a brand colour may only tint them.
    // near-black / near-white brand colours are unusable as a primary, so they are ignored.
    if (c && luma(c) > 0.07 && luma(c) < 0.93) {
      p = rgb2hex(c);
      deep = darken(p, .28);
      bg = mix(p, t.bg, .07);
      sa = mix(p, t.sa, .13);
      a = t.a;
    }
    return {
      primary: p, deep: deep, accent: a, accentSoft: lighten(a, .55),
      bg: bg, sand: sa, ink: ink, muted: mu
    };
  }

  function apply(themeId, customHex) {
    const v = palette(themeId, customHex);
    const r = document.documentElement.style;
    r.setProperty('--primary', v.primary);
    r.setProperty('--deep', v.deep);
    r.setProperty('--accent', v.accent);
    r.setProperty('--accent-soft', v.accentSoft);
    r.setProperty('--bg', v.bg);
    r.setProperty('--sand', v.sand);
    r.setProperty('--ink', v.ink);
    r.setProperty('--muted', v.muted);
    return v;
  }

  window.THEME = { list: THEMES, apply: apply, palette: palette, lighten: lighten, darken: darken, mix: mix, hex2rgb: hex2rgb };
})();
