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

  /* ---------- Berimbaus ---------- */
  let audio;
  const sons = new Map();

  // Corda de aço por modelo físico (Karplus-Strong), com a batida da baqueta no começo
  function criarSom(ctx, nota) {
    const taxa = ctx.sampleRate;
    const total = Math.floor(taxa * 3.2);
    const buffer = ctx.createBuffer(1, total, taxa);
    const som = buffer.getChannelData(0);
    const periodo = taxa / nota - 0.5;
    const n = Math.floor(periodo);
    const fracao = periodo - n;
    const linha = new Float32Array(n + 2);
    let anterior = 0;
    for (let i = 0; i < linha.length; i++) {
      anterior = 0.45 * anterior + 0.55 * (Math.random() * 2 - 1);
      linha[i] = anterior;
    }
    const perda = Math.pow(0.001, 1 / (nota * 3.6));
    let p = 0;
    let ultimo = 0;
    let pico = 0;
    for (let i = 0; i < total; i++) {
      const a = linha[p];
      const b = linha[(p + 1) % linha.length];
      const lido = a * (1 - fracao) + b * fracao;
      const novo = perda * 0.5 * (lido + ultimo);
      ultimo = lido;
      linha[p] = novo;
      p = (p + 1) % linha.length;
      const t = i / taxa;
      const baqueta = (Math.random() * 2 - 1) * Math.exp(-t * 420) * 0.5;
      som[i] = lido + baqueta;
      pico = Math.max(pico, Math.abs(som[i]));
    }
    const saida = Math.floor(taxa * 0.25);
    for (let i = 0; i < total; i++) {
      som[i] /= pico;
      if (i > total - saida) som[i] *= (total - i) / saida;
    }
    return buffer;
  }

  function tocar(nota) {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    audio = audio || new Contexto();
    if (audio.state === "suspended") audio.resume();
    if (!sons.has(nota)) sons.set(nota, criarSom(audio, nota));
    const fonte = audio.createBufferSource();
    fonte.buffer = sons.get(nota);
    // A cabaça reforça a parte grave e média do som
    const cabaca = audio.createBiquadFilter();
    cabaca.type = "peaking";
    cabaca.frequency.value = nota * 2.6;
    cabaca.Q.value = 0.9;
    cabaca.gain.value = 7;
    const volume = audio.createGain();
    volume.gain.value = 0.32;
    fonte.connect(cabaca).connect(volume).connect(audio.destination);
    fonte.start();
  }

  function vibrar(berimbau) {
    if (menosMovimento.matches) return;
    const corda = $(".corda", berimbau);
    cancelAnimationFrame(corda.quadro);
    const inicio = performance.now();
    const passo = (agora) => {
      const t = Math.max(0, (agora - inicio) / 1000);
      const desvio = 46 * Math.exp(-3.2 * t) * Math.sin(t * 62);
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
      tocar(Number(b.dataset.nota));
      vibrar(b);
    });
    if (!menosMovimento.matches) armar(b, 250 + i * 320);
  });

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
    let tempo = .6, camera = 0, ultimo = 0, pedido = 0;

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
      Roda.desenhar(tela, tempo, camera);
      pedido = requestAnimationFrame(quadro);
    }
    const acordar = () => { if (!pedido) { ultimo = performance.now(); pedido = requestAnimationFrame(quadro); } };

    const parada = () => { if (!viva) Roda.desenhar(tela, 4.9, .8, .5); };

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
    new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) acordar(); }).observe(cena);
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
        b.setAttribute("fill", li.dataset.lado === "capoeira" ? "#EE6385" : li.dataset.lado === "sapucaia" ? "#35101F" : "#F2A93B");
        if (li.dataset.lado === "juntas") { b.setAttribute("stroke", "#35101F"); b.setAttribute("stroke-width", "4"); }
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

  /* ---------- Roda ---------- */
  const SVG = "http://www.w3.org/2000/svg";
  const CENTRO = { x: 400, y: 425 };

  function noCirculo(graus, raio) {
    const r = (graus * Math.PI) / 180;
    return { x: CENTRO.x + raio * Math.cos(r), y: CENTRO.y + raio * Math.sin(r) };
  }

  function desenharRoda(ocupados) {
    // A bateria fica no alto da roda
    const bateria = [
      ["reco", 92], ["agogo", 96], ["pandeiro", 92], ["berimbau-mini", 172],
      ["berimbau-mini", 184], ["berimbau-mini", 172], ["pandeiro", 92], ["atabaque", 158]
    ];
    const abertura = 124;
    const alto = $("#instrumentos-roda");
    bateria.forEach(([id, tamanho], i) => {
      const graus = -90 - abertura / 2 + (abertura / (bateria.length - 1)) * i;
      const { x, y } = noCirculo(graus, 310);
      const uso = document.createElementNS(SVG, "use");
      uso.setAttribute("href", `#${id}`);
      uso.setAttribute("x", -tamanho / 2);
      uso.setAttribute("y", -tamanho / 2);
      uso.setAttribute("width", tamanho);
      uso.setAttribute("height", tamanho);
      uso.setAttribute("transform", `translate(${x} ${y}) rotate(${graus + 90})`);
      alto.append(uso);
    });

    // Lugares vistos de cima. Cada grupo publicado ocupa um
    const quantos = Math.max(11, ocupados);
    const escala = Math.min(1, 11 / quantos);
    const inicio = -90 + abertura / 2 + 24;
    const arco = 360 - abertura - 48;
    const lugares = $("#lugares");
    for (let i = 0; i < quantos; i++) {
      const graus = inicio + (arco / (quantos - 1)) * i;
      const { x, y } = noCirculo(graus, 290);
      const g = document.createElementNS(SVG, "g");
      g.setAttribute("class", i < ocupados ? "lugar ocupado" : "lugar");
      g.setAttribute("transform", `translate(${x} ${y}) rotate(${graus - 90}) scale(${escala})`);
      const corpo = document.createElementNS(SVG, "path");
      corpo.setAttribute("d", "M-45 8C-45-14-24-21 0-21S45-14 45 8C45 25 27 25 0 25S-45 25-45 8Z");
      const cabeca = document.createElementNS(SVG, "circle");
      cabeca.setAttribute("class", "cabeca");
      cabeca.setAttribute("cy", "-4");
      cabeca.setAttribute("r", "17");
      g.append(corpo, cabeca);
      lugares.append(g);
    }
  }

  /* ---------- Grupos ---------- */
  function mostrarGrupos(grupos) {
    desenharRoda(grupos.length);
    if (!grupos.length) return;

    $("#roda-frase").textContent = grupos.length === 1 ? "1 grupo na roda" : `${grupos.length} grupos na roda`;
    $("#grupos-aviso").textContent = "Os grupos aparecem aqui conforme autorizam a publicação.";

    const lista = $("#lista-grupos");
    [...grupos].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).forEach((g) => {
      const item = el("li");

      const quem = el("div");
      quem.append(el("h3", g.nome));
      if (g.responsavel) quem.append(el("p", g.responsavel));
      if (g.estilo) quem.append(el("p", g.estilo));

      const meio = el("div", "", "meio");
      (g.treinos || []).forEach((t) => {
        const p = el("p");
        p.append(el("strong", [t.local, t.bairro].filter(Boolean).join(", ")));
        if (t.dias) p.append(el("br"), t.dias);
        meio.append(p);
      });
      if (g.sobre) meio.append(el("p", g.sobre));

      const contatos = el("div", "", "contatos");
      const numero = numeroBrasil(g.whatsapp);
      const usuario = String(g.instagram || "").replace(/^@/, "");
      [
        numero && linkSeguro(`https://wa.me/${numero}`, "Chamar no WhatsApp"),
        usuario && linkSeguro(`https://www.instagram.com/${encodeURIComponent(usuario)}/`, `@${usuario}`),
        g.site && linkSeguro(g.site, "Abrir o site")
      ].filter(Boolean).forEach((a) => contatos.append(a));

      item.append(quem, meio, contatos);
      lista.append(item);
    });
    lista.hidden = false;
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
