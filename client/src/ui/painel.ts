import Phaser from 'phaser';

export type Opcao = [texto: string, acao: () => void];

/** Janela de conversa, loja e bolsa. A partida fica pausada enquanto está aberta. */
export function painel(cena: Phaser.Scene, texto: string, opcoes: Opcao[] = []) {
  document.getElementById('painel')?.remove();
  cena.scene.pause();
  const caixa = document.createElement('div');
  caixa.id = 'painel';
  const p = document.createElement('p');
  p.textContent = texto;
  const fechar = () => {
    caixa.remove();
    cena.input.keyboard?.resetKeys();
    cena.scene.resume();
  };
  caixa.append(p);
  for (const [rotulo, acao] of [...opcoes, ['Fechar', () => {}] as Opcao]) {
    const b = document.createElement('button');
    b.textContent = rotulo;
    b.onclick = () => { fechar(); acao(); };
    caixa.append(b);
  }
  document.body.append(caixa);
}
