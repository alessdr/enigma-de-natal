/**
 * ============================================================================
 * CONFIGURAÇÕES GERAIS — ENIGMA DE NATAL DA ANA CLARA
 * ============================================================================
 * As perguntas, respostas, dicas e locais do administrador ficam no arquivo:
 *   data/perguntas.json
 *
 * Aqui ficam apenas os recados dos personagens da capa e a mensagem final
 * exibida quando a Ana Clara vence todas as pistas.
 */

window.ENIGMA_SITE_CONFIG = {
  childName: 'Ana Clara',
  questionsUrl: 'data/perguntas.json',

  /**
   * Data e hora exata de liberação do site/brincadeira (Horário de Brasília, UTC-03:00).
   * Antes deste instante, apenas a tela de contagem regressiva natalina é exibida.
   */
  unlockDateIso: '2026-12-25T06:00:00-03:00',
  unlockDisplayText: '25/12/2026 às 06:00',

  /**
   * Tempo mínimo de tentativa (em segundos) antes de liberar a dica dos Duendes.
   * Padrão: 300 segundos (5 minutos). O tempo pausa quando a brincadeira é pausada.
   */
  elfHintDelaySeconds: 300,

  /**
   * Mensagem exibida quando Ana Clara acerta a última pista!
   * Personalize com o lugar final onde o Grinch escondeu os presentes.
   */
  finalRevealMessage:
    'Você desvendou todos os códigos e palavras secretas! Agora corra até o grande esconderijo final que o Papai Noel e os pais prepararam para abrir os seus presentes de Natal!',

  /**
   * Personagens que apresentam cada pista (alternam automaticamente ao longo das 15 pistas)
   */
  clueHosts: [
    {
      name: 'Papai Noel',
      roleText: 'Papai Noel enviou esta pista',
      avatar: 'assets/images/papai-noel.jpg',
      avatarAlt: 'Papai Noel sorrindo com lanterna dourada',
      icon: '🎅'
    },
    {
      name: 'As Renas',
      roleText: 'As Renas iluminaram esta pista',
      avatar: 'assets/images/renas.jpg',
      avatarAlt: 'Renas mágicas do Papai Noel na neve',
      icon: '🦌'
    },
    {
      name: 'Os Duendes',
      roleText: 'Os Duendes anotaram esta pista',
      avatar: 'assets/images/duendes.jpg',
      avatarAlt: 'Duendes detetives na oficina',
      icon: '🧝'
    },
    {
      name: 'Enfeites Mágicos',
      roleText: 'Os Enfeites brilharam nesta pista',
      avatar: 'assets/images/enfeites.jpg',
      avatarAlt: 'Enfeites dourados e vermelhos de Natal',
      icon: '✨'
    },
    {
      name: 'O Grinch',
      roleText: 'O Grinch deixou este desafio',
      avatar: 'assets/images/grinch.jpg',
      avatarAlt: 'Grinch travesso carregando presentes',
      icon: '💚'
    }
  ],

  /**
   * Recados secretos dos personagens na galeria da página inicial
   */
  characters: {
    'papai-noel': {
      badge: '🎅 Guardião dos Presentes',
      title: 'Recado Especial do Papai Noel',
      image: 'assets/images/papai-noel.jpg',
      alt: 'Papai Noel sorrindo com lanterna dourada e saco de presentes',
      paragraphs: [
        'Ho, Ho, Ho! Olá, Ana Clara! Fiquei tão feliz ao ver o brilho nos seus olhos nesta noite de Natal!',
        'O Grinch pode até ser muito sapeca e ter escondido os seus presentes, mas ninguém vence a inteligência e a alegria de uma criança cheia de espírito natalino.',
        'Clique em "Começar a Brincadeira", siga cada pista pela casa, ache os papeizinhos com os códigos ou palavras-chave e digite tudo aqui no site!'
      ]
    },
    grinch: {
      badge: '💚 Bilhete Travesso do Grinch',
      title: 'Hihihi! Um Aviso do Grinch!',
      image: 'assets/images/grinch.jpg',
      alt: 'Grinch travesso carregando uma torre de presentes embrulhados na neve',
      paragraphs: [
        'Hihihi! Então você achou o meu recado, Ana Clara? Eu espalhei pistas e papeizinhos secretos com códigos e palavras-chave pela casa inteira!',
        'Você só vai conseguir passar para a próxima pista se encontrar o papel escondido e digitar a resposta certinha aqui no site!',
        'Quero só ver se você consegue desvendar todas! Se conseguir... eu prometo devolver todos os presentes com um sorriso verde!'
      ]
    },
    renas: {
      badge: '🦌 Segredo das Renas do Trenó',
      title: 'Pista Especial do Rodolfo e Amigos',
      image: 'assets/images/renas.jpg',
      alt: 'Duas renas mágicas do Papai Noel na neve com nariz vermelho brilhante',
      paragraphs: [
        'Brrr! Olá, Ana Clara! Quando o trenó pousou no telhado, o meu nariz vermelho acendeu bem forte na neve!',
        'Nós vimos o Grinch saindo na pontinha dos pés escondendo papeizinhos escritos com códigos secretos por todos os cantos.',
        'Olhe com muita atenção em cada lugar que a pista indicar — às vezes o papel está bem escondidinho!'
      ]
    },
    duendes: {
      badge: '🧝 Mapa da Oficina do Polo Norte',
      title: 'Anotações dos Duendes Detetives',
      image: 'assets/images/duendes.jpg',
      alt: 'Três duendes na oficina olhando um mapa do tesouro com lupa',
      paragraphs: [
        'Psiu, Ana Clara! Nós usamos nossa lupa mágica e o mapa secreto da oficina para seguir cada passo do Grinch!',
        'Em cada pista da brincadeira, se ficar difícil achar o papel escondido, clique em "Pedir uma ajudinha dos Duendes" que a gente sopra uma dica especial para você!'
      ]
    },
    enfeites: {
      badge: '✨ Magia dos Enfeites Natalinos',
      title: 'O Brilho que Guia o Caminho',
      image: 'assets/images/enfeites.jpg',
      alt: 'Bolas de Natal vermelhas e douradas, estrelas, ramos de pinheiro e pisca-pisca',
      paragraphs: [
        'Cada bola dourada, estrela brilhante, bengala doce e luzinha piscando foi encantada no Polo Norte especialmente para esta noite!',
        'Agora é só clicar no botão "Começar a Brincadeira" para iniciar o Enigma de Natal da Ana Clara!'
      ]
    }
  }
};
