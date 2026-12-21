# UI states and copy

> Opened from `ui-ux.md` when a task designs states or writes interface text. `writing-soul.md` owns the voice; this file owns the keys, the templates and the Portuguese specifics.

A state has a stable key, `<component>.<state>`. The same key names the test, the translation and the line in review, so a state designed in one place is not forgotten in another.

## State keys

| Component    | Keys                                                                                                                        |
| :----------- | :-------------------------------------------------------------------------------------------------------------------------- |
| Page         | `page.loading`, `page.error`, `page.forbidden`, `page.notFound`, `page.offline`                                             |
| List, table  | `list.loading`, `list.empty` (first use), `list.noResults` (filtered), `list.error`, `list.partial`, `list.stale`           |
| Field        | `field.idle`, `field.focus`, `field.invalid`, `field.disabled` (with a reason), `field.readOnly`                            |
| Form         | `form.dirty`, `form.submitting`, `form.submitError`, `form.success`, `form.dirtyGuard` (leaving with unsaved changes)       |
| Action       | `action.idle`, `action.pending`, `action.success`, `action.error`, `action.disabled` (with a reason), `action.undo`         |
| Setting      | `setting.on`, `setting.off`, `setting.pending`, `setting.failed` (rolled back), `setting.locked` (with a reason)            |
| Disclosure   | `section.collapsed`, `section.expanded`, `section.hasError` (opens by itself)                                               |
| Upload       | `upload.idle`, `upload.dragOver`, `upload.progress`, `upload.error`, `upload.done`                                          |
| Dialog       | `dialog.open`, `dialog.confirming`, `dialog.error` (the dialog stays open)                                                  |
| Saved status | `status.saving`, `status.saved`, `status.stale`, `status.conflict` (show the difference, never overwrite), `status.offline` |

- Every container has at least loading, empty, ready and error.
- Feedback goes to the nearest place: the object itself, then the page, then a toast. A dialog only when the person must decide now.
- Live regions announce politely and never move focus.
- For each key the change touches there is a capture or a test. A key with neither is unverified, and the report says so.

## Templates, English

| Key                | Template                                                                                                   |
| :----------------- | :--------------------------------------------------------------------------------------------------------- |
| `list.empty`       | "No [things] yet", one sentence on what a [thing] is for, action "Add [thing]"                             |
| `list.noResults`   | `No [things] match "[query]"`, action "Clear filters"                                                      |
| `list.error`       | "We couldn't load your [things].", action "Try again"                                                      |
| `field.invalid`    | The fix: "Enter an email like name@example.com", "Use at least 12 characters". Never "Invalid input"       |
| `action.disabled`  | "[Requirement] to use this": "Turn on Sync to use this", "Add an API key first"                            |
| `setting.failed`   | "Couldn't change [setting]. It's still [state]. Try again."                                                |
| `action.undo`      | "[Thing] deleted.", action "Undo"                                                                          |
| `form.submitError` | "[N] fields need attention.", then focus the first                                                         |
| `page.forbidden`   | "You don't have access to [place]. Ask [owner] for access."                                                |
| Confirm deletion   | Title "Delete [name]?", text with what is lost and whether it can be undone, "Cancel" and "Delete [thing]" |

## Writing interface text in pt-BR

- **Buttons and menus use the infinitive**: "Salvar alterações", "Adicionar chave". Neither "Salve" nor "Salvamento".
- **"Você", and only when needed.** `Nenhum resultado para "x"` reads better than "Você não tem resultados".
- **Sentence case**: "Configurações avançadas", not "Configurações Avançadas".
- **One gerund for progress** ("Salvando…") and no chains ("estaremos enviando").
- **Text runs 20 to 30 percent longer than English.** Size buttons, tabs and table headers for the Portuguese string.
- **Accents and ç everywhere**, test fixtures and toasts included, and check that the display font has them.
- **Formats through `Intl` with `pt-BR`**: `15/12/2026`, 24-hour time, `R$ 1.234,56`.
- **Terms the reader uses in English stay in English** (token, log, API, dashboard). The rest takes the word the reader would say.
- **Verbs**: Salvar, Cancelar, Excluir (not "Deletar"), Remover (from a list; the thing still exists), Editar, Adicionar, Criar, Enviar, Copiar, Baixar, Entrar, Sair, Tentar de novo, Desfazer, Concluir, Voltar, Continuar, Fechar, Ativar, Desativar.

| Key                | Template                                                                                                      |
| :----------------- | :------------------------------------------------------------------------------------------------------------ |
| `list.empty`       | "Nenhum [item] ainda", one sentence on what an [item] is for, action "Adicionar [item]"                       |
| `list.noResults`   | `Nenhum [item] corresponde a "[busca]"`, action "Limpar filtros"                                              |
| `list.error`       | "Não foi possível carregar [os itens].", action "Tentar de novo"                                              |
| `field.invalid`    | The fix: "Digite um e-mail como nome@exemplo.com", "Use pelo menos 12 caracteres"                             |
| `action.disabled`  | "[Requisito] para usar esta opção": "Ative a sincronização para usar esta opção"                              |
| `setting.failed`   | "Não foi possível alterar [configuração]. Ela continua [estado]. Tente de novo."                              |
| `action.undo`      | "[Item] excluído.", action "Desfazer"                                                                         |
| `form.submitError` | "[N] campos precisam de atenção.", then focus the first                                                       |
| `page.forbidden`   | "Você não tem acesso a [lugar]. Peça acesso a [responsável]."                                                 |
| Confirm deletion   | Title "Excluir [nome]?", text with what is lost and whether it can be undone, "Cancelar" and "Excluir [item]" |

## Before shipping the text

- A newcomer can act on the sentence without asking anyone.
- The same concept has the same word on every screen, in the toast and in the error.
- No error blames the person, and no sentence is there only to sound friendly.
- Declining is as easy to find as accepting, and no consent comes checked.
