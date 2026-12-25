// Sound for Tamarack Lake: one AudioEngine owns the context, the mix, the living soundscape and the score.
// Plain ES module, no dependencies. Nothing here throws at the caller: a missing file or a refused context just means silence.
//
//   bank files   every MP3 holds many sounds back to back. A marker click near the start cancels decoder delay, and loops
//                carry their own run-in and run-out, so they close exactly in every browser.
//   levels       BANKS stores the measured loudness of each sound. SOUND says how loud it should be, so balance lives in one table.
//   directions   angles are radians in the x/z plane, direction = (cos a, sin a). windDir points where the wind is going.

// name -> [start s, length s, loudness dB, peak dB] (l = loops, s = one-shots with variations). Written by the asset build.
const BANKS = /*BANKS*/{fire:{sr:44100,l:{fire_loop:[0.22,14.5,-21.1,-1],fire_small_loop:[14.89,12.4,-25.5,-1],boil_loop:[36.22635,8.7,-23.4,-1],sizzle_loop:[45.09635,6,-21.8,-1],lantern_loop:[51.26635,5,-24,-14.3]},s:{ember_pop:[[27.4,0.249,-23.3,-3],[27.6991,0.249,-23.3,-3],[27.9979,0.254,-22,-3],[28.3023,0.192,-25.1,-3],[28.5441,0.202,-24.5,-3]],match_strike:[[28.7963,1.085,-11.6,-3]],ferro_strike:[[29.9312,0.549,-15.6,-3],[30.5304,0.551,-14.2,-3],[31.131,0.58,-14.2,-3]],ignite:[[31.7612,1.586,-12.9,-3]],extinguish_hiss:[[33.3969,2.72,-10.9,-3]],lantern_light:[[56.3764,1.203,-16.3,-4]],fire_log:[[57.6293,1.362,-17.4,-4.3]]}},
  wood:{sr:44100,s:{chop:[[0.16,0.454,-17.2,-3],[0.6637,0.459,-17.1,-3],[1.173,0.438,-17.6,-3],[1.6606,0.459,-17.1,-3]],chop_final:[[2.1692,0.644,-16.6,-3]],tree_crack:[[2.8633,2.913,-14.9,-3]],tree_fall:[[5.8265,5.249,-14.4,-3]],log_thud:[[11.1252,0.609,-18.5,-3],[11.7844,0.66,-20.3,-3]],branch_snap:[[12.4947,0.194,-21.8,-3],[12.739,0.198,-19.8,-3],[12.9873,0.203,-20.7,-3],[13.2398,0.182,-19.6,-3]],hammer:[[13.4719,0.448,-16.7,-3],[13.97,0.433,-16.2,-3]],craft_wood:[[14.4527,1.474,-18.1,-3]],pick_wood:[[15.9765,0.441,-17.2,-3],[16.4674,0.448,-17.5,-3]],drop_soft:[[16.9655,0.275,-19.7,-5],[17.2902,0.268,-20.2,-3.6]],door_creak:[[17.6082,2.504,-13.1,-3],[20.1623,2.361,-12.6,-3]],crate_open:[[22.5735,1.14,-18.5,-3]],snare_snap:[[23.7631,0.814,-14.4,-3]],trunk_creak:[[24.6271,1.868,-20.3,-3],[26.5447,2.561,-14.6,-3.5],[29.156,1.824,-17.2,-7.9]]}},
  water:{sr:44100,l:{amb_creek:[0.22,18,-22.5,-6.8],amb_cascade:[18.39,13,-21.4,-7.4],amb_lap:[31.56,24,-24.8,-9.3],amb_waves:[55.73,20,-20.9,-7.8],reel_click_loop:[85.65907,2,-21.3,-1],line_tension_loop:[87.82907,4,-22.7,-10.5]},s:{wavelet:[[75.84,1.352,-25.1,-6],[77.2416,2.947,-20.5,-6],[80.2389,1.972,-17.4,-6],[82.2606,1.7,-21.8,-6]],cast_whoosh:[[84.0107,1.538,-11.4,-3]],bobber_plop:[[91.9391,0.224,-18.5,-3],[92.2135,0.223,-19.2,-3]],splash_small:[[92.487,0.523,-16.1,-3],[93.0602,0.715,-16,-3],[93.8253,0.679,-20.4,-3]],splash_big:[[94.5543,1.989,-17.9,-3]],fish_flop:[[96.5931,0.988,-17.9,-3],[97.6307,0.986,-19.7,-3]],fill_water:[[98.6671,2.658,-16,-3]],paddle:[[101.3755,1.581,-16.8,-3],[103.0063,1.627,-14,-3],[104.6828,1.545,-16.1,-3]],canoe_scrape:[[106.2777,1.716,-14.5,-3]],stone_skip:[[108.044,1.756,-21.6,-3]],beaver_slap:[[109.8498,1.894,-20.5,-3]],plane_land_water:[[111.7942,5.168,-17.4,-3]]}},
  hands:{sr:44100,s:{pick_plant:[[0.16,0.531,-16.2,-5.4],[0.7408,0.406,-16,-3],[1.1971,0.394,-16.7,-5]],pick_stone:[[1.6411,0.256,-19.9,-1.5],[1.9475,0.256,-18.2,-1.9]],pick_metal:[[2.2539,0.286,-22.2,-12.2],[2.5903,0.486,-20.4,-8.5]],drink:[[3.126,1.679,-20.5,-5.5],[4.8552,1.897,-21.3,-6.2]],eat:[[6.8026,0.793,-20.2,-1.5],[7.6454,1.476,-22.1,-1.5]],zip:[[9.1709,0.777,-21.5,-12.3],[9.9983,0.67,-21.5,-12.2]],cloth:[[10.7185,0.76,-20.6,-7],[11.5282,0.722,-22.5,-5.5],[12.2998,0.777,-22.3,-1.5]],craft_cord:[[13.1268,1.282,-18.6,-9.7]],knife_cut:[[14.4592,0.308,-16.6,-8.1],[14.8169,0.251,-16.2,-5.7]],flashlight_click:[[15.1176,0.098,-23.8,-2.4]],map_open:[[15.2652,1.059,-16.4,-4.5]],map_close:[[16.3739,1.554,-21.1,-1.5]],page:[[17.9776,0.679,-19.8,-1.5],[18.707,0.541,-17.8,-5.2],[19.2977,0.528,-19.7,-6.1]],breath_cold:[[19.8761,1.882,-21.5,-12],[21.8077,1.356,-21.6,-11.1]],heartbeat:[[23.2138,0.538,-15.9,-3]],shiver:[[23.802,1.585,-20.8,-4.1]],hurt:[[25.4367,0.757,-21.3,-5.6],[26.2437,0.743,-21.7,-4.7]],ui_hover:[[27.0363,0.041,-33.5,-10.5]],ui_click:[[27.1273,0.189,-27,-11.7]],ui_open:[[27.3666,0.476,-24.1,-9]],ui_close:[[27.893,0.565,-25.6,-12]],ui_error:[[28.5081,0.403,-27.5,-14.3]],ui_save:[[28.9609,0.923,-30.5,-14.4]],ui_craft:[[29.9341,0.793,-24.1,-9]]}},
  plane:{sr:32000,l:{plane_loop:[0.22,6,-21.1,-6.8]}},
  weather:{sr:32000,l:{amb_rain_light:[0.22,19,-21.3,-1.1],amb_rain_heavy:[19.39,17,-19.5,-7.5],amb_rain_lake:[36.56,11,-20.4,-3.2],amb_rain_roof:[47.73,15,-24.3,-1],roof_drip_loop:[63.66,17.5,-30.8,-1.1],amb_wind_low:[81.33,17,-24.7,-9.9],amb_wind_conifer:[98.5,19,-22.5,-10.4],amb_leaf_dense:[117.67,14,-21.9,-0.6],amb_leaf_sparse:[131.84,16,-27.1,-0.6],wind_cabin_loop:[148.01,15,-25.5,-10.8]},s:{drip:[[62.84,0.087,-25.1,-3],[62.9767,0.046,-26.4,-3],[63.0723,0.046,-24.9,-2.9],[63.1685,0.067,-25.7,-3.2],[63.2851,0.046,-23.2,-3.1],[63.3811,0.044,-24.3,-3],[63.4752,0.075,-22.9,-2.9]],gust_howl:[[163.12,6.777,-12.9,-6.3],[169.9472,5.442,-12.4,-6.1]]}},
  steps:{sr:44100,s:{step_needles:[[0.16,0.448,-20.8,-6.2],[5.3619,0.46,-20.6,-7.2],[10.6974,0.455,-20.6,-6.4],[15.8556,0.454,-19.7,-4.4],[21.0876,0.456,-19.9,-6.2],[26.3646,0.442,-19.9,-6.6]],step_leaves:[[0.6581,0.448,-15.1,-1.5],[5.8715,0.434,-15.2,-1.5],[11.2028,0.454,-15.1,-1.5],[16.359,0.459,-15.6,-1.5],[21.5935,0.475,-15.5,-1.5],[26.8566,0.404,-16.1,-1.5]],step_moss:[[1.1562,0.414,-23.4,-7.5],[6.3558,0.414,-23.5,-7.5],[11.7069,0.411,-22.6,-8],[16.8682,0.411,-23,-7.6],[22.1187,0.411,-25.3,-8.2],[27.3107,0.413,-24,-7.4]],step_mud:[[1.6198,0.44,-18.2,-8.6],[6.8198,0.426,-17.2,-6.2],[12.1681,0.391,-19.3,-5.9],[17.3293,0.403,-18.4,-6.7],[22.5794,0.428,-18.4,-5],[27.7733,0.405,-17.1,-4.9]],step_sand:[[2.11,0.369,-16.1,-7.4],[7.2955,0.392,-17,-3.7],[12.6086,0.374,-16.3,-5.5],[17.7826,0.416,-16.3,-5.3],[23.0572,0.397,-16.5,-5.9],[28.228,0.363,-17,-6.7]],step_gravel:[[2.5292,0.515,-15.9,-4],[7.737,0.511,-15.3,-4],[13.0328,0.511,-16.7,-3.1],[18.249,0.509,-15.9,-4.6],[23.504,0.505,-17.2,-4.4],[28.6413,0.515,-15.9,-3.2]],step_rock:[[3.0943,0.299,-20.5,-2.9],[8.2978,0.314,-20.5,-3.4],[13.5937,0.257,-20.4,-2.7],[18.8084,0.298,-20.9,-1.5],[24.059,0.225,-21,-1.5],[29.2066,0.302,-20.9,-1.5]],step_grass:[[3.4431,0.438,-18.6,-7.1],[8.6618,0.444,-19.7,-6.4],[13.9004,0.441,-19.7,-7],[19.156,0.443,-19.2,-7],[24.3343,0.435,-19.9,-5],[29.5588,0.433,-19.4,-6.8]],step_wood:[[3.9311,0.303,-21,-5.6],[9.1555,0.394,-20.8,-7.1],[14.3917,0.328,-19.8,-6.4],[19.6489,0.303,-20.2,-3.5],[24.8194,0.394,-20.3,-6],[30.0416,0.304,-20.3,-5.8]],step_shallow:[[4.2843,0.477,-16,-1.5],[9.5999,0.482,-13.9,-1.7],[14.7696,0.478,-18,-4],[20.0017,0.48,-15.2,-2],[25.2638,0.491,-15.7,-1.5],[30.3953,0.489,-17.3,-1.5]],step_snow:[[4.8117,0.5,-17.8,-2.8],[10.1322,0.515,-16.1,-4.2],[15.2979,0.508,-16.2,-3.7],[20.5317,0.506,-17.3,-1.8],[25.8045,0.51,-17.2,-2.7],[30.934,0.501,-18.1,-4.5]],step_wet:[[31.4854,0.217,-21.9,-7],[31.7522,0.218,-21.2,-9.4],[32.0207,0.22,-19.7,-8.1]]}},
  mammals:{sr:32000,s:{wolf_howl:[[0.16,7.544,-7.3,-3],[7.7541,2.784,-6.9,-3],[10.588,8.44,-8.1,-3]],wolf_chorus:[[19.0778,11.743,-12.3,-4]],wolf_growl:[[30.8708,2.626,-15.1,-3]],wolf_snarl:[[33.547,1.201,-11.6,-3.1]],bear_huff:[[34.7977,0.908,-14,-3],[35.7557,1.726,-9.4,-3.1]],bear_growl:[[37.532,3.041,-12.5,-3],[40.6232,3.995,-10,-3]],bear_roar:[[44.668,5.236,-10,-3]],deer_snort:[[49.9538,0.636,-12.8,-3.8],[50.6395,0.341,-12.5,-3.6]],fox_bark:[[51.0304,0.812,-12.5,-3.1],[51.8923,0.693,-10.7,-3]],squirrel:[[52.6355,3.066,-18.1,-5.1],[55.7514,3.261,-17,-4.6]],hare_rustle:[[59.062,1.033,-22.6,-6.1]],rustle:[[60.1454,0.842,-21.1,-5.3],[61.0369,1.282,-21.5,-5.4],[62.3688,1.052,-19.7,-5.1]],wing_flap:[[63.4713,1.277,-18.3,-5],[64.7979,1.672,-16.6,-6.1]]}},
  fowl:{sr:32000,s:{loon_tremolo:[[0.16,5.09,-9.4,-3],[5.2998,2.8,-10.3,-3],[8.1498,2.161,-10.1,-3]],loon_wail:[[10.3608,4.589,-10.7,-4],[15,5.485,-9.1,-4]],goose_honk:[[20.5354,0.712,-14.9,-4.2],[21.2975,0.744,-13.9,-4.2]],goose_single:[[22.0916,0.3,-16.4,-5.2],[22.4413,0.281,-14.9,-5],[22.7724,0.325,-17,-5.1],[23.1473,0.278,-14.5,-5],[23.4756,0.333,-17,-5.2]],mallard:[[23.8581,1.807,-12.2,-4]],raven:[[25.7153,3.101,-12.6,-4],[28.8659,2.083,-10.7,-4],[30.9994,1.52,-13.8,-4.1]],eagle:[[32.5696,2.245,-8.8,-4]],kingfisher:[[34.8642,0.968,-13.3,-4],[35.8818,1.449,-13.5,-4.1]],owl:[[37.3806,4.136,-9.1,-4],[41.5666,4.047,-9.2,-4]],grouse:[[45.6637,10.528,-19.1,-3]]}},
  birds:{sr:44100,s:{b_chickadee:[[0.16,1.586,-8.9,-4],[1.7958,1.56,-8.7,-4],[3.4056,1.515,-11.2,-4],[4.9701,1.38,-13.1,-4]],b_nuthatch:[[6.3998,2.47,-7.6,-4],[8.9193,3.09,-7.4,-4]],b_creeper:[[12.0591,1.891,-8,-4],[13.9997,1.875,-5.9,-4]],b_kinglet:[[15.9251,1.909,-6.9,-4],[17.8837,2.209,-5.9,-4]],b_junco:[[20.1426,1.628,-14.2,-4],[21.8203,1.704,-14.2,-4]],b_siskin:[[23.5741,3.994,-11.2,-4],[27.6178,1.591,-9.5,-4]],b_peek:[[29.2587,0.364,-12.6,-4],[29.6732,0.378,-9.1,-4]],b_rattle:[[30.1009,2.494,-10.5,-4]],b_drum:[[32.6454,1.606,-17,-4],[34.301,1.61,-17.2,-4]],cricket:[[35.9613,0.131,-10.5,-6],[36.1424,0.097,-11.6,-6],[36.2889,0.166,-10.4,-6]]}},
  thunder:{sr:32000,s:{thunder_near:[[0.16,17.802,-11.7,-1]],thunder_far:[[18.0121,29.655,-14.3,-1],[47.7174,25.155,-12.7,-1]],thunder_crack:[[72.9229,1.614,-14,-0.7],[74.5867,1.614,-16.9,-0.9]]}},
  music_piano:{sr:32000,s:{p38:[[0.16,5.999,-14.7,-3]],p42:[[6.209,6.003,-13.9,-3]],p46:[[12.2618,6.013,-13.7,-3]],p50:[[18.3243,6.017,-12.5,-3]],p54:[[24.391,5.623,-12,-3]],p58:[[30.0643,5.213,-12,-3]],p62:[[35.3274,4.843,-11.3,-3]],p66:[[40.2202,4.498,-10.7,-3]],p70:[[44.7678,4.196,-11.1,-3]],p74:[[49.0136,3.888,-10.5,-3]],p78:[[52.9512,3.608,-9.4,-2.9]],p82:[[56.609,3.339,-8.7,-3.1]],p86:[[59.9984,3.089,-8.5,-3]]}},
  music_strings:{sr:32000,l:{s38:[0.22,8,-21.2,-9.2],s45:[8.39,8,-21.4,-9.1],s52:[16.56,8,-20.6,-8.3],s59:[24.73,8,-20.4,-8],s66:[32.9,8,-20.1,-9.9]}},
  wild:{sr:32000,l:{heli_loop:[0.22,4,-19.9,-3],frogs_loop:[4.39,9.6,-21.5,-6.1],cicada_loop:[14.16,7,-20,-6.2]},s:{saw:[[21.27,0.704,-14.4,-2.4],[22.0244,0.704,-14.5,-2.7],[22.7789,0.705,-15.3,-2.4]],cockatoo:[[23.5334,0.768,-10.6,-3.9],[24.3514,0.61,-10.2,-4],[25.0115,0.887,-10.4,-4.1]],kookaburra:[[25.9486,6.237,-14.8,-4],[32.2358,4.464,-13.6,-4]]}}}/*END*/;

export const AUDIO_FILES = Object.keys(BANKS).map((b) => `assets/audio/${b}.mp3`);

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, lin = (d) => Math.pow(10, d / 20), TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bump = (h, c, w) => { let d = Math.abs(h - c); if (d > 12) d = 24 - d; return Math.exp(-(d * d) / (w * w)); };
const warned = new Set(), warn = (k, ...a) => { if (!warned.has(k)) { warned.add(k); console.warn('[audio]', k, ...a); } };

// Loudness at the reference distance, reference distance, furthest audible distance, random pitch spread, reverb send
const SOUND = {
  fire_loop: [-27, 2, 48, 0, .5], fire_small_loop: [-31, 1.5, 28, 0, .4], ember_pop: [-32, 2, 40, .16], fire_log: [-28, 2, 45, .06], match_strike: [-28, 1, 20, .03], ferro_strike: [-26, 1, 40, .05], ignite: [-24, 1.5, 40, .03],
  extinguish_hiss: [-23, 1.5, 60, .04], boil_loop: [-38, 1.2, 14, 0, .3], sizzle_loop: [-37, 1.2, 14, 0, .3], lantern_loop: [-46, .8, 7, 0, .2], lantern_light: [-29, 1, 20, .03],
  chop: [-20, 2.5, 260, .05, 1.3], chop_final: [-18, 2.5, 280, .04, 1.4], tree_crack: [-17, 6, 420, .05, 1.4], tree_fall: [-13, 9, 700, .04, 1.4], log_thud: [-20, 3, 180, .06], branch_snap: [-25, 2.5, 140, .08, 1.3], hammer: [-22, 2, 240, .04, 1.2],
  craft_wood: [-29, 1.5, 40, .04], pick_wood: [-30, 1.5, 40, .07], drop_soft: [-31, 1.5, 40, .07], door_creak: [-29, 2, 45, .05], crate_open: [-27, 1.5, 40, .03], snare_snap: [-24, 3, 120, .04], trunk_creak: [-37, 5, 90, .12, 1.2],
  wavelet: [-39, 4, 60, .12], cast_whoosh: [-28, 1.5, 40, .06], reel_click_loop: [-36, 1, 25], line_tension_loop: [-38, 1, 20], bobber_plop: [-31, 4, 80, .06], splash_small: [-28, 4, 110, .1], splash_big: [-19, 5, 260, .05, 1.2],
  fish_flop: [-27, 2, 45, .07], fill_water: [-28, 1.5, 30, .03], paddle: [-29, 2, 80, .05], canoe_scrape: [-26, 2, 90, .05], stone_skip: [-27, 4, 130, .05], beaver_slap: [-20, 8, 520, .05, 1.5], plane_land_water: [-16, 18, 1300, .02, 1.2],
  pick_plant: [-32, 1.5, 30, .07], pick_stone: [-32, 1.5, 30, .06], pick_metal: [-32, 1.5, 30, .05], drink: [-30, 1, 20, .04], eat: [-30, 1, 20, .05], zip: [-32, 1, 20, .04], cloth: [-34, 1, 20, .07], craft_cord: [-31, 1, 20, .04], knife_cut: [-32, 1, 20, .06],
  flashlight_click: [-35, 1, 15, .02], map_open: [-31, 1, 15, .03], map_close: [-32, 1, 15, .03], page: [-33, 1, 15, .05], breath_cold: [-37, 1, 15, .05], heartbeat: [-33, 1, 10], shiver: [-34, 1, 15, .05], hurt: [-26, 1, 30, .04],
  plane_loop: [-20, 45, 3200, 0, .6], heli_loop: [-17, 30, 2600, 0, .6], saw: [-23, 2.5, 200, .05, 1.2], cockatoo: [-20, 15, 700, .07, 1.4], kookaburra: [-21, 15, 800, .04, 1.5], drip: [-41, 2, 26, .2], roof_drip_loop: [-39, 2.5, 28], wind_cabin_loop: [-37, 2, 20], gust_howl: [-36, 8, 90, .1],
  wolf_howl: [-20, 22, 2200, .05, 1.6], wolf_chorus: [-21, 26, 2600, .03, 1.7], wolf_growl: [-20, 3.5, 100, .06], wolf_snarl: [-15, 3.5, 140, .06], bear_huff: [-20, 4, 140, .06], bear_growl: [-17, 5, 240, .05], bear_roar: [-12, 7, 700, .04, 1.3],
  deer_snort: [-19, 7, 300, .06, 1.3], fox_bark: [-22, 8, 480, .05, 1.4], squirrel: [-27, 7, 140, .04, 1.1], hare_rustle: [-35, 2.5, 45, .08], rustle: [-35, 3, 65, .08], wing_flap: [-26, 4, 150, .06],
  loon_tremolo: [-21, 26, 2000, .02, 1.8], loon_wail: [-21, 26, 2200, .02, 1.5], goose_honk: [-23, 22, 1200, .06, 1.2], goose_single: [-23, 22, 1200, .08, 1.2], mallard: [-25, 9, 340, .04, 1.2], raven: [-23, 17, 900, .05, 1.4], eagle: [-24, 18, 800, .03, 1.4], kingfisher: [-25, 11, 300, .04, 1.2],
  owl: [-25, 22, 1200, .02, 1.6], grouse: [-24, 17, 600, .04, 1.2],
  b_chickadee: [-26, 6, 130, .03, 1.1], b_nuthatch: [-27, 6, 160, .04, 1.1], b_creeper: [-31, 6, 80, .02], b_kinglet: [-32, 5, 70, .02], b_junco: [-28, 6, 120, .03], b_siskin: [-29, 7, 130, .03], b_peek: [-27, 7, 160, .03, 1.1], b_rattle: [-26, 8, 240, .03, 1.2], b_drum: [-25, 9, 300, .06, 1.4], cricket: [-43, 4, 55, .01, .6],
  thunder_near: [-9, 1, 9e9], thunder_far: [-17, 1, 9e9], thunder_crack: [-9, 1, 9e9],
  ui_hover: [-45], ui_click: [-37], ui_open: [-37], ui_close: [-38], ui_error: [-35], ui_save: [-35], ui_craft: [-33],
};
const STEP = { needles: -38, leaves: -33, moss: -41, mud: -35, sand: -37, gravel: -31, rock: -35, grass: -36, wood: -31, shallow: -31, snow: -33, wet: -41 }; // walking pace
const ALIAS = { dirt: 'needles', soil: 'needles', bark: 'wood', log: 'wood', water: 'shallow', ice: 'snow', stone: 'rock', pebble: 'gravel', cobble: 'gravel' };
const FIRST = ['hands', 'steps', 'weather', 'water', 'wood', 'fire', 'birds', 'fowl', 'music_piano', 'music_strings', 'mammals', 'thunder', 'plane', 'wild'];

const SAYS = { // captions: text, seconds before the same line may appear again
  loon_wail: ['Loon wails across the lake', 40], loon_tremolo: ['Loon calls across the lake', 40], wolf_howl: ['Wolf howls', 10], wolf_chorus: ['Wolves howl', 20], wolf_growl: ['Wolf growls', 5], wolf_snarl: ['Wolf snarls', 5],
  bear_huff: ['Bear huffs', 6], bear_growl: ['Bear growls', 6], bear_roar: ['Bear roars', 6], deer_snort: ['Deer snorts an alarm', 8], fox_bark: ['Fox barks', 15], squirrel: ['Squirrel scolds', 60], owl: ['Owl hoots', 40], grouse: ['Grouse drums', 60],
  raven: ['Raven croaks', 60], eagle: ['Eagle calls', 60], beaver_slap: ['Beaver slaps its tail', 15], snare_snap: ['A snare snaps shut', 5], tree_crack: ['The trunk cracks', 5], tree_fall: ['Tree falls', 5], plane_loop: ['Aircraft engine', 45], heli_loop: ['A helicopter', 45], cockatoo: ['Cockatoos screech', 60], kookaburra: ['A kookaburra laughs', 60], plane_land_water: ['Aircraft lands on the lake', 30],
  hare_rustle: ['Something small rustles', 20], rustle: ['Something rustles', 20], extinguish_hiss: ['Fire hisses out', 6], b_chickadee: ['Chickadees call', 180], b_nuthatch: ['Nuthatch calls', 240], b_drum: ['Woodpecker drums', 120], mallard: ['Ducks quack', 90], kingfisher: ['Kingfisher rattles', 120], wing_flap: ['Wings beat', 12], heartbeat: ['Heart pounds', 60],
};
const HOT_SAYS = { wolf_howl: ['A dingo howls', 12], wolf_chorus: ['Dingoes howl', 20], wolf_growl: ['A dingo growls', 5], wolf_snarl: ['A dingo snarls', 5], raven: ['Crows call', 60], goose_honk: ['Magpie geese call', 40], bear_growl: ['A deep growl', 5], bear_huff: ['A hiss, close by', 5] };
const FAR_NAMES = new Set(['heli_loop', 'kookaburra', 'cockatoo', 'wolf_howl', 'wolf_chorus', 'plane_loop', 'fox_bark', 'owl', 'bear_roar', 'tree_fall']);

const ENV = { hour: 8.6, day: 1, wind: .16, windDir: .6, rain: 0, snow: 0, thunder: 0, shelter: 0, canopy: .6, conifer: .7, shore: null, creek: null, cascade: null, underwater: false, tempC: 8, indoorFire: false, hot: false, birds: 1, sampleTree: null, gust: null, lake: null };

// Birds and beasts that sound on their own. r = bouts a minute in ideal conditions, c = how that varies over [dawn, morning, midday, dusk, night]
const LIFE = [
  { n: 'b_chickadee', r: 1.2, c: [1, .9, .55, .45, 0], hab: (e) => .35 + .65 * e.canopy, bout: [1, 3], gap: [4, 11], d: [9, 46] },
  { n: 'b_nuthatch', r: .65, c: [.6, 1, .5, .25, 0], hab: (e) => e.canopy * (.3 + .7 * e.conifer), bout: [1, 3], gap: [3, 9], d: [10, 60] },
  { n: 'b_kinglet', r: .6, c: [.8, 1, .6, .25, 0], hab: (e) => e.canopy * e.conifer, bout: [1, 3], gap: [3, 8], d: [7, 28] },
  { n: 'b_junco', r: .36, c: [1, .6, .2, .4, 0], hab: () => 1, bout: [1, 3], gap: [5, 10], d: [10, 45] },
  { n: 'b_siskin', r: .24, c: [.5, 1, .5, .1, 0], hab: (e) => e.conifer, bout: [1, 2], gap: [4, 9], d: [14, 50] },
  { n: 'b_creeper', r: .18, c: [.6, 1, .2, 0, 0], hab: (e) => e.canopy, bout: [1, 2], gap: [7, 13], d: [8, 30] },
  { n: 'b_peek', r: .36, c: [.5, 1, .6, .2, 0], hab: (e) => e.canopy, bout: [1, 4], gap: [1.2, 5], d: [14, 60] },
  { n: 'b_rattle', r: .09, c: [.5, 1, .5, .1, 0], hab: (e) => e.canopy, bout: [1, 1], d: [20, 80] },
  { n: 'b_drum', r: .165, c: [.8, 1, .25, 0, 0], hab: (e) => e.canopy, bout: [1, 3], gap: [7, 16], d: [35, 130] },
  { n: 'squirrel', r: .3, c: [.4, 1, .6, .35, 0], hab: (e) => e.canopy * (.3 + .7 * e.conifer), bout: [1, 2], gap: [5, 14], d: [14, 55] },
  { n: 'raven', r: .3, c: [.6, 1, .7, .5, 0], hab: () => 1, bout: [1, 3], gap: [4, 12], d: [70, 320], up: 25, tough: 1 },
  { n: 'grouse', r: .075, c: [1, .5, .1, .5, .05], hab: (e) => e.canopy, bout: [1, 1], d: [40, 130], up: -99 },
  { n: 'eagle', r: .045, c: [.2, 1, .8, .1, 0], hab: () => 1, bout: [1, 1], d: [120, 420], up: 40, shore: 260 },
  { n: 'kingfisher', r: .21, c: [.4, 1, .7, .4, 0], hab: () => 1, bout: [1, 2], gap: [8, 20], d: [30, 130], shore: 70 },
  { n: 'mallard', r: .15, c: [1, .4, .2, 1, .12], hab: () => 1, bout: [1, 2], gap: [6, 20], d: [60, 200], shore: 90, lake: 1 },
  { n: 'owl', r: .195, c: [.15, 0, 0, .1, 1], hab: (e) => .3 + .7 * e.canopy, bout: [1, 4], gap: [16, 34], d: [70, 260] },
  { n: 'fox_bark', r: .033, c: [.2, 0, 0, .2, 1], hab: () => 1, bout: [2, 4], gap: [3, 7], d: [130, 380], up: -99 },
];
const hourCurve = (h, c) => { // early October in northern Michigan: sunrise about 7:45, sunset about 19:15
  const day = smooth(7.3, 8.1, h) * (1 - smooth(18.9, 19.6, h)); return c[0] * bump(h, 7.75, .75) + day * (c[1] * bump(h, 9.4, 2.2) + c[2] * bump(h, 13.6, 3.6)) + c[3] * bump(h, 18.8, .95) + c[4] * (1 - smooth(5.8, 7.1, h) + smooth(19.8, 20.8, h));
};
const isNight = (h) => clamp(1 - smooth(6.2, 7.4, h) + smooth(19.3, 20.6, h));

// ---- reverbs: generated impulse responses, unit energy, shared by every context at the same rate -----------------------------------
const IRS = {};
function impulse(ctx, kind) {
  const sr = ctx.sampleRate, key = kind + sr; if (IRS[key]) return IRS[key];
  const P = { forest: { s: 1.2, rt: 1.1, hi: 5200, lo: 1500, hp: 170, on: .03, early: 26, es: .13, el: .5 }, lake: { s: 2.3, rt: 2.1, hi: 2300, lo: 900, hp: 120, on: .3, late: [[.34, .06, .9], [.61, .09, .75], [.98, .12, .55], [1.46, .15, .34]] },
    cabin: { s: .5, rt: .36, hi: 6500, lo: 2200, hp: 110, on: .003, early: 14, es: .028, el: 1 }, hall: { s: 4.6, rt: 4.2, hi: 6200, lo: 1300, hp: 210, on: .05, pre: .024 } }[kind];
  let seed = kind.length * 7919 + 17; const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const n = Math.round(P.s * sr), buf = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const x = buf.getChannelData(ch), k = 6.9 / P.rt, pre = Math.round((P.pre || 0) * sr); let l1 = 0, l2 = 0, h1 = 0, prev = 0;
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sr, fc = P.lo + (P.hi - P.lo) * Math.exp(-t * 3.2 / P.rt), a = 1 - Math.exp(-TAU * fc / sr); let e = Math.exp(-k * t) * Math.min(1, t / P.on);
      if (P.late) { e *= .3; for (const [c, w, g] of P.late) { const q = (t - c * (ch ? 1.035 : 1)) / w; e += g * Math.exp(-q * q); } }
      l1 += a * ((R() * 2 - 1) * e - l1); l2 += a * (l1 - l2); h1 = (1 - TAU * P.hp / sr) * (h1 + l2 - prev); prev = l2; x[i] = h1;
    }
    let E = 0; for (let i = 0; i < n; i++) E += x[i] * x[i]; const g = 1 / Math.sqrt(E); for (let i = 0; i < n; i++) x[i] *= g;
    if (P.early) for (let j = 0; j < P.early; j++) { const at = Math.round((.004 + P.es * Math.pow(R(), .8)) * sr), a = P.el * (.4 + .6 * R()) * (R() < .5 ? -1 : 1) / Math.sqrt(P.early), w = Math.round(sr * (.00012 + .0003 * R())); for (let i = 0; i < w; i++) x[at + i] += a * Math.sin(Math.PI * (i + .5) / w) / Math.sqrt(w); }
    let F = 0; for (let i = 0; i < n; i++) F += x[i] * x[i]; const f = 1 / Math.sqrt(F); for (let i = 0; i < n; i++) x[i] *= f;
  }
  return (IRS[key] = buf);
}

const spot = (p) => { if (!p) return null; const q = Array.isArray(p) || ArrayBuffer.isView(p) ? [p[0], p[1], p[2]] : [p.x, p.y, p.z]; return q.every(Number.isFinite) ? q : null; }; // accepts [x,y,z] or {x,y,z}; anything broken plays at the player instead
const glide = (p, v, now, tc = .08) => { if (p._v !== undefined && Math.abs(p._v - v) <= 1e-6 + Math.abs(v) * .003) return; p._v = v; p.setTargetAtTime(v, now, tc); };
const lowpass = (c, f = 20000) => { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = -3; b.frequency.value = Math.min(f, c.sampleRate * .45); return b; };
const gainNode = (c, v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };

// ---- a looping layer of the soundscape: starts when it is needed, frees its nodes once it has been silent for a while ----------------
class Bed {
  constructor(eng, name, o = {}) { this.e = eng; this.name = name; this.o = o; this.src = null; this.quiet = 0; }
  start(pos) {
    const e = this.e, c = e.ctx, s = e._seg(this.name); if (!s) return false; const o = this.o;
    const src = c.createBufferSource(); src.buffer = s.buf; src.loop = true; src.loopStart = s.t; src.loopEnd = s.t + s.d; src.playbackRate.value = (o.rate || 1) * (.975 + .05 * e.rnd());
    this.g = gainNode(c, 0); this.f = lowpass(c); src.connect(this.g); this.g.connect(this.f); this.lin = lin(s.k);
    if (pos) { this.n = e._chain({ pos, ref: o.ref, max: o.max, wet: o.wet || 0, bus: 'ambience', eq: !o.hrtf }); this.f.connect(this.n.g); } else if (o.out) this.f.connect(o.out); else if (o.pan && c.createStereoPanner) { this.sp = c.createStereoPanner(); this.sp.pan.value = o.pan; this.f.connect(this.sp); this.sp.connect(e.bus.ambience.in); } else this.f.connect(e.bus.ambience.in);
    src.start(c.currentTime, s.t + e.rnd() * s.d); this.src = src; this.quiet = 0; return true;
  }
  set(level, lp = 18000, pos = null, tc = .45) {
    const e = this.e, now = e.ctx.currentTime; if (!(level > 1.2e-4)) { if (this.src) { glide(this.g.gain, 0, now, tc); if ((this.quiet += e.h) > 4) this.free(); } return; }
    this.quiet = 0; if (!this.src && !this.start(pos)) return; if (pos && this.n) this.n.pos = pos; glide(this.g.gain, level / this.lin, now, tc); glide(this.f.frequency, Math.min(lp, e.ctx.sampleRate * .45), now, tc);
  }
  free() { if (!this.src) return; try { this.src.stop(); } catch (_) { /* already stopped */ } this.src.disconnect(); this.g.disconnect(); this.f.disconnect(); this.sp?.disconnect(); if (this.n) this.e._drop(this.n); this.src = this.n = this.sp = null; }
}

export class AudioEngine {
  constructor(o = {}) { // options are for the test page only: { context, random, banks }
    this.ctx = o.context || null; this.offline = !!o.context; this.rnd = o.random || Math.random; this.onCaption = null;
    this.banks = o.banks || {}; if (!o.banks) for (const n in BANKS) this.banks[n] = { name: n, sr: BANKS[n].sr, buf: null, shift: 0, job: null };
    this.where = {}; for (const n in BANKS) { const b = BANKS[n]; for (const k in b.l || {}) this.where[k] = { b: this.banks[n], loop: true, v: [b.l[k]] }; for (const k in b.s || {}) this.where[k] = { b: this.banks[n], loop: false, v: b.s[k] }; }
    this.bytes = new Map(); this.vol = { master: 1, ambience: 1, effects: 1, music: 1 }; this.paused = false; this.menu = false; this.mood = 'none';
    this.env = { ...ENV }; this.L = { x: 0, y: 1.6, z: 0, fx: 0, fy: 0, fz: -1, ux: 0, uy: 1, uz: 0 };
    this.t = 0; this.h = .05; this.acc = 0; this.chains = new Set(); this.loops = new Set(); this.queue = []; this.movers = []; this.last = {}; this.said = {}; this.hrtf = 0; this.voices = 0; this.foot = 1; this.soak = 0; this.gusts = []; this.lastUpdate = -1e9;
    if (this.ctx) this._build();
  }

  get ready() { return !!this.ctx && (this.offline || this.ctx.state === 'running'); }

  // ---- files ------------------------------------------------------------------------------------------------------------------------
  // fetchBytes(url) -> Promise<ArrayBuffer>; onProgress(fraction 0..1, file). Resolves when the bytes are here; decoding carries on in the background.
  async load(fetchBytes, onProgress) {
    const todo = FIRST.filter((n) => this.banks[n]), total = todo.length || 1; let done = 0;
    const work = async () => { while (todo.length) { const n = todo.shift(), url = `assets/audio/${n}.mp3`; try { const b = await fetchBytes(url); if (!b || !b.byteLength) throw new Error('no data'); this.bytes.set(n, b); } catch (e) { warn(`${url} is missing, its sounds stay silent`, e?.message || e); } done++; try { onProgress?.(done / total, url); } catch (_) { /* the caller's own problem */ } } };
    await Promise.all([work(), work(), work(), work()]); this._decodeAll(); return this;
  }
  async _decodeAll() { const q = FIRST.slice(), w = async () => { while (q.length) await this._decode(q.shift()); }; await Promise.all([w(), w()]); this.decoded = true; }
  _decode(n) {
    const b = this.banks[n]; if (!b || b.buf) return Promise.resolve(b); if (b.job) return b.job; const bytes = this.bytes.get(n); if (!bytes) return Promise.resolve(null);
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, at = (sr) => new Promise((ok, no) => { const c = new OC(1, 1, sr), p = c.decodeAudioData(bytes.slice(0), ok, no); p?.then?.(ok, no); });
    return (b.job = (async () => {
      let buf = null; for (const sr of [b.sr, 44100, 48000]) { try { buf = await at(sr); break; } catch (_) { /* try the next rate */ } }
      if (!buf) { warn(`${n}.mp3 could not be decoded`); return null; }
      const x = buf.getChannelData(0), m = Math.min(x.length, Math.round(.155 * buf.sampleRate)); let at0 = 0, pk = 0; for (let i = 0; i < m; i++) { const a = Math.abs(x[i]); if (a > pk) { pk = a; at0 = i; } }
      b.shift = pk > .2 ? at0 / buf.sampleRate - .05 : 0;
      const L = BANKS[n].l || {}, sr = buf.sampleRate, w = Math.round(.014 * sr); // blend each loop's last moments into its own run-in, so the seam is exact whatever the codec did
      for (const k in L) { const s = Math.round((L[k][0] + b.shift) * sr), e = s + Math.round(L[k][1] * sr); for (let i = 1; i <= w; i++) { const q = .5 + .5 * Math.cos(Math.PI * (i - 1) / w); if (s - i >= 0 && e - i < x.length) x[e - i] += (x[s - i] - x[e - i]) * q; } }
      b.buf = buf; this.bytes.delete(n); return b;
    })());
  }
  // one variation of a sound, never the same twice in a row; null (and a decode request) while its bank is not ready
  _seg(name) {
    const w = this.where[name]; if (!w) { warn(`unknown sound "${name}"`); return null; } if (!w.b.buf) { this._decode(w.b.name); return null; }
    let i = 0; const n = w.v.length; if (n > 1) { i = Math.floor(this.rnd() * n); if (i === this.last[name]) i = (i + 1 + Math.floor(this.rnd() * (n - 1))) % n; this.last[name] = i; }
    const v = w.v[i]; const sr = w.b.buf.sampleRate; return { buf: w.b.buf, t: Math.round((v[0] + w.b.shift) * sr) / sr, d: v[1], k: v[2], p: v[3], loop: w.loop, i };
  }

  // ---- context and mix --------------------------------------------------------------------------------------------------------------
  async unlock() { // call from a click or key press; resolves to true once sound is running, false if the browser refuses
    try {
      if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* newer iPhones: play like a film, whatever the silent switch says */ } this.ctx = new AC({ latencyHint: 'interactive' }); this._build(); }
      if (this.ctx.state !== 'running') await Promise.race([this.ctx.resume(), new Promise((r) => setTimeout(r, 1500))]);
    } catch (e) { warn('the browser refused to start sound', e?.message || e); }
    if (this.ready) this.awake = true; return this.ready;
  }
  _build() {
    const c = this.ctx, now = c.currentTime;
    const knee = c.createWaveShaper(), curve = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = i / 2048 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); } knee.curve = curve; knee.connect(c.destination);
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .2; const trim = gainNode(c, lin(-2.75)); lim.connect(trim); trim.connect(knee); this.lim = lim; // the trim undoes the compressor's built-in make-up gain
    this.master = gainNode(c); this.master.connect(lim); this.worldGain = gainNode(c); this.worldLP = lowpass(c); this.worldLP.connect(this.worldGain); this.worldGain.connect(this.master);
    const wetSum = gainNode(c); this.rv = {}; for (const k of ['forest', 'lake', 'cabin']) { const i = gainNode(c, 0), v = c.createConvolver(); v.normalize = false; v.buffer = impulse(c, k); wetSum.connect(i); i.connect(v); v.connect(this.worldLP); this.rv[k] = i; }
    this.bus = {}; for (const k of ['ambience', 'effects']) { const i = gainNode(c), w = gainNode(c); i.connect(this.worldLP); w.connect(wetSum); this.bus[k] = { in: i, wet: w, lift: k === 'ambience' ? 1.4 : 1.12 }; }
    const m = gainNode(c); m.connect(this.master); this.bus.music = { in: m, wet: null }; const u = gainNode(c); u.connect(this.master); this.bus.ui = { in: u, wet: null };
    this.zones = [0, 1, 2, 3].map((i) => { const p = this._panner(false), a = i * TAU / 4 + .4; p.connect(this.bus.ambience.in); return { p, a, con: new Bed(this, 'amb_wind_conifer', { out: p }), dense: new Bed(this, 'amb_leaf_dense', { out: p }), dry: new Bed(this, 'amb_leaf_sparse', { out: p }) }; });
    const pair = (n, w, o = {}) => [new Bed(this, n, { pan: -w, ...o }), new Bed(this, n, { pan: w, ...o })];
    this.beds = { low: pair('amb_wind_low', .7), light: pair('amb_rain_light', .8), heavy: pair('amb_rain_heavy', .8), roof: pair('amb_rain_roof', .6), cabin: pair('wind_cabin_loop', .4), cicada: pair('cicada_loop', .75), frogs: pair('frogs_loop', .6), drips: [new Bed(this, 'roof_drip_loop', { pan: .25 })], hearth: [new Bed(this, 'fire_small_loop', { pan: -.2 })],
      lap: [0, 1].map(() => new Bed(this, 'amb_lap', { ref: 5, max: 150, wet: .3 })), waves: [0, 1].map(() => new Bed(this, 'amb_waves', { ref: 6, max: 240, wet: .3, rate: .96 })), rainLake: [new Bed(this, 'amb_rain_lake', { ref: 8, max: 160 })],
      creek: [new Bed(this, 'amb_creek', { ref: 3, max: 75, wet: .35, hrtf: true })], cascade: [new Bed(this, 'amb_cascade', { ref: 6, max: 260, wet: .4, hrtf: true })] };
    this.life = LIFE.map((s) => ({ s, x: this.rnd() })); this.crickets = [];
    const pre = this._panner(true); pre.connect(this.master); setTimeout(() => pre.disconnect(), 3000); // makes the browser load its head-related filters before the first howl needs them
    this.score = new Score(this); this._mix(now, .01); if (this.mood !== 'none') this.score.set(this.mood);
    if (!this.offline) {
      this.timer = setInterval(() => this._tick(), 200);
      document.addEventListener('visibilitychange', () => { (document.hidden ? this.ctx.suspend() : this.awake ? this.ctx.resume() : Promise.resolve()).catch(() => {}); }); // silent while the tab is hidden, back when it returns
    }
  }
  _tick() { // keeps music and beds alive when the game loop is not calling update()
    if (!this.ready) return; try { this.score.tick(); this._wake(); if (this.lastUpdate < 0 && !this.env.shore) this.env.shore = { x: this.L.x + 9, z: this.L.z - 4, d: 10 }; if (performance.now() - this.lastUpdate > 450) this._world(.2); } catch (e) { warn('tick', e); }
  }
  setVolumes(v = {}) { for (const k in this.vol) if (Number.isFinite(v[k])) this.vol[k] = clamp(v[k]); if (this.ctx) this._mix(this.ctx.currentTime, .05); }
  setPaused(b) { this.paused = !!b; if (this.ctx) this._mix(this.ctx.currentTime, b ? .18 : .35); }
  setMenu(b) { this.menu = !!b; if (this.ctx) this._mix(this.ctx.currentTime, .5); }
  _mix(now, tc) {
    const v = this.vol, q = (x) => x * x, uw = this.env.underwater; glide(this.master.gain, q(v.master), now, tc); glide(this.bus.music.in.gain, q(v.music) * (this.paused && !this.menu ? .5 : 1), now, tc); glide(this.bus.ui.in.gain, q(v.effects), now, tc);
    for (const k of ['ambience', 'effects']) { const g = q(v[k]) * this.bus[k].lift; glide(this.bus[k].in.gain, g, now, tc); glide(this.bus[k].wet.gain, g, now, tc); }
    glide(this.worldGain.gain, this.menu ? .7 : this.paused ? .16 : uw ? .7 : 1, now, tc); glide(this.worldLP.frequency, Math.min(this.ctx.sampleRate * .45, this.menu ? 9000 : this.paused ? 750 : uw ? 460 : 21000), now, uw ? .06 : tc);
  }

  // ---- voices -----------------------------------------------------------------------------------------------------------------------
  _panner(hrtf) { const p = this.ctx.createPanner(); p.panningModel = hrtf ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 1; p.rolloffFactor = 0; return p; }
  _chain({ pos = null, ref = 2, max = 80, wet = 1, bus = 'effects', base = 1, lp = 20000, eq = false, flat = false, pan = 0 }) {
    const c = this.ctx, B = this.bus[bus] || this.bus.effects, n = { pos: pos && [pos[0], pos[1], pos[2]], ref, max, wet, base, lp, flat, bus, g: gainNode(c, 0), f: null, p: null, s: null, h: false }; let tail = n.g;
    if (pos || lp < 19000) { n.f = lowpass(c, lp); n.g.connect(n.f); tail = n.f; }
    if (pos) { n.h = !eq && this.hrtf < 10; if (n.h) this.hrtf++; n.p = this._panner(n.h); } else if (pan && c.createStereoPanner) { n.p = c.createStereoPanner(); n.p.pan.value = pan; }
    if (n.p) { tail.connect(n.p); n.p.connect(B.in); } else tail.connect(B.in);
    if (wet > 0 && B.wet) { n.s = gainNode(c, 0); tail.connect(n.s); n.s.connect(B.wet); }
    this.chains.add(n); this._place(n, true); return n;
  }
  _drop(n) { if (!this.chains.delete(n)) return; if (n.h) this.hrtf--; n.g.disconnect(); n.f?.disconnect(); n.p?.disconnect(); n.s?.disconnect(); }
  // distance, air absorption, walls and reverb share for one source. Returns its audible gain
  _place(n, snap = false) {
    const now = this.ctx.currentTime, set = (p, v, tc) => { if (snap) { p.value = v; p._v = v; } else glide(p, v, now, tc); }; if (!n.pos) { set(n.g.gain, n.base, .04); if (n.s) set(n.s.gain, .14 * n.wet, .1); return n.base; }
    const L = this.L, dx = n.pos[0] - L.x, dy = n.pos[1] - L.y, dz = n.pos[2] - L.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), sh = this.env.shelter; let a = n.base, f = n.lp;
    if (!n.flat) { a *= Math.pow(n.ref / (n.ref + Math.max(0, d - n.ref)), .88) * (1 - smooth(.72 * n.max, n.max, d)); f = Math.min(f, 21000 / (1 + d / 62), 21000); }
    const wall = sh * (n.flat ? 1 : smooth(3.2, 7, d)); a *= lerp(1, .36, wall); f = Math.min(f, lerp(20000, 1050, Math.pow(wall, .5))); if (this.env.snow > 0) f = Math.min(f, lerp(20000, 6500, this.env.snow * smooth(5, 60, d)));
    set(n.g.gain, a, .07); set(n.f.frequency, clamp(f, 120, this.ctx.sampleRate * .45), .09); if (n.s) set(n.s.gain, n.wet * (n.flat ? .5 : .1 + 1.05 * d / (d + 45)), .1);
    const p = n.p; if (p.positionX) { if (p._x !== n.pos[0] || p._y !== n.pos[1] || p._z !== n.pos[2]) { p.positionX.value = p._x = n.pos[0]; p.positionY.value = p._y = n.pos[1]; p.positionZ.value = p._z = n.pos[2]; } } else p.setPosition(n.pos[0], n.pos[1], n.pos[2]);
    return a;
  }
  _gain(def, seg, level = def?.[0] ?? -30) { return Math.min(lin(level - seg.k), lin(-1.5 - seg.p)); }
  _shot(name, o) { try { return this._voice(name, o || {}); } catch (e) { warn(`play ${name}`, e); return null; } }
  _voice(name, { pos = null, gain = 1, rate = 1, ref, max, delay = 0, bus = 'effects', wet, level, lp, eq, flat, pan, quiet = false } = {}) {
    if (!this.ready || !(gain > 0)) return null; const D = SOUND[name], seg = this._seg(name); if (!seg) return null; pos = spot(pos); ref ??= D?.[1] ?? 2; max ??= D?.[2] ?? 80;
    if (pos && !flat) { const d = Math.hypot(pos[0] - this.L.x, pos[1] - this.L.y, pos[2] - this.L.z); if (d > max) return null; if (this.voices > 44 && gain * ref / Math.max(ref, d) < .2) return null; } if (this.voices > 64) return null;
    const c = this.ctx, t0 = c.currentTime + Math.max(0, delay), src = c.createBufferSource(), r = clamp(rate * (1 + (this.rnd() * 2 - 1) * (D?.[3] || 0)), .25, 4), k = this._gain(D, seg, level), n = this._chain({ pos, ref, max, wet: wet ?? D?.[4] ?? 1, bus, base: gain * k, lp, eq: eq || seg.d < .2, flat, pan });
    src.buffer = seg.buf; src.playbackRate.value = r; const env = gainNode(c); src.connect(env); env.connect(n.g); src.start(t0, Math.max(0, seg.t), seg.d); this.voices++;
    let over = false; const end = () => { if (over) return; over = true; this.voices--; src.disconnect(); env.disconnect(); this._drop(n); }; src.onended = end;
    this.heard?.(name, pos, delay || 0); // the field guide listens, too
    if (!quiet) this._say(name, pos, delay);
    return { name, duration: seg.d / r, get ended() { return over; }, set: (o) => { if (over) return; const q = spot(o?.pos); if (q && n.pos) n.pos = q; if (o.gain !== undefined) n.base = Math.max(0, o.gain) * k; if (o.rate) glide(src.playbackRate, clamp(o.rate, .25, 4), c.currentTime, .05); this._place(n); }, stop: (f = .06) => { if (over) return; env.gain.setTargetAtTime(0, c.currentTime, Math.max(.004, f / 4)); try { src.stop(c.currentTime + f * 1.3); } catch (_) { /* already stopped */ } } };
  }
  // one-shot. pos null = at the player. gain 1 = the sound's natural level; ref and max default to sensible distances for each sound
  play(name, o) { return this._shot(name, o); }
  // looping source. Safe to call before the engine is ready: it starts as soon as it can, sleeps while out of earshot and wakes again
  loop(name, { pos = null, gain = 1, rate = 1, ref, max, bus = 'effects', wet } = {}) {
    const D = SOUND[name], l = { name, pos: spot(pos), gain, rate, ref: ref ?? D?.[1] ?? 2, max: max ?? D?.[2] ?? 80, bus, wet: wet ?? D?.[4] ?? 1, n: null, dead: false, idle: 0 };
    l.handle = { name, set: (o = {}) => { if (l.dead) return; const at = spot(o.pos); if (at && l.pos) l.pos = at; if (o.gain !== undefined) l.gain = Math.max(0, o.gain); if (o.rate !== undefined) l.rate = o.rate; if (l.n) { if (l.pos && l.n.pos) l.n.pos = l.pos.slice(); l.n.base = l.gain * l.k; if (this.ready) { glide(l.src.playbackRate, clamp(l.rate, .25, 4), this.ctx.currentTime, .08); this._place(l.n); } } }, stop: (f = .3) => { if (l.dead) return; l.dead = true; this.loops.delete(l); this._sleep(l, f); } };
    this.loops.add(l); if (this.ready) this._start(l); return l.handle;
  }
  _start(l) {
    try {
      if (l.pos) { const d = Math.hypot(l.pos[0] - this.L.x, l.pos[1] - this.L.y, l.pos[2] - this.L.z); if (d > l.max * .99) return; } if (!(l.gain > 0)) return;
      const s = this._seg(l.name); if (!s) { if (!this.where[l.name]) this.loops.delete(l); return; } const c = this.ctx, now = c.currentTime; l.k = this._gain(SOUND[l.name], s);
      l.n = this._chain({ pos: l.pos, ref: l.ref, max: l.max, wet: l.wet, bus: l.bus, base: l.gain * l.k }); l.src = c.createBufferSource(); l.src.buffer = s.buf; l.src.loop = s.loop; if (s.loop) { l.src.loopStart = s.t; l.src.loopEnd = s.t + s.d; } l.src.playbackRate.value = clamp(l.rate, .25, 4);
      l.env = gainNode(c, 0); l.env.gain.setValueAtTime(0, now); l.env.gain.linearRampToValueAtTime(1, now + .18); l.src.connect(l.env); l.env.connect(l.n.g); if (s.loop) l.src.start(now, s.t + this.rnd() * s.d); else l.src.start(now, s.t, s.d); l.idle = 0; this._say(l.name, l.pos, 0);
    } catch (e) { warn(`loop ${l.name}`, e); this.loops.delete(l); }
  }
  _sleep(l, f) { const n = l.n, src = l.src, env = l.env; if (!n) return; l.n = l.src = l.env = null; const now = this.ctx.currentTime, end = () => { src.disconnect(); env.disconnect(); this._drop(n); }; f = Math.max(.02, f); const v = env.gain.value; env.gain.cancelScheduledValues(now); env.gain.setValueAtTime(v, now); env.gain.setTargetAtTime(0, now, f / 4); src.onended = end; try { src.stop(now + f * 1.3); } catch (_) { end(); } if (!this.ready) end(); }
  _wake() { for (const l of this.loops) if (!l.n) this._start(l); }

  // surfaces: needles, leaves, moss, mud, sand, gravel, rock, grass, wood, shallow, snow
  footstep(surface = 'needles', { pos: at = null, run = false, crouch = false, wet = 0, gain = 1 } = {}) {
    if (!this.ready) return null; try {
      const pos = spot(at), s = STEP[surface] !== undefined ? surface : ALIAS[surface] || 'needles', L = this.L, own = !pos || Math.hypot(pos[0] - L.x, pos[1] - L.y, pos[2] - L.z) < 2.6; this.foot = -this.foot; const pan = own ? this.foot * .16 : 0, p = own ? null : pos, r = this.rnd, soft = crouch ? .45 : 1;
      const level = STEP[s] + (run ? 5.5 : 0) - (crouch ? 8 : 0) + (r() - .5) * 2.4, damp = wet * (s === 'leaves' || s === 'needles' || s === 'grass' || s === 'sand' ? 1 : .3), o = { pos: p, pan, ref: 1.6, max: 46, wet: .55, eq: true, quiet: true };
      const h = this._shot(`step_${s}`, { ...o, level: level - damp * 2, gain, rate: (run ? 1.05 : crouch ? .95 : 1) * (.95 + .1 * r()), lp: Math.min(20000, 20000 * soft * lerp(1, .3, damp)) });
      if (wet > .12 && s !== 'shallow' && s !== 'snow' && s !== 'wood') this._shot('step_wet', { ...o, level: STEP.wet + (run ? 5 : 0) - (crouch ? 7 : 0) + 7 * wet - 3, gain, rate: .9 + .25 * r(), delay: .02 + .03 * r() });
      return h;
    } catch (e) { warn('footstep', e); return null; }
  }
  ui(name) {
    if (!this.ready) return; const now = this.ctx.currentTime; if (name === 'hover') { if (now - (this.hovered || -1) < .045) return; this.hovered = now; }
    if (name === 'objective') { const s = this.score; s.note(s.uiOut, now + .01, 76, .42, { wet: .8 }); s.note(s.uiOut, now + .17, 83, .36, { wet: .8 }); s.note(s.uiOut, now + .17, 64, .22, { wet: .8 }); return; }
    if (name === 'page') this._shot('page', { bus: 'ui', wet: 0, quiet: true }); else if (this.where[`ui_${name}`]) this._shot(`ui_${name}`, { bus: 'ui', wet: 0, quiet: true }); else warn(`unknown ui sound "${name}"`);
  }
  // lightning at a distance in metres, azimuth as (cos, sin) in x/z. The sound arrives when it should: about three seconds a kilometre
  thunder(distance = 1500, azimuth = 0) {
    this.heard?.('thunder', null, distance / 343, distance);
    if (!this.ready) return; try {
      const d = clamp(distance, 25, 26000), t = d / 343, L = this.L, r = this.rnd, fc = clamp(14000 * Math.exp(-d / 950), 210, 14000), a = Math.pow(520 / (520 + d), .82), near = 1 - smooth(500, 1500, d);
      const strike = (t0) => { // nodes are made when the sound arrives, not when the flash does
        const go = (n, off, gain, delay, lp, rate = 1) => this._shot(n, { pos: [L.x + Math.cos(azimuth + off) * 30, L.y + 16, L.z + Math.sin(azimuth + off) * 30], flat: true, eq: true, bus: 'ambience', gain, delay: t0 + delay, lp, rate, quiet: true });
        if (d < 900) { go('thunder_crack', 0, a * (1 - smooth(300, 900, d)), 0, clamp(fc * 1.4, 300, 16000)); go('thunder_near', -.5, .8 * a * near + .1, .03, fc, .97 + .06 * r()); go('thunder_far', 2.3, .5 * a, 1.1 + r(), fc * .35, .9); }
        else { if (near > .05) go('thunder_near', .3, a * near, 0, fc, .85 + .1 * r()); go('thunder_far', -.35, a * (1 - .5 * near), .1, fc, .86 + .2 * r()); go('thunder_far', 1.9, .4 * a, 1.6 + 2 * r(), fc * .6, .8 + .1 * r()); }
        this._caption(d < 700 ? 'Thunder cracks overhead' : d < 3500 ? 'Thunder rolls' : 'Thunder in the distance', [L.x + Math.cos(azimuth) * d, L.y, L.z + Math.sin(azimuth) * d], 7);
      };
      if (t < .9) strike(t); else this._later(t, () => strike(0));
    } catch (e) { warn('thunder', e); }
  }
  music(mood = 'none') { this.mood = mood; this.score?.set(mood); }

  // ---- captions ---------------------------------------------------------------------------------------------------------------------
  _say(name, pos, delay) { const s = (this.env.hot && HOT_SAYS[name]) || SAYS[name]; if (!s || !this.onCaption) return; const d = pos ? Math.hypot(pos[0] - this.L.x, pos[2] - this.L.z) : 0, text = FAR_NAMES.has(name) && d > 220 ? `${s[0]} in the distance` : s[0], f = () => this._caption(text, pos, s[1]); if (delay > .1) this._later(delay, f); else f(); }
  _caption(text, pos, every) { if (!this.onCaption || this.t - (this.said[text] ?? -1e9) < every) return; this.said[text] = this.t; try { this.onCaption(text, { pos: pos ? [pos[0], pos[1], pos[2]] : null }); } catch (e) { warn('onCaption', e); } }

  // ---- every frame ------------------------------------------------------------------------------------------------------------------
  update(dt, env) {
    if (env) { const e = this.env; for (const k in ENV) { const v = env[k]; e[k] = v === undefined || v === null || Number.isNaN(v) ? ENV[k] : v; } if (env.listener) Object.assign(this.L, env.listener); }
    this.lastUpdate = performance.now(); if (!this.ready) return; this._ears(); this.acc += Math.min(.25, dt || 0); if (this.acc < .048) return; const h = this.acc; this.acc = 0; try { this._world(h); } catch (e) { warn('update', e); }
  }
  _ears() { // stepped once a frame on purpose: automating these would make every panner work sample by sample
    const l = this.ctx.listener, L = this.L; if (![L.x, L.y, L.z, L.fx, L.fy, L.fz].every(Number.isFinite)) return;
    if (l.positionX) { l.positionX.value = L.x; l.positionY.value = L.y; l.positionZ.value = L.z; l.forwardX.value = L.fx; l.forwardY.value = L.fy; l.forwardZ.value = L.fz; l.upX.value = L.ux; l.upY.value = L.uy; l.upZ.value = L.uz; } else { l.setPosition(L.x, L.y, L.z); l.setOrientation(L.fx, L.fy, L.fz, L.ux, L.uy, L.uz); }
  }
  _later(d, fn) { this.queue.push({ t: this.t + d, fn }); }
  _gustAt(ago) { const g = this.gusts; for (let i = 0; i < g.length; i++) if (g[i][0] <= this.t - ago) return g[i][1]; return g.length ? g[g.length - 1][1] : .5; }
  _world(h) {
    this.h = h; const held = this.paused && !this.menu; if (!held) this.t += h; const e = this.env, L = this.L, B = this.beds, now = this.ctx.currentTime, t = this.t, sh = clamp(e.shelter), wind = clamp(e.wind), rain = clamp(e.rain), r = this.rnd; this._mix(now, .25); if (this.offline) this._wake();
    for (const n of this.chains) n.heard = this._place(n); for (const l of this.loops) if (l.n) { if (l.n.heard < 6e-5) { if ((l.idle += h) > 2) this._sleep(l, .1); } else l.idle = 0; } if (held) return;
    if (this.queue.length) { const due = this.queue.filter((q) => q.t <= t); if (due.length) { this.queue = this.queue.filter((q) => q.t > t); for (const q of due) q.fn(); } }

    // rooms: trees answer close and dull, open water answers late and long, a cabin hardly at all; snow swallows all of it
    const shoreD = e.shore ? e.shore.d ?? Math.hypot(e.shore.x - L.x, e.shore.z - L.z) : 999, open = clamp(Math.max((1 - e.canopy) * .55, 1 - smooth(4, 55, shoreD))), hush = 1 - .65 * clamp(e.snow);
    glide(this.rv.forest.gain, (.62 - .34 * open) * hush * (1 - .75 * sh), now, .5); glide(this.rv.lake.gain, (.16 + .62 * open) * hush * (1 - .8 * sh), now, .5); glide(this.rv.cabin.gain, .55 * sh, now, .3);

    // wind: gusts come through as fronts, reaching the upwind side first
    let g = e.gust; if (g === null) { const a = Math.sin(t * .137 + 1.3) + Math.sin(t * .071 + 4.1) + .6 * Math.sin(t * .291 + .7) + .4 * Math.sin(t * .613 + 2.2); g = smooth(0, 1, .5 + a * .25); }
    this.gusts.unshift([t, g]); if (this.gusts.length > 110) this.gusts.length = 110; const wx = Math.cos(e.windDir), wz = Math.sin(e.windDir), slow = 1.5 * Math.min(1.4, .4 / (.12 + wind)), out = lerp(1, .2, sh), cut = lerp(1, .13, Math.sqrt(sh)), blow = (q) => wind * (.42 + .86 * q), W0 = blow(g);
    for (const z of this.zones) {
      const cx = Math.cos(z.a), cz = Math.sin(z.a), W = blow(this._gustAt((1 + cx * wx + cz * wz) * slow)), lp = (2600 + 9500 * W) * cut, cov = .3 + .7 * e.canopy, hard = 1 - e.conifer, still = 1 - .5 * e.snow * (1 - smooth(.3, 1, W)), p = z.p;
      if (p.positionX) { p.positionX.value = L.x + cx * 12; p.positionY.value = L.y + 5; p.positionZ.value = L.z + cz * 12; } else p.setPosition(L.x + cx * 12, L.y + 5, L.z + cz * 12);
      z.con.set(.5 * out * cov * (.25 + .75 * e.conifer) * Math.pow(W, 1.12) * lin(-22) * still, lp); z.dry.set(.5 * out * cov * hard * Math.pow(W, 1) * (1 - .55 * smooth(.35, .9, W)) * (1 - .6 * this.soak) * lin(-23.5) * still, lp * 1.6); z.dense.set(.5 * out * cov * (.12 + .88 * hard) * smooth(.12, .8, W) * Math.pow(W, 1.1) * lin(-21), lp * 1.3);
    }
    for (const b of B.low) b.set(.7 * lerp(1, .45, sh) * ((.35 + .65 * (1 - e.canopy)) * Math.pow(W0, 1.2) * lin(-22.5) + lin(-56)), lerp(2400, 300, sh)); for (const b of B.cabin) b.set(.7 * sh * smooth(.12, .85, W0) * lin(-29.5), 5000);
    if (wind > .5 && r() < h * .14 * (wind - .35) * 2) { const a = r() * TAU; this._shot('gust_howl', { pos: [L.x + Math.cos(a) * 14, L.y + 7, L.z + Math.sin(a) * 14], bus: 'ambience', gain: (.5 + .9 * wind) * (.6 + .4 * r()), rate: .85 + .3 * r(), eq: true }); }
    if (wind > .3 && r() < h * .09 * smooth(.3, .9, W0) * e.canopy) { const p = this._perch(6, 26); p[1] = L.y + 2 + 3 * r(); this._shot('trunk_creak', { pos: p, bus: 'ambience', gain: .5 + .8 * W0, eq: true }); }

    // rain: in the canopy, on open ground, on the water, on the roof over your head, and the drips that outlast it
    this.soak = clamp(this.soak + h * (rain > .03 ? .02 * (.3 + rain) : -.0016)); const wetAir = 1 - clamp(e.snow), R = rain * (e.snow > .5 ? 0 : 1), ro = lerp(1, .2, sh), rc = lerp(1, .11, Math.sqrt(sh));
    for (const b of B.light) b.set(.7 * ro * Math.pow(smooth(0, .4, R), .8) * (1 - .7 * smooth(.4, .9, R)) * lin(-31), 15000 * rc, null, .9); for (const b of B.heavy) b.set(.7 * ro * Math.pow(smooth(.22, 1, R), .8) * lin(-22.5), 13000 * rc, null, .9); for (const b of B.roof) b.set(.7 * sh * Math.pow(R, .75) * lin(-22), 9000, null, .7); B.drips[0].set(sh * smooth(.1, .5, this.soak) * (1 - smooth(.3, .8, R)) * wetAir * lin(-40), 7000);
    const dr = this.soak * e.canopy * (1 - smooth(.1, .5, R)) * wetAir * (1 - sh) * (3.2 + 4 * W0); if (r() < h * dr) { const a = r() * TAU, q = 1.5 + 11 * r(); this._shot('drip', { pos: [L.x + Math.cos(a) * q, L.y - 1.2, L.z + Math.sin(a) * q], bus: 'ambience', eq: true, gain: .4 + r(), wet: .2 }); }
    if (rain > .06 && !this.raining) { this.raining = true; if (!e.snow) this._caption('Rain begins to fall', null, 240); } else if (rain < .02) this.raining = false; if (W0 > .72) this._caption('The wind howls', null, 200);

    // the lake: two points along the nearest shore, so it has width when you stand at it
    if (e.shore) {
      const s = this.shore ||= { x: e.shore.x, z: e.shore.z }, k = Math.hypot(e.shore.x - s.x, e.shore.z - s.z) > 60 ? 1 : 1 - Math.exp(-h * 2.4); s.x += (e.shore.x - s.x) * k; s.z += (e.shore.z - s.z) * k; let nx = s.x - L.x, nz = s.z - L.z; const q = Math.hypot(nx, nz); if (q > 1.5) this.off = [nx / q, nz / q]; [nx, nz] = this.off || [1, 0]; const y = e.shore.y ?? L.y - 1.6, w = clamp(q * .4, 5, 26), P = (i) => [s.x - nz * w * i + nx, y, s.z + nx * w * i + nz], near = shoreD < 260 && !(e.snow > .9);
      for (let i = 0; i < 2; i++) { const p = P(i ? 1 : -1); B.lap[i].set(near ? .72 * (.55 + .45 * smooth(.05, .45, wind)) * (1 - .8 * smooth(.45, .95, W0)) * lin(-32) : 0, 14000, p, .8); B.waves[i].set(near ? .72 * Math.pow(smooth(.3, 1, W0), .9) * lin(-25) : 0, 12000, p, .8); } B.rainLake[0].set(near ? Math.pow(R, .8) * lin(-28) : 0, 14000, [s.x + nx * 7, y, s.z + nz * 7], .9);
      if (shoreD < 40 && r() < h * (.22 + .5 * wind)) { const i = r() * 2 - 1; this._shot('wavelet', { pos: P(i), bus: 'ambience', gain: .5 + .8 * r(), eq: true }); }
    } else for (const k of ['lap', 'waves', 'rainLake']) for (const b of B[k]) b.set(0);
    const cr = e.creek, ca = e.cascade; B.creek[0].set(cr && (cr.d ?? 0) < 85 ? lin(-27) : 0, 16000, cr ? [cr.x, cr.y ?? L.y - 1.5, cr.z] : null, .5); B.cascade[0].set(ca ? lin(-21) : 0, 16000, ca ? [ca.x, ca.y ?? L.y, ca.z] : null, .5);
    let lit = false; if (e.indoorFire) for (const l of this.loops) if (l.name.startsWith('fire') && l.n && (!l.pos || Math.hypot(l.pos[0] - L.x, l.pos[2] - L.z) < 9)) lit = true; B.hearth[0].set(e.indoorFire && !lit ? sh * lin(-41) : 0, 6000);
    const H = ((e.hour % 24) + 24) % 24, heat = e.hot ? smooth(27, 35, e.tempC) * smooth(8, 10.5, H) * (1 - smooth(16.5, 18.6, H)) * (.3 + .7 * e.canopy) * (1 - smooth(.05, .3, rain)) * (1 - .8 * sh) : 0; for (let i = 0; i < 2; i++) B.cicada[i].set(heat * lin(-31) * (.55 + .45 * Math.sin(t * .11 + i * 1.9) * Math.sin(t * .047 + i)), 15000);
    const wetNight = e.hot ? isNight(H) * smooth(.18, .7, this.soak) * (1 - smooth(20, 170, shoreD)) * (1 - .6 * smooth(.3, .8, rain)) * (1 - .7 * sh) : 0; for (let i = 0; i < 2; i++) B.frogs[i].set(wetNight * lin(-30) * (.8 + .2 * Math.sin(t * .13 + i * 2)), 9000); // frogs call where the rain has just been
    if (!e.underwater) this._life(h, W0); this._crickets(h, wind, rain);
  }

  // ---- things that live here --------------------------------------------------------------------------------------------------------
  _perch(near, far) { const L = this.L, r = this.rnd, f = this.env.sampleTree; if (typeof f === 'function') for (let i = 0; i < 6; i++) { let p = null; try { p = f(); } catch (_) { /* use a made-up spot */ } if (p && Number.isFinite(p[0])) { const d = Math.hypot(p[0] - L.x, p[2] - L.z); if (d >= near && d <= far * 1.2) return [p[0], p[1], p[2]]; if (d > 1 && (i === 5 || near > 60)) { const q = lerp(near, far, Math.pow(r(), .8)) / d; return [L.x + (p[0] - L.x) * q, p[1], L.z + (p[2] - L.z) * q]; } } } const a = r() * TAU, d = lerp(near, far, Math.pow(r(), .8)); return [L.x + Math.cos(a) * d, L.y + 6 + 8 * r(), L.z + Math.sin(a) * d]; }
  _onLake(near, far) { const e = this.env, L = this.L, r = this.rnd, d = lerp(near, far, r()); let a; if (e.lake) a = Math.atan2(e.lake.z - L.z, e.lake.x - L.x) + (r() - .5) * .5; else { const o = this.off || [L.fx, L.fz]; a = Math.atan2(o[1], o[0]) + (r() - .5) * 1.1; } const s = e.lake ? 0 : e.shore?.d ?? 0; return [L.x + Math.cos(a) * (s + d), e.shore?.y ?? L.y - 1.5, L.z + Math.sin(a) * (s + d)]; }
  _life(h, W) {
    const e = this.env, r = this.rnd, H = ((e.hour % 24) + 24) % 24, calm = (1 - smooth(.34, .7, W)) * (1 - smooth(.08, .38, e.rain)) * (1 - .85 * smooth(.2, .7, e.snow)), storm = 1 - smooth(.06, .32, e.thunder), act = calm * storm * clamp(e.birds, 0, 2), shoreD = e.shore ? e.shore.d ?? 0 : 999, night = isNight(H), k = h / 60; if (e.hot) return this._tropics(H, calm * storm, calm, storm, night, shoreD, k);
    if (!this.hello && this.t > 2.5) { this.hello = true; if (act > .3) { if (H > 7.6 && H < 18.4) this._later(2 + 3 * r(), () => this._bout(LIFE[0])); if (H > 7.6 && H < 18) this._later(11 + 8 * r(), () => this._bout(LIFE[1])); if (H < 9 || H > 18) this._later(7 + 8 * r(), () => this._loon()); } } // the forest speaks up soon after you arrive
    if (act > .01) for (const l of this.life) { const s = l.s; if (s.shore && shoreD > s.shore) continue; const p = s.r * hourCurve(H, s.c) * s.hab(e) * (s.tough ? Math.sqrt(act) : act); if (r() < p * k) this._bout(s); }
    if (r() < k * act * .5 * hourCurve(H, [1, .1, .015, 1, .5]) && shoreD < 420) this._loon(); if (r() < k * act * .22 * hourCurve(H, [1, .5, .12, 1, .1]) && !this.movers.length) this._geese(); this._fly(h);
    if (shoreD < 60 && r() < k * act * 1.1 * hourCurve(H, [1, .35, .1, 1, .3])) this._shot('splash_small', { pos: this._onLake(12, 60), bus: 'ambience', gain: .25 + .35 * r(), rate: .9 + .3 * r() }); if (shoreD < 120 && r() < k * act * .05 * (night + bump(H, 19, .8))) this._shot('beaver_slap', { pos: this._onLake(40, 160), bus: 'ambience', gain: .8 });
    if (r() < k * night * calm * .16 * e.canopy) { const p = this._perch(24, 60); p[1] = this.L.y - 1; this._shot(r() < .7 ? 'rustle' : 'branch_snap', { pos: p, bus: 'ambience', gain: .35 + .3 * r(), quiet: true }); }
    const cold = smooth(7, 1, e.tempC) * (e.day >= 2 ? 1 : 0), hours = clamp(1 - smooth(4.6, 6.2, H) + smooth(20.6, 22, H)); if (r() < k * .11 * cold * hours * storm * (1 - smooth(.45, .8, W))) this._pack();
  }
  _tropics(H, act, calm, storm, night, shoreD, k) { // the dry north of Australia: loud at first light and at sundown, silent at noon
    const r = this.rnd, L = this.L; if (!this.hello && this.t > 2.5) { this.hello = true; if (act > .3 && H > 5.4 && H < 18.6) { this._later(2 + 3 * r(), () => this._flock()); if (H < 9.5 || H > 15.5) this._later(11 + 7 * r(), () => this._laugh()); } }
    if (r() < k * act * .5 * hourCurve(H, [1, .3, .05, 1, 0])) this._laugh(); if (r() < k * act * .8 * hourCurve(H, [.8, 1, .25, .9, 0])) this._flock();
    if (r() < k * act * .55 * hourCurve(H, [.7, 1, .5, .4, 0])) { const p = this._perch(20, 110), q = 1.2 + .1 * r(); this._shot('raven', { pos: p, bus: 'ambience', gain: .6, rate: q }); }
    if (shoreD < 60 && r() < k * act * 1.2 * hourCurve(H, [1, .4, .1, 1, .4])) this._shot('splash_small', { pos: this._onLake(10, 50), bus: 'ambience', gain: .25 + .4 * r(), rate: .9 + .3 * r() });
    if (r() < k * night * calm * .2) this._shot('owl', { pos: this._perch(50, 190), bus: 'ambience', gain: .8, rate: .84 + .05 * r() });
    if (r() < k * night * storm * .06) { const a = r() * TAU, d = 380 + 500 * r(); this._shot(r() < .6 ? 'wolf_howl' : 'wolf_chorus', { pos: [L.x + Math.cos(a) * d, L.y + 8, L.z + Math.sin(a) * d], bus: 'ambience', gain: 1.1, rate: 1.17 + .08 * r() }); }
    if (r() < k * night * calm * .2) { const p = this._perch(18, 55); p[1] = L.y - 1; this._shot('rustle', { pos: p, bus: 'ambience', gain: .35 + .3 * r(), quiet: true }); }
  }
  _laugh() { const r = this.rnd, p = this._perch(26, 120), q = .96 + .08 * r(); this._shot('kookaburra', { pos: p, bus: 'ambience', gain: .9, rate: q }); if (r() < .65) this._later(1.6 + 2.5 * r(), () => this._shot('kookaburra', { pos: this._perch(40, 170), bus: 'ambience', gain: .75, rate: q * (.94 + .12 * r()), quiet: true })); } // one starts, and the next family has to answer
  _flock() { const r = this.rnd, a = r() * TAU, L = this.L, d = 40 + 110 * r(), n = 3 + Math.floor(6 * r()), v = (r() - .5) * .5; let t = 0; for (let i = 0; i < n; i++) { const u = a + v * i / n, D = d + 20 * r(), g = .45 + .5 * r(), q = .9 + .22 * r(); this._later(t, () => this._shot('cockatoo', { pos: [L.x + Math.cos(u) * D, L.y + 12 + 10 * r(), L.z + Math.sin(u) * D], bus: 'ambience', gain: g, rate: q, quiet: i > 0 })); t += .25 + 1.5 * r() * r(); } }
  _bout(s) {
    const r = this.rnd, L = this.L, p = s.lake ? this._onLake(s.d[0], s.d[1]) : this._perch(s.d[0], s.d[1]); if (s.up === -99) p[1] = L.y - .5; else if (s.up) p[1] += s.up * (.5 + r()); const n = Math.round(lerp(s.bout[0], s.bout[1], r())), base = .7 + .45 * r(), rate = .985 + .03 * r(); let t = 0;
    for (let i = 0; i < n; i++) { const q = i && r() < .3 && !s.up ? this._perch(s.d[0], s.d[1]) : p, go = () => this._shot(s.n, { pos: q, bus: 'ambience', gain: base * (.85 + .3 * r()), rate }); if (t) this._later(t, go); else go(); t += lerp((s.gap || [4])[0], (s.gap || [4, 9])[1], r()); }
    if (s.n === 'b_chickadee' && r() < .5) this._later(1.5 + 3 * r(), () => this._shot(s.n, { pos: this._perch(12, 50), bus: 'ambience', gain: .55, quiet: true })); // another of the flock answers
  }
  _loon() { const r = this.rnd, p = this._onLake(70, 240), n = r() < .62 ? 'loon_wail' : 'loon_tremolo'; this._shot(n, { pos: p, bus: 'ambience', gain: .9 }); if (r() < .6) { const q = r() < .5 ? p : this._onLake(200, 420); this._later(6.5 + 6 * r(), () => this._shot(r() < .6 ? 'loon_wail' : 'loon_tremolo', { pos: q, bus: 'ambience', gain: .8 })); } }
  _pack() { const r = this.rnd, L = this.L, a = r() * TAU, d = 480 + 700 * r(), at = (o) => [L.x + Math.cos(a + o) * d, L.y + 10, L.z + Math.sin(a + o) * d], go = (n, o, g) => this._shot(n, { pos: at(o), bus: 'ambience', gain: g, rate: .95 + .08 * r() }); go('wolf_howl', 0, 1.5); this._later(4 + 2 * r(), () => go('wolf_howl', .12, 1.2)); this._later(8 + 3 * r(), () => go('wolf_chorus', .05, 1.6)); }
  _geese() { const r = this.rnd, L = this.L, a = r() * TAU, o = (r() - .5) * 200, R = 420, v = 17, m = { x: L.x - Math.cos(a) * R - Math.sin(a) * o, z: L.z - Math.sin(a) * R + Math.cos(a) * o, y: L.y + 60 + 60 * r(), vx: Math.cos(a) * v, vz: Math.sin(a) * v, left: 2 * R / v, next: 0, birds: 5 + Math.floor(9 * r()) }; this.movers.push(m); this._later(10, () => this._caption('Geese pass overhead', [m.x, m.y, m.z], 120)); }
  _fly(h) { const r = this.rnd; for (const m of this.movers) { m.x += m.vx * h; m.z += m.vz * h; m.left -= h; if ((m.next -= h) <= 0) { m.next = (.13 + .5 * r() * r()) * 9 / (4 + m.birds); this._shot('goose_single', { pos: [m.x + (r() - .5) * 26, m.y, m.z + (r() - .5) * 26], bus: 'ambience', gain: .55 + .6 * r(), rate: .88 + .26 * r(), eq: r() < .5, quiet: true }); } } if (this.movers.length) this.movers = this.movers.filter((m) => m.left > 0); }
  _crickets(h, wind, rain) { // the warmer the night, the faster they go (Dolbear's law); below about 7 C they stop
    const e = this.env, L = this.L, r = this.rnd, T = e.tempC, a = isNight(e.hour) * smooth(6.8, 11.5, T) * (1 - smooth(.02, .2, rain)) * (1 - smooth(.3, .65, wind)) * (1 - e.snow) * lerp(1, .55, e.shelter) * (1 - smooth(.1, .5, e.thunder)); if (a < .02 || e.underwater) return;
    while (this.crickets.length < 5) this.crickets.push({ p: null, next: this.t + r(), k: .93 + .14 * r(), on: 0 }); const per = 13 / Math.max(6, T * 1.8 + 32 - 40);
    for (const c of this.crickets) { if (!c.p || Math.hypot(c.p[0] - L.x, c.p[2] - L.z) > 34) { const q = r() * TAU, d = 7 + 20 * r(); c.p = [L.x + Math.cos(q) * d, L.y - 1.4, L.z + Math.sin(q) * d]; c.next = this.t + r() * 3; } if (this.t >= c.next) { if (c.on-- <= 0) { c.on = 14 + Math.floor(40 * r()); c.next = this.t + 1 + 6 * r(); continue; } c.next += per * c.k * (.97 + .06 * r()); if (c.next < this.t) c.next = this.t + per; this._shot('cricket', { pos: c.p, bus: 'ambience', gain: a * (.6 + .5 * r()), rate: (.8 + .012 * T) * c.k, eq: true, wet: .4, quiet: true }); } }
  }
}

// ---- the score: a few felt-piano notes and bowed strings, composed as it plays. Long silences are part of it ---------------------------
const PIANO = [38, 42, 46, 50, 54, 58, 62, 66, 70, 74, 78, 82, 86], BOWED = [38, 45, 52, 59, 66];
const HARM = { // b = bass, l = left hand, p = bowed voicing, m = tones that sound well above it
  D: { b: 38, l: [45, 52, 57], p: [50, 57, 64, 66], m: [69, 74, 76, 78, 81] }, Bm: { b: 35, l: [42, 50, 57], p: [47, 54, 57, 62], m: [66, 69, 73, 74, 78] }, G: { b: 43, l: [50, 54, 59], p: [43, 50, 59, 66], m: [66, 71, 74, 78, 81] }, As: { b: 45, l: [52, 55, 62], p: [45, 52, 55, 62], m: [67, 71, 74, 76, 79] },
  Df: { b: 42, l: [50, 57, 62], p: [42, 50, 57, 62], m: [66, 69, 74, 76, 81] }, Em: { b: 40, l: [47, 54, 55], p: [40, 47, 55, 62], m: [66, 67, 71, 74, 79] }, C: { b: 36, l: [43, 52, 59], p: [48, 55, 59, 64], m: [66, 67, 71, 76, 79] }, Fm: { b: 42, l: [49, 52, 57], p: [42, 49, 57, 64], m: [69, 73, 76, 81] }, Fs: { b: 42, l: [49, 54, 59], p: [42, 49, 54, 59], m: [66, 71, 73, 78] },
};
// tunes as [beat, midi note, length in beats]
const LAKE = [[0, 69, 1], [1, 74, 1], [2, 76, 2], [4, 78, 1.5], [5.5, 76, .5], [6, 74, 2], [8, 71, 1], [9, 74, 1], [10, 69, 2], [13, 71, 1], [14, 76, 2], [16, 69, 1], [17, 74, 1], [18, 76, 2], [20, 78, 1], [21, 81, 1], [22, 78, 2], [24, 79, 1.5], [25.5, 78, .5], [26, 74, 1], [27, 71, 1], [28, 74, 4]], LAKE_H = ['D', 'Bm', 'G', 'As', 'Df', 'Bm', 'Em', 'D'];
const EMBER = [[0, 67, 2], [2, 71, 2], [4, 72, 1], [5, 71, 1], [6, 67, 2], [8, 71, 3], [11, 69, 1], [12, 66, 3], [16, 64, 2], [18, 67, 2], [20, 71, 2], [22, 72, 1], [23, 71, 1], [24, 69, 2], [26, 74, 2], [28, 66, 4]], EMBER_H = ['Em', 'C', 'G', 'D', 'Em', 'C', 'As', 'D'];
const HOME = [[0, 69, 1], [1, 74, 1], [2, 76, 2], [4, 78, 2], [6, 81, 2], [8, 83, 1.5], [9.5, 81, .5], [10, 78, 2], [12, 76, 3], [15, 74, 1], [16, 78, 2], [18, 81, 2], [20, 83, 1], [21, 81, 1], [22, 78, 1], [23, 74, 1], [24, 76, 2], [26, 79, 1], [27, 76, 1], [28, 78, 2], [30, 74, 2], [32, 74, 1.5], [33.5, 71, .5], [34, 74, 2], [36, 74, 4]], HOME_H = ['D', 'Df', 'G', 'As', 'Bm', 'G', 'As', 'D', 'G', 'D'];
const ASH = [[0, 66, 2], [2, 64, 1], [3, 62, 1], [4, 61, 3], [7, 57, 1], [8, 59, 2], [10, 62, 2], [12, 57, 4], [16, 55, 2], [18, 59, 2], [20, 62, 2], [22, 61, 1], [23, 59, 1], [24, 59, 2], [26, 57, 1], [27, 54, 1], [28, 59, 4]], ASH_H = ['Bm', 'Fm', 'G', 'Df', 'Em', 'Bm', 'Fs', 'Bm'];
const MOODS = { // seconds before the first cue, silence between cues, how long the old cue takes to fade
  menu: { level: 1, in: [.6, .9], gap: [5, 10], fade: 1.2 }, dawn: { level: 1.25, in: [5, 14], gap: [120, 220], fade: 2 }, day: { level: 1.5, in: [50, 140], gap: [200, 380], fade: 2 }, dusk: { level: 1, in: [5, 18], gap: [120, 230], fade: 2 }, night: { level: 1, in: [20, 60], gap: [150, 300], fade: 2.5 },
  storm: { level: .9, in: [3, 9], gap: [50, 110], fade: 1.8 }, danger: { level: .85, in: [0, .05], gap: [0, 0], fade: .7 }, rescue: { level: .9, in: [.2, .3], gap: [9e9, 9e9], fade: 1 }, loss: { level: .95, in: [.8, 1], gap: [9e9, 9e9], fade: 1 },
};

class Score {
  constructor(eng) {
    const c = eng.ctx; this.e = eng; this.mood = 'none'; this.cue = null; this.at = Infinity; this.turn = 0;
    this.hall = c.createConvolver(); this.hall.normalize = false; this.hall.buffer = impulse(c, 'hall'); this.hall.connect(eng.bus.music.in); const u = c.createConvolver(); u.normalize = false; u.buffer = impulse(c, 'lake'); u.connect(eng.bus.ui.in);
    this.uiOut = { g: eng.bus.ui.in, s: u, src: new Set() };
  }
  set(mood) {
    if (!MOODS[mood]) mood = 'none'; if (mood === this.mood) return; const now = this.e.ctx.currentTime, old = this.mood; this.mood = mood; const k = this.cue; this.cue = null;
    if (k) { const f = MOODS[mood]?.fade ?? MOODS[old]?.fade ?? 1.5; k.dead = true; k.g.gain.cancelScheduledValues(now); k.g.gain.setTargetAtTime(0, now, f); k.s.gain.cancelScheduledValues(now); k.s.gain.setTargetAtTime(0, now, f); for (const s of k.src) { try { s.stop(now + f * 5); } catch (_) { /* already stopped */ } } setTimeout(() => { k.g.disconnect(); k.s.disconnect(); }, f * 5000 + 1500); }
    this.at = mood === 'none' ? Infinity : now + this._in(MOODS[mood].in);
  }
  _in([a, b]) { return a + (b - a) * this.e.rnd(); }
  tick(ahead = 1.6) { // composes just ahead of the clock
    const c = this.e.ctx, now = c.currentTime; if (this.e.vol.music <= .001 && !this.cue) return;
    if (!this.cue && now + ahead >= this.at && this.mood !== 'none') { if (!this.e._seg('p62') || !this.e._seg('s45')) return; const lv = MOODS[this.mood].level, k = { g: gainNode(c, lv), s: gainNode(c, lv), src: new Set(), at: 0, dead: false }; k.g.connect(this.e.bus.music.in); k.s.connect(this.hall); const t = Math.max(now + .05, this.at); k.gen = this[`_${this.mood}`](k, t); k.at = t; this.cue = k; }
    const k = this.cue; if (!k) return; let guard = 0; while (k.at <= now + ahead && guard++ < 600) { const r = k.gen.next(); if (r.done) { this.cue = null; this.turn++; this.at = Math.max(now, r.value) + this._in(MOODS[this.mood].gap); setTimeout(() => { k.g.disconnect(); k.s.disconnect(); }, (Math.max(0, r.value - now) + 25) * 1000); return; } k.at = r.value; }
  }
  // one piano note: softer notes are darker as well as quieter
  note(k, t, m, v, { wet = .55, pan = clamp((m - 62) / 70, -.4, .4), lp = 1 } = {}) {
    const e = this.e, c = e.ctx; let s = PIANO[0]; for (const p of PIANO) if (Math.abs(p - m) < Math.abs(s - m)) s = p; const q = e._seg(`p${s}`); if (!q || k.dead) return; t = Math.max(c.currentTime, t + (e.rnd() - .5) * .022); v = clamp(v * (.93 + .14 * e.rnd()), .02, 1);
    const src = c.createBufferSource(), g = gainNode(c, v * lin(-21 - q.k)), f = lowpass(c, (650 + 6200 * Math.pow(v, 1.3)) * lp), p = c.createStereoPanner?.() || gainNode(c), w = gainNode(c, wet); src.buffer = q.buf; src.playbackRate.value = Math.pow(2, (m - s) / 12); if (p.pan) p.pan.value = pan;
    src.connect(g); g.connect(f); f.connect(p); p.connect(k.g); f.connect(w); w.connect(k.s); src.start(t, q.t, q.d); k.src.add(src); src.onended = () => { k.src.delete(src); for (const n of [src, g, f, p, w]) n.disconnect(); };
  }
  // one bowed note: two takes of the same section, left and right, swelling in and dying away
  bow(k, t, m, dur, v, { att = 1.7, rel = 2.6, lp = 1, wet = .6, trem = 0, end = null } = {}) {
    const e = this.e, c = e.ctx; let s = BOWED[0]; for (const p of BOWED) if (Math.abs(p - m) < Math.abs(s - m)) s = p; const q = e._seg(`s${s}`); if (!q || k.dead) return; t = Math.max(c.currentTime, t); const stop = t + dur + rel * 1.7, lean = clamp((m - 56) / 60, -.25, .25);
    for (const side of [-1, 1]) {
      const src = c.createBufferSource(), g = gainNode(c, 0), f = lowpass(c, (420 + 3300 * v) * lp), p = c.createStereoPanner?.() || gainNode(c), w = gainNode(c, wet), a = v * .72 * lin(-28 - q.k); src.buffer = q.buf; src.loop = true; src.loopStart = q.t; src.loopEnd = q.t + q.d; src.playbackRate.value = Math.pow(2, (m - s) / 12 + side * .0016); if (p.pan) p.pan.value = clamp(lean + side * .45, -1, 1);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + Math.min(att, dur * .7)); if (end !== null) g.gain.linearRampToValueAtTime(a * end, t + dur); g.gain.setTargetAtTime(0, t + dur, rel / 3.2); let tail = g; const all = [src, g, f, p, w];
      if (trem) { const o = c.createOscillator(), od = gainNode(c, .42), tg = gainNode(c, .58); o.type = 'triangle'; o.frequency.value = trem * (1 + side * .03); o.connect(od); od.connect(tg.gain); g.connect(tg); tail = tg; o.start(t); o.stop(stop); all.push(o, od, tg); }
      src.connect(g); tail.connect(f); f.connect(p); p.connect(k.g); f.connect(w); w.connect(k.s); src.start(t, q.t + e.rnd() * q.d); src.stop(stop); k.src.add(src); src.onended = () => { k.src.delete(src); for (const n of all) n.disconnect(); };
    }
  }
  // plays a progression with any of: lh (broken chords), pad (strings), mel (tune), dust (stray high tones per bar). Yields bar by bar, returns the end time
  *phrase(k, t, o) {
    const r = this.e.rnd, beat = o.beat || 1.05, n = o.harm.length;
    for (let b = 0; b < n; b++) {
      yield t; const c = HARM[o.harm[b]], last = b === n - 1, bt = beat * (last ? 1.16 : 1 + .025 * Math.sin(b * 1.9 + this.turn)), shape = .82 + .36 * Math.sin(Math.PI * (b + .7) / n);
      if (o.pad) for (const m of o.high ? c.p.slice(1).map((x) => (x < 60 ? x + 12 : x)) : c.p) this.bow(k, t + .05 * r(), m, 4 * bt * (last ? 1.25 : 1), o.pad * shape * (m < 48 ? 1.1 : .85), { att: Math.min(2.2, 1.6 * bt), rel: last ? 4.5 : 2.4, lp: o.lp || 1 });
      if (o.lh) { this.note(k, t, c.b, o.lh * 1.12 * shape); for (let i = 0; i < 3; i++) if (r() < (o.fill ?? .9)) this.note(k, t + bt * (i + 1), c.l[i], o.lh * (.62 + .16 * r()) * shape); if (o.rich) this.note(k, t + bt * 2.5, c.l[1] + 12, o.lh * .5 * shape); }
      if (o.mel) for (const [at, m, len] of o.mel) if (at >= b * 4 && at < b * 4 + 4 && (len >= 2 || r() < (o.keep ?? 1))) { const x = t + (at - b * 4) * bt; this.note(k, x, m + (o.oct || 0), o.vel * shape * (len >= 2 ? 1.05 : .88), { wet: .7 }); if (o.double) this.bow(k, x - .1, m - 12, len * bt * .92, o.double * shape, { att: .5, rel: 1.4, lp: 1.3 }); if (o.oct2 && len >= 1.5) this.note(k, x + .012, m - 12, o.vel * .55 * shape); }
      if (o.dust) { const q = Math.floor(o.dust + r()); for (let i = 0; i < q; i++) { const m = c.m[Math.floor(r() * c.m.length)] + (r() < (o.air ?? .3) ? 12 : 0), x = t + (Math.floor(r() * 8) / 2) * bt; this.note(k, x, Math.min(88, m), (o.dv || .24) * (.7 + .5 * r()), { wet: .9 }); if (r() < .3) this.note(k, x + bt * .5, Math.min(88, c.m[Math.floor(r() * c.m.length)]), (o.dv || .24) * .7, { wet: .9 }); } }
      t += 4 * bt;
    }
    return t;
  }
  *_menu(k, t) { // never the same twice: the tune, its bare bones, and drifting chords, with air between them
    const r = this.e.rnd, beat = 60 / 57; if (!this.turn) t = yield* this.phrase(k, t, { harm: ['D', 'G', 'D', 'As'], beat, pad: .3, lh: .3, fill: .8, dust: .6, dv: .22 });
    const kind = this.turn % 4; if (kind === 0) t = yield* this.phrase(k, t, { harm: LAKE_H, mel: LAKE, beat, lh: .34, vel: .5, pad: .26 });
    else if (kind === 1) t = yield* this.phrase(k, t, { harm: r() < .5 ? ['G', 'Df', 'Em', 'C', 'G', 'Bm', 'As', 'D'] : ['Bm', 'G', 'D', 'As', 'Em', 'G', 'As', 'D'], beat: beat * 1.06, pad: .32, lh: r() < .5 ? .24 : 0, fill: .55, dust: 1.5, dv: .28 });
    else if (kind === 2) t = yield* this.phrase(k, t, { harm: LAKE_H, mel: LAKE, beat: beat * 1.08, vel: .36, oct: 12, keep: .5, pad: .3, high: true, lp: .9 });
    else t = yield* this.phrase(k, t, { harm: EMBER_H, mel: EMBER, beat: beat * 1.03, lh: .28, vel: .42, pad: .3, fill: .7, keep: .85 });
    return t;
  }
  *_dawn(k, t) { return yield* this.phrase(k, t, { harm: this.turn % 2 ? ['D', 'G', 'Df', 'Em', 'As', 'D'] : ['G', 'Df', 'Em', 'As', 'G', 'D'], beat: 1.24, pad: .21, high: true, lp: 1.1, dust: 1.7, dv: .27, air: .45 }); }
  *_day(k, t) { const r = this.e.rnd; if (r() < .5) return yield* this.phrase(k, t, { harm: ['D', 'Bm', 'G', 'As'], mel: LAKE.slice(0, 11), beat: 1.2, vel: .33, keep: .7, pad: .13 }); return yield* this.phrase(k, t, { harm: r() < .5 ? ['G', 'D', 'Em', 'D'] : ['Bm', 'G', 'D'], beat: 1.3, dust: 1.6, dv: .25, pad: .14 }); }
  *_dusk(k, t) { return yield* this.phrase(k, t, { harm: EMBER_H, mel: EMBER, beat: 1.16, lh: .25, fill: .65, vel: .37, keep: .75, pad: .27, lp: .85 }); }
  *_night(k, t) { const r = this.e.rnd, end = t + 58 + 20 * r(), tones = [64, 67, 69, 71, 72, 76, 79]; for (const [m, v, w] of [[33, .3, 0], [40, .2, 5], [45, .17, 11], [r() < .5 ? 52 : 55, .1, 19]]) this.bow(k, t + w, m, end - t - w - 5 * r(), v, { att: 7, rel: 8, lp: .55, wet: .8 }); let x = t + 9 + 4 * r(); while (x < end - 6) { yield x; const m = tones[Math.floor(r() * tones.length)]; this.note(k, x, m, .15 + .12 * r(), { wet: 1 }); if (r() < .45) this.note(k, x + .9 + .8 * r(), m + (r() < .5 ? 7 : -5), .11, { wet: 1 }); x += 5 + 7 * r(); } yield end; return end + 8; }
  *_storm(k, t) { const r = this.e.rnd; for (let i = 0; i < 3; i++) { yield t; const d = 8 + 5 * r(); for (const [m, v] of [[26, .5], [38, .42], [39, .3], [45, .24]]) this.bow(k, t + r(), Math.max(34, m), d, v * (.75 + .3 * i), { att: d * .6, rel: 4, lp: .42, wet: .7 }); if (r() < .7) this.note(k, t + d * .62, 38, .3, { lp: .3, wet: 1 }); t += d + 5 + 6 * r(); } return t; }
  *_danger(k, t) { const r = this.e.rnd; let i = 0; while (true) { yield t; const d = 5.2, up = Math.min(1, .62 + i * .13), b = .92 - .16 * up; for (const [m, v] of [[57, .3], [58, .27], [45, .3]]) this.bow(k, t, m, d, v * up, { att: i ? 1.5 : .5, rel: 1.8, trem: 7.6, lp: .8, end: 1.25, wet: .35 }); this.bow(k, t, 34, d, .42 * up, { att: .8, rel: 1.5, lp: .5, wet: .3 }); if (i % 2) this.bow(k, t + 1, i % 4 === 1 ? 70 : 69, d - 1.4, .13 * up, { att: 2.4, rel: 1, lp: 1.6, wet: .8 }); for (let q = 0; q < d - .02; q += b) { this.note(k, t + q, 33, .62 * up, { lp: .22, wet: .15 }); this.note(k, t + q + .24, 33, .4 * up, { lp: .2, wet: .15 }); } if (r() < .35 && i > 1) this.note(k, t + 2.6, 46, .3, { lp: .5, wet: 1 }); t += Math.ceil(d / b) * b; i++; } }
  *_rescue(k, t) { t = yield* this.phrase(k, t, { harm: ['G', 'As'], beat: .98, pad: .34, lh: .26, dust: 1, dv: .3 }); t = yield* this.phrase(k, t, { harm: HOME_H, mel: HOME, beat: .93, lh: .44, rich: true, vel: .64, oct2: true, pad: .42, double: .3, lp: 1.15 }); yield t; for (const m of HARM.D.p) this.bow(k, t, m, 6, .3, { att: 1, rel: 5 }); this.note(k, t, 38, .4); this.note(k, t + .4, 57, .3); this.note(k, t + .9, 66, .3); this.note(k, t + 1.7, 74, .34, { wet: .9 }); this.note(k, t + 3.2, 81, .26, { wet: 1 }); return t + 12; }
  *_loss(k, t) { t = yield* this.phrase(k, t, { harm: ASH_H, mel: ASH, beat: 1.26, lh: .24, fill: .5, vel: .4, pad: .3, lp: .7 }); yield t; this.note(k, t + .5, 35, .26, { wet: .9 }); this.note(k, t + 2.4, 66, .18, { wet: 1 }); return t + 12; }
}
