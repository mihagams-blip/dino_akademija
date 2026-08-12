/**
 * Zagon aplikacije.
 * Vrstni red je pomemben: jezik → i18n → zvok (odklep ob prvem dotiku) →
 * čakajoča slovesnost (nagrada, ki je bila zapisana pred padcem) → zaslon.
 */

import * as store from '../engine/store.js';
import { register, go } from './scene-manager.js';
import { initFx } from './particles.js';

const boot = async () => {
  document.documentElement.lang = store.lang();

  // Zvok se sme odkleniti samo iz uporabnikove geste — na VSAK pointerdown,
  // ker iOS ob vrnitvi iz ozadja kontekst spet suspendira.
  const { unlock } = await import('../engine/audio.js');
  window.addEventListener('pointerdown', unlock, { passive: true });

  initFx(document.getElementById('fx'));

  // Registracija zaslonov
  const scenes = await Promise.all([
    import('../scenes/home.js'),
    import('../scenes/round.js'),
    import('../scenes/museum.js'),
    import('../scenes/ceremony.js'),
    import('../scenes/parent.js')
  ]);
  scenes.forEach((m) => register(m.scene));

  // Nagrada, zapisana pred slovesnostjo: če je app umrl vmes, jo predvajaj zdaj.
  const pending = store.pendingCeremony();
  if (pending) {
    await go('ceremony', { dinoId: pending.dinoId, mode: pending.mode, replay: true });
    return;
  }

  await go('home');
};

boot().catch((e) => {
  const box = document.getElementById('err');
  box.hidden = false;
  box.textContent = 'Zagon: ' + (e && e.message ? e.message : e);
  console.error(e);
});
