export type ShadowObject = { id: string; x: number; y: number; z: number; w?: number; h?: number; r?: number };
export type ShadowAxis = { object: string; key: 'x' | 'z' | 'r'; values: number[] };
export type ShadowTarget = { id: string; box: number[]; allowedLit: number[] };
export type ShadowLevel = { id: string; title: string; boards: ShadowObject[]; lamps: ShadowObject[]; axes: ShadowAxis[]; targets: ShadowTarget[] };
export type ShadowState = { level: number; boards: ShadowObject[]; lamps: ShadowObject[] };
export type ShadowAction = { object: string; key: string; value: number };
export type ShadowRect = { box: number[]; lamp: string; board: string };
export type ShadowResult = { id: string; counts: number[]; ok: boolean; allowedLit: number[] };
export const SHADOW_VERSION = 'shadow-contract-v1';
export const SHADOW_METADATA = { status: 'draft', audience: '8–9岁中文短文读者及共读家庭；适龄未验证', boundary: '原创屏内模拟，不是真实日程；不代表学习效果。真人内容、权利、适龄签收与家庭观察待完成。', model: '理想小点灯、不透光矩形板、板和幕平行。真实灯和阳光的影边可能不一样。', sources: ['https://www.exploratorium.edu/sites/default/files/files/Tinkering%20Studio%20Light%20and%20Shadow%20Starter%20Cards_English.pdf', 'https://www.physics.purdue.edu/demos/display_page.php?item=7C-05'] };
export const SHADOW_LEVELS: ShadowLevel[] = [
  {
    "id": "C1",
    "title": "影子搬家",
    "boards": [
      {
        "id": "A",
        "x": 0,
        "y": 0,
        "z": 3,
        "w": 1,
        "h": 1,
        "r": 0
      }
    ],
    "lamps": [
      {
        "id": "L",
        "x": 0,
        "y": 0,
        "z": 0
      }
    ],
    "axes": [
      {
        "object": "A",
        "key": "x",
        "values": [
          -1.5,
          -1.25,
          -1.0,
          -0.75,
          -0.5,
          -0.25,
          0.0,
          0.25,
          0.5,
          0.75,
          1.0,
          1.25,
          1.5
        ]
      }
    ],
    "targets": [
      {
        "id": "右牌",
        "box": [
          1.5,
          2.5,
          -0.75,
          0.75
        ],
        "allowedLit": [
          0
        ]
      },
      {
        "id": "左窗",
        "box": [
          -2.5,
          -1.5,
          -0.5,
          0.5
        ],
        "allowedLit": [
          1
        ]
      }
    ]
  },
  {
    "id": "C2",
    "title": "小板大影",
    "boards": [
      {
        "id": "A",
        "x": 0,
        "y": 0,
        "z": 3,
        "w": 1,
        "h": 1,
        "r": 0
      }
    ],
    "lamps": [
      {
        "id": "L",
        "x": 0,
        "y": 0,
        "z": 0
      }
    ],
    "axes": [
      {
        "object": "A",
        "key": "x",
        "values": [
          -0.5,
          -0.25,
          0,
          0.25,
          0.5
        ]
      },
      {
        "object": "A",
        "key": "z",
        "values": [
          2,
          3,
          4
        ]
      }
    ],
    "targets": [
      {
        "id": "高牌",
        "box": [
          -0.75,
          0.75,
          -1.25,
          1.25
        ],
        "allowedLit": [
          0
        ]
      },
      {
        "id": "右窗",
        "box": [
          2.5,
          3.25,
          -0.5,
          0.5
        ],
        "allowedLit": [
          1
        ]
      }
    ]
  },
  {
    "id": "C3",
    "title": "搬灯不搬板",
    "boards": [
      {
        "id": "A",
        "x": 0,
        "y": 0,
        "z": 3,
        "w": 1,
        "h": 1,
        "r": 0
      }
    ],
    "lamps": [
      {
        "id": "L",
        "x": 0,
        "y": 0,
        "z": 0
      }
    ],
    "axes": [
      {
        "object": "L",
        "key": "x",
        "values": [
          -2.5,
          -2.0,
          -1.5,
          -1.0,
          -0.5,
          0.0,
          0.5,
          1.0,
          1.5,
          2.0,
          2.5
        ]
      }
    ],
    "targets": [
      {
        "id": "左牌",
        "box": [
          -2.5,
          -1.5,
          -0.75,
          0.75
        ],
        "allowedLit": [
          0
        ]
      },
      {
        "id": "右窗",
        "box": [
          1.5,
          2.5,
          -0.5,
          0.5
        ],
        "allowedLit": [
          1
        ]
      }
    ]
  },
  {
    "id": "C4",
    "title": "两边暗中间亮",
    "boards": [
      {
        "id": "A",
        "x": -0.5,
        "y": 0,
        "z": 3,
        "w": 0.75,
        "h": 1,
        "r": 0
      },
      {
        "id": "B",
        "x": 0.5,
        "y": 0,
        "z": 3,
        "w": 0.75,
        "h": 1,
        "r": 0
      }
    ],
    "lamps": [
      {
        "id": "L",
        "x": 0,
        "y": 0,
        "z": 0
      }
    ],
    "axes": [
      {
        "object": "A",
        "key": "x",
        "values": [
          -1.25,
          -1.0,
          -0.75,
          -0.5,
          -0.25,
          0.0,
          0.25,
          0.5,
          0.75,
          1.0,
          1.25
        ]
      },
      {
        "object": "B",
        "key": "x",
        "values": [
          -1.25,
          -1.0,
          -0.75,
          -0.5,
          -0.25,
          0.0,
          0.25,
          0.5,
          0.75,
          1.0,
          1.25
        ]
      }
    ],
    "targets": [
      {
        "id": "左牌",
        "box": [
          -2,
          -1.25,
          -0.75,
          0.75
        ],
        "allowedLit": [
          0
        ]
      },
      {
        "id": "右牌",
        "box": [
          1.25,
          2,
          -0.75,
          0.75
        ],
        "allowedLit": [
          0
        ]
      },
      {
        "id": "中窗",
        "box": [
          -0.25,
          0.25,
          -0.5,
          0.5
        ],
        "allowedLit": [
          1
        ]
      }
    ]
  },
  {
    "id": "C5",
    "title": "横过来就不同",
    "boards": [
      {
        "id": "A",
        "x": 0,
        "y": 0,
        "z": 3,
        "w": 0.5,
        "h": 1.5,
        "r": 0
      }
    ],
    "lamps": [
      {
        "id": "L",
        "x": 0,
        "y": 0,
        "z": 0
      }
    ],
    "axes": [
      {
        "object": "A",
        "key": "x",
        "values": [
          -0.5,
          -0.25,
          0,
          0.25,
          0.5
        ]
      },
      {
        "object": "A",
        "key": "r",
        "values": [
          0,
          90
        ]
      }
    ],
    "targets": [
      {
        "id": "横牌",
        "box": [
          -1,
          1,
          -0.375,
          0.375
        ],
        "allowedLit": [
          0
        ]
      },
      {
        "id": "下窗",
        "box": [
          -0.375,
          0.375,
          1.25,
          1.75
        ],
        "allowedLit": [
          1
        ]
      }
    ]
  },
  {
    "id": "C6",
    "title": "两盏都挡住",
    "boards": [
      {
        "id": "A",
        "x": 0.5,
        "y": 0,
        "z": 2,
        "w": 1,
        "h": 1,
        "r": 0
      }
    ],
    "lamps": [
      {
        "id": "L",
        "x": -0.5,
        "y": 0,
        "z": 0
      },
      {
        "id": "R",
        "x": 0.5,
        "y": 0,
        "z": 0
      }
    ],
    "axes": [
      {
        "object": "A",
        "key": "x",
        "values": [
          -1.0,
          -0.75,
          -0.5,
          -0.25,
          0.0,
          0.25,
          0.5,
          0.75,
          1.0
        ]
      },
      {
        "object": "A",
        "key": "z",
        "values": [
          2,
          3,
          4
        ]
      }
    ],
    "targets": [
      {
        "id": "中牌",
        "box": [
          -0.375,
          0.375,
          -0.375,
          0.375
        ],
        "allowedLit": [
          0
        ]
      },
      {
        "id": "左窗",
        "box": [
          -2.25,
          -1.75,
          -0.5,
          0.5
        ],
        "allowedLit": [
          1,
          2
        ]
      },
      {
        "id": "右窗",
        "box": [
          1.75,
          2.25,
          -0.5,
          0.5
        ],
        "allowedLit": [
          1,
          2
        ]
      }
    ]
  }
];

export function shadowLevel(value: number | ShadowState): ShadowLevel {
  const n = typeof value === 'number' ? value : value.level;
  return SHADOW_LEVELS[Number.isInteger(n) && n >= 1 && n <= 6 ? n - 1 : 0];
}
export function createShadow(level = 1): ShadowState {
  const definition = shadowLevel(level);
  return { level: SHADOW_LEVELS.indexOf(definition) + 1, boards: definition.boards.map(o => ({ ...o })), lamps: definition.lamps.map(o => ({ ...o })) };
}
export function shadowObject(s: ShadowState, id: string) { return [...s.boards, ...s.lamps].find(o => o.id === id); }
export function shadowAxis(s: ShadowState, id: string, key: string) { return shadowLevel(s).axes.find(a => a.object === id && a.key === key); }
export function shadowExtent(b: ShadowObject) { return b.r === 90 ? [b.h || 0, b.w || 0] : [b.w || 0, b.h || 0]; }
function clearBoards(bs: ShadowObject[]) {
  return bs.every((a, i) => bs.slice(i + 1).every(b => {
    const [aw, ah] = shadowExtent(a), [bw, bh] = shadowExtent(b);
    return a.z !== b.z || 2 * Math.abs(a.x - b.x) >= aw + bw || 2 * Math.abs(a.y - b.y) >= ah + bh;
  }));
}
// A slot selection or drag is atomic, but every adjacent state on its path is
// validated. In C4 a long drag cannot teleport a board through its neighbour.
export function reduceShadow(s: ShadowState, action: ShadowAction): ShadowState {
  if (!action || typeof action.object !== 'string' || !Number.isFinite(action.value)) return s;
  const axis = shadowAxis(s, action.object, action.key), object = shadowObject(s, action.object);
  if (!axis || !object) return s;
  const from = axis.values.indexOf(object[axis.key] || 0), to = axis.values.indexOf(action.value);
  if (from < 0 || to < 0 || from === to) return s;
  let next = s;
  const direction = to > from ? 1 : -1;
  for (let i = from + direction; i !== to + direction; i += direction) {
    const change = (o: ShadowObject) => o.id === action.object ? { ...o, [axis.key]: axis.values[i] } : o;
    next = { ...next, boards: next.boards.map(change), lamps: next.lamps.map(change) };
    if (!clearBoards(next.boards)) return s;
  }
  return next;
}
export function shadowStep(s: ShadowState, id: string, direction: number): ShadowState {
  const a = shadowAxis(s, id, 'x'), o = shadowObject(s, id);
  if (!a || !o || (direction !== -1 && direction !== 1)) return s;
  return reduceShadow(s, { object: id, key: 'x', value: a.values[a.values.indexOf(o.x) + direction] });
}
export function shadowProjection(s: ShadowState): ShadowRect[] {
  return s.lamps.flatMap(l => s.boards.map(b => {
    const [w, h] = shadowExtent(b), k = 6 / b.z;
    const x = l.x + (b.x - l.x) * k, y = l.y + (b.y - l.y) * k;
    return { lamp: l.id, board: b.id, box: [x - w * k / 2, x + w * k / 2, y - h * k / 2, y + h * k / 2] };
  }));
}
function contains(box: number[], x: number, y: number) { return box[0] <= x && x <= box[1] && box[2] <= y && y <= box[3]; }
function cuts(lo: number, hi: number, edges: number[]) { return [...new Set([lo, hi, ...edges.filter(v => lo <= v && v <= hi)])].sort((a, b) => a - b); }
function representatives(values: number[]) { return [...values, ...values.slice(1).map((v, i) => (values[i] + v) / 2)]; }
export function shadowLitAt(s: ShadowState, x: number, y: number, projections = shadowProjection(s)): number {
  return s.lamps.filter(l => !projections.some(r => r.lamp === l.id && contains(r.box, x, y))).length;
}
export function shadowResults(s: ShadowState): ShadowResult[] {
  const rects = shadowProjection(s);
  return shadowLevel(s).targets.map(t => {
    const [x0, x1, y0, y1] = t.box;
    const xs = representatives(cuts(x0, x1, rects.flatMap(r => r.box.slice(0, 2))));
    const ys = representatives(cuts(y0, y1, rects.flatMap(r => r.box.slice(2, 4))));
    const counts = [...new Set(xs.flatMap(x => ys.map(y => shadowLitAt(s, x, y, rects))))].sort();
    return { id: t.id, counts, ok: counts.every(n => t.allowedLit.includes(n)), allowedLit: [...t.allowedLit] };
  });
}
export function shadowSolved(s: ShadowState) { return shadowResults(s).every(t => t.ok); }
// Rendering receives a cell partition, never decides whether the puzzle wins.
export function shadowCells(s: ShadowState) {
  const rects = shadowProjection(s), xs = cuts(-4, 4, rects.flatMap(r => r.box.slice(0, 2))), ys = cuts(-2, 2, rects.flatMap(r => r.box.slice(2, 4)));
  return xs.slice(1).flatMap((x, i) => ys.slice(1).map((y, j) => ({ box: [xs[i], x, ys[j], y], lit: shadowLitAt(s, (xs[i] + x) / 2, (ys[j] + y) / 2, rects) })));
}
