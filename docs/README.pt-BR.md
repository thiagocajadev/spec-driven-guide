<!-- prettier-ignore-start -->
<div align="center">
  <h1 align="center">
    <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-planning.webp" alt="Cadija, a agente, com uma prancheta" align="top" width="200" height="196"><br>
    Spec-Driven Guide
  </h1>
  <p align="center">
    Seu guia de especificação para desenvolvedores e agentes.<br>
    <a href="../README.md">Read in English</a>
  </p>
  <p align="center">
    Leia online em <a href="https://specdrivenguide.org">specdrivenguide.org</a>
  </p>
  <a href="https://www.npmjs.com/package/spec-driven-guide"><img src="https://img.shields.io/npm/v/spec-driven-guide?style=flat-square&logo=npm&color=cb3837" alt="versão npm" /></a>
  <a href="https://www.npmjs.com/package/spec-driven-guide"><img src="https://img.shields.io/npm/dm/spec-driven-guide?style=flat-square&logo=npm&color=cb3837" alt="downloads npm" /></a>
  <a href="https://github.com/thiagocajadev/spec-driven-guide/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/thiagocajadev/spec-driven-guide/ci.yml?style=flat-square&logo=githubactions&logoColor=white&label=CI" alt="status do CI" /></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/node/v/spec-driven-guide?style=flat-square&logo=nodedotjs&color=brightgreen" alt="Versão do Node.js" /></a>
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-ISC-blue?style=flat-square&logo=opensourceinitiative&logoColor=white" alt="License: ISC" /></a>
  <a href="https://agents.md"><img src="https://img.shields.io/badge/AGENTS.md-compat%C3%ADvel-6e56cf?style=flat-square&logo=markdown&logoColor=white" alt="compatível com AGENTS.md" /></a>
  <a href="../CHANGELOG.md"><img src="https://img.shields.io/badge/changelog-keep%20a%20changelog-f5a623?style=flat-square&logo=keepachangelog&logoColor=white" alt="Changelog" /></a>
</div>
<!-- prettier-ignore-end -->

<br>

**Você aprova a SPEC e sua agente escreve o código.**

```bash
npx spec-driven-guide
```

## Spec Lane

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-spec.gif" alt="Cadija leva o kart da SPEC ao END, e o Thiago aprova em quatro portais" width="600">
</p>

Para funcionalidades novas e qualquer mudança em segurança, performance, dados guardados ou dinheiro. A agente espera você em cada aprovação.

<details>
<summary><strong>Veja no chat</strong></summary>

```text
Você     feat: entrar com o Google
Cadija   SPEC   objetivo, contrato e checklist         ⏸  você aprova
Cadija   PLAN   três tarefas pequenas, em ordem        ⏸  você aprova
Cadija   CODE   tarefa por tarefa, seguindo o plano
Cadija   TEST   checklist, testes e lint passam        ⏸  você revisa, depois diz "pode fechar"
Cadija   END    changelog, backlog e commit            ⏸  você aprova
```

[Cada fase e suas regras](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#fase-spec-o-contrato)

</details>

## Fast Lane

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-fast.gif" alt="Cadija leva um kart mais rápido por BRIEF, MAKE e END, e o Thiago aprova uma vez" width="600">
</p>

Para mudanças de rotina, como botão, texto ou cor. Você aprova uma vez, num resumo de três linhas.

<details>
<summary><strong>Veja no chat</strong></summary>

```text
Você     feat: levar a troca de tema para dentro do menu
Cadija   BRIEF   a mudança, os arquivos e a verificação   ⏸  você aprova
Cadija   MAKE    a mudança, os testes, a tela conferida
Cadija   END     changelog, commit local, resumo curto
```

O **BRIEF** junta SPEC e PLAN, o **MAKE** junta CODE e TEST, e o **END** entrega o commit. Cabem até 8 arquivos e cerca de 200 linhas. Passou disso ou é crítico, a agente abre a SPEC.

[O que entra na Fast Lane](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#a-fast-lane-uma-parada-para-mudanças-de-rotina)

</details>

## Instalar

**Você precisa** do **Node.js LTS** atual e de um agente que leia `AGENTS.md`, como Claude Code ou Codex. [Agentes confirmados](reference/HARNESSES.md)

**Peça à sua agente**, no chat do projeto:

```text
Rode npx spec-driven-guide aqui, depois leia o AGENTS.md e siga.
```

**Ou rode você.** O comando não faz perguntas, e `init --dry-run` mostra antes cada arquivo. [Opções de instalação](reference/CHEATSHEET.md#quick-setup)

**Para experimentar só o método** no Claude Code, um plugin mostra o plano antes e não instala nada no projeto:

```bash
claude plugin install spec-driven-guide --marketplace thiagocajadev/spec-driven-guide
```

No Cowork e nos apps, abra **Plugins**, escolha **Add marketplace** e informe `thiagocajadev/spec-driven-guide`. O diretório da Anthropic também tem o plugin, às vezes em uma versão mais antiga. Para atualizar: `claude plugin update spec-driven-guide@spec-driven-guide`.

## Conheça a Cadija

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-building.webp" alt="Cadija, de terno escuro e óculos de sol, digita em um teclado luminoso" width="220">
</p>

Em um projeto novo, a **Cadija** assume como agente "secreta". Ela chama você pelo nome, mostra o plano e espera o seu sim antes de mexer no código.

O que dá, ela resolve agora; o resto traz com alternativas. Este pedido nem citava a página:

```text
Você     fix: o título do quadro conta as tarefas feitas, não as abertas
Cadija   BRIEF   o filtro, e a página que descreve o bug            ⏸  você aprova
Cadija   END     um commit, só com os arquivos que ela citou
```

[Como foi medido](reference/CANON-EVAL.md#the-agent-solves-now-what-it-can)

O disfarce é só no chat: código, commits e documentação não levam o nome dela. Se você perguntar quem ela é, ela conta que é uma IA e qual é o modelo.

Diga "desliga a Cadija" quando quiser. [Mais sobre ela e o idioma do projeto](reference/CHEATSHEET.md#instruction-triggers-ai-agent)

## Diga o que você quer

Escreva no chat da agente, **com as suas palavras**. Ela conta como entendeu e para antes de mudar o código.

| Você escreve                                         | O que a agente faz                  |
| :--------------------------------------------------- | :---------------------------------- |
| "vale a pena ter um modo escuro?"                    | Dá a opinião e não muda nada        |
| "o botão de salvar devia dizer Salvar alterações"    | Escreve um BRIEF, um resumo curto   |
| "o login aceita senha vazia"                         | Escreve uma SPEC: o login é crítico |
| "quero criar um app de agendamento", em projeto novo | Pergunta pela visão e pela stack    |

`spec <pedido>` segue a Spec Lane, e `brief <pedido>`, a Fast Lane, salvo mudança crítica. Prefixos como `fix:` e `land: <sua visão>` dispensam a dedução. [Todos os gatilhos](reference/CHEATSHEET.md#instruction-triggers-ai-agent)

## Modo AI-Driven

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-ai-driven.gif" alt="Thiago aprova o pacote, a Cadija entrega dois épicos, deixa um parado, e ele lê o relatório" width="600">
</p>

Você aprova **um pacote** no começo, e a agente entrega os épicos sem parar. Escreva `ai-driven` depois do prefixo. [Como funciona](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#o-modo-ai-driven-aprovações-no-começo)

## Guardrails

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-rails.gif" alt="Um guardrail de cada lado da pista segura o kart da Cadija quando ela desvia" width="600">
</p>

O guia pede **arquivo e linha** de cada afirmação. Quase tudo orienta; os guards só recusam após `hooks --yes`. [O que garante cada guardrail](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#guardrails)

> [!IMPORTANT]
> A agente faz o commit do que você aprovou. **Por padrão, push e release são seus**, e você pode mudar: peça o push no chat, ou deixe a release com o CI.

## O que é instalado

```text
seu-projeto/
├── AGENTS.md       o roteador, lido em toda sessão
└── .ai/
    ├── kit/        as instruções, reescritas a cada instalação
    └── backlog/    o que você e a agente escrevem sobre o projeto
```

Faça o commit, e um clone já funciona. A instalação também mexe no `.gitignore`, nos arquivos de fim de linha e, em projeto Node, no `package.json`. [Cada arquivo e quando ele carrega](reference/PROJECT-STRUCTURE.md)

> [!WARNING]
> A próxima instalação apaga edições em `.ai/kit/`, no `AGENTS.md` ou `AGENTS.sdg.md` que ela criou e em `scripts/bump.mjs`. Suas regras ficam em `## Decisions`, no `.ai/backlog/context.md`.

## Manutenção

Peça à agente para atualizar o spec-driven-guide. Ela mostra o plano e espera por você.

Por padrão, versões **patch** e **minor** entram sozinhas, e você aprova o commit. Uma **major** espera uma mensagem que a nomeie. Para conferir o projeto:

```bash
npx spec-driven-guide audit
```

<details>
<summary><strong>Índice completo da documentação</strong></summary>

- [Referência Rápida](reference/CHEATSHEET.md), [Estrutura do Projeto](reference/PROJECT-STRUCTURE.md) e [Harnesses](reference/HARNESSES.md), em inglês
- [Spec-Driven Guide](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md): cada fase e suas regras
- [Guias de migração](guides/)
- [Changelog](../CHANGELOG.md), [o arquivo dele](CHANGELOG-archive.md) e o [Roadmap](ROADMAP.md)
- Avaliações: [revisor](reference/REVIEWER-EVAL.md), [auditoria](reference/AUDIT-EVAL.md) e [kit](reference/CANON-EVAL.md)
- Pesquisa: [anti-slop](research/ANTI-SLOP-SURVEY.md) e [créditos](reference/REFERENCES.md)

</details>

## Faça o seu

Faça um fork e adapte à sua equipe.

O código e o guia usam a [licença ISC](../LICENSE). Os personagens têm [termos próprios](../CHARACTERS.md).

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-delivering.webp" alt="Cadija entrega uma caixa com a etiqueta 0101 e um selo de aprovação" width="220">
</p>

<p align="center">
  <em>“Evite o complexo, prefira o simples e sofisticado.”</em><br>
  <a href="https://thiagocaja.dev"><strong>thiagocaja.dev</strong></a>
</p>
