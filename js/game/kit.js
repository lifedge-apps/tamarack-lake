// What you carry into the ninety days: a few things everybody gets, and ten you choose.
export const TEN = 10;
export const ALWAYS = [['knife', 1], ['flashlight', 1], ['medkit', 1], ['map', 1], ['satradio', 1], ['matches', 12]];
export const KIT = [
  { id: 'axe', give: [['axe', 1]], d: 'Most firewood for your strength, and what log walls are made with.', hot: 'Heavy. A hatchet does nearly everything here.' },
  { id: 'hatchet', give: [['hatchet', 1]], d: 'Lighter and slower. Enough where nights are warm.' },
  { id: 'saw', give: [['saw', 1]], d: 'Quick, quiet cuts. Best beside an axe.' },
  { id: 'shovel', give: [['shovel', 1]], d: 'Roots and floors in half the time.', hot: 'Yams, and water under the sand, in half the time.' },
  { id: 'ferro', give: [['ferro', 1]], d: 'Thousands of sparks. Matches run out.' },
  { id: 'sleepbag', give: [['sleepbag', 1]], d: 'Worth more than any fire on a cold night.', hot: 'Far too warm for these nights.' },
  { id: 'blanket', give: [['blanket', 1]], d: 'Wear it by day, sleep in it at night.', hot: 'Something softer than the ground. The nights are warm.' },
  { id: 'tarp', give: [['tarp', 1]], d: 'A dry roof on the first evening.', hot: 'Shade from the first day, and a dry roof once the storms come.' },
  { id: 'pot', give: [['pot', 1]], d: 'Boils two {liters|quarts}. Safe water and hot tea.', hot: 'Boils two {liters|quarts}. You will drink four a day here.' },
  { id: 'bottle', give: [['bottle', 1]], d: 'Carries a {liter|quart}, and boils it too.' },
  { id: 'line', n: 'Line and hooks', give: [['hook', 25]], pic: 'hook', d: 'Twenty-five hooks. Fish are the steadiest food there is.' },
  { id: 'net', give: [['net', 1]], d: 'Fishes all night while you sleep.' },
  { id: 'wire', give: [['wire', 12]], d: 'Twelve snares that work without you.' },
  { id: 'bow', n: 'Bow and nine arrows', give: [['bow', 1], ['arrow', 9]], d: 'The only fair chance at big game.' },
  { id: 'cordage', n: 'Coil of cord', give: [['cordage', 30]], d: 'Thirty lengths you do not have to twist.' },
  { id: 'pemmican', give: [['pemmican', 8]], d: 'Five thousand calories that never spoil.' },
  { id: 'jerky', give: [['jerky', 12]], d: 'Dried meat. Light, and good from day one.' },
  { id: 'granola', n: 'Trail bars', give: [['granola', 16]], d: 'Small, sweet, and gone sooner than you think.' },
  { id: 'salt', give: [['salt', 1]], d: 'Keeps forty pieces of meat or fish.' },
  { id: 'headnet', give: [['headnet', 1]], d: 'For the blackflies and mosquitoes of the first weeks.', hot: 'Flies all day, mosquitoes all night. You will be glad of it.' },
  { id: 'photo', give: [['photo', 1]], d: 'Weighs nothing. Helps on the bad nights.' },
];
export const SUGGEST = {
  michigan: ['axe', 'sleepbag', 'ferro', 'pot', 'tarp', 'line', 'net', 'wire', 'bow', 'pemmican'],
  alaska: ['axe', 'sleepbag', 'ferro', 'pot', 'tarp', 'line', 'net', 'wire', 'bow', 'pemmican'],
  australia: ['hatchet', 'tarp', 'ferro', 'pot', 'bottle', 'line', 'net', 'bow', 'headnet', 'pemmican'],
};
export function packKit(inv, kit, world) { // fills the pack on the beach
  inv.packed = true; for (const [id, n] of ALWAYS) inv.add(id, n); if (world === 'alaska') inv.add('bearspray', 1); for (const k of kit) for (const [id, n] of KIT.find((q) => q.id === k)?.give || []) inv.add(id, n);
  const want = ['axe', 'hatchet', 'knife', 'flashlight', 'bow', 'saw', 'bearspray', 'bottle'].filter((id) => inv.own(id)); inv.quick = Array.from({ length: 8 }, (_, i) => want[i] || null);
}
