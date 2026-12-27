import Phaser from 'phaser';
import { createFighter, inRange, attack, Fighter, vidaMaxima, dano, xpParaSubir } from '../../../shared/combat';
import { Progresso, salvar } from '../storage/save';
import { AREAS, TIPOS, Tipo, MISSOES } from '../world';
import { painel, Opcao } from '../ui/painel';

const CHAO = { minX: 30, maxX: 1890, minY: 300, maxY: 500 };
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

    this.add.rectangle(960, 150, 1920, 300, area.ceu);
    this.add.rectangle(960, 420, 1920, 240, area.chao);
    for (let x = 140; x < 1920; x += 330) this.add.triangle(x, 250, 0, 100, 70, 0, 140, 100, area.chao, 0.6);

    const max = this.vidaMax();
    this.hero = this.criar(this.save.x, this.save.y, max, 0x2f5fd0, 1);
    this.hero.data.hp = this.save.vida > 0 ? Math.min(this.save.vida, max) : max;

    const lista = area.inimigos.filter((n) => !(n === 'chefe' && this.save.chefeDerrotado) && !(n === 'capitao' && this.save.capitaoDerrotado));
    this.inimigos = lista.map((nome, i) => {
      const tipo = TIPOS[nome];
      const x = 650 + i * 480;
      return { ...this.criar(x, 330 + i * 70, Math.round(tipo.vida * area.forca), tipo.cor, tipo.escala), tipo };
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
    botao(650, 485, 34, 'Poção', () => this.beber());
    this.add.text(860, 12, 'Bolsa', caixa).setOrigin(1, 0).setDepth(1000).setInteractive().on('pointerdown', () => this.bolsa());
    if (this.save.area === 0) {
      this.criar(480, 305, 1, 0x2e8b7a, 1).view.setDepth(305);
      this.add.text(480, 165, 'Mestra Aiko (toque para falar)', { fontSize: '15px', color: '#16213a' }).setOrigin(0.5);
      this.add.rectangle(480, 260, 80, 110, 0, 0).setInteractive().on('pointerdown', () => this.falar());
    }
    const sair = () => { this.persist(); this.scene.start('menu'); };
    this.add.text(944, 12, 'Menu', caixa).setOrigin(1, 0).setDepth(1000).setInteractive().on('pointerdown', sair);

    // Tudo com profundidade de interface fica fixo na tela
    for (const o of this.children.list as any[]) if (o.depth >= 1000) o.setScrollFactor(0);
    this.cameras.main.setBounds(0, 0, 1920, 540).startFollow(this.hero.view, true);

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-J', () => this.golpear());
    kb.on('keydown-SPACE', () => this.golpear());
    kb.on('keydown-K', () => this.especial());
    kb.on('keydown-L', () => this.esquivar());
    kb.on('keydown-ESC', sair);
    kb.on('keydown-E', () => this.falar());
    kb.on('keydown-Q', () => this.beber());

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
      if (Math.hypot(dx, dy) > 420 && e.hp === e.maxHp) continue;
      if (!inRange(e, hero)) {
        const d = Math.hypot(dx, dy) || 1;
        this.mover(e, dx / d, dy / d, tipo.vel * delta);
        e.readyAt = Math.max(e.readyAt, agora + 450);
      } else {
        const imune = agora < this.imuneAte;
        if (attack(e, hero, agora, imune ? 0 : Math.round(tipo.dano * AREAS[this.save.area].forca), tipo.recarga) && !imune) {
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

    this.hud.setText(`${AREAS[this.save.area].nome} (níveis ${AREAS[this.save.area].niveis})\nNível ${this.save.nivel}  XP ${this.save.xp}/${xpParaSubir(this.save.nivel)}\nVida ${hero.hp}/${hero.maxHp}  Energia ${Math.floor(this.energia)}\nMoedas ${this.save.moedas}  Poções ${this.save.pocoes}${this.missaoTexto()}`);
    this.aviso.setText(hero.hp <= 0 ? 'Você foi derrotado. Toque para tentar de novo.'
      : vivos.length ? '' : 'Ilha livre! Volte ao barco pela borda esquerda.')
      .setVisible(this.aviso.text !== '');

    // A borda esquerda é o cais
    if (hero.hp > 0 && hero.x <= CHAO.minX) this.zarpar();
  }

  private zarpar() {
    this.persist();
    this.save.noMar = true;
    salvar(this.save).catch((e) => console.error('Falha ao salvar', e));
    this.scene.start('mar');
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
    for (const i of this.inimigos) if (inRange(hero, i.data)) this.ferir(i, this.forca());
  }

  private especial() {
    const hero = this.hero.data;
    if (hero.hp <= 0 || this.energia < 40) return;
    this.energia -= 40;
    const onda = this.add.circle(hero.x, hero.y - 30, 130, 0x7fd8ff, 0.5).setDepth(999);
    this.time.delayedCall(150, () => onda.destroy());
    for (const i of this.inimigos) {
      if (Math.hypot(i.data.x - hero.x, i.data.y - hero.y) < 140) this.ferir(i, this.forca() * 2);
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
    this.save.moedas += Math.ceil(i.tipo.xp / 4);
    if (Math.random() < 0.2) this.save.pocoes++;
    const m = MISSOES[this.save.missao];
    if (m && this.save.aceita && m.area === this.save.area && (m.area < 2 || i.tipo === TIPOS.chefe)) {
      this.save.abates = Math.min(m.meta, this.save.abates + 1);
    }
    while (this.save.xp >= xpParaSubir(this.save.nivel)) {
      this.save.xp -= xpParaSubir(this.save.nivel);
      this.save.nivel++;
      this.hero.data.maxHp = this.hero.data.hp = this.vidaMax();
    }
    if (i.tipo === TIPOS.chefe) this.save.chefeDerrotado = true;
    if (i.tipo === TIPOS.capitao) this.save.capitaoDerrotado = true;
    this.persist();
  }

  private vidaMax() {
    return vidaMaxima(this.save.nivel) + this.save.armadura * 30;
  }

  private forca() {
    return dano(this.save.nivel) + this.save.arma * 6;
  }

  private missaoTexto() {
    const m = MISSOES[this.save.missao];
    return m && this.save.aceita ? `\nMissão ${this.save.abates}/${m.meta}` : '';
  }

  private beber() {
    const hero = this.hero.data;
    if (hero.hp <= 0 || hero.hp >= hero.maxHp || this.save.pocoes < 1) return;
    this.save.pocoes--;
    hero.hp = Math.min(hero.maxHp, hero.hp + 60);
    this.persist();
  }

  private bolsa() {
    if (this.hero.data.hp <= 0) return;
    const s = this.save;
    painel(this, `Moedas: ${s.moedas}\nPoções: ${s.pocoes} (curam 60)\nArma nível ${s.arma} (dano ${this.forca()})\nArmadura nível ${s.armadura} (vida ${this.vidaMax()})`);
  }

  private falar() {
    const hero = this.hero.data, s = this.save;
    if (s.area !== 0 || hero.hp <= 0 || Math.hypot(hero.x - 480, hero.y - 305) > 170) return;
    const m = MISSOES[s.missao];
    // O chefe pode ter caído antes de a missão ser aceita
    if (m?.area === 2 && s.chefeDerrotado && s.aceita) s.abates = 1;
    const opcoes: Opcao[] = [];
    let fala = 'Você salvou a todos. Obrigada!';
    if (m && !s.aceita) {
      fala = m.texto;
      opcoes.push(['Aceitar missão', () => { s.aceita = true; s.abates = 0; this.persist(); }]);
    } else if (m && s.abates >= m.meta) {
      fala = 'Muito bem! Aqui está sua recompensa.';
      opcoes.push([`Receber ${m.premio} moedas`, () => { s.moedas += m.premio; s.missao++; s.aceita = false; s.abates = 0; this.persist(); }]);
    } else if (m) fala = `${m.texto}\nProgresso: ${s.abates}/${m.meta}`;

    const comprar = (preco: number, dar: () => void) => () => {
      if (s.moedas >= preco) { s.moedas -= preco; dar(); this.persist(); }
      this.falar();
    };
    opcoes.push([`Poção (25 moedas)`, comprar(25, () => s.pocoes++)]);
    for (const [item, nome] of [['arma', 'Arma'], ['armadura', 'Armadura']] as const) {
      const preco = (s[item] + 1) * 80;
      if (s[item] < 3) opcoes.push([`${nome} nível ${s[item] + 1} (${preco} moedas)`, comprar(preco, () => {
        s[item]++;
        hero.maxHp = this.vidaMax();
      })]);
    }
    painel(this, `${fala}\n\nSuas moedas: ${s.moedas}`, opcoes);
  }

  private persist() {
    const { hp, x, y } = this.hero.data;
    Object.assign(this.save, hp > 0 ? { vida: hp, x, y } : { vida: this.vidaMax(), x: 60, y: 400 });
    salvar(this.save).catch((e) => console.error('Falha ao salvar', e));
  }

  private piscar(a: Actor) {
    a.view.setAlpha(0.4);
    this.time.delayedCall(100, () => a.view.setAlpha(1));
  }
}
