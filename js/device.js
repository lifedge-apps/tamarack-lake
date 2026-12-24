// What kind of machine this is, decided once before anything loads.
const q = (s) => { try { return !!window.matchMedia?.(s).matches; } catch { return false; } }, ask = (k) => new RegExp('[?&]' + k + '\\b').test(location.search);
export const PHONE = ask('touch') || q('(pointer: coarse)') || (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
export const LIGHT = PHONE && !ask('full'); // half-size pictures: half the download, a quarter of the memory
export const CARD = LIGHT ? 'vec2(2048.0,1024.0)' : 'vec2(4096.0,2048.0)'; // size of the sheet of leaf pictures: the shaders pick their own mip level
