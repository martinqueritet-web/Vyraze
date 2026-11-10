import { NodeIO } from '@gltf-transform/core';
const io = new NodeIO();
for (const [f, m] of [['modular_urban_apartments_facade', 'door_window_small_03'], ['modular_urban_apartments_facade', 'window_offset_small_01'], ['modular_factory_facade', 'window_tall_large_03'], ['modular_factory_facade', 'door_garage_door_01'], ['modular_factory_facade','door_window_small_01']]) {
  const doc = await io.read(`cache/${f}/${f}.gltf`); const N = doc.getRoot().listScenes()[0].listChildren(); const T = N.find(n => n.getName() === m).getTranslation();
  console.log(m, N.filter(n => { const t = n.getTranslation(); return Math.abs(t[0] - T[0]) < 0.01 && Math.abs(t[1] - T[1]) < 0.01; }).map(n => n.getName()).join(' '));
}
