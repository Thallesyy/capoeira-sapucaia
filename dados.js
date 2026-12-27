/*
  Tudo que muda no dia a dia fica neste arquivo.
  Depois de editar, salve e recarregue a página.
*/

const CONFIG = {
  // Número que recebe as fichas: 55 + DDD + número, só algarismos
  whatsapp: "5551986460227"
};

/*
  GRUPOS
  Só o nome é obrigatório. Para completar um grupo, copie do modelo abaixo
  as linhas que tiver. Publique contatos só com autorização do grupo.
  Separe um grupo do outro com vírgula. O site põe em ordem alfabética.

  {
    nome: "Nome do grupo",
    responsavel: "Mestre Fulano",
    estilo: "Angola",
    treinos: [
      { local: "Escola Tal", bairro: "Centro", dias: "Terça e quinta, 19h" }
    ],
    sobre: "Uma ou duas frases sobre a história do grupo.",
    whatsapp: "(51) 99999-9999",
    instagram: "usuario_sem_arroba",
    site: "https://exemplo.com.br"
  }
*/
const GRUPOS = [
  { nome: "Barra Vento" },
  { nome: "Camboatá" },
  { nome: "Capoeira Social" },
  { nome: "Capoeira Team" },
  { nome: "Porto Bahia" },
  { nome: "Shalom" }
];

/*
  EVENTOS
  A data é ano-mês-dia. O site separa sozinho o que vem do que já aconteceu.
  Se durar mais de um dia, use também dataFim.

  {
    nome: "Batizado e troca de cordas",
    data: "2027-05-15",
    dataFim: "2027-05-16",
    horario: "14h",
    local: "Ginásio Tal, bairro Tal",
    organizacao: "Nome do grupo",
    link: "https://exemplo.com.br",
    textoLink: "Ver a programação"
  }
*/
const EVENTOS = [
  {
    nome: "1ª Copa de Capoeira de Sapucaia do Sul",
    data: "2026-09-26",
    local: "Ginásio Kurashiki",
    link: "https://www.sapucaiadosul.rs.gov.br/noticias/primeira-copa-capoeira-sapucaia-do-sul-fortalece-e-valoriza-o-esporte/",
    textoLink: "Ler a notícia da prefeitura"
  }
];
