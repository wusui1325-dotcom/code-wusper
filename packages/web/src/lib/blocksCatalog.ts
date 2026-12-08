// Full 10-category built-in block catalog (332 compilable blocks) aligned with @code-wusper/engine contract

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
  emit?: string;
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
  {
    "type": "event.on_start",
    "category": "events",
    "label": "當程式啟動時",
    "shape": "hat",
    "accentColor": "#0a0a0a",
    "emit": "console.info(\"▶ 程式啟動\");"
  },
  {
    "type": "event.on_stop",
    "category": "events",
    "label": "當程式停止時",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.signal.addEventListener(\"abort\", () => {\n{{body}}\n});",
    "branches": [
      {
        "name": "body",
        "label": "清理"
      }
    ]
  },
  {
    "type": "event.on_frame",
    "category": "events",
    "label": "每一幀更新",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "(function __f(){ if(wb.signal.aborted) return;\n{{body}}\nrequestAnimationFrame(__f); })();",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_resize",
    "category": "events",
    "label": "當視窗尺寸變更",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "window.addEventListener(\"resize\", () => {\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_visibility",
    "category": "events",
    "label": "當分頁可見度切換",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "document.addEventListener(\"visibilitychange\", () => {\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_online",
    "category": "events",
    "label": "當恢復連線時",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "window.addEventListener(\"online\", () => {\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_offline",
    "category": "events",
    "label": "當網路斷線時",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "window.addEventListener(\"offline\", () => {\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_hashchange",
    "category": "events",
    "label": "當網址雜湊變更",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "window.addEventListener(\"hashchange\", () => {\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.timeout",
    "category": "events",
    "label": "延遲後執行",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.setTimeout(async () => {\n{{body}}\n}, Number({{ms}}));",
    "slots": [
      {
        "name": "ms",
        "label": "毫秒",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1000"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.interval",
    "category": "events",
    "label": "固定間隔重複執行",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.setInterval(async () => {\n{{body}}\n}, Number({{ms}}));",
    "slots": [
      {
        "name": "ms",
        "label": "毫秒",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1000"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.clear_timer",
    "category": "events",
    "label": "取消計時器",
    "shape": "statement",
    "accentColor": "#0a0a0a",
    "emit": "clearTimeout(Number({{id}})); clearInterval(Number({{id}}));",
    "slots": [
      {
        "name": "id",
        "label": "計時器ID",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      }
    ]
  },
  {
    "type": "event.every_second",
    "category": "events",
    "label": "每秒執行一次",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.setInterval(async () => {\n{{body}}\n}, 1000);",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.after_frames",
    "category": "events",
    "label": "等待下一畫面幀",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "requestAnimationFrame(async () => {\n{{body}}\n});",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.debounce",
    "category": "events",
    "label": "防抖延遲執行",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "clearTimeout(__state[\"__db_\"+{{key}}]); __state[\"__db_\"+{{key}}] = wb.setTimeout(async () => {\n{{body}}\n}, Number({{ms}}));",
    "slots": [
      {
        "name": "key",
        "label": "名稱",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "d1"
      },
      {
        "name": "ms",
        "label": "毫秒",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "300"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.throttle",
    "category": "events",
    "label": "節流限制執行",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "if (Date.now() - (__state[\"__th_\"+{{key}}]||0) >= Number({{ms}})) { __state[\"__th_\"+{{key}}] = Date.now();\n{{body}}\n}",
    "slots": [
      {
        "name": "key",
        "label": "名稱",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "t1"
      },
      {
        "name": "ms",
        "label": "毫秒",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "500"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_key",
    "category": "events",
    "label": "當按下指定按鍵",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.onKey({{key}}, async () => {\n{{body}}\n});",
    "slots": [
      {
        "name": "key",
        "label": "按鍵",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "Enter"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_keyup",
    "category": "events",
    "label": "當放開指定按鍵",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "window.addEventListener(\"keyup\", async (e) => { if(e.key === {{key}}) {\n{{body}}\n}}, { signal: wb.signal });",
    "slots": [
      {
        "name": "key",
        "label": "按鍵",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "Enter"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_key_any",
    "category": "events",
    "label": "當按下任意鍵",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.onKey(\"\", async (k) => { __state[\"lastKey\"] = k;\n{{body}}\n});",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_enter",
    "category": "events",
    "label": "當按下 Enter 鍵",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.onKey(\"Enter\", async () => {\n{{body}}\n});",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_escape",
    "category": "events",
    "label": "當按下 Esc 鍵",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.onKey(\"Escape\", async () => {\n{{body}}\n});",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_space",
    "category": "events",
    "label": "當按下空白鍵",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.onKey(\" \", async () => {\n{{body}}\n});",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_arrow",
    "category": "events",
    "label": "當按下方向鍵",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.onKey({{dir}}, async () => {\n{{body}}\n});",
    "slots": [
      {
        "name": "dir",
        "label": "方向",
        "valueType": "string",
        "kind": "select",
        "defaultValue": "ArrowRight",
        "options": [
          {
            "label": "上",
            "value": "ArrowUp"
          },
          {
            "label": "下",
            "value": "ArrowDown"
          },
          {
            "label": "左",
            "value": "ArrowLeft"
          },
          {
            "label": "右",
            "value": "ArrowRight"
          }
        ]
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_click",
    "category": "events",
    "label": "當點擊畫面任意處",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.root.addEventListener(\"click\", async (e) => { __state[\"mouseX\"] = e.clientX; __state[\"mouseY\"] = e.clientY;\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_dblclick",
    "category": "events",
    "label": "當雙擊畫面",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.root.addEventListener(\"dblclick\", async () => {\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_mousemove",
    "category": "events",
    "label": "當滑鼠移動時",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.root.addEventListener(\"mousemove\", (e) => { __state[\"mouseX\"] = e.clientX; __state[\"mouseY\"] = e.clientY;\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_mousedown",
    "category": "events",
    "label": "當滑鼠按下時",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.root.addEventListener(\"mousedown\", () => {\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_mouseup",
    "category": "events",
    "label": "當滑鼠放開時",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.root.addEventListener(\"mouseup\", () => {\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_wheel",
    "category": "events",
    "label": "當滾輪捲動時",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.root.addEventListener(\"wheel\", (e) => { __state[\"wheelDelta\"] = e.deltaY;\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_touchstart",
    "category": "events",
    "label": "當觸控開始時",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.root.addEventListener(\"touchstart\", () => {\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.on_touchmove",
    "category": "events",
    "label": "當觸控滑動時",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.root.addEventListener(\"touchmove\", () => {\n{{body}}\n}, { signal: wb.signal });",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "event.broadcast",
    "category": "events",
    "label": "發送自訂廣播事件",
    "shape": "statement",
    "accentColor": "#0a0a0a",
    "emit": "wb.broadcast({{name}}, {{payload}});",
    "slots": [
      {
        "name": "name",
        "label": "事件名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "ping"
      },
      {
        "name": "payload",
        "label": "資料",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "ok"
      }
    ]
  },
  {
    "type": "event.on_broadcast",
    "category": "events",
    "label": "接收自訂廣播事件",
    "shape": "c-block",
    "accentColor": "#0a0a0a",
    "emit": "wb.onBroadcast({{name}}, async (data) => { __state[\"eventData\"] = data;\n{{body}}\n});",
    "slots": [
      {
        "name": "name",
        "label": "事件名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "ping"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "control.if",
    "category": "control",
    "label": "如果條件成立",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "if (Boolean({{cond}})) {\n{{body}}\n}",
    "slots": [
      {
        "name": "cond",
        "label": "條件",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "true"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "control.if_else",
    "category": "control",
    "label": "如果 / 否則",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "if (Boolean({{cond}})) {\n{{body}}\n} else {\n{{else}}\n}",
    "slots": [
      {
        "name": "cond",
        "label": "條件",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "true"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "成立時"
      },
      {
        "name": "else",
        "label": "否則"
      }
    ]
  },
  {
    "type": "control.unless",
    "category": "control",
    "label": "除非條件成立否則執行",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "if (!Boolean({{cond}})) {\n{{body}}\n}",
    "slots": [
      {
        "name": "cond",
        "label": "條件",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "false"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "control.ternary",
    "category": "control",
    "label": "條件三元選擇",
    "shape": "expression",
    "accentColor": "#374151",
    "emit": "(Boolean({{cond}}) ? {{a}} : {{b}})",
    "returnType": "any",
    "slots": [
      {
        "name": "cond",
        "label": "條件",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "true"
      },
      {
        "name": "a",
        "label": "真值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "是"
      },
      {
        "name": "b",
        "label": "假值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "否"
      }
    ]
  },
  {
    "type": "control.switch_case",
    "category": "control",
    "label": "多分支比對",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "if (String({{val}}) === String({{match}})) {\n{{body}}\n} else {\n{{else}}\n}",
    "slots": [
      {
        "name": "val",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "1"
      },
      {
        "name": "match",
        "label": "比對值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "1"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "符合時"
      },
      {
        "name": "else",
        "label": "預設"
      }
    ]
  },
  {
    "type": "control.guard",
    "category": "control",
    "label": "前置守衛檢查",
    "shape": "statement",
    "accentColor": "#374151",
    "emit": "if (!Boolean({{cond}})) throw new Error(String({{msg}}));",
    "slots": [
      {
        "name": "cond",
        "label": "條件",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "true"
      },
      {
        "name": "msg",
        "label": "失敗訊息",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "條件未滿足"
      }
    ]
  },
  {
    "type": "control.repeat",
    "category": "control",
    "label": "重複執行次數",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "{ const __t0=Date.now(); for(let __i=1;__i<=Number({{times}});__i++){ wb.loopGuard(__t0,__i); __state[\"index\"]=__i;\n{{body}}\n}}",
    "slots": [
      {
        "name": "times",
        "label": "次數",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "control.while",
    "category": "control",
    "label": "當條件為真時重複",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "{ const __t0=Date.now(); let __c=0; while(Boolean({{cond}})){ wb.loopGuard(__t0,++__c);\n{{body}}\n}}",
    "slots": [
      {
        "name": "cond",
        "label": "條件",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "false"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "control.do_while",
    "category": "control",
    "label": "先執行一次再重複",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "{ const __t0=Date.now(); let __c=0; do{ wb.loopGuard(__t0,++__c);\n{{body}}\n} while(Boolean({{cond}})); }",
    "slots": [
      {
        "name": "cond",
        "label": "條件",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "false"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "control.for_range",
    "category": "control",
    "label": "計數範圍迴圈",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "{ const __t0=Date.now(); let __c=0; for(let __i=Number({{from}});__i<Number({{to}});__i+=Math.max(1,Number({{step}}))){ wb.loopGuard(__t0,++__c); __state[\"i\"]=__i;\n{{body}}\n}}",
    "slots": [
      {
        "name": "from",
        "label": "起點",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "to",
        "label": "終點",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "5"
      },
      {
        "name": "step",
        "label": "步長",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "control.for_each",
    "category": "control",
    "label": "遍歷陣列項目",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "{ const __t0=Date.now(); let __c=0; for(const __item of (Array.isArray(__state[{{arr}}])?__state[{{arr}}]:[])){ wb.loopGuard(__t0,++__c); __state[\"item\"]=__item;\n{{body}}\n}}",
    "slots": [
      {
        "name": "arr",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "list"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "control.for_entries",
    "category": "control",
    "label": "遍歷物件鍵值",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "{ const __t0=Date.now(); let __c=0; for(const [__k,__v] of Object.entries(__state[{{obj}}]||{})){ wb.loopGuard(__t0,++__c); __state[\"key\"]=__k; __state[\"value\"]=__v;\n{{body}}\n}}",
    "slots": [
      {
        "name": "obj",
        "label": "物件變數",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "obj"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "control.for_chars",
    "category": "control",
    "label": "逐字遍歷字串",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "{ const __t0=Date.now(); let __c=0; for(const __ch of String({{text}})){ wb.loopGuard(__t0,++__c); __state[\"char\"]=__ch;\n{{body}}\n}}",
    "slots": [
      {
        "name": "text",
        "label": "字串",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "ABC"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "control.break",
    "category": "control",
    "label": "中斷目前迴圈",
    "shape": "statement",
    "accentColor": "#374151",
    "emit": "break;"
  },
  {
    "type": "control.continue",
    "category": "control",
    "label": "跳至下一輪迴圈",
    "shape": "statement",
    "accentColor": "#374151",
    "emit": "continue;"
  },
  {
    "type": "control.wait",
    "category": "control",
    "label": "等待毫秒",
    "shape": "statement",
    "accentColor": "#374151",
    "emit": "await wb.wait(Number({{ms}}));",
    "slots": [
      {
        "name": "ms",
        "label": "毫秒",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "500"
      }
    ]
  },
  {
    "type": "control.wait_sec",
    "category": "control",
    "label": "等待秒數",
    "shape": "statement",
    "accentColor": "#374151",
    "emit": "await wb.wait(Number({{sec}}) * 1000);",
    "slots": [
      {
        "name": "sec",
        "label": "秒",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1"
      }
    ]
  },
  {
    "type": "control.wait_until",
    "category": "control",
    "label": "等待直到條件成立",
    "shape": "statement",
    "accentColor": "#374151",
    "emit": "{ const __t0=Date.now(); let __c=0; while(!Boolean({{cond}})){ wb.loopGuard(__t0,++__c); await wb.wait(50); }}",
    "slots": [
      {
        "name": "cond",
        "label": "條件",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "true"
      }
    ]
  },
  {
    "type": "control.next_frame",
    "category": "control",
    "label": "等待下一個渲染幀",
    "shape": "statement",
    "accentColor": "#374151",
    "emit": "await new Promise(r => requestAnimationFrame(r));"
  },
  {
    "type": "control.microtask",
    "category": "control",
    "label": "排入微任務佇列",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "queueMicrotask(async () => {\n{{body}}\n});",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "control.parallel",
    "category": "control",
    "label": "並行執行兩組區塊",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "await Promise.all([(async()=>{\n{{body}}\n})(), (async()=>{\n{{else}}\n})()]);",
    "branches": [
      {
        "name": "body",
        "label": "分支 A"
      },
      {
        "name": "else",
        "label": "分支 B"
      }
    ]
  },
  {
    "type": "control.race",
    "category": "control",
    "label": "競速執行兩組區塊",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "await Promise.race([(async()=>{\n{{body}}\n})(), (async()=>{\n{{else}}\n})()]);",
    "branches": [
      {
        "name": "body",
        "label": "分支 A"
      },
      {
        "name": "else",
        "label": "分支 B"
      }
    ]
  },
  {
    "type": "control.retry",
    "category": "control",
    "label": "失敗自動重試",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "{ for(let __r=0;__r<Number({{times}});__r++){ try{\n{{body}}\nbreak;} catch(__e){ if(__r===Number({{times}})-1) throw __e; await wb.wait(200); }}}",
    "slots": [
      {
        "name": "times",
        "label": "重試次數",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "嘗試"
      }
    ]
  },
  {
    "type": "control.timeout_wrap",
    "category": "control",
    "label": "限時執行超時中斷",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "await Promise.race([(async()=>{\n{{body}}\n})(), wb.wait(Number({{ms}})).then(()=>{throw new Error(\"操作超時\");})]);",
    "slots": [
      {
        "name": "ms",
        "label": "上限毫秒",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3000"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "control.try_catch",
    "category": "control",
    "label": "錯誤捕獲 Try / Catch",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "try {\n{{body}}\n} catch (__err) { __state[\"lastError\"] = __err.message || String(__err);\n{{catch}}\n}",
    "branches": [
      {
        "name": "body",
        "label": "嘗試"
      },
      {
        "name": "catch",
        "label": "出錯時"
      }
    ]
  },
  {
    "type": "control.try_finally",
    "category": "control",
    "label": "確保收尾 Try / Finally",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "try {\n{{body}}\n} finally {\n{{else}}\n}",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      },
      {
        "name": "else",
        "label": "總是收尾"
      }
    ]
  },
  {
    "type": "control.throw",
    "category": "control",
    "label": "主動拋出錯誤",
    "shape": "statement",
    "accentColor": "#374151",
    "emit": "throw new Error(String({{msg}}));",
    "slots": [
      {
        "name": "msg",
        "label": "錯誤訊息",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "發生錯誤"
      }
    ]
  },
  {
    "type": "control.return_early",
    "category": "control",
    "label": "提前結束目前執行",
    "shape": "statement",
    "accentColor": "#374151",
    "emit": "return;"
  },
  {
    "type": "control.noop",
    "category": "control",
    "label": "空白佔位積木",
    "shape": "statement",
    "accentColor": "#374151",
    "emit": "/* noop */"
  },
  {
    "type": "control.once",
    "category": "control",
    "label": "僅執行一次",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "if(!__state[\"__once_\"+{{key}}]){ __state[\"__once_\"+{{key}}]=true;\n{{body}}\n}",
    "slots": [
      {
        "name": "key",
        "label": "識別碼",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "init1"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "control.rate_limit",
    "category": "control",
    "label": "限流區塊",
    "shape": "c-block",
    "accentColor": "#374151",
    "emit": "if(Date.now()-(__state[\"__rl_\"+{{key}}]||0)>=Number({{ms}})){ __state[\"__rl_\"+{{key}}]=Date.now();\n{{body}}\n}",
    "slots": [
      {
        "name": "key",
        "label": "名稱",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "rl1"
      },
      {
        "name": "ms",
        "label": "間隔毫秒",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1000"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "control.state_set",
    "category": "control",
    "label": "切換狀態機狀態",
    "shape": "statement",
    "accentColor": "#374151",
    "emit": "__state[\"__fsm\"] = String({{state}}); wb.broadcast(\"fsm:change\", __state[\"__fsm\"]);",
    "slots": [
      {
        "name": "state",
        "label": "目標狀態",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "ready"
      }
    ]
  },
  {
    "type": "data.set_var",
    "category": "data",
    "label": "設定變數",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "__state[{{name}}] = {{value}};",
    "slots": [
      {
        "name": "name",
        "label": "名稱",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "count"
      },
      {
        "name": "value",
        "label": "數值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "0"
      }
    ]
  },
  {
    "type": "data.get_var",
    "category": "data",
    "label": "讀取變數",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "(__state[{{name}}])",
    "returnType": "any",
    "slots": [
      {
        "name": "name",
        "label": "名稱",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "count"
      }
    ]
  },
  {
    "type": "data.inc_var",
    "category": "data",
    "label": "變數遞增",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "__state[{{name}}] = Number(__state[{{name}}] || 0) + Number({{by}});",
    "slots": [
      {
        "name": "name",
        "label": "名稱",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "count"
      },
      {
        "name": "by",
        "label": "增量",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1"
      }
    ]
  },
  {
    "type": "data.dec_var",
    "category": "data",
    "label": "變數遞減",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "__state[{{name}}] = Number(__state[{{name}}] || 0) - Number({{by}});",
    "slots": [
      {
        "name": "name",
        "label": "名稱",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "count"
      },
      {
        "name": "by",
        "label": "減量",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1"
      }
    ]
  },
  {
    "type": "data.toggle_var",
    "category": "data",
    "label": "布林變數反轉",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "__state[{{name}}] = !Boolean(__state[{{name}}]);",
    "slots": [
      {
        "name": "name",
        "label": "名稱",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "flag"
      }
    ]
  },
  {
    "type": "data.delete_var",
    "category": "data",
    "label": "刪除變數",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "delete __state[{{name}}];",
    "slots": [
      {
        "name": "name",
        "label": "名稱",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "temp"
      }
    ]
  },
  {
    "type": "data.has_var",
    "category": "data",
    "label": "變數是否存在",
    "shape": "boolean",
    "accentColor": "#4b5563",
    "emit": "({{name}} in __state)",
    "returnType": "boolean",
    "slots": [
      {
        "name": "name",
        "label": "名稱",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "count"
      }
    ]
  },
  {
    "type": "data.const_val",
    "category": "data",
    "label": "常數文字值",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "({{val}})",
    "returnType": "string",
    "slots": [
      {
        "name": "val",
        "label": "值",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "Hello"
      }
    ]
  },
  {
    "type": "data.const_num",
    "category": "data",
    "label": "常數數值",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "Number({{val}})",
    "returnType": "number",
    "slots": [
      {
        "name": "val",
        "label": "數字",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "42"
      }
    ]
  },
  {
    "type": "data.typeof",
    "category": "data",
    "label": "取得資料型別",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "(typeof ({{val}}))",
    "returnType": "string",
    "slots": [
      {
        "name": "val",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": ""
      }
    ]
  },
  {
    "type": "data.to_number",
    "category": "data",
    "label": "轉為數字",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "Number({{val}})",
    "returnType": "number",
    "slots": [
      {
        "name": "val",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "0"
      }
    ]
  },
  {
    "type": "data.to_string",
    "category": "data",
    "label": "轉為字串",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "String({{val}})",
    "returnType": "string",
    "slots": [
      {
        "name": "val",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": ""
      }
    ]
  },
  {
    "type": "data.to_bool",
    "category": "data",
    "label": "轉為布林值",
    "shape": "boolean",
    "accentColor": "#4b5563",
    "emit": "Boolean({{val}})",
    "returnType": "boolean",
    "slots": [
      {
        "name": "val",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "true"
      }
    ]
  },
  {
    "type": "data.arr_create",
    "category": "data",
    "label": "建立空陣列",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "__state[{{name}}] = [];",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      }
    ]
  },
  {
    "type": "data.arr_from_csv",
    "category": "data",
    "label": "由逗號文字建立陣列",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "__state[{{name}}] = String({{csv}}).split(\",\").map(s=>s.trim());",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      },
      {
        "name": "csv",
        "label": "項目",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "A,B,C"
      }
    ]
  },
  {
    "type": "data.arr_push",
    "category": "data",
    "label": "陣列尾端加入項目",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "(__state[{{name}}] = __state[{{name}}] || []).push({{item}});",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      },
      {
        "name": "item",
        "label": "項目",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "newItem"
      }
    ]
  },
  {
    "type": "data.arr_pop",
    "category": "data",
    "label": "移除陣列最後一項",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "(__state[{{name}}] || []).pop();",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      }
    ]
  },
  {
    "type": "data.arr_shift",
    "category": "data",
    "label": "移除陣列第一項",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "(__state[{{name}}] || []).shift();",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      }
    ]
  },
  {
    "type": "data.arr_unshift",
    "category": "data",
    "label": "陣列前端加入項目",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "(__state[{{name}}] = __state[{{name}}] || []).unshift({{item}});",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      },
      {
        "name": "item",
        "label": "項目",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "first"
      }
    ]
  },
  {
    "type": "data.arr_get",
    "category": "data",
    "label": "讀取陣列指定索引",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "((__state[{{name}}] || [])[Number({{idx}})])",
    "returnType": "any",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      },
      {
        "name": "idx",
        "label": "索引",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      }
    ]
  },
  {
    "type": "data.arr_set",
    "category": "data",
    "label": "修改陣列指定索引",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "(__state[{{name}}] = __state[{{name}}] || [])[Number({{idx}})] = {{val}};",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      },
      {
        "name": "idx",
        "label": "索引",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "val",
        "label": "新值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "x"
      }
    ]
  },
  {
    "type": "data.arr_len",
    "category": "data",
    "label": "取得陣列長度",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "((__state[{{name}}] || []).length)",
    "returnType": "number",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      }
    ]
  },
  {
    "type": "data.arr_join",
    "category": "data",
    "label": "陣列合併為字串",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "((__state[{{name}}] || []).join(String({{sep}})))",
    "returnType": "string",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      },
      {
        "name": "sep",
        "label": "分隔符",
        "valueType": "string",
        "kind": "input",
        "defaultValue": ", "
      }
    ]
  },
  {
    "type": "data.arr_reverse",
    "category": "data",
    "label": "反轉陣列順序",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "(__state[{{name}}] || []).reverse();",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      }
    ]
  },
  {
    "type": "data.arr_sort",
    "category": "data",
    "label": "排序陣列",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "(__state[{{name}}] || []).sort();",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      }
    ]
  },
  {
    "type": "data.arr_unique",
    "category": "data",
    "label": "陣列去除重複",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "__state[{{name}}] = Array.from(new Set(__state[{{name}}] || []));",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      }
    ]
  },
  {
    "type": "data.arr_includes",
    "category": "data",
    "label": "陣列是否包含項目",
    "shape": "boolean",
    "accentColor": "#4b5563",
    "emit": "((__state[{{name}}] || []).includes({{item}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      },
      {
        "name": "item",
        "label": "項目",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "A"
      }
    ]
  },
  {
    "type": "data.arr_shuffle",
    "category": "data",
    "label": "隨機洗牌陣列",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "(__state[{{name}}] || []).sort(() => Math.random() - 0.5);",
    "slots": [
      {
        "name": "name",
        "label": "陣列變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "list"
      }
    ]
  },
  {
    "type": "data.obj_create",
    "category": "data",
    "label": "建立空物件字典",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "__state[{{name}}] = {};",
    "slots": [
      {
        "name": "name",
        "label": "物件變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "obj"
      }
    ]
  },
  {
    "type": "data.obj_set",
    "category": "data",
    "label": "設定物件屬性",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "(__state[{{name}}] = __state[{{name}}] || {})[String({{key}})] = {{val}};",
    "slots": [
      {
        "name": "name",
        "label": "物件變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "obj"
      },
      {
        "name": "key",
        "label": "鍵",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "title"
      },
      {
        "name": "val",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "hello"
      }
    ]
  },
  {
    "type": "data.obj_get",
    "category": "data",
    "label": "讀取物件屬性",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "((__state[{{name}}] || {})[String({{key}})])",
    "returnType": "any",
    "slots": [
      {
        "name": "name",
        "label": "物件變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "obj"
      },
      {
        "name": "key",
        "label": "鍵",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "title"
      }
    ]
  },
  {
    "type": "data.obj_delete",
    "category": "data",
    "label": "刪除物件屬性",
    "shape": "statement",
    "accentColor": "#4b5563",
    "emit": "if(__state[{{name}}]) delete __state[{{name}}][String({{key}})];",
    "slots": [
      {
        "name": "name",
        "label": "物件變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "obj"
      },
      {
        "name": "key",
        "label": "鍵",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "title"
      }
    ]
  },
  {
    "type": "data.obj_keys",
    "category": "data",
    "label": "取得物件所有鍵名",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "Object.keys(__state[{{name}}] || {})",
    "returnType": "array",
    "slots": [
      {
        "name": "name",
        "label": "物件變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "obj"
      }
    ]
  },
  {
    "type": "data.obj_values",
    "category": "data",
    "label": "取得物件所有值",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "Object.values(__state[{{name}}] || {})",
    "returnType": "array",
    "slots": [
      {
        "name": "name",
        "label": "物件變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "obj"
      }
    ]
  },
  {
    "type": "data.json_parse",
    "category": "data",
    "label": "解析 JSON 字串",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "JSON.parse(String({{raw}}))",
    "returnType": "object",
    "slots": [
      {
        "name": "raw",
        "label": "JSON",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "{\"a\":1}"
      }
    ]
  },
  {
    "type": "data.json_stringify",
    "category": "data",
    "label": "序列化為 JSON",
    "shape": "expression",
    "accentColor": "#4b5563",
    "emit": "JSON.stringify({{val}}, null, 2)",
    "returnType": "string",
    "slots": [
      {
        "name": "val",
        "label": "資料",
        "valueType": "any",
        "kind": "input",
        "defaultValue": ""
      }
    ]
  },
  {
    "type": "fn.define",
    "category": "functions",
    "label": "定義無參數函數",
    "shape": "c-block",
    "accentColor": "#52525b",
    "emit": "__fns[{{name}}] = async () => {\n{{body}}\n};",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "myFunc"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "fn.define_1",
    "category": "functions",
    "label": "定義單參數函數",
    "shape": "c-block",
    "accentColor": "#52525b",
    "emit": "__fns[{{name}}] = async (__a1) => { __state[{{p1}}] = __a1;\n{{body}}\n};",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "greet"
      },
      {
        "name": "p1",
        "label": "參數1",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "arg1"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "fn.define_2",
    "category": "functions",
    "label": "定義雙參數函數",
    "shape": "c-block",
    "accentColor": "#52525b",
    "emit": "__fns[{{name}}] = async (__a1, __a2) => { __state[{{p1}}] = __a1; __state[{{p2}}] = __a2;\n{{body}}\n};",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "calc"
      },
      {
        "name": "p1",
        "label": "參數1",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "a"
      },
      {
        "name": "p2",
        "label": "參數2",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "b"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "fn.define_async",
    "category": "functions",
    "label": "定義非同步任務",
    "shape": "c-block",
    "accentColor": "#52525b",
    "emit": "__fns[{{name}}] = async () => {\n{{body}}\n};",
    "slots": [
      {
        "name": "name",
        "label": "任務名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "fetchTask"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "非同步內容"
      }
    ]
  },
  {
    "type": "fn.call",
    "category": "functions",
    "label": "呼叫函數",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "if (__fns[{{name}}]) await __fns[{{name}}]();",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "myFunc"
      }
    ]
  },
  {
    "type": "fn.call_1",
    "category": "functions",
    "label": "呼叫函數（1 參數）",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "if (__fns[{{name}}]) await __fns[{{name}}]({{a1}});",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "greet"
      },
      {
        "name": "a1",
        "label": "參數1",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "World"
      }
    ]
  },
  {
    "type": "fn.call_2",
    "category": "functions",
    "label": "呼叫函數（2 參數）",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "if (__fns[{{name}}]) await __fns[{{name}}]({{a1}}, {{a2}});",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "calc"
      },
      {
        "name": "a1",
        "label": "參數1",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "10"
      },
      {
        "name": "a2",
        "label": "參數2",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "20"
      }
    ]
  },
  {
    "type": "fn.call_expr",
    "category": "functions",
    "label": "呼叫函數並取得回傳值",
    "shape": "expression",
    "accentColor": "#52525b",
    "emit": "(__fns[{{name}}] ? await __fns[{{name}}]() : undefined)",
    "returnType": "any",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "myFunc"
      }
    ]
  },
  {
    "type": "fn.return",
    "category": "functions",
    "label": "回傳結果值",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "return ({{val}});",
    "slots": [
      {
        "name": "val",
        "label": "回傳值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "0"
      }
    ]
  },
  {
    "type": "fn.return_void",
    "category": "functions",
    "label": "直接結束函數",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "return;"
  },
  {
    "type": "fn.defer",
    "category": "functions",
    "label": "延後呼叫函數",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "wb.setTimeout(() => __fns[{{name}}] && __fns[{{name}}](), Number({{ms}}));",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "myFunc"
      },
      {
        "name": "ms",
        "label": "毫秒",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "300"
      }
    ]
  },
  {
    "type": "fn.once_call",
    "category": "functions",
    "label": "僅首次呼叫函數",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "if(!__state[\"__fn1_\"+{{name}}] && __fns[{{name}}]){ __state[\"__fn1_\"+{{name}}]=true; await __fns[{{name}}](); }",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "myFunc"
      }
    ]
  },
  {
    "type": "fn.try_call",
    "category": "functions",
    "label": "安全呼叫函數（忽略錯誤）",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "try { if(__fns[{{name}}]) await __fns[{{name}}](); } catch(__e) { console.warn(__e.message); }",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "myFunc"
      }
    ]
  },
  {
    "type": "fn.benchmark",
    "category": "functions",
    "label": "測量函數執行耗時",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "{ const __t=performance.now(); if(__fns[{{name}}]) await __fns[{{name}}](); console.info({{name}}+\" 耗時 \"+(performance.now()-__t).toFixed(2)+\"ms\"); }",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "myFunc"
      }
    ]
  },
  {
    "type": "fn.exists",
    "category": "functions",
    "label": "檢查函數是否已定義",
    "shape": "boolean",
    "accentColor": "#52525b",
    "emit": "(typeof __fns[{{name}}] === \"function\")",
    "returnType": "boolean",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "myFunc"
      }
    ]
  },
  {
    "type": "fn.delete",
    "category": "functions",
    "label": "移除已定義函數",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "delete __fns[{{name}}];",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "myFunc"
      }
    ]
  },
  {
    "type": "fn.repeat_call",
    "category": "functions",
    "label": "連續呼叫函數多次",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "{ for(let __i=0;__i<Number({{n}});__i++) if(__fns[{{name}}]) await __fns[{{name}}](); }",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "myFunc"
      },
      {
        "name": "n",
        "label": "次數",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      }
    ]
  },
  {
    "type": "fn.interval_call",
    "category": "functions",
    "label": "定時循環呼叫函數",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "wb.setInterval(() => __fns[{{name}}] && __fns[{{name}}](), Number({{ms}}));",
    "slots": [
      {
        "name": "name",
        "label": "函數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "myFunc"
      },
      {
        "name": "ms",
        "label": "間隔毫秒",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1000"
      }
    ]
  },
  {
    "type": "fn.pipe2",
    "category": "functions",
    "label": "依序串接兩函數",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "if(__fns[{{f1}}]) await __fns[{{f1}}](); if(__fns[{{f2}}]) await __fns[{{f2}}]();",
    "slots": [
      {
        "name": "f1",
        "label": "函數1",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "step1"
      },
      {
        "name": "f2",
        "label": "函數2",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "step2"
      }
    ]
  },
  {
    "type": "fn.parallel2",
    "category": "functions",
    "label": "同時並行呼叫兩函數",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "await Promise.all([__fns[{{f1}}]?.(), __fns[{{f2}}]?.()]);",
    "slots": [
      {
        "name": "f1",
        "label": "函數1",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "a"
      },
      {
        "name": "f2",
        "label": "函數2",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "b"
      }
    ]
  },
  {
    "type": "fn.export_val",
    "category": "functions",
    "label": "匯出全域共享值",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "__state[\"__exp_\"+{{key}}] = {{val}};",
    "slots": [
      {
        "name": "key",
        "label": "名稱",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "shared"
      },
      {
        "name": "val",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "1"
      }
    ]
  },
  {
    "type": "fn.import_val",
    "category": "functions",
    "label": "匯入全域共享值",
    "shape": "expression",
    "accentColor": "#52525b",
    "emit": "(__state[\"__exp_\"+{{key}}])",
    "returnType": "any",
    "slots": [
      {
        "name": "key",
        "label": "名稱",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "shared"
      }
    ]
  },
  {
    "type": "fn.hook_on",
    "category": "functions",
    "label": "註冊生命週期鉤子",
    "shape": "c-block",
    "accentColor": "#52525b",
    "emit": "wb.onBroadcast(\"hook:\"+{{hook}}, async () => {\n{{body}}\n});",
    "slots": [
      {
        "name": "hook",
        "label": "鉤子名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "beforeSave"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "fn.hook_emit",
    "category": "functions",
    "label": "觸發生命週期鉤子",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "wb.broadcast(\"hook:\"+{{hook}});",
    "slots": [
      {
        "name": "hook",
        "label": "鉤子名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "beforeSave"
      }
    ]
  },
  {
    "type": "fn.store_set",
    "category": "functions",
    "label": "寫入共享狀態槽",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "__state[\"__store_\"+{{slot}}] = {{val}}; wb.broadcast(\"store:\"+{{slot}}, {{val}});",
    "slots": [
      {
        "name": "slot",
        "label": "槽名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "app"
      },
      {
        "name": "val",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "{}"
      }
    ]
  },
  {
    "type": "fn.store_get",
    "category": "functions",
    "label": "讀取共享狀態槽",
    "shape": "expression",
    "accentColor": "#52525b",
    "emit": "(__state[\"__store_\"+{{slot}}])",
    "returnType": "any",
    "slots": [
      {
        "name": "slot",
        "label": "槽名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "app"
      }
    ]
  },
  {
    "type": "fn.store_sub",
    "category": "functions",
    "label": "訂閱共享狀態變更",
    "shape": "c-block",
    "accentColor": "#52525b",
    "emit": "wb.onBroadcast(\"store:\"+{{slot}}, async () => {\n{{body}}\n});",
    "slots": [
      {
        "name": "slot",
        "label": "槽名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "app"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "變更時"
      }
    ]
  },
  {
    "type": "fn.memo_set",
    "category": "functions",
    "label": "寫入記憶化快取",
    "shape": "statement",
    "accentColor": "#52525b",
    "emit": "__state[\"__memo_\"+{{k}}] = {{v}};",
    "slots": [
      {
        "name": "k",
        "label": "鍵",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "m1"
      },
      {
        "name": "v",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "0"
      }
    ]
  },
  {
    "type": "fn.memo_get",
    "category": "functions",
    "label": "讀取記憶化快取",
    "shape": "expression",
    "accentColor": "#52525b",
    "emit": "(__state[\"__memo_\"+{{k}}])",
    "returnType": "any",
    "slots": [
      {
        "name": "k",
        "label": "鍵",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "m1"
      }
    ]
  },
  {
    "type": "fn.list_fns",
    "category": "functions",
    "label": "列出所有已註冊函數",
    "shape": "expression",
    "accentColor": "#52525b",
    "emit": "Object.keys(__fns)",
    "returnType": "array"
  },
  {
    "type": "math.add",
    "category": "math",
    "label": "加法 (A + B)",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "(Number({{a}}) + Number({{b}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "2"
      }
    ]
  },
  {
    "type": "math.sub",
    "category": "math",
    "label": "減法 (A - B)",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "(Number({{a}}) - Number({{b}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "5"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      }
    ]
  },
  {
    "type": "math.mul",
    "category": "math",
    "label": "乘法 (A × B)",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "(Number({{a}}) * Number({{b}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "4"
      }
    ]
  },
  {
    "type": "math.div",
    "category": "math",
    "label": "除法 (A ÷ B)",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "(Number({{b}}) === 0 ? 0 : Number({{a}}) / Number({{b}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "2"
      }
    ]
  },
  {
    "type": "math.mod",
    "category": "math",
    "label": "取餘數 (A % B)",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "(Number({{a}}) % Number({{b}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      }
    ]
  },
  {
    "type": "math.pow",
    "category": "math",
    "label": "次方 (A ^ B)",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.pow(Number({{a}}), Number({{b}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "a",
        "label": "底數",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "2"
      },
      {
        "name": "b",
        "label": "指數",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "8"
      }
    ]
  },
  {
    "type": "math.sqrt",
    "category": "math",
    "label": "平方根",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.sqrt(Number({{x}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "x",
        "label": "數值",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "16"
      }
    ]
  },
  {
    "type": "math.abs",
    "category": "math",
    "label": "絕對值",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.abs(Number({{x}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "x",
        "label": "數值",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "-5"
      }
    ]
  },
  {
    "type": "math.round",
    "category": "math",
    "label": "四捨五入",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.round(Number({{x}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "x",
        "label": "數值",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3.6"
      }
    ]
  },
  {
    "type": "math.floor",
    "category": "math",
    "label": "無條件捨去",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.floor(Number({{x}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "x",
        "label": "數值",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3.9"
      }
    ]
  },
  {
    "type": "math.ceil",
    "category": "math",
    "label": "無條件進位",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.ceil(Number({{x}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "x",
        "label": "數值",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3.1"
      }
    ]
  },
  {
    "type": "math.min",
    "category": "math",
    "label": "取較小值",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.min(Number({{a}}), Number({{b}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "7"
      }
    ]
  },
  {
    "type": "math.max",
    "category": "math",
    "label": "取較大值",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.max(Number({{a}}), Number({{b}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "7"
      }
    ]
  },
  {
    "type": "math.clamp",
    "category": "math",
    "label": "限制範圍 Clamp",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.min(Number({{max}}), Math.max(Number({{min}}), Number({{x}})))",
    "returnType": "number",
    "slots": [
      {
        "name": "x",
        "label": "值",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "120"
      },
      {
        "name": "min",
        "label": "最小",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "max",
        "label": "最大",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "100"
      }
    ]
  },
  {
    "type": "math.lerp",
    "category": "math",
    "label": "線性插值 Lerp",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "(Number({{a}}) + (Number({{b}}) - Number({{a}})) * Number({{t}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "a",
        "label": "起點",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "b",
        "label": "終點",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "100"
      },
      {
        "name": "t",
        "label": "比例",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0.5"
      }
    ]
  },
  {
    "type": "math.random",
    "category": "math",
    "label": "隨機整數",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "(Math.floor(Math.random() * (Number({{max}}) - Number({{min}}) + 1)) + Number({{min}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "min",
        "label": "最小",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1"
      },
      {
        "name": "max",
        "label": "最大",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "100"
      }
    ]
  },
  {
    "type": "math.random_float",
    "category": "math",
    "label": "隨機小數 (0–1)",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.random()",
    "returnType": "number"
  },
  {
    "type": "math.sin",
    "category": "math",
    "label": "正弦 sin",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.sin(Number({{x}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "x",
        "label": "弧度",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      }
    ]
  },
  {
    "type": "math.cos",
    "category": "math",
    "label": "餘弦 cos",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.cos(Number({{x}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "x",
        "label": "弧度",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      }
    ]
  },
  {
    "type": "math.tan",
    "category": "math",
    "label": "正切 tan",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.tan(Number({{x}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "x",
        "label": "弧度",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      }
    ]
  },
  {
    "type": "math.atan2",
    "category": "math",
    "label": "反正切 atan2",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.atan2(Number({{y}}), Number({{x}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "y",
        "label": "Y",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1"
      },
      {
        "name": "x",
        "label": "X",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1"
      }
    ]
  },
  {
    "type": "math.log",
    "category": "math",
    "label": "自然對數 ln",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.log(Number({{x}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "x",
        "label": "數值",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      }
    ]
  },
  {
    "type": "math.exp",
    "category": "math",
    "label": "指數 e^x",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.exp(Number({{x}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "x",
        "label": "數值",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1"
      }
    ]
  },
  {
    "type": "math.deg2rad",
    "category": "math",
    "label": "角度轉弧度",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "(Number({{deg}}) * Math.PI / 180)",
    "returnType": "number",
    "slots": [
      {
        "name": "deg",
        "label": "角度",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "90"
      }
    ]
  },
  {
    "type": "math.rad2deg",
    "category": "math",
    "label": "弧度轉角度",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "(Number({{rad}}) * 180 / Math.PI)",
    "returnType": "number",
    "slots": [
      {
        "name": "rad",
        "label": "弧度",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1.57"
      }
    ]
  },
  {
    "type": "math.dist2d",
    "category": "math",
    "label": "二維距離計算",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "Math.hypot(Number({{x2}})-Number({{x1}}), Number({{y2}})-Number({{y1}}))",
    "returnType": "number",
    "slots": [
      {
        "name": "x1",
        "label": "X1",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "y1",
        "label": "Y1",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "x2",
        "label": "X2",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      },
      {
        "name": "y2",
        "label": "Y2",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "4"
      }
    ]
  },
  {
    "type": "logic.eq",
    "category": "math",
    "label": "等於 (A == B)",
    "shape": "boolean",
    "accentColor": "#6b7280",
    "emit": "(String({{a}}) === String({{b}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "1"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "1"
      }
    ]
  },
  {
    "type": "logic.neq",
    "category": "math",
    "label": "不等於 (A != B)",
    "shape": "boolean",
    "accentColor": "#6b7280",
    "emit": "(String({{a}}) !== String({{b}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "1"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "2"
      }
    ]
  },
  {
    "type": "logic.gt",
    "category": "math",
    "label": "大於 (A > B)",
    "shape": "boolean",
    "accentColor": "#6b7280",
    "emit": "(Number({{a}}) > Number({{b}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "5"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      }
    ]
  },
  {
    "type": "logic.gte",
    "category": "math",
    "label": "大於等於 (A ≥ B)",
    "shape": "boolean",
    "accentColor": "#6b7280",
    "emit": "(Number({{a}}) >= Number({{b}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "5"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "5"
      }
    ]
  },
  {
    "type": "logic.lt",
    "category": "math",
    "label": "小於 (A < B)",
    "shape": "boolean",
    "accentColor": "#6b7280",
    "emit": "(Number({{a}}) < Number({{b}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "2"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "5"
      }
    ]
  },
  {
    "type": "logic.lte",
    "category": "math",
    "label": "小於等於 (A ≤ B)",
    "shape": "boolean",
    "accentColor": "#6b7280",
    "emit": "(Number({{a}}) <= Number({{b}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "2"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "2"
      }
    ]
  },
  {
    "type": "logic.and",
    "category": "math",
    "label": "且 (A AND B)",
    "shape": "boolean",
    "accentColor": "#6b7280",
    "emit": "(Boolean({{a}}) && Boolean({{b}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "true"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "true"
      }
    ]
  },
  {
    "type": "logic.or",
    "category": "math",
    "label": "或 (A OR B)",
    "shape": "boolean",
    "accentColor": "#6b7280",
    "emit": "(Boolean({{a}}) || Boolean({{b}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "false"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "true"
      }
    ]
  },
  {
    "type": "logic.not",
    "category": "math",
    "label": "反相 (NOT A)",
    "shape": "boolean",
    "accentColor": "#6b7280",
    "emit": "(!Boolean({{a}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "a",
        "label": "條件",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "false"
      }
    ]
  },
  {
    "type": "str.concat",
    "category": "math",
    "label": "連接文字",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "(String({{a}}) + String({{b}}))",
    "returnType": "string",
    "slots": [
      {
        "name": "a",
        "label": "前段",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "Hello "
      },
      {
        "name": "b",
        "label": "後段",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "World"
      }
    ]
  },
  {
    "type": "str.len",
    "category": "math",
    "label": "字串長度",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "String({{s}}).length",
    "returnType": "number",
    "slots": [
      {
        "name": "s",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "Hello"
      }
    ]
  },
  {
    "type": "str.upper",
    "category": "math",
    "label": "轉大寫",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "String({{s}}).toUpperCase()",
    "returnType": "string",
    "slots": [
      {
        "name": "s",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "hello"
      }
    ]
  },
  {
    "type": "str.lower",
    "category": "math",
    "label": "轉小寫",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "String({{s}}).toLowerCase()",
    "returnType": "string",
    "slots": [
      {
        "name": "s",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "HELLO"
      }
    ]
  },
  {
    "type": "str.trim",
    "category": "math",
    "label": "去除前後空白",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "String({{s}}).trim()",
    "returnType": "string",
    "slots": [
      {
        "name": "s",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "  hi  "
      }
    ]
  },
  {
    "type": "str.replace",
    "category": "math",
    "label": "取代文字",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "String({{s}}).replaceAll(String({{from}}), String({{to}}))",
    "returnType": "string",
    "slots": [
      {
        "name": "s",
        "label": "原文",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "hi world"
      },
      {
        "name": "from",
        "label": "尋找",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "world"
      },
      {
        "name": "to",
        "label": "替換",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "wusper"
      }
    ]
  },
  {
    "type": "str.includes",
    "category": "math",
    "label": "是否包含子字串",
    "shape": "boolean",
    "accentColor": "#6b7280",
    "emit": "String({{s}}).includes(String({{sub}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "s",
        "label": "原文",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "hello"
      },
      {
        "name": "sub",
        "label": "關鍵字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "ell"
      }
    ]
  },
  {
    "type": "str.slice",
    "category": "math",
    "label": "擷取子字串",
    "shape": "expression",
    "accentColor": "#6b7280",
    "emit": "String({{s}}).slice(Number({{start}}), Number({{end}}))",
    "returnType": "string",
    "slots": [
      {
        "name": "s",
        "label": "原文",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "abcdef"
      },
      {
        "name": "start",
        "label": "起",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "end",
        "label": "止",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      }
    ]
  },
  {
    "type": "str.regex_test",
    "category": "math",
    "label": "正規表達式比對",
    "shape": "boolean",
    "accentColor": "#6b7280",
    "emit": "new RegExp(String({{pattern}})).test(String({{s}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "pattern",
        "label": "規則",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "^[a-z]+$"
      },
      {
        "name": "s",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "hello"
      }
    ]
  },
  {
    "type": "ui.heading",
    "category": "ui",
    "label": "顯示大標題",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "wb.heading({{text}});",
    "slots": [
      {
        "name": "text",
        "label": "標題",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "我的應用"
      }
    ]
  },
  {
    "type": "ui.subheading",
    "category": "ui",
    "label": "顯示副標題",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const h=document.createElement(\"h3\"); h.style.cssText=\"margin:4px 0;font-size:15px;font-weight:600;color:#374151;\"; h.textContent=String({{text}}); wb.root.appendChild(h); }",
    "slots": [
      {
        "name": "text",
        "label": "副標題",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "區塊說明"
      }
    ]
  },
  {
    "type": "ui.print",
    "category": "ui",
    "label": "顯示文字區塊",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "wb.print({{text}});",
    "slots": [
      {
        "name": "text",
        "label": "內容",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "你好，世界"
      }
    ]
  },
  {
    "type": "ui.paragraph",
    "category": "ui",
    "label": "顯示段落說明",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const p=document.createElement(\"p\"); p.style.cssText=\"margin:0;font-size:14px;line-height:1.6;color:#4b5563;\"; p.textContent=String({{text}}); wb.root.appendChild(p); }",
    "slots": [
      {
        "name": "text",
        "label": "段落",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "這是一段敘述文字。"
      }
    ]
  },
  {
    "type": "ui.badge",
    "category": "ui",
    "label": "顯示膠囊標籤",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const s=document.createElement(\"span\"); s.style.cssText=\"align-self:flex-start;padding:4px 10px;border-radius:9999px;border:1px solid #e5e7eb;background:#f7f7f8;font-size:12px;\"; s.textContent=String({{text}}); wb.root.appendChild(s); }",
    "slots": [
      {
        "name": "text",
        "label": "標籤",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "NEW"
      }
    ]
  },
  {
    "type": "ui.divider",
    "category": "ui",
    "label": "插入分隔線",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const d=document.createElement(\"div\"); d.style.cssText=\"height:1px;background:#e5e7eb;margin:6px 0;\"; wb.root.appendChild(d); }"
  },
  {
    "type": "ui.spacer",
    "category": "ui",
    "label": "插入垂直留白",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const d=document.createElement(\"div\"); d.style.height=Number({{px}})+\"px\"; wb.root.appendChild(d); }",
    "slots": [
      {
        "name": "px",
        "label": "像素",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "16"
      }
    ]
  },
  {
    "type": "ui.code_block",
    "category": "ui",
    "label": "顯示程式碼框",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const p=document.createElement(\"pre\"); p.style.cssText=\"margin:0;padding:12px;border-radius:12px;background:#f7f7f8;border:1px solid #e5e7eb;font-size:12px;overflow:auto;\"; p.textContent=String({{code}}); wb.root.appendChild(p); }",
    "slots": [
      {
        "name": "code",
        "label": "內容",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "console.log(123)"
      }
    ]
  },
  {
    "type": "ui.quote",
    "category": "ui",
    "label": "顯示引言區塊",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const b=document.createElement(\"blockquote\"); b.style.cssText=\"margin:0;padding:8px 14px;border-left:3px solid #0a0a0a;color:#4b5563;font-size:14px;\"; b.textContent=String({{text}}); wb.root.appendChild(b); }",
    "slots": [
      {
        "name": "text",
        "label": "引言",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "簡約是最高級的複雜。"
      }
    ]
  },
  {
    "type": "ui.link",
    "category": "ui",
    "label": "建立超連結",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const a=document.createElement(\"a\"); a.href=String({{url}}); a.target=\"_blank\"; a.textContent=String({{label}}); a.style.cssText=\"color:#0a0a0a;text-decoration:underline;font-size:14px;\"; wb.root.appendChild(a); }",
    "slots": [
      {
        "name": "label",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "開啟網站"
      },
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "https://code.wusper.com"
      }
    ]
  },
  {
    "type": "ui.button",
    "category": "ui",
    "label": "建立主按鈕",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "wb.createButton({{label}}, () => wb.print({{message}}));",
    "slots": [
      {
        "name": "label",
        "label": "按鈕字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "開始互動"
      },
      {
        "name": "message",
        "label": "點擊顯示",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "按鈕已觸發！"
      }
    ]
  },
  {
    "type": "ui.button_action",
    "category": "ui",
    "label": "建立自訂動作按鈕",
    "shape": "c-block",
    "accentColor": "#18181b",
    "emit": "wb.createButton({{label}}, async () => {\n{{body}}\n});",
    "slots": [
      {
        "name": "label",
        "label": "按鈕字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "執行動作"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "點擊時"
      }
    ]
  },
  {
    "type": "ui.button_outline",
    "category": "ui",
    "label": "建立線框按鈕",
    "shape": "c-block",
    "accentColor": "#18181b",
    "emit": "{ const b=document.createElement(\"button\"); b.textContent=String({{label}}); b.style.cssText=\"align-self:flex-start;padding:8px 16px;border-radius:9999px;border:1px solid #d1d5db;background:#fff;color:#0a0a0a;font-size:13px;cursor:pointer;\"; b.onclick=async()=>{\n{{body}}\n}; wb.root.appendChild(b); }",
    "slots": [
      {
        "name": "label",
        "label": "按鈕字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "次要動作"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "點擊時"
      }
    ]
  },
  {
    "type": "ui.input",
    "category": "ui",
    "label": "建立文字輸入框",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "wb.createInput({{placeholder}}, (v) => { __state[{{varName}}] = v; });",
    "slots": [
      {
        "name": "placeholder",
        "label": "提示字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "請輸入..."
      },
      {
        "name": "varName",
        "label": "存至變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "inputVal"
      }
    ]
  },
  {
    "type": "ui.textarea",
    "category": "ui",
    "label": "建立多行文字框",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const t=document.createElement(\"textarea\"); t.placeholder=String({{placeholder}}); t.rows=3; t.style.cssText=\"padding:10px;border-radius:12px;border:1px solid #e5e7eb;font-size:13px;width:100%;\"; t.oninput=()=>{__state[{{varName}}]=t.value;}; wb.root.appendChild(t); }",
    "slots": [
      {
        "name": "placeholder",
        "label": "提示字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "輸入多行內容..."
      },
      {
        "name": "varName",
        "label": "存至變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "note"
      }
    ]
  },
  {
    "type": "ui.checkbox",
    "category": "ui",
    "label": "建立核取方塊",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const l=document.createElement(\"label\"); l.style.cssText=\"display:inline-flex;align-items:center;gap:8px;font-size:14px;\"; const c=document.createElement(\"input\"); c.type=\"checkbox\"; c.onchange=()=>{__state[{{varName}}]=c.checked;}; l.append(c, String({{label}})); wb.root.appendChild(l); }",
    "slots": [
      {
        "name": "label",
        "label": "標籤",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "啟用選項"
      },
      {
        "name": "varName",
        "label": "變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "checked"
      }
    ]
  },
  {
    "type": "ui.slider",
    "category": "ui",
    "label": "建立數值滑桿",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const r=document.createElement(\"input\"); r.type=\"range\"; r.min=String({{min}}); r.max=String({{max}}); r.oninput=()=>{__state[{{varName}}]=Number(r.value);}; wb.root.appendChild(r); }",
    "slots": [
      {
        "name": "min",
        "label": "最小",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "max",
        "label": "最大",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "100"
      },
      {
        "name": "varName",
        "label": "變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "sliderVal"
      }
    ]
  },
  {
    "type": "ui.select",
    "category": "ui",
    "label": "建立下拉選單",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const s=document.createElement(\"select\"); s.style.cssText=\"padding:8px 12px;border-radius:12px;border:1px solid #e5e7eb;\"; String({{options}}).split(\",\").forEach(o=>{const op=document.createElement(\"option\"); op.value=op.textContent=o.trim(); s.appendChild(op);}); s.onchange=()=>{__state[{{varName}}]=s.value;}; wb.root.appendChild(s); }",
    "slots": [
      {
        "name": "options",
        "label": "選項(逗號分隔)",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "選項A,選項B,選項C"
      },
      {
        "name": "varName",
        "label": "變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "selected"
      }
    ]
  },
  {
    "type": "ui.color_picker",
    "category": "ui",
    "label": "建立顏色選擇器",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const c=document.createElement(\"input\"); c.type=\"color\"; c.oninput=()=>{__state[{{varName}}]=c.value;}; wb.root.appendChild(c); }",
    "slots": [
      {
        "name": "varName",
        "label": "變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "color"
      }
    ]
  },
  {
    "type": "ui.date_picker",
    "category": "ui",
    "label": "建立日期選擇器",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const d=document.createElement(\"input\"); d.type=\"date\"; d.style.cssText=\"padding:8px 12px;border-radius:12px;border:1px solid #e5e7eb;\"; d.onchange=()=>{__state[{{varName}}]=d.value;}; wb.root.appendChild(d); }",
    "slots": [
      {
        "name": "varName",
        "label": "變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "date"
      }
    ]
  },
  {
    "type": "ui.card",
    "category": "ui",
    "label": "建立資訊卡片",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "wb.card({{title}}, {{body}});",
    "slots": [
      {
        "name": "title",
        "label": "標題",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "卡片標題"
      },
      {
        "name": "body",
        "label": "內容",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "卡片說明文字"
      }
    ]
  },
  {
    "type": "ui.metric",
    "category": "ui",
    "label": "顯示數據指標卡",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const d=document.createElement(\"div\"); d.style.cssText=\"padding:14px 18px;border:1px solid #e5e7eb;border-radius:16px;\"; d.innerHTML=\"<div style=\\\"font-size:12px;color:#6b7280\\\"></div><div style=\\\"font-size:24px;font-weight:700\\\"></div>\"; d.children[0].textContent=String({{label}}); d.children[1].textContent=String({{value}}); wb.root.appendChild(d); }",
    "slots": [
      {
        "name": "label",
        "label": "指標名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "總計"
      },
      {
        "name": "value",
        "label": "數值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "1,024"
      }
    ]
  },
  {
    "type": "ui.progress",
    "category": "ui",
    "label": "顯示進度條",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const w=document.createElement(\"div\"); w.style.cssText=\"height:8px;border-radius:9999px;background:#e5e7eb;overflow:hidden;\"; const b=document.createElement(\"div\"); b.style.cssText=\"height:100%;background:#0a0a0a;width:\"+Math.min(100,Math.max(0,Number({{pct}})))+\"%;\"; w.appendChild(b); wb.root.appendChild(w); }",
    "slots": [
      {
        "name": "pct",
        "label": "百分比",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "65"
      }
    ]
  },
  {
    "type": "ui.list",
    "category": "ui",
    "label": "顯示項目清單",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const ul=document.createElement(\"ul\"); ul.style.cssText=\"margin:0;padding-left:20px;font-size:14px;\"; String({{items}}).split(\",\").forEach(i=>{const li=document.createElement(\"li\"); li.textContent=i.trim(); ul.appendChild(li);}); wb.root.appendChild(ul); }",
    "slots": [
      {
        "name": "items",
        "label": "項目(逗號分隔)",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "第一項,第二項,第三項"
      }
    ]
  },
  {
    "type": "ui.image",
    "category": "ui",
    "label": "顯示圖片",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const img=document.createElement(\"img\"); img.src=String({{url}}); img.style.cssText=\"max-width:100%;border-radius:14px;border:1px solid #e5e7eb;\"; wb.root.appendChild(img); }",
    "slots": [
      {
        "name": "url",
        "label": "圖片網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "https://picsum.photos/320/160"
      }
    ]
  },
  {
    "type": "ui.alert",
    "category": "ui",
    "label": "顯示警告橫幅",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const d=document.createElement(\"div\"); d.style.cssText=\"padding:10px 14px;border-radius:12px;border:1px solid #dc2626;color:#dc2626;font-size:13px;\"; d.textContent=String({{text}}); wb.root.appendChild(d); }",
    "slots": [
      {
        "name": "text",
        "label": "警告內容",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "請注意！"
      }
    ]
  },
  {
    "type": "ui.success_box",
    "category": "ui",
    "label": "顯示成功橫幅",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "{ const d=document.createElement(\"div\"); d.style.cssText=\"padding:10px 14px;border-radius:12px;border:1px solid #16a34a;color:#16a34a;font-size:13px;\"; d.textContent=String({{text}}); wb.root.appendChild(d); }",
    "slots": [
      {
        "name": "text",
        "label": "訊息",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "操作成功"
      }
    ]
  },
  {
    "type": "ui.toast",
    "category": "ui",
    "label": "彈出 Toast 提示",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "wb.toast({{text}});",
    "slots": [
      {
        "name": "text",
        "label": "訊息",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "已儲存"
      }
    ]
  },
  {
    "type": "ui.confirm_box",
    "category": "ui",
    "label": "彈出確認對話框",
    "shape": "boolean",
    "accentColor": "#18181b",
    "emit": "window.confirm(String({{msg}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "msg",
        "label": "問題",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "確定要繼續嗎？"
      }
    ]
  },
  {
    "type": "ui.prompt_box",
    "category": "ui",
    "label": "彈出文字輸入框",
    "shape": "expression",
    "accentColor": "#18181b",
    "emit": "(window.prompt(String({{msg}})) || \"\")",
    "returnType": "string",
    "slots": [
      {
        "name": "msg",
        "label": "提示",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "請輸入名字："
      }
    ]
  },
  {
    "type": "ui.set_bg",
    "category": "ui",
    "label": "設定畫面背景色",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "document.body.style.background = String({{color}});",
    "slots": [
      {
        "name": "color",
        "label": "色碼",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "#f7f7f8"
      }
    ]
  },
  {
    "type": "ui.set_text_color",
    "category": "ui",
    "label": "設定全域文字色",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "document.body.style.color = String({{color}});",
    "slots": [
      {
        "name": "color",
        "label": "色碼",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "#0a0a0a"
      }
    ]
  },
  {
    "type": "ui.set_title",
    "category": "ui",
    "label": "設定頁面標題",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "document.title = String({{title}});",
    "slots": [
      {
        "name": "title",
        "label": "標題",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "My App"
      }
    ]
  },
  {
    "type": "ui.row",
    "category": "ui",
    "label": "建立水平排列容器",
    "shape": "c-block",
    "accentColor": "#18181b",
    "emit": "{ const __prev=wb.root; const __r=document.createElement(\"div\"); __r.style.cssText=\"display:flex;gap:8px;flex-wrap:wrap;align-items:center;\"; __prev.appendChild(__r); wb.root=__r;\n{{body}}\nwb.root=__prev; }",
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "ui.grid",
    "category": "ui",
    "label": "建立網格排版容器",
    "shape": "c-block",
    "accentColor": "#18181b",
    "emit": "{ const __prev=wb.root; const __g=document.createElement(\"div\"); __g.style.cssText=\"display:grid;gap:10px;grid-template-columns:repeat(\"+Math.max(1,Number({{cols}}))+\",1fr);\"; __prev.appendChild(__g); wb.root=__g;\n{{body}}\nwb.root=__prev; }",
    "slots": [
      {
        "name": "cols",
        "label": "欄數",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "2"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "內容"
      }
    ]
  },
  {
    "type": "ui.clear",
    "category": "ui",
    "label": "清空預覽畫面",
    "shape": "statement",
    "accentColor": "#18181b",
    "emit": "wb.clear();"
  },
  {
    "type": "canvas.create",
    "category": "canvas",
    "label": "建立 2D 畫布",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "__state.__ctx = wb.createCanvas({{w}}, {{h}});",
    "slots": [
      {
        "name": "w",
        "label": "寬",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "320"
      },
      {
        "name": "h",
        "label": "高",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "200"
      }
    ]
  },
  {
    "type": "canvas.clear",
    "category": "canvas",
    "label": "清除 2D 畫布",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx) __state.__ctx.clearRect(0, 0, __state.__ctx.canvas.width, __state.__ctx.canvas.height);"
  },
  {
    "type": "canvas.bg",
    "category": "canvas",
    "label": "填滿畫布背景",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx){ __state.__ctx.fillStyle=String({{color}}); __state.__ctx.fillRect(0,0,__state.__ctx.canvas.width,__state.__ctx.canvas.height); }",
    "slots": [
      {
        "name": "color",
        "label": "顏色",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "#f7f7f8"
      }
    ]
  },
  {
    "type": "canvas.rect",
    "category": "canvas",
    "label": "繪製實心矩形",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "wb.drawRect({{x}}, {{y}}, {{w}}, {{h}}, {{color}});",
    "slots": [
      {
        "name": "x",
        "label": "X",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "20"
      },
      {
        "name": "y",
        "label": "Y",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "20"
      },
      {
        "name": "w",
        "label": "寬",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "80"
      },
      {
        "name": "h",
        "label": "高",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "50"
      },
      {
        "name": "color",
        "label": "色",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "#0a0a0a"
      }
    ]
  },
  {
    "type": "canvas.stroke_rect",
    "category": "canvas",
    "label": "繪製空心矩形",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx){ __state.__ctx.strokeStyle=\"#0a0a0a\"; __state.__ctx.strokeRect(Number({{x}}),Number({{y}}),Number({{w}}),Number({{h}})); }",
    "slots": [
      {
        "name": "x",
        "label": "X",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "20"
      },
      {
        "name": "y",
        "label": "Y",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "20"
      },
      {
        "name": "w",
        "label": "寬",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "80"
      },
      {
        "name": "h",
        "label": "高",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "50"
      }
    ]
  },
  {
    "type": "canvas.round_rect",
    "category": "canvas",
    "label": "繪製圓角矩形",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx){ __state.__ctx.beginPath(); __state.__ctx.roundRect(Number({{x}}),Number({{y}}),Number({{w}}),Number({{h}}),Number({{r}})); __state.__ctx.fillStyle=\"#0a0a0a\"; __state.__ctx.fill(); }",
    "slots": [
      {
        "name": "x",
        "label": "X",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "20"
      },
      {
        "name": "y",
        "label": "Y",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "20"
      },
      {
        "name": "w",
        "label": "寬",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "90"
      },
      {
        "name": "h",
        "label": "高",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "50"
      },
      {
        "name": "r",
        "label": "圓角",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "12"
      }
    ]
  },
  {
    "type": "canvas.circle",
    "category": "canvas",
    "label": "繪製實心圓形",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "wb.drawCircle({{x}}, {{y}}, {{r}}, {{color}});",
    "slots": [
      {
        "name": "x",
        "label": "X",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "80"
      },
      {
        "name": "y",
        "label": "Y",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "80"
      },
      {
        "name": "r",
        "label": "半徑",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "24"
      },
      {
        "name": "color",
        "label": "色",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "#0a0a0a"
      }
    ]
  },
  {
    "type": "canvas.stroke_circle",
    "category": "canvas",
    "label": "繪製空心圓形",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx){ __state.__ctx.beginPath(); __state.__ctx.arc(Number({{x}}),Number({{y}}),Number({{r}}),0,Math.PI*2); __state.__ctx.stroke(); }",
    "slots": [
      {
        "name": "x",
        "label": "X",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "80"
      },
      {
        "name": "y",
        "label": "Y",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "80"
      },
      {
        "name": "r",
        "label": "半徑",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "24"
      }
    ]
  },
  {
    "type": "canvas.line",
    "category": "canvas",
    "label": "繪製直線",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx){ __state.__ctx.beginPath(); __state.__ctx.moveTo(Number({{x1}}),Number({{y1}})); __state.__ctx.lineTo(Number({{x2}}),Number({{y2}})); __state.__ctx.stroke(); }",
    "slots": [
      {
        "name": "x1",
        "label": "X1",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      },
      {
        "name": "y1",
        "label": "Y1",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      },
      {
        "name": "x2",
        "label": "X2",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "160"
      },
      {
        "name": "y2",
        "label": "Y2",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "90"
      }
    ]
  },
  {
    "type": "canvas.triangle",
    "category": "canvas",
    "label": "繪製三角形",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx){ const s=Number({{size}}),x=Number({{x}}),y=Number({{y}}); __state.__ctx.beginPath(); __state.__ctx.moveTo(x,y-s/2); __state.__ctx.lineTo(x+s/2,y+s/2); __state.__ctx.lineTo(x-s/2,y+s/2); __state.__ctx.closePath(); __state.__ctx.fill(); }",
    "slots": [
      {
        "name": "x",
        "label": "中心X",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "100"
      },
      {
        "name": "y",
        "label": "中心Y",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "60"
      },
      {
        "name": "size",
        "label": "尺寸",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "40"
      }
    ]
  },
  {
    "type": "canvas.text",
    "category": "canvas",
    "label": "畫布繪製文字",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx){ __state.__ctx.font=\"600 16px sans-serif\"; __state.__ctx.fillStyle=\"#0a0a0a\"; __state.__ctx.fillText(String({{text}}), Number({{x}}), Number({{y}})); }",
    "slots": [
      {
        "name": "text",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "Hello"
      },
      {
        "name": "x",
        "label": "X",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "20"
      },
      {
        "name": "y",
        "label": "Y",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "40"
      }
    ]
  },
  {
    "type": "canvas.dot",
    "category": "canvas",
    "label": "繪製圓點",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "wb.drawCircle({{x}}, {{y}}, 3, \"#0a0a0a\");",
    "slots": [
      {
        "name": "x",
        "label": "X",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "50"
      },
      {
        "name": "y",
        "label": "Y",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "50"
      }
    ]
  },
  {
    "type": "canvas.grid",
    "category": "canvas",
    "label": "繪製點陣網格",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx){ const st=Math.max(8,Number({{step}})); __state.__ctx.fillStyle=\"#d4d4d8\"; for(let x=st;x<__state.__ctx.canvas.width;x+=st)for(let y=st;y<__state.__ctx.canvas.height;y+=st)__state.__ctx.fillRect(x,y,2,2); }",
    "slots": [
      {
        "name": "step",
        "label": "間距",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "20"
      }
    ]
  },
  {
    "type": "canvas.save",
    "category": "canvas",
    "label": "儲存畫布狀態",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx) __state.__ctx.save();"
  },
  {
    "type": "canvas.restore",
    "category": "canvas",
    "label": "還原畫布狀態",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx) __state.__ctx.restore();"
  },
  {
    "type": "canvas.translate",
    "category": "canvas",
    "label": "平移畫布座標",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx) __state.__ctx.translate(Number({{x}}), Number({{y}}));",
    "slots": [
      {
        "name": "x",
        "label": "X",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      },
      {
        "name": "y",
        "label": "Y",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      }
    ]
  },
  {
    "type": "canvas.rotate",
    "category": "canvas",
    "label": "旋轉畫布角度",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx) __state.__ctx.rotate(Number({{deg}})*Math.PI/180);",
    "slots": [
      {
        "name": "deg",
        "label": "角度",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "15"
      }
    ]
  },
  {
    "type": "canvas.scale",
    "category": "canvas",
    "label": "縮放畫布比例",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx) __state.__ctx.scale(Number({{sx}}), Number({{sy}}));",
    "slots": [
      {
        "name": "sx",
        "label": "X倍",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1.2"
      },
      {
        "name": "sy",
        "label": "Y倍",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "1.2"
      }
    ]
  },
  {
    "type": "canvas.alpha",
    "category": "canvas",
    "label": "設定畫布透明度",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx) __state.__ctx.globalAlpha = Number({{a}});",
    "slots": [
      {
        "name": "a",
        "label": "透明度",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0.5"
      }
    ]
  },
  {
    "type": "canvas.line_width",
    "category": "canvas",
    "label": "設定線條粗細",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx) __state.__ctx.lineWidth = Number({{w}});",
    "slots": [
      {
        "name": "w",
        "label": "粗細",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "2"
      }
    ]
  },
  {
    "type": "canvas.shadow",
    "category": "canvas",
    "label": "設定畫布陰影",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx){ __state.__ctx.shadowBlur=Number({{blur}}); __state.__ctx.shadowColor=\"rgba(0,0,0,0.2)\"; }",
    "slots": [
      {
        "name": "blur",
        "label": "模糊度",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "8"
      }
    ]
  },
  {
    "type": "canvas.arc",
    "category": "canvas",
    "label": "繪製圓弧",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx){ __state.__ctx.beginPath(); __state.__ctx.arc(Number({{x}}),Number({{y}}),Number({{r}}),0,Number({{deg}})*Math.PI/180); __state.__ctx.stroke(); }",
    "slots": [
      {
        "name": "x",
        "label": "X",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "100"
      },
      {
        "name": "y",
        "label": "Y",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "100"
      },
      {
        "name": "r",
        "label": "半徑",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "30"
      },
      {
        "name": "deg",
        "label": "角度",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "180"
      }
    ]
  },
  {
    "type": "canvas.gradient",
    "category": "canvas",
    "label": "繪製漸層矩形",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(__state.__ctx){ const g=__state.__ctx.createLinearGradient(0,0,__state.__ctx.canvas.width,0); g.addColorStop(0,String({{c1}})); g.addColorStop(1,String({{c2}})); __state.__ctx.fillStyle=g; __state.__ctx.fillRect(0,0,__state.__ctx.canvas.width,__state.__ctx.canvas.height); }",
    "slots": [
      {
        "name": "c1",
        "label": "起始色",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "#0a0a0a"
      },
      {
        "name": "c2",
        "label": "結束色",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "#e5e7eb"
      }
    ]
  },
  {
    "type": "canvas.hit_rect",
    "category": "canvas",
    "label": "矩形碰撞偵測",
    "shape": "boolean",
    "accentColor": "#27272a",
    "emit": "(Math.abs(Number({{x1}})-Number({{x2}}))<Number({{s}}) && Math.abs(Number({{y1}})-Number({{y2}}))<Number({{s}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "x1",
        "label": "X1",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "y1",
        "label": "Y1",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "x2",
        "label": "X2",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      },
      {
        "name": "y2",
        "label": "Y2",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      },
      {
        "name": "s",
        "label": "尺寸",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "30"
      }
    ]
  },
  {
    "type": "canvas.hit_circle",
    "category": "canvas",
    "label": "圓形碰撞偵測",
    "shape": "boolean",
    "accentColor": "#27272a",
    "emit": "(Math.hypot(Number({{x1}})-Number({{x2}}), Number({{y1}})-Number({{y2}})) < Number({{r}}))",
    "returnType": "boolean",
    "slots": [
      {
        "name": "x1",
        "label": "X1",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "y1",
        "label": "Y1",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "0"
      },
      {
        "name": "x2",
        "label": "X2",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      },
      {
        "name": "y2",
        "label": "Y2",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      },
      {
        "name": "r",
        "label": "半徑和",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "30"
      }
    ]
  },
  {
    "type": "audio.beep",
    "category": "canvas",
    "label": "播放提示音",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "wb.beep({{freq}}, {{ms}});",
    "slots": [
      {
        "name": "freq",
        "label": "頻率Hz",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "523"
      },
      {
        "name": "ms",
        "label": "時長ms",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "160"
      }
    ]
  },
  {
    "type": "audio.note_c",
    "category": "canvas",
    "label": "彈奏音符 Do (C5)",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "wb.beep(523.25, 180);"
  },
  {
    "type": "audio.note_e",
    "category": "canvas",
    "label": "彈奏音符 Mi (E5)",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "wb.beep(659.25, 180);"
  },
  {
    "type": "audio.note_g",
    "category": "canvas",
    "label": "彈奏音符 Sol (G5)",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "wb.beep(783.99, 180);"
  },
  {
    "type": "audio.play_url",
    "category": "canvas",
    "label": "播放音訊網址",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if({{url}}){ new Audio(String({{url}})).play().catch(()=>{}); }",
    "slots": [
      {
        "name": "url",
        "label": "音訊網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": ""
      }
    ]
  },
  {
    "type": "audio.speak",
    "category": "canvas",
    "label": "語音朗讀文字",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "if(window.speechSynthesis){ speechSynthesis.speak(new SpeechSynthesisUtterance(String({{text}}))); }",
    "slots": [
      {
        "name": "text",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "你好"
      }
    ]
  },
  {
    "type": "media.video",
    "category": "canvas",
    "label": "嵌入影片播放器",
    "shape": "statement",
    "accentColor": "#27272a",
    "emit": "{ const v=document.createElement(\"video\"); v.src=String({{url}}); v.controls=true; v.style.cssText=\"max-width:100%;border-radius:14px;\"; wb.root.appendChild(v); }",
    "slots": [
      {
        "name": "url",
        "label": "影片網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": ""
      }
    ]
  },
  {
    "type": "net.http_fetch",
    "category": "net",
    "label": "HTTP GET 請求",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "{ const __u=({{useProxy}}===\"true\")?(\"https://proxy.code.wusper.com/?url=\"+encodeURIComponent(String({{url}}))):String({{url}}); const __r=await fetch(__u); __state[\"httpStatus\"]=__r.status; __state[\"httpBody\"]=await __r.text(); wb.print(\"HTTP \"+__r.status+\": \"+__state[\"httpBody\"].slice(0,160)); }",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "https://api.github.com/zen"
      },
      {
        "name": "useProxy",
        "label": "代理",
        "valueType": "boolean",
        "kind": "select",
        "defaultValue": "false",
        "options": [
          {
            "label": "關閉",
            "value": "false"
          },
          {
            "label": "啟用",
            "value": "true"
          }
        ]
      }
    ]
  },
  {
    "type": "net.http_json",
    "category": "net",
    "label": "GET 並解析 JSON",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "{ const __r=await fetch(String({{url}})); __state[{{varName}}]=await __r.json(); }",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "https://api.github.com/repos/wusui1325-dotcom/code-wusper"
      },
      {
        "name": "varName",
        "label": "存至變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "resJson"
      }
    ]
  },
  {
    "type": "net.http_post",
    "category": "net",
    "label": "HTTP POST JSON",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "{ const __r=await fetch(String({{url}}),{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:String({{body}})}); __state[\"httpStatus\"]=__r.status; __state[\"httpBody\"]=await __r.text(); }",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": ""
      },
      {
        "name": "body",
        "label": "JSON",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "{}"
      }
    ]
  },
  {
    "type": "net.http_put",
    "category": "net",
    "label": "HTTP PUT 請求",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "{ const __r=await fetch(String({{url}}),{method:\"PUT\",headers:{\"Content-Type\":\"application/json\"},body:String({{body}})}); __state[\"httpStatus\"]=__r.status; }",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": ""
      },
      {
        "name": "body",
        "label": "JSON",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "{}"
      }
    ]
  },
  {
    "type": "net.http_patch",
    "category": "net",
    "label": "HTTP PATCH 請求",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "{ const __r=await fetch(String({{url}}),{method:\"PATCH\",headers:{\"Content-Type\":\"application/json\"},body:String({{body}})}); __state[\"httpStatus\"]=__r.status; }",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": ""
      },
      {
        "name": "body",
        "label": "JSON",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "{}"
      }
    ]
  },
  {
    "type": "net.http_delete",
    "category": "net",
    "label": "HTTP DELETE 請求",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "{ const __r=await fetch(String({{url}}),{method:\"DELETE\"}); __state[\"httpStatus\"]=__r.status; }",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": ""
      }
    ]
  },
  {
    "type": "net.http_head",
    "category": "net",
    "label": "HTTP HEAD 檢查",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "{ const __r=await fetch(String({{url}}),{method:\"HEAD\"}); __state[\"httpStatus\"]=__r.status; }",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": ""
      }
    ]
  },
  {
    "type": "net.http_proxy_get",
    "category": "net",
    "label": "透過跨網域代理 GET",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "{ const __r=await fetch(\"https://proxy.code.wusper.com/?url=\"+encodeURIComponent(String({{url}}))); __state[\"httpStatus\"]=__r.status; __state[\"httpBody\"]=await __r.text(); }",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "https://example.com"
      }
    ]
  },
  {
    "type": "net.http_proxy_post",
    "category": "net",
    "label": "透過跨網域代理 POST",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "{ const __r=await fetch(\"https://proxy.code.wusper.com/?url=\"+encodeURIComponent(String({{url}})),{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:String({{body}})}); __state[\"httpStatus\"]=__r.status; }",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": ""
      },
      {
        "name": "body",
        "label": "JSON",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "{}"
      }
    ]
  },
  {
    "type": "net.http_status",
    "category": "net",
    "label": "上次 HTTP 狀態碼",
    "shape": "expression",
    "accentColor": "#0f172a",
    "emit": "(__state[\"httpStatus\"] || 0)",
    "returnType": "number"
  },
  {
    "type": "net.http_body",
    "category": "net",
    "label": "上次 HTTP 回應內容",
    "shape": "expression",
    "accentColor": "#0f172a",
    "emit": "(__state[\"httpBody\"] || \"\")",
    "returnType": "string"
  },
  {
    "type": "net.ping_ms",
    "category": "net",
    "label": "測量網址回應延遲",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "{ const __t=performance.now(); await fetch(String({{url}})); const __ms=(performance.now()-__t).toFixed(1); __state[\"pingMs\"]=Number(__ms); wb.print(\"延遲: \"+__ms+\"ms\"); }",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "https://api.github.com/zen"
      }
    ]
  },
  {
    "type": "net.url_encode",
    "category": "net",
    "label": "URL 編碼",
    "shape": "expression",
    "accentColor": "#0f172a",
    "emit": "encodeURIComponent(String({{s}}))",
    "returnType": "string",
    "slots": [
      {
        "name": "s",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "hello world"
      }
    ]
  },
  {
    "type": "net.url_decode",
    "category": "net",
    "label": "URL 解碼",
    "shape": "expression",
    "accentColor": "#0f172a",
    "emit": "decodeURIComponent(String({{s}}))",
    "returnType": "string",
    "slots": [
      {
        "name": "s",
        "label": "編碼文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "hello%20world"
      }
    ]
  },
  {
    "type": "net.base64_enc",
    "category": "net",
    "label": "Base64 編碼",
    "shape": "expression",
    "accentColor": "#0f172a",
    "emit": "btoa(unescape(encodeURIComponent(String({{s}}))))",
    "returnType": "string",
    "slots": [
      {
        "name": "s",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "hello"
      }
    ]
  },
  {
    "type": "net.base64_dec",
    "category": "net",
    "label": "Base64 解碼",
    "shape": "expression",
    "accentColor": "#0f172a",
    "emit": "decodeURIComponent(escape(atob(String({{s}}))))",
    "returnType": "string",
    "slots": [
      {
        "name": "s",
        "label": "Base64",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "aGVsbG8="
      }
    ]
  },
  {
    "type": "net.url_host",
    "category": "net",
    "label": "擷取網址主機名",
    "shape": "expression",
    "accentColor": "#0f172a",
    "emit": "new URL(String({{url}})).hostname",
    "returnType": "string",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "https://code.wusper.com/workbench"
      }
    ]
  },
  {
    "type": "net.url_path",
    "category": "net",
    "label": "擷取網址路徑",
    "shape": "expression",
    "accentColor": "#0f172a",
    "emit": "new URL(String({{url}})).pathname",
    "returnType": "string",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "https://code.wusper.com/workbench"
      }
    ]
  },
  {
    "type": "net.query_build",
    "category": "net",
    "label": "組裝查詢參數",
    "shape": "expression",
    "accentColor": "#0f172a",
    "emit": "new URLSearchParams({[String({{k}})]:String({{v}})}).toString()",
    "returnType": "string",
    "slots": [
      {
        "name": "k",
        "label": "鍵",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "q"
      },
      {
        "name": "v",
        "label": "值",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "test"
      }
    ]
  },
  {
    "type": "net.query_get",
    "category": "net",
    "label": "讀取網址查詢參數",
    "shape": "expression",
    "accentColor": "#0f172a",
    "emit": "(new URL(String({{url}})).searchParams.get(String({{k}})) || \"\")",
    "returnType": "string",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "https://a.com/?id=9"
      },
      {
        "name": "k",
        "label": "鍵",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "id"
      }
    ]
  },
  {
    "type": "net.ws_connect",
    "category": "net",
    "label": "建立 WebSocket 連線",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "__state.__ws = new WebSocket(String({{url}}));",
    "slots": [
      {
        "name": "url",
        "label": "WS網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "wss://echo.websocket.events"
      }
    ]
  },
  {
    "type": "net.ws_send",
    "category": "net",
    "label": "WebSocket 發送訊息",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "if(__state.__ws && __state.__ws.readyState===1) __state.__ws.send(String({{msg}}));",
    "slots": [
      {
        "name": "msg",
        "label": "訊息",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "hello"
      }
    ]
  },
  {
    "type": "net.ws_on_msg",
    "category": "net",
    "label": "WebSocket 收到訊息時",
    "shape": "c-block",
    "accentColor": "#0f172a",
    "emit": "if(__state.__ws) __state.__ws.addEventListener(\"message\", async (e)=>{ __state[\"wsMsg\"]=e.data;\n{{body}}\n});",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "net.ws_on_open",
    "category": "net",
    "label": "WebSocket 連線成功時",
    "shape": "c-block",
    "accentColor": "#0f172a",
    "emit": "if(__state.__ws) __state.__ws.addEventListener(\"open\", async ()=>{\n{{body}}\n});",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "net.ws_on_close",
    "category": "net",
    "label": "WebSocket 斷線時",
    "shape": "c-block",
    "accentColor": "#0f172a",
    "emit": "if(__state.__ws) __state.__ws.addEventListener(\"close\", async ()=>{\n{{body}}\n});",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "net.ws_close",
    "category": "net",
    "label": "關閉 WebSocket",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "if(__state.__ws) __state.__ws.close();"
  },
  {
    "type": "net.sse_connect",
    "category": "net",
    "label": "連線 SSE 事件串流",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "if({{url}}) __state.__sse = new EventSource(String({{url}}));",
    "slots": [
      {
        "name": "url",
        "label": "SSE網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": ""
      }
    ]
  },
  {
    "type": "net.sse_on_msg",
    "category": "net",
    "label": "SSE 收到推送時",
    "shape": "c-block",
    "accentColor": "#0f172a",
    "emit": "if(__state.__sse) __state.__sse.addEventListener(\"message\", async (e)=>{ __state[\"sseMsg\"]=e.data;\n{{body}}\n});",
    "branches": [
      {
        "name": "body",
        "label": "執行"
      }
    ]
  },
  {
    "type": "net.sse_close",
    "category": "net",
    "label": "關閉 SSE 連線",
    "shape": "statement",
    "accentColor": "#0f172a",
    "emit": "if(__state.__sse) __state.__sse.close();"
  },
  {
    "type": "net.is_online",
    "category": "net",
    "label": "目前是否有網路連線",
    "shape": "boolean",
    "accentColor": "#0f172a",
    "emit": "navigator.onLine",
    "returnType": "boolean"
  },
  {
    "type": "sys.storage_set",
    "category": "storage",
    "label": "寫入本地鍵值",
    "shape": "statement",
    "accentColor": "#334155",
    "emit": "wb.storageSet({{key}}, {{val}});",
    "slots": [
      {
        "name": "key",
        "label": "鍵名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "score"
      },
      {
        "name": "val",
        "label": "值",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "100"
      }
    ]
  },
  {
    "type": "sys.storage_get",
    "category": "storage",
    "label": "讀取本地鍵值",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "wb.storageGet({{key}})",
    "returnType": "string",
    "slots": [
      {
        "name": "key",
        "label": "鍵名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "score"
      }
    ]
  },
  {
    "type": "sys.storage_del",
    "category": "storage",
    "label": "刪除本地鍵值",
    "shape": "statement",
    "accentColor": "#334155",
    "emit": "wb.storageSet({{key}}, \"\");",
    "slots": [
      {
        "name": "key",
        "label": "鍵名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "score"
      }
    ]
  },
  {
    "type": "sys.storage_has",
    "category": "storage",
    "label": "檢查鍵值是否存在",
    "shape": "boolean",
    "accentColor": "#334155",
    "emit": "(wb.storageGet({{key}}) !== \"\")",
    "returnType": "boolean",
    "slots": [
      {
        "name": "key",
        "label": "鍵名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "score"
      }
    ]
  },
  {
    "type": "sys.storage_json_set",
    "category": "storage",
    "label": "儲存 JSON 至本地",
    "shape": "statement",
    "accentColor": "#334155",
    "emit": "wb.storageSet({{key}}, JSON.stringify({{val}}));",
    "slots": [
      {
        "name": "key",
        "label": "鍵名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "cfg"
      },
      {
        "name": "val",
        "label": "物件",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "{}"
      }
    ]
  },
  {
    "type": "sys.storage_json_get",
    "category": "storage",
    "label": "讀取本地 JSON",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "JSON.parse(wb.storageGet({{key}}) || \"{}\")",
    "returnType": "object",
    "slots": [
      {
        "name": "key",
        "label": "鍵名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "cfg"
      }
    ]
  },
  {
    "type": "sys.cache_ttl",
    "category": "storage",
    "label": "寫入限時快取",
    "shape": "statement",
    "accentColor": "#334155",
    "emit": "__state[\"__ttl_\"+{{key}}]={v:{{val}},exp:Date.now()+Number({{sec}})*1000};",
    "slots": [
      {
        "name": "key",
        "label": "鍵",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "c1"
      },
      {
        "name": "val",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "ok"
      },
      {
        "name": "sec",
        "label": "秒數",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "60"
      }
    ]
  },
  {
    "type": "sys.cache_get",
    "category": "storage",
    "label": "讀取限時快取",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "((__state[\"__ttl_\"+{{key}}] && __state[\"__ttl_\"+{{key}}].exp>Date.now()) ? __state[\"__ttl_\"+{{key}}].v : \"\")",
    "returnType": "any",
    "slots": [
      {
        "name": "key",
        "label": "鍵",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "c1"
      }
    ]
  },
  {
    "type": "sys.now_ms",
    "category": "storage",
    "label": "目前時間戳（毫秒）",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "Date.now()",
    "returnType": "number"
  },
  {
    "type": "sys.now_iso",
    "category": "storage",
    "label": "目前 ISO 時間字串",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "new Date().toISOString()",
    "returnType": "string"
  },
  {
    "type": "sys.now_locale",
    "category": "storage",
    "label": "目前本地時間",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "new Date().toLocaleString()",
    "returnType": "string"
  },
  {
    "type": "sys.year",
    "category": "storage",
    "label": "目前年份",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "new Date().getFullYear()",
    "returnType": "number"
  },
  {
    "type": "sys.month",
    "category": "storage",
    "label": "目前月份 (1–12)",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "(new Date().getMonth() + 1)",
    "returnType": "number"
  },
  {
    "type": "sys.day",
    "category": "storage",
    "label": "目前日期 (1–31)",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "new Date().getDate()",
    "returnType": "number"
  },
  {
    "type": "sys.hour",
    "category": "storage",
    "label": "目前小時 (0–23)",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "new Date().getHours()",
    "returnType": "number"
  },
  {
    "type": "sys.minute",
    "category": "storage",
    "label": "目前分鐘 (0–59)",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "new Date().getMinutes()",
    "returnType": "number"
  },
  {
    "type": "sys.second",
    "category": "storage",
    "label": "目前秒數 (0–59)",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "new Date().getSeconds()",
    "returnType": "number"
  },
  {
    "type": "sys.weekday",
    "category": "storage",
    "label": "目前星期 (0–6)",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "new Date().getDay()",
    "returnType": "number"
  },
  {
    "type": "sys.perf_now",
    "category": "storage",
    "label": "高精度計時器 (ms)",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "performance.now()",
    "returnType": "number"
  },
  {
    "type": "sys.uuid",
    "category": "storage",
    "label": "產生隨機 UUID",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "crypto.randomUUID()",
    "returnType": "string"
  },
  {
    "type": "sys.random_hex",
    "category": "storage",
    "label": "產生隨機 16 進位碼",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,\"0\")).join(\"\")",
    "returnType": "string"
  },
  {
    "type": "sys.sha256",
    "category": "storage",
    "label": "計算 SHA-256 雜湊",
    "shape": "statement",
    "accentColor": "#334155",
    "emit": "{ const __b=await crypto.subtle.digest(\"SHA-256\", new TextEncoder().encode(String({{text}}))); __state[{{varName}}]=Array.from(new Uint8Array(__b),x=>x.toString(16).padStart(2,\"0\")).join(\"\"); }",
    "slots": [
      {
        "name": "text",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "hello"
      },
      {
        "name": "varName",
        "label": "存至變數",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "hash"
      }
    ]
  },
  {
    "type": "sys.clipboard_copy",
    "category": "storage",
    "label": "複製文字到剪貼簿",
    "shape": "statement",
    "accentColor": "#334155",
    "emit": "navigator.clipboard?.writeText(String({{text}})).catch(()=>{});",
    "slots": [
      {
        "name": "text",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "已複製"
      }
    ]
  },
  {
    "type": "sys.download_text",
    "category": "storage",
    "label": "下載文字檔案",
    "shape": "statement",
    "accentColor": "#334155",
    "emit": "{ const b=new Blob([String({{content}})],{type:\"text/plain\"}); const u=URL.createObjectURL(b); const a=document.createElement(\"a\"); a.href=u; a.download=String({{filename}}); a.click(); URL.revokeObjectURL(u); }",
    "slots": [
      {
        "name": "filename",
        "label": "檔名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "output.txt"
      },
      {
        "name": "content",
        "label": "內容",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "Hello"
      }
    ]
  },
  {
    "type": "sys.download_json",
    "category": "storage",
    "label": "下載 JSON 檔案",
    "shape": "statement",
    "accentColor": "#334155",
    "emit": "{ const b=new Blob([JSON.stringify({{val}},null,2)],{type:\"application/json\"}); const u=URL.createObjectURL(b); const a=document.createElement(\"a\"); a.href=u; a.download=String({{filename}}); a.click(); URL.revokeObjectURL(u); }",
    "slots": [
      {
        "name": "filename",
        "label": "檔名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "data.json"
      },
      {
        "name": "val",
        "label": "資料",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "{}"
      }
    ]
  },
  {
    "type": "sys.open_url",
    "category": "storage",
    "label": "開新分頁前往網址",
    "shape": "statement",
    "accentColor": "#334155",
    "emit": "window.open(String({{url}}), \"_blank\", \"noopener\");",
    "slots": [
      {
        "name": "url",
        "label": "網址",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "https://code.wusper.com"
      }
    ]
  },
  {
    "type": "sys.screen_w",
    "category": "storage",
    "label": "取得視窗寬度",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "window.innerWidth",
    "returnType": "number"
  },
  {
    "type": "sys.screen_h",
    "category": "storage",
    "label": "取得視窗高度",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "window.innerHeight",
    "returnType": "number"
  },
  {
    "type": "sys.lang",
    "category": "storage",
    "label": "取得瀏覽器語系",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "navigator.language",
    "returnType": "string"
  },
  {
    "type": "sys.user_agent",
    "category": "storage",
    "label": "取得裝置資訊",
    "shape": "expression",
    "accentColor": "#334155",
    "emit": "navigator.userAgent",
    "returnType": "string"
  },
  {
    "type": "debug.log",
    "category": "debug",
    "label": "輸出一般日誌",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.log({{message}});",
    "slots": [
      {
        "name": "message",
        "label": "訊息",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "除錯訊息"
      }
    ]
  },
  {
    "type": "debug.info",
    "category": "debug",
    "label": "輸出資訊日誌",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.info({{message}});",
    "slots": [
      {
        "name": "message",
        "label": "訊息",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "狀態正常"
      }
    ]
  },
  {
    "type": "debug.warn",
    "category": "debug",
    "label": "輸出警告日誌",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.warn({{message}});",
    "slots": [
      {
        "name": "message",
        "label": "訊息",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "注意"
      }
    ]
  },
  {
    "type": "debug.error",
    "category": "debug",
    "label": "輸出錯誤日誌",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.error({{message}});",
    "slots": [
      {
        "name": "message",
        "label": "訊息",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "錯誤"
      }
    ]
  },
  {
    "type": "debug.dump_state",
    "category": "debug",
    "label": "印出全部變數狀態",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.log(\"STATE:\", JSON.stringify(__state));"
  },
  {
    "type": "debug.dump_json",
    "category": "debug",
    "label": "格式化印出 JSON",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.log(JSON.stringify({{val}}, null, 2));",
    "slots": [
      {
        "name": "val",
        "label": "資料",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "{}"
      }
    ]
  },
  {
    "type": "debug.timer_start",
    "category": "debug",
    "label": "開始效能計時",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "wb.timerStart({{label}});",
    "slots": [
      {
        "name": "label",
        "label": "標籤",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "task"
      }
    ]
  },
  {
    "type": "debug.timer_end",
    "category": "debug",
    "label": "結束效能計時",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "wb.timerEnd({{label}});",
    "slots": [
      {
        "name": "label",
        "label": "標籤",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "task"
      }
    ]
  },
  {
    "type": "debug.count",
    "category": "debug",
    "label": "執行次數計數器",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "__state[\"__cnt_\"+{{label}}]=(__state[\"__cnt_\"+{{label}}]||0)+1; console.info({{label}}+\" #\"+__state[\"__cnt_\"+{{label}}]);",
    "slots": [
      {
        "name": "label",
        "label": "名稱",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "step"
      }
    ]
  },
  {
    "type": "debug.count_reset",
    "category": "debug",
    "label": "重設執行計數器",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "__state[\"__cnt_\"+{{label}}]=0;",
    "slots": [
      {
        "name": "label",
        "label": "名稱",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "step"
      }
    ]
  },
  {
    "type": "debug.assert",
    "category": "debug",
    "label": "斷言條件為真",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "if(!Boolean({{cond}})) console.error(\"ASSERT FAIL:\", {{msg}}); else console.info(\"ASSERT PASS:\", {{msg}});",
    "slots": [
      {
        "name": "cond",
        "label": "條件",
        "valueType": "boolean",
        "kind": "input",
        "defaultValue": "true"
      },
      {
        "name": "msg",
        "label": "失敗訊息",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "斷言失敗"
      }
    ]
  },
  {
    "type": "debug.assert_eq",
    "category": "debug",
    "label": "斷言兩值相等",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "if(String({{actual}})===String({{expected}})) console.info(\"PASS:\", {{actual}}, \"===\", {{expected}}); else console.error(\"FAIL:\", {{actual}}, \"!==\", {{expected}});",
    "slots": [
      {
        "name": "actual",
        "label": "實際值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "1"
      },
      {
        "name": "expected",
        "label": "預期值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "1"
      }
    ]
  },
  {
    "type": "debug.assert_neq",
    "category": "debug",
    "label": "斷言兩值不等",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "if(String({{a}})!==String({{b}})) console.info(\"PASS neq\"); else console.error(\"FAIL eq\");",
    "slots": [
      {
        "name": "a",
        "label": "A",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "1"
      },
      {
        "name": "b",
        "label": "B",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "2"
      }
    ]
  },
  {
    "type": "debug.assert_gt",
    "category": "debug",
    "label": "斷言大於門檻",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "if(Number({{actual}})>Number({{min}})) console.info(\"PASS gt\"); else console.error(\"FAIL gt\");",
    "slots": [
      {
        "name": "actual",
        "label": "實際值",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "10"
      },
      {
        "name": "min",
        "label": "門檻",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "5"
      }
    ]
  },
  {
    "type": "debug.assert_lt",
    "category": "debug",
    "label": "斷言小於上限",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "if(Number({{actual}})<Number({{max}})) console.info(\"PASS lt\"); else console.error(\"FAIL lt\");",
    "slots": [
      {
        "name": "actual",
        "label": "實際值",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "3"
      },
      {
        "name": "max",
        "label": "上限",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "5"
      }
    ]
  },
  {
    "type": "debug.assert_truthy",
    "category": "debug",
    "label": "斷言非空值",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "if({{val}}) console.info(\"PASS truthy\"); else console.error(\"FAIL falsy\");",
    "slots": [
      {
        "name": "val",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "ok"
      }
    ]
  },
  {
    "type": "debug.assert_contains",
    "category": "debug",
    "label": "斷言包含關鍵字",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "if(String({{text}}).includes(String({{sub}}))) console.info(\"PASS contains\"); else console.error(\"FAIL contains\");",
    "slots": [
      {
        "name": "text",
        "label": "文字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "hello"
      },
      {
        "name": "sub",
        "label": "關鍵字",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "ell"
      }
    ]
  },
  {
    "type": "debug.assert_type",
    "category": "debug",
    "label": "斷言型別符合",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "if(typeof ({{val}})===String({{t}})) console.info(\"PASS type\"); else console.error(\"FAIL type:\", typeof ({{val}}));",
    "slots": [
      {
        "name": "val",
        "label": "值",
        "valueType": "any",
        "kind": "input",
        "defaultValue": "1"
      },
      {
        "name": "t",
        "label": "型別",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "string"
      }
    ]
  },
  {
    "type": "debug.test_case",
    "category": "debug",
    "label": "定義測試案例",
    "shape": "c-block",
    "accentColor": "#16a34a",
    "emit": "console.info(\"🧪 TEST:\", {{name}}); try {\n{{body}}\nconsole.info(\"✅ PASS:\", {{name}});} catch(__e){ console.error(\"❌ FAIL:\", {{name}}, __e.message); }",
    "slots": [
      {
        "name": "name",
        "label": "測試名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "基礎測試"
      }
    ],
    "branches": [
      {
        "name": "body",
        "label": "測試內容"
      }
    ]
  },
  {
    "type": "debug.mock_delay",
    "category": "debug",
    "label": "模擬網路延遲",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "await wb.wait(Number({{ms}}));",
    "slots": [
      {
        "name": "ms",
        "label": "毫秒",
        "valueType": "number",
        "kind": "input",
        "defaultValue": "300"
      }
    ]
  },
  {
    "type": "debug.breakpoint",
    "category": "debug",
    "label": "除錯中斷標記",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.warn(\"⏸ BREAKPOINT:\", {{tag}}, JSON.stringify(__state));",
    "slots": [
      {
        "name": "tag",
        "label": "標記",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "BP1"
      }
    ]
  },
  {
    "type": "debug.trace_var",
    "category": "debug",
    "label": "追蹤單一變數值",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.info(\"TRACE\", {{name}}, \"=\", __state[{{name}}]);",
    "slots": [
      {
        "name": "name",
        "label": "變數名",
        "valueType": "string",
        "kind": "field",
        "defaultValue": "count"
      }
    ]
  },
  {
    "type": "debug.group_start",
    "category": "debug",
    "label": "日誌群組開始",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.info(\"▼ \" + String({{title}}));",
    "slots": [
      {
        "name": "title",
        "label": "群組名",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "Group"
      }
    ]
  },
  {
    "type": "debug.group_end",
    "category": "debug",
    "label": "日誌群組結束",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.info(\"▲ ---\");"
  },
  {
    "type": "debug.inspect_fns",
    "category": "debug",
    "label": "列出目前函數清單",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.info(\"FUNCTIONS:\", Object.keys(__fns).join(\", \"));"
  },
  {
    "type": "debug.fps_once",
    "category": "debug",
    "label": "估算目前幀率",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "{ const __t1=performance.now(); requestAnimationFrame(()=>{ console.info(\"FPS ~\", Math.round(1000/Math.max(1,performance.now()-__t1))); }); }"
  },
  {
    "type": "debug.echo_time",
    "category": "debug",
    "label": "輸出目前精確時間",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.info(\"TIME:\", new Date().toISOString());"
  },
  {
    "type": "debug.todo",
    "category": "debug",
    "label": "標記待辦註解",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.warn(\"TODO:\", {{note}});",
    "slots": [
      {
        "name": "note",
        "label": "備註",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "待優化"
      }
    ]
  },
  {
    "type": "debug.fail_now",
    "category": "debug",
    "label": "強制觸發測試失敗",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "throw new Error(\"TEST FAIL: \" + String({{reason}}));",
    "slots": [
      {
        "name": "reason",
        "label": "原因",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "手動失敗"
      }
    ]
  },
  {
    "type": "debug.ok_banner",
    "category": "debug",
    "label": "輸出通過標記",
    "shape": "statement",
    "accentColor": "#16a34a",
    "emit": "console.info(\"✔ \" + String({{label}}));",
    "slots": [
      {
        "name": "label",
        "label": "項目",
        "valueType": "string",
        "kind": "input",
        "defaultValue": "檢查完成"
      }
    ]
  }
];
