import Phaser from 'phaser';
import { createFighter, inRange, attack, Fighter, vidaMaxima, dano, xpParaSubir } from '../../../shared/combat';
import { Progresso, salvar } from '../storage/save';
import { AREAS, TIPOS, Tipo } from '../world';

const CHAO = { minX: 30, maxX: 930, minY: 300, maxY: 500 };
const BASE = { x: 120, y: 420 };

type Actor = { data: Fighter; view: Phaser.GameObjects.Container; barra: Phaser.GameObjects.Rectangle; escala: number };
type Inimigo = Actor & { tipo: Tipo };

export class GameScene extends Phaser.Scene {
  private hero!: Actor;
  private inimigos: Inimigo[] = [];
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private stick = new Phaser.Math.Vector2();
  private stickId: number | null = null;
  private knob!: Phaser.GameObjects.Arc;
  private hud!: Phaser.GameObjects.Text;
  private aviso!: Phaser.GameObjects.Text;
  private save!: Progresso;
  private energia = 100;
  private imuneAte = 0;

  constructor() { super('game'); }

  create() {
    this.save = this.registry.get('save') as Progresso;
    const area = AREAS[this.save.area];
    this.stickId = null;
    this.stick.set(0, 0);
    this.energia = 100;
    this.imuneAte = 0;

    this.add.rectangle(480, 150, 960, 300, area.ceu);
    this.add.rectangle(480, 420, 960, 240, area.chao);

    const max = vidaMaxima(this.save.nivel);
    this.hero = this.criar(this.save.x, this.save.y, max, 0x2f5fd0, 1);
    this.hero.data.hp = this.save.vida > 0 ? Math.min(this.save.vida, max) : max;

    const lista = area.inimigos.filter((n) => !(n === 'chefe' && this.save.chefeDerrotado));
    this.inimigos = lista.map((nome, i) => {
      const tipo = TIPOS[nome];
      const x = this.save.x > 480 ? 150 + i * 110 : 820 - i * 110;
      return { ...this.criar(x, 330 + i * 70, tipo.vida, tipo.cor, tipo.escala), tipo };
    });

    this.add.circle(BASE.x, BASE.y, 70, 0x000000, 0.25).setDepth(1000);
    this.knob = this.add.circle(BASE.x, BASE.y, 30, 0xffffff, 0.7).setDepth(1001);
    const botao = (x: number, y: number, r: number, texto: string, acao: () => void) => {
      this.add.circle(x, y, r, 0xffffff, 0.85).setDepth(1000).setInteractive().on('pointerdown', acao);
      this.add.text(x, y, texto, { fontSize: '16px', color: '#16213a' }).setOrigin(0.5).setDepth(1001);
    };
    botao(850, 430, 56, 'Atacar', () => this.golpear());
    botao(740, 470, 40, 'Especial', () => this.especial());
    botao(850, 320, 40, 'Esquiva', () => this.esquivar());

    const caixa = { fontSize: '18px', color: '#ffffff', backgroundColor: '#16213a', padding: { x: 10, y: 6 } };
    this.hud = this.add.text(16, 12, '', caixa).setDepth(1000);
    this.aviso = this.add.text(480, 180, '', caixa).setOrigin(0.5).setDepth(1000);
    const sair = () => { this.persist(); this.scene.start('menu'); };
    this.add.text(944, 12, 'Menu', caixa).setOrigin(1, 0).setDepth(1000).setInteractive().on('pointerdown', sair);

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-J', () => this.golpear());
    kb.on('keydown-SPACE', () => this.golpear());
    kb.on('keydown-K', () => this.especial());
    kb.on('keydown-L', () => this.esquivar());
    kb.on('keydown-ESC', sair);

    this.input.addPointer(2);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, sobre: unknown[]) => {
      if (sobre.length) return;
      if (this.hero.data.hp <= 0) return this.scene.restart();
      if (p.x < 480) { this.stickId = p.id; this.moverStick(p); }
      else this.golpear();
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.id === this.stickId) this.moverStick(p); });
    const soltar = (p: Phaser.Input.Pointer) => {
      if (p.id !== this.stickId) return;
      this.stickId = null;
      this.stick.set(0, 0);
      this.knob.setPosition(BASE.x, BASE.y);
    };
    this.input.on('pointerup', soltar);
    this.input.on('pointerupoutside', soltar);

    this.time.addEvent({ delay: 3000, loop: true, callback: () => this.persist() });
    const aoSair = () => this.persist();
    document.addEventListener('visibilitychange', aoSair);
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', aoSair));
  }

  update(_t: number, delta: number) {
    const hero = this.hero.data, k = this.keys, agora = this.time.now;
    this.energia = Math.min(100, this.energia + 0.008 * delta);
    if (hero.hp > 0) {
      const dir = new Phaser.Math.Vector2(
        Number(k.D.isDown || k.RIGHT.isDown) - Number(k.A.isDown || k.LEFT.isDown),
        Number(k.S.isDown || k.DOWN.isDown) - Number(k.W.isDown || k.UP.isDown),
      ).normalize();
      if (this.stickId !== null) dir.copy(this.stick);
      this.mover(hero, dir.x, dir.y, 0.26 * delta);
    }

    const vivos = this.inimigos.filter((i) => i.data.hp > 0);
    for (const { data: e, tipo } of vivos) {
      if (hero.hp <= 0) break;
      const dx = hero.x - e.x, dy = hero.y - e.y;
      e.facing = dx < 0 ? -1 : 1;
      if (!inRange(e, hero)) {
        const d = Math.hypot(dx, dy) || 1;
        this.mover(e, dx / d, dy / d, tipo.vel * delta);
        e.readyAt = Math.max(e.readyAt, agora + 450);
      } else {
        const imune = agora < this.imuneAte;
        if (attack(e, hero, agora, imune ? 0 : tipo.dano, tipo.recarga) && !imune) {
          this.piscar(this.hero);
          if (hero.hp === 0) this.persist();
        }
      }
    }

    for (const a of [this.hero, ...this.inimigos]) {
      a.view.setPosition(a.data.x, a.data.y).setDepth(a.data.y)
        .setScale(a.data.facing * a.escala, a.escala).setVisible(a === this.hero || a.data.hp > 0);
      a.barra.scaleX = a.data.hp / a.data.maxHp;
    }

    const ultima = this.save.area === AREAS.length - 1;
    this.hud.setText(`${AREAS[this.save.area].nome}\nNível ${this.save.nivel}  XP ${this.save.xp}/${xpParaSubir(this.save.nivel)}\nVida ${hero.hp}/${hero.maxHp}  Energia ${Math.floor(this.energia)}`);
    this.aviso.setText(hero.hp <= 0 ? 'Você foi derrotado. Toque para tentar de novo.'
      : vivos.length ? '' : ultima ? 'A Fortaleza Rubra está livre!' : 'Caminho livre! Siga para a direita.')
      .setVisible(this.aviso.text !== '');

    // Passagem entre áreas
    if (hero.hp > 0 && !ultima && !vivos.length && hero.x >= CHAO.maxX) this.viajar(1);
    else if (hero.hp > 0 && this.save.area > 0 && hero.x <= CHAO.minX) this.viajar(-1);
  }

  private viajar(passo: 1 | -1) {
    this.save.area += passo;
    Object.assign(this.save, { x: passo > 0 ? 60 : 900, y: this.hero.data.y, vida: this.hero.data.hp });
    salvar(this.save).catch((e) => console.error('Falha ao salvar', e));
    this.scene.restart();
  }

  private criar(x: number, y: number, hp: number, cor: number, escala: number): Actor {
    const barra = this.add.rectangle(0, -112, 44, 6, 0x7dff7a);
    const view = this.add.container(x, y, [
      this.add.ellipse(0, 0, 56, 18, 0x000000, 0.3),
      this.add.rectangle(0, -34, 36, 56, cor),
      this.add.circle(0, -80, 20, 0xf3cda5),
      this.add.circle(9, -82, 3, 0x16213a),
      barra,
    ]);
    return { data: createFighter(x, y, hp), view, barra, escala };
  }

  private mover(f: Fighter, dx: number, dy: number, passo: number) {
    f.x = Phaser.Math.Clamp(f.x + dx * passo, CHAO.minX, CHAO.maxX);
    f.y = Phaser.Math.Clamp(f.y + dy * passo * 0.7, CHAO.minY, CHAO.maxY);
    if (Math.abs(dx) > 0.1) f.facing = dx < 0 ? -1 : 1;
  }

  private moverStick(p: Phaser.Input.Pointer) {
    this.stick.set(p.x - BASE.x, p.y - BASE.y).limit(60);
    this.knob.setPosition(BASE.x + this.stick.x, BASE.y + this.stick.y);
    this.stick.scale(1 / 60);
  }

  private golpear() {
    const hero = this.hero.data;
    if (hero.hp <= 0) return this.scene.restart();
    if (this.time.now < hero.readyAt) return;
    hero.readyAt = this.time.now + 350;
    const marca = this.add.circle(hero.x + 50 * hero.facing, hero.y - 40, 18, 0xffffff, 0.8).setDepth(999);
    this.time.delayedCall(90, () => marca.destroy());
    for (const i of this.inimigos) if (inRange(hero, i.data)) this.ferir(i, dano(this.save.nivel));
  }

  private especial() {
    const hero = this.hero.data;
    if (hero.hp <= 0 || this.energia < 40) return;
    this.energia -= 40;
    const onda = this.add.circle(hero.x, hero.y - 30, 130, 0x7fd8ff, 0.5).setDepth(999);
    this.time.delayedCall(150, () => onda.destroy());
    for (const i of this.inimigos) {
      if (Math.hypot(i.data.x - hero.x, i.data.y - hero.y) < 140) this.ferir(i, dano(this.save.nivel) * 2);
    }
  }

  private esquivar() {
    const hero = this.hero.data;
    if (hero.hp <= 0 || this.energia < 20 || this.time.now < this.imuneAte) return;
    this.energia -= 20;
    this.imuneAte = this.time.now + 400;
    this.mover(hero, hero.facing, 0, 100);
    this.piscar(this.hero);
  }

  private ferir(i: Inimigo, valor: number) {
    if (i.data.hp <= 0) return;
    i.data.hp = Math.max(0, i.data.hp - valor);
    this.piscar(i);
    if (i.data.hp > 0) return;
    this.save.vitorias++;
    this.save.xp += i.tipo.xp;
    while (this.save.xp >= xpParaSubir(this.save.nivel)) {
      this.save.xp -= xpParaSubir(this.save.nivel);
      this.save.nivel++;
      this.hero.data.maxHp = this.hero.data.hp = vidaMaxima(this.save.nivel);
    }
    if (i.tipo === TIPOS.chefe) this.save.chefeDerrotado = true;
    this.persist();
  }

  private persist() {
    const { hp, x, y } = this.hero.data;
    Object.assign(this.save, hp > 0 ? { vida: hp, x, y } : { vida: vidaMaxima(this.save.nivel), x: 60, y: 400 });
    salvar(this.save).catch((e) => console.error('Falha ao salvar', e));
  }

  private piscar(a: Actor) {
    a.view.setAlpha(0.4);
    this.time.delayedCall(100, () => a.view.setAlpha(1));
  }
}
