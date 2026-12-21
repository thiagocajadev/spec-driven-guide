<!-- prettier-ignore-start -->
<div align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/sdg-logo.svg" alt="Spec-Driven Guide" width="360" height="360">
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

Spec-Driven Guide (SDG) é um guia para trabalhar com agentes de IA. O `npx spec-driven-guide` instala arquivos de instrução em markdown no seu projeto, e o agente que você já usa lê esses arquivos. Você toma as decisões, e o agente segue o processo. Cada tarefa segue por um de dois caminhos:

- **Spec Lane**: funcionalidades novas e qualquer mudança em segurança, performance, dados guardados ou dinheiro. Passa pelas cinco fases, SPEC, PLAN, CODE, TEST e END, e você aprova a especificação e o plano antes de o agente escrever código.

- **Fast Lane**: mudanças de rotina, como um botão, um texto ou uma cor. Combina as cinco fases em três etapas, e você aprova uma vez, num resumo de três linhas.

Um bug urgente no login segue pela Spec Lane, porque a correção mexe com autenticação.

```bash
npx spec-driven-guide
```

Você precisa de um **Node.js LTS** atual. Um agente pode rodar `npx spec-driven-guide init --quick`, que não faz perguntas. [Quick Setup](reference/CHEATSHEET.md#quick-setup) lista as flags de instalação.

No Claude Code, você pode instalar o guia uma vez só, como plugin. Cada projeto novo passa a recebê-lo no seu primeiro pedido para construir algo, e um projeto que já tem arquivos recebe quando você pedir:

```bash
claude plugin marketplace add thiagocajadev/spec-driven-guide
claude plugin install spec-driven-guide@spec-driven-guide
```

Depois, abra o chat do agente e diga o que você quer construir, com as suas palavras. O atalho é `land: <sua visão>`. Funciona com qualquer harness que leia o `AGENTS.md`, como Claude Code, Codex e Antigravity. [Harnesses](reference/HARNESSES.md) lista os confirmados.

Se é a sua primeira vez aqui, leia de cima para baixo: cada tópico traz um exemplo curto e um link para o documento completo. O guia de conceitos está em português, e os outros documentos, em inglês. Se veio alterar o conjunto de instruções, comece em [O que é instalado](#o-que-é-instalado).

<!-- prettier-ignore-start -->
<table>
  <tr>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/dev-desk-typing.webp" alt="Thiago, o desenvolvedor, digitando na mesa" width="220" height="220"><br>
      <strong>Thiago</strong>, o desenvolvedor<br>
      Decide o que será construído e aprova cada passo.
    </td>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-planning.webp" alt="Cadija, a agente, apontando o checklist do plano" width="220" height="220"><br>
      <strong>Cadija</strong>, a agente “secreta”<br>
      Segue o guia: escreve a spec, planeja, codifica e testa, e para em cada ponto de aprovação.
    </td>
  </tr>
</table>
<!-- prettier-ignore-end -->

<details>
<summary><strong>Conceitos fundamentais</strong></summary>

| Conceito    | O que é                                                                                                                                                        |
| :---------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ciclo**   | Uma unidade de trabalho, como uma funcionalidade ou uma correção. Na Spec Lane, você manda fechar (ou digita `end:`), e a Fast Lane fecha com o próprio commit |
| **Fase**    | Um dos cinco passos do ciclo: SPEC, PLAN, CODE, TEST, END                                                                                                      |
| **Skill**   | Um conjunto de regras sobre um assunto, carregado só quando o ciclo precisa                                                                                    |
| **Flavor**  | O formato arquitetural do projeto, escolhido na instalação                                                                                                     |
| **Kit**     | `.ai/kit/`, as instruções que o CLI instala                                                                                                                    |
| **Backlog** | `.ai/backlog/`, o que você e o agente escrevem sobre o projeto                                                                                                 |
| **Harness** | A ferramenta que roda o agente, como Claude Code ou Codex                                                                                                      |

</details>

## Diga o que você quer

Escreva para o agente **com as suas palavras**. Ele descobre que tipo de trabalho você quer, conta como entendeu o pedido e para antes de mudar o seu código. Se ele entendeu errado, é só dizer.

| Você escreve                                         | O que o agente faz                                                              |
| :--------------------------------------------------- | :------------------------------------------------------------------------------ |
| "vale a pena ter um modo escuro?"                    | Dá a opinião dele e oferece começar. Nenhum arquivo muda                        |
| "o botão de salvar devia dizer Salvar alterações"    | Escreve um BRIEF, o resumo de três linhas que você aprova                       |
| "o login aceita senha vazia"                         | Escreve um SPEC, a especificação completa, porque o login é crítico             |
| "quero criar um app de agendamento", em projeto novo | Conhece o projeto primeiro: a visão, a stack e as primeiras tarefas             |
| `spec <pedido>` ou `brief <pedido>`                  | Segue o caminho que você nomeou. Mudança crítica pedida como BRIEF abre um SPEC |

```text
Você     o login aceita senha vazia
Cadija   Entendi: uma correção, com SPEC completo, porque mexe no login
Cadija   SPEC: a causa, o contrato e o checklist           ⏸  você aprova
```

Em um projeto novo, ela abre cada conversa com um oi para você, pelo nome e no idioma em que você escreve. Prefere algo mais sério? Diga "desliga a Cadija", e só você deixa de vê-la.

Nessa primeira conversa ela também diz em que **idioma** o projeto mantém a documentação, os textos de tela e os commits, e grava isso em uma linha do `context.md`. Pode ser qualquer idioma, e você troca pedindo. O código fica em inglês.

Já usa o guia em um projeto? É só pedir os dois: diga "liga a Cadija" e "este projeto é em japonês".

### Os prefixos são atalhos

Já sabe exatamente o que quer? Comece a mensagem com um prefixo, como numa mensagem de commit, e o agente não precisa deduzir.

| Você digita | O que volta                                                                |
| :---------- | :------------------------------------------------------------------------- |
| `land:`     | A visão do projeto, a stack e as primeiras tarefas                         |
| `feat:`     | Uma funcionalidade nova, ou uma mudança em uma                             |
| `fix:`      | A causa, a correção e um teste que a segura                                |
| `docs:`     | Documentação                                                               |
| `audit:`    | O que falta entre o projeto e as regras dele, em tarefas                   |
| `end:`      | O changelog e o commit, para você aprovar. `end: release` fecha uma versão |

**Saiba mais:** [Como abrir um ciclo](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#como-abrir-um-ciclo) · [Todos os gatilhos](reference/CHEATSHEET.md#instruction-triggers-ai-agent)

## Spec Lane

Você e o agente combinam **o que construir** antes de qualquer código. Ele para em cada ⏸ e espera por você.

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-spec.gif" alt="Cadija dirige um kart por cinco portais, SPEC, PLAN, CODE, TEST e END, e o Thiago aprova em quatro deles" width="600">
</p>

```text
Você     feat: entrar com o Google
Cadija   SPEC   objetivo, contrato e checklist         ⏸  você aprova
Cadija   PLAN   três tarefas pequenas, em ordem        ⏸  você aprova
Cadija   CODE   tarefa por tarefa, seguindo o plano
Cadija   TEST   checklist, testes e lint passam        ⏸  você revisa, depois diz "pode fechar"
Cadija   END    changelog, backlog e commit            ⏸  você aprova
```

> [!IMPORTANT]
> O agente commita o que você aprovou e nunca faz push. O push e a release são seus.

**Saiba mais:** [Cada fase e suas regras](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#fase-spec-o-contrato) · [O ciclo animado](https://specdrivenguide.org)

## Fast Lane

Ela também é spec-driven. O **BRIEF** junta SPEC e PLAN, o **MAKE** junta CODE e TEST, e o **END** entrega o commit.

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-fast.gif" alt="Cadija, de capacete amarelo, dirige um kart mais rápido por BRIEF, MAKE e END, e o Thiago aprova uma vez, no BRIEF" width="600">
</p>

```text
Você     feat: levar a troca de tema para dentro do menu
Cadija   BRIEF   a mudança, os arquivos e a verificação   ⏸  você aprova
Cadija   MAKE    a mudança, os testes, a tela conferida
Cadija   END     changelog, commit local, resumo curto
```

Cabem até 8 arquivos e cerca de 200 linhas. Quando a mudança passa disso, ou mexe com algo crítico, o agente para e abre o SPEC.

> [!TIP]
> Responda `spec` a um BRIEF para seguir pela Spec Lane daquela vez, ou diga "sempre a spec lane" para ficar nela.

**Saiba mais:** [O que entra na Fast Lane](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#a-fast-lane-uma-parada-para-mudanças-de-rotina)

## Modo AI-Driven

Você aprova **um pacote** no começo, e o agente entrega os épicos sem parar no meio. Escreva `ai-driven` depois do prefixo.

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-ai-driven.gif" alt="Thiago aprova o pacote, a Cadija leva dois épicos por CODE, TEST e END, para o terceiro com uma pergunta, e o Thiago lê o relatório" width="600">
</p>

```text
Você     feat: ai-driven os três épicos abaixo
Cadija   um pacote com 3 SPECs e 3 PLANs               ⏸  você aprova
Cadija   épico 1 ✔   épico 2 ✔   épico 3 parado: falta uma decisão sua
Cadija   relatório final                               ⏸  você confere
```

**Saiba mais:** [O modo AI-Driven](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#o-modo-ai-driven-aprovações-no-começo)

## Guardrails

O que o agente afirma sobre o seu código vem com o **arquivo e a linha** de onde saiu. O que ele não conferiu, ele marca.

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/lane-rails.gif" alt="Cadija dirige um kart numa pista com um guardrail de cada lado; ela encosta em cada um, o guardrail segura o kart, e ela volta para o meio" width="600">
</p>

```text
Cadija   A sessão dura 30 minutos (src/auth/session.ts:42)
Cadija   Refresh token: não conferi, então vai como não verificado
```

Alguns guardrails são texto que o agente segue. Outros são checagens que recusam, como o `audit` e os hooks de git que você decide ligar.

**Saiba mais:** [Os guardrails, e o que garante cada um](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md#guardrails)

## O que é instalado

```text
seu-projeto/
├── AGENTS.md       o roteador, lido em toda sessão
└── .ai/
    ├── kit/        as instruções, reescritas a cada instalação
    └── backlog/    o que você e o agente escrevem sobre o projeto
```

O agente lê o `AGENTS.md`, o resumo do projeto, a stack e o arquivo da sessão em toda sessão, e carrega o resto quando um ciclo precisa. Você commita junto com o projeto, menos dois arquivos locais, então um clone funciona sem instalar nada.

> [!WARNING]
> Uma edição dentro de `.ai/kit/` se perde na próxima instalação. Escreva as suas regras em `## Decisions`, no `.ai/backlog/context.md`.

**Saiba mais:** [Cada arquivo e quando ele carrega](reference/PROJECT-STRUCTURE.md)

## Manutenção

Peça ao agente no chat. Ele mostra o plano e espera por você.

```text
Você     atualize o spec-driven-guide
Cadija   a versão nova, o changelog e os arquivos que saem   ⏸  você aprova
Cadija   kit atualizado, audit verde
```

Por padrão, versões **patch** e **minor** entram sozinhas entre ciclos, alguns dias depois de lançadas, e você aprova o commit. Uma **major** espera uma mensagem que a nomeie. Para conferir o projeto a qualquer hora:

```bash
npx spec-driven-guide audit
```

**Saiba mais:** [Comandos de manutenção e atualização automática](reference/CHEATSHEET.md#maintenance-commands)

## Referência

Comece pela [Referência Rápida](reference/CHEATSHEET.md), com todas as flags e gatilhos numa página só.

<details>
<summary><strong>Índice completo da documentação</strong></summary>

- [Estrutura do Projeto](reference/PROJECT-STRUCTURE.md): cada arquivo gerado, quando o agente o lê e quanto custa carregá-lo
- [Harnesses](reference/HARNESSES.md): os harnesses que leem o `AGENTS.md`, cada um com a sua condição e a sua página oficial
- [Spec-Driven Guide](concepts/SPEC-DRIVEN-GUIDE.pt-BR.md): cada fase, suas regras e o diagrama dos pontos de parada e dos loops
- [Roadmap](ROADMAP.md): os marcos entregues, uma major por vez
- [Changelog](../CHANGELOG.md): as releases da major atual, com [o arquivo histórico](CHANGELOG-archive.md) guardando todas as anteriores desde a v0.x
- [Guias de migração](guides/): um por release com breaking change que pede passos manuais
- [Avaliação do revisor](reference/REVIEWER-EVAL.md): como o revisor de contexto limpo foi testado contra defeitos plantados, e quanto custa uma revisão
- [Avaliação da auditoria](reference/AUDIT-EVAL.md): os briefs que auditam o canon contra as cópias, como uma rodada é pontuada, e quando ela vale o custo
- [Avaliação do kit](reference/CANON-EVAL.md): o que um agente sem tela entrega em cada versão do kit, cenário por cenário, e quanto custa uma rodada
- [Pesquisa anti-slop](research/ANTI-SLOP-SURVEY.md): o que existe de orientação e ferramenta publicada contra o slop de IA, o que o kit já aplicava disso na época, e as lacunas encontradas
- [Créditos e Filosofias](reference/REFERENCES.md): influências do projeto e créditos de pesquisa

</details>

## Faça o seu

<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-delivering.webp" alt="Cadija entregando o código pronto numa caixa com selo de aprovado" width="200" height="200">
</p>

Ajuste o guia: clone, faça um fork e altere para atender a sua equipe. Contribuições são bem-vindas.

O código e o guia estão sob a [licença ISC](../LICENSE). Os personagens, como a Cadija e o Thiago, não estão: o [CHARACTERS.md](../CHARACTERS.md) diz como você pode usá-los.

> [!NOTE]
> O guia está amadurecendo e segue em melhoria contínua. Revise e ajuste as regras instaladas aos padrões da sua equipe antes de depender delas.

<p align="center">
  <em>“Evite o complexo, prefira o simples e sofisticado.”</em><br>
  <a href="https://thiagocaja.dev"><strong>thiagocaja.dev</strong></a>
</p>
