import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import { SeaScene } from './scenes/SeaScene';
import { MenuScene } from './scenes/MenuScene';
import { carregar, exportar, importar } from './storage/save';

// Pede ao navegador para não apagar os dados sozinho
navigator.storage?.persist?.();
const progresso = await carregar();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'jogo',
  width: 960,
  height: 540,
  backgroundColor: '#8fd0e8',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [MenuScene, GameScene, SeaScene],
  callbacks: { preBoot: (g) => g.registry.set('save', progresso) },
});

document.getElementById('exportar')!.onclick = () => exportar();
const arquivo = document.getElementById('arquivo') as HTMLInputElement;
document.getElementById('importar')!.onclick = () => arquivo.click();
arquivo.onchange = async () => {
  try {
    await importar(arquivo.files![0]);
    location.reload();
  } catch {
    alert('Esse arquivo não é um backup válido do jogo.');
  }
};

// Pausa a partida quando o celular está na vertical
const vertical = window.matchMedia('(orientation: portrait)');
const ajustar = () => (vertical.matches ? game.pause() : game.resume());
vertical.addEventListener('change', ajustar);
game.events.once('ready', ajustar);
