import Phaser from 'phaser';
import { attack, createFighter, inRange, Fighter, vidaMaxima, dano, xpParaSubir } from '../../../shared/combat';
import { Progresso, salvar } from '../storage/save';

const CHAO = { minX: 30, maxX: 930, minY: 300, maxY: 500 };
const BASE = { x: 120, y: 420 }; // centro do joystick

type Actor = { data: Fighter; view: Phaser.GameObjects.Container };

export class GameScene extends Phaser.Scene {
  private hero!: Actor;
  private enemy!: Actor;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private stick = new Phaser.Math.Vector2();
  private stickId: number | null = null;
  private knob!: Phaser.GameObjects.Arc;
  private hud!: Phaser.GameObjects.Text;
  private save!: Progresso;
  private energia = 100;
  private imuneAte = 0;

  constructor() { super('game'); }

  create() {
    this.stickId = null;
    this.stick.set(0, 0);
    this.add.rectangle(480, 410, 960, 260, 0x6fae5a);
    this.add.rectangle(480, 282, 960, 6, 0x4c8040);

    this.save = this.registry.get('save') as Progresso;
    this.energia = 100;
    this.imuneAte = 0;
    const max = vidaMaxima(this.save.nivel);
    this.hero = this.makeActor(this.save.x, this.save.y, max, 0x2f5fd0);
    this.hero.data.hp = this.save.vida > 0 ? Math.min(this.save.vida, max) : max;
    this.enemy = this.makeActor(720, 400, this.vidaInimigo(), 0xc4432f);

    this.add.circle(BASE.x, BASE.y, 70, 0x000000, 0.25).setDepth(1000);
    this.knob = this.add.circle(BASE.x, BASE.y, 30, 0xffffff, 0.7).setDepth(1001);
    this.add.circle(850, 430, 58, 0xf2a93b, 0.9).setDepth(1000);
    this.add.text(850, 430, 'Atacar', { fontSize: '22px', color: '#16213a' }).setOrigin(0.5).setDepth(1001);
    this.hud = this.add.text(20, 16, '', { fontSize: '22px', color: '#16213a' }).setDepth(1000);

    const botao = (x: number, y: number, texto: string, acao: () => void) => {
      this.add.circle(x, y, 40, 0xffffff, 0.85).setDepth(1000).setInteractive().on('pointerdown', acao);
      this.add.text(x, y, texto, { fontSize: '15px', color: '#16213a' }).setOrigin(0.5).setDepth(1001);
    };
    botao(740, 470, 'Especial', () => this.especial());
    botao(850, 320, 'Esquiva', () => this.esquivar());
    const sair = () => { this.persist(); this.scene.start('menu'); };
    this.add.text(940, 16, 'Menu', { fontSize: '22px', color: '#ffffff', backgroundColor: '#16213a', padding: { x: 10, y: 6 } })
      .setOrigin(1, 0).setDepth(1000).setInteractive().on('pointerdown', sair);

    const kb = this.input.keyboard!;
    kb.on('keydown-K', () => this.especial());
    kb.on('keydown-L', () => this.esquivar());
    kb.on('keydown-ESC', sair);
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-J', () => this.press());
    kb.on('keydown-SPACE', () => this.press());

    this.input.addPointer(2);

    // Salva a cada 3 s e quando o app vai para segundo plano
    this.time.addEvent({ delay: 3000, loop: true, callback: () => this.persist() });
    const aoSair = () => this.persist();
    document.addEventListener('visibilitychange', aoSair);
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', aoSair));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, sobre: unknown[]) => {
      if (sobre.length) return; // toque em um botão
      if (this.hero.data.hp <= 0) return this.scene.restart();
      if (p.x < 480) { this.stickId = p.id; this.moveStick(p); }
      else this.press();
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.id === this.stickId) this.moveStick(p); });
    const release = (p: Phaser.Input.Pointer) => {
      if (p.id !== this.stickId) return;
      this.stickId = null;
      this.stick.set(0, 0);
      this.knob.setPosition(BASE.x, BASE.y);
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
  }

  update(_time: number, delta: number) {
    const hero = this.hero.data, enemy = this.enemy.data, k = this.keys;
    this.energia = Math.min(100, this.energia + 0.008 * delta);
    if (hero.hp > 0) {
      const dir = new Phaser.Math.Vector2(
        Number(k.D.isDown || k.RIGHT.isDown) - Number(k.A.isDown || k.LEFT.isDown),
        Number(k.S.isDown || k.DOWN.isDown) - Number(k.W.isDown || k.UP.isDown),
      ).normalize();
      if (this.stickId !== null) dir.copy(this.stick);
      this.move(hero, dir.x, dir.y, 0.26 * delta);
    }

    // IA: persegue e ataca quando alcança
    if (enemy.hp > 0 && hero.hp > 0) {
      const dx = hero.x - enemy.x, dy = hero.y - enemy.y;
      enemy.facing = dx < 0 ? -1 : 1;
      if (!inRange(enemy, hero)) {
        const d = Math.hypot(dx, dy) || 1;
        this.move(enemy, dx / d, dy / d, 0.11 * delta);
        enemy.readyAt = Math.max(enemy.readyAt, this.time.now + 450); // tempo de reação
      } else if (attack(enemy, hero, this.time.now, this.time.now < this.imuneAte ? 0 : 8 + this.save.nivel * 2, 1100) && this.time.now >= this.imuneAte) {
        this.flash(this.hero);
        if (hero.hp === 0) this.persist();
      }
    }

    for (const a of [this.hero, this.enemy]) {
      a.view.setPosition(a.data.x, a.data.y).setDepth(a.data.y).setScale(a.data.facing, 1);
    }
    this.hud.setText(hero.hp > 0
      ? `Nível ${this.save.nivel}  XP ${this.save.xp}/${xpParaSubir(this.save.nivel)}\nVida ${hero.hp}/${hero.maxHp}  Energia ${Math.floor(this.energia)}\nInimigo ${enemy.hp}`
      : 'Você foi derrotado. Toque ou aperte J para recomeçar.');
  }

  private makeActor(x: number, y: number, hp: number, color: number): Actor {
    const view = this.add.container(x, y, [
      this.add.ellipse(0, 0, 56, 18, 0x000000, 0.3),
      this.add.rectangle(0, -34, 36, 56, color),
      this.add.circle(0, -80, 20, 0xf3cda5),
      this.add.circle(9, -82, 3, 0x16213a),
    ]);
    return { data: createFighter(x, y, hp), view };
  }

  private move(f: Fighter, dx: number, dy: number, step: number) {
    f.x = Phaser.Math.Clamp(f.x + dx * step, CHAO.minX, CHAO.maxX);
    f.y = Phaser.Math.Clamp(f.y + dy * step * 0.7, CHAO.minY, CHAO.maxY);
    if (Math.abs(dx) > 0.1) f.facing = dx < 0 ? -1 : 1;
  }

  private moveStick(p: Phaser.Input.Pointer) {
    this.stick.set(p.x - BASE.x, p.y - BASE.y).limit(60);
    this.knob.setPosition(BASE.x + this.stick.x, BASE.y + this.stick.y);
    this.stick.scale(1 / 60);
  }

  private press() {
    const hero = this.hero.data, enemy = this.enemy.data;
    if (hero.hp <= 0) return this.scene.restart();
    const hit = attack(hero, enemy, this.time.now, dano(this.save.nivel), 350);
    if (hit === null) return;
    const golpe = this.add.circle(hero.x + 50 * hero.facing, hero.y - 40, 18, 0xffffff, 0.8).setDepth(999);
    this.time.delayedCall(90, () => golpe.destroy());
    if (hit) this.acertou();
  }

  private especial() {
    const hero = this.hero.data, enemy = this.enemy.data;
    if (hero.hp <= 0 || this.energia < 40) return;
    this.energia -= 40;
    const onda = this.add.circle(hero.x, hero.y - 30, 130, 0x7fd8ff, 0.5).setDepth(999);
    this.time.delayedCall(150, () => onda.destroy());
    if (enemy.hp > 0 && Math.hypot(enemy.x - hero.x, enemy.y - hero.y) < 140) {
      enemy.hp = Math.max(0, enemy.hp - dano(this.save.nivel) * 2);
      this.acertou();
    }
  }

  private esquivar() {
    const hero = this.hero.data;
    if (hero.hp <= 0 || this.energia < 20 || this.time.now < this.imuneAte) return;
    this.energia -= 20;
    this.imuneAte = this.time.now + 400;
    this.move(hero, hero.facing, 0, 100);
    this.flash(this.hero);
  }

  private vidaInimigo() {
    return 60 + (this.save.nivel - 1) * 15;
  }

  private acertou() {
    const hero = this.hero.data, enemy = this.enemy.data;
    this.flash(this.enemy);
    if (enemy.hp > 0) return;
    this.save.vitorias++;
    this.save.xp += 25;
    if (this.save.xp >= xpParaSubir(this.save.nivel)) {
      this.save.xp = 0;
      this.save.nivel++;
      hero.maxHp = hero.hp = vidaMaxima(this.save.nivel);
    }
    this.persist();
    this.enemy.view.setVisible(false);
    this.time.delayedCall(1500, () => {
      Object.assign(enemy, createFighter(hero.x < 480 ? 880 : 80, 400, this.vidaInimigo()));
      this.enemy.view.setVisible(true);
    });
  }

  private persist() {
    const { hp, x, y } = this.hero.data;
    // Derrotado volta ao começo com a vida cheia
    Object.assign(this.save, hp > 0 ? { vida: hp, x, y } : { vida: vidaMaxima(this.save.nivel), x: 250, y: 400 });
    salvar(this.save).catch((e) => console.error('Falha ao salvar', e));
  }

  private flash(a: Actor) {
    a.view.setAlpha(0.4);
    this.time.delayedCall(100, () => a.view.setAlpha(1));
  }
}
