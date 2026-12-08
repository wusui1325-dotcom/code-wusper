// Starter project templates selectable when creating a new project in /workbench
import { ProjectAst } from './engine';

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  build: (projectName: string) => ProjectAst;
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'blank',
    name: '基礎起步',
    description: '包含啟動事件、文字顯示與互動按鈕的極簡起點。',
    build: (name) => ({
      schemaVersion: '1.0.0',
      modules: [
        {
          id: 'mod_main',
          name: 'main',
          nodes: {
            blk_1: { id: 'blk_1', type: 'event.on_start', pos: { x: 64, y: 56 }, next: 'blk_2' },
            blk_2: { id: 'blk_2', type: 'ui.print', pos: { x: 64, y: 114 }, inputs: { text: { kind: 'literal', value: `你好，${name}` } }, next: 'blk_3' },
            blk_3: { id: 'blk_3', type: 'ui.button', pos: { x: 64, y: 212 }, inputs: { label: { kind: 'literal', value: '開始互動' }, message: { kind: 'literal', value: '按鈕已觸發！' } }, next: null }
          }
        }
      ]
    })
  },
  {
    id: 'dashboard',
    name: '數據面板 UI',
    description: '標題、三欄指標列、長條圖與進度條組成的儀表板範本。',
    build: (name) => ({
      schemaVersion: '1.0.0',
      modules: [
        {
          id: 'mod_main',
          name: 'main',
          nodes: {
            blk_1: { id: 'blk_1', type: 'event.on_start', pos: { x: 64, y: 56 }, next: 'blk_2' },
            blk_2: { id: 'blk_2', type: 'ui.heading', pos: { x: 64, y: 114 }, inputs: { text: { kind: 'literal', value: name } }, next: 'blk_3' },
            blk_3: { id: 'blk_3', type: 'ui.stat_row', pos: { x: 64, y: 212 }, inputs: { a: { kind: 'literal', value: '1,280' }, b: { kind: 'literal', value: '94%' }, c: { kind: 'literal', value: '4.9' } }, next: 'blk_4' },
            blk_4: { id: 'blk_4', type: 'ui.bar_chart', pos: { x: 64, y: 378 }, inputs: { vals: { kind: 'literal', value: '35,68,52,92,76' } }, next: 'blk_5' },
            blk_5: { id: 'blk_5', type: 'ui.progress', pos: { x: 64, y: 476 }, inputs: { pct: { kind: 'literal', value: '82' } }, next: null }
          }
        }
      ]
    })
  },
  {
    id: 'canvas-art',
    name: '2D 幾何畫布',
    description: '建立 2D 畫布並繪製點陣網格、正多邊形、星形與粒子散射。',
    build: () => ({
      schemaVersion: '1.0.0',
      modules: [
        {
          id: 'mod_main',
          name: 'main',
          nodes: {
            blk_1: { id: 'blk_1', type: 'event.on_start', pos: { x: 64, y: 56 }, next: 'blk_2' },
            blk_2: { id: 'blk_2', type: 'canvas.create', pos: { x: 64, y: 114 }, inputs: { w: { kind: 'literal', value: '320' }, h: { kind: 'literal', value: '200' } }, next: 'blk_3' },
            blk_3: { id: 'blk_3', type: 'canvas.grid', pos: { x: 64, y: 246 }, inputs: { step: { kind: 'literal', value: '20' } }, next: 'blk_4' },
            blk_4: { id: 'blk_4', type: 'canvas.polygon', pos: { x: 64, y: 344 }, inputs: { x: { kind: 'literal', value: '100' }, y: { kind: 'literal', value: '100' }, r: { kind: 'literal', value: '42' }, sides: { kind: 'literal', value: '6' } }, next: 'blk_5' },
            blk_5: { id: 'blk_5', type: 'canvas.particle_burst', pos: { x: 64, y: 544 }, inputs: { x: { kind: 'literal', value: '220' }, y: { kind: 'literal', value: '100' }, n: { kind: 'literal', value: '24' } }, next: null }
          }
        }
      ]
    })
  },
  {
    id: 'net-probe',
    name: '網路 API 探測',
    description: '發送 HTTP GET 請求、測量延遲並即時顯示於網路監控台。',
    build: () => ({
      schemaVersion: '1.0.0',
      modules: [
        {
          id: 'mod_main',
          name: 'main',
          nodes: {
            blk_1: { id: 'blk_1', type: 'event.on_start', pos: { x: 64, y: 56 }, next: 'blk_2' },
            blk_2: { id: 'blk_2', type: 'ui.heading', pos: { x: 64, y: 114 }, inputs: { text: { kind: 'literal', value: '即時 API 探測' } }, next: 'blk_3' },
            blk_3: { id: 'blk_3', type: 'net.ping_ms', pos: { x: 64, y: 212 }, inputs: { url: { kind: 'literal', value: 'https://api.github.com/zen' } }, next: 'blk_4' },
            blk_4: { id: 'blk_4', type: 'net.http_fetch', pos: { x: 64, y: 310 }, inputs: { url: { kind: 'literal', value: 'https://api.github.com/zen' }, useProxy: { kind: 'literal', value: 'false' } }, next: null }
          }
        }
      ]
    })
  },
  {
    id: 'test-suite',
    name: '斷言測試範本',
    description: '示範變數操作、效能計時與多組自動化斷言檢查。',
    build: () => ({
      schemaVersion: '1.0.0',
      modules: [
        {
          id: 'mod_main',
          name: 'main',
          nodes: {
            blk_1: { id: 'blk_1', type: 'event.on_start', pos: { x: 64, y: 56 }, next: 'blk_2' },
            blk_2: { id: 'blk_2', type: 'debug.timer_start', pos: { x: 64, y: 114 }, inputs: { label: { kind: 'literal', value: 'suite' } }, next: 'blk_3' },
            blk_3: { id: 'blk_3', type: 'data.set_var', pos: { x: 64, y: 212 }, inputs: { name: { kind: 'field', value: 'score' }, value: { kind: 'literal', value: '100' } }, next: 'blk_4' },
            blk_4: { id: 'blk_4', type: 'debug.assert_eq', pos: { x: 64, y: 344 }, inputs: { actual: { kind: 'literal', value: '100' }, expected: { kind: 'literal', value: '100' } }, next: 'blk_5' },
            blk_5: { id: 'blk_5', type: 'debug.timer_end', pos: { x: 64, y: 476 }, inputs: { label: { kind: 'literal', value: 'suite' } }, next: null }
          }
        }
      ]
    })
  }
];
