// Approved shadow-contract-v1 data and independent integer ray oracle.
// No wx, configuration, renderer, runtime, network or product geometry imports.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
export const SHADOW_CATALOG = {
  "version": "shadow-contract-v1",
  "status": "draft, independent review pending",
  "base": "69aba6623ae90f9683eb4f6d1b08660004f8693f",
  "screen": {
    "z": 6,
    "box": [
      -4,
      4,
      -2,
      2
    ]
  },
  "boundary": "closed opaque boards; bright targets cannot touch shadows",
  "collision": "same-plane boards may touch but not overlap in positive area",
  "levels": [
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
      ],
      "traces": {
        "main": [
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          }
        ],
        "alternate": [
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          }
        ],
        "counterexample": [
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "A",
            "key": "x",
            "direction": -1
          }
        ],
        "recovery": [
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": 1
          }
        ]
      }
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
      ],
      "traces": {
        "main": [
          {
            "object": "A",
            "key": "z",
            "direction": -1
          }
        ],
        "alternate": [
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "z",
            "direction": -1
          }
        ],
        "counterexample": [
          {
            "object": "A",
            "key": "z",
            "direction": 1
          }
        ],
        "recovery": [
          {
            "object": "A",
            "key": "z",
            "direction": -1
          },
          {
            "object": "A",
            "key": "z",
            "direction": -1
          }
        ]
      }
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
      ],
      "traces": {
        "main": [
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          }
        ],
        "alternate": [
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          }
        ],
        "counterexample": [
          {
            "object": "L",
            "key": "x",
            "direction": -1
          },
          {
            "object": "L",
            "key": "x",
            "direction": -1
          },
          {
            "object": "L",
            "key": "x",
            "direction": -1
          },
          {
            "object": "L",
            "key": "x",
            "direction": -1
          }
        ],
        "recovery": [
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          },
          {
            "object": "L",
            "key": "x",
            "direction": 1
          }
        ]
      }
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
      ],
      "traces": {
        "main": [
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "B",
            "key": "x",
            "direction": 1
          }
        ],
        "alternate": [
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "B",
            "key": "x",
            "direction": 1
          },
          {
            "object": "B",
            "key": "x",
            "direction": 1
          }
        ],
        "counterexample": [
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "B",
            "key": "x",
            "direction": -1
          },
          {
            "object": "B",
            "key": "x",
            "direction": -1
          }
        ],
        "recovery": [
          {
            "object": "B",
            "key": "x",
            "direction": 1
          },
          {
            "object": "B",
            "key": "x",
            "direction": 1
          },
          {
            "object": "B",
            "key": "x",
            "direction": 1
          },
          {
            "object": "B",
            "key": "x",
            "direction": 1
          }
        ]
      }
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
      ],
      "traces": {
        "main": [
          {
            "object": "A",
            "key": "r",
            "direction": 1
          }
        ],
        "alternate": [
          {
            "object": "A",
            "key": "x",
            "direction": 1
          },
          {
            "object": "A",
            "key": "r",
            "direction": 1
          }
        ],
        "counterexample": [
          {
            "object": "A",
            "key": "x",
            "direction": 1
          }
        ],
        "recovery": [
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "A",
            "key": "r",
            "direction": 1
          }
        ]
      }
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
      ],
      "traces": {
        "main": [
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "A",
            "key": "x",
            "direction": -1
          }
        ],
        "alternate": [
          {
            "object": "A",
            "key": "z",
            "direction": 1
          },
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "A",
            "key": "x",
            "direction": -1
          }
        ],
        "counterexample": [
          {
            "object": "A",
            "key": "z",
            "direction": 1
          }
        ],
        "recovery": [
          {
            "object": "A",
            "key": "x",
            "direction": -1
          },
          {
            "object": "A",
            "key": "x",
            "direction": -1
          }
        ]
      }
    }
  ]
};

const unit = v => { assert.equal(v * 16, Math.trunc(v * 16)); return v * 16; };
function rayBlocked(px, py, b, l) {
  const [w, h] = b.r === 90 ? [b.h, b.w] : [b.w, b.h];
  return Math.abs((6 - b.z) * unit(l.x) + b.z * px - 6 * unit(b.x)) <= 3 * unit(w)
    && Math.abs((6 - b.z) * unit(l.y) + b.z * py - 6 * unit(b.y)) <= 3 * unit(h);
}
export function rayResults(level, objects) {
  const boards = level.boards.map(o => objects[o.id]), lamps = level.lamps.map(o => objects[o.id]);
  for (const b of boards) for (const l of lamps) {
    const [w, h] = b.r === 90 ? [b.h, b.w] : [b.w, b.h];
    for (const [key, extent] of [['x', w], ['y', h]]) for (const sign of [-1, 1])
      assert.ok((6 * unit(b[key]) + sign * 3 * unit(extent) - (6 - b.z) * unit(l[key])) % (2 * b.z) === 0, 'catalog must retain exact 1/8 boundaries');
  }
  return level.targets.map(t => {
    const [x0, x1, y0, y1] = t.box.map(unit), found = new Set();
    for (const v of [x0, x1, y0, y1]) assert.ok(v % 2 === 0);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++)
      found.add(lamps.filter(l => !boards.some(b => rayBlocked(x, y, b, l))).length);
    const counts = [...found].sort();
    return { id: t.id, counts, ok: counts.every(n => t.allowedLit.includes(n)), allowedLit: [...t.allowedLit] };
  });
}
function combinations(axes, index = 0, values = []) {
  if (index === axes.length) return [values];
  return axes[index].values.flatMap(v => combinations(axes, index + 1, [...values, v]));
}
function objectsAt(level, values) {
  const objects = Object.fromEntries([...level.boards, ...level.lamps].map(o => [o.id, { ...o }]));
  level.axes.forEach((a, i) => { objects[a.object][a.key] = values[i]; });
  return objects;
}
function legal(level, objects) {
  return level.boards.every((a0, i) => level.boards.slice(i + 1).every(b0 => {
    const a = objects[a0.id], b = objects[b0.id];
    const [aw, ah] = a.r === 90 ? [a.h, a.w] : [a.w, a.h], [bw, bh] = b.r === 90 ? [b.h, b.w] : [b.w, b.h];
    return a.z !== b.z || 2 * Math.abs(a.x - b.x) >= aw + bw || 2 * Math.abs(a.y - b.y) >= ah + bh;
  }));
}
export function checkShadowDesign() {
  return SHADOW_CATALOG.levels.map(level => {
    const states = combinations(level.axes).filter(v => legal(level, objectsAt(level, v))).map(values => {
      const objects = objectsAt(level, values), targets = rayResults(level, objects);
      return { values, objects, targets, ok: targets.every(t => t.ok) };
    });
    const by = new Map(states.map(s => [s.values.join(','), s]));
    const start = [...level.boards, ...level.lamps];
    const initial = level.axes.map(a => start.find(o => o.id === a.object)[a.key]);
    function step(values, action) {
      const i = level.axes.findIndex(a => a.object === action.object && a.key === action.key);
      if (i < 0) return values;
      const axis = level.axes[i], index = axis.values.indexOf(values[i]) + action.direction;
      if (index < 0 || index >= axis.values.length) return values;
      const next = values.slice(); next[i] = axis.values[index];
      return by.has(next.join(',')) ? next : values;
    }
    const seen = new Set([initial.join(',')]), queue = [initial];
    for (let cursor = 0; cursor < queue.length; cursor++) for (const axis of level.axes) for (const direction of [-1, 1]) {
      const next = step(queue[cursor], { ...axis, direction }), key = next.join(',');
      if (!seen.has(key)) { seen.add(key); queue.push(next); }
    }
    const traces = {};
    for (const name of ['main', 'alternate', 'counterexample', 'recovery']) {
      let values = name === 'recovery' ? traces.counterexample.at(-1).values : initial;
      const rows = [by.get(values.join(','))];
      for (const action of level.traces[name]) {
        const next = step(values, action); assert.notDeepEqual(next, values);
        values = next; rows.push(by.get(values.join(',')));
      }
      assert.equal(rows.at(-1).ok, name !== 'counterexample', level.id + '/' + name); traces[name] = rows;
    }
    assert.notDeepEqual(traces.main.at(-1).values, traces.alternate.at(-1).values);
    assert.equal(by.get(initial.join(',')).ok, false);
    return { id: level.id, states, traces, reachable: seen.size, reachableSolutions: states.filter(s => seen.has(s.values.join(',')) && s.ok).length };
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(checkShadowDesign().map(l => ({ id: l.id, legal: l.states.length, reachable: l.reachable, reachableSolutions: l.reachableSolutions })), null, 2));
