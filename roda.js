/*
  Roda de capoeira desenhada em canvas, sem biblioteca.
  Cada pessoa é um esqueleto de pontos em 3D (metros). A câmera projeta os
  pontos na tela e cada parte do corpo vira um traço grosso, do fundo para a frente.

  Roda.desenhar(canvas, tempo, progresso, centro)
    tempo      segundos: move o jogo, as palmas e a bateria
    progresso  0 a 1: a câmera sai de cima e desce até o chão
    centro     opcional: onde fica o meio da roda na largura (0 a 1)
*/
const Roda = (() => {
  "use strict";

  const COR = {
    chao: "#F2A93B", sombraChao: "#D98E20", sombraFora: "#D94E72",
    branco: "#FFFFFF", brancoLonge: "#F5D5DC", tinta: "#35101F",
    madeira: "#8F4A2C", cabaca: "#F2A93B",
    peles: ["#4B1F16", "#6B3120", "#8F4A2C", "#B9713F", "#DDA273"]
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

  /* ---------- Quem está na roda ---------- */
  const cabelos = ["curto", "crespo", "coque", "curto", "trancas", "crespo", "curto"];
  const RAIO = 2.45;
  const publico = [];
  const [INICIO, FIM] = [1.08, 5.2];
  for (let i = 0; i < 12; i++) {
    publico.push({ ang: INICIO + ((FIM - INICIO) / 11) * i, pele: COR.peles[(i * 3 + 1) % 5], cabelo: cabelos[(i * 2) % 7], fase: (i % 3) * .05 });
  }
  const bateria = ["pandeiro", "viola", "medio", "gunga", "atabaque", "agogo"].map((toca, i) => ({
    toca, ang: ((-47 + i * 18.8) * Math.PI) / 180, pele: COR.peles[[2, 0, 3, 1, 0, 4][i]], cabelo: cabelos[(i + 1) % 7]
  }));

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
      ver(q) {
        const d = menos(q, olho);
        const z = Math.max(.2, ponto(d, frente));
        const k = foco / z;
        return { x: cx + ponto(d, direitaCam) * k, y: cy - ponto(d, cima) * k, z, k };
      }
    };
  }

  /* ---------- Desenho ---------- */
  function desenhar(canvas, tempo, progresso, centro) {
    const ctx = canvas.getContext("2d");
    const nitidez = Math.min(window.devicePixelRatio || 1, 2);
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

    const cam = camera(larg, alt, limitar(progresso, 0, 1), centro);
    const partes = [];

    const traco = (pontos, grossura, cor, empurra = 0) => {
      const v = pontos.map(cam.ver);
      const z = v.reduce((s, q) => s + q.z, 0) / v.length;
      partes.push({ z: z - empurra, faz() {
        ctx.strokeStyle = cor;
        ctx.lineWidth = Math.max(1, grossura * (v.reduce((s, q) => s + q.k, 0) / v.length));
        ctx.beginPath();
        v.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.stroke();
      } });
    };
    const bola = (centro, raio, cor, empurra = 0) => {
      const v = cam.ver(centro);
      partes.push({ z: v.z - empurra, faz() {
        ctx.fillStyle = cor;
        ctx.beginPath();
        ctx.arc(v.x, v.y, raio * v.k, 0, 7);
        ctx.fill();
      } });
    };
    const mancha = (pontos, cor, borda, corBorda, empurra = 0) => {
      const v = pontos.map(cam.ver);
      const z = v.reduce((s, q) => s + q.z, 0) / v.length;
      const k = v.reduce((s, q) => s + q.k, 0) / v.length;
      partes.push({ z: z - empurra, faz() {
        ctx.beginPath();
        v.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.closePath();
        ctx.fillStyle = cor;
        ctx.fill();
        if (borda) { ctx.strokeStyle = corBorda || cor; ctx.lineWidth = borda * k; ctx.stroke(); }
      } });
    };
    const noChao = (x, z, raio, cor, lados = 40) => {
      ctx.fillStyle = cor;
      ctx.beginPath();
      for (let i = 0; i < lados; i++) {
        const a = (i / lados) * Math.PI * 2;
        const v = cam.ver([x + Math.cos(a) * raio, 0, z + Math.sin(a) * raio]);
        if (i) ctx.lineTo(v.x, v.y); else ctx.moveTo(v.x, v.y);
      }
      ctx.fill();
    };

    // Põe os pontos de uma pessoa no lugar dela, virada para "rumo"
    const lugar = (x, z, rumo) => {
      const c = Math.cos(rumo), s = Math.sin(rumo);
      return (q) => [x + q[0] * c + q[2] * s, q[1], z - q[0] * s + q[2] * c];
    };

    function pessoa(põe, pose, { pele, cabelo, olhar = 0, dobraJoelho = .35 }) {
      const eixo = menos(pose.t, pose.q);
      const comp = tamanho(eixo) || 1;
      const alto = vezes(eixo, 1 / comp);
      // O ombro acompanha o giro do corpo (no aú o eixo do ombro gira junto)
      const lado = [alto[1], -alto[0], 0];
      const norma = tamanho(lado) || 1;
      const l = vezes(lado, 1 / norma);
      const ombro = (s) => soma(pose.t, vezes(l, .185 * s));
      const quadril = (s) => soma(pose.q, vezes(l, .1 * s));
      const invertido = alto[1] < 0 ? -1 : 1;

      const pernas = [[-1, "pe"], [1, "pd"]].map(([s, pe]) => {
        const h = quadril(s);
        const [joelho, tornozelo] = junta(h, pose[pe], .43, .43, [dobraJoelho * s * invertido, .1, 1]);
        return { pontos: [h, joelho, tornozelo].map(põe), joelho, tornozelo };
      });
      const bracos = [[-1, "me"], [1, "md"]].map(([s, mao]) => {
        const o = ombro(s);
        const [cotovelo, punho] = junta(o, pose[mao], .28, .27, [.7 * s, -1 * invertido, -.25]);
        return [o, cotovelo, punho].map(põe);
      });

      const fundo = (pts) => pts.reduce((s, q) => s + cam.ver(q).z, 0) / pts.length;
      const esqLonge = fundo(pernas[0].pontos) > fundo(pernas[1].pontos);
      pernas.forEach((perna, i) => {
        const longe = (i === 0) === esqLonge;
        const [h, j, a] = perna.pontos;
        // O pé aponta para a frente da canela
        const canela = menos(perna.tornozelo, perna.joelho);
        const bico = soma(perna.tornozelo, canela[1] < -.2 ? [0, -.025, .15] : vezes(canela, .26));
        traco([a, põe(bico)], .075, pele, -.01);
        traco([h, j, mistura(j, a, .86)], .165, longe ? COR.brancoLonge : COR.branco);
      });

      mancha([ombro(-1), ombro(1), quadril(1), quadril(-1)].map(põe), COR.branco, .15, COR.branco, .02);
      // Corda na cintura, da cor do contorno: não representa graduação nenhuma
      const cintura = (s) => soma(soma(pose.q, vezes(alto, .07)), vezes(l, .15 * s));
      traco([cintura(-1), cintura(1)].map(põe), .045, COR.tinta, .16);

      bracos.forEach(([o, c, m]) => {
        traco([o, c, m], .08, pele, .05);
        traco([o, mistura(o, c, .5)], .125, COR.branco, .07);
      });

      const pescoco = soma(pose.t, vezes(alto, .1));
      const cabeca = soma(pose.t, soma(vezes(alto, .25), [0, 0, .04]));
      traco([pose.t, pescoco].map(põe), .09, pele, .01);
      const rosto = soma(cabeca, [Math.sin(olhar) * .035, -.02 * invertido, .045]);
      const nuca = soma(cabeca, vezes(alto, .035));
      if (cabelo === "crespo") bola(põe(nuca), .165, COR.tinta, .02);
      else bola(põe(nuca), .125, COR.tinta, .02);
      if (cabelo === "coque") bola(põe(soma(nuca, vezes(alto, .14))), .07, COR.tinta, .02);
      if (cabelo === "trancas") traco([põe(soma(nuca, [0, 0, -.06])), põe(soma(pose.t, [0, -.12, -.12]))], .1, COR.tinta, -.02);
      bola(põe(rosto), .108, pele, .02);
    }

    /* Chão e sombras */
    noChao(0, 0, 2.02, COR.chao, 72);

    const { a, b, desvio } = jogo(tempo);
    const eixoJogo = Math.PI / 2 + .32 * Math.sin(tempo * .23);
    const [fx, fz] = [Math.sin(eixoJogo), Math.cos(eixoJogo)];
    // O aú anda de lado, para o fundo e para a frente da roda
    const [rx, rz] = [Math.cos(eixoJogo), -Math.sin(eixoJogo)];
    const MEIO = .8;
    const jogA = [-fx * MEIO + rx * desvio * .7, -fz * MEIO + rz * desvio * .7];
    const jogB = [fx * MEIO + rx * desvio * .7, fz * MEIO + rz * desvio * .7];

    noChao(...jogA, .4, COR.sombraChao);
    noChao(...jogB, .4, COR.sombraChao);

    const emVolta = (ang, raio) => [Math.sin(ang) * raio, -Math.cos(ang) * raio];
    const sentados = publico.map((p) => ({ ...p, ang: abrirVao(p.ang, cam.lente, .98 * cam.cai) }));
    sentados.forEach((p) => noChao(...emVolta(p.ang, RAIO), .42, COR.sombraFora, 24));
    bateria.forEach((p) => noChao(...emVolta(p.ang, RAIO + .1), .34, COR.sombraFora, 24));

    /* Jogadores */
    pessoa(lugar(...jogA, eixoJogo), a, { pele: COR.peles[0], cabelo: "curto" });
    pessoa(lugar(...jogB, eixoJogo + Math.PI), b, { pele: COR.peles[1], cabelo: "crespo" });

    /* Quem bate palma, sentado */
    const batida = tempo * 1.04;
    sentados.forEach((p) => {
      const [x, z] = emVolta(p.ang, RAIO);
      const rumo = Math.atan2(-x, -z);
      const abre = .04 + .11 * Math.abs(Math.sin((batida + p.fase) * Math.PI));
      const balanco = .025 * Math.sin((batida + p.fase) * Math.PI);
      pessoa(lugar(x, z, rumo), {
        q: [0, .15, -.06], t: [balanco, .58, .02], pe: [.12, .07, .3], pd: [-.12, .07, .34],
        me: [-abre, .7, .33], md: [abre, .7, .33]
      }, { pele: p.pele, cabelo: p.cabelo, dobraJoelho: 2.4 });
    });

    /* Bateria, em pé */
    bateria.forEach((m, i) => {
      const [x, z] = emVolta(m.ang, RAIO + .1);
      const põe = lugar(x, z, Math.atan2(-x, -z));
      const toque = Math.sin((batida * 2 + (i % 2) * .5) * Math.PI);
      const pose = { q: [0, .86, 0], t: [.02 * toque, 1.33, .02], pe: [-.17, .06, .02], pd: [.17, .06, .02], me: [-.2, 1, .3], md: [.05, 1.05, .34] };

      if (["gunga", "medio", "viola"].includes(m.toca)) {
        const porte = { gunga: 1, medio: .94, viola: .88 }[m.toca];
        const cabaca = { gunga: .125, medio: .105, viola: .085 }[m.toca];
        pose.me = [-.24, .96, .3];
        pose.md = [-.08 + .05 * toque, 1.14, .36];
        const pe = [-.24, .74, .32], k = [.8, 0, .6];
        const verga = [];
        for (let j = 0; j <= 12; j++) {
          const u = j / 12;
          verga.push(põe([pe[0] - k[0] * .17 * 4 * u * (1 - u) * .8, pe[1] + 1.32 * porte * u, pe[2] - k[2] * .17 * 4 * u * (1 - u) * .8]));
        }
        traco(verga, .036, COR.tinta, .22);
        traco([verga[0], verga[12]], .008, COR.branco, .23);
        const noCorpo = [pe[0] - .13, .98, pe[2] - .06];
        bola(põe(noCorpo), cabaca, COR.cabaca, .2);
        bola(põe(soma(noCorpo, [-.05, 0, -.01])), cabaca * .62, COR.tinta, .205);
        traco([pose.md, [pose.md[0] - .17, pose.md[1] + .13, pose.md[2] + .02]].map(põe), .014, COR.madeira, .25);
      } else if (m.toca === "atabaque") {
        pose.me = [-.09, .98 + .07 * Math.max(0, toque), .42];
        pose.md = [.09, .98 + .07 * Math.max(0, -toque), .42];
        const topo = cam.ver(põe([0, .94, .45])), fim = cam.ver(põe([0, .04, .45]));
        partes.push({ z: topo.z - .12, faz() {
          const [dx, dy] = [fim.x - topo.x, fim.y - topo.y];
          const d = Math.hypot(dx, dy) || 1;
          const [nx, ny] = [-dy / d, dx / d];
          const faixa = (u, r) => { const q = { x: topo.x + dx * u, y: topo.y + dy * u, k: topo.k + (fim.k - topo.k) * u }; return [q.x + nx * r * q.k, q.y + ny * r * q.k, q.x - nx * r * q.k, q.y - ny * r * q.k, q.k]; };
          const lados = [[0, .17], [.35, .185], [.75, .145], [1, .12]].map(([u, r]) => faixa(u, r));
          ctx.fillStyle = COR.madeira;
          ctx.beginPath();
          lados.forEach((q, j) => (j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
          [...lados].reverse().forEach((q) => ctx.lineTo(q[2], q[3]));
          ctx.fill();
          ctx.strokeStyle = COR.tinta;
          ctx.lineCap = "butt";
          [[.2, .178], [.68, .152]].forEach(([u, r]) => { const q = faixa(u, r); ctx.lineWidth = .04 * q[4]; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[2], q[3]); ctx.stroke(); });
          ctx.lineCap = "round";
        } });
        const couro = [];
        for (let j = 0; j < 20; j++) { const g = (j / 20) * Math.PI * 2; couro.push(põe([Math.cos(g) * .165, .94, .45 + Math.sin(g) * .165])); }
        mancha(couro, COR.branco, .025, COR.tinta, .13);
      } else if (m.toca === "pandeiro") {
        pose.me = [-.12, 1.14, .34];
        pose.md = [.1 + .05 * toque, 1.2, .42];
        const aro = [];
        for (let j = 0; j < 20; j++) { const g = (j / 20) * Math.PI * 2; aro.push(põe([-.06 + Math.cos(g) * .15, 1.2 + Math.sin(g) * .14, .37 + Math.sin(g) * .05])); }
        mancha(aro, COR.branco, .045, COR.tinta, .18);
      } else {
        pose.me = [-.14, 1.12, .34];
        pose.md = [.08, 1.2 + .05 * toque, .38];
        traco([[-.14, 1.12, .36], [-.2, 1.3, .38]].map(põe), .05, COR.tinta, .2);
        traco([[-.14, 1.12, .36], [-.04, 1.28, .38]].map(põe), .05, COR.tinta, .2);
        bola(põe([-.21, 1.33, .38]), .055, COR.cabaca, .21);
        bola(põe([-.03, 1.31, .38]), .045, COR.cabaca, .21);
      }
      pessoa(põe, pose, { pele: m.pele, cabelo: m.cabelo });
    });

    partes.sort((p, q) => q.z - p.z).forEach((p) => p.faz());
  }

  return { desenhar, volta: VOLTA };
})();
