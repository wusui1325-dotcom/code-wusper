// Local IndexedDB guest workspace persistence for /workbench and /:project/:branch/edit
import { ProjectAst, createStarterAst } from './engine';

export interface LocalProject {
  id: string;
  name: string;
  slug: string;
  description: string;
  isPublic: boolean;
  defaultBranch: string;
  branches: Record<string, ProjectAst>;
  viewsCount: number;
  runsCount: number;
  forksCount: number;
  createdAt: number;
  updatedAt: number;
}

const DB_NAME = 'code_wusper_guest_v1';
const STORE_NAME = 'projects';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listGuestProjects(): Promise<LocalProject[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const list = (req.result as LocalProject[]) || [];
      list.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getGuestProjectBySlug(slug: string): Promise<LocalProject | null> {
  const all = await listGuestProjects();
  return all.find((p) => p.slug === slug) || null;
}

export async function saveGuestProject(project: LocalProject): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ ...project, updatedAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function createGuestProject(name: string, description = ''): Promise<LocalProject> {
  const slug =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '') || `project-${Date.now().toString(36)}`;
  const now = Date.now();
  const project: LocalProject = {
    id: `local_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    slug,
    description,
    isPublic: false,
    defaultBranch: 'main',
    branches: {
      main: createStarterAst(name.trim())
    },
    viewsCount: 1,
    runsCount: 0,
    forksCount: 0,
    createdAt: now,
    updatedAt: now
  };
  await saveGuestProject(project);
  return project;
}

export async function deleteGuestProject(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
