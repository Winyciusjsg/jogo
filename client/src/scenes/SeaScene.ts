import Phaser from 'phaser';
import { Progresso, salvar } from '../storage/save';
import { AREAS } from '../world';

export class SeaScene extends Phaser.Scene {
  private save!: Progresso;
  private barco!: Phaser.GameObjects.Container;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private stick = new Phaser.Math.Vector2();
  private stickId: number | null = null;
  private atracarBotao!: Phaser.GameObjects.Text;
  private perto = -1;

  constructor() { super('mar'); }

  create() {
    this.save = this.registry.get('save') as Progresso;
    this.stickId = null;
    this.stick.set(0, 0);
    this.add.rectangle(1200, 800, 2400, 1600, 0x1f6f9f);
    for (let i = 0; i < 140; i++) this.add.ellipse((i * 397) % 2400, (i * 211) % 1600, 34, 5, 0xffffff, 0.25);
    for (const a of AREAS) {
      const [x, y] = a.mapa;
      this.add.circle(x, y, 120, 0xe8d59a);
      this.add.circle(x, y, 92, a.chao);
      this.add.text(x, y, `${a.nome}\nníveis ${a.niveis}`, { fontSize: '18px', color: '#ffffff', align: 'center', stroke: '#16213a', strokeThickness: 4 }).setOrigin(0.5);
    }
    this.barco = this.add.container(this.save.barcoX, this.save.barcoY, [
      this.add.ellipse(0, 12, 80, 30, 0x7a4a24),
      this.add.rectangle(0, -18, 5, 56, 0x3b2412),
      this.add.triangle(22, -22, 0, 0, 0, 44, 36, 34, 0xf4ecd8),
      this.add.rectangle(10, -46, 20, 12, 0xc4432f),
    ]);
    this.cameras.main.setBounds(0, 0, 2400, 1600).startFollow(this.barco, true);

    const caixa = { fontSize: '20px', color: '#ffffff', backgroundColor: '#16213a', padding: { x: 14, y: 10 } };
    this.add.text(16, 12, 'Mar aberto', caixa).setScrollFactor(0);
    const sair = () => { this.persist(); this.scene.start('menu'); };
    this.add.text(944, 12, 'Menu', caixa).setOrigin(1, 0).setScrollFactor(0).setInteractive().on('pointerdown', sair);
    this.atracarBotao = this.add.text(700, 450, '', caixa).setOrigin(0.5).setScrollFactor(0).setInteractive()
      .on('pointerdown', () => this.atracar());

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-E', () => this.atracar());
    kb.on('keydown-ESC', sair);

    // Arraste em qualquer ponto para navegar
    let origem = new Phaser.Math.Vector2();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, sobre: unknown[]) => {
      if (sobre.length) return;
      this.stickId = p.id;
      origem = new Phaser.Math.Vector2(p.x, p.y);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id === this.stickId) this.stick.set(p.x - origem.x, p.y - origem.y).limit(60).scale(1 / 60);
    });
    const soltar = (p: Phaser.Input.Pointer) => {
      if (p.id !== this.stickId) return;
      this.stickId = null;
      this.stick.set(0, 0);
    };
    this.input.on('pointerup', soltar);
    this.input.on('pointerupoutside', soltar);

    const aoSair = () => this.persist();
    document.addEventListener('visibilitychange', aoSair);
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', aoSair));
  }

  update(_t: number, delta: number) {
    const k = this.keys;
    const dir = new Phaser.Math.Vector2(
      Number(k.D.isDown || k.RIGHT.isDown) - Number(k.A.isDown || k.LEFT.isDown),
      Number(k.S.isDown || k.DOWN.isDown) - Number(k.W.isDown || k.UP.isDown),
    ).normalize();
    if (this.stickId !== null) dir.copy(this.stick);
    this.barco.x = Phaser.Math.Clamp(this.barco.x + dir.x * 0.3 * delta, 40, 2360);
    this.barco.y = Phaser.Math.Clamp(this.barco.y + dir.y * 0.3 * delta, 60, 1560);
    if (Math.abs(dir.x) > 0.1) this.barco.scaleX = dir.x < 0 ? -1 : 1;

    this.perto = AREAS.findIndex((a) => Math.hypot(this.barco.x - a.mapa[0], this.barco.y - a.mapa[1]) < 190);
    this.atracarBotao.setVisible(this.perto >= 0);
    if (this.perto >= 0) this.atracarBotao.setText(`Atracar em ${AREAS[this.perto].nome}`);
  }

  private persist() {
    Object.assign(this.save, { noMar: true, barcoX: this.barco.x, barcoY: this.barco.y });
    salvar(this.save).catch((e) => console.error('Falha ao salvar', e));
  }

  private atracar() {
    if (this.perto < 0) return;
    this.persist();
    Object.assign(this.save, { noMar: false, area: this.perto, x: 80, y: 400 });
    salvar(this.save).catch((e) => console.error('Falha ao salvar', e));
    this.scene.start('game');
  }
}
