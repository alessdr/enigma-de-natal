# 🎄 Enigma de Natal da Ana Clara

Site estático temático de Natal, responsivo (*mobile-first*), criado para funcionar como uma caça às pistas interativa em casa: o **Grinch** escondeu os presentes deixados pelo **Papai Noel**, e a **Ana Clara** precisa seguir as pistas, encontrar os códigos numéricos ou palavras-chave escondidos em papéis pela casa e digitá-los no site para avançar até a surpresa final.

---

## ✨ Funcionalidades

- **🔒 Tela de Bloqueio com Contagem Regressiva**:
  - Exibe uma tela natalina animada (luzinhas, neve, estrelas douradas e contagem regressiva em dias, horas, minutos e segundos) impedindo a entrada antes da data/hora configurada (`25/12/2026 às 06:00`, horário de Brasília `UTC-03:00`).
  - Sincroniza com o cabeçalho HTTP `Date` do servidor para evitar burlar o bloqueio alterando o relógio do aparelho.
  - Libera o site automaticamente quando o cronômetro chega a zero.
- **🎅 Página Inicial Decorada**:
  - Cordão de luzinhas, neve em canvas com controle para pausar/ativar animações e sinos natalinos opcionais (Web Audio API).
  - Carta oficial do Papai Noel para Ana Clara e galeria com **Papai Noel**, **Grinch**, **Renas**, **Duendes** e **Enfeites Natalinos**, cada um com recado secreto em modal nativo (`<dialog>`).
- **🔎 Modo Brincadeira Passo a Passo (15 Pistas)**:
  - Carrega as pistas dinamicamente a partir de `data/perguntas.json`, exibindo uma pista por vez com barra de progresso em trenó e 15 bolinhas numeradas.
  - Aceita respostas com códigos numéricos ou palavras-chave (ignorando acentos, maiúsculas/minúsculas e espaços extras).
  - Progresso salvo automaticamente no navegador (`localStorage`).
- **⏳ Ajuda dos Duendes com Regra de 5 Minutos e Pausa**:
  - Em cada pista, a dica dos Duendes só é liberada após **5 minutos** de tentativa ativa.
  - Possui botão **Pausar / Retomar**: ao pausar a brincadeira (ou voltar para a capa), o cronômetro congela exatamente no ponto em que parou.
- **🎁 Grande Final em 2 Atos**:
  - Ao acertar todas as 15 pistas, exibe animações natalinas de parabéns seguidas pela pegadinha do Grinch com o botão **“😭 Chorar”**, que revela a surpresa final!

---

## 📁 Estrutura do Projeto

```text
enigma-de-natal/
├── index.html              # Estrutura principal (contagem regressiva, capa e modo brincadeira)
├── css/
│   └── styles.css          # Estilos natalinos responsivos e animações acessíveis
├── js/
│   ├── config.js           # Data/hora de liberação, tempo da dica e recados dos personagens
│   └── app.js              # Motor do enigma, cronômetro pausável, bloqueio e animações
├── data/
│   └── perguntas.json      # Lista de pistas, respostas, dicas e anotação interna de local
└── assets/
    └── images/             # Imagens de Papai Noel, Grinch, Renas, Duendes e Enfeites
```

---

## 🛠️ Personalização

### 1. Editar pistas (`data/perguntas.json`)

Cada item do array segue o formato:

```json
{
  "id": 1,
  "pergunta": "Texto da pista exibida para Ana Clara",
  "resposta": "2512",
  "dica": "Dica dos Duendes liberada após 5 minutos",
  "local": "Anotação exclusiva do administrador (nunca exibida na interface)"
}
```

- O campo `"local"` existe apenas para controle de quem escondeu os papéis e é descartado na leitura pelo `js/app.js`, nunca aparecendo na interface.

### 2. Ajustar data de liberação e tempo da dica (`js/config.js`)

```js
unlockDateIso: '2026-12-25T06:00:00-03:00',
unlockDisplayText: '25/12/2026 às 06:00',
elfHintDelaySeconds: 300, // 5 minutos
```

---

## 🚀 Como Executar Localmente

Como o site carrega `data/perguntas.json` via `fetch()`, recomenda-se servir com um servidor HTTP estático simples:

```bash
python3 -m http.server 8095
```

Depois acesse `http://localhost:8095` no navegador (ou pelo IP local da sua rede no celular).

---

## 🌐 Publicação Estática

O projeto não precisa de etapa de *build* nem dependências externas em runtime — basta publicar os arquivos estáticos (`index.html`, `css/`, `js/`, `data/` e `assets/`) em qualquer servidor web estático (como **Nginx**, GitHub Pages, Netlify ou Vercel).

> **Dica para Nginx**: configure `Cache-Control: no-store` para `/data/perguntas.json` para que eventuais ajustes nas pistas reflitam imediatamente sem cache.
