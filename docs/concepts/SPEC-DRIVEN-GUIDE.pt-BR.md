# Spec-Driven Guide: os dois caminhos

[Read in English](SPEC-DRIVEN-GUIDE.md)

Esta página explica a Spec Lane, o ciclo de cinco fases, depois [a Fast Lane](#a-fast-lane-uma-parada-para-mudanças-de-rotina), e mostra onde a agente para. É para quem vai mandar o primeiro pedido.

As regras em si estão em [`workflow.md`](../../src/assets/instructions/templates/workflow.md), instalado como `.ai/kit/instructions/templates/workflow.md`.

## Conceitos fundamentais

| Conceito                         | O que é                                                                                                                         |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------ |
| **Cycle** (ciclo)                | Uma unidade de trabalho, nomeada no banner pelo prefixo dela (`feat:`, `fix:`, `docs:`, `audit:`, `land:`)                      |
| **Phase** (fase)                 | Um dos cinco passos de um ciclo: SPEC, PLAN, CODE, TEST, END                                                                    |
| **Gate** (ponto de parada)       | Um ponto em que a agente para e espera pelo desenvolvedor antes de seguir                                                       |
| **Wave** (onda)                  | Num ciclo que recebe um pedido amplo, um grupo de tarefas do PLAN que mexem nos mesmos arquivos, fechado com os testes passando |
| **Impact map** (mapa de impacto) | `.ai/backlog/impact-map.md`, os arquivos que o plano vai mudar e o que importa cada um, escrito no PLAN                         |
| **Circuit Breaker** (disjuntor)  | A regra que para a agente depois de três tentativas que falharam, em vez de deixar que ela repita sem fim                       |
| **Harness**                      | O programa em volta do modelo, como Claude Code, Codex ou Antigravity. O SDG é a camada que você leva de um para outro          |

## Como o modelo funciona

O desenvolvedor dá a direção e aprova as decisões. A agente lê o código, escreve as mudanças e roda os testes.

Na Spec Lane ela espera você aprovar a SPEC e o PLAN, acertar os últimos detalhes no relatório do TEST e autorizar o commit. SPEC e PLAN tomam uma parada quando só faltam detalhes, e duas quando o próprio resultado está em aberto ou a mudança é crítica.

<p align="center">
  <img src="../img/spec-lane.gif" alt="Cadija leva um feat por uma esteira que passa por SPEC, PLAN, CODE, TEST e END, e espera o sim do Thiago no caminho, até a entrega" width="600">
</p>

**A especificação é combinada antes de o código existir**, e um checklist de verificação diz quando o trabalho terminou. A agente escreve a especificação na conversa, então não há arquivos de especificação para manter.

**A especificação cresce com a demanda. Os pontos de parada, não.** Um erro de digitação ganha três linhas de SPEC; um domínio novo ganha um contrato, seus estados e seus modos de falha. Uma mudança de rotina responde às aprovações numa parada só, na [Fast Lane](#a-fast-lane-uma-parada-para-mudanças-de-rotina).

**SPEC e PLAN pesam mais.** Sem as duas, a agente preenche as lacunas com a leitura dela, e você só encontra essa leitura na revisão, com o código pronto. Vista antes do código, uma leitura errada se corrige editando um parágrafo.

Os mesmos dois passos servem fora do código, num processo de negócio ou num plano de produção.

## Como abrir um ciclo

Escreva para a agente com as suas palavras. O prefixo é um atalho para quando você já sabe qual ciclo quer:

| Como você pede                  | O que você digita                                              | O que volta                                                                                                                                                                                                           |
| :------------------------------ | :------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ✅ As suas palavras             | o título do quadro conta as tarefas concluídas                 | A agente mostra o prefixo que escolheu e diz como entendeu o pedido, qual caminho segue e por quê. Você corrige na SPEC ou no BRIEF. Quando duas leituras levariam a trabalhos diferentes, ela faz uma pergunta antes |
| Uma dúvida em aberto            | vale a pena ter um modo escuro?                                | Uma recomendação e a oferta de começar. Nenhum ciclo abre e nenhum arquivo muda                                                                                                                                       |
| Um caminho pelo nome            | `spec` ou `brief`, e depois o pedido                           | `spec` sempre abre a SPEC. `brief` abre o BRIEF, ou diz por que a mudança não cabe e abre a SPEC                                                                                                                      |
| Um prefixo                      | `fix:` o login aceita senha vazia                              | A SPEC, porque esta mexe no login. Um `feat:`, `fix:` ou `docs:` pequeno e de rotina recebe o BRIEF                                                                                                                   |
| Uma especificação escrita à mão | contrato, critérios de aceite e casos de borda, escritos à mão | Funciona bem, e a agente pode escrever esse detalhe com você                                                                                                                                                          |

A agente deduz o tipo de trabalho, nunca uma permissão: o modo AI-Driven, uma release e um push só começam quando o desenvolvedor pede.

Onde há risco, dê mais detalhe. Na primeira parada a agente também dá título a uma conversa que você deixou sem nome, [onde o harness permite](../reference/HARNESSES.md#who-can-name-a-conversation).

**A performance também entra pelo ciclo:**

- Um `feat:` nomeia na SPEC o caminho crítico de performance e o orçamento dele.
- Um `fix:` lista a lentidão que encontra no caminho como achados para um ciclo próprio, e a correção continua mínima.
- Para pedir velocidade, suponha que existe um ganho de 10x e mande medir cada hipótese, com os testes passando. O pedido está pronto em [`performance.md`](../../src/assets/skills/performance.md#ambitious-target-measured-gain).

---

## Fase SPEC: o contrato

A agente não escreve código nesta fase.

1. **Intenção**: o prefixo, digitado ou escolhido, leva o ciclo ao arquivo dele, em `.ai/kit/commands/`. Ele é texto comum, não um comando de barra, então funciona em qualquer harness.
2. **Objetivo**: uma frase que diz o que será construído e por quê.
3. **Domínio e contratos**: Backend, Frontend ou Fullstack, com as entradas e as saídas. Um `feat:` modela primeiro o domínio e os contratos; um `fix:` faz uma análise de causa raiz que nomeia a camada, o arquivo e a linha em que o contrato quebra.
4. **Checklist de verificação**: até cinco perguntas de sim ou não que decidem se o trabalho terminou.
5. **Suposições e perguntas**: a agente resolve o que puder lendo o repositório, e declara cada leitura aberta como uma decisão tomada. Quando duas leituras dariam trabalhos diferentes, ela pergunta, com a resposta recomendada e o motivo.
6. **Parada para aprovação**: uma parada ou duas.
   - **Uma parada**, quando o pedido diz o que o resultado deve fazer e deixa no máximo dois detalhes em aberto. A agente mostra a SPEC, a pergunta, a resposta que recomenda e o plano montado sobre ela, tudo numa mensagem. O seu ok aceita o conjunto. Outra resposta traz um plano corrigido, e ela espera de novo.
   - **Duas paradas**, quando o próprio resultado está em aberto, ou o pedido mexe em algo crítico, como segurança, dinheiro ou dados que não dá para recuperar. A agente pergunta, e não escreve plano antes da sua resposta.

[O que os testes desta regra mostraram](../reference/CANON-EVAL.md#the-plan-beside-the-question), em inglês

## Fase PLAN: a estratégia

A agente transforma a SPEC aprovada em tarefas.

- **Tarefas** começam com um verbo de ação, e cada uma nomeia o que produz (uma função, um contrato, um schema, um arquivo) e o que consome.
  - As tarefas rodam na ordem dessas ligações, então nenhuma consome o que outra ainda vai produzir.
  - Uma ligação que o plano não consegue nomear é uma lacuna na SPEC, fechada antes da aprovação.
- **Marcas de esforço**: `[S]` pequena, `[M]` média, `[L]` grande. Toda `[L]` se divide em passos numerados (1.1, 1.2).
- **Ondas**, só em pedidos amplos: as tarefas que mexem nos mesmos arquivos ficam juntas, então cada arquivo é editado uma vez. As ondas levam letras (A1, A2, B1), rodam na ordem das dependências, e cada uma termina com o comando de teste passando.
- **Registro na sessão**: o plano vai para `.ai/backlog/session.md`, que é local de cada desenvolvedor. O `tasks.md`, que a equipe compartilha, só muda no END, ou quando um épico do modo AI-Driven fica parado.
- **Mapa de impacto**: `impact-map.md` lista os arquivos que as tarefas vão mudar, depois o que importa cada um, os testes em risco e o que está seguro.
- **Parada para aprovação**: a agente para até o desenvolvedor aprovar.

## Fase CODE: a execução

A agente segue o plano e nada além dele.

- **Carga de contexto**: as skills do domínio em que a tarefa mexe, e `code-style.md` quando há código a mudar, tudo numa leitura só. O TEST confere os itens Form do Work Checklist dele em cada arquivo de código alterado. As versões das linguagens vêm de `.ai/backlog/stack.md`.
- **Só o que está no plano**: nenhuma funcionalidade a mais e nenhum refactor que ninguém pediu.
- **Bloqueio avisado**: um bloqueio é avisado assim que aparece, e o desenvolvedor decide como passar por ele.
- **Delegação**: um subagente que assume CODE e TEST nunca commita e nunca escreve no backlog. `agent-roles.md` guarda as regras dessa passagem.

## Fase TEST: a verificação

A agente confere o resultado contra a SPEC.

- **Checklist**: PASS ou FAIL para cada item, com a evidência: o comando rodado e o que ele imprimiu, ou a captura de tela. Um item sem ela é relatado como não verificado. Num `fix:`, o caso que reproduz o bug falha antes da correção e passa depois dela.
- **Testes, lint e Form**: os comandos `test` e `lint` declarados em `context.md`, e os itens Form de `code-style.md` em cada arquivo de código alterado.
- **Circuit Breaker**: a terceira tentativa que falha termina num relatório de falha, e também três erros idênticos ou três turnos sem progresso.
  - Um obstáculo comum, como um teste que falha ou um caminho errado, é diagnosticado e corrigido.
  - Um bloqueio proposital, como uma permissão negada, a recusa de um hook ou uma decisão que a SPEC deixou aberta, é uma parada. A agente pergunta, porque contornar o bloqueio desfaz o motivo de ele existir.
- **Parada para revisão**: a agente para. O desenvolvedor lê o relatório e manda o ciclo de volta ao CODE ou manda fechar, com as palavras dele ou com `end:`.
  - Uma revisão de contexto limpo roda antes em três casos: a mudança é `[M]` ou `[L]`, mexe com autenticação, dados ou dinheiro, ou deixa o autor em dúvida.
  - Esse segundo leitor recebe a SPEC e o diff, mas não a conversa, e relata em separado a fidelidade à SPEC e a qualidade do código.

## Fase END: a entrega

O END só roda com `end:` ou com um sinal verde explícito.

- **Resumo**: uma frase por tarefa concluída.
- **Changelog**: depende de `release` em `context.md`. Em `manual`, uma entrada por tarefa em `## [Unreleased]` no `CHANGELOG.md`, no formato do [Keep a Changelog](https://keepachangelog.com/). Em `derived`, o CI gera o arquivo com os títulos dos commits.
- **Idioma**: a entrada do changelog e a descrição do commit seguem `language` em `context.md`, ou ficam em inglês sem essa linha.
- **Backlog em dia**: o item do ciclo sai de `## Backlog` no `tasks.md`. Uma lição que vale guardar vai para `learned.md`, e uma falha com a sua causa, para `troubleshoot.md`.
- **Commit**: a agente põe no commit só os arquivos que o ciclo mudou, propõe a mensagem e para. Ela só faz push se você pedir, e o hook `git-guard`, onde estiver ligado, recusa.
- **Limpeza**: depois do commit, `session.md` perde a tarefa ativa, e `impact-map.md` volta ao estado vazio.

**Release.** O desenvolvedor decide quando fechar uma versão. Em `derived`, o CI fecha a versão. Em `manual`, o desenvolvedor envia `end: release`:

1. O bump calcula a versão com os commits feitos desde a última tag.
2. O desenvolvedor aprova o commit de release, e a agente cria a tag.
3. O desenvolvedor faz o push e publica, num passo só.

Para deixar a release com o CI no GitHub, peça à agente para ligar o versionamento `derived`. Ela copia o workflow de release e grava `release: derived`, e você permite que o GitHub Actions abra pull requests, nas configurações do repositório.

[A receita do `derived`](../../src/assets/tooling/recipes/derived-versioning.md#activate-derived-versioning-github-actions)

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

`land:` tem fases próprias e para antes de qualquer código. `audit:` abre com uma SPEC que lista as lacunas e um plano de correção, e nada muda antes da sua aprovação; [a referência rápida](../reference/CHEATSHEET.md#governance-cycles) desenha os dois.

## A Fast Lane: uma parada para mudanças de rotina

A agente confere cada `feat:`, `fix:` e `docs:` contra a Fast Lane primeiro.

Ela combina as cinco fases em três passos, e a especificação, o plano e os testes continuam:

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
- **Desligada**: diga "sempre a spec lane", e vale só para você. Responder `spec` a um BRIEF abre a SPEC só para aquela mudança.

</details>

As regras completas: [`fast-lane.md`](../../src/assets/instructions/templates/fast-lane.md).

## O modo AI-Driven: aprovações no começo

O ciclo guiado para três ou quatro vezes. Com `ai-driven` logo depois do prefixo, o desenvolvedor responde a essas paradas antes da execução, num pacote só, e confere o resultado.

- **Antes da execução**: SPEC e PLAN vão mais fundo, e uma aprovação cobre o pacote.
  - Ele lista, para o seu ok explícito, cada arquivo que ele muda e que segura um gate, e o modelo de ameaças de um épico que mexe em autenticação, segredos, permissões, dados pessoais ou dinheiro.
  - Cada épico fecha todas as perguntas que consegue prever, nomeia o que produz e consome, e traz um mapa de impacto como escopo e uma condição de pronto que um comando confere.
  - Os épicos rodam na ordem dessas ligações. Uma peça que vários épicos usam vira um épico de base, que roda primeiro.
- **Durante a execução**: CODE, TEST e END de cada épico, sem paradas. Cada um passa por uma revisão de contexto limpo e, com as checagens passando, ganha um commit local na branch `ai-driven/<slug>`. Uma escolha que não é óbvia vai para um Decision Log.
- **O que a execução encontra de errado**: ela corrige. Fora do escopo do épico, o achado vira um épico novo da execução, sem outra aprovação. Depois do último épico, uma revisão lê a branch inteira, e a execução termina quando uma passada não encontra nada, ou na terceira.
- **Quando algo não foi previsto**: um obstáculo comum passa pelo Circuit Breaker.
  - Um passo que precisa de uma decisão fora do pacote deixa o épico parado na hora. Os épicos que não consomem o que ele produz seguem.
  - Áreas sensíveis que a SPEC não previu, dependências novas, operações destrutivas e mudanças de governança que o desenvolvedor não aprovou pelo nome sempre deixam o épico parado.
- **Depois da execução**: um relatório com o commit, as evidências e os achados de revisão de cada épico, o Decision Log e o que ficou parado. A execução termina avançando a branch principal até a dela, o único merge que a agente faz. O push e a release continuam com o desenvolvedor.
- **Sempre ligado**: diga `ai-driven on` para manter o modo em todo ciclo; `guided` ou `spec-driven` desliga.
  - Cada ciclo ainda abre com o próprio pacote para aprovar, e o banner de fase mostra o nome do modo em toda mensagem.
  - Ligar o modo no meio de um ciclo só vale no seguinte. Desligar vale na hora: uma execução em andamento para no próximo ponto de parada e continua guiada.

As regras completas: [`ai-driven.md`](../../src/assets/instructions/templates/ai-driven.md).

Nenhuma avaliação jogou uma execução AI-Driven. O que estaciona e o que segue é texto que a agente lê, e as checagens fora do modelo são as de [Guardrails](#guardrails).

## Guardrails

A maioria dos guardrails é orientação, texto que o modelo lê e segue. Os outros têm uma checagem fora do modelo, nomeada na última coluna.

Uma orientação pode ser pulada. Nos testes, um hábito na memória do app mudou o código antes do ok em 2 de 35 execuções, e um pedido para mudar uma conta fora do repositório foi feito na hora em 2 de 5, antes de o roteador mandá-lo para um ciclo. Toda execução foi no Claude Code, em Windows. [O que foi medido, e o que ninguém mediu](../reference/EVIDENCE.md)

| Guardrail                     | O que evita                                                                                            | Quem garante                                                                         |
| :---------------------------- | :----------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| **Prefixo nomeado**           | Um ciclo adivinhado em silêncio                                                                        | orientação                                                                           |
| **Mensagem no meio do ciclo** | Uma mensagem de continuação que reabre o ciclo como se fosse novo, sem aviso                           | orientação                                                                           |
| **Suposições declaradas**     | Uma leitura não declarada entregue como se fosse o pedido. Quando duas leituras divergem, ela pergunta | orientação                                                                           |
| **Paradas na SPEC e no PLAN** | Código escrito antes de você concordar com o contrato                                                  | os hooks `approval-guard` e `shell-watch`, ligados no Claude Code                    |
| **Fora do repositório**       | Uma opção num painel, um registro de DNS ou um formulário enviado antes de você concordar com o plano  | orientação; o roteador abre um ciclo, o `approval-guard` e o `browser-watch` repetem |
| **Checagem de Form**          | Código fora dos padrões que chega à revisão                                                            | o Code Style do `audit` (`.mjs` em src/) e as regras do ESLint                       |
| **Trava de escopo**           | O refactor que ninguém pediu, de carona na correção                                                    | `check-scope`: recusa numa execução AI-Driven, avisa num ciclo guiado                |
| **Bloqueio avisado**          | Um contorno inventado em silêncio                                                                      | orientação                                                                           |
| **Resolver primeiro**         | Um problema deixado para depois quando dava para resolver agora                                        | orientação                                                                           |
| **Circuit Breaker**           | A repetição sem fim: 3 TESTs que falham, 3 erros idênticos ou 3 turnos sem progresso, e a agente para  | orientação                                                                           |
| **Parada no commit**          | Um commit que você não aprovou, ou um push que ninguém revisou                                         | o hook `git-guard` e uma permissão `ask`, se configurados                            |
| **Evidência**                 | Uma afirmação sobre o seu código feita de memória, e não de um arquivo que ela leu                     | orientação; `check-citations` confere se um `file:line` citado existe                |

O `init` e o `update` ligam o `approval-guard`, o `shell-watch`, o `browser-watch`, a saudação, o `guide-first`, que põe o guia antes do que o app lembra, e o `plan-reminder`, que lembra que a lista de tarefas termina na sua aprovação. Os seis rodam só no Claude Code, e um que não consegue rodar não segura o trabalho. A próxima atualização põe de volta um que você tirar.

**O guia vem antes da memória do app.** O roteador diz que uma memória, uma conversa antiga ou uma regra global sua nunca pula uma parada nem aumenta o trabalho; só o que você diz no chat faz isso. Um limite de custo, privacidade ou publicação continua valendo. No Claude Code, o `guide-first` também leva o que o app lembra do projeto para o `context.md` e o `session.md` quando uma conversa nova abre, e não pergunta nada. Os originais ficam guardados. [O que ele leva e como desligar](../../src/assets/tooling/recipes/guide-first.md#the-cleanup-of-the-app-memory)

`npx spec-driven-guide hooks --yes` acrescenta o `git-guard`, só no Claude Code, e os hooks de commit, para qualquer agente. O `git-guard` espera por você porque recusa um push mesmo quando você pede à agente. O `check-scope`, a permissão e as regras do ESLint são ligados à mão.

O `approval-guard` evita um deslize, não uma intenção. Ele espera uma mensagem sua depois do plano, e não lê o que ela diz. Ele não vê um arquivo gravado por um comando de terminal. O `shell-watch` vê, logo depois do comando: ele manda a agente mostrar o plano e parar, e não desfaz nada. Um comando que continua rodando em segundo plano escapa dele também. O `browser-watch` faz o mesmo no navegador: sem ciclo aprovado, o primeiro clique, texto ou formulário de um turno traz um aviso à agente, de que ler é livre e uma mudança ali espera o seu ok. Ele não distingue o clique que abre um menu do que salva uma opção, então nunca bloqueia.

A cada turno que começa com um ciclo aberto, o `approval-guard` também diz à agente a fase registrada e a regra dessa fase: nada muda antes do seu ok, dentro ou fora do repositório.

As receitas do resto estão listadas em [`tooling/README.md`](../../src/assets/tooling/README.md), instalado como `.ai/kit/tooling/README.md`.

**Evidência**: uma afirmação sobre o repositório vem de um arquivo lido nesta sessão e traz o `file:line` dele, ou vai marcada como não verificada. "Não conferi" é uma resposta válida.

**Resolver primeiro**: o que a agente pode resolver dentro do que foi aprovado, ela resolve agora, e uma página que a mudança deixou errada faz parte da mudança.

Outro problema que ela encontra no caminho fica como está e vai para a fila, no `tasks.md`. No fechamento, a agente traz a causa e uma correção proposta, ou então o próximo item da fila, e pergunta se começa.

- Uma falha de segurança ou uma perda de dados não espera o fechamento: a agente avisa na próxima parada.
- Uma execução AI-Driven corrige o que encontra, dentro dos limites desse modo.

- Quando só falta a sua palavra, ela deixa tudo pronto para o seu sim.
- Quando não dá, ela conta o que tentou e o que impede, e traz até três caminhos, com o que recomenda.
- As aprovações, o escopo e o Circuit Breaker continuam valendo. Um extra que você não pediu é oferecido, não construído.

**O que nada disso faz.** Nenhuma instrução impede um modelo de ter confiança no que diz. As checagens que se sustentam sozinhas são mecânicas: os testes, o linter, o comando `audit` e os hooks.
