/* ACHIEVEMENT POINTS (0.1.70i): added up by the server from the achievements in the save, instead of taking the game's number.
   A new achievement has to be true for the save it first shows up in. Ones that aren't are remembered (audit/<player>.unmet)
   and give no points until they are. Ones from an earlier accepted save count as they are: some goals have changed since. */
const { withSave, G } = require('./rules');
/* things you can have for a moment and then not: coins or Platinum held, gear owned or worn */
const PASSING = /^(p_100|hold1m|gear5|legend|set_(bronze|iron|steel|mith|ebony|moon|ember|star))$/;
function achPoints(prev, next, unmet = []) {
  const list = G('ACHIEVEMENTS').filter(a => next.ach?.[a.id]), was = new Set(Array.isArray(unmet) ? unmet : []), out = { ap: 0, unmet: [] };
  withSave(next, () => {
    for (const a of list) {
      let ok = true;
      if (!PASSING.test(a.id) && (was.has(a.id) || !prev?.ach?.[a.id])) { try { ok = a.progress() >= a.goal; } catch (e) {} }
      if (!ok) out.unmet.push(a.id); else if (next.ach[a.id] !== 'ready') out.ap += a.pts;   // 0.1.106a: the points come when it's collected
    }
  });
  return out;
}
module.exports = { achPoints, PASSING };
