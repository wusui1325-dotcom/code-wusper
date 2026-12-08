// External Block Extension system (Manifest validation + Permission review + Curated catalog)
import { FullBlockDefinition } from './blocksCatalog';

export type ExtensionPermission = 'network' | 'storage' | 'audio' | 'dom';

export interface BlockExtensionManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  permissions: ExtensionPermission[];
  blocks: FullBlockDefinition[];
  templates?: Record<string, string>;
  /** Isolated JS runtime injected only inside sandbox.wusper.com */
  runtimeCode?: string;
  sourceUrl?: string;
}

export const PERMISSION_LABELS: Record<ExtensionPermission, string> = {
  network: '對外網路請求（透過隔離沙盒執行）',
  storage: '沙盒本地資料讀寫',
  audio: '瀏覽器音訊播放',
  dom: '預覽畫布介面操作'
};

export const CURATED_EXTENSIONS: BlockExtensionManifest[] = [
  {
    id: 'ext.confetti',
    name: '微互動反饋套件',
    version: '1.0.0',
    description: '提供狀態橫幅、進度條與微動畫反饋積木。',
    permissions: ['dom'],
    blocks: [
      {
        type: 'ext.confetti.banner',
        category: 'ui',
        label: '顯示狀態橫幅',
        shape: 'statement',
        accentColor: '#16a34a',
        slots: [{ name: 'text', label: '內容', valueType: 'string', kind: 'input', defaultValue: '任務完成！' }]
      }
    ],
    templates: {
      'ext.confetti.banner': 'wb.card("狀態通知", {{text}});'
    }
  },
  {
    id: 'ext.clock',
    name: '日期與計時工具',
    version: '1.0.0',
    description: '快速顯示目前本地時間與倒數計時。',
    permissions: ['dom'],
    blocks: [
      {
        type: 'ext.clock.now',
        category: 'storage',
        label: '顯示目前時間',
        shape: 'statement',
        accentColor: '#334155',
        slots: [{ name: 'prefix', label: '前綴', valueType: 'string', kind: 'input', defaultValue: '現在時間：' }]
      }
    ],
    templates: {
      'ext.clock.now': 'wb.print(String({{prefix}}) + new Date().toLocaleTimeString());'
    }
  }
];

const STORAGE_KEY = 'code_wusper_extensions_v1';

export function loadInstalledExtensions(): BlockExtensionManifest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveInstalledExtensions(exts: BlockExtensionManifest[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(exts));
}

export function validateExtensionManifest(raw: unknown): BlockExtensionManifest {
  if (!raw || typeof raw !== 'object') throw new Error('無效的擴充套件 JSON');
  const m = raw as Partial<BlockExtensionManifest>;
  if (!m.id || !m.name || !Array.isArray(m.blocks) || m.blocks.length === 0) {
    throw new Error('擴充套件缺少必要欄位（id, name, blocks）');
  }
  return {
    id: String(m.id),
    name: String(m.name),
    version: String(m.version || '1.0.0'),
    description: String(m.description || ''),
    permissions: Array.isArray(m.permissions) ? (m.permissions as ExtensionPermission[]) : [],
    blocks: m.blocks,
    templates: m.templates || {},
    runtimeCode: typeof m.runtimeCode === 'string' ? m.runtimeCode : undefined,
    sourceUrl: typeof m.sourceUrl === 'string' ? m.sourceUrl : undefined
  };
}
