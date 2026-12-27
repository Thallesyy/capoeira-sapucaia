(() => {
  "use strict";

  const $ = (seletor, base = document) => base.querySelector(seletor);
  const $$ = (seletor, base = document) => [...base.querySelectorAll(seletor)];
  const menosMovimento = matchMedia("(prefers-reduced-motion: reduce)");

  // Cria um elemento só com texto puro: o que vem do dados.js nunca vira HTML
  function el(tag, texto, classe) {
    const e = document.createElement(tag);
    if (texto) e.textContent = texto;
    if (classe) e.className = classe;
    return e;
  }

  function linkSeguro(endereco, texto) {
    if (!/^https?:\/\//i.test(endereco || "")) return null;
    const a = el("a", texto);
    a.href = endereco;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }

  // Aceita "(51) 99999-9999" ou "5551999999999": com 10 ou 11 algarismos, falta o 55 do Brasil
  function numeroBrasil(texto) {
    const n = String(texto || "").replace(/\D/g, "").replace(/^0+/, "");
    return n.length === 10 || n.length === 11 ? `55${n}` : n;
  }

  /* ---------- Modo claro e modo escuro ---------- */
  const raiz = document.documentElement;
  const botaoTema = $(".tema");
  const corDaBarra = $("meta[name=theme-color]");
  const tema = () => raiz.dataset.tema || "claro";
  const quandoMudarTema = [];

  function usarTema(novo) {
    raiz.dataset.tema = novo;
    botaoTema.setAttribute("aria-label", novo === "escuro" ? "Usar modo claro" : "Usar modo escuro");
    corDaBarra.content = novo === "escuro" ? "#1A1512" : "#FFFFFF";
    quandoMudarTema.forEach((f) => f());
  }
  botaoTema.addEventListener("click", () => {
    const novo = tema() === "escuro" ? "claro" : "escuro";
    usarTema(novo);
    try { localStorage.setItem("tema", novo); } catch { /* sem armazenamento, vale só nesta visita */ }
  });
  usarTema(tema());

  /* ---------- Menu no celular ---------- */
  const botaoMenu = $(".abre-menu");
  const menu = $("#menu");

  function abrirMenu(aberto) {
    menu.classList.toggle("aberto", aberto);
    botaoMenu.setAttribute("aria-expanded", String(aberto));
    botaoMenu.textContent = aberto ? "Fechar" : "Menu";
  }
  botaoMenu.addEventListener("click", () => abrirMenu(!menu.classList.contains("aberto")));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) abrirMenu(false); });
  document.addEventListener("click", (e) => { if (!e.target.closest(".topo")) abrirMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.classList.contains("aberto")) {
      abrirMenu(false);
      botaoMenu.focus();
    }
  });

  /* ---------- Berimbaus ----------
     Gravações de berimbau. Os tempos são de cada batida, para a corda mexer junto */
  const FRASES = {
    gunga: [.03, .32, .66, 1.9],
    medio: [.03, .26, .54, 1.04, 1.55],
    viola: [.02, .31, .59, .84, 1.14, 1.41, 1.65]
  };
  const gravacoes = {};
  let relogios = [];

  function gravacao(nome) {
    if (!gravacoes[nome]) {
      gravacoes[nome] = new Audio(`sons/${nome}.mp3`);
      gravacoes[nome].preload = "auto";
    }
    return gravacoes[nome];
  }

  function tocar(berimbau) {
    pararTres();
    const som = gravacao(berimbau.dataset.som);
    som.currentTime = 0;
    clearTimeout(berimbau.relogio);
    const batidas = FRASES[berimbau.dataset.som];
    const seguir = (i) => {
      vibrar(berimbau, i < 2 ? .5 : 1);
      if (i + 1 < batidas.length) berimbau.relogio = setTimeout(seguir, (batidas[i + 1] - batidas[i]) * 1000, i + 1);
    };
    const comecar = () => { berimbau.relogio = setTimeout(seguir, batidas[0] * 1000, 0); };
    som.play().then(comecar, comecar);
  }
  // Deixa as três frases prontas (80 KB) para responder na hora
  addEventListener("load", () => Object.keys(FRASES).forEach(gravacao));

  const botaoTres = $("#tres");
  function pararTres() {
    if (botaoTres.getAttribute("aria-pressed") !== "true") return;
    gravacao("tres-berimbaus").pause();
    relogios.forEach(clearInterval);
    relogios = [];
    botaoTres.setAttribute("aria-pressed", "false");
    botaoTres.textContent = "Ouvir os três juntos";
  }
  botaoTres.addEventListener("click", () => {
    if (botaoTres.getAttribute("aria-pressed") === "true") return pararTres();
    pararRoda();
    const som = gravacao("tres-berimbaus");
    som.currentTime = 0;
    som.onended = pararTres;
    som.play().catch(pararTres);
    botaoTres.setAttribute("aria-pressed", "true");
    botaoTres.textContent = "Parar";
    relogios = $$(".berimbau").map((b, i) => setInterval(vibrar, [744, 558, 372][i], b, .7));
  });

  function vibrar(berimbau, forca = 1) {
    if (menosMovimento.matches) return;
    const corda = $(".corda", berimbau);
    cancelAnimationFrame(corda.quadro);
    const inicio = performance.now();
    const passo = (agora) => {
      const t = Math.max(0, (agora - inicio) / 1000);
      const desvio = 46 * forca * Math.exp(-3.2 * t) * Math.sin(t * 62);
      corda.setAttribute("d", `M194 32Q${(194 + desvio).toFixed(1)} 400 194 768V950`);
      if (t < 1.6) corda.quadro = requestAnimationFrame(passo);
      else corda.setAttribute("d", "M194 32Q194 400 194 768V950");
    };
    corda.quadro = requestAnimationFrame(passo);
  }

  // Armar o berimbau: a verga enverga, a cabaça entra e o arame estica
  function armar(berimbau, espera) {
    const madeira = $$(".verga, .faixas", berimbau);
    const cabaca = $("use", berimbau);
    const arame = $$(".corda, .laco", berimbau);
    const lugar = cabaca.getAttribute("transform");
    const [, cx, cy] = lugar.match(/translate\(([\d.]+) ([\d.]+)\)/).map(Number);
    const larguraCabaca = Number(cabaca.getAttribute("width"));
    const alturaCabaca = Number(cabaca.getAttribute("height"));
    // Passa um pouco do ponto e volta, como madeira que cede
    const molaAte = (u) => (u >= 1 ? 1 : 1 - Math.pow(2, -9 * u) * Math.cos(u * 9));
    const quadro = (t) => {
      const curva = 196 - 140 * (t <= 0 ? 0 : molaAte(t / 1.1));
      madeira.forEach((m) => m.setAttribute("d", `M196 22Q${curva.toFixed(1)} 500 196 978`));
      const k = Math.max(0, molaAte(Math.max(0, t - .35) / .8));
      const e = t < .35 ? 0 : k;
      cabaca.setAttribute("transform", `translate(${(cx + larguraCabaca * (1 - e)).toFixed(1)} ${(cy + alturaCabaca * .5 * (1 - e)).toFixed(1)}) scale(${e.toFixed(3)})`);
      arame.forEach((a) => { a.style.opacity = Math.min(1, Math.max(0, (t - .75) / .2)); });
    };
    quadro(0);
    const inicio = performance.now() + espera;
    let tocou = false;
    const passo = (agora) => {
      const t = (agora - inicio) / 1000;
      if (t < 1.4) {
        quadro(t);
        if (t > .95 && !tocou) { tocou = true; vibrar(berimbau); }
        requestAnimationFrame(passo);
        return;
      }
      madeira.forEach((m) => m.setAttribute("d", "M196 22Q56 500 196 978"));
      cabaca.setAttribute("transform", lugar);
      arame.forEach((a) => a.style.removeProperty("opacity"));
    };
    requestAnimationFrame(passo);
  }

  $$(".berimbau").forEach((b, i) => {
    b.addEventListener("click", () => {
      pararRoda();
      tocar(b);
    });
    if (!menosMovimento.matches) armar(b, 250 + i * 320);
  });

  /* ---------- Som da roda ----------
     Repete sem emenda. Só liga com clique, baixa ao sair da cena e some na pausa */
  const LACO = { inicio: .25, fim: 14.6812 };
  const botaoSom = $("#som-roda");
  let audio, volume, fonte, reserva, somLigado = false, somCena = 0;

  async function ligarRoda() {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    try {
      audio = audio || new Contexto();
      audio.resume();
      if (!volume) {
        volume = audio.createGain();
        volume.gain.value = 0;
        volume.connect(audio.destination);
      }
      if (!fonte) {
        const dados = await (await fetch("sons/roda.mp3")).arrayBuffer();
        const buffer = await audio.decodeAudioData(dados);
        if (fonte) return;
        fonte = audio.createBufferSource();
        fonte.buffer = buffer;
        fonte.loop = true;
        fonte.loopStart = LACO.inicio;
        fonte.loopEnd = LACO.fim;
        fonte.connect(volume);
        fonte.start(0, LACO.inicio);
      }
    } catch {
      // Página aberta direto do computador: toca com o player comum
      reserva = reserva || new Audio("sons/roda.mp3");
      reserva.loop = true;
      if (somLigado) reserva.play().catch(() => {});
    }
    nivelar();
  }

  function nivelar() {
    const alvo = somLigado ? somCena : 0;
    if (volume) volume.gain.setTargetAtTime(alvo, audio.currentTime, .25);
    if (reserva) reserva.volume = alvo;
  }

  function mostrarSom() {
    botaoSom.setAttribute("aria-pressed", String(somLigado));
    botaoSom.textContent = somLigado ? "Desligar o som" : "Ligar o som da roda";
  }
  function pararRoda() {
    somLigado = false;
    mostrarSom();
    nivelar();
    reserva?.pause();
  }
  botaoSom.addEventListener("click", () => {
    if (somLigado) return pararRoda();
    pararTres();
    somLigado = true;
    somCena = somCena || 1;
    mostrarSom();
    ligarRoda();
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pararTres(); pararRoda(); } });

  /* ---------- A roda viva: a rolagem move a câmera ---------- */
  function rodaViva() {
    const cena = $(".cena");
    const palco = $(".palco", cena);
    const tela = $("#roda-viva");
    const pausa = $(".pausa", cena);
    const titulo = $("h2", cena);
    const reune = $(".reune", cena);
    const palavras = $$(".palavras > span", cena);
    let viva = false, visivel = false, pausada = false;
    let tempo = .6, camera = 0, ultimo = 0, pedido = 0, peso = 0, leve = false, pular = false;

    const avanco = () => {
      const caixa = cena.getBoundingClientRect();
      const curso = cena.offsetHeight - palco.offsetHeight;
      const topo = parseFloat(getComputedStyle(palco).top) || 0;
      return Math.min(1, Math.max(0, (topo - caixa.top) / curso));
    };

    // Primeiro a frase, depois uma palavra por vez, no ritmo da rolagem
    function textos(p) {
      const naFrase = p < .2;
      titulo.classList.toggle("ativa", naFrase);
      reune.classList.toggle("ativa", !naFrase);
      const atual = Math.min(palavras.length - 1, Math.floor((p - .2) / (.76 / palavras.length)));
      palavras.forEach((w, i) => {
        w.classList.toggle("ativa", !naFrase && i === atual);
        w.classList.toggle("passou", !naFrase && i < atual);
      });
    }

    function quadro(agora) {
      pedido = 0;
      if (!viva || !visivel) return;
      const dt = Math.min(.05, (agora - ultimo) / 1000 || 0);
      ultimo = agora;
      const alvo = avanco();
      camera += (alvo - camera) * Math.min(1, dt * 9);
      if (!pausada) tempo += dt;
      textos(alvo);
      // Média do tempo de desenho: se pesar, tira detalhe; se ainda pesar, desenha um quadro sim e outro não
      pular = leve && peso > 13 && !pular;
      if (!pular) {
        const antes = performance.now();
        Roda.desenhar(tela, tempo, camera, undefined, tema());
        peso += (performance.now() - antes - peso) * .05;
        if (peso > 11 && !leve) { leve = true; Roda.aliviar(); }
      }
      // De longe o som é mais baixo; perto do chão, mais alto
      const nivel = pausada ? 0 : .45 + .55 * Math.min(1, camera / .6);
      if (Math.abs(nivel - somCena) > .02) { somCena = nivel; if (somLigado) nivelar(); }
      pedido = requestAnimationFrame(quadro);
    }
    const acordar = () => { if (!pedido) { ultimo = performance.now(); pedido = requestAnimationFrame(quadro); } };

    const parada = () => { if (!viva) Roda.desenhar(tela, 4.9, .8, .5, tema()); };
    quandoMudarTema.push(parada);

    function modo() {
      viva = !menosMovimento.matches;
      cena.classList.toggle("viva", viva);
      pausa.hidden = !viva;
      if (viva) { camera = avanco(); textos(camera); acordar(); } else parada();
    }

    pausa.addEventListener("click", () => {
      pausada = !pausada;
      pausa.textContent = pausada ? "Continuar a roda" : "Pausar a roda";
    });
    new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting;
      if (visivel) acordar();
      somCena = visivel ? (somCena || .45) : 0;
      nivelar();
    }).observe(cena);
    new ResizeObserver(parada).observe(tela);
    menosMovimento.addEventListener("change", modo);
    modo();
  }

  /* ---------- História: o ano gira e os dois fios se encontram ---------- */
  function historia() {
    const lista = $(".linha");
    const itens = $$("li", lista);
    const mostrador = $(".ano-grande");
    const lado = $(".ano-lado");
    const digitos = [0, 1, 2, 3].map(() => {
      const coluna = el("span");
      for (let n = 0; n < 10; n++) coluna.append(el("i", String(n)));
      mostrador.append(coluna);
      return coluna;
    });
    const NS = "http://www.w3.org/2000/svg";
    const fios = document.createElementNS(NS, "svg");
    fios.setAttribute("class", "fios");
    fios.setAttribute("aria-hidden", "true");
    lista.prepend(fios);

    let caminhos = [], pontos = [], alturas = [], ativo = -1;

    function desenhar() {
      const base = lista.getBoundingClientRect().top;
      alturas = itens.map((li) => li.getBoundingClientRect().top - base + 14);
      const fim = alturas[alturas.length - 1];
      const junta = alturas[itens.findIndex((li) => li.dataset.lado === "juntas")];
      fios.replaceChildren();
      const caminho = (classe, x, x2) => {
        const c = document.createElementNS(NS, "path");
        c.setAttribute("class", classe);
        c.setAttribute("d", `M${x} 0V${junta - 110}C${x} ${junta - 50} ${x2} ${junta - 60} ${x2} ${junta}V${fim}`);
        fios.append(c);
        const tamanho = c.getTotalLength();
        c.style.strokeDasharray = tamanho;
        return { c, tamanho };
      };
      caminhos = [caminho("fio-capoeira", 9, 19.5), caminho("fio-sapucaia", 35, 24.5)];
      pontos = itens.map((li, i) => {
        const b = document.createElementNS(NS, "circle");
        const x = { capoeira: 9, sapucaia: 35, juntas: 22 }[li.dataset.lado];
        b.setAttribute("cx", x);
        b.setAttribute("cy", alturas[i]);
        b.setAttribute("class", `no-${li.dataset.lado}`);
        fios.append(b);
        return b;
      });
      ativo = -1;
      rolar();
    }

    function rolar() {
      const caixa = lista.getBoundingClientRect();
      const linhaDeLeitura = innerHeight * .55;
      const feito = menosMovimento.matches ? Infinity : linhaDeLeitura - caixa.top;
      const fim = alturas[alturas.length - 1];
      const parte = Math.min(1, Math.max(0, feito / fim));
      caminhos.forEach(({ c, tamanho }) => { c.style.strokeDashoffset = tamanho * (1 - parte); });
      pontos.forEach((b, i) => b.setAttribute("r", alturas[i] <= feito + 1 ? 10 : 0));

      let atual = 0;
      alturas.forEach((a, i) => { if (a <= linhaDeLeitura - caixa.top) atual = i; });
      if (atual === ativo) return;
      ativo = atual;
      const li = itens[atual];
      [...li.dataset.ano].forEach((n, i) => { digitos[i].style.transform = `translateY(-${n}em)`; });
      lado.textContent = { capoeira: "Capoeira", sapucaia: "Sapucaia do Sul", juntas: "Capoeira em Sapucaia" }[li.dataset.lado];
    }

    let marcado = false;
    addEventListener("scroll", () => {
      if (marcado) return;
      marcado = true;
      requestAnimationFrame(() => { marcado = false; rolar(); });
    }, { passive: true });
    new ResizeObserver(desenhar).observe(lista);
    menosMovimento.addEventListener("change", rolar);
    desenhar();
  }

  /* ---------- Grupos ---------- */
  function mostrarGrupos(grupos) {
    const lista = $("#lista-grupos");
    [...grupos].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).forEach((g) => {
      const item = el("li");
      item.append(el("h3", g.nome));

      const quem = el("div");
      if (g.responsavel) quem.append(el("p", g.responsavel));
      if (g.estilo) quem.append(el("p", g.estilo));
      if (g.sobre) quem.append(el("p", g.sobre));

      const treinos = el("div");
      (g.treinos || []).forEach((t) => {
        const p = el("p");
        p.append(el("strong", [t.local, t.bairro].filter(Boolean).join(", ")));
        if (t.dias) p.append(el("br"), t.dias);
        treinos.append(p);
      });

      const contatos = el("div", "", "contatos");
      const numero = numeroBrasil(g.whatsapp);
      const usuario = String(g.instagram || "").replace(/^@/, "");
      [
        numero && linkSeguro(`https://wa.me/${numero}`, "Chamar no WhatsApp"),
        usuario && linkSeguro(`https://www.instagram.com/${encodeURIComponent(usuario)}/`, `@${usuario}`),
        g.site && linkSeguro(g.site, "Abrir o site")
      ].filter(Boolean).forEach((a) => contatos.append(a));

      const partes = [quem, treinos, contatos].filter((d) => d.childNodes.length);
      if (partes.length) {
        const mais = el("div", "", "mais");
        mais.append(...partes);
        item.append(mais);
      }
      lista.append(item);
    });
  }

  /* ---------- Agenda ---------- */
  function dia(texto) {
    const [a, m, d] = texto.split("-").map(Number);
    return new Date(a, m - 1, d);
  }

  function dataCurta(data) {
    return data.toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" })
      .replace(/ de /g, " ").replace(".", "");
  }

  function mostrarEventos(eventos) {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const passou = (e) => dia(e.dataFim || e.data) < hoje;

    const preencher = (lista, itens, titulo) => itens.forEach((e) => {
      const item = el("li", "", "evento");
      const quando = el("div");
      const tempo = el("time", dataCurta(dia(e.data)));
      tempo.dateTime = e.data;
      quando.append(tempo);
      if (e.dataFim && e.dataFim !== e.data) quando.append(el("br"), `até ${dataCurta(dia(e.dataFim))}`);
      if (e.horario) quando.append(el("br"), e.horario);

      const corpo = el("div");
      corpo.append(el(titulo, e.nome));
      if (e.local) corpo.append(el("p", e.local));
      if (e.organizacao) corpo.append(el("p", `Organização: ${e.organizacao}`));
      const link = linkSeguro(e.link, e.textoLink || "Saber mais");
      if (link) corpo.append(link);

      item.append(quando, corpo);
      lista.append(item);
    });

    const proximos = eventos.filter((e) => !passou(e)).sort((a, b) => a.data.localeCompare(b.data));
    const passados = eventos.filter(passou).sort((a, b) => b.data.localeCompare(a.data));

    if (proximos.length) {
      preencher($("#proximos"), proximos, "h3");
      $("#proximos").hidden = false;
      $("#sem-eventos").hidden = true;
    }
    if (passados.length) {
      preencher($("#passados"), passados, "h4");
      $("#passados-bloco").hidden = false;
    }
  }

  /* ---------- Ficha pelo WhatsApp ---------- */
  const ficha = $("#ficha");
  const resposta = $("#resposta");

  function marcarErro(campo, mensagem) {
    const caixa = campo.closest(".campo");
    $(".erro", caixa)?.remove();
    campo.removeAttribute("aria-invalid");
    campo.removeAttribute("aria-describedby");
    if (!mensagem) return;
    const aviso = el("p", mensagem, "erro");
    aviso.id = `${campo.id}-erro`;
    campo.setAttribute("aria-invalid", "true");
    campo.setAttribute("aria-describedby", aviso.id);
    caixa.append(aviso);
  }

  function conferir(campo) {
    let mensagem = "";
    if (campo.type === "checkbox") {
      if (!campo.checked) mensagem = "Marque para confirmar a autorização.";
    } else if (campo.required && !campo.value.trim()) {
      mensagem = "Preencha este campo.";
    }
    marcarErro(campo, mensagem);
    return !mensagem;
  }

  ficha.addEventListener("input", (e) => {
    if (e.target.getAttribute("aria-invalid")) conferir(e.target);
  });

  ficha.addEventListener("submit", (e) => {
    e.preventDefault();
    const campos = $$("input, textarea", ficha);
    const errados = campos.filter((c) => !conferir(c));
    if (errados.length) {
      resposta.replaceChildren();
      errados[0].focus();
      return;
    }

    const linhas = campos
      .filter((c) => c.dataset.rotulo && c.value.trim())
      .map((c) => {
        const valor = c.type === "date" ? c.value.split("-").reverse().join("/") : c.value.trim();
        return `*${c.dataset.rotulo}:* ${valor}`;
      });
    const mensagem = ["Olá! Quero divulgar um evento no Capoeira Sapucaia.", "", ...linhas, "", "Tenho autorização para divulgar este evento."].join("\n");

    const link = el("a", "Abrir de novo");
    link.href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(mensagem)}`;
    link.target = "_blank";
    link.rel = "noopener";
    resposta.replaceChildren("A ficha está pronta no WhatsApp. Falta só tocar em enviar. Não abriu? ", link);
    link.click();
  });

  rodaViva();
  historia();
  mostrarGrupos(GRUPOS);
  mostrarEventos(EVENTOS);
})();
