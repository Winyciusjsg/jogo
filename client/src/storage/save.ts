// Progresso local em IndexedDB, com cópia de reserva e verificação de integridade
export interface Progresso { vitorias: number; vida: number; x: number; y: number; nivel: number; xp: number; area: number; chefeDerrotado: boolean;
  moedas: number; pocoes: number; arma: number; armadura: number; missao: number; aceita: boolean; abates: number;
  noMar: boolean; barcoX: number; barcoY: number; capitaoDerrotado: boolean; }
interface Registro { versao: 1; dados: Progresso; soma: number; }

export const INICIAL: Progresso = { vitorias: 0, vida: 100, x: 250, y: 400, nivel: 1, xp: 0, area: 0, chefeDerrotado: false,
  moedas: 0, pocoes: 1, arma: 0, armadura: 0, missao: 0, aceita: false, abates: 0,
  noMar: false, barcoX: 580, barcoY: 1200, capitaoDerrotado: false };
let bloqueado = false; // evita sobrescrever um backup recém-importado

const somar = (d: Progresso) =>
  [...JSON.stringify(d)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
const empacotar = (dados: Progresso): Registro => ({ versao: 1, dados, soma: somar(dados) });
const valido = (r: any): r is Registro => r?.versao === 1 && !!r.dados && r.soma === somar(r.dados);

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const pedido = indexedDB.open('meu-rpg', 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('saves');
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => erro(pedido.error);
  });
}

async function ler(chave: string): Promise<unknown> {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const pedido = db.transaction('saves').objectStore('saves').get(chave);
    pedido.onsuccess = () => { db.close(); ok(pedido.result); };
    pedido.onerror = () => { db.close(); erro(pedido.error); };
  });
}

export async function carregar(): Promise<Progresso> {
  for (const chave of ['principal', 'reserva']) {
    const r = await ler(chave);
    if (valido(r)) return { ...INICIAL, ...r.dados };
  }
  return { ...INICIAL };
}

export async function salvar(dados: Progresso): Promise<void> {
  if (bloqueado) return;
  const registro = empacotar({ ...dados });
  const db = await abrir();
  return new Promise((ok, erro) => {
    const tx = db.transaction('saves', 'readwrite');
    const loja = tx.objectStore('saves');
    const anterior = loja.get('principal');
    anterior.onsuccess = () => {
      if (valido(anterior.result)) loja.put(anterior.result, 'reserva');
      loja.put(registro, 'principal');
    };
    tx.oncomplete = () => { db.close(); ok(); };
    tx.onerror = () => { db.close(); erro(tx.error); };
  });
}

export async function exportar() {
  const texto = JSON.stringify(empacotar(await carregar()));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  link.download = 'meu-rpg-backup.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export async function importar(arquivo: File) {
  const r = JSON.parse(await arquivo.text());
  if (!valido(r)) throw new Error('Backup inválido');
  await salvar(r.dados);
  bloqueado = true;
}
