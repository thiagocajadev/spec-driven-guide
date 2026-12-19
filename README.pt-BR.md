<!-- prettier-ignore-start -->
<div align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/sdg-logo.svg" alt="Spec-Driven Guide" width="360" height="360">
  <h1 align="center">Spec-Driven Guide</h1>
  <p align="center">
    Seu guia de especificação para desenvolvedores e agentes.<br>
    <a href="README.md">Read in English</a>
  </p>
  <p align="center">
    Leia ao vivo em <a href="https://specdrivenguide.org">specdrivenguide.org</a>
  </p>
  <a href="https://www.npmjs.com/package/spec-driven-guide"><img src="https://img.shields.io/npm/v/spec-driven-guide?style=flat-square&logo=npm&color=cb3837" alt="versão npm" /></a>
  <a href="https://www.npmjs.com/package/spec-driven-guide"><img src="https://img.shields.io/npm/dm/spec-driven-guide?style=flat-square&logo=npm&color=cb3837" alt="downloads npm" /></a>
  <a href="https://github.com/thiagocajadev/spec-driven-guide/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/thiagocajadev/spec-driven-guide/ci.yml?style=flat-square&logo=githubactions&logoColor=white&label=CI" alt="status do CI" /></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/node/v/spec-driven-guide?style=flat-square&logo=nodedotjs&color=brightgreen" alt="Versão do Node.js" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-ISC-blue?style=flat-square&logo=opensourceinitiative&logoColor=white" alt="License: ISC" /></a>
  <a href="https://agents.md"><img src="https://img.shields.io/badge/AGENTS.md-compat%C3%ADvel-6e56cf?style=flat-square&logo=markdown&logoColor=white" alt="compatível com AGENTS.md" /></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/changelog-keep%20a%20changelog-f5a623?style=flat-square&logo=keepachangelog&logoColor=white" alt="Changelog" /></a>
</div>
<!-- prettier-ignore-end -->

<br>

Spec-Driven Guide (SDG) é um guia para trabalhar com agentes de IA. O `npx spec-driven-guide` instala arquivos de instrução em markdown no seu projeto, e o agente que você já usa lê esses arquivos. Você toma as decisões, e o agente segue o processo. Cada tarefa segue por um de dois caminhos:

- **Spec Lane**: funcionalidades novas e qualquer mudança em segurança, performance, dados guardados ou dinheiro. Passa pelas cinco fases, SPEC, PLAN, CODE, TEST e END, e você aprova a especificação e o plano antes de o agente escrever código.
- **Fast Lane**: mudanças de rotina, como um botão, um texto ou uma cor. Combina as cinco fases em três etapas, e você aprova uma vez, num resumo de três linhas.

Um bug urgente no login segue pela Spec Lane, porque a correção mexe com autenticação. A lista completa está em [Dois caminhos](#dois-caminhos-spec-lane-e-fast-lane).

Ele funciona com qualquer harness que leia o `AGENTS.md`, como Claude Code, Codex e Antigravity, e possivelmente com outros. [Harnesses](docs/reference/HARNESSES.md) lista os confirmados.

```bash
npx spec-driven-guide
```

Depois, abra o chat do agente e escreva `land: <sua visão>`. O [Início Rápido](#início-rápido) traz os requisitos e as flags da instalação não interativa.

Quem chega ao guia pela primeira vez lê de cima para baixo: Thiago e Cadija mostram o ciclo, e o Início Rápido instala. Quem vai alterar o conjunto de instruções lê a partir de O Que É Instalado, onde cada arquivo gerado é nomeado e apontado para a sua origem.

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

| Conceito           | O que é                                                                                                                                                                                                                       |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ciclo**          | Uma unidade de trabalho, aberta por um prefixo (`feat:`, `fix:`, `docs:`, `audit:`, `land:`) e fechada por `end:`                                                                                                             |
| **Fase**           | Um dos cinco passos que o ciclo percorre: SPEC, PLAN, CODE, TEST, END                                                                                                                                                         |
| **Onda**           | Num ciclo com um pedido amplo, um grupo de tarefas do PLAN que mexem nos mesmos arquivos, para cada arquivo ser editado uma vez só; cada onda termina com os testes verdes                                                    |
| **Skill**          | Um conjunto de regras sobre um assunto, em `.ai/kit/skills/`, carregado só quando o domínio do ciclo pede                                                                                                                     |
| **Flavor**         | O formato arquitetural do projeto, escolhido na instalação (lite, vertical slice, MVC, hexagonal ou legacy) e trocado depois com o `set-flavor.mjs`                                                                                                                               |
| **Work Checklist** | Os itens de Form em `code-style.md`: a forma que o código tem desde a primeira linha, conferida em TEST                                                                                                                       |
| **Backlog**        | `.ai/backlog/`, o que você e o agente escrevem sobre este projeto: resumo, stack, padrões, falhas e a fila de tarefas. Versionado, para o time ler, menos o `session.md` e o `impact-map.md`, que guardam o ciclo de um desenvolvedor e ficam fora do git                                                                            |
| **Kit**            | `.ai/kit/`, o que o CLI instala: skills, protocolo, comandos e ferramentas. Reescrito a cada instalação e commitado com o projeto, então o clone já o traz e um pull request mostra cada mudança nele |
| **Harness**        | Tudo em volta do modelo: os guias que o orientam antes de agir, os sensores que o conferem depois, e a memória que ele carrega. O SDG é a camada portátil disso; Claude Code, Codex ou Antigravity é o runtime onde ele se instala |

</details>

## Um guia, sem burocracia

O SDG é um guia flexível. O protocolo, as fases e as verificações estão nos arquivos de instrução, então você escreve uma linha com um prefixo e o agente conduz o processo. Não há pasta de documentos de spec para manter, nem template para preencher por causa de um typo, e tudo o que o agente escreve tem motivo para existir.

**A spec escala com a demanda. Os gates não.** Um typo rende três linhas; um domínio novo rende um contrato. É esse o equilíbrio que o guia existe para dar: a engenharia que muda o resultado, sem a cerimônia que faz um protocolo ser pulado.

## Comece por um prefixo

Instrua o agente do mesmo jeito que você escreveria uma mensagem de commit.

| Como você pede         | O que você escreve                                                | O que volta                                                                                              |
| :--------------------- | :---------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------- |
| ✅ Um prefixo          | `fix:` login aceita senha vazia                                   | O agente escreve a spec, para para você aprovar, e então planeja, codifica e testa dentro do mesmo ciclo |
| Uma spec escrita à mão | contrato, critérios de aceite e casos de borda, escritos por você | Funciona bem. Detalhe ajuda, e o agente pode escrever esse detalhe junto com você                        |
| ❌ Um pedido solto     | `fix the login`                                                | O agente adivinha o escopo e começa a escrever. Você descobre o que ele decidiu revisando tudo depois    |

O agente propõe a SPEC a partir do contexto que ele já tem do projeto, e vocês alinham juntos antes de qualquer código. Onde houver risco, detalhe o quanto puder.

**Desempenho tem uma frente em cada ciclo.** Um `feat:` nomeia na SPEC o caminho quente e o orçamento dele, então a feature já nasce com eles. Um `fix:` lista a lentidão que encontra no caminho como achados para um ciclo próprio, e a correção continua mínima. Quando pedir velocidade, peça grande e medido: assuma que existe um ganho de 10x, peça que cada hipótese seja medida, mantenha os testes verdes e fique com o resultado medido, não com o prometido. O pedido está pronto em [`performance.md`](src/assets/skills/performance.md#ambitious-target-measured-gain).

## SPEC e PLAN vêm primeiro

<!-- prettier-ignore-start -->
<p align="center">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/dev-desk-approving.webp" alt="Thiago aprovando com o polegar para cima" width="200" height="200">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-pointing.webp" alt="Cadija apontando o caminho com o bastão" width="200" height="200">
</p>
<!-- prettier-ignore-end -->

SPEC e PLAN são as fases de maior peso no ciclo, e as duas acontecem antes de qualquer código.

- **SPEC**: o agente filtra o pedido até o que vai virar uma feature, um sistema ou uma correção. Ele escreve o objetivo, o contrato e o checklist que diz quando o trabalho está pronto, e faz as perguntas que só você pode responder.
- **PLAN**: o agente transforma esse acordo em tarefas pequenas, em ordem, cada uma possível de seguir sozinha.

Nas duas, o agente espera a sua aprovação, então não constrói em cima de um palpite. Sem elas, é mais provável que o agente siga um caminho duvidoso: o agente preenche as lacunas com a própria leitura, e você encontra essa leitura na revisão, depois que o código já existe. Você corrige uma leitura errada pega na SPEC editando um parágrafo.

O hábito também vale fora do código. Um processo de negócio, o lançamento de um produto ou um plano de produção passam pelos mesmos dois passos: combinar o quê e o porquê, e depois os passos em ordem. O que muda é o que vem depois do plano.

## O ciclo como conversa

Um ciclo `feat:`, do jeito que Thiago e Cadija conduzem, também roda fase por fase em [specdrivenguide.org](https://specdrivenguide.org). Cada ⏸ é uma parada em que a Cadija espera pelo Thiago.

<details>
<summary><strong>A conversa, fase por fase</strong></summary>

<!-- prettier-ignore-start -->

| Fase | | Mensagem |
| :--- | :-: | :------- |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | `feat: sign in with Google` |
| SPEC | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Oi, Thiago! Li o contexto do projeto e escrevi a SPEC: objetivo, contrato e checklist de verificação. Aprova antes de eu planejar? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | Aprovado, Cadija. Pode planejar. |
| PLAN | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | O plano tem três tarefas pequenas, na ordem. Bora pro código? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | Pode seguir. |
| CODE | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Programando tarefa por tarefa, conforme o plano. |
| TEST | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Checklist conferido, testes e lint passando. Revisa o resultado? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | `end:` revisei, faz o que combinamos. |
| END | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Changelog e backlog atualizados. Faço o commit? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | Aprovado, pode commitar. |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Commit feito. Ciclo fechado, nos vemos na próxima sessão. |

<!-- prettier-ignore-end -->

</details>

## Início Rápido

Requer um **Node.js LTS** atual. O mínimo é o `engines.node` do `package.json`, a linha em que o CLI é construído e testado. O `npx spec-driven-guide` abre este menu:

<p align="left">
  <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/sdg-menu.svg" alt="O menu do spec-driven-guide no terminal: instalar o guia, configurações, sair" width="600" height="330">
</p>

O assistente interativo pede o **flavor** (sabor · o padrão estrutural que o projeto segue) e, se você quiser, o seu nome e papel. O flavor diz ao agente em que camada fica cada tipo de lógica: `lite`, `vertical-slice`, `mvc`, `hexagonal` ou `legacy`. O `land:` propõe um a partir do que a árvore do projeto mostra, e o `set-flavor.mjs` troca depois sem reinstalar. A Referência Rápida compara [os flavors](docs/reference/CHEATSHEET.md#architecture-flavors---flavor) e lista as flags da [instalação não interativa](docs/reference/CHEATSHEET.md#quick-setup), do `init --quick` sem perguntas a uma simulação sem escrita.

Depois de instalar, abra o chat do agente e escreva `land: <visão>`. O agente pergunta o stack, escreve `.ai/backlog/stack.md` e monta a primeira lista de tarefas em `.ai/backlog/tasks.md`. A [Referência Rápida](docs/reference/CHEATSHEET.md#stack-declaration-land) lista cada passo do ciclo.

Instale uma vez por projeto, na raiz de cada repositório. O backlog, o manifest e o kit descrevem um projeto só, e muitos agentes também leem o `AGENTS.md` das pastas acima, então uma instalação numa pasta com vários projetos mistura o roteador dela com o de cada projeto. O `audit` avisa quando encontra um.

## O Que É Instalado

O `AGENTS.md` é um roteador e o único arquivo sempre em contexto: ele lista as skills que um ciclo carrega por gatilho, e os comandos de ciclo carregam o resto. O `workflow.md` (o protocolo de SPEC, PLAN, CODE, TEST e END) entra quando um ciclo começa, e o resto só quando o ciclo pede.

Fora de `.ai/`, o `init` escreve o `AGENTS.md`, ou o sidecar `AGENTS.sdg.md` ao lado de um que você escreveu, e o bloco gerenciado do `.gitignore`; remove o ponteiro `CLAUDE.md` que versões anteriores deixaram; e, num projeto Node cujo `package.json` não tem script `bump`, `release` nem `version`, adiciona `scripts/bump.mjs`, um script `bump` ao `package.json` e, onde existe `.husky/`, uma linha `npm test` no `.husky/pre-push`, o que `--no-bump` evita por inteiro. Nada mais fora de `.ai/` é tocado.

> **Clonou um projeto que já usa o SDG?** Não há nada a rodar: o `.ai/kit/` é commitado, então o clone já tem o kit e os hooks. Quando o `audit` acusar um kit alterado, `npx spec-driven-guide@<versão fixada> restore` o repara para a release que o `.ai/.sdg-manifest.json` fixa. Vindo do v11, em que o kit ficava fora do git: [MIGRATION-v12.md](docs/guides/MIGRATION-v12.md).

A árvore completa que o `init` escreve, com o papel de cada arquivo, está em [Estrutura do Projeto](docs/reference/PROJECT-STRUCTURE.md#installed-tree).

<details>
<summary><strong>O que o conjunto de instruções cobre</strong></summary>

- **Protocolo de trabalho**: as fases SPEC, PLAN, CODE, TEST e END, com os itens Form conferidos no TEST e um Circuit Breaker que para o agente quando ele entra em loop; um pedido amplo é planejado em ondas, grupos de tarefas que tocam os mesmos arquivos.
- **Fresh-context review** (revisão com contexto limpo): antes da parada do TEST, uma mudança `[M]` ou `[L]`, uma que toque auth, dados ou dinheiro, ou uma de que o autor não tem certeza passa por um segundo leitor que recebe a SPEC e o diff, mas não a conversa.
- **Estilo de código**: um `WorkChecklist` em `code-style.md`, e uma escada YAGNI que pergunta se o código precisa existir antes de ele ser escrito.
- **Skills sob demanda**: testes, segurança, API, acesso a dados, UI/UX, voz da escrita e outras, cada uma carregada só quando o domínio do ciclo pede.
- **Versionamento**: o `versioning.md` deriva a versão dos tipos de commit, num modo de release `derived` ou `manual`.
- **Contexto de stack dinâmico**: o ciclo `land:` escreve `.ai/backlog/stack.md`, que a fase CODE lê como a fonte única de verdade do stack.
- **Compatível com qualquer agente**: um `AGENTS.md` na raiz do repositório, e um arquivo que você mesmo escreveu nunca é sobrescrito.
- **Memória entre sessões**: a pasta `.ai/backlog/` guarda o resumo, o stack, o estado das tarefas e o que o time aprendeu, e um Impact Map lista os arquivos que o ciclo ativo toca.
- **Catálogo de tooling inerte**: hooks e scripts copiados em `.ai/kit/tooling/`, com nada ligado por padrão, como o `git-guard` e as verificações `check-secrets` e `check-citations`. O [`tooling/README.md`](src/assets/tooling/README.md) traz cada receita.

</details>

## Como o Protocolo Funciona

Você começa a mensagem com um prefixo, e o agente entra no ciclo correspondente. São prefixos de texto, não slash commands (comandos iniciados por barra, como `/build`): nada é instalado na sua ferramenta.

| Trigger (gatilho)            | Ciclo            | O que acontece                                                                                                                                        |
| :--------------------------- | :--------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `land: <sua visão aqui>`     | Primeiro contato | Define a visão e o escopo do projeto antes de escrever a primeira linha                                                                               |
| `feat: <descreva a feature>` | Feature          | Percorre SPEC → PLAN → CODE → TEST → END para qualquer funcionalidade nova                                                                            |
| `fix: <descreva o problema>` | Correção de bug  | Diagnostica a causa raiz, corrige e confirma que nada mais quebrou                                                                                    |
| `docs: <o que documentar>`   | Documentação     | Escreve ADRs (Architecture Decision Records · registros de decisão), changelogs e specs técnicas no template certo                                    |
| `audit: <escopo a auditar>`  | Auditoria        | Verifica se as regras de governança estão aplicadas no projeto e devolve um plano de correção                                                         |
| `end: <instrução opcional>`  | Fecha o ciclo    | Resume o que foi feito, atualiza o changelog no modo `manual` e propõe o commit. Também recupera o ciclo se o agente perder o fio no meio da conversa |
| Sem prefixo                  | n/a              | O agente pergunta: "feat, fix, docs, audit ou land?", e segue                                                                                         |

O agente **para e espera por você** em cada ⏸ abaixo. Depois do TEST ele relata o que verificou, e o seu `end:` abre o END.

```
  SPEC    o contrato       o que e por quê, escrito       ⏸  você aprova
   │
  PLAN    a estratégia     tarefas na ordem das ligações  ⏸  você aprova
   │
  CODE    a execução       o plano, nada além dele
   │
  TEST    a verificação    o feito bate com o combinado   ⏸  você revisa, depois end:
   │
  END     a entrega        changelog, backlog, commit     ⏸  você aprova o commit
```

### Dois caminhos: Spec Lane e Fast Lane

O agente lê o seu pedido, propõe um caminho, e você confirma.

| Caminho       | Para                                      | Como roda                                                                                                   |
| :------------ | :---------------------------------------- | :---------------------------------------------------------------------------------------------------------- |
| **Spec Lane** | Funcionalidades novas e mudanças críticas | Cinco fases, com quatro aprovações. Em mudança média, grande ou sensível, um segundo leitor revisa o código |
| **Fast Lane** | Mudanças de rotina no que já existe       | Três etapas, com uma aprovação                                                                              |

Os hooks, o lint e os testes rodam nos dois. O diagrama acima mostra a Spec Lane.

A Fast Lane também é spec-driven. Ela combina as cinco fases em três etapas e mantém a especificação, o plano e os testes:

```
  BRIEF   SPEC + PLAN      três linhas: mudança, arquivos, verificação  ⏸  você aprova
   │
  MAKE    CODE + TEST      a mudança, os testes, a tela quando for visual
   │
  END     END + DELIVERY   changelog, commit local, resumo curto
```

A mensagem do commit já está no BRIEF, então um ok cobre a mudança e o commit local.

<details>
<summary><strong>O que vai em cada caminho, e como escolher</strong></summary>

**Spec Lane**, mesmo quando a mudança é pequena:

- segurança, performance, dados guardados ou dinheiro
- uma dependência nova ou um contrato público

**Fast Lane**, até 8 arquivos e cerca de 200 linhas:

- um botão, tema, cor, texto, espaçamento ou ícone
- um campo simples de formulário ou uma configuração
- um bug pequeno cuja causa aparece no código

Quando o agente encontra um caso da Spec Lane no meio do trabalho, ou a mudança passa de 8 arquivos, ele para e abre o SPEC.

**Para escolher a Spec Lane você mesmo:**

- Responda `spec` a um BRIEF, e aquela mudança segue por ela.
- Diga "sempre a spec lane", e todo pedido segue por ela até você pedir a Fast Lane de volta. O agente anota no seu `session.md` local, então o time continua com os dois caminhos.

As regras completas: [`fast-lane.md`](src/assets/instructions/templates/fast-lane.md).

</details>

Para cada fase, suas regras e o diagrama dos pontos de parada e dos loops, veja o [Spec-Driven Guide](docs/concepts/SPEC-DRIVEN-GUIDE.md).

### Modo ai-driven

Quando você confia no processo e prefere conferir no fim, escreva `ai-driven` logo depois do prefixo: `feat: ai-driven the three epics below`. Você aprova um pacote com todas as perguntas respondidas, o agente roda CODE, TEST e END de cada épico sem parar, e você lê um relatório final. Para mantê-lo ligado entre ciclos, diga `ai-driven on`: cada ciclo ainda abre com o próprio pacote para aprovar, e `guided` ou `spec-driven` desliga.

<details>
<summary><strong>Como uma execução acontece</strong></summary>

1. **Você aprova um pacote.** Ele traz um SPEC e um PLAN para cada épico, sem pergunta em aberto, com os épicos ordenados pelo que cada um produz e consome. Dez épicos rodam na ordem que essas ligações definem, seja qual for a numeração.
2. **O agente roda CODE, TEST e END de cada épico sem parar.** Cada épico passa pela revisão em contexto limpo e pelas verificações verdes, e termina num commit local num branch `ai-driven/<slug>`.
3. **Você lê um relatório final**: o que foi entregue, os achados da revisão com a resposta a cada um, as escolhas que o agente registrou e o que ele estacionou.

A segurança vem primeiro. Auth, segredos, permissões, dados pessoais ou dinheiro encontrados no CODE sem um SPEC que os previsse, uma dependência nova, uma operação destrutiva ou uma mudança na governança que você não aprovou pelo nome estacionam o épico em vez de virar decisão do agente, assim como os outros impedimentos que o `ai-driven.md` lista. A execução segue com os épicos que não dependem dele. Só a sua mensagem liga o modo. O run termina avançando por fast-forward o seu branch principal até a branch dele, e o push e o release continuam com você. O banner de fase mostra `SDG · ai-driven ·` em todo turno, e uma mensagem enviada no meio de um ciclo vale a partir do próximo. Só o `session.md`, local e fora do git, guarda essa escolha. As regras completas: [`ai-driven.md`](src/assets/instructions/templates/ai-driven.md).

</details>

## Guardrails

O protocolo protege os pontos do ciclo abaixo, para que você não seja quem pega isso na revisão. A maioria é orientação: texto que o modelo lê e segue. Os demais têm uma checagem fora do modelo que recusa, nomeada na última coluna.

<details>
<summary><strong>Os guardrails</strong></summary>

| Guardrail                  | O que evita                                                                                     | Garantido por                                                            |
| :------------------------- | :---------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------- |
| **Prefixo obrigatório**    | Um ciclo adivinhado a partir de um pedido solto. Sem prefixo, o agente pergunta qual é          | orientação                                                               |
| **Mensagem classificada**  | Um recado no meio do ciclo reabrindo ele em silêncio como um ciclo novo                         | orientação                                                               |
| **Assumptions declaradas** | Uma leitura não dita entregue como se fosse o pedido. Onde duas leituras divergem, ele pergunta | orientação                                                               |
| **Gates de SPEC e PLAN**   | Código escrito antes de você concordar com o contrato                                           | orientação                                                               |
| **Form check**             | Código fora dos padrões chegando à revisão                                                      | check de Code Style do `audit` (`.mjs`) e as regras do ESLint            |
| **Trava de escopo**        | A refatoração que ninguém pediu, pegando carona no fix                                          | `check-scope`: recusa num run ai-driven, avisa num ciclo guiado          |
| **Blocker à vista**        | Um contorno inventado em silêncio no lugar de uma pergunta feita em voz alta                    | orientação                                                               |
| **Circuit Breaker**        | O loop: 3 TESTs falhos, 3 erros iguais, ou 3 turnos sem progresso, e então para                 | orientação; um Stop hook pode limitar continuações                       |
| **Gate de commit**         | Um commit que você nunca aprovou, ou um push que ninguém revisou                                | hook `git-guard` e uma permissão `ask`, se configurados                  |
| **Evidência**              | Uma afirmação sobre o seu código feita de memória, não de um arquivo que ele leu                | orientação; o `check-citations` confere que um `file:line` citado existe |

O `init` não liga o `git-guard`, o `check-scope` nem a permissão. A receita está em [`tooling/README.md`](src/assets/tooling/README.md), instalado como `.ai/kit/tooling/README.md`.

</details>

**Evidência** é a que mira direto na alucinação: uma afirmação sobre o seu repositório nasce de um arquivo lido nesta sessão e carrega o `file:line`, ou vai marcada como não verificada. Ausente significa não verificado, e "não conferi" é uma resposta barata e válida.

**O que nada disso faz.** Nenhuma instrução impede um modelo de ser confiante. Os guardrails estreitam onde a confiança causa dano e tornam visivelmente irregular a afirmação sem base. O que barra sozinho é mecânico: os testes, o linter, o comando `audit`, os hooks.

## Usando com outros agentes

O `spec-driven-guide` escreve um único arquivo de governança, o `AGENTS.md`, na raiz do repositório, e qualquer harness que o leia roda o ciclo. [Harnesses](docs/reference/HARNESSES.md) lista os que a documentação oficial confirma, com a condição de cada um.

O Claude Code lê o `AGENTS.md` enquanto não existe um `CLAUDE.md`. Um `CLAUDE.md` seu precisa de uma linha `@AGENTS.md`, no topo por convenção; o `init` avisa quando nenhuma linha diz `@AGENTS.md`.

> **Precisa de uma regra que o kit não traz?** Escreva em `## Decisions` no `.ai/backlog/context.md`, que o agente lê no início de toda sessão e nenhuma instalação sobrescreve. Uma edição dentro de `.ai/kit/` se perde na próxima instalação; uma mudança que vale para todo projeto vai para o repositório do kit.

## Manutenção

O `npx spec-driven-guide` abre um menu cuja opção **Settings** oferece a auditoria de governança, uma atualização que reaplica as escolhas salvas e a limpeza dos arquivos gerados.

Para atualizar, peça ao agente no chat que atualize o spec-driven-guide. Ele roda `npx spec-driven-guide@latest update`, que não escreve nada, mostra o plano a você e só o aplica com `--yes` depois do seu sinal verde; uma versão major espera uma mensagem que a nomeie.

O kit também se mantém atualizado, ligado por padrão. A cada início de sessão o agente roda `check-update.mjs`, que consulta o registry do npm no máximo uma vez por dia e não envia nada do projeto. Uma versão patch ou minor que passou do período de espera é aplicada sozinha entre ciclos, fora de CI, com os arquivos que a instalação escreve já commitados: o `update --auto` roda a auditoria antes e depois e devolve o kit antigo se falhar um check que antes passava; depois o agente propõe um commit `chore:` e espera por você. Qualquer outra versão nova só é avisada, com o motivo da espera. Para manter os avisos sem aplicar, responda não no wizard ou passe `--no-auto-update` com `--quick` ou `--flavor`; `SDG_AUTO_UPDATE=off` desliga a checagem.

<details>
<summary><strong>Se preferir, rode direto pelo CLI</strong></summary>

```bash
npx spec-driven-guide gate       # Mostrar como rodar a barreira: o diff em staged pelo --prompt, um LLM, e o --check
npx spec-driven-guide review     # Apontar o drift entre as regras locais e a fonte
npx spec-driven-guide audit      # Rodar a auditoria de governança; sai com erro em qualquer gap, nunca num aviso
npx spec-driven-guide audit --strict  # A mesma, e uma checagem que pulou também falha (o CI roda assim)
npx spec-driven-guide update     # Mostrar o plano de atualização: versões, o CHANGELOG entre elas, arquivos do kit que saem
npx spec-driven-guide update --yes  # Aplicar esse plano com as escolhas do manifesto, depois rodar a auditoria
npx spec-driven-guide@<version> update --auto  # O que a checagem do início de sessão roda: aplica patch ou minor sozinho e desfaz se a auditoria piorar
npx spec-driven-guide narrative  # Checar só a narrativa do changelog
npx spec-driven-guide@<pin> restore   # Reparar .ai/kit/ para a release que o manifesto fixa
npx spec-driven-guide clear      # Remover o .ai/ e os arquivos de raiz que o CLI escreveu
```

</details>

## Referência

Comece pela [Referência Rápida (CHEATSHEET)](docs/reference/CHEATSHEET.md), com todas as flags do CLI e os gatilhos do agente em uma página só.

<details>
<summary><strong>Índice completo da documentação</strong></summary>

- [Estrutura do Projeto](docs/reference/PROJECT-STRUCTURE.md): cada arquivo gerado, quando o agente o lê e quanto custa carregá-lo
- [Harnesses](docs/reference/HARNESSES.md): os harnesses que leem o `AGENTS.md`, cada um com a sua condição e a sua página oficial
- [Spec-Driven Guide](docs/concepts/SPEC-DRIVEN-GUIDE.md): cada fase, suas regras e o diagrama dos pontos de parada e dos loops
- [Roadmap](docs/ROADMAP.md): os marcos entregues, uma major por vez
- [Changelog](CHANGELOG.md): as releases da major atual, com [o arquivo histórico](docs/CHANGELOG-archive.md) guardando todas as anteriores desde a v0.x
- [Guias de migração](docs/guides/): um por release com breaking change que pede passos manuais
- [Avaliação do revisor](docs/reference/REVIEWER-EVAL.md): como o revisor de contexto limpo foi testado contra defeitos plantados, e quanto custa uma revisão
- [Avaliação da auditoria](docs/reference/AUDIT-EVAL.md): os briefs que auditam o canon contra as cópias, como uma rodada é pontuada, e quando ela vale o custo
- [Pesquisa anti-slop](docs/research/ANTI-SLOP-SURVEY.md): o que existe de orientação e ferramenta publicada contra o slop de IA, o que o kit já aplica disso, e as lacunas que foram para o backlog
- [Créditos e Filosofias](docs/reference/REFERENCES.md): influências do projeto e créditos de pesquisa

</details>

## Faça o seu

<img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/cadija-screen-delivering.webp" alt="Cadija entregando o código pronto numa caixa com selo de aprovado" width="200" height="200" align="right">

Ajuste o guia: clone, faça um fork e altere para atender a sua equipe. Contribuições são bem-vindas.

<br clear="right">

> **Aviso:** Este projeto está em desenvolvimento inicial. Revise e ajuste as regras instaladas aos padrões da sua equipe antes de depender delas.

<p align="center">
  <em>“Evite o complexo, prefira o simples e sofisticado.”</em><br>
  <a href="https://thiagocaja.dev"><strong>thiagocaja.dev</strong></a>
</p>
