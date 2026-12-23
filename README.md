<div align="center">

# 🎓 Programa de Formação — HI Tecnologia

**Portal da jornada de formação técnica do Suporte Técnico da HI Tecnologia**

![HTML](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-opcional-3ECF8E?style=flat&logo=supabase&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-publicado-222?style=flat&logo=github)

[🌐 Acessar o site](https://otavio7w7.github.io/Forma-o-HI/) ·
[⚡ Guia rápido](#-guia-rápido) ·
[🛠️ Manutenção](#️-como-fazer-manutenção) ·
[⚠️ Pontos de atenção](#️-pontos-de-atenção)

</div>

---

## 📌 Sobre o projeto

Site estático — **HTML, CSS e JS puros, sem build e sem frameworks** — que
reúne em uma página inicial as **15 etapas** do programa de formação. Cada
etapa abre uma página de conteúdo própria dentro de `Assets/`.

| ✅ O que o site tem | ❌ O que o site **não** tem |
|---|---|
| Home com as 15 etapas em cards (accordion) | Backend próprio ou CMS |
| Busca dentro do conteúdo das etapas | Etapa de build (`npm`, bundler etc.) |
| Progresso do aluno (local ou na nuvem) | Materiais hospedados no projeto |
| Modo escuro | CSS visual centralizado |
| Login de colaboradores e Painel ADM *(opcional, via Supabase)* | |

> 📎 Os materiais das aulas (PDFs, apostilas, provas, vídeos) ficam no
> **OneDrive / Google Drive / YouTube** da empresa e são apenas **linkados**
> pelas páginas.

---

## 📑 Sumário

1. [⚡ Guia rápido](#-guia-rápido)
2. [🚀 Rodando localmente](#-rodando-localmente)
3. [📁 Estrutura de pastas](#-estrutura-de-pastas)
4. [🧭 Como o site funciona](#-como-o-site-funciona)
5. [✨ Funcionalidades](#-funcionalidades)
6. [🗺️ Mapa Etapa → Arquivo](#️-mapa-etapa--arquivo)
7. [🧩 Padrão de código](#-padrão-de-código)
8. [🖼️ Imagens](#️-imagens)
9. [🛠️ Como fazer manutenção](#️-como-fazer-manutenção)
10. [⚠️ Pontos de atenção](#️-pontos-de-atenção)

---

## ⚡ Guia rápido

Para quem só quer editar algo e seguir em frente:

| Eu quero… | Onde mexer |
|---|---|
| ✏️ Mudar o texto de uma etapa | O arquivo da etapa em `Assets/` ([ver mapa](#️-mapa-etapa--arquivo)) |
| 🔗 Trocar um link de material ou prova | O `href` do botão na página daquela etapa |
| ➕ Adicionar uma etapa nova | [Criar uma nova etapa](#-criar-uma-nova-etapa-ex-etapa-16) |
| 🎨 Mudar cores / identidade visual | O bloco `<style>` de **cada** HTML |
| 📱 Ajustar responsividade ou modo escuro | `Assets/responsive.css` (compartilhado) |
| 🔐 Ligar o login e o Painel ADM | [Configurar o Supabase](#-login-do-colaborador-e-painel-adm) |

---

## 🚀 Rodando localmente

Não há nada para instalar. Basta servir a pasta:

```bash
# na raiz do projeto
python -m http.server 8000
# depois abra http://localhost:8000
```

> 💡 Dá para abrir o `index.html` com duplo clique, mas em `file://` o
> navegador bloqueia a **busca no conteúdo** (ela volta a filtrar só pelo
> texto dos cards). Use um servidor local para testar tudo.

---

## 📁 Estrutura de pastas

```text
Forma-o-HI/
├── index.html                       🏠 Home — índice das 15 etapas
├── README.md
├── supabase/
│   └── configuracao.sql             🗄️ SQL do login/progresso (rodar uma vez)
└── Assets/
    ├── responsive.css               📱 Responsividade + modo escuro + .etapa-nav (todas as páginas)
    ├── tema.js                      🌙 Alternância claro/escuro (todas as páginas)
    ├── progresso.js                 ✅ "Marcar etapa como concluída" + painel de progresso
    ├── busca-conteudo.js            🔎 Busca da home dentro do conteúdo das etapas
    ├── config-conta.js              🔑 URL e chave pública do Supabase (vazio = login desligado)
    ├── conta.js                     👤 Login do colaborador e envio do progresso
    ├── admin.html                   🛡️ Painel ADM (não linkado; só contas ADM)
    ├── fundamentos.html … radios.html   📘 Etapas 1 a 14 (ver mapa)
    ├── etapa_final.html             🏁 Etapa 15 — conclusão / desafios
    ├── projetos.html                🧪 "Parte 2" — projetos práticos
    └── Files/                       🖼️ Imagens das páginas (uma por página)
```

> [!WARNING]
> O **GitHub Pages diferencia maiúsculas de minúsculas**. Use os nomes de
> arquivo exatamente como estão — ex.: `HIscadapro.html`,
> `Files/HIscadaPRO.png`, `Files/SPDSW.PNG`, `gtonC_e_esc.html`.

---

## 🧭 Como o site funciona

```mermaid
flowchart LR
    A["🏠 index.html<br/>Home"] -->|Acesso ao Conteúdo| B["📘 Etapas 1–14<br/>Assets/*.html"]
    B -->|anterior / próxima| B
    B -->|próxima| C["🏁 Etapa 15<br/>etapa_final.html"]
    C -->|Parte 2| D["🧪 projetos.html"]
    B -.->|Voltar| A
    C -.->|Voltar| A
    D -.->|Voltar| A
    D -.-> C
    E["🛡️ admin.html<br/>(acesso direto)"]
```

1. **`index.html`** é a única página fora de `Assets/`. Ela tem:
   - um **Hero** de boas-vindas com imagem e vídeos de introdução;
   - a seção **Introdução ao Departamento**;
   - a seção **Fases da Formação** (a principal): barra de ferramentas
     (busca + "Abrir todas" / "Fechar todas") e um grid com **15 cards**.
     Cada card é um accordion em **CSS puro** (`<input type="checkbox">` +
     `<label>`) com o botão **"Acesso ao Conteúdo"**.
2. **Cada página de etapa é independente**: tem seu próprio `<head>`/`<style>`,
   mostra os materiais e a prova, e termina com a barra `.etapa-nav`
   (**Voltar** → `../index.html` + etapa anterior / próxima). A Etapa 1 não
   tem "anterior"; a Etapa 15 não tem "próxima".
3. **A Etapa 15** conclui o programa e linka para `projetos.html`, que ao
   final tem links de volta para a Etapa 15 e para a home.

---

## ✨ Funcionalidades

<details>
<summary><b>✅ Progresso do aluno</b> — <code>Assets/progresso.js</code></summary>

<br/>

- Carregado pela home e pelas 15 etapas.
- Cada etapa tem, acima da `.etapa-nav`, o botão **"Marcar etapa como
  concluída"** (`.btn-concluir[data-etapa="N"]`).
- A marcação fica no `localStorage` (chave `formacaoHI.etapasConcluidas`).
- A home mostra o painel **"X de 15 etapas concluídas"** com barra, botão
  **"Zerar progresso"** e o selo **✓ Concluída** nos cards.
- Botão **"Continuar de onde parei"** no painel: leva para a última etapa
  aberta (`formacaoHI.ultimaEtapa`); se ela já foi concluída, para a próxima
  pendente; sem histórico, "Começar pela Etapa 1"; com as 15 concluídas,
  some. Com login, usa a última etapa da conta (vale entre PCs).
- Sem login, o progresso vale **só para aquele navegador**.

</details>

<details>
<summary><b>📂 Meus arquivos (pasta local)</b> — <code>Assets/meus-arquivos.js</code></summary>

<br/>

- Carregado pela home e pelas 15 etapas. Funciona no **Google Chrome** e no
  **Microsoft Edge** (File System Access API); nos outros navegadores mostra
  um aviso.
- Na primeira vez o colaborador clica em **"Criar minha pasta de formação"**
  e escolhe a pasta **Documentos**. O site cria:

  ```
  Documentos\Formação HI\
    01 - Fundamentos\
    02 - HIstudio\
    …
    15 - Conclusão\
  ```

- Cada etapa ganha, acima da `.etapa-nav`, o quadro **"Meus arquivos desta
  etapa"**: lista a subpasta da etapa (arquivos e pastas), **adiciona
  arquivos** (botão ou arrastar e soltar), **abre/baixa** e **exclui**
  arquivos. Projetos do HIstudio, HIscada Pro etc. continuam sendo salvos
  pelo próprio programa, direto na subpasta mostrada no quadro.
- A home mostra o bloco **"Minha pasta de formação"** logo abaixo do
  progresso (criar, status e trocar pasta).
- **Os arquivos não saem do PC.** O navegador guarda só a referência da
  pasta (IndexedDB `formacaoHI.arquivos`). Em uma nova sessão ele pode pedir
  **"Permitir acesso"** de novo (um clique).
- Se a pasta for apagada ou movida, o quadro volta para "Criar minha pasta".
- Os nomes das subpastas ficam na lista `ETAPAS` no topo do script.
- **Painel ADM:** com o login ligado, o script registra no Supabase **só a
  lista** da pasta (nome, tipo, tamanho, data; nunca o conteúdo) na tabela
  `arquivos_formacao`. O `admin.html` mostra a coluna **Pasta de arquivos**
  (data de criação, total de itens, última atualização) e o botão
  **Ver arquivos** com a lista por etapa. O CSV ganha "Pasta criada em" e
  "Itens na pasta".
  - A lista é atualizada quando o colaborador abre a **home** (todas as
    etapas) ou a **página da etapa** (só aquela). Arquivo salvo pelo
    HIstudio etc. só aparece no painel depois da próxima visita dele ao site.
  - "Criada em" = primeira vez que a pasta foi registrada no banco.
  - Requer o bloco **MEUS ARQUIVOS** do `supabase/configuracao.sql`
    (pode ser rodado sozinho). Sem ele, o painel mostra "Indisponível".

</details>

<details>
<summary><b>🔎 Busca no conteúdo</b> — <code>Assets/busca-conteudo.js</code></summary>

<br/>

- Carregado só pela home.
- No primeiro uso da pesquisa, a home lê as páginas das 15 etapas (os
  blocos `.step` de cada uma).
- A partir de **2 letras**, mostra o painel `#buscaConteudo` com os passos
  que contêm o termo (ignora acentos e maiúsculas) e mantém visíveis os
  cards dessas etapas.
- Cada resultado abre a etapa já rolada até o título do passo (Text
  Fragment `#:~:text=`).
- **Não há índice para manter**: um passo novo entra na busca sozinho,
  desde que esteja dentro de um `.step` com `<h3>`.
- Em `file://` o navegador bloqueia a leitura e a busca filtra só pelo
  texto dos cards.

</details>

<details>
<summary><b>🌙 Modo escuro</b> — <code>Assets/tema.js</code></summary>

<br/>

- Carregado no `<head>` de todas as páginas, logo após o `responsive.css`,
  para aplicar o tema antes de a página aparecer.
- A escolha fica no `localStorage` (chave `hi-tema`).
- As cores do tema escuro ficam em `Assets/responsive.css`.

</details>

<details id="-login-do-colaborador-e-painel-adm">
<summary><b>🔐 Login do colaborador e Painel ADM</b> — <code>Assets/conta.js</code></summary>

<br/>

Carregado pela home, pelas 15 etapas, por `projetos.html` e por
`admin.html`. **Só funciona com `Assets/config-conta.js` preenchido** —
vazio, o site se comporta como no progresso local.

**Com o login ligado:**

- as páginas pedem login: **usuário ou e-mail + senha**. A aba "Criar
  conta" pede nome, **usuário**, e-mail e senha. O usuário é único (3 a 30
  caracteres: letras sem acento, números, `.`, `-`, `_`) e fica na tabela
  `usuarios`; no login o site troca o usuário pelo e-mail da conta
  (função `email_do_usuario`). Contas antigas, sem usuário, entram com o
  e-mail;
- **"Esqueci minha senha"** envia o e-mail de redefinição do Supabase
  (`/auth/v1/recover`, com link de volta para a home). Ao abrir o link, o
  site pede a nova senha e já entra na conta;
- o progresso vai para a tabela `progresso` (etapas concluídas, última
  etapa aberta e último acesso). O que já estava no `localStorage` antes
  do primeiro login é **somado** à conta;
- `Assets/admin.html` lista todos os colaboradores (nome, **@usuário**,
  e-mail, etapa atual, progresso, última etapa aberta, último acesso, pasta
  de arquivos, exportar CSV) para contas cadastradas na tabela `admins`. A
  busca aceita nome, usuário ou e-mail.

> 🛡️ A proteção dos dados é feita pelo **RLS do banco**
> (`supabase/configuracao.sql`), não por esconder a página.

**Passo a passo da configuração:**

1. Crie o projeto no [Supabase](https://supabase.com).
2. Rode `supabase/configuracao.sql` no SQL Editor (inclui a tabela
   `arquivos_formacao` do "Meus arquivos"; quem já tinha rodado antes pode
   rodar só os blocos **MEUS ARQUIVOS** e **LOGIN POR USUÁRIO** do final).
3. Em **Authentication → Sign In / Providers → Email**, desligue
   **"Confirm email"**.
4. Em **Authentication → URL Configuration**, adicione a URL do site nas
   **Redirect URLs** (necessário para o "Esqueci minha senha").
5. Preencha `Assets/config-conta.js` com a **Project URL** e a chave
   **anon/publishable**.
6. Crie sua própria conta pelo site.
7. Rode o `insert` do final do SQL para virar **ADM**.

</details>

---

## 🗺️ Mapa Etapa → Arquivo

| # | Título | Arquivo (`Assets/`) | Imagem (`Files/`) |
|--:|---|---|---|
| 1 | Fundamentos da Automação Industrial | `fundamentos.html` | `Fundamentos.png` |
| 2 | Programação de CLPs no ambiente HIstudio | `HIstudio.html` | `HIstudio.png` |
| 3 | Portal de Telemetria — Supervisório em Nuvem | `telemetria.html` | `portal.png` |
| 4 | Programação de CLPs no ambiente SPDSW | `spdsw.html` | `SPDSW.PNG` |
| 5 | Banco de Dados PostgreSQL | `postgre_sql.html` | `Postgresql.png` |
| 6 | HIscada Pro — Sistema de Supervisão Local | `HIscadapro.html` | `HIscadaPRO.png` |
| 7 | Atendimento ao Cliente e Rotinas do Suporte | `atendimento_ao_cliente.html` | `AtendimentoAoCliente.png` |
| 8 | Protocolo MQTT para aplicações IoT | `mqtt.html` | `mqtt-logo.png` |
| 9 | Gateways GTON C SET e ESC717 | `gtonC_e_esc.html` | `GTON-C.png` |
| 10 | Modem Industrial GTON M e suas aplicações | `gtonM.html` | `GTON-M.png` |
| 11 | Gateway programável GTON P | `gtonP.html` | `GTON-P.jpg` |
| 12 | IHMs Touch Screen Weintek e IHM GTI5 | `ihm_touch.html` | `IHM_GTI5.png` |
| 13 | IHMs Alfanuméricas HI Tecnologia | `ihm_alfanumerica.html` | `MMI700.png` |
| 14 | Comunicação Wireless utilizando Rádios | `radios.html` | `radio.png` |
| 15 | Conclusão do programa e Desafios | `etapa_final.html` | `ParteFinal.jpg` |

> **Etapa 2 (HIstudio):** o Módulo 1 usa só uma playlist de Texto Estruturado (a antiga "Parte 1" foi retirada) e o Módulo 2, passo 2, aponta para a playlist **Treinamento | OnStudio** do canal HI Tecnologia (substituiu os "Tutoriais Complementares do HIstudio").
>
> **Etapa 4 (SPDSW):** o passo "Treinamento na Rede Corporativa" (vídeo em `L:\Corp\...`) foi retirado; os passos seguintes foram renumerados (Módulo 1 vai de 1 a 7).
| — | Projetos práticos (Parte 2) | `projetos.html` | `HILINO.png` |

---

## 🧩 Padrão de código

<details>
<summary><b>🏠 Página inicial</b> — <code>index.html</code></summary>

<br/>

- CSS com variáveis (`:root { --azul-hi; --laranja-hi; ... }`), grid
  responsivo (`.grid-container` com `auto-fit`/`minmax`) e cards com
  accordion em CSS puro.
- Um único `<script>` no final do `<body>` (IIFE) com 4 comportamentos:

| Comportamento | Elemento | O que faz |
|---|---|---|
| Busca | `#stageSearch` | Filtra os cards pelo texto (e, com `busca-conteudo.js`, pelo conteúdo das etapas) |
| Abrir / Fechar todas | `#openStages` / `#closeStages` | Marca/desmarca os checkboxes dos accordions visíveis |
| Voltar ao topo | `#backToTop` | Aparece após rolar 450px |
| Inicialização | `updateStages()` | Roda uma vez ao carregar |

</details>

<details>
<summary><b>📘 Páginas de etapa</b> — <code>Assets/*.html</code></summary>

<br/>

Todas seguem (com pequenas variações visuais) o mesmo esqueleto:

```html
<head>     <!-- <style> próprio, paleta quase idêntica à da home -->
<header>   <!-- título "HI Tecnologia" -->
<section class="hero">     <!-- título da etapa, texto e imagem Files/... -->
<section class="section">  <!-- "Módulo N - …" (partes da etapa) + blocos .step com botões a.btn-tipo -->
<button class="btn-concluir" data-etapa="N">  <!-- marcar como concluída -->
<nav class="etapa-nav">    <!-- Voltar + anterior / próxima -->
<footer>   <!-- copyright -->
```

> 📌 **Etapa** = uma das 15 fases do programa (selo "Etapa X de 15").
> **Módulo** = cada parte dentro de uma etapa (ex.: Telemetria tem Módulos 1 a 4).

`etapa_final.html` e `projetos.html` seguem a mesma lógica, com layout
mais elaborado (várias seções, "voltar ao topo" próprio etc.).

</details>

---

## 🖼️ Imagens

Todas ficam em `Assets/Files/` — uma por página (ver a coluna **Imagem** do
[mapa](#️-mapa-etapa--arquivo)).

**Padrão das imagens das etapas (1 a 15):**

| Item | Valor |
|---|---|
| Tamanho | **550 × 520 px** (largura × altura) |
| Fundo | Branco sólido (`#FFFFFF`), sem transparência |
| Enquadramento | Conteúdo recortado e centralizado, margem de ~30 px |
| Renderização | `body.pagina-interna .hero-image img` em `Assets/responsive.css` trava a proporção 550/520 (550 px no desktop, 400 px até 820 px, 296 px até 600 px) |

Ao trocar ou adicionar uma imagem de etapa, siga esse padrão.

Além delas:

| Arquivo | Uso |
|---|---|
| `Formacao.png` | Hero da `index.html` |
| `Aprendizado.jpg` | ⚠️ **Não utilizada** (arquivo órfão) |

---

## 🛠️ Como fazer manutenção

### ✏️ Editar texto ou links de uma etapa

Abra o arquivo da etapa em `Assets/` ([ver mapa](#️-mapa-etapa--arquivo)) e
edite os blocos `.step`. Não é preciso mexer na home.

### 🔗 Trocar links de conteúdo (OneDrive, Google Drive, vídeos)

Os materiais **não ficam no projeto** — são links
(`https://1drv.ms/...`, `https://docs.google.com/...`). Basta trocar a URL
no `href` da página da etapa; não é preciso subir arquivo novo.

### ➕ Criar uma nova etapa (ex.: Etapa 16)

- [ ] **1. Crie a página** — duplique uma etapa parecida em `Assets/`
  (ex.: `fundamentos.html` → `nova_etapa.html`) e ajuste `<title>`, o `<h1>`
  do hero, textos, links de conteúdo/prova e a imagem (adicione-a em
  `Assets/Files/`).
- [ ] **2. Ajuste a navegação** — confirme o **Voltar** (`../index.html`),
  o `data-etapa` do botão de concluir e os botões anterior/próxima na
  `.etapa-nav` da nova página **e das etapas vizinhas**.
- [ ] **3. Adicione o card na home** — em **Fases da Formação**, copie um
  bloco `<!-- ETAPA N --> ... <div class="card">...</div>` inteiro, cole
  antes do fechamento do `.grid-container` e ajuste:
  - `id` do checkbox (ex.: `id="etapa16"`, deve ser único);
  - `for` do `<label>` correspondente;
  - título `<h3>` e texto de `.card-content`;
  - `href` do botão → `Assets/nova_etapa.html`.
- [ ] **4. Atualize os textos fixos** — o contador **"15 etapas"** ao lado
  da busca e o **"0 de 15 etapas concluídas"** estão escritos no HTML.

> ✅ Não é preciso mexer no `<script>`: ele seleciona os cards via
> `.formation-tools ~ .grid-container .card`, então o novo card já é
> filtrado/aberto/fechado com os demais.

### 🎨 Estilo visual

Cada página tem seu próprio `<style>` com variáveis de cor parecidas
(`--azul-hi: #004A8F`, `--laranja-hi: #F26522` etc.). O único CSS
compartilhado é `Assets/responsive.css`, carregado por todas as páginas
depois dos estilos locais (responsividade, modo escuro e `.etapa-nav`).

> Para mudar cores/fontes de forma consistente, ainda é preciso editar o
> `<style>` de **cada** arquivo HTML.

#### 🔘 Botões de conteúdo das etapas

Todos os links de conteúdo das etapas 1 a 15 usam o mesmo componente
(`a.btn-tipo` em `Assets/responsive.css`): **340 × 56 px** no desktop e
largura total no celular, com ícone, tipo e um subtítulo opcional.

| Classe | Tipo exibido | Quando usar |
|---|---|---|
| `btn-tipo--video` | Vídeo | YouTube ou vídeo no OneDrive (`1drv.ms/v/`) |
| `btn-tipo--material` | Material | Pastas, arquivos e atividades |
| `btn-tipo--doc` | Documentação | Manuais, PDFs, `doc.hitecnologia.com.br` |
| `btn-tipo--prova` | Prova | Avaliações |
| `btn-tipo--download` | Download | Instaladores e softwares |
| `btn-tipo--curso` | Curso externo | SENAI, Unitrack etc. |

Modelo para um botão novo:

```html
<a href="URL" target="_blank" rel="noopener" class="btn-tipo btn-tipo--video">
  <span class="btn-tipo__icone" aria-hidden="true"><!-- copie o <svg> de um botão do mesmo tipo --></span>
  <span class="btn-tipo__texto">
    <span class="btn-tipo__nome">Vídeo</span>
    <span class="btn-tipo__sub">Parte 1</span> <!-- opcional -->
  </span>
</a>
```

> O subtítulo fica em uma linha só e é cortado com "…" se for longo:
> mantenha-o curto (até ~35 caracteres).

---

### 🔄 Publicação e cache (versão nos links)

O site é publicado pela Action **Publicar site**
(`.github/workflows/publicar-site.yml`) a cada push na `main`.

- Todo link interno leva `?v=__VERSAO__` (CSS, JS, imagens e páginas, ex.:
  `href="Assets/mqtt.html?v=__VERSAO__"`).
- Na publicação, a Action troca `__VERSAO__` por data/hora + commit
  (ex.: `202612141500-abc1234`). Como o endereço muda, o navegador baixa
  tudo de novo: **um F5 na home já atualiza o site inteiro**.
- O `conta.js` repassa a mesma versão aos links que ele cria (cartão da
  conta e Painel ADM).
- **Ao criar um link ou arquivo novo**, coloque `?v=__VERSAO__` no final do
  `href`/`src`. Sem isso ele funciona, só não é atualizado na hora.
- Requer **Settings → Pages → Source: GitHub Actions**. Se voltar para
  "Deploy from a branch", o site continua funcionando, apenas sem a troca
  de versão.

---

### 🔗 Verificador de links quebrados

A Action **Verificar links** (`.github/workflows/verificar-links.yml` +
`.github/scripts/verificar_links.py`) roda **toda segunda às 10:17
(Brasília)** e pode ser rodada à mão em **Actions → Verificar links → Run
workflow**.

| Situação | Quando | O que acontece |
|---|---|---|
| ❌ Quebrado | 404/410, vídeo do YouTube removido ou privado, domínio inexistente | Abre/atualiza a issue **"Links quebrados no site"** (rótulo `links-quebrados`) com arquivo, passo, botão e link |
| ⚠️ Verificar | 401/403/429, erro 5xx, sem resposta | Só entra no relatório (o site pode bloquear robôs); confira no navegador |
| ✅ OK | Respondeu normalmente | — |

- Quando não há mais links quebrados, a issue é **fechada sozinha**.
- O relatório completo fica no resumo de cada execução em **Actions**.
- Limitação: um link do OneDrive que perdeu o compartilhamento pode
  responder normalmente (página de erro com HTTP 200) e passar como OK.

---

## ⚠️ Pontos de atenção

| | Problema | Impacto |
|---|---|---|
| 🎨 | **CSS visual duplicado** em cada HTML | Mudança "global" (ex.: cor institucional) exige editar arquivo por arquivo |
| 🔠 | **Maiúsculas/minúsculas** nos nomes de arquivo | O GitHub Pages diferencia caixa — mantenha a grafia exata em `href`/`src` |
| 🖼️ | **Imagem órfã** `Assets/Files/Aprendizado.jpg` | Pode ser removida ou reservada para uso futuro |
| 🔢 | **Contador "15 etapas" fixo** no HTML | Não se atualiza ao adicionar/remover etapas (a busca recalcula, mas o valor inicial é manual) |
| 📝 | **Sem CMS** | Todo conteúdo é atualizado editando o HTML diretamente |

---

<div align="center">
<sub>Feito para o time de Suporte Técnico da HI Tecnologia 💙🧡</sub>
</div>
