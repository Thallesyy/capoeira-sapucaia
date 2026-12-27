/*
  Roda de capoeira desenhada em canvas, sem biblioteca.
  Cada pessoa é um esqueleto de pontos em 3D (metros). A câmera projeta os
  pontos na tela e cada parte do corpo é desenhada com traço, sombra e luz, do fundo
  para a frente.

  Roda.desenhar(canvas, tempo, progresso, centro, tema)
    tempo      segundos: move o jogo, as palmas e a bateria
    progresso  0 a 1: a câmera sai de cima e desce até o chão
    centro     opcional: onde fica o meio da roda na largura (0 a 1)
    tema       "claro" ou "escuro"
*/
const Roda = (() => {
  "use strict";

  const TEMAS = {
    claro: { traco: "#1A1512", sombra: "rgba(26,21,18,.13)", preto: "#1A1512" },
    escuro: { traco: "#F4EDE2", sombra: "rgba(0,0,0,.45)", preto: "#0D0A08" }
  };
  const COR = {
    chao: "#B8321F", chaoSombra: "#8E2415", ocre: "#E9A820", ocreSombra: "#C2820F",
    branco: "#FFFFFF", dobra: "#D9D0C5", tinta: "#1A1512",
    madeira: "#8A4B2A", madeiraSombra: "#653319", couro: "#F1E4CC",
    // [luz, sombra]
    peles: [["#5A2C1B", "#3F1D11"], ["#7A4023", "#5A2C17"], ["#9A5A34", "#784022"], ["#C08552", "#9C663A"], ["#E0AE82", "#BF8A60"]],
    panos: { branco: ["#FFFFFF", "#D9D0C5"], preto: ["#37302B", "#1F1A17"], vermelho: ["#C43C28", "#962A1A"], ocre: ["#E9A820", "#C2820F"] },
    cabelos: { preto: ["#2B1F19", "#17100C"], castanho: ["#4A2C1C", "#2F1B10"], grisalho: ["#BDB3A8", "#8F857B"] }
  };

  /* ---------- Contas com pontos ---------- */
  const soma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const vezes = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const tamanho = (a) => Math.hypot(a[0], a[1], a[2]);
  const mistura = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const limitar = (x, a, b) => Math.min(b, Math.max(a, x));
  const suave = (a, b, x) => { const t = limitar((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // Acha o joelho ou o cotovelo: dois ossos entre a e b, dobrando para o lado "dobra"
  function junta(a, b, l1, l2, dobra) {
    let d = menos(b, a);
    let dist = tamanho(d) || 0.001;
    const max = (l1 + l2) * 0.998;
    if (dist > max) { b = soma(a, vezes(d, max / dist)); d = menos(b, a); dist = max; }
    const eixo = vezes(d, 1 / dist);
    const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    let lado = menos(dobra, vezes(eixo, ponto(dobra, eixo)));
    lado = vezes(lado, 1 / (tamanho(lado) || 1));
    return [soma(soma(a, vezes(eixo, x)), vezes(lado, h)), b];
  }

  /* ---------- Poses ----------
     x: direita da pessoa, y: altura, z: frente.
     q quadril, t alto do tronco, pe/pd pés, me/md mãos (esquerda/direita) */
  const espelho = (p) => ({
    q: [-p.q[0], p.q[1], p.q[2]], t: [-p.t[0], p.t[1], p.t[2]],
    pe: [-p.pd[0], p.pd[1], p.pd[2]], pd: [-p.pe[0], p.pe[1], p.pe[2]],
    me: [-p.md[0], p.md[1], p.md[2]], md: [-p.me[0], p.me[1], p.me[2]]
  });

  const base = { q: [0, .69, -.02], t: [0, 1.14, .14], pe: [-.42, .06, .04], pd: [.42, .06, .04], me: [-.2, 1.1, .46], md: [.2, 1.1, .46] };
  // Ginga: perna direita atrás, na ponta do pé, e o braço direito protege o rosto
  const direita = { q: [-.05, .72, -.2], t: [-.02, 1.15, .1], pe: [-.24, .06, .16], pd: [.32, .15, -.82], me: [-.52, .82, -.2], md: [-.04, 1.31, .5] };
  const esquerda = espelho(direita);
  // Meia-lua de frente com a direita: a perna sobe por fora e varre para dentro
  const lua1 = { q: [-.1, .8, -.04], t: [-.14, 1.22, .02], pe: [-.14, .06, .04], pd: [.8, .78, .12], me: [-.06, 1.26, .42], md: [.5, .95, -.2] };
  const lua2 = { q: [-.1, .85, 0], t: [-.12, 1.25, -.18], pe: [-.14, .06, .04], pd: [.36, 1.42, .8], me: [-.1, 1.24, .32], md: [.52, 1, -.3] };
  const lua3 = { q: [-.08, .85, 0], t: [-.02, 1.25, -.18], pe: [-.14, .06, .04], pd: [-.44, 1.34, .74], me: [-.34, 1.2, .1], md: [.46, 1.06, .02] };
  const lua4 = { q: [-.04, .78, 0], t: [0, 1.2, .02], pe: [-.18, .06, .02], pd: [-.5, .55, .36], me: [-.4, 1.05, .16], md: [.2, 1.18, .38] };
  // Cocorinha: agacha, uma mão no chão e a outra guardando a cabeça
  const cocorinha = { q: [.02, .33, -.18], t: [.16, .62, .05], pe: [-.17, .06, .04], pd: [.15, .06, .04], me: [-.02, .98, .3], md: [.52, .05, -.04] };

  // Aú: o corpo gira aberto de lado, sempre com algum apoio no chão
  function au(u, lado) {
    const corpo = { q: [0, 0], t: [0, .47], pe: [-.56, -.66], pd: [.56, -.66], me: [-.3, .98], md: [.3, .98] };
    const ang = -lado * u * Math.PI * 2;
    const c = Math.cos(ang), s = Math.sin(ang);
    const pose = {};
    let chao = 9;
    for (const k in corpo) {
      const [x, y] = corpo[k];
      pose[k] = [x * c - y * s, x * s + y * c, 0];
      chao = Math.min(chao, pose[k][1]);
    }
    for (const k in pose) pose[k][1] += .06 - chao;
    return pose;
  }

  /* ---------- Coreografia ----------
     Um dá a meia-lua, o outro desce na cocorinha. Depois trocam. */
  const GINGA = [[.52, direita, esquerda], [.44, base, base], [.52, esquerda, direita], [.44, base, base]];
  const golpe = (a) => {
    const ataque = [lua1, lua2, lua3, lua4, base];
    const defesa = [mesclarPose(base, cocorinha, .55), cocorinha, cocorinha, mesclarPose(cocorinha, base, .3), base];
    const passos = [[.52, direita, esquerda]];
    [.24, .2, .22, .24, .42].forEach((d, i) => passos.push(a ? [d, ataque[i], defesa[i]] : [d, defesa[i], ataque[i]]));
    if (!a) passos[0] = [.52, esquerda, direita];
    return passos;
  };
  function mesclarPose(a, b, k) {
    const r = {};
    for (const parte in a) r[parte] = mistura(a[parte], b[parte], k);
    return r;
  }

  const DURA_AU = 1.25;
  const trilha = [];
  let relogio = 0;
  const juntar = (passos) => passos.forEach(([d, a, b]) => { relogio += d; trilha.push({ t: relogio, a, b }); });
  const aus = [];
  const juntarAu = (lado) => { aus.push({ t: relogio, lado }); relogio += DURA_AU; trilha.push({ t: relogio, a: base, b: base }); };

  juntar(GINGA); juntar(GINGA); juntar(golpe(true));
  juntar(GINGA); juntar(golpe(false));
  juntar(GINGA); juntarAu(1);
  juntar(GINGA); juntar(golpe(false));
  juntar(GINGA); juntar(golpe(true));
  juntar(GINGA); juntarAu(-1);
  const VOLTA = relogio;

  // Curva que passa por todas as poses sem parar em nenhuma
  function curva(p0, p1, p2, p3, u) {
    const u2 = u * u, u3 = u2 * u, r = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      r[i] = .5 * (2 * p1[i] + (p2[i] - p0[i]) * u + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * u2 + (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * u3);
    }
    return r;
  }

  function jogo(tempo) {
    const t = ((tempo % VOLTA) + VOLTA) % VOLTA;
    const n = trilha.length;
    let i = trilha.findIndex((q) => q.t > t);
    if (i < 0) i = 0;
    const antes = i ? trilha[i - 1].t : 0;
    const u = (t - antes) / (trilha[i].t - antes);
    const pega = (k) => trilha[(i + k + n * 2) % n];
    const [k0, k1, k2, k3] = [pega(-2), pega(-1), pega(0), pega(1)];
    const pose = (quem) => {
      const r = {};
      for (const parte in base) {
        r[parte] = curva(k0[quem][parte], k1[quem][parte], k2[quem][parte], k3[quem][parte], u);
        r[parte][1] = Math.max(.05, r[parte][1]);
      }
      return r;
    };
    let a = pose("a"), b = pose("b");

    // O aú leva os dois de um lado para o outro da roda
    let desvio = -.62;
    for (const w of aus) {
      const v = (t - w.t) / DURA_AU;
      if (v >= 1) desvio += 1.24 * w.lado;
      else if (v > 0) {
        const g = suave(0, 1, v);
        desvio += 1.24 * w.lado * g;
        const k = Math.min(suave(0, .16, v), suave(1, .84, v));
        a = mesclarPose(base, au(g, w.lado), k);
        b = mesclarPose(base, au(g, -w.lado), k);
      }
    }
    return { a, b, desvio };
  }

  /* ---------- Quem está na roda ----------
     Gente diferente: altura, idade, cabelo e roupa */
  const RAIO = 2.45;
  const [INICIO, FIM] = [1.08, 5.2];
  const publico = [
    { pele: 1, cabelo: "curto", roupa: "branco", porte: 1 },
    { pele: 0, cabelo: "trancas", roupa: "branco", porte: .97 },
    { pele: 3, cabelo: "curto", roupa: "branco", porte: .76, crianca: true },
    { pele: 2, cabelo: "crespo", roupa: "preto", porte: .98 },
    { pele: 1, cabelo: "lenco", roupa: "branco", porte: .95 },
    { pele: 4, cabelo: "curto", tom: "castanho", roupa: "branco", porte: 1.02, barba: true },
    { pele: 0, cabelo: "crespo", roupa: "branco", porte: .78, crianca: true },
    { pele: 2, cabelo: "careca", roupa: "branco", porte: 1.03, barba: true },
    { pele: 3, cabelo: "coque", roupa: "vermelho", porte: .96 },
    { pele: 1, cabelo: "curto", roupa: "branco", porte: .74, crianca: true },
    { pele: 0, cabelo: "curto", roupa: "branco", porte: 1.02 },
    { pele: 4, cabelo: "trancas", tom: "castanho", roupa: "preto", porte: .95 }
  ].map((p, i) => ({ ...p, ang: INICIO + ((FIM - INICIO) / 11) * i, fase: ((i * 37) % 11) / 90, semente: i * 1.7 }));
  const bateria = [
    { toca: "pandeiro", pele: 2, cabelo: "crespo", roupa: "branco", porte: .98 },
    { toca: "viola", pele: 0, cabelo: "coque", roupa: "branco", porte: .97 },
    { toca: "medio", pele: 3, cabelo: "curto", roupa: "branco", porte: 1.02, barba: true },
    { toca: "gunga", pele: 1, cabelo: "curto", tom: "grisalho", roupa: "branco", porte: 1, barba: true },
    { toca: "atabaque", pele: 0, cabelo: "careca", roupa: "branco", porte: 1.04 },
    { toca: "agogo", pele: 4, cabelo: "trancas", tom: "castanho", roupa: "branco", porte: .95 }
  ].map((p, i) => ({ ...p, ang: ((-47 + i * 18.8) * Math.PI) / 180, semente: 30 + i * 2.3 }));

  // A roda abre um vão para a câmera entrar: quem está perto dela chega para o lado
  function abrirVao(ang, lente, vao) {
    if (ang < lente) return INICIO + (ang - INICIO) * ((lente - vao - INICIO) / (lente - INICIO));
    return FIM - (FIM - ang) * ((FIM - lente - vao) / (FIM - lente));
  }

  /* ---------- Câmera ---------- */
  function camera(larg, alt, p, centro) {
    const retrato = larg < alt * .95;
    const cai = suave(.06, .6, p);
    const elev = ((88 - 69 * cai - 5 * suave(.6, 1, p)) * Math.PI) / 180;
    const giro = ((-52 + 40 * cai + 34 * suave(.5, 1, p)) * Math.PI) / 180;
    const raioTela = retrato ? larg * .47 : Math.min(alt * .46, larg * .27);
    const foco = (raioTela * 7.4) / 3.35;
    const altura = retrato ? Math.min(alt * .3, larg * .56) : Math.min(alt * .47, larg * .28);
    const perto = Math.max(3.7, (foco * 1.7) / altura);
    const dist = 7.4 + (perto - 7.4) * cai;
    const alvo = [0, .72 * cai, 0];
    const [ce, se, cg, sg] = [Math.cos(elev), Math.sin(elev), Math.cos(giro), Math.sin(giro)];
    const olho = soma(alvo, vezes([ce * sg, se, ce * cg], dist));
    const direitaCam = [cg, 0, -sg];
    const cima = [-se * sg, ce, -se * cg];
    const frente = [-ce * sg, -se, -ce * cg];
    const cx = larg * (centro || (retrato ? .5 : .69));
    const cy = retrato ? alt * (.655 + .05 * cai) : alt * (.5 + .115 * cai);
    return {
      cai,
      lente: Math.PI - giro,
      para(q) { const d = menos(olho, q); return vezes(d, 1 / (tamanho(d) || 1)); },
      ver(q) {
        const d = menos(q, olho);
        const z = Math.max(.2, ponto(d, frente));
        const k = foco / z;
        return { x: cx + ponto(d, direitaCam) * k, y: cy - ponto(d, cima) * k, z, k };
      }
    };
  }

  /* ---------- Desenho ----------
     Cada membro é um tronco de cone arredondado. Primeiro sai o traço de nanquim,
     depois a cor de sombra e, por cima, a cor de luz deslocada para o lado do sol. */
  function capsula(ctx, a, ra, b, rb) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d <= Math.abs(ra - rb) + .01) {
      const [c, r] = ra > rb ? [a, ra] : [b, rb];
      ctx.moveTo(c.x + r, c.y);
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      return;
    }
    const ang = Math.atan2(dy, dx), k = Math.acos((ra - rb) / d);
    ctx.moveTo(a.x + Math.cos(ang + k) * ra, a.y + Math.sin(ang + k) * ra);
    ctx.arc(a.x, a.y, ra, ang + k, ang - k + Math.PI * 2);
    ctx.arc(b.x, b.y, rb, ang - k, ang + k);
    ctx.closePath();
  }

  // Celular mais fraco: menos pontos na tela e menos detalhe em quem está longe
  let leveza = 0;

  function desenhar(canvas, tempo, progresso, centro, tema = "claro") {
    const ctx = canvas.getContext("2d");
    const nitidez = Math.min(window.devicePixelRatio || 1, leveza ? 1.25 : 2);
    const larg = canvas.clientWidth, alt = canvas.clientHeight;
    if (!larg || !alt) return;
    if (canvas.width !== Math.round(larg * nitidez) || canvas.height !== Math.round(alt * nitidez)) {
      canvas.width = Math.round(larg * nitidez);
      canvas.height = Math.round(alt * nitidez);
    }
    ctx.setTransform(nitidez, 0, 0, nitidez, 0, 0);
    ctx.clearRect(0, 0, larg, alt);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const T = TEMAS[tema] || TEMAS.claro;
    const cam = camera(larg, alt, limitar(progresso, 0, 1), centro);
    const partes = [];
    // O traço treme de leve, como desenho refeito à mão a cada quadro
    const quadroMao = Math.floor(tempo * 7);
    let conta = 0;
    const treme = () => { const v = Math.sin(quadroMao * 12.9898 + (conta++) * 78.233) * 43758.5453; return (v - Math.floor(v) - .5); };

    // Pinta um grupo de cápsulas como uma forma só. itens: [pontoA, raioA, pontoB, raioB]
    function forma(itens, [luz, sombra], { contorno = 1, brilho = true } = {}) {
      const v = itens.map(([a, ra, b, rb]) => {
        const p = cam.ver(a), q = cam.ver(b);
        const j = Math.min(.9, p.k * .0028);
        return [{ x: p.x + treme() * j, y: p.y + treme() * j }, ra * p.k, { x: q.x + treme() * j, y: q.y + treme() * j }, rb * q.k, p.k];
      });
      const lin = limitar(v[0][4] * .0085, .9, 3.2) * contorno;
      if (contorno) {
        ctx.beginPath();
        v.forEach(([a, ra, b, rb]) => capsula(ctx, a, ra + lin, b, rb + lin));
        ctx.fillStyle = T.traco;
        ctx.fill();
      }
      if (brilho && Math.max(v[0][1], v[0][3]) < (leveza ? 9 : 4.5)) brilho = false;
      ctx.beginPath();
      v.forEach(([a, ra, b, rb]) => capsula(ctx, a, ra, b, rb));
      ctx.fillStyle = brilho ? sombra : luz;
      ctx.fill();
      if (brilho) {
        ctx.beginPath();
        v.forEach(([a, ra, b, rb]) => {
          const d = (r) => ({ x: -r * .13, y: -r * .16 });
          const da = d(ra), db = d(rb);
          capsula(ctx, { x: a.x + da.x, y: a.y + da.y }, ra * .79, { x: b.x + db.x, y: b.y + db.y }, rb * .79);
        });
        ctx.fillStyle = luz;
        ctx.fill();
      }
    }
    const risco = (pontos, grossura, cor) => {
      const v = pontos.map(cam.ver);
      if (grossura < .01 && grossura * v[0].k < (leveza ? 1.1 : .7)) return; // prega que não daria para ver
      ctx.strokeStyle = cor;
      ctx.lineWidth = Math.max(.7, grossura * v[0].k);
      ctx.beginPath();
      if (v.length === 3) { ctx.moveTo(v[0].x, v[0].y); ctx.quadraticCurveTo(v[1].x, v[1].y, v[2].x, v[2].y); }
      else v.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.stroke();
    };
    const poligono = (pontos, cor, linha = 0, corLinha = T.traco) => {
      const v = pontos.map(cam.ver);
      ctx.beginPath();
      v.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.closePath();
      if (cor) { ctx.fillStyle = cor; ctx.fill(); }
      if (linha) { ctx.strokeStyle = corLinha; ctx.lineWidth = Math.max(.8, linha * v[0].k); ctx.stroke(); }
    };
    const fundura = (pts) => pts.reduce((s, q) => s + cam.ver(q).z, 0) / pts.length;
    const parte = (pts, empurra, faz) => partes.push({ z: fundura(pts) - empurra, faz });
    const roda = (x, y, z, r, u, w, n = 22) => Array.from({ length: n }, (_, i) => { const g = (i / n) * Math.PI * 2; return soma([x, y, z], soma(vezes(u, Math.cos(g) * r), vezes(w, Math.sin(g) * r))); });

    const lugar = (x, z, rumo, porte = 1) => {
      const c = Math.cos(rumo), s = Math.sin(rumo);
      return (q) => [x + (q[0] * c + q[2] * s) * porte, q[1] * porte, z + (-q[0] * s + q[2] * c) * porte];
    };

    /* ---------- Uma pessoa ---------- */
    function pessoa(põe, pose, quem) {
      const { porte = 1, dobraJoelho = .35, canta = 0, balanco = 0, nua = false } = quem;
      const pele = COR.peles[quem.pele];
      const camisa = COR.panos[quem.roupa || "branco"];
      const calca = COR.panos.branco;
      const cab = COR.cabelos[quem.tom || "preto"];
      const R = (r) => r * porte;
      const un = (v) => vezes(v, 1 / (tamanho(v) || 1));

      const alto = un(menos(pose.t, pose.q));
      const lado = un([alto[1], -alto[0], 0]);
      const inv = alto[1] < -.1 ? -1 : 1;
      const ombro = (s) => soma(pose.t, soma(vezes(lado, .165 * s), vezes(alto, -.025)));
      const quadril = (s) => soma(pose.q, vezes(lado, .085 * s));
      const noTronco = (u) => mistura(pose.q, pose.t, u);

      /* Pernas: abadá largo, que afina no joelho e abre na barra */
      [[-1, "pe"], [1, "pd"]].forEach(([s, qual]) => {
        const h = quadril(s);
        const [joelho, tornozelo] = junta(h, pose[qual], .43, .43, [dobraJoelho * s * inv, .1, 1]);
        const canela = un(menos(tornozelo, joelho));
        const noChao = canela[1] < -.35 && tornozelo[1] < .3;
        const frente = noChao ? un([s * .28, tornozelo[1] > .1 ? -.55 : 0, 1]) : un(soma(vezes(canela, .75), [0, 0, .55]));
        const calcanhar = soma(tornozelo, vezes(frente, -.045));
        const meio = soma(tornozelo, soma(vezes(frente, .085), [0, noChao && tornozelo[1] < .1 ? -.028 : 0, 0]));
        const dedos = soma(meio, vezes(noChao ? un([frente[0], tornozelo[1] > .1 ? -.1 : 0, frente[2]]) : frente, .062));
        const barra = mistura(joelho, tornozelo, .9);
        const P = [h, joelho, tornozelo, barra].map(põe);
        parte([P[0], P[1], P[2]], 0, () => {
          forma([[põe(calcanhar), R(.034), põe(meio), R(.034)], [põe(meio), R(.034), põe(dedos), R(.021)], [P[3], R(.036), põe(tornozelo), R(.032)]], pele);
          forma([[P[0], R(.098), P[1], R(.072)], [P[1], R(.072), P[3], R(.086)]], calca);
          // Dobras do pano no joelho e na barra
          const lat = un([canela[1], -canela[0], .2]);
          const atras = soma(joelho, vezes([0, 0, -1], .05));
          risco([põe(soma(atras, vezes(lat, .03))), põe(soma(joelho, vezes(canela, .05))), põe(soma(mistura(joelho, h, .12), vezes(lat, -.045)))], .009, T.preto === "#0D0A08" ? "#8d8378" : COR.tinta);
          risco([põe(soma(barra, vezes(lat, .05))), põe(soma(barra, vezes(canela, -.09))), põe(soma(barra, vezes(lat, .015)))], .007, "#8d8378");
          // Emenda do quadril: some com o traço entre a perna e a bacia
          forma([[põe(mistura(h, pose.q, .35)), R(.074), põe(mistura(h, pose.q, .9)), R(.07)]], calca, { contorno: 0, brilho: false });
        });
      });

      const noMundo = (v) => menos(põe(v), põe([0, 0, 0]));
      const paraCorpo = cam.para(põe(pose.t));
      const giroCam = Math.atan2(ponto(un(noMundo(lado)), paraCorpo), ponto(un(noMundo([0, 0, 1])), paraCorpo));
      const deFrente = Math.cos(giroCam);
      const volta = (c, rx, rz, abre = 1.5) => Array.from({ length: 9 }, (_, i) => { const g = giroCam - abre + (i / 8) * abre * 2; return põe(soma(c, soma(vezes(lado, Math.sin(g) * rx), [0, 0, Math.cos(g) * rz]))); });

      /* Tronco: ombros caídos, peito, cintura e bacia */
      const [oe, od] = [ombro(-1), ombro(1)];
      const nuca = soma(pose.t, vezes(alto, .035));
      const C = (v) => põe(v);
      parte([C(pose.t), C(pose.q)], .015, () => {
        forma([[C(quadril(-1)), R(.105), C(quadril(1)), R(.105)], [C(pose.q), R(.115), C(noTronco(.2)), R(.112)]], calca);
        const pano = nua ? pele : camisa;
        forma([
          [C(oe), R(.052), C(od), R(.052)],
          [C(oe), R(.052), C(noTronco(.32)), R(.098)],
          [C(od), R(.052), C(noTronco(.32)), R(.098)],
          [C(noTronco(.8)), R(.118), C(noTronco(.22)), R(.108)],
          [C(nuca), R(.05), C(oe), R(.046)],
          [C(nuca), R(.05), C(od), R(.046)]
        ], pano);
        // Pregas da camisa puxando para a cintura
        const frenteT = (u, x, z = .1) => C(soma(noTronco(u), soma(vezes(lado, x), [0, 0, z])));
        if (!nua && deFrente > .1) {
          risco([frenteT(.62, -.075), frenteT(.42, -.06), frenteT(.27, -.075)], .008, camisa[1]);
          risco([frenteT(.5, .07), frenteT(.38, .045), frenteT(.26, .06)], .008, camisa[1]);
        }
        // Corda na cintura, sem cor de graduação, com as pontas soltas
        const cintura = noTronco(.17);
        risco(volta(cintura, .104, .106, 1.42), .034, COR.tinta);
        if (deFrente > -.35) {
          const no = soma(cintura, soma(vezes(lado, .06), [0, 0, .108]));
          const cai = (x, l) => põe(soma(no, [x + balanco * .09, -l, .02]));
          risco([põe(no), cai(.0, .13), cai(.03, .25)], .024, COR.tinta);
          risco([põe(no), cai(.03, .1), cai(.07, .2)], .024, COR.tinta);
        }
      });

      /* Braços */
      [[-1, "me"], [1, "md"]].forEach(([s, qual]) => {
        const o = ombro(s);
        const [cot, punho] = junta(o, pose[qual], .275, .245, [.75 * s, -1 * inv, -.3]);
        const dir = un(menos(punho, cot));
        const palma = soma(punho, vezes(dir, .052));
        const pontas = soma(palma, soma(vezes(dir, .05), [0, -.008, 0]));
        const dedao = soma(punho, soma(vezes(dir, .045), soma(vezes([0, 1, 0], .035 * inv), [-s * .018, 0, .01])));
        const P = [o, cot, punho].map(põe);
        parte([P[0], P[1], P[2]], .045, () => {
          forma([[põe(punho), R(.024), põe(dedao), R(.012)]], pele);
          forma([[P[0], R(.05), P[1], R(.036)], [P[1], R(.038), P[2], R(.025)], [P[2], R(.025), põe(palma), R(.031)], [põe(palma), R(.031), põe(pontas), R(.018)]], pele);
          if (!nua) {
            const m = mistura(o, cot, .52);
            forma([[P[0], R(.054), põe(m), R(.053)]], camisa);
            forma([[põe(mistura(o, pose.t, .12)), R(.043), põe(mistura(o, pose.t, .5)), R(.05)]], camisa, { contorno: 0, brilho: false });
          }
        });
      });

      /* Pescoço e cabeça. O pescoço sai do meio dos ombros e vai um pouco para a frente */
      const eixoCab = un(soma(vezes(alto, .62), [0, .62 * inv, .16]));
      const olha = un([Math.sin(quem.olhar || 0), -.06 * inv, Math.cos(quem.olhar || 0)]);
      const rosto = un(menos(olha, vezes(eixoCab, ponto(olha, eixoCab) * .6)));
      const orelhaLado = un([eixoCab[1] * rosto[2] - eixoCab[2] * rosto[1], eixoCab[2] * rosto[0] - eixoCab[0] * rosto[2], eixoCab[0] * rosto[1] - eixoCab[1] * rosto[0]]);
      const K = quem.crianca ? 1.16 : 1;
      const cen = soma(pose.t, soma(vezes(eixoCab, .205 * (K > 1 ? 1.06 : 1)), [0, 0, .022]));
      const em = (f, u, l = 0) => soma(cen, vezes(soma(soma(vezes(rosto, f), vezes(eixoCab, u)), vezes(orelhaLado, l)), K));
      const centroTela = põe(cen);
      const paraCam = cam.para(centroTela);
      const df = ponto(un(noMundo(rosto)), paraCam), ut = ponto(un(noMundo(eixoCab)), paraCam);
      const RK = (r) => R(r) * K;

      parte([põe(pose.t), centroTela], -.01, () => {
        forma([[põe(soma(pose.t, vezes(alto, -.01))), R(.056), põe(em(-.01, -.07)), R(.046)]], pele);
        if (!nua && deFrente > -.2) risco(volta(soma(pose.t, vezes(alto, .042 - .022 * Math.max(0, deFrente))), .054, .06, 1.12), .0095, "#8d8378");
      });

      parte([centroTela], .03, () => {
        const cranio = [[põe(em(-.006, .012)), RK(.088), põe(em(.008, -.01)), RK(.081)]];
        const queixo = [[põe(em(.02, -.022)), RK(.07), põe(em(.038, -.084)), RK(.038)]];
        const face = [...cranio, ...queixo];
        const cabelo = {
          curto: [[põe(em(-.012, .02)), RK(.094), põe(em(-.02, -.012)), RK(.084)]],
          crespo: [[põe(em(-.02, .045)), RK(.13), põe(em(-.04, -.005)), RK(.108)]],
          coque: [[põe(em(-.012, .02)), RK(.095), põe(em(-.02, -.012)), RK(.085)], [põe(em(-.045, .13)), RK(.048), põe(em(-.05, .135)), RK(.048)]],
          trancas: [[põe(em(-.012, .02)), RK(.096), põe(em(-.022, -.012)), RK(.087)]],
          lenco: [[põe(em(-.014, .026)), RK(.1), põe(em(-.045, .055)), RK(.088)], [põe(em(-.075, .1)), RK(.045), põe(em(-.095, .085)), RK(.034)]],
          careca: null
        }[quem.cabelo];
        const corCab = quem.cabelo === "lenco" ? COR.panos.vermelho : cab;
        const sLado = ponto(un(noMundo(orelhaLado)), paraCam);
        const pertoS = sLado > 0 ? 1 : -1;
        const orelha = (s) => forma([[põe(em(-.006, -.012, .083 * s)), RK(.017), põe(em(-.002, -.032, .079 * s)), RK(.012)]], pele, { contorno: .7 });
        // De onde a câmera olha, em volta da cabeça: 0 é de frente
        const azCam = Math.atan2(sLado, df);
        // Linha que dá a volta na cabeça. perfil: [ângulo, altura]
        const alturaEm = (perfil, g) => {
          const x = Math.abs(Math.atan2(Math.sin(g), Math.cos(g)));
          for (let i = 1; i < perfil.length; i++) if (x <= perfil[i][0]) { const [x0, y0] = perfil[i - 1], [x1, y1] = perfil[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
          return perfil[perfil.length - 1][1];
        };
        // Pinta só a parte da forma acima (ou abaixo) dessa linha
        const recorte = (itens, cor, perfil, sentido) => {
          const pts = [];
          for (let i = 0; i <= 12; i++) { const g = azCam - 1.72 + (i / 12) * 3.44; pts.push(põe(em(Math.cos(g) * .094, alturaEm(perfil, g), Math.sin(g) * .094))); }
          const v = pts.map(cam.ver);
          const longe = cam.ver(põe(em(0, .5 * sentido))), base0 = cam.ver(centroTela);
          const [ux, uy] = [longe.x - base0.x, longe.y - base0.y];
          ctx.save();
          ctx.beginPath();
          v.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
          ctx.lineTo(v[12].x + ux + (v[12].x - v[0].x), v[12].y + uy + (v[12].y - v[0].y));
          ctx.lineTo(v[0].x + ux - (v[12].x - v[0].x), v[0].y + uy - (v[12].y - v[0].y));
          ctx.closePath();
          ctx.clip();
          forma(itens, cor, { contorno: 0 });
          ctx.restore();
        };
        const soltas = () => quem.cabelo === "trancas" && [-.05, -.025, 0, .025, .05].forEach((l, i) => {
          const v = balanco * .05;
          forma([[põe(em(-.075, -.03, l)), RK(.017), põe(em(-.1 - v, -.13, l * 1.25)), RK(.015)], [põe(em(-.1 - v, -.13, l * 1.25)), RK(.015), põe(em(-.095 - v * 1.6, -.205 - (i % 2) * .025, l * 1.35)), RK(.01)]], corCab, { contorno: .7 });
        });

        if (df > -.15) soltas();
        if (cabelo) forma(cabelo, corCab);
        if (ut > .72) { if (!cabelo) forma(cranio, pele); return; } // visto de cima
        orelha(-pertoS);
        forma(face, pele);
        if (cabelo) recorte(cabelo, corCab, [[0, .062], [.5, .058], [.95, .034], [1.2, -.006], [1.42, -.012], [1.6, .012], [1.95, -.045], [2.5, -.075], [3.2, -.082]], 1);
        if (quem.barba) recorte(queixo.concat([[põe(em(.0, -.03)), RK(.079), põe(em(.012, -.04)), RK(.074)]]), cab, [[0, -.036], [.22, -.04], [.5, -.052], [.85, -.04], [1.25, -.012], [1.45, -.02], [1.6, -.2], [3.2, -.3]], -1);
        if (df < .93) orelha(pertoS); else { orelha(-1); orelha(1); }
        if (df <= -.15) soltas();
        if (df < -.45) return;

        const tintaRosto = COR.tinta;
        [-1, 1].forEach((s) => {
          const n = un(noMundo(soma(vezes(rosto, .85), vezes(orelhaLado, .5 * s))));
          if (ponto(n, paraCam) < .12) return;
          risco([põe(em(.082, .026, .052 * s)), põe(em(.094, .034, .034 * s)), põe(em(.096, .026, .017 * s))], .0085, tintaRosto);
          const olho = cam.ver(põe(em(.088, .002, .034 * s)));
          ctx.fillStyle = tintaRosto;
          ctx.beginPath();
          ctx.ellipse(olho.x, olho.y, RK(.0105) * olho.k * (.45 + .55 * Math.abs(df)), RK(.0095) * olho.k, 0, 0, 7);
          ctx.fill();
        });
        // Nariz e boca
        risco([põe(em(.092, .0, .004 * pertoS)), põe(em(.116, -.024, .012 * pertoS)), põe(em(.094, -.03, .001))], .008, pele[1]);
        if (df > -.05) {
          const labio = quem.barba ? "#B5655A" : "#3A0F0A";
          if (canta > .25) {
            const b = cam.ver(põe(em(.082, -.06)));
            ctx.fillStyle = "#4A120C";
            ctx.beginPath();
            ctx.ellipse(b.x, b.y, RK(.018) * b.k * (.35 + .65 * Math.max(0, df)), RK(.006 + .012 * canta) * b.k, 0, 0, 7);
            ctx.fill();
          } else risco([põe(em(.078, -.055, -.023)), põe(em(.09, -.065, 0)), põe(em(.078, -.055, .023))], .0075, labio);
        }
      });
    }

    /* ---------- Chão: o círculo tem a mesma borda do site ---------- */
    const anel = (r, cor) => poligono(roda(0, 0, 0, r, [1, 0, 0], [0, 0, 1], 80), cor);
    const noChao = (x, z, r, cor) => poligono(roda(x, 0, z, r, [1, 0, 0], [0, 0, 1], 26), cor);
    anel(2.06, COR.tinta);
    if (tema === "escuro") poligono(roda(0, 0, 0, 2.06, [1, 0, 0], [0, 0, 1], 80), null, .012, "#F4EDE2");
    const DENTES = 56;
    const pol = (r, g) => [Math.cos(g) * r, 0, Math.sin(g) * r];
    const passo = (Math.PI * 2) / DENTES;
    for (let i = 0; i < DENTES; i++) {
      const g = i * passo;
      poligono([pol(2.02, g), pol(2.02, g + passo), pol(1.9, g + passo / 2)], "#FFFFFF");
      if (i % 2) poligono([pol(1.87, g + passo / 2), pol(1.8, g + passo), pol(1.73, g + passo / 2), pol(1.8, g)], i % 4 === 1 ? COR.ocre : COR.chao);
    }
    anel(1.7, COR.ocre);
    anel(1.665, COR.chao);

    const { a, b, desvio } = jogo(tempo);
    const eixoJogo = Math.PI / 2 + .32 * Math.sin(tempo * .23);
    const [fx, fz] = [Math.sin(eixoJogo), Math.cos(eixoJogo)];
    const [rx, rz] = [Math.cos(eixoJogo), -Math.sin(eixoJogo)];
    const MEIO = .8;
    const jogA = [-fx * MEIO + rx * desvio * .55, -fz * MEIO + rz * desvio * .55];
    const jogB = [fx * MEIO + rx * desvio * .55, fz * MEIO + rz * desvio * .55];
    const sombraDe = (pose, [x, z], rumo) => {
      const p = lugar(x, z, rumo);
      [["pe", .13], ["pd", .13], ["q", .3]].forEach(([k, r]) => { const v = p(pose[k]); noChao(v[0], v[2], r * (1 - limitar(pose[k][1] - (k === "q" ? .6 : 0), 0, .7)), COR.chaoSombra); });
    };
    sombraDe(a, jogA, eixoJogo);
    sombraDe(b, jogB, eixoJogo + Math.PI);

    // Quem ficou fora do quadro não precisa ser desenhado
    const fora = (x, z) => { const v = cam.ver([x, .7, z]); return v.x < -v.k * .8 || v.x > larg + v.k * .8; };
    const emVolta = (ang, raio) => [Math.sin(ang) * raio, -Math.cos(ang) * raio];
    const sentados = publico.map((p) => ({ ...p, ang: abrirVao(p.ang, cam.lente, .98 * cam.cai) }));
    sentados.forEach((p) => noChao(...emVolta(p.ang, RAIO + .04), .4 * p.porte, T.sombra));
    bateria.forEach((p) => noChao(...emVolta(p.ang, RAIO + .1), .3, T.sombra));

    /* Jogadores: cada um olha para o outro */
    const vento = Math.sin(tempo * 3.27);
    pessoa(lugar(...jogA, eixoJogo), a, { pele: 0, cabelo: "curto", roupa: "branco", nua: true, balanco: vento });
    pessoa(lugar(...jogB, eixoJogo + Math.PI), b, { pele: 2, cabelo: "trancas", roupa: "branco", balanco: -vento });

    /* Quem bate palma e responde o coro. O andamento é o da gravação: uma palma a cada 0,894 s */
    const batida = tempo / .894;
    const coro = Math.sin(tempo * .435) > -.2 ? 1 : .15;
    sentados.forEach((p) => {
      const [x, z] = emVolta(p.ang, RAIO);
      if (fora(x, z)) return;
      const rumo = Math.atan2(-x, -z);
      const f = batida + p.fase;
      const abre = .025 + .13 * Math.pow(Math.abs(Math.sin(f * Math.PI)), .7);
      const vai = Math.sin(f * Math.PI + p.semente) * .022;
      pessoa(lugar(x, z, rumo, p.porte), {
        q: [0, .13, -.08], t: [vai, .575, -.02 + .012 * Math.sin(f * Math.PI * 2)], pe: [.13, .06, .27], pd: [-.13, .06, .33],
        me: [-abre, .63 + .02 * Math.sin(p.semente), .3], md: [abre, .66 + .02 * Math.sin(p.semente), .3]
      }, { ...p, dobraJoelho: 2.6, olhar: Math.sin(p.semente + tempo * .35) * .28, canta: coro * (.35 + .65 * Math.abs(Math.sin(tempo * 5.2 + p.semente))), balanco: vai * 10 });
    });

    /* Bateria, em pé */
    bateria.forEach((m, i) => {
      const [x, z] = emVolta(m.ang, RAIO + .1);
      if (fora(x, z)) return;
      const põe = lugar(x, z, Math.atan2(-x, -z), m.porte);
      const R = (r) => r * m.porte;
      const toque = Math.sin((batida * 2 + (i % 2) * .5) * Math.PI);
      const vai = Math.sin(batida * Math.PI + i) * .018;
      const pose = { q: [vai, .84, 0], t: [vai * 1.4, 1.31, .015], pe: [-.16, .06, .03], pd: [.17, .06, -.02], me: [-.2, 1, .3], md: [.05, 1.05, .34] };

      if (["gunga", "medio", "viola"].includes(m.toca)) {
        const comp = { gunga: 1, medio: .95, viola: .9 }[m.toca];
        const cab = { gunga: .118, medio: .1, viola: .082 }[m.toca];
        pose.me = [-.235, .95, .3];
        pose.md = [-.06 + .05 * toque, 1.12, .37];
        const pe = [-.235, .72, .33], k = [.8, 0, .6];
        const verga = [];
        for (let j = 0; j <= 14; j++) {
          const u = j / 14, c = .136 * 4 * u * (1 - u);
          verga.push([pe[0] - k[0] * c, pe[1] + 1.32 * comp * u, pe[2] - k[2] * c]);
        }
        const corpo = [pe[0] - .125, .975, pe[2] - .05];
        parte([põe(verga[7])], .2, () => {
          risco([verga[0], verga[14]].map(põe), .009, tema === "escuro" ? "#F4EDE2" : "#6f675f");
          const itens = [];
          for (let j = 0; j < 14; j++) itens.push([põe(verga[j]), R(.0165 - j * .0004), põe(verga[j + 1]), R(.0165 - (j + 1) * .0004)]);
          forma([[põe(corpo), R(cab), põe(soma(corpo, [-.035, 0, -.01])), R(cab * .93)]], [COR.ocre, COR.ocreSombra]);
          forma([[põe(soma(corpo, [-.07, 0, .005])), R(cab * .6), põe(soma(corpo, [-.072, 0, .005])), R(cab * .6)]], ["#3A2415", "#24140A"], { contorno: .7 });
          forma(itens, [COR.madeira, COR.madeiraSombra]);
          risco([soma(corpo, [.02, .03, .03]), [pe[0] - .02, .985, pe[2]]].map(põe), .012, COR.couro);
        });
        const ponta = [pose.md[0] - .19, pose.md[1] + .14, pose.md[2] + .02];
        parte([põe(pose.md)], .26, () => {
          risco([soma(pose.md, [.05, -.04, 0]), ponta].map(põe), .012, COR.madeiraSombra);
          const cx = soma(pose.md, [.015, -.07, .02]); // caxixi
          forma([[põe(cx), R(.022), põe(soma(cx, [0, -.055, 0])), R(.034)]], [COR.couro, "#CDB88F"], { contorno: .8 });
        });
      } else if (m.toca === "atabaque") {
        const bate = (f) => Math.pow(Math.max(0, Math.sin((batida * 2 + f) * Math.PI)), 2) * .13;
        pose.me = [-.085, 1 + bate(0), .4];
        pose.md = [.085, 1 + bate(1), .4];
        parte([põe([0, .6, .45])], .1, () => {
          const e = (y) => põe([0, y, .45]);
          forma([[e(.8), R(.165), e(.62), R(.172)], [e(.62), R(.172), e(.18), R(.115)]], [COR.madeira, COR.madeiraSombra]);
          const aro = (y, r, g, cor) => poligono(roda(...põe([0, y, .45]), R(r), [1, 0, 0], [0, 0, 1], 24).filter(() => true), null, g, cor);
          for (let j = 0; j < 7; j++) { const g = Math.PI * (.12 + j * .127); risco([põe([Math.cos(g) * .168, .9, .45 + Math.sin(g) * .168]), põe([Math.cos(g + .12) * .172, .62, .45 + Math.sin(g + .12) * .172])], .009, COR.couro); }
          aro(.62, .174, .022, COR.tinta);
          aro(.3, .137, .022, COR.tinta);
          poligono(roda(...põe([0, .955, .45]), R(.168), [1, 0, 0], [0, 0, 1], 26), COR.couro, .018);
        });
      } else if (m.toca === "pandeiro") {
        const gira = .12 * toque;
        pose.me = [-.13, 1.1, .33];
        pose.md = [.06 + .05 * toque, 1.17, .42];
        const c = [-.05, 1.19, .37], u = [Math.cos(gira), Math.sin(gira), 0], w = [-Math.sin(gira) * .95, Math.cos(gira) * .95, .3];
        parte([põe(c)], .2, () => {
          const disco = (r, cor, l) => poligono(roda(...c, r, u, w, 26).map(põe), cor, l);
          disco(.158, COR.madeira, .016);
          disco(.13, COR.couro, .008);
          for (let j = 0; j < 5; j++) { const g = (j / 5) * Math.PI * 2 + .3; const p = soma(c, soma(vezes(u, Math.cos(g) * .146), vezes(w, Math.sin(g) * .146))); forma([[põe(p), R(.017), põe(p), R(.017)]], [COR.ocre, COR.ocreSombra], { contorno: .6 }); }
        });
      } else {
        pose.me = [-.14, 1.08, .33];
        pose.md = [.05, 1.2 + .06 * toque, .4];
        parte([põe([-.14, 1.2, .38])], .22, () => {
          const cabo = [-.14, 1.1, .36];
          const sino = (dx, y, r) => {
            risco([cabo, [cabo[0] + dx * .4, y - .12, .37], [cabo[0] + dx, y - .06, .38]].map(põe), .018, COR.tinta);
            forma([[põe([cabo[0] + dx, y - .06, .38]), R(.014), põe([cabo[0] + dx * 1.25, y + .06, .39]), R(r)]], [COR.ocre, COR.ocreSombra]);
          };
          sino(-.075, 1.32, .046);
          sino(.06, 1.29, .037);
        });
        parte([põe(pose.md)], .24, () => risco([pose.md, soma(pose.md, [-.17, .1, -.01])].map(põe), .014, COR.madeiraSombra));
      }
      pessoa(põe, pose, { ...m, olhar: Math.sin(tempo * .3 + m.semente) * .2, canta: (m.toca === "gunga" ? 1.15 - coro : coro * .8) * Math.abs(Math.sin(tempo * 4.7 + m.semente)), balanco: vai * 10 });
    });

    partes.sort((p, q) => q.z - p.z).forEach((p) => p.faz());
  }

  return { desenhar, volta: VOLTA, aliviar() { leveza = 1; } };
})();
