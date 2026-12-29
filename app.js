const STEVE = 'https://minotar.net/skin/MHF_Steve';
let db;
const app = document.getElementById('app');
const $ = s => app.querySelector(s);
let visor = null, admin = false;

const PLAYER = [['p_nome','Nome'],['p_nick','Nome utilizado no Minecraft'],['p_idade','Idade','number'],['p_pronomes','Pronomes'],['p_discord','Nome do Discord']];
const PERSONAGEM = [['c_nome','Nome'],['c_idade','Idade','number'],['c_pronome','Pronome'],['c_personalidade','Personalidade','area'],['c_ocupacao','Ocupação/especialização/formação atual'],['c_historia','História','area'],['c_objetivo','Objetivo da busca por Sempiternos','area']];

const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const carregando = sim => document.getElementById('load').classList.toggle('fim', !sim);

function tela(html) {
  if (visor) { visor.dispose(); visor = null; }
  app.innerHTML = html;
  scrollTo(0, 0);
}

function mostrarSkin(skin) {
  visor = new skinview3d.SkinViewer({ canvas: $('.palco'), width: 300, height: 400, skin: skin || STEVE });
  visor.animation = new skinview3d.IdleAnimation();
  visor.autoRotate = true;
}

function telaLogin(criando = false) {
  tela(`<div class="duas">
    <div><img class="arte" src="img/torre.jpg" alt="Torre de blocos em volta do sol">
      <p class="frase">O que foi esquecido <b>nunca</b><br>deixou de existir.</p></div>
    <form>
      <h2>${criando ? 'Criar conta' : 'Entrar'}</h2>
      <label>Nome de usuário<input name="u" required pattern="[A-Za-z0-9_]{3,20}" title="3 a 20 letras, números ou _" autocomplete="username"></label>
      <label>Senha<input name="s" type="password" required minlength="6" autocomplete="${criando ? 'new-password' : 'current-password'}"></label>
      <p class="erro" role="alert"></p>
      <button>${criando ? 'Criar conta' : 'Entrar'}</button>
      <p><button type="button" class="link">${criando ? 'Já tenho conta' : 'Não tenho conta'}</button></p>
    </form></div>`);
  $('.link').onclick = () => telaLogin(!criando);
  $('form').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, botao = f.querySelector('button');
    botao.disabled = true;
    const dados = { email: f.u.value.trim().toLowerCase() + '@sempterno.app', password: f.s.value };
    const { data, error } = criando ? await db.auth.signUp(dados) : await db.auth.signInWithPassword(dados);
    botao.disabled = false;
    if (error) $('.erro').textContent = criando ? 'Não foi possível criar a conta: ' + error.message : 'Usuário ou senha incorretos.';
    else if (!data.session) $('.erro').textContent = 'Desative "Confirm email" no Supabase e tente outro usuário.';
    else inicio();
  };
}

async function inicio() {
  carregando(true);
  const { data: { session } } = await db.auth.getSession();
  document.getElementById('sair').hidden = !session;
  if (!session) { telaLogin(); return carregando(false); }
  admin = session.user.app_metadata.role === 'admin';
  const { data, error } = await db.from('fichas').select('*').order('criado_em');
  if (error) {
    tela(`<p class="erro">Não foi possível carregar as fichas: ${esc(error.message)}</p><button>Tentar de novo</button>`);
    $('button').onclick = inicio;
  } else if (admin) await listaAdmin(data);
  else if (!data.length) {
    tela(`<img class="arte" src="img/campo.jpg" alt="Paisagem de blocos na névoa">
      <h2>Você ainda não tem um personagem</h2><button>Criar personagem</button>`);
    $('button').onclick = () => formulario();
  } else {
    const f = data[0];
    tela(`<h2>Seu personagem</h2><button class="card"><canvas class="palco"></canvas>${esc(f.c_nome)}<br>Ver ficha</button>`);
    mostrarSkin(f.skin);
    visor.controls.enabled = false;
    $('.card').onclick = () => verFicha(f);
  }
  carregando(false);
}

async function listaAdmin(fichas) {
  tela(`<h2>Fichas criadas (${fichas.length})</h2><div class="grade"></div>`);
  if (!fichas.length) return $('.grade').textContent = 'Nenhuma ficha ainda. Elas aparecem aqui quando os players criarem.';
  const foto = new skinview3d.SkinViewer({ width: 240, height: 320, preserveDrawingBuffer: true, renderPaused: true });
  for (const f of fichas) {
    await Promise.resolve(foto.loadSkin(f.skin || STEVE)).catch(() => foto.loadSkin(null));
    foto.render();
    const card = document.createElement('button');
    card.className = 'card';
    card.innerHTML = `<img src="${foto.canvas.toDataURL()}" alt="">${esc(f.c_nome)}<br>${esc(f.p_nick)}`;
    card.onclick = () => verFicha(f);
    $('.grade').append(card);
  }
  foto.dispose();
}

function verFicha(f) {
  const lista = campos => '<dl>' + campos.map(([k, r]) => `<dt>${r}</dt><dd>${esc(f[k])}</dd>`).join('') + '</dl>';
  tela(`<button id="voltar">Voltar</button> ${admin ? '' : '<button id="editar">Editar ficha</button>'}
    <h2 style="margin-top:20px">${esc(f.c_nome)}</h2>
    <div class="duas"><canvas class="palco"></canvas>
    <div><h3>Player</h3>${lista(PLAYER)}<h3>Personagem</h3>${lista(PERSONAGEM)}</div></div>`);
  mostrarSkin(f.skin);
  $('#voltar').onclick = inicio;
  if (!admin) $('#editar').onclick = () => formulario(f);
}

function formulario(f = {}) {
  let skin = f.skin || '';
  const campos = lista => lista.map(([k, r, t]) => {
    const extra = k === 'c_objetivo' ? '<button type="button" id="ajuda">O que escrever?</button>' : '';
    const campo = t === 'area'
      ? `<textarea name="${k}" id="${k}" required maxlength="5000">${esc(f[k])}</textarea>`
      : `<input name="${k}" id="${k}" type="${t || 'text'}" value="${esc(f[k])}" required ${t ? `min="${k === 'p_idade' ? 1 : 0}" max="${k === 'p_idade' ? 120 : 100000}"` : 'maxlength="200"'}>`;
    return `<p><label for="${k}" style="margin:0 0 4px">${r}</label>${extra}${campo}</p><br>`;
  }).join('');
  tela(`<form><h2>${f.id ? 'Editar ficha' : 'Criar personagem'}</h2>
    <h3>Informações do player</h3>${campos(PLAYER)}
    <h3>Informações do personagem</h3>${campos(PERSONAGEM)}
    <h3>Skin do personagem</h3>
    <label>Arquivo PNG (até 256x256, máximo 300 KB). Opcional: sem arquivo, usa o Steve.<input type="file" accept="image/png"></label>
    <canvas class="palco"></canvas>
    <p class="erro" role="alert"></p>
    <button id="salvar">Salvar ficha</button> <button type="button" id="cancelar">Cancelar</button></form>`);
  mostrarSkin(skin);
  $('#ajuda').onclick = () => document.getElementById('modal').showModal();
  $('#cancelar').onclick = inicio;
  const erro = t => $('.erro').textContent = t;

  $('[type=file]').onchange = e => {
    const arquivo = e.target.files[0];
    if (!arquivo) return;
    const recusar = () => { e.target.value = ''; erro('Escolha uma skin PNG de até 256x256 (máximo 300 KB).'); };
    if (arquivo.type !== 'image/png' || arquivo.size > 300000) return recusar();
    const leitor = new FileReader();
    leitor.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (![64, 128, 256].includes(img.width) || (img.height !== img.width && img.height !== img.width / 2)) return recusar();
        skin = leitor.result;
        visor.loadSkin(skin);
        erro('');
      };
      img.onerror = recusar;
      img.src = leitor.result;
    };
    leitor.readAsDataURL(arquivo);
  };

  $('form').onsubmit = async e => {
    e.preventDefault();
    const dados = { skin: skin || null };
    for (const [k, , t] of [...PLAYER, ...PERSONAGEM]) {
      const v = e.target.elements[k].value.trim();
      if (!v) return erro('Preencha todos os campos.');
      dados[k] = t === 'number' ? Number(v) : v;
    }
    $('#salvar').disabled = true;
    const { error } = f.id ? await db.from('fichas').update(dados).eq('id', f.id) : await db.from('fichas').insert(dados);
    if (error) { $('#salvar').disabled = false; return erro('Não foi possível salvar: ' + error.message); }
    inicio();
  };
}

document.getElementById('sair').onclick = async () => { await db.auth.signOut(); inicio(); };
async function iniciar() {
  try {
    const { url, key } = await (await fetch('/api/config')).json();
    db = supabase.createClient(url, key);
  } catch {
    tela('<p class="erro">Não foi possível conectar. Confira SUPABASE_URL e SUPABASE_ANON_KEY na Vercel.</p>');
    return carregando(false);
  }
  inicio();
}

iniciar();
