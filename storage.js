/**
 * ============================================================================
 * KANBASSO — Módulo de Persistência, Migração, Validação JSON e Pasta Centralizadora
 * ============================================================================
 */
(() => {
  'use strict';

  const STATE_KEY = 'kanbasso_data_v1';
  const OLD_KEYS = ['kanbasso_state_v2', 'antigravity_kanban_tasks_v1', 'antigravity_kanban_theme_v1'];

  const IDB_NAME = 'kanbasso_fs_db';
  const IDB_STORE = 'handles';
  const IDB_DIR_KEY = 'central_directory';

  const VALID_COLUMNS = ['todo', 'in-progress', 'done'];
  const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

  const PROJECT_COLORS = [
    '#7c3aed',
    '#2563eb',
    '#0ea5e9',
    '#10b981',
    '#f59e0b',
    '#f43f5e',
    '#ec4899',
    '#6366f1',
  ];

  let lastStampKey = '';
  let lastStampSeq = 0;

  // =========================================================================
  // Utilitários de ID, Datas e Normalização
  // =========================================================================

  function generateId(prefix = 'kb') {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function normalizeUsername(name) {
    const cleaned = String(name || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');
    return cleaned || 'usuario';
  }

  function formatTimestampParts(date = new Date()) {
    const y = date.getFullYear();
    const mo = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const h = String(date.getHours()).padStart(2, '0');
    const mi = String(date.getMinutes()).padStart(2, '0');
    const s = String(date.getSeconds()).padStart(2, '0');
    return `${y}${mo}${d}_${h}${mi}${s}`;
  }

  function buildBackupFilename(userName, date = new Date(), allowSequence = true) {
    const safeUser = normalizeUsername(userName);
    const stamp = formatTimestampParts(date);
    const baseKey = `${safeUser}_${stamp}`;

    if (allowSequence) {
      if (baseKey === lastStampKey) {
        lastStampSeq += 1;
        return `kanbasso_${safeUser}_${stamp}_${lastStampSeq}.json`;
      }
      lastStampKey = baseKey;
      lastStampSeq = 1;
    }

    return `kanbasso_${safeUser}_${stamp}.json`;
  }

  // =========================================================================
  // Dados Iniciais e Migração Automática
  // =========================================================================

  function createDefaultCategories() {
    return [
      { id: 'cat_geral', name: 'Geral', color: '#7c3aed' },
      { id: 'cat_frontend', name: 'Frontend', color: '#38bdf8' },
      { id: 'cat_backend', name: 'Backend', color: '#2563eb' },
      { id: 'cat_design', name: 'Design', color: '#ec4899' },
      { id: 'cat_bug', name: 'Bug', color: '#f43f5e' },
      { id: 'cat_estudos', name: 'Estudos', color: '#10b981' },
    ];
  }

  function normalizeColumn(col) {
    if (col === 'review') return 'in-progress';
    return VALID_COLUMNS.includes(col) ? col : 'todo';
  }

  function normalizePriority(prio) {
    return VALID_PRIORITIES.includes(prio) ? prio : 'medium';
  }

  function createStarterState() {
    const now = new Date().toISOString();
    const defaultProjectId = generateId('proj');
    const categories = createDefaultCategories();

    const projects = [
      {
        id: defaultProjectId,
        name: 'Meu Primeiro Projeto',
        description: 'Adicione suas tarefas para começar a organizar seu quadro.',
        color: '#7c3aed',
        archived: false,
        createdAt: now,
        updatedAt: now,
      },
    ];

    return {
      app: 'kanbasso',
      version: 2,
      user: {
        name: '',
        createdAt: now,
        updatedAt: now,
      },
      activeProjectId: defaultProjectId,
      projects,
      categories,
      tasks: [],
      settings: {
        theme: 'dark',
      },
      updatedAt: now,
    };
  }

  function resolveCategoryId(rawCat, categories) {
    if (!rawCat) return categories[0]?.id || 'cat_geral';
    const byId = categories.find((c) => c.id === rawCat);
    if (byId) return byId.id;
    const byName = categories.find((c) => c.name.toLowerCase() === String(rawCat).toLowerCase());
    if (byName) return byName.id;
    // Cria categoria automaticamente se não existir
    const created = {
      id: generateId('cat'),
      name: String(rawCat).trim().slice(0, 28) || 'Geral',
      color: PROJECT_COLORS[categories.length % PROJECT_COLORS.length],
    };
    categories.push(created);
    return created.id;
  }

  function mapLegacyTask(item, projectId, categories) {
    const subtasks = Array.isArray(item.subtasks)
      ? item.subtasks
          .filter((s) => s && typeof s.text === 'string' && s.text.trim())
          .map((s) => ({
            id: s.id || generateId('sub'),
            text: s.text.trim().slice(0, 80),
            done: Boolean(s.done),
          }))
      : [];

    return {
      id: item.id || generateId('task'),
      projectId,
      title: String(item.title || 'Tarefa sem título').trim().slice(0, 100),
      description: String(item.description || '').trim().slice(0, 500),
      column: normalizeColumn(item.column),
      priority: normalizePriority(item.priority),
      categoryId: resolveCategoryId(item.categoryId || item.tag, categories),
      dueDate: typeof item.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate) ? item.dueDate : '',
      subtasks,
      createdAt: item.createdAt || Date.now(),
    };
  }

  // =========================================================================
  // LocalStorage Load / Save
  // =========================================================================

  function loadState() {
    // Limpa chaves antigas de testes anteriores caso ainda existam no navegador
    try {
      OLD_KEYS.forEach((key) => localStorage.removeItem(key));
    } catch {
      // Ignora restrição local
    }

    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (!raw) {
        const starter = createStarterState();
        saveState(starter);
        return starter;
      }
      const result = validateAndNormalizeState(JSON.parse(raw));
      if (result.ok) {
        return result.state;
      }
      const starter = createStarterState();
      saveState(starter);
      return starter;
    } catch {
      const starter = createStarterState();
      saveState(starter);
      return starter;
    }
  }

  function saveState(state) {
    try {
      state.updatedAt = new Date().toISOString();
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
      return { ok: true, savedAt: new Date() };
    } catch (err) {
      return { ok: false, error: err?.message || 'Falha ao salvar no LocalStorage.' };
    }
  }

  // =========================================================================
  // Validação Completa de JSON (Importação Segura)
  // =========================================================================

  function validateAndNormalizeState(parsed) {
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'O arquivo não contém um objeto JSON válido.' };
    }

    // Suporte a formato legado v1 ({ tasks: [...] } ou [...])
    if (Array.isArray(parsed) || (Array.isArray(parsed.tasks) && !Array.isArray(parsed.projects))) {
      const legacyArray = Array.isArray(parsed) ? parsed : parsed.tasks;
      if (!Array.isArray(legacyArray)) {
        return { ok: false, error: 'Lista de tarefas inválida no arquivo.' };
      }
      const now = new Date().toISOString();
      const projId = generateId('proj');
      const categories = createDefaultCategories();
      const tasks = legacyArray.map((item) => mapLegacyTask(item, projId, categories));

      return {
        ok: true,
        isLegacy: true,
        state: {
          app: 'kanbasso',
          version: 2,
          user: { name: '', createdAt: now, updatedAt: now },
          activeProjectId: projId,
          projects: [
            {
              id: projId,
              name: 'Quadro Importado',
              description: 'Importado de um backup da versão anterior.',
              color: '#7c3aed',
              archived: false,
              createdAt: now,
              updatedAt: now,
            },
          ],
          categories,
          tasks,
          settings: { theme: 'dark' },
          updatedAt: now,
        },
        summary: `Backup legado: 1 projeto e ${tasks.length} tarefa(s).`,
      };
    }

    // Formato completo Kanbasso v2
    if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
      return { ok: false, error: 'O backup precisa conter pelo menos um projeto válido em "projects".' };
    }
    if (!Array.isArray(parsed.tasks)) {
      return { ok: false, error: 'O campo "tasks" precisa ser uma lista válida.' };
    }

    const now = new Date().toISOString();

    const categoriesRaw = Array.isArray(parsed.categories) && parsed.categories.length > 0
      ? parsed.categories
      : createDefaultCategories();

    const categories = [];
    const seenCatIds = new Set();
    for (const c of categoriesRaw) {
      if (!c || typeof c !== 'object' || typeof c.name !== 'string' || !c.name.trim()) continue;
      const id = typeof c.id === 'string' && c.id.trim() ? c.id.trim() : generateId('cat');
      if (seenCatIds.has(id)) continue;
      seenCatIds.add(id);
      categories.push({
        id,
        name: c.name.trim().slice(0, 28),
        color: typeof c.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#7c3aed',
      });
    }
    if (categories.length === 0) {
      categories.push(...createDefaultCategories());
    }

    const projects = [];
    const seenProjIds = new Set();
    for (const p of parsed.projects) {
      if (!p || typeof p !== 'object' || typeof p.name !== 'string' || !p.name.trim()) {
        return { ok: false, error: 'Um ou mais projetos no JSON estão corrompidos ou sem nome.' };
      }
      const id = typeof p.id === 'string' && p.id.trim() ? p.id.trim() : generateId('proj');
      if (seenProjIds.has(id)) continue;
      seenProjIds.add(id);
      projects.push({
        id,
        name: p.name.trim().slice(0, 60),
        description: typeof p.description === 'string' ? p.description.trim().slice(0, 180) : '',
        color: typeof p.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.color) ? p.color : '#7c3aed',
        archived: Boolean(p.archived),
        createdAt: typeof p.createdAt === 'string' ? p.createdAt : now,
        updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : now,
      });
    }

    if (projects.length === 0) {
      return { ok: false, error: 'Nenhum projeto válido foi encontrado no arquivo.' };
    }

    const firstProjId = projects[0].id;
    const tasks = [];
    for (const t of parsed.tasks) {
      if (!t || typeof t !== 'object' || typeof t.title !== 'string' || !t.title.trim()) {
        return { ok: false, error: 'Uma ou mais tarefas no JSON estão inválidas ou sem título.' };
      }
      const projectId = seenProjIds.has(t.projectId) ? t.projectId : firstProjId;
      tasks.push(mapLegacyTask(t, projectId, categories));
    }

    const activeProjectId = seenProjIds.has(parsed.activeProjectId)
      ? parsed.activeProjectId
      : (projects.find((p) => !p.archived)?.id || firstProjId);

    const userName = parsed.user && typeof parsed.user.name === 'string'
      ? parsed.user.name.trim().slice(0, 40)
      : '';

    const theme = parsed.settings && (parsed.settings.theme === 'light' || parsed.settings.theme === 'dark')
      ? parsed.settings.theme
      : 'dark';

    return {
      ok: true,
      isLegacy: false,
      state: {
        app: 'kanbasso',
        version: 2,
        user: {
          name: userName,
          createdAt: parsed.user?.createdAt || now,
          updatedAt: parsed.user?.updatedAt || now,
        },
        activeProjectId,
        projects,
        categories,
        tasks,
        settings: { theme },
        updatedAt: parsed.updatedAt || now,
      },
      summary: `${projects.length} projeto(s), ${categories.length} categoria(s) e ${tasks.length} tarefa(s).`,
    };
  }

  function createExportPayload(state) {
    return {
      app: 'kanbasso',
      version: 2,
      exportedAt: new Date().toISOString(),
      user: { ...state.user },
      activeProjectId: state.activeProjectId,
      projects: state.projects.map((p) => ({ ...p })),
      categories: state.categories.map((c) => ({ ...c })),
      tasks: state.tasks.map((t) => ({
        ...t,
        subtasks: (t.subtasks || []).map((s) => ({ ...s })),
      })),
      settings: { ...state.settings },
    };
  }

  function downloadJsonBackup(state) {
    const filename = buildBackupFilename(state.user?.name);
    const jsonText = JSON.stringify(createExportPayload(state), null, 2);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return filename;
  }

  // =========================================================================
  // File System Access API + IndexedDB (Pasta Centralizadora)
  // =========================================================================

  function isFileSystemApiSupported() {
    return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function' && window.isSecureContext;
  }

  function openHandleDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB indisponível'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveDirectoryHandle(handle) {
    try {
      const db = await openHandleDb();
      return new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(handle, IDB_DIR_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  async function loadDirectoryHandle() {
    if (!isFileSystemApiSupported()) return null;
    try {
      const db = await openHandleDb();
      return new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(IDB_DIR_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async function clearDirectoryHandle() {
    try {
      const db = await openHandleDb();
      return new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(IDB_DIR_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  async function verifyDirectoryPermission(handle, mode = 'readwrite', promptUser = true) {
    if (!handle) return false;
    try {
      const opts = { mode };
      if ((await handle.queryPermission(opts)) === 'granted') return true;
      if (promptUser && (await handle.requestPermission(opts)) === 'granted') return true;
      return false;
    } catch {
      return false;
    }
  }

  async function pickCentralDirectory() {
    if (!isFileSystemApiSupported()) {
      throw new Error('Este navegador ou contexto não oferece suporte à File System Access API.');
    }
    const handle = await window.showDirectoryPicker({ id: 'kanbasso_backups', mode: 'readwrite' });
    await saveDirectoryHandle(handle);
    return handle;
  }

  async function resolveUniqueFilenameInDir(dirHandle, userName) {
    const safeUser = normalizeUsername(userName);
    const stamp = formatTimestampParts(new Date());
    let candidate = `kanbasso_${safeUser}_${stamp}.json`;
    let suffix = 2;

    while (suffix <= 99) {
      try {
        await dirHandle.getFileHandle(candidate, { create: false });
        // Já existe — gera próximo sufixo para nunca sobrescrever backup anterior
        candidate = `kanbasso_${safeUser}_${stamp}_${suffix}.json`;
        suffix += 1;
      } catch {
        // Arquivo não existe — nome seguro!
        return candidate;
      }
    }
    return `kanbasso_${safeUser}_${stamp}_${Date.now()}.json`;
  }

  async function saveBackupToDirectory(dirHandle, state) {
    const granted = await verifyDirectoryPermission(dirHandle, 'readwrite', true);
    if (!granted) {
      throw new Error('Permissão de escrita na pasta foi negada.');
    }

    const filename = await resolveUniqueFilenameInDir(dirHandle, state.user?.name);
    const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    const jsonText = JSON.stringify(createExportPayload(state), null, 2);
    await writable.write(jsonText);
    await writable.close();
    return filename;
  }

  async function listBackupsInDirectory(dirHandle) {
    const granted = await verifyDirectoryPermission(dirHandle, 'read', false);
    if (!granted) return { permissionNeeded: true, files: [] };

    const files = [];
    for await (const [name, entry] of dirHandle.entries()) {
      if (entry.kind === 'file' && name.toLowerCase().endsWith('.json')) {
        try {
          const file = await entry.getFile();
          files.push({
            name,
            size: file.size,
            lastModified: file.lastModified,
            handle: entry,
          });
        } catch {
          // Ignora arquivos inacessíveis
        }
      }
    }

    files.sort((a, b) => b.lastModified - a.lastModified || b.name.localeCompare(a.name));
    return { permissionNeeded: false, files };
  }

  async function readJsonFromFileHandle(fileHandle) {
    const file = await fileHandle.getFile();
    return file.text();
  }

  window.KanbassoStorage = {
    VALID_COLUMNS,
    VALID_PRIORITIES,
    PROJECT_COLORS,
    generateId,
    normalizeUsername,
    buildBackupFilename,
    loadState,
    saveState,
    validateAndNormalizeState,
    createExportPayload,
    downloadJsonBackup,
    isFileSystemApiSupported,
    loadDirectoryHandle,
    clearDirectoryHandle,
    verifyDirectoryPermission,
    pickCentralDirectory,
    saveBackupToDirectory,
    listBackupsInDirectory,
    readJsonFromFileHandle,
  };
})();
