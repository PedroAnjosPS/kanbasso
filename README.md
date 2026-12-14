<div align="center">

<img src="./assets/kanbasso-logo.png" width="96" height="96" alt="Mascote do Kanbasso" />

# Kanbasso

**Organize suas tarefas sem perder a cabeça!**

Aplicação Kanban **100% frontend**, rápida, responsiva e sem dependência de servidor, banco de dados ou serviços pagos — com múltiplos projetos, categorias personalizadas, salvamento automático local e backups padronizados em JSON.

<p>
  <a href="https://pedroanjosps.github.io/kanbasso/">
    <img src="https://img.shields.io/badge/Acessar%20Kanbasso%20Online-7c3aed?style=for-the-badge&logo=githubpages&logoColor=white" alt="Acessar Kanbasso Online" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white" alt="HTML5" />
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white" alt="CSS3" />
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=0f172a" alt="JavaScript" />
  <img src="https://img.shields.io/badge/LocalStorage-7c3aed?style=flat-square&logoColor=white" alt="LocalStorage" />
  <img src="https://img.shields.io/badge/File%20System%20Access%20API-2563eb?style=flat-square&logoColor=white" alt="File System Access API" />
</p>

</div>

---

## 🔗 Acesso online

👉 **[https://pedroanjosps.github.io/kanbasso/](https://pedroanjosps.github.io/kanbasso/)**

---

## ✨ Funcionalidades

### 👤 Usuário local (sem login ou conta)
- No primeiro acesso, pede apenas o seu nome e salva localmente no navegador.
- Exibe saudação personalizada conforme o horário do dia e permite editar o nome quando quiser.

### 📂 Múltiplos projetos independentes
- Crie, edite (nome, descrição e cor), **arquive/restaure** e exclua projetos com confirmação.
- Cada projeto possui seu próprio quadro Kanban, estatísticas e barra de progresso.

### 📋 Quadro Kanban completo
- **3 colunas de fluxo:** *A fazer*, *Em andamento* e *Concluído*.
- **Drag-and-drop** fluido entre colunas e reordenação vertical, além de botões rápidos `←` / `→` nos cartões.
- **4 níveis de prioridade:** *Baixa*, *Média*, *Alta* e *Urgente* (com destaque visual).
- **Categorias personalizadas:** crie, renomeie, altere a cor e exclua categorias livremente.
- **Detalhes das tarefas:** descrição, data de vencimento (com alerta de atraso) e checklist de subtarefas com barra de progresso.
- **Busca e filtros:** pesquise por texto (`/`), filtre por prioridade, categoria personalizada ou somente tarefas atrasadas.
- **Indicadores em tempo real:** total de tarefas, em andamento, concluídas, urgentes, atrasadas e percentual de conclusão.
- **Atalhos de teclado:** `N` para nova tarefa, `/` para buscar, `Esc` para fechar modais e duplo clique no cartão para editar.

### 🎨 Interface e experiência
- Identidade visual própria em **roxo e azul** com mascote original do Kanbasso.
- **Tema escuro e tema claro** salvos automaticamente.
- Indicador de **salvamento automático** no topo, toasts de feedback e modal de confirmação antes de exclusões ou substituições de dados.
- Layout responsivo com menu lateral recolhível em telas menores.

---

## 💾 Armazenamento, Backup JSON e Pasta Centralizadora

Todos os dados (usuário, projetos, categorias, tarefas e tema) são salvos automaticamente no **`localStorage`** do navegador.

### Padrão dos arquivos exportados
Todos os backups seguem automaticamente o formato:

```text
kanbasso_nomeusuario_YYYYMMDD_HHMMSS.json
```

Exemplo:

```text
kanbasso_pedro_20261214_114400.json
```

- Nome normalizado automaticamente para **letras minúsculas**, sem acentos, sem espaços e sem caracteres especiais (apenas letras, números e `_`).
- Evita sobrescrever backups anteriores gerando novos carimbos de data/hora (e sufixo incremental caso duas exportações ocorram no mesmo segundo).

### Pasta centralizadora (File System Access API)
1. Clique em **Pasta centralizadora** na barra lateral.
2. Clique em **Selecionar pasta** e escolha um diretório do seu computador.
3. A partir daí, o botão **Exportar JSON** salva o arquivo diretamente nessa pasta e o modal lista os arquivos `.json` encontrados lá para restauração com 1 clique.
4. Em navegadores sem suporte à File System Access API (ou ao abrir o arquivo direto via `file://`), o Kanbasso oferece automaticamente o **download convencional** e a **seleção manual** de arquivos JSON.

### Importação segura
Antes de substituir os dados existentes, o Kanbasso valida toda a estrutura do JSON e solicita confirmação. Se o arquivo estiver inválido ou corrompido, a importação é cancelada e **seus dados atuais permanecem intactos**.

---

## 📁 Estrutura do projeto

```text
kanbasso/
├── assets/
│   ├── kanbasso-logo.png  # Mascote / logo oficial do Kanbasso
│   └── favicon.png        # Ícone da aba do navegador (favicon)
├── index.html             # Estrutura da aplicação e modais
├── styles.css             # Identidade visual roxo + azul, temas escuro/claro e responsividade
├── storage.js             # LocalStorage, migração, normalização de nomes, validação JSON e File System Access API
├── app.js                 # Lógica da interface, projetos, categorias, drag-and-drop e filtros
└── README.md              # Documentação do projeto
```

---

## 🚀 Como executar localmente

O projeto não utiliza frameworks, bundlers nem dependências externas:

1. Clone o repositório:
   ```bash
   git clone https://github.com/PedroAnjosPS/kanbasso.git
   ```
2. Abra o arquivo `index.html` diretamente no navegador **ou** utilize a extensão **Live Server** no VS Code (recomendado para habilitar a **File System Access API** em `localhost`).

---

## ⚠️ Limitações de uma aplicação exclusivamente frontend

Por não depender de servidor nem banco de dados externo:
- **Dados vinculados ao navegador/dispositivo:** o `localStorage` não sincroniza automaticamente entre computadores ou navegadores diferentes — use a exportação/importação JSON para levar seus quadros para outro dispositivo.
- **Limpeza do navegador:** limpar os dados do site/cache no navegador remove o `localStorage`; recomenda-se manter backups periódicos em JSON na pasta centralizadora.
- **Suporte à Pasta Centralizadora:** a *File System Access API* funciona atualmente em navegadores baseados em Chromium (Chrome, Edge, Brave, Opera) sobre **HTTPS** (como GitHub Pages) ou **localhost**. Em Firefox, Safari ou protocolo `file://`, o Kanbasso opera automaticamente no modo de download e upload manual de JSON.
- **Uso individual:** não há autenticação nem colaboração simultânea em tempo real entre vários usuários.
