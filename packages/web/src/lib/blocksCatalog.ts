// Full 10-category built-in block catalog aligned with @code-wusper/engine BlockDefinition contract

export type ValueType = 'number' | 'string' | 'boolean' | 'object' | 'array' | 'any';
export type BlockShape = 'hat' | 'statement' | 'c-block' | 'expression' | 'boolean';

export interface SlotDef {
  name: string;
  label?: string;
  valueType: ValueType;
  kind: 'input' | 'field' | 'select';
  defaultValue?: string;
  options?: { label: string; value: string }[];
}

export interface BranchDef {
  name: string;
  label: string;
}

export interface FullBlockDefinition {
  type: string;
  category: string;
  label: string;
  shape: BlockShape;
  returnType?: ValueType;
  accentColor: string;
  slots?: SlotDef[];
  branches?: BranchDef[];
}

export const TEN_CATEGORIES = [
  { id: 'events', label: '事件', color: '#0a0a0a' },
  { id: 'control', label: '流程', color: '#374151' },
  { id: 'data', label: '變數', color: '#4b5563' },
  { id: 'functions', label: '函數', color: '#52525b' },
  { id: 'math', label: '運算', color: '#6b7280' },
  { id: 'ui', label: '介面', color: '#18181b' },
  { id: 'canvas', label: '畫布', color: '#27272a' },
  { id: 'net', label: '網路', color: '#0f172a' },
  { id: 'storage', label: '系統', color: '#334155' },
  { id: 'debug', label: '除錯', color: '#16a34a' }
] as const;

export const FULL_BLOCK_CATALOG: FullBlockDefinition[] = [
  // 1. Events
  { type: 'event.on_start', category: 'events', label: '當程式啟動時', shape: 'hat', accentColor: '#0a0a0a' },
  {
    type: 'event.on_key',
    category: 'events',
    label: '當按下按鍵',
    shape: 'c-block',
    accentColor: '#0a0a0a',
    slots: [{ name: 'key', label: '按鍵', valueType: 'string', kind: 'input', defaultValue: 'Enter' }],
    branches: [{ name: 'body', label: '執行' }]
  },
  {
    type: 'event.broadcast',
    category: 'events',
    label: '發送廣播事件',
    shape: 'statement',
    accentColor: '#0a0a0a',
    slots: [
      { name: 'name', label: '事件名', valueType: 'string', kind: 'input', defaultValue: 'ping' },
      { name: 'payload', label: '資料', valueType: 'any', kind: 'input', defaultValue: 'ok' }
    ]
  },

  // 2. Control
  {
    type: 'control.repeat',
    category: 'control',
    label: '重複執行',
    shape: 'c-block',
    accentColor: '#374151',
    slots: [{ name: 'times', label: '次數', valueType: 'number', kind: 'input', defaultValue: '3' }],
    branches: [{ name: 'body', label: '內容' }]
  },
  {
    type: 'control.if_else',
    category: 'control',
    label: '如果 / 否則',
    shape: 'c-block',
    accentColor: '#374151',
    slots: [{ name: 'cond', label: '條件', valueType: 'boolean', kind: 'input', defaultValue: 'true' }],
    branches: [
      { name: 'body', label: '成立時' },
      { name: 'else', label: '否則' }
    ]
  },
  {
    type: 'control.wait',
    category: 'control',
    label: '等待毫秒',
    shape: 'statement',
    accentColor: '#374151',
    slots: [{ name: 'ms', label: '毫秒', valueType: 'number', kind: 'input', defaultValue: '500' }]
  },
  {
    type: 'control.try_catch',
    category: 'control',
    label: '錯誤捕獲 Try / Catch',
    shape: 'c-block',
    accentColor: '#374151',
    branches: [
      { name: 'body', label: '嘗試' },
      { name: 'catch', label: '出錯時' }
    ]
  },

  // 3. Data
  {
    type: 'data.set_var',
    category: 'data',
    label: '設定變數',
    shape: 'statement',
    accentColor: '#4b5563',
    slots: [
      { name: 'name', label: '名稱', valueType: 'string', kind: 'field', defaultValue: 'count' },
      { name: 'value', label: '數值', valueType: 'any', kind: 'input', defaultValue: '0' }
    ]
  },
  {
    type: 'data.get_var',
    category: 'data',
    label: '讀取變數',
    shape: 'expression',
    returnType: 'any',
    accentColor: '#4b5563',
    slots: [{ name: 'name', label: '名稱', valueType: 'string', kind: 'field', defaultValue: 'count' }]
  },

  // 4. Functions
  {
    type: 'fn.define',
    category: 'functions',
    label: '定義函數',
    shape: 'c-block',
    accentColor: '#52525b',
    slots: [{ name: 'name', label: '函數名', valueType: 'string', kind: 'field', defaultValue: 'myFunc' }],
    branches: [{ name: 'body', label: '內容' }]
  },
  {
    type: 'fn.call',
    category: 'functions',
    label: '呼叫函數',
    shape: 'statement',
    accentColor: '#52525b',
    slots: [{ name: 'name', label: '函數名', valueType: 'string', kind: 'field', defaultValue: 'myFunc' }]
  },

  // 5. Math & String
  {
    type: 'math.random',
    category: 'math',
    label: '隨機整數',
    shape: 'expression',
    returnType: 'number',
    accentColor: '#6b7280',
    slots: [
      { name: 'min', label: '最小', valueType: 'number', kind: 'input', defaultValue: '1' },
      { name: 'max', label: '最大', valueType: 'number', kind: 'input', defaultValue: '100' }
    ]
  },
  {
    type: 'str.concat',
    category: 'math',
    label: '連接文字',
    shape: 'expression',
    returnType: 'string',
    accentColor: '#6b7280',
    slots: [
      { name: 'a', label: '前段', valueType: 'string', kind: 'input', defaultValue: 'Hello ' },
      { name: 'b', label: '後段', valueType: 'string', kind: 'input', defaultValue: 'World' }
    ]
  },

  // 6. UI & DOM
  {
    type: 'ui.heading',
    category: 'ui',
    label: '顯示標題',
    shape: 'statement',
    accentColor: '#18181b',
    slots: [{ name: 'text', label: '標題', valueType: 'string', kind: 'input', defaultValue: '我的應用' }]
  },
  {
    type: 'ui.print',
    category: 'ui',
    label: '顯示文字',
    shape: 'statement',
    accentColor: '#18181b',
    slots: [{ name: 'text', label: '內容', valueType: 'string', kind: 'input', defaultValue: '你好，世界' }]
  },
  {
    type: 'ui.card',
    category: 'ui',
    label: '建立資訊卡片',
    shape: 'statement',
    accentColor: '#18181b',
    slots: [
      { name: 'title', label: '標題', valueType: 'string', kind: 'input', defaultValue: '卡片標題' },
      { name: 'body', label: '內容', valueType: 'string', kind: 'input', defaultValue: '這裡是卡片說明文字' }
    ]
  },
  {
    type: 'ui.button',
    category: 'ui',
    label: '建立按鈕',
    shape: 'statement',
    accentColor: '#18181b',
    slots: [
      { name: 'label', label: '按鈕字', valueType: 'string', kind: 'input', defaultValue: '點我測試' },
      { name: 'message', label: '點擊顯示', valueType: 'string', kind: 'input', defaultValue: '按鈕已觸發！' }
    ]
  },
  {
    type: 'ui.toast',
    category: 'ui',
    label: '彈出提示 Toast',
    shape: 'statement',
    accentColor: '#18181b',
    slots: [{ name: 'text', label: '訊息', valueType: 'string', kind: 'input', defaultValue: '操作完成' }]
  },

  // 7. Canvas & Media
  {
    type: 'canvas.create',
    category: 'canvas',
    label: '建立 2D 畫布',
    shape: 'statement',
    accentColor: '#27272a',
    slots: [
      { name: 'width', label: '寬度', valueType: 'number', kind: 'input', defaultValue: '300' },
      { name: 'height', label: '高度', valueType: 'number', kind: 'input', defaultValue: '180' }
    ]
  },
  {
    type: 'canvas.rect',
    category: 'canvas',
    label: '繪製矩形',
    shape: 'statement',
    accentColor: '#27272a',
    slots: [
      { name: 'x', label: 'X', valueType: 'number', kind: 'input', defaultValue: '24' },
      { name: 'y', label: 'Y', valueType: 'number', kind: 'input', defaultValue: '24' },
      { name: 'w', label: '寬', valueType: 'number', kind: 'input', defaultValue: '80' },
      { name: 'h', label: '高', valueType: 'number', kind: 'input', defaultValue: '50' }
    ]
  },
  {
    type: 'audio.beep',
    category: 'canvas',
    label: '播放提示音',
    shape: 'statement',
    accentColor: '#27272a',
    slots: [
      { name: 'freq', label: '頻率 Hz', valueType: 'number', kind: 'input', defaultValue: '523' },
      { name: 'ms', label: '時長 ms', valueType: 'number', kind: 'input', defaultValue: '160' }
    ]
  },

  // 8. Network
  {
    type: 'net.http_fetch',
    category: 'net',
    label: 'HTTP GET 請求',
    shape: 'statement',
    accentColor: '#0f172a',
    slots: [
      { name: 'url', label: '網址', valueType: 'string', kind: 'input', defaultValue: 'https://api.github.com/zen' },
      { name: 'useProxy', label: '跨網域代理', valueType: 'boolean', kind: 'select', defaultValue: 'false', options: [{ label: '關閉', value: 'false' }, { label: '啟用', value: 'true' }] }
    ]
  },

  // 9. Storage & System
  {
    type: 'sys.storage_set',
    category: 'storage',
    label: '儲存本地資料',
    shape: 'statement',
    accentColor: '#334155',
    slots: [
      { name: 'key', label: '鍵名', valueType: 'string', kind: 'input', defaultValue: 'score' },
      { name: 'value', label: '數值', valueType: 'string', kind: 'input', defaultValue: '100' }
    ]
  },

  // 10. Debug
  {
    type: 'debug.log',
    category: 'debug',
    label: '輸出日誌',
    shape: 'statement',
    accentColor: '#16a34a',
    slots: [{ name: 'message', label: '訊息', valueType: 'string', kind: 'input', defaultValue: '除錯訊息' }]
  },
  {
    type: 'debug.timer_start',
    category: 'debug',
    label: '開始計時',
    shape: 'statement',
    accentColor: '#16a34a',
    slots: [{ name: 'label', label: '標籤', valueType: 'string', kind: 'input', defaultValue: 'task' }]
  },
  {
    type: 'debug.timer_end',
    category: 'debug',
    label: '結束計時',
    shape: 'statement',
    accentColor: '#16a34a',
    slots: [{ name: 'label', label: '標籤', valueType: 'string', kind: 'input', defaultValue: 'task' }]
  }
];
