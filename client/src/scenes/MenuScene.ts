import Phaser from 'phaser';
import { INICIAL, Progresso, salvar } from '../storage/save';

export class MenuScene extends Phaser.Scene {
  constructor() { super('menu'); }

  create() {
    const save = this.registry.get('save') as Progresso;
    const backup = document.getElementById('backup')!;
    backup.hidden = false;
    this.events.once('shutdown', () => (backup.hidden = true));

    this.add.rectangle(480, 270, 960, 540, 0x16213a);
    this.add.text(480, 100, 'Meu RPG', { fontSize: '56px', color: '#f2a93b' }).setOrigin(0.5);
    this.add.text(480, 165, `Nível ${save.nivel}, ${save.vitorias} vitórias`, { fontSize: '20px', color: '#ffffff' }).setOrigin(0.5);

    const botao = (y: number, texto: string, acao: () => void) => {
      const b = this.add.text(480, y, texto, {
        fontSize: '26px', color: '#16213a', backgroundColor: '#ffffff',
        fixedWidth: 360, align: 'center', padding: { y: 12 },
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      b.on('pointerup', acao);
      return b;
    };

    botao(240, 'Continuar', () => this.scene.start(save.noMar ? 'mar' : 'game'));
    let confirmar = false;
    const novo = botao(310, 'Novo jogo', async () => {
      if (!confirmar) {
        confirmar = true;
        novo.setText('Apagar progresso? Toque de novo');
        novo.setFontSize(19);
        return;
      }
      Object.assign(save, INICIAL);
      await salvar(save);
      this.scene.start('game');
    });
    botao(380, 'Multiplayer (em breve)', () => {}).setAlpha(0.4);
  }
}
