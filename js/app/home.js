// Where the game lives, and what kind of window this is. Decided once, before anything loads.
export const HOME = 'https://lifedge-apps.github.io/tamarack-lake/';
export const STORE = ''; // address of the small online shelf that carries saved games between devices. Empty: the game does without it
const ua = navigator.userAgent, q = (s) => { try { return !!window.matchMedia?.(s).matches; } catch { return false; } }, has = (k) => new RegExp('[?&]' + k + '\\b').test(location.search);
export const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname); // on a developer's own computer
export const INSIDE = (() => { try { return window.top !== window; } catch { return true; } })(); // shown inside another site
export const OWN = !INSIDE && (location.href.startsWith(HOME) || LOCAL); // a page of its own, at its own address
export const APPLE = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const SAFARI = /AppleWebKit/.test(ua) && !/Chrom|Android/.test(ua); // Safari, and every browser on an iPhone or iPad
export const APP = navigator.standalone === true || q('(display-mode: standalone)') || q('(display-mode: fullscreen) and (pointer: coarse)') || q('(display-mode: minimal-ui)') || (LOCAL && has('app')); // opened from the home screen or the dock
export const WEEK = OWN && SAFARI && !APP; // Safari clears what a site has stored after seven days without a visit. An app on the home screen is spared
export const GUEST = !APP && (APPLE ? !/Safari\//.test(ua) || /FBA[NV]|Instagram|GSA\/|Line\/|MicroMessenger|Snapchat|TikTok|musical_ly|LinkedInApp|Pinterest/.test(ua) : /Android/.test(ua) && /; wv\)|FBA[NV]|Instagram|MicroMessenger|Snapchat/.test(ua)); // a window that belongs to another app, a chat for example. It cannot put anything on the home screen
export const BASE = new URL('../../', import.meta.url).href;
export const HERE = LOCAL ? BASE : HOME; // where links to the game point
