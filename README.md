# Propostas SKA — sistema web

Gerador de propostas comerciais + CRM (clientes, contatos, licenças, atividades, e-mails e automações).
Página estática (HTML/JS), dados no Supabase com login obrigatório (RLS). Publicado em https://jsilveira1.github.io/crm/

| Arquivo | O que é |
|---|---|
| `index.html` | estrutura das telas |
| `estilo.css` | visual (layout 2.0: menu lateral, gaveta, celular/tablet) |
| `app.js` | regras do sistema: proposta, clientes, licenças, agenda, renovações, produtos |
| `emails.js` | aba E-mails: modelos, lista automática "Para enviar", composição (Outlook) |
| `layout.js` | casca da interface: menu, trilha de camadas, busca global (Ctrl+K), ficha lateral, painel de Automações |
| `config.js` | URL do Supabase e chave *publishable* (pública por natureza; a proteção vem do login + RLS) |
| `libs/` | supabase-js, pizzip, docxtemplater (não editar) |
| `servidor-local.ps1` | servidor de teste no seu PC (sem instalar nada) |
| `.vscode/` | tarefas e F5 do VS Code |

Este repositório **não contém dados de clientes** nem o modelo Word da proposta (ficam no banco, acessíveis só com login).

---

## Como rodar no VS Code

### 1. Uma vez só
1. **VS Code** já está instalado. Instale também o **Git para Windows** (https://git-scm.com/download/win, opções padrão) — sem ele o VS Code não faz commit/push.
2. Abra a pasta do sistema: **File → Open Folder…** → `OneDrive\CRM Pessoal\web`
   (abra a pasta `web`, não a `CRM Pessoal`: a `web` é o repositório e é onde ficam as tarefas do VS Code).
3. Se o VS Code perguntar *"Do you trust the authors…"*, clique **Yes, I trust**.
4. Se ele sugerir extensões, pode instalar ou ignorar — nenhuma é obrigatória.
5. No primeiro commit/push o VS Code pede para entrar no GitHub (abre o navegador) — use a conta dona do repositório `Jsilveira1/crm`.

### 2. Rodar e testar no seu computador
- **F5** → sobe o servidor local e abre o CRM no Edge em `http://localhost:5500` (com depurador: dá para pôr ponto de parada no `app.js`).
  - No seletor de execução (ícone ▷ à esquerda) há também *"CRM no Chrome"* e *"CRM no celular (layout 375px)"*.
- Sem depurador: **Terminal → Run Task… → CRM: servidor local** e abra `http://localhost:5500` no navegador.
- Faça login com o seu usuário normal: o teste local usa **o mesmo banco** do sistema publicado (cuidado ao excluir/alterar dados).
- Depois de mudar um arquivo, só recarregue a página (o servidor local não usa cache).
- Para ver como fica no celular/tablet: no Edge, **F12 → ícone de celular (Ctrl+Shift+M)** e escolha o aparelho.
- Para parar o servidor: clique no terminal da tarefa e **Ctrl+C** (ou no ícone de lixeira do terminal).

> "Esqueci a senha" testado em `localhost` só funciona se `http://localhost:5500` estiver em
> Supabase → Authentication → URL Configuration → *Redirect URLs*. O login normal funciona sem isso.

### 3. Publicar (GitHub Pages)
1. Ícone **Source Control** (Ctrl+Shift+G) → confira os arquivos alterados (clique em cada um para ver a diferença).
2. Escreva a mensagem (ex.: `layout 2.0`) → **Commit** → **Sync Changes** (push).
3. Em 1–2 minutos o GitHub Pages atualiza `https://jsilveira1.github.io/crm/`. Se o navegador mostrar a versão antiga, **Ctrl+F5**.
   - Sempre que mudar `app.js`, `emails.js`, `layout.js` ou `estilo.css`, troque o número `?v=...` no `index.html` (os 5 lugares) — é isso que força os celulares a baixarem a versão nova.
4. **Nunca** coloque no repositório planilhas, backups `.json`, `.sql`, `.docx` ou a chave *secret/service_role* — o `.gitignore` já bloqueia os tipos comuns.

---

## Interface (layout 2.0 — 01/12/2026)

- **PC**: menu lateral agrupado (Painel · Vendas · Relacionamento · Catálogo · Sistema) com contadores; a seta « recolhe o menu para ícones.
- **Tablet**: trilho de ícones; passe o mouse ou toque na seta para abrir o menu por cima.
- **Celular**: barra inferior (Agenda · Clientes · **+ Proposta** · E-mails · Mais), listas viram cartões, ficha em tela cheia, ações secundárias da proposta no botão ⋯.
- **Camadas**: a trilha no topo mostra onde você está (ex.: *Relacionamento › Clientes › Metalúrgica X › Licenças*). A ficha do cliente abre como painel lateral por cima da tela atual; **Esc**, a seta **←** ou o **Voltar do celular** fecham a camada e você volta exatamente onde estava.
- **Busca global**: **Ctrl+K** (ou `/`) — clientes por nome/CNPJ/cidade/código CRM/contato, propostas por número e ações ("Novo cliente", "Ir para Renovações"...). Um CNPJ de 14 dígitos que não está cadastrado oferece cadastrar pela Receita.
- **+ Novo** (topo): proposta, cliente, e-mail, produto.
- **Agenda**: seções recolhíveis (o sistema lembra quais você fechou), com contagem.
- **E-mails e automações**: segmentos *Para enviar · Escrever · Automações · Modelos*. Em **Automações** cada regra tem liga/desliga, prazo (N dias) e dias para o retorno na agenda — salva na hora. O sistema continua **sem enviar nada sozinho**.
- Links diretos: `…/crm/#clientes`, `#renovacoes`, `#emails` etc. abrem direto na aba (útil como favorito no celular).
