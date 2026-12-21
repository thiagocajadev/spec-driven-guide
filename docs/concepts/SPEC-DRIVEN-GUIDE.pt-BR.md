# Spec-Driven Guide: os dois caminhos

[Read in English](SPEC-DRIVEN-GUIDE.md)

Esta página descreve a Spec Lane, o ciclo de cinco fases, depois [a Fast Lane](#a-fast-lane-uma-parada-para-mudanças-de-rotina), e mostra onde o agente para e espera pelo desenvolvedor. É para quem quer saber o que esperar antes de mandar o primeiro pedido.

O agente segue as regras de [`workflow.md`](../../src/assets/instructions/templates/workflow.md), instalado como `.ai/kit/instructions/templates/workflow.md`. Esta página explica essas regras.

## Conceitos fundamentais

| Conceito                         | O que é                                                                                                                                                                                                                                             |
| :------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cycle** (ciclo)                | Uma unidade de trabalho, nomeada no banner pelo prefixo dela (`feat:`, `fix:`, `docs:`, `audit:`, `land:`). Na Spec Lane, o desenvolvedor fecha o ciclo, com as palavras dele ou com `end:`, e a Fast Lane fecha com o próprio commit               |
| **Phase** (fase)                 | Um dos cinco passos de um ciclo: SPEC, PLAN, CODE, TEST, END                                                                                                                                                                                        |
| **Gate** (ponto de parada)       | Um ponto em que o agente para e espera pelo desenvolvedor antes de seguir                                                                                                                                                                           |
| **Wave** (onda)                  | Num ciclo que recebe um pedido amplo, um grupo de tarefas do PLAN que mexem nos mesmos arquivos, fechado com os testes passando                                                                                                                     |
| **Impact map** (mapa de impacto) | `.ai/backlog/impact-map.md`, os arquivos que o plano vai mudar e o que importa cada um, escrito no PLAN                                                                                                                                             |
| **Circuit Breaker** (disjuntor)  | A regra que para o agente depois de três tentativas que falharam, em vez de deixar que ele repita sem fim                                                                                                                                           |
| **Harness**                      | Tudo em volta do modelo: os guias que o orientam antes de agir, as checagens que leem o trabalho depois, e a memória que ele carrega. O SDG é a camada que você leva de uma ferramenta para outra; Claude Code, Codex ou Antigravity é quem executa |

## Como o modelo funciona

O desenvolvedor dá a direção e aprova as decisões. O agente executa: lê o código, propõe uma especificação e um plano, escreve o código e roda os testes.

Na Spec Lane o agente para quatro vezes: na SPEC e no PLAN, para aprovação; no relatório do TEST, em que o desenvolvedor acerta os últimos detalhes; e antes do commit, que o desenvolvedor autoriza.

<p align="center">
  <img src="../img/spec-lane.gif" alt="Cadija leva um feat por uma esteira que passa por SPEC, PLAN, CODE, TEST e END, e espera o sim do Thiago no caminho, até a entrega" width="600">
</p>

O **Spec-Driven Guide (SDG)** mantém o centro do desenvolvimento guiado por especificação: uma especificação combinada antes de o código existir, e um checklist de verificação que diz quando o trabalho terminou.

A especificação é escrita na conversa, do tamanho que o pedido merece. Não há pasta de especificações para manter nem modelo para preencher por causa de um erro de digitação.

**A especificação cresce com a demanda. Os pontos de parada, não.** Um erro de digitação ganha três linhas de SPEC; um domínio novo ganha um contrato, seus estados e seus modos de falha.

A aprovação antes do CODE, a aprovação antes do commit e o checklist de verificação valem em qualquer tamanho. Uma mudança de rotina responde às duas aprovações numa parada só, na [Fast Lane](#a-fast-lane-uma-parada-para-mudanças-de-rotina).

As cinco fases abaixo são a Spec Lane, para funcionalidades novas e mudanças críticas.

**SPEC e PLAN pesam mais.** Na SPEC, o agente afunila o pedido até o que vai virar uma funcionalidade, um sistema ou uma correção. No PLAN, ele transforma esse acordo em tarefas ordenadas.

Sem as duas, o agente preenche as lacunas com a leitura dele, e você só encontra essa leitura na revisão, com o código pronto. Vista numa das duas paradas, uma leitura errada se corrige editando um parágrafo.

Os mesmos dois passos servem fora do código, num processo de negócio ou num plano de produção. O que muda é o que vem depois do plano.

## Como abrir um ciclo

O desenvolvedor escreve para o agente com as próprias palavras. O prefixo é um atalho para quem já sabe qual ciclo quer:

| Como você pede                  | O que você digita                                              | O que volta                                                                                                                                                                                                                                                                            |
| :------------------------------ | :------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ✅ As suas palavras             | o título do quadro conta as tarefas concluídas                 | O agente escolhe o prefixo, mostra a escolha no banner e diz em uma linha como entendeu o pedido, qual caminho segue e por quê. Ele para na SPEC ou no BRIEF, onde você corrige com as suas palavras. Quando duas leituras levariam a trabalhos diferentes, ele faz uma pergunta antes |
| Uma dúvida em aberto            | vale a pena ter um modo escuro?                                | Uma recomendação e a oferta de começar. Nenhum ciclo abre e nenhum arquivo muda                                                                                                                                                                                                        |
| Um caminho pelo nome            | `spec` ou `brief`, e depois o pedido                           | `spec` sempre abre a SPEC. `brief` abre o BRIEF, a não ser que a mudança não caiba na Fast Lane: aí o agente diz o motivo e abre a SPEC                                                                                                                                                |
| Um prefixo                      | `fix:` o login aceita senha vazia                              | O agente escreve a especificação, para pela sua aprovação, e depois planeja, codifica e testa no mesmo ciclo                                                                                                                                                                           |
| Uma especificação escrita à mão | contrato, critérios de aceite e casos de borda, escritos à mão | Funciona bem. O detalhe ajuda, e o agente pode escrever esse detalhe com você                                                                                                                                                                                                          |

O agente deduz o tipo de trabalho, nunca uma permissão: o modo AI-Driven, uma release e um push só começam quando o desenvolvedor pede.

O agente escreve a SPEC com o contexto que já tem do projeto. Onde há risco, dê todo o detalhe que puder. Na primeira parada ele também dá título a uma conversa que você deixou sem nome, [onde o harness permite](../reference/HARNESSES.md#who-can-name-a-conversation).

**A performance também entra pelo ciclo:**

- Um `feat:` nomeia na SPEC o caminho crítico de performance e o orçamento dele.
- Um `fix:` lista a lentidão que encontra no caminho como achados para um ciclo próprio, e a correção continua mínima.
- Para pedir velocidade, suponha que existe um ganho de 10x e mande medir cada hipótese, com os testes passando. O pedido está pronto em [`performance.md`](../../src/assets/skills/performance.md#ambitious-target-measured-gain).

<details>
<summary><strong>A conversa, fase por fase</strong></summary>

<!-- prettier-ignore-start -->

| Fase | | Mensagem |
| :---- | :-: | :------ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | `feat:` entrar com o Google |
| SPEC | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Oi, Thiago! Li o contexto do projeto e escrevi a SPEC: objetivo, contrato e checklist de verificação. Você aprova antes de eu planejar? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | Aprovado, Cadija. Pode planejar. |
| PLAN | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | O plano são três tarefas pequenas, em ordem. Vamos ao código? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | Pode ir. |
| CODE | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Programando tarefa por tarefa, seguindo o plano. |
| TEST | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Checklist conferido, testes e lint passando. Você revisa? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | `end:` revisado, faz o que combinamos. |
| END | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Changelog e backlog atualizados. Posso commitar? ⏸ |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-thiago.webp" alt="Thiago" width="40" height="40"> | Aprovado, pode commitar. |
| | <img src="https://raw.githubusercontent.com/thiagocajadev/spec-driven-guide/main/docs/img/characters/avatar-cadija.webp" alt="Cadija" width="40" height="40"> | Commit feito. Ciclo fechado, até a próxima sessão. |

<!-- prettier-ignore-end -->

</details>

---

## Fase SPEC: o contrato

O agente define o que será construído e por quê, e não escreve código.

1. **Intenção**: o prefixo, digitado ou escolhido pelo agente, leva o ciclo ao arquivo de comando dele, em `.ai/kit/commands/`. Os prefixos são texto comum de mensagem, não comandos de barra, então o mesmo protocolo funciona em qualquer harness.
2. **Objetivo**: uma frase que diz o que será construído e por quê.
3. **Domínio e contratos**: Backend, Frontend ou Fullstack, com as entradas e as saídas. Um `feat:` modela primeiro o domínio e os contratos; um `fix:` faz uma análise de causa raiz que nomeia a camada, o arquivo e a linha em que o contrato quebra.
4. **Checklist de verificação**: até cinco perguntas de sim ou não que decidem se o trabalho terminou.
5. **Suposições e perguntas**: o agente lê o repositório para resolver todo fato que ele pode responder, e declara cada leitura aberta do pedido como uma decisão tomada. Quando duas leituras dariam trabalhos diferentes, ele pergunta: perguntas numeradas, cada uma com a resposta recomendada e o motivo.
6. **Parada para aprovação**: o agente para até o desenvolvedor aprovar.

## Fase PLAN: a estratégia

O agente transforma a SPEC aprovada em tarefas que o desenvolvedor consegue acompanhar.

- **Tarefas** começam com um verbo de ação, e cada uma nomeia o que produz (uma função, um contrato, um schema, um arquivo) e o que consome.
  - As tarefas rodam na ordem dessas ligações, então nenhuma consome o que outra ainda vai produzir.
  - Uma ligação que o plano não consegue nomear é uma lacuna na SPEC, fechada antes da aprovação.
- **Marcas de esforço**: `[S]` pequena, `[M]` média, `[L]` grande. Toda `[L]` se divide em passos numerados (1.1, 1.2).
- **Ondas**, só em pedidos amplos: as tarefas que mexem nos mesmos arquivos ficam juntas, então cada arquivo é editado uma vez, e não uma vez por item. As ondas levam letras (A1, A2, B1), rodam na ordem das dependências, e cada uma termina com o comando de teste passando.
- **Registro na sessão**: o plano vai para `.ai/backlog/session.md`, que é local de cada desenvolvedor. O `tasks.md`, que a equipe compartilha, só muda no END, quando o item do ciclo sai de `## Backlog`, e quando um épico do modo AI-Driven fica parado e vai para lá.
- **Mapa de impacto**: `impact-map.md` lista os arquivos que as tarefas vão mudar, depois o que importa cada um, os testes em risco e o que está seguro.
- **Parada para aprovação**: o agente para até o desenvolvedor aprovar.

## Fase CODE: a execução

O agente segue o plano e nada além dele.

- **Carga de contexto**: `code-style.md` e as skills do domínio em que a tarefa mexe. Os itens Form do Work Checklist dele são o que o TEST confere em cada arquivo alterado, então o código já nasce nesse formato. As versões das linguagens vêm de `.ai/backlog/stack.md`.
- **Só o que está no plano**: nenhuma funcionalidade a mais e nenhum refactor que ninguém pediu.
- **Bloqueio avisado**: um bloqueio é avisado assim que aparece, para que o desenvolvedor, e não o agente, decida como passar por ele.
- **Delegação**: um subagente que assume CODE e TEST recebe a SPEC e o PLAN aprovados como foram escritos, mais os caminhos de que precisa. Ele nunca commita e nunca escreve no backlog. `agent-roles.md` guarda as regras dessa passagem.

## Fase TEST: a verificação

O agente confere o resultado contra a SPEC, e depois para.

- **Checklist**: PASS ou FAIL para cada item do checklist de verificação. Num `fix:`, o caso que reproduz o bug falha antes da correção e passa depois dela.
- **Testes, lint e Form**: os comandos `test` e `lint` declarados em `context.md`, e os itens Form de `code-style.md` em cada arquivo alterado.
- **Circuit Breaker**: a terceira tentativa que falha termina num relatório de falha.
  - Um obstáculo comum, como um teste que falha ou um caminho errado, é diagnosticado e corrigido.
  - Um bloqueio proposital, como uma permissão negada, a recusa de um hook ou uma decisão que a SPEC deixou aberta, é uma parada. O agente pergunta, porque contornar o bloqueio desfaz o motivo de ele existir.
- **Relatório**: o resultado de cada item do checklist com a evidência, mais o estado do lint e do audit, agrupado por onda quando o plano tem ondas. Evidência é o comando rodado e o que ele imprimiu, ou a captura de tela. Um item sem ela é relatado como não verificado.
- **Parada para revisão**: o agente para. O desenvolvedor lê o relatório e manda o ciclo de volta ao CODE ou manda fechar, com as palavras dele ou com `end:`.
  - Uma revisão de contexto limpo roda antes em três casos: a mudança é `[M]` ou `[L]`, mexe com autenticação, dados ou dinheiro, ou deixa o autor em dúvida.
  - Esse segundo leitor recebe a SPEC e o diff, mas não a conversa, e relata em separado a fidelidade à SPEC e a qualidade do código.

## Fase END: a entrega

O END só roda com `end:` ou com um sinal verde explícito.

- **Resumo**: uma frase por tarefa concluída.
- **Changelog**: depende do modo `release` em `context.md`. Em `manual`, uma entrada por tarefa em `## [Unreleased]` no `CHANGELOG.md`, no formato do [Keep a Changelog](https://keepachangelog.com/). Em `derived`, ninguém mexe no `CHANGELOG.md`, porque o CI gera o arquivo com os corpos dos commits.
- **Idioma**: a entrada do changelog e a descrição do commit seguem `language` em `context.md`. Sem essa linha, ficam em inglês.
- **Backlog em dia**: o item do ciclo sai de `## Backlog` no `tasks.md`, se veio da fila. O registro é a entrada do CHANGELOG e o commit.
  - Uma lição que vale guardar vai para `learned.md`, e uma falha com a sua causa, para `troubleshoot.md`.
  - `session.md` e `impact-map.md` voltam ao estado vazio.
- **Commit**: o agente põe no commit só os arquivos que o ciclo mudou, propõe a mensagem e para. Ele nunca faz push.

**Release.** O desenvolvedor decide quando as mudanças acumuladas viram uma versão. Em `derived`, o CI fecha a versão. Em `manual`, o desenvolvedor envia `end: release`:

1. O bump calcula a versão com os commits feitos desde a última tag.
2. O desenvolvedor aprova o commit de release, e o agente cria a tag.
3. O desenvolvedor faz o push e publica, num passo só.

As mudanças que quebram compatibilidade esperam no backlog, para que os usuários migrem uma vez por várias delas.

---

## O fluxo, parada por parada

<details>
<summary>Diagrama das fases, dos pontos de parada e dos loops entre eles</summary>

```mermaid
graph TD
    Trigger((Pedido)) --> SPEC

    subgraph SPEC [1. SPEC: o contrato]
        S1[Intenção] --> S2[Objetivo]
        S2 --> S3[Domínio e contratos]
        S3 --> S4[Checklist de verificação]
        S4 --> S5[Suposições e perguntas]
        S5 --> S6{Você aprova?}
    end

    S6 -- Aprovado --> PLAN
    S6 -- Ajustar --> SPEC

    subgraph PLAN [2. PLAN: a estratégia]
        P1[Tarefas e ordem] --> P2[Esforço e divisões]
        P2 --> P3[Ondas, só em pedidos amplos]
        P3 --> P4[Registro na sessão]
        P4 --> P5[Mapa de impacto]
        P5 --> P6{Você aprova?}
    end

    P6 -- Aprovado --> CODE
    P6 -- Ajustar --> PLAN

    subgraph CODE [3. CODE: a execução]
        C1[Carga de contexto] --> C2[Só o que está no plano]
        C2 --> C3[Bloqueio avisado]
    end

    C3 -- Bloqueio proposital --> Stop((Para e pergunta))
    C3 --> TEST

    subgraph TEST [4. TEST: a verificação]
        T1[Checklist] --> T2[Testes, lint e Form]
        T2 --> T3{Circuit Breaker}
        T3 -- Passou --> T4[Relatório]
        T4 --> T5[Revisão de contexto limpo: M, L, ou autenticação, dados, dinheiro]
    end

    T3 -- Falhou, menos de 3 tentativas --> CODE
    T3 -- Terceira falha --> Stop

    T5 --> Review{Você revisa}
    Review -- Ajustar --> CODE
    Review -- end: --> END

    subgraph END [5. END: a entrega]
        E1[Resumo] --> E2[Changelog conforme o modo de release]
        E2 --> E3[Backlog em dia]
        E3 --> E5[Proposta de commit]
        E5 --> E6{Você aprova o commit?}
    end

    E6 -- Ajustar --> E5
    E6 -- Aprovado --> Done((Pronto))

    style S6 fill:#f96,stroke:#333
    style P6 fill:#f96,stroke:#333
    style T3 fill:#f96,stroke:#333
    style Review fill:#f96,stroke:#333
    style E6 fill:#f96,stroke:#333
    style Stop fill:#f66,stroke:#333
```

</details>

`land:` e `audit:` têm fases próprias e param antes de qualquer código; [a referência rápida](../reference/CHEATSHEET.md#governance-cycles) desenha os dois.

## A Fast Lane: uma parada para mudanças de rotina

Cerca de metade das mudanças num projeto pequeno é rotina: 52% de 636 commits antigos, em sete projetos, cabem no tamanho deste caminho. O agente confere cada `feat:`, `fix:` e `docs:` contra a Fast Lane antes de carregar o protocolo completo.

A Fast Lane também é spec-driven. Ela combina as cinco fases em três passos, e a especificação, o plano e os testes continuam:

```
  BRIEF   SPEC + PLAN      três linhas: mudança, arquivos, verificação  ⏸  você aprova
   │
  MAKE    CODE + TEST      a mudança, os testes, a tela quando é visual
   │
  END     END + DELIVERY   changelog, commit local, relatório curto
```

<details>
<summary><strong>O que entra, o que continua rodando e a saída</strong></summary>

- **O que entra**: um botão, tema, cor, texto, espaçamento, ícone, campo simples de formulário, configuração ou bug pequeno com a causa visível no código, até 8 arquivos e cerca de 200 linhas alteradas, sem contar testes e changelog.
- **O que nunca entra**: segurança, performance, dados guardados ou pessoais, dinheiro, uma dependência nova ou atualizada, um contrato público, um pedido com duas leituras, `land:` e `audit:`.
- **BRIEF, a única parada**: três linhas, a mudança, os arquivos e a verificação com o título do commit. O ok do desenvolvedor aprova a mudança e essa mensagem, nunca um push.
- **MAKE, o que continua rodando**: uma olhada no aplicativo aberto quando a mudança é visual, o lint, os testes e o gate do projeto, mais os hooks e o `check-scope` onde você os ligou. O PLAN, a revisão de contexto limpo e o corpo longo do commit ficam de fora.
- **END, a entrega**: uma linha de changelog quando as releases do projeto são `manual`, o commit local e um relatório de três linhas. O push e a release continuam com o desenvolvedor.
- **A saída**: a mudança para antes do commit e abre a SPEC completa quando precisa de um arquivo que ninguém nomeou, passa do tamanho, mexe com algo crítico ou falha duas vezes nas checagens.
- **Desligada**: quem quer a Spec Lane sempre diz "sempre a spec lane" no chat, e responder `spec` a um BRIEF leva só aquela mudança. A escolha fica em `## Mode`, no `session.md` local, então vale só para aquele desenvolvedor.

</details>

As regras completas: [`fast-lane.md`](../../src/assets/instructions/templates/fast-lane.md).

No Claude Code a lane também se instala sozinha, [como plugin](../README.pt-BR.md). Quando uma mudança não cabe na lane, o agente para e indica `npx spec-driven-guide init`, que instala a Spec Lane.

## O modo AI-Driven: aprovações no começo

O ciclo guiado para quatro vezes. Com `ai-driven` logo depois do prefixo, o desenvolvedor responde a essas paradas antes da execução, num pacote só, e confere o resultado depois dela.

- **Antes da execução**: SPEC e PLAN vão mais fundo, e uma aprovação cobre tudo.
  - Cada épico fecha todas as perguntas que consegue prever, nomeia o que produz e consome, e traz um mapa de impacto como escopo e uma condição de pronto que um comando confere.
  - Os épicos rodam na ordem dessas ligações. Uma peça que vários épicos usam vira um épico de base, que roda primeiro, e um ciclo entre dois épicos se resolve no pacote.
- **Durante a execução**: CODE, TEST e END de cada épico, sem paradas. A revisão de contexto limpo roda em todo épico, as checagens passam antes de cada commit local na branch `ai-driven/<slug>`, e uma escolha que não é óbvia vai para um Decision Log.
- **Quando algo não foi previsto**: um obstáculo comum passa pelo Circuit Breaker.
  - Um passo que precisa de uma decisão fora do pacote deixa o épico parado na hora, sem tentar alternativa. Os épicos que não consomem o que ele produz seguem.
  - Áreas sensíveis que a SPEC não previu, dependências novas, operações destrutivas e mudanças de governança que o desenvolvedor não aprovou pelo nome sempre deixam o épico parado.
- **Depois da execução**: um relatório com o commit, as evidências e os achados de revisão de cada épico, o Decision Log e o que ficou parado.
  - A execução termina avançando a branch principal até a dela, sem commit de merge. É o único merge que o agente faz.
  - O push e a release continuam com o desenvolvedor.
- **Sempre ligado**: diga `ai-driven on` para manter o modo em todo ciclo; `guided` ou `spec-driven` desliga.
  - Cada ciclo ainda abre com o próprio pacote para aprovar.
  - Ligar o modo no meio de um ciclo só vale no seguinte. Desligar vale na hora: uma execução em andamento para no próximo ponto de parada e continua guiada.
  - Só o `## Mode` do `session.md`, que é local e fica fora do git, guarda o modo, e o banner de fase mostra o nome dele em toda mensagem.

As regras completas: [`ai-driven.md`](../../src/assets/instructions/templates/ai-driven.md).

## Guardrails

O protocolo protege estes pontos do ciclo, para que não seja o desenvolvedor a encontrar o problema na revisão. A maioria é orientação, texto que o modelo lê e segue. Os outros têm uma checagem fora do modelo que recusa, nomeada na última coluna.

| Guardrail                     | O que evita                                                                                                                        | Quem garante                                                          |
| :---------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------- |
| **Prefixo nomeado**           | Um ciclo adivinhado em silêncio. Sem prefixo, o banner e uma linha dizem como o agente entendeu, e você corrige na primeira parada | orientação                                                            |
| **Mensagem no meio do ciclo** | Uma mensagem de continuação que reabre o ciclo como se fosse novo, sem aviso                                                       | orientação                                                            |
| **Suposições declaradas**     | Uma leitura não declarada entregue como se fosse o pedido. Quando duas leituras divergem, ele pergunta                             | orientação                                                            |
| **Paradas na SPEC e no PLAN** | Código escrito antes de você concordar com o contrato                                                                              | orientação                                                            |
| **Checagem de Form**          | Código fora dos padrões que chega à revisão                                                                                        | o Code Style do `audit` (`.mjs`) e as regras do ESLint                |
| **Trava de escopo**           | O refactor que ninguém pediu, de carona na correção                                                                                | `check-scope`: recusa numa execução AI-Driven, avisa num ciclo guiado |
| **Bloqueio avisado**          | Um contorno inventado em silêncio, no lugar de uma pergunta em voz alta                                                            | orientação                                                            |
| **Circuit Breaker**           | A repetição sem fim: 3 TESTs que falham, 3 erros idênticos ou 3 turnos sem progresso, e o agente para                              | orientação; um hook Stop pode limitar as continuações                 |
| **Parada no commit**          | Um commit que você não aprovou, ou um push que ninguém revisou                                                                     | o hook `git-guard` e uma permissão `ask`, se configurada              |
| **Evidência**                 | Uma afirmação sobre o seu código feita de memória, e não de um arquivo que ele leu                                                 | orientação; `check-citations` confere se um `file:line` citado existe |

O `init` não liga o `git-guard`, os hooks de commit, o `check-scope` nem a permissão. `npx spec-driven-guide hooks --yes` liga os dois primeiros, e a receita do resto está em [`tooling/README.md`](../../src/assets/tooling/README.md), instalado como `.ai/kit/tooling/README.md`.

A **evidência** responde à alucinação. Uma afirmação sobre o repositório vem de um arquivo lido nesta sessão e traz o `file:line` dele, ou vai marcada como não verificada. "Não conferi" é uma resposta válida.

**O que nada disso faz.** Nenhuma instrução impede um modelo de ter confiança no que diz. As checagens que se sustentam sozinhas são mecânicas: os testes, o linter, o comando `audit` e os hooks.
