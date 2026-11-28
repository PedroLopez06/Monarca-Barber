// PERFIL: foto, dados pessoais, senha e botões de conta
document.addEventListener('DOMContentLoaded', function () {
  const usuario = Monarca.usuarioAtual();
  if (!usuario) return;   // visitante: o topo.js já mandou para o login
  const pegar = id => document.getElementById(id);

  // Guarda as mudanças no usuário certo da lista salva no navegador
  function atualizarUsuario(mudancas) {
    const lista = Monarca.ler('monarca_users', []);
    const i = lista.findIndex(u => u.id === usuario.id);
    Object.assign(lista[i], mudancas);               // troca só os campos enviados
    return Monarca.salvar('monarca_users', lista);   // false se o navegador estiver sem espaço
  }

  /* ---------- FOTO ---------- */
  const LADO_MAXIMO = 300;   // px: foto de celular é grande demais para o localStorage, então reduzimos

  function mostrarFoto() {
    const atual = Monarca.usuarioAtual();
    pegar('foto-perfil').innerHTML = Monarca.conteudoAvatar(atual);
    pegar('btn-remover-foto').hidden = !atual.foto;
    Monarca.atualizarTopo();   // a foto também muda no topo da página
  }

  pegar('btn-foto').onclick = () => pegar('arquivo-foto').click();   // o input de arquivo fica escondido

  pegar('arquivo-foto').onchange = function () {
    const arquivo = this.files[0];
    this.value = '';   // permite escolher a mesma foto outra vez depois
    if (!arquivo) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
      Monarca.aviso('Escolha uma imagem JPG, PNG ou WebP.');
      return;
    }
    const leitor = new FileReader();                 // lê o arquivo escolhido
    leitor.onload = function () {
      const imagem = new Image();
      imagem.onload = function () {
        // Desenha a foto num quadro pequeno (canvas) e guarda como texto no navegador
        const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
        const quadro = document.createElement('canvas');
        quadro.width = Math.round(imagem.width * escala);
        quadro.height = Math.round(imagem.height * escala);
        const desenho = quadro.getContext('2d');
        desenho.fillStyle = '#fff';                  // fundo branco para PNG com transparência
        desenho.fillRect(0, 0, quadro.width, quadro.height);
        desenho.drawImage(imagem, 0, 0, quadro.width, quadro.height);
        if (atualizarUsuario({ foto: quadro.toDataURL('image/jpeg', 0.8) })) {
          mostrarFoto();
          Monarca.aviso('Foto atualizada!');
        } else {
          Monarca.aviso('Não foi possível salvar a foto.');
        }
      };
      imagem.onerror = () => Monarca.aviso('Não foi possível abrir essa imagem.');
      imagem.src = leitor.result;
    };
    leitor.readAsDataURL(arquivo);
  };

  pegar('btn-remover-foto').onclick = function () {
    atualizarUsuario({ foto: null });
    mostrarFoto();
    Monarca.aviso('Foto removida.');
  };

  /* ---------- VALIDAÇÃO (mesmas regras do cadastro) ---------- */
  // Cada campo tem uma regra: devolve true se estiver certo, ou o texto do erro
  const regras = {
    nome: v => v.trim().length >= 3 || 'Digite pelo menos 3 letras.',
    email: v => /^\S+@\S+\.\S+$/.test(v) || 'Digite um e-mail válido.',
    telefone: v => v.replace(/\D/g, '').length === 11 || 'Use o formato (83) 9 9999-9999.',
    senha: v => (v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v)) || 'Mínimo de 8 caracteres, com letra e número.',
    confirma: v => v === pegar('s-nova').value || 'As senhas não conferem.'
  };
  function mostrarErro(campo, texto) { campo.closest('.grupo').querySelector('.erro').textContent = texto; }
  function validar(campo) {
    const resposta = regras[campo.dataset.regra](campo.value);
    mostrarErro(campo, resposta === true ? '' : resposta);
    return resposta === true;
  }
  document.querySelectorAll('[data-regra]').forEach(c => c.addEventListener('blur', () => validar(c)));

  document.querySelectorAll('.ver-senha').forEach(botao => botao.onclick = () => {   // mostrar/ocultar senha
    const campo = botao.previousElementSibling;
    campo.type = campo.type === 'password' ? 'text' : 'password';
  });

  /* ---------- DADOS PESSOAIS ---------- */
  pegar('p-nome').value = usuario.nome;
  pegar('p-email').value = usuario.email;
  pegar('p-telefone').value = usuario.telefone;

  // Máscara: (83) 9 9999-9999
  pegar('p-telefone').oninput = e => {
    const n = e.target.value.replace(/\D/g, '').slice(0, 11);
    e.target.value = n.replace(/^(\d{0,2})(\d{0,1})(\d{0,4})(\d{0,4}).*/, (t, a, b, c, d) =>
      (a ? '(' + a : '') + (a.length === 2 ? ') ' : '') + b + (b ? ' ' : '') + c + (d ? '-' + d : ''));
  };

  pegar('form-dados').onsubmit = function (e) {
    e.preventDefault();
    const campos = [...this.querySelectorAll('[data-regra]')];
    if (!campos.map(validar).every(Boolean)) return;
    const email = pegar('p-email').value.trim().toLowerCase();
    const emailEmUso = Monarca.ler('monarca_users', []).some(u => u.email === email && u.id !== usuario.id);
    if (emailEmUso) { mostrarErro(pegar('p-email'), 'Este e-mail já está cadastrado.'); return; }
    atualizarUsuario({ nome: pegar('p-nome').value.trim(), email: email, telefone: pegar('p-telefone').value });
    Monarca.atualizarTopo();   // o nome também muda no topo
    Monarca.aviso('Dados salvos!');
  };

  /* ---------- SENHA ---------- */
  pegar('form-senha').onsubmit = async function (e) {
    e.preventDefault();
    const camposNovos = [...this.querySelectorAll('[data-regra]')];
    const novaValida = camposNovos.map(validar).every(Boolean);

    // A senha atual é comparada pelo hash, porque a senha nunca é guardada em texto puro
    const hashAtual = await Monarca.hash(pegar('s-atual').value);
    if (hashAtual !== Monarca.usuarioAtual().senhaHash) { mostrarErro(pegar('s-atual'), 'Senha atual incorreta.'); return; }
    mostrarErro(pegar('s-atual'), '');
    if (!novaValida) return;

    const hashNovo = await Monarca.hash(pegar('s-nova').value);
    if (hashNovo === hashAtual) { mostrarErro(pegar('s-nova'), 'A nova senha deve ser diferente da atual.'); return; }
    atualizarUsuario({ senhaHash: hashNovo });
    this.reset();
    Monarca.aviso('Senha alterada!');
  };

  /* ---------- CONTA ---------- */
  pegar('btn-trocar-conta').onclick = Monarca.trocarConta;   // encerra a sessão e abre o login
  pegar('btn-sair-conta').onclick = Monarca.sair;            // encerra a sessão e volta ao início

  mostrarFoto();
});
