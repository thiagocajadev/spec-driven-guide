<!-- prettier-ignore-start -->
<div align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/sdg-logo.svg" alt="Spec-Driven Guide" width="200" height="200">
  <h1 align="center">Spec-Driven Guide</h1>
  <p align="center">
    Seu guia de especificação para desenvolvedores e agentes.<br>
    <a href="../README.md">Read in English</a>
  </p>
  <p align="center">
    Leia ao vivo em <a href="https://specdrivenguide.org">specdrivenguide.org</a>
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

**Você aprova a SPEC. Depois o agente escreve o código.**

```bash
npx spec-driven-guide
```

## Spec Lane

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-spec.gif" alt="Cadija leva o kart da SPEC ao END, e o Thiago aprova em quatro portais" width="600">
</p>

Para funcionalidades novas e qualquer mudança em segurança, performance, dados guardados ou dinheiro. O agente para em cada aprovação e espera você.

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

O **BRIEF** junta SPEC e PLAN, o **MAKE** junta CODE e TEST, e o **END** entrega o commit. Cabem até 8 arquivos e cerca de 200 linhas. Passou disso, ou é algo crítico, o agente abre a SPEC.

[O que entra na Fast Lane](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#a-fast-lane-uma-parada-para-mudanças-de-rotina)

</details>

## Instalar

Rode o comando acima no seu projeto. Um agente pode rodar `npx spec-driven-guide init --quick`, que não faz perguntas.

No Claude Code, um plugin faz isso em todo projeto novo:

```bash
claude plugin marketplace add thiagocajadev/spec-driven-guide
claude plugin install spec-driven-guide@spec-driven-guide
```

Um projeto novo recebe o guia no primeiro pedido para construir algo. Um que já tem arquivos recebe quando você pedir.

Você precisa de um **Node.js LTS** atual e de um agente que leia o `AGENTS.md`, como Claude Code ou Codex. [Agentes confirmados](reference/HARNESSES.md) · [Flags de instalação](reference/CHEATSHEET.md#quick-setup)

## Diga o que você quer

Abra o chat do agente e escreva **com as suas palavras**. Ele conta como entendeu e para antes de mudar o seu código.

| Você escreve                                         | O que o agente faz                                     |
| :--------------------------------------------------- | :----------------------------------------------------- |
| "vale a pena ter um modo escuro?"                    | Dá a opinião e não muda nada                           |
| "o botão de salvar devia dizer Salvar alterações"    | Escreve um BRIEF, um resumo curto                      |
| "o login aceita senha vazia"                         | Escreve uma SPEC: o login é crítico                    |
| "quero criar um app de agendamento", em projeto novo | Pergunta pela visão e pela stack                       |
| `spec <pedido>` ou `brief <pedido>`                  | Segue esse caminho. Mudança crítica sempre abre a SPEC |

<details>
<summary><strong>Atalhos: os prefixos</strong></summary>

Comece com um prefixo, e o agente não precisa deduzir.

| Você digita         | O que volta                                             |
| :------------------ | :------------------------------------------------------ |
| `land: <sua visão>` | A visão, a stack e as primeiras tarefas                 |
| `feat:`             | Uma funcionalidade, nova ou alterada                    |
| `fix:`              | A causa, a correção e o teste                           |
| `docs:`             | Documentação                                            |
| `audit:`            | O que falta para seguir as regras                       |
| `end:`              | O changelog e o commit. `end: release` fecha uma versão |

[Todos os gatilhos](reference/CHEATSHEET.md#instruction-triggers-ai-agent)

</details>

<details>
<summary><strong>A Cadija e o idioma do projeto</strong></summary>

**Cadija** é a agente, e recebe você pelo nome em um projeto novo. Diga "liga a Cadija" ou "desliga" quando quiser.

Documentação, textos de tela e commits seguem o idioma do projeto: peça para definir. O código fica em inglês.

</details>

<details>
<summary><strong>Conceitos fundamentais</strong></summary>

| Conceito    | O que é                        |
| :---------- | :----------------------------- |
| **Ciclo**   | Uma unidade de trabalho        |
| **Fase**    | SPEC, PLAN, CODE, TEST ou END  |
| **Skill**   | Regras de um assunto           |
| **Harness** | A ferramenta que roda o agente |

</details>

## Modo AI-Driven

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-ai-driven.gif" alt="Thiago aprova o pacote, a Cadija entrega dois épicos, deixa um parado, e ele lê o relatório" width="600">
</p>

Você aprova **um pacote** no começo, e o agente entrega os épicos sem parar no meio. Escreva `ai-driven` depois do prefixo. [Como funciona](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#o-modo-ai-driven-aprovações-no-começo)

## Guardrails

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-rails.gif" alt="Um guardrail de cada lado da pista segura o kart da Cadija quando ela desvia" width="600">
</p>

O que o agente afirma sobre o seu código traz o **arquivo e a linha** de origem. O que não conferiu, ele marca. [O que garante cada guardrail](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#guardrails)

> [!IMPORTANT]
> O agente faz o commit do que você aprovou e nunca faz push. Push e release são seus.

## O que é instalado

```text
seu-projeto/
├── AGENTS.md       o roteador, lido em toda sessão
└── .ai/
    ├── kit/        as instruções, reescritas a cada instalação
    └── backlog/    o que você e o agente escrevem sobre o projeto
```

Faça o commit com o projeto, e um clone já funciona. [Cada arquivo e quando ele carrega](reference/PROJECT-STRUCTURE.md)

> [!WARNING]
> A próxima instalação apaga edições em `.ai/kit/`. Suas regras ficam em `## Decisions`, no `.ai/backlog/context.md`.

## Manutenção

Peça ao agente para atualizar o spec-driven-guide. Ele mostra o plano e espera por você.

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

Faça um fork e adapte à sua equipe. Revise as regras antes de depender delas.

O código e o guia estão sob a [licença ISC](../LICENSE). Os personagens não: eles têm [termos próprios](../CHARACTERS.md).

<p align="center">
  <em>“Evite o complexo, prefira o simples e sofisticado.”</em><br>
  <a href="https://thiagocaja.dev"><strong>thiagocaja.dev</strong></a>
</p>
