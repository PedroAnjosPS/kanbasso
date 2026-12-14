(() => {
  'use strict';

  const store = window.KanbassoStorage;
  if (!store) return;

  const COLUMNS = store.VALID_COLUMNS; // ['todo', 'in-progress', 'done']

  const PRIORITY_LABELS = {
    urgent: 'Urgente',
    high: 'Alta',
    medium: 'Média',
    low: 'Baixa',
  };

  // Estado em memória
  let state = store.loadState();
  let draftSubtasks = [];
  let draggedTaskId = null;
  let selectedProjectColor = store.PROJECT_COLORS[0];
  let centralDirHandle = null;
  let confirmCallback = null;

  // Referências DOM
  const dom = {
    html: document.documentElement,
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebar-backdrop'),
    btnOpenSidebar: document.getElementById('btn-open-sidebar'),
    btnCloseSidebar: document.getElementById('btn-close-sidebar'),

    // Usuário
    userAvatar: document.getElementById('user-avatar'),
    userGreeting: document.getElementById('user-greeting'),
    userNameDisplay: document.getElementById('user-name-display'),
    btnEditUser: document.getElementById('btn-edit-user'),

    // Projetos sidebar & topbar
    btnNewProject: document.getElementById('btn-new-project'),
    projectList: document.getElementById('project-list'),
    archivedWrap: document.getElementById('archived-wrap'),
    btnToggleArchived: document.getElementById('btn-toggle-archived'),
    archivedToggleLabel: document.getElementById('archived-toggle-label'),
    archivedProjectList: document.getElementById('archived-project-list'),
    activeProjectDot: document.getElementById('active-project-dot'),
    activeProjectName: document.getElementById('active-project-name'),
    activeProjectDesc: document.getElementById('active-project-desc'),
    activeProjectArchivedBadge: document.getElementById('active-project-archived-badge'),
    btnEditProject: document.getElementById('btn-edit-project'),
    btnArchiveProject: document.getElementById('btn-archive-project'),
    btnDeleteProject: document.getElementById('btn-delete-project'),

    // Sidebar footer & topbar actions
    btnManageCategories: document.getElementById('btn-manage-categories'),
    btnOpenFolderModal: document.getElementById('btn-open-folder-modal'),
    sidebarFolderLabel: document.getElementById('sidebar-folder-label'),
    autosaveText: document.getElementById('autosave-text'),
    btnExport: document.getElementById('btn-export'),
    inputImport: document.getElementById('input-import'),
    btnTheme: document.getElementById('btn-theme'),
    btnNewTask: document.getElementById('btn-new-task'),

    // Estatísticas & filtros
    statTotal: document.getElementById('stat-total'),
    statProgress: document.getElementById('stat-progress'),
    statDone: document.getElementById('stat-done'),
    statUrgent: document.getElementById('stat-urgent'),
    statOverdue: document.getElementById('stat-overdue'),
    statsCount: document.getElementById('stats-count'),
    statsPercent: document.getElementById('stats-percent'),
    progressBar: document.getElementById('progress-bar'),
    progressFill: document.getElementById('progress-fill'),
    searchInput: document.getElementById('search-input'),
    filterPriority: document.getElementById('filter-priority'),
    filterCategory: document.getElementById('filter-category'),
    filterOverdue: document.getElementById('filter-overdue'),
    btnClearFilters: document.getElementById('btn-clear-filters'),

    // Modal Usuário
    userModal: document.getElementById('user-modal'),
    userModalTitle: document.getElementById('user-modal-title'),
    userModalSubtitle: document.getElementById('user-modal-subtitle'),
    userForm: document.getElementById('user-form'),
    userNameInput: document.getElementById('user-name-input'),
    btnCloseUserModal: document.getElementById('btn-close-user-modal'),
    btnCancelUserModal: document.getElementById('btn-cancel-user-modal'),

    // Modal Projeto
    projectModal: document.getElementById('project-modal'),
    projectModalTitle: document.getElementById('project-modal-title'),
    projectForm: document.getElementById('project-form'),
    projectIdInput: document.getElementById('project-id-input'),
    projectNameInput: document.getElementById('project-name-input'),
    projectDescInput: document.getElementById('project-desc-input'),
    projectColorSwatches: document.getElementById('project-color-swatches'),
    btnCloseProjectModal: document.getElementById('btn-close-project-modal'),
    btnCancelProjectModal: document.getElementById('btn-cancel-project-modal'),

    // Modal Tarefa
    taskModal: document.getElementById('task-modal'),
    modalTitle: document.getElementById('modal-title'),
    taskForm: document.getElementById('task-form'),
    inputId: document.getElementById('task-id'),
    inputTitle: document.getElementById('task-title'),
    inputDesc: document.getElementById('task-desc'),
    inputColumn: document.getElementById('task-column'),
    inputPriority: document.getElementById('task-priority'),
    inputCategory: document.getElementById('task-category'),
    inputDue: document.getElementById('task-due'),
    subtaskInput: document.getElementById('subtask-input'),
    btnAddSubtask: document.getElementById('btn-add-subtask'),
    subtaskList: document.getElementById('subtask-list'),
    btnDeleteTask: document.getElementById('btn-delete-task'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    btnCancelModal: document.getElementById('btn-cancel-modal'),

    // Modal Categorias
    categoryModal: document.getElementById('category-modal'),
    categoryForm: document.getElementById('category-form'),
    categoryNameInput: document.getElementById('category-name-input'),
    categoryColorInput: document.getElementById('category-color-input'),
    categoryManagerList: document.getElementById('category-manager-list'),
    btnCloseCategoryModal: document.getElementById('btn-close-category-modal'),
    btnDoneCategoryModal: document.getElementById('btn-done-category-modal'),

    // Modal Pasta Centralizadora
    folderModal: document.getElementById('folder-modal'),
    folderStatusTitle: document.getElementById('folder-status-title'),
    folderStatusDesc: document.getElementById('folder-status-desc'),
    btnPickFolder: document.getElementById('btn-pick-folder'),
    btnSaveToFolder: document.getElementById('btn-save-to-folder'),
    btnDisconnectFolder: document.getElementById('btn-disconnect-folder'),
    backupFilenamePreview: document.getElementById('backup-filename-preview'),
    folderFilesSection: document.getElementById('folder-files-section'),
    btnRefreshFolderFiles: document.getElementById('btn-refresh-folder-files'),
    folderFileList: document.getElementById('folder-file-list'),
    btnManualDownload: document.getElementById('btn-manual-download'),
    btnManualImport: document.getElementById('btn-manual-import'),
    btnCloseFolderModal: document.getElementById('btn-close-folder-modal'),
    btnDoneFolderModal: document.getElementById('btn-done-folder-modal'),

    // Modal Confirmação
    confirmModal: document.getElementById('confirm-modal'),
    confirmTitle: document.getElementById('confirm-title'),
    confirmMessage: document.getElementById('confirm-message'),
    btnCloseConfirm: document.getElementById('btn-close-confirm'),
    btnConfirmCancel: document.getElementById('btn-confirm-cancel'),
    btnConfirmOk: document.getElementById('btn-confirm-ok'),

    toastContainer: document.getElementById('toast-container'),
  };

  // =========================================================================
  // Utilitários
  // =========================================================================

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
  }

  function formatDate(dateStr) {
    if (!dateStr) return null;
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return null;
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  }

  function getTodayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function isOverdue(dateStr, column) {
    if (!dateStr || column === 'done') return false;
    return dateStr < getTodayIso();
  }

  function getTimeGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Bom dia,';
    if (hour < 18) return 'Boa tarde,';
    return 'Boa noite,';
  }

  function getInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function showToast(message, isError = false) {
    const toast = document.createElement('div');
    toast.className = `toast ${isError ? 'toast-error' : ''}`;
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(() => toast.remove(), 200);
    }, 2800);
  }

  function persistState() {
    const res = store.saveState(state);
    if (res.ok) {
      const timeStr = res.savedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      dom.autosaveText.textContent = `Salvo às ${timeStr}`;
    } else {
      dom.autosaveText.textContent = 'Erro ao salvar localmente';
      showToast('Não foi possível salvar no LocalStorage.', true);
    }
  }

  function getActiveProject() {
    let proj = state.projects.find((p) => p.id === state.activeProjectId);
    if (!proj) {
      proj = state.projects.find((p) => !p.archived) || state.projects[0];
      if (proj) state.activeProjectId = proj.id;
    }
    return proj;
  }

  function getActiveProjectTasks() {
    const proj = getActiveProject();
    if (!proj) return [];
    return state.tasks.filter((t) => t.projectId === proj.id);
  }

  function getCategoryById(id) {
    return state.categories.find((c) => c.id === id) || state.categories[0] || { id: 'cat_geral', name: 'Geral', color: '#7c3aed' };
  }

  function isAnyModalOpen() {
    return [
      dom.userModal,
      dom.projectModal,
      dom.taskModal,
      dom.categoryModal,
      dom.folderModal,
      dom.confirmModal,
    ].some((m) => !m.hidden);
  }

  // =========================================================================
  // Modal de Confirmação Reutilizável
  // =========================================================================

  function openConfirm({ title, message, confirmLabel = 'Confirmar', onConfirm }) {
    dom.confirmTitle.textContent = title;
    dom.confirmMessage.textContent = message;
    dom.btnConfirmOk.textContent = confirmLabel;
    confirmCallback = onConfirm;
    dom.confirmModal.hidden = false;
    dom.btnConfirmOk.focus();
  }

  function closeConfirm() {
    dom.confirmModal.hidden = true;
    confirmCallback = null;
  }

  // =========================================================================
  // Tema & Sidebar Mobile
  // =========================================================================

  function applyTheme(theme) {
    const normalized = theme === 'light' ? 'light' : 'dark';
    dom.html.setAttribute('data-theme', normalized);
    state.settings.theme = normalized;
  }

  function toggleTheme() {
    const next = state.settings.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    persistState();
    showToast(`Tema ${next === 'dark' ? 'escuro' : 'claro'} ativado`);
  }

  function openMobileSidebar() {
    dom.sidebar.classList.add('open');
    dom.sidebarBackdrop.hidden = false;
  }

  function closeMobileSidebar() {
    dom.sidebar.classList.remove('open');
    dom.sidebarBackdrop.hidden = true;
  }

  // =========================================================================
  // Usuário Local (Sem autenticação)
  // =========================================================================

  function renderUser() {
    const name = state.user?.name?.trim();
    if (name) {
      dom.userGreeting.textContent = getTimeGreeting();
      dom.userNameDisplay.textContent = name;
      dom.userAvatar.textContent = getInitials(name);
    } else {
      dom.userGreeting.textContent = 'Olá!';
      dom.userNameDisplay.textContent = 'Definir seu nome';
      dom.userAvatar.textContent = '?';
    }
    dom.backupFilenamePreview.textContent = store.buildBackupFilename(state.user?.name, new Date(), false);
  }

  function openUserModal(isFirstRun = false) {
    dom.userModalTitle.textContent = isFirstRun ? 'Bem-vindo ao Kanbasso!' : 'Editar seu nome';
    dom.userModalSubtitle.textContent = isFirstRun
      ? 'Organize suas tarefas sem perder a cabeça! Tudo fica salvo localmente — diga apenas como prefere ser chamado.'
      : 'Atualize seu nome para personalizar a saudação e os arquivos de backup JSON.';
    dom.userNameInput.value = state.user?.name || '';
    dom.btnCancelUserModal.hidden = isFirstRun;
    dom.btnCloseUserModal.hidden = isFirstRun;
    dom.userModal.hidden = false;
    setTimeout(() => dom.userNameInput.focus(), 30);
  }

  function closeUserModal() {
    dom.userModal.hidden = true;
  }

  function handleUserSubmit(e) {
    e.preventDefault();
    const clean = dom.userNameInput.value.trim().slice(0, 40);
    if (!clean) return;
    state.user.name = clean;
    state.user.updatedAt = new Date().toISOString();
    persistState();
    renderUser();
    closeUserModal();
    showToast(`Tudo pronto, ${clean}!`);
  }

  // =========================================================================
  // Gestão de Projetos (Criar, Editar, Arquivar, Excluir)
  // =========================================================================

  function renderProjectList() {
    const activeProjects = state.projects.filter((p) => !p.archived);
    const archivedProjects = state.projects.filter((p) => p.archived);

    const buildProjectLi = (proj) => {
      const count = state.tasks.filter((t) => t.projectId === proj.id).length;
      const isCurrent = proj.id === state.activeProjectId;
      return `
        <li>
          <button type="button" class="project-item ${isCurrent ? 'active' : ''}" data-select-project="${escapeHtml(proj.id)}">
            <span class="project-item-left">
              <span class="project-color-dot" style="background:${escapeHtml(proj.color)}"></span>
              <span class="project-item-name">${escapeHtml(proj.name)}</span>
            </span>
            <span class="project-item-count">${count}</span>
          </button>
        </li>`;
    };

    dom.projectList.innerHTML = activeProjects.length
      ? activeProjects.map(buildProjectLi).join('')
      : `<li class="field-hint" style="padding:6px 4px;">Nenhum projeto ativo.</li>`;

    if (archivedProjects.length > 0) {
      dom.archivedWrap.hidden = false;
      dom.archivedToggleLabel.textContent = `Arquivados (${archivedProjects.length})`;
      dom.archivedProjectList.innerHTML = archivedProjects.map(buildProjectLi).join('');
    } else {
      dom.archivedWrap.hidden = true;
      dom.archivedProjectList.innerHTML = '';
    }

    document.querySelectorAll('[data-select-project]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeProjectId = btn.dataset.selectProject;
        persistState();
        resetFilters(false);
        renderAll();
        closeMobileSidebar();
      });
    });

    // Atualiza cabeçalho do projeto ativo
    const active = getActiveProject();
    if (active) {
      dom.activeProjectDot.style.background = active.color;
      dom.activeProjectName.textContent = active.name;
      dom.activeProjectDesc.textContent = active.description || 'Quadro Kanban independente.';
      dom.activeProjectArchivedBadge.hidden = !active.archived;
      dom.btnArchiveProject.title = active.archived ? 'Restaurar projeto arquivado' : 'Arquivar projeto';
    }
  }

  function renderProjectSwatches() {
    dom.projectColorSwatches.innerHTML = store.PROJECT_COLORS.map(
      (color) => `
        <button
          type="button"
          class="swatch-btn ${color === selectedProjectColor ? 'selected' : ''}"
          style="background:${color}"
          data-swatch="${color}"
          aria-label="Cor ${color}"
        ></button>`
    ).join('');

    dom.projectColorSwatches.querySelectorAll('[data-swatch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedProjectColor = btn.dataset.swatch;
        renderProjectSwatches();
      });
    });
  }

  function openProjectModal(projectToEdit = null) {
    dom.projectForm.reset();
    if (projectToEdit) {
      dom.projectModalTitle.textContent = 'Editar Projeto';
      dom.projectIdInput.value = projectToEdit.id;
      dom.projectNameInput.value = projectToEdit.name;
      dom.projectDescInput.value = projectToEdit.description || '';
      selectedProjectColor = projectToEdit.color || store.PROJECT_COLORS[0];
    } else {
      dom.projectModalTitle.textContent = 'Novo Projeto';
      dom.projectIdInput.value = '';
      selectedProjectColor = store.PROJECT_COLORS[state.projects.length % store.PROJECT_COLORS.length];
    }
    renderProjectSwatches();
    dom.projectModal.hidden = false;
    setTimeout(() => dom.projectNameInput.focus(), 20);
  }

  function closeProjectModal() {
    dom.projectModal.hidden = true;
  }

  function handleProjectSubmit(e) {
    e.preventDefault();
    const name = dom.projectNameInput.value.trim().slice(0, 60);
    if (!name) return;

    const description = dom.projectDescInput.value.trim().slice(0, 180);
    const id = dom.projectIdInput.value;
    const now = new Date().toISOString();

    if (id) {
      const proj = state.projects.find((p) => p.id === id);
      if (proj) {
        proj.name = name;
        proj.description = description;
        proj.color = selectedProjectColor;
        proj.updatedAt = now;
        showToast(`Projeto "${name}" atualizado`);
      }
    } else {
      const newProj = {
        id: store.generateId('proj'),
        name,
        description,
        color: selectedProjectColor,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      state.projects.push(newProj);
      state.activeProjectId = newProj.id;
      showToast(`Projeto "${name}" criado`);
    }

    persistState();
    renderAll();
    closeProjectModal();
    closeMobileSidebar();
  }

  function toggleArchiveActiveProject() {
    const active = getActiveProject();
    if (!active) return;

    const willArchive = !active.archived;
    active.archived = willArchive;
    active.updatedAt = new Date().toISOString();

    if (willArchive) {
      const anotherActive = state.projects.find((p) => !p.archived);
      if (anotherActive) {
        state.activeProjectId = anotherActive.id;
      }
      showToast(`Projeto "${active.name}" arquivado`);
    } else {
      showToast(`Projeto "${active.name}" restaurado`);
    }

    persistState();
    renderAll();
  }

  function confirmDeleteActiveProject() {
    const active = getActiveProject();
    if (!active) return;
    const taskCount = state.tasks.filter((t) => t.projectId === active.id).length;

    openConfirm({
      title: 'Excluir projeto',
      message: `Deseja excluir o projeto "${active.name}"? ${
        taskCount > 0 ? `Ele possui ${taskCount} tarefa(s) que também serão removidas.` : 'Esta ação não pode ser desfeita.'
      }`,
      confirmLabel: 'Excluir projeto',
      onConfirm: () => {
        state.projects = state.projects.filter((p) => p.id !== active.id);
        state.tasks = state.tasks.filter((t) => t.projectId !== active.id);

        // Nunca deixa o usuário sem projeto
        if (state.projects.length === 0) {
          const now = new Date().toISOString();
          const fallback = {
            id: store.generateId('proj'),
            name: 'Projeto Principal',
            description: 'Novo quadro pronto para suas tarefas.',
            color: '#7c3aed',
            archived: false,
            createdAt: now,
            updatedAt: now,
          };
          state.projects.push(fallback);
          state.activeProjectId = fallback.id;
        } else {
          state.activeProjectId = (state.projects.find((p) => !p.archived) || state.projects[0]).id;
        }

        persistState();
        renderAll();
        showToast(`Projeto "${active.name}" excluído`);
      },
    });
  }

  // =========================================================================
  // Categorias Personalizadas
  // =========================================================================

  function renderCategorySelects() {
    const currentFilter = dom.filterCategory.value || 'all';
    dom.filterCategory.innerHTML = [
      `<option value="all">Todas categorias</option>`,
      ...state.categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`),
    ].join('');

    if ([...dom.filterCategory.options].some((o) => o.value === currentFilter)) {
      dom.filterCategory.value = currentFilter;
    }

    const currentTaskCat = dom.inputCategory.value;
    dom.inputCategory.innerHTML = state.categories
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
      .join('');

    if (currentTaskCat && state.categories.some((c) => c.id === currentTaskCat)) {
      dom.inputCategory.value = currentTaskCat;
    }
  }

  function renderCategoryManager() {
    dom.categoryManagerList.innerHTML = '';

    state.categories.forEach((cat) => {
      const usageCount = state.tasks.filter((t) => t.categoryId === cat.id).length;
      const li = document.createElement('li');
      li.className = 'category-row';
      li.innerHTML = `
        <input type="color" value="${escapeHtml(cat.color)}" aria-label="Cor de ${escapeHtml(cat.name)}" />
        <input type="text" value="${escapeHtml(cat.name)}" maxlength="28" aria-label="Nome da categoria" />
        <span class="field-hint" title="Tarefas usando esta categoria">${usageCount}</span>
        <button type="button" class="btn-mini-icon danger" title="Excluir categoria" aria-label="Excluir categoria">&times;</button>
      `;

      const colorInput = li.querySelector('input[type="color"]');
      const nameInput = li.querySelector('input[type="text"]');
      const deleteBtn = li.querySelector('button');

      colorInput.addEventListener('change', () => {
        cat.color = colorInput.value;
        persistState();
        renderBoard();
      });

      nameInput.addEventListener('change', () => {
        const nextName = nameInput.value.trim().slice(0, 28);
        if (!nextName) {
          nameInput.value = cat.name;
          return;
        }
        cat.name = nextName;
        persistState();
        renderCategorySelects();
        renderBoard();
        showToast('Categoria atualizada');
      });

      deleteBtn.addEventListener('click', () => {
        if (state.categories.length <= 1) {
          showToast('É necessário manter pelo menos uma categoria.', true);
          return;
        }
        openConfirm({
          title: 'Excluir categoria',
          message: `Excluir a categoria "${cat.name}"? ${
            usageCount > 0 ? `As ${usageCount} tarefa(s) vinculadas serão movidas para outra categoria.` : ''
          }`,
          confirmLabel: 'Excluir',
          onConfirm: () => {
            state.categories = state.categories.filter((c) => c.id !== cat.id);
            const fallbackId = state.categories[0].id;
            state.tasks.forEach((t) => {
              if (t.categoryId === cat.id) t.categoryId = fallbackId;
            });
            persistState();
            renderCategorySelects();
            renderCategoryManager();
            renderBoard();
            showToast(`Categoria "${cat.name}" removida`);
          },
        });
      });

      dom.categoryManagerList.appendChild(li);
    });
  }

  function openCategoryModal() {
    dom.categoryNameInput.value = '';
    renderCategoryManager();
    dom.categoryModal.hidden = false;
    setTimeout(() => dom.categoryNameInput.focus(), 20);
  }

  function closeCategoryModal() {
    dom.categoryModal.hidden = true;
  }

  function handleAddCategory(e) {
    e.preventDefault();
    const name = dom.categoryNameInput.value.trim().slice(0, 28);
    if (!name) return;

    const duplicate = state.categories.some((c) => c.name.toLowerCase() === name.toLowerCase());
    if (duplicate) {
      showToast('Já existe uma categoria com esse nome.', true);
      return;
    }

    state.categories.push({
      id: store.generateId('cat'),
      name,
      color: dom.categoryColorInput.value || '#7c3aed',
    });

    dom.categoryNameInput.value = '';
    persistState();
    renderCategorySelects();
    renderCategoryManager();
    showToast(`Categoria "${name}" criada`);
  }

  // =========================================================================
  // Quadro Kanban, Estatísticas e Filtros
  // =========================================================================

  function hasActiveFilters() {
    return (
      dom.searchInput.value.trim() !== '' ||
      dom.filterPriority.value !== 'all' ||
      dom.filterCategory.value !== 'all' ||
      dom.filterOverdue.checked
    );
  }

  function resetFilters(rerender = true) {
    dom.searchInput.value = '';
    dom.filterPriority.value = 'all';
    dom.filterCategory.value = 'all';
    dom.filterOverdue.checked = false;
    if (rerender) renderBoard();
  }

  function getFilteredTasks() {
    const projectTasks = getActiveProjectTasks();
    const query = dom.searchInput.value.trim().toLowerCase();
    const prio = dom.filterPriority.value;
    const catId = dom.filterCategory.value;
    const onlyOverdue = dom.filterOverdue.checked;

    return projectTasks.filter((task) => {
      if (prio !== 'all' && task.priority !== prio) return false;
      if (catId !== 'all' && task.categoryId !== catId) return false;
      if (onlyOverdue && !isOverdue(task.dueDate, task.column)) return false;
      if (query) {
        const cat = getCategoryById(task.categoryId);
        const haystack = `${task.title} ${task.description} ${cat.name}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }

  function updateStats() {
    const projectTasks = getActiveProjectTasks();
    const total = projectTasks.length;
    const inProgress = projectTasks.filter((t) => t.column === 'in-progress').length;
    const done = projectTasks.filter((t) => t.column === 'done').length;
    const urgent = projectTasks.filter((t) => t.priority === 'urgent' && t.column !== 'done').length;
    const overdue = projectTasks.filter((t) => isOverdue(t.dueDate, t.column)).length;
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;

    dom.statTotal.textContent = String(total);
    dom.statProgress.textContent = String(inProgress);
    dom.statDone.textContent = String(done);
    dom.statUrgent.textContent = String(urgent);
    dom.statOverdue.textContent = String(overdue);

    dom.statsCount.textContent = `${total} ${total === 1 ? 'tarefa' : 'tarefas'}`;
    dom.statsPercent.textContent = `${percent}% concluído`;
    dom.progressFill.style.width = `${percent}%`;
    dom.progressBar.setAttribute('aria-valuenow', String(percent));
  }

  function createCardElement(task) {
    const card = document.createElement('article');
    card.className = `card ${task.priority === 'urgent' && task.column !== 'done' ? 'card-urgent' : ''}`;
    card.draggable = true;
    card.dataset.id = task.id;

    const colIndex = COLUMNS.indexOf(task.column);
    const canMoveLeft = colIndex > 0;
    const canMoveRight = colIndex < COLUMNS.length - 1;

    const category = getCategoryById(task.categoryId);
    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    const doneSubtasks = subtasks.filter((s) => s.done).length;
    const subtaskPct = subtasks.length ? Math.round((doneSubtasks / subtasks.length) * 100) : 0;

    const formattedDue = formatDate(task.dueDate);
    const overdue = isOverdue(task.dueDate, task.column);

    card.innerHTML = `
      <div class="card-top">
        <div class="badges">
          <span class="badge badge-${escapeHtml(task.priority)}">${PRIORITY_LABELS[task.priority] || 'Média'}</span>
          <span class="badge badge-cat">
            <span class="cat-dot" style="background:${escapeHtml(category.color)}"></span>
            ${escapeHtml(category.name)}
          </span>
        </div>
        <div class="card-actions">
          <button type="button" class="card-icon-btn edit" title="Editar tarefa" aria-label="Editar tarefa">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button type="button" class="card-icon-btn delete" title="Excluir tarefa" aria-label="Excluir tarefa">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6M14 11v6"/>
            </svg>
          </button>
        </div>
      </div>

      <h4 class="card-title">${escapeHtml(task.title)}</h4>
      ${task.description ? `<p class="card-desc">${escapeHtml(task.description)}</p>` : ''}

      ${
        subtasks.length > 0
          ? `
          <div class="card-subtasks" title="Checklist: ${doneSubtasks} de ${subtasks.length}">
            <span>${doneSubtasks}/${subtasks.length}</span>
            <div class="subtask-bar">
              <div class="subtask-bar-fill" style="width: ${subtaskPct}%"></div>
            </div>
          </div>`
          : ''
      }

      <div class="card-footer">
        <span class="due-date ${overdue ? 'overdue' : ''}">
          ${
            formattedDue
              ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                   <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                   <line x1="16" y1="2" x2="16" y2="6"/>
                   <line x1="8" y1="2" x2="8" y2="6"/>
                   <line x1="3" y1="10" x2="21" y2="10"/>
                 </svg>
                 ${escapeHtml(formattedDue)}${overdue ? ' · Atrasada' : ''}`
              : 'Sem prazo'
          }
        </span>

        <div class="quick-move">
          ${canMoveLeft ? `<button type="button" data-move="-1" title="Mover para coluna anterior">&larr;</button>` : ''}
          ${canMoveRight ? `<button type="button" data-move="1" title="Mover para próxima coluna">&rarr;</button>` : ''}
        </div>
      </div>
    `;

    card.querySelector('.edit').addEventListener('click', (e) => {
      e.stopPropagation();
      openTaskModalForEdit(task.id);
    });

    card.querySelector('.delete').addEventListener('click', (e) => {
      e.stopPropagation();
      confirmDeleteTask(task.id);
    });

    card.addEventListener('dblclick', () => openTaskModalForEdit(task.id));

    card.querySelectorAll('[data-move]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nextCol = COLUMNS[colIndex + Number(btn.dataset.move)];
        if (nextCol) moveTaskToColumn(task.id, nextCol);
      });
    });

    card.addEventListener('dragstart', (e) => {
      draggedTaskId = task.id;
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', task.id);
    });

    card.addEventListener('dragend', () => {
      draggedTaskId = null;
      card.classList.remove('dragging');
      document.querySelectorAll('.card-list.drag-over').forEach((el) => el.classList.remove('drag-over'));
    });

    return card;
  }

  function renderBoard() {
    const visible = getFilteredTasks();
    dom.btnClearFilters.hidden = !hasActiveFilters();

    COLUMNS.forEach((col) => {
      const listEl = document.querySelector(`[data-dropzone="${col}"]`);
      const countEl = document.querySelector(`[data-count="${col}"]`);
      const colTasks = visible.filter((t) => t.column === col);

      countEl.textContent = String(colTasks.length);
      listEl.innerHTML = '';

      if (colTasks.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = hasActiveFilters()
          ? 'Nenhuma tarefa corresponde aos filtros.'
          : 'Arraste uma tarefa para cá ou clique em +';
        listEl.appendChild(empty);
      } else {
        colTasks.forEach((task) => listEl.appendChild(createCardElement(task)));
      }
    });

    updateStats();
  }

  // =========================================================================
  // Drag and Drop (Preservado e adaptado para 3 colunas / projeto ativo)
  // =========================================================================

  function getDragAfterElement(container, y) {
    const cards = [...container.querySelectorAll('.card:not(.dragging)')];
    return cards.reduce(
      (closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closest.offset) {
          return { offset, element: child };
        }
        return closest;
      },
      { offset: Number.NEGATIVE_INFINITY, element: null }
    ).element;
  }

  function setupDropzones() {
    document.querySelectorAll('[data-dropzone]').forEach((zone) => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        zone.classList.add('drag-over');
      });

      zone.addEventListener('dragleave', (e) => {
        if (!zone.contains(e.relatedTarget)) {
          zone.classList.remove('drag-over');
        }
      });

      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        const taskId = draggedTaskId || e.dataTransfer.getData('text/plain');
        if (!taskId) return;

        const targetColumn = zone.dataset.dropzone;
        const afterEl = getDragAfterElement(zone, e.clientY);
        const beforeTaskId = afterEl ? afterEl.dataset.id : null;
        moveTaskToColumn(taskId, targetColumn, beforeTaskId);
      });
    });
  }

  function moveTaskToColumn(taskId, targetColumn, beforeTaskId = null) {
    const idx = state.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;

    const [task] = state.tasks.splice(idx, 1);
    task.column = targetColumn;

    if (beforeTaskId) {
      const targetIdx = state.tasks.findIndex((t) => t.id === beforeTaskId);
      if (targetIdx !== -1) {
        state.tasks.splice(targetIdx, 0, task);
      } else {
        state.tasks.push(task);
      }
    } else {
      state.tasks.push(task);
    }

    persistState();
    renderBoard();
  }

  // =========================================================================
  // Modal de Tarefas (CRUD + Confirmação de Exclusão)
  // =========================================================================

  function renderDraftSubtasks() {
    dom.subtaskList.innerHTML = '';
    draftSubtasks.forEach((st) => {
      const li = document.createElement('li');
      li.className = `subtask-item ${st.done ? 'done' : ''}`;
      li.innerHTML = `
        <label>
          <input type="checkbox" ${st.done ? 'checked' : ''} />
          <span>${escapeHtml(st.text)}</span>
        </label>
        <button type="button" class="subtask-remove" aria-label="Remover item">&times;</button>
      `;

      li.querySelector('input').addEventListener('change', (e) => {
        st.done = e.target.checked;
        li.classList.toggle('done', st.done);
      });

      li.querySelector('.subtask-remove').addEventListener('click', () => {
        draftSubtasks = draftSubtasks.filter((item) => item.id !== st.id);
        renderDraftSubtasks();
      });

      dom.subtaskList.appendChild(li);
    });
  }

  function addDraftSubtask() {
    const text = dom.subtaskInput.value.trim();
    if (!text) return;
    draftSubtasks.push({ id: store.generateId('sub'), text: text.slice(0, 80), done: false });
    dom.subtaskInput.value = '';
    renderDraftSubtasks();
    dom.subtaskInput.focus();
  }

  function openTaskModalForCreate(defaultColumn = 'todo') {
    dom.modalTitle.textContent = 'Nova Tarefa';
    dom.taskForm.reset();
    renderCategorySelects();
    dom.inputId.value = '';
    dom.inputColumn.value = defaultColumn;
    dom.inputPriority.value = 'medium';
    dom.inputCategory.value = state.categories[0]?.id || '';
    draftSubtasks = [];
    renderDraftSubtasks();
    dom.btnDeleteTask.hidden = true;
    dom.taskModal.hidden = false;
    setTimeout(() => dom.inputTitle.focus(), 20);
  }

  function openTaskModalForEdit(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    dom.modalTitle.textContent = 'Editar Tarefa';
    renderCategorySelects();
    dom.inputId.value = task.id;
    dom.inputTitle.value = task.title;
    dom.inputDesc.value = task.description || '';
    dom.inputColumn.value = task.column;
    dom.inputPriority.value = task.priority;
    dom.inputCategory.value = getCategoryById(task.categoryId).id;
    dom.inputDue.value = task.dueDate || '';
    draftSubtasks = (task.subtasks || []).map((s) => ({ ...s }));
    renderDraftSubtasks();

    dom.btnDeleteTask.hidden = false;
    dom.taskModal.hidden = false;
    setTimeout(() => dom.inputTitle.focus(), 20);
  }

  function closeTaskModal() {
    dom.taskModal.hidden = true;
  }

  function handleTaskSubmit(e) {
    e.preventDefault();
    const title = dom.inputTitle.value.trim();
    if (!title) return;

    const activeProj = getActiveProject();
    if (!activeProj) return;

    const existingId = dom.inputId.value;
    const payload = {
      title: title.slice(0, 100),
      description: dom.inputDesc.value.trim().slice(0, 500),
      column: dom.inputColumn.value,
      priority: dom.inputPriority.value,
      categoryId: dom.inputCategory.value || state.categories[0]?.id,
      dueDate: dom.inputDue.value,
      subtasks: draftSubtasks.map((s) => ({ ...s })),
    };

    if (existingId) {
      const idx = state.tasks.findIndex((t) => t.id === existingId);
      if (idx !== -1) {
        state.tasks[idx] = { ...state.tasks[idx], ...payload };
        showToast('Tarefa atualizada');
      }
    } else {
      state.tasks.unshift({
        id: store.generateId('task'),
        projectId: activeProj.id,
        ...payload,
        createdAt: Date.now(),
      });
      showToast('Tarefa criada');
    }

    persistState();
    renderProjectList();
    renderBoard();
    closeTaskModal();
  }

  function confirmDeleteTask(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    openConfirm({
      title: 'Excluir tarefa',
      message: `Tem certeza que deseja excluir a tarefa "${task.title}"?`,
      confirmLabel: 'Excluir',
      onConfirm: () => {
        state.tasks = state.tasks.filter((t) => t.id !== taskId);
        persistState();
        renderProjectList();
        renderBoard();
        closeTaskModal();
        showToast(`Tarefa "${task.title}" excluída`);
      },
    });
  }

  // =========================================================================
  // Exportação, Importação Validada & Pasta Centralizadora
  // =========================================================================

  function updateSidebarFolderLabel() {
    dom.sidebarFolderLabel.textContent = centralDirHandle
      ? `Pasta: ${centralDirHandle.name}`
      : 'Pasta centralizadora';
  }

  async function refreshFolderModalUI() {
    const supported = store.isFileSystemApiSupported();
    dom.backupFilenamePreview.textContent = store.buildBackupFilename(state.user?.name, new Date(), false);

    if (!supported) {
      dom.folderStatusTitle.textContent = 'Pasta direta indisponível neste navegador/contexto';
      dom.folderStatusDesc.textContent =
        'A File System Access API funciona em Chrome/Edge sobre HTTPS ou localhost. Use os botões de download e importação manual abaixo — o padrão de arquivo continua idêntico.';
      dom.btnPickFolder.hidden = true;
      dom.btnSaveToFolder.hidden = true;
      dom.btnDisconnectFolder.hidden = true;
      dom.folderFilesSection.hidden = true;
      return;
    }

    dom.btnPickFolder.hidden = false;

    if (!centralDirHandle) {
      dom.folderStatusTitle.textContent = 'Nenhuma pasta conectada';
      dom.folderStatusDesc.textContent =
        'Selecione uma pasta no seu computador para centralizar seus backups JSON do Kanbasso.';
      dom.btnPickFolder.textContent = 'Selecionar pasta';
      dom.btnSaveToFolder.hidden = true;
      dom.btnDisconnectFolder.hidden = true;
      dom.folderFilesSection.hidden = true;
      return;
    }

    dom.folderStatusTitle.textContent = `Pasta conectada: ${centralDirHandle.name}`;
    dom.folderStatusDesc.textContent =
      'Os backups exportados serão salvos diretamente nesta pasta sem sobrescrever arquivos anteriores.';
    dom.btnPickFolder.textContent = 'Trocar pasta';
    dom.btnSaveToFolder.hidden = false;
    dom.btnDisconnectFolder.hidden = false;

    const listing = await store.listBackupsInDirectory(centralDirHandle);
    dom.folderFilesSection.hidden = false;
    dom.folderFileList.innerHTML = '';

    if (listing.permissionNeeded) {
      dom.folderFileList.innerHTML = `
        <li class="folder-file-item">
          <span class="folder-file-name">Clique em "Atualizar" ou "Salvar backup na pasta" para autorizar a leitura nesta sessão.</span>
        </li>`;
      return;
    }

    if (listing.files.length === 0) {
      dom.folderFileList.innerHTML = `
        <li class="folder-file-item">
          <span class="folder-file-name">Nenhum arquivo .json encontrado nesta pasta ainda.</span>
        </li>`;
      return;
    }

    listing.files.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'folder-file-item';
      const dateStr = new Date(item.lastModified).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      li.innerHTML = `
        <span class="folder-file-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)} <small class="field-hint">(${dateStr})</small></span>
        <button type="button" class="btn btn-ghost btn-xs">Importar</button>
      `;
      li.querySelector('button').addEventListener('click', async () => {
        try {
          const text = await store.readJsonFromFileHandle(item.handle);
          processImportedJsonText(text, item.name);
        } catch {
          showToast('Não foi possível ler o arquivo selecionado.', true);
        }
      });
      dom.folderFileList.appendChild(li);
    });
  }

  async function openFolderModal() {
    dom.folderModal.hidden = false;
    await refreshFolderModalUI();
  }

  function closeFolderModal() {
    dom.folderModal.hidden = true;
  }

  async function handleExportAction(forceDownload = false) {
    if (!forceDownload && centralDirHandle && store.isFileSystemApiSupported()) {
      try {
        const filename = await store.saveBackupToDirectory(centralDirHandle, state);
        showToast(`Backup salvo na pasta: ${filename}`);
        if (!dom.folderModal.hidden) {
          await refreshFolderModalUI();
        }
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
        showToast('Sem acesso à pasta conectada — iniciando download convencional.', true);
      }
    }

    const filename = store.downloadJsonBackup(state);
    showToast(`Backup exportado: ${filename}`);
  }

  function processImportedJsonText(rawText, sourceName = 'arquivo JSON') {
    let parsed;
    try {
      parsed = JSON.parse(String(rawText));
    } catch {
      showToast('Erro: o arquivo não possui JSON válido. Seus dados atuais foram preservados.', true);
      return;
    }

    const validation = store.validateAndNormalizeState(parsed);
    if (!validation.ok) {
      showToast(`Importação cancelada: ${validation.error}`, true);
      return;
    }

    openConfirm({
      title: 'Confirmar importação de backup',
      message: `O arquivo "${sourceName}" é válido (${validation.summary}). Deseja substituir os dados atuais por este backup?`,
      confirmLabel: 'Importar backup',
      onConfirm: () => {
        const nextState = validation.state;
        // Preserva o nome atual se o backup legado não tiver nome
        if (!nextState.user.name && state.user.name) {
          nextState.user.name = state.user.name;
        }
        state = nextState;
        applyTheme(state.settings.theme);
        persistState();
        resetFilters(false);
        renderAll();
        closeFolderModal();
        showToast(`Backup importado com sucesso (${validation.summary})`);
      },
    });
  }

  function handleFileImport(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      processImportedJsonText(reader.result, file.name);
    };
    reader.onerror = () => {
      showToast('Erro ao ler o arquivo selecionado. Seus dados foram preservados.', true);
    };
    reader.readAsText(file);
  }

  // =========================================================================
  // Render Geral & Eventos
  // =========================================================================

  function renderAll() {
    renderUser();
    renderProjectList();
    renderCategorySelects();
    renderBoard();
    updateSidebarFolderLabel();
  }

  function bindEvents() {
    // Sidebar mobile
    dom.btnOpenSidebar.addEventListener('click', openMobileSidebar);
    dom.btnCloseSidebar.addEventListener('click', closeMobileSidebar);
    dom.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

    // Usuário
    dom.btnEditUser.addEventListener('click', () => {
      closeMobileSidebar();
      openUserModal(false);
    });
    dom.btnCloseUserModal.addEventListener('click', closeUserModal);
    dom.btnCancelUserModal.addEventListener('click', closeUserModal);
    dom.userModal.addEventListener('click', (e) => {
      if (e.target === dom.userModal && state.user.name) closeUserModal();
    });
    dom.userForm.addEventListener('submit', handleUserSubmit);

    // Projetos
    dom.btnNewProject.addEventListener('click', () => openProjectModal(null));
    dom.btnEditProject.addEventListener('click', () => openProjectModal(getActiveProject()));
    dom.btnArchiveProject.addEventListener('click', toggleArchiveActiveProject);
    dom.btnDeleteProject.addEventListener('click', confirmDeleteActiveProject);
    dom.btnCloseProjectModal.addEventListener('click', closeProjectModal);
    dom.btnCancelProjectModal.addEventListener('click', closeProjectModal);
    dom.projectModal.addEventListener('click', (e) => {
      if (e.target === dom.projectModal) closeProjectModal();
    });
    dom.projectForm.addEventListener('submit', handleProjectSubmit);

    dom.btnToggleArchived.addEventListener('click', () => {
      const expanded = dom.btnToggleArchived.getAttribute('aria-expanded') === 'true';
      dom.btnToggleArchived.setAttribute('aria-expanded', String(!expanded));
      dom.archivedProjectList.hidden = expanded;
    });

    // Categorias
    dom.btnManageCategories.addEventListener('click', () => {
      closeMobileSidebar();
      openCategoryModal();
    });
    dom.btnCloseCategoryModal.addEventListener('click', closeCategoryModal);
    dom.btnDoneCategoryModal.addEventListener('click', closeCategoryModal);
    dom.categoryModal.addEventListener('click', (e) => {
      if (e.target === dom.categoryModal) closeCategoryModal();
    });
    dom.categoryForm.addEventListener('submit', handleAddCategory);

    // Pasta centralizadora & backups
    dom.btnOpenFolderModal.addEventListener('click', () => {
      closeMobileSidebar();
      openFolderModal();
    });
    dom.btnCloseFolderModal.addEventListener('click', closeFolderModal);
    dom.btnDoneFolderModal.addEventListener('click', closeFolderModal);
    dom.folderModal.addEventListener('click', (e) => {
      if (e.target === dom.folderModal) closeFolderModal();
    });

    dom.btnPickFolder.addEventListener('click', async () => {
      try {
        centralDirHandle = await store.pickCentralDirectory();
        updateSidebarFolderLabel();
        await refreshFolderModalUI();
        showToast(`Pasta "${centralDirHandle.name}" conectada!`);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          showToast(err?.message || 'Não foi possível selecionar a pasta.', true);
        }
      }
    });

    dom.btnSaveToFolder.addEventListener('click', () => handleExportAction(false));

    dom.btnDisconnectFolder.addEventListener('click', async () => {
      await store.clearDirectoryHandle();
      centralDirHandle = null;
      updateSidebarFolderLabel();
      await refreshFolderModalUI();
      showToast('Pasta centralizadora desconectada.');
    });

    dom.btnRefreshFolderFiles.addEventListener('click', async () => {
      if (!centralDirHandle) return;
      await store.verifyDirectoryPermission(centralDirHandle, 'read', true);
      await refreshFolderModalUI();
    });

    dom.btnManualDownload.addEventListener('click', () => handleExportAction(true));
    dom.btnManualImport.addEventListener('click', () => dom.inputImport.click());

    // Topbar ações
    dom.btnTheme.addEventListener('click', toggleTheme);
    dom.btnExport.addEventListener('click', () => handleExportAction(false));
    dom.inputImport.addEventListener('change', (e) => {
      handleFileImport(e.target.files[0]);
      e.target.value = '';
    });

    // Tarefas
    dom.btnNewTask.addEventListener('click', () => openTaskModalForCreate('todo'));
    document.querySelectorAll('[data-add-column]').forEach((btn) => {
      btn.addEventListener('click', () => openTaskModalForCreate(btn.dataset.addColumn));
    });

    dom.btnCloseModal.addEventListener('click', closeTaskModal);
    dom.btnCancelModal.addEventListener('click', closeTaskModal);
    dom.taskModal.addEventListener('click', (e) => {
      if (e.target === dom.taskModal) closeTaskModal();
    });
    dom.taskForm.addEventListener('submit', handleTaskSubmit);
    dom.btnDeleteTask.addEventListener('click', () => {
      if (dom.inputId.value) confirmDeleteTask(dom.inputId.value);
    });

    dom.btnAddSubtask.addEventListener('click', addDraftSubtask);
    dom.subtaskInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addDraftSubtask();
      }
    });

    // Filtros
    dom.searchInput.addEventListener('input', renderBoard);
    dom.filterPriority.addEventListener('change', renderBoard);
    dom.filterCategory.addEventListener('change', renderBoard);
    dom.filterOverdue.addEventListener('change', renderBoard);
    dom.btnClearFilters.addEventListener('click', () => resetFilters(true));

    // Confirmação
    dom.btnCloseConfirm.addEventListener('click', closeConfirm);
    dom.btnConfirmCancel.addEventListener('click', closeConfirm);
    dom.confirmModal.addEventListener('click', (e) => {
      if (e.target === dom.confirmModal) closeConfirm();
    });
    dom.btnConfirmOk.addEventListener('click', () => {
      const fn = confirmCallback;
      closeConfirm();
      if (typeof fn === 'function') fn();
    });

    // Atalhos globais
    document.addEventListener('keydown', (e) => {
      const tag = e.target.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        if (!dom.confirmModal.hidden) { closeConfirm(); return; }
        if (!dom.taskModal.hidden) { closeTaskModal(); return; }
        if (!dom.projectModal.hidden) { closeProjectModal(); return; }
        if (!dom.categoryModal.hidden) { closeCategoryModal(); return; }
        if (!dom.folderModal.hidden) { closeFolderModal(); return; }
        if (!dom.userModal.hidden && state.user.name) { closeUserModal(); return; }
      }

      if (isTyping || isAnyModalOpen()) return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        openTaskModalForCreate('todo');
      } else if (e.key === '/') {
        e.preventDefault();
        dom.searchInput.focus();
      }
    });
  }

  // =========================================================================
  // Inicialização
  // =========================================================================

  async function init() {
    applyTheme(state.settings?.theme || 'dark');
    setupDropzones();
    bindEvents();
    renderAll();

    // Tenta restaurar pasta centralizadora salva no IndexedDB
    centralDirHandle = await store.loadDirectoryHandle();
    updateSidebarFolderLabel();

    // Primeiro acesso sem nome: solicita apenas o nome do usuário
    if (!state.user?.name) {
      openUserModal(true);
    }
  }

  init();
})();
