import type { Road, Direction, Pad } from './road-delivery.ts';
export type RoadLevel = { id: number; name: string; width: 5; height: 4 | 5; fixed: Readonly<Record<string, Road>>; pads: Readonly<Record<string, readonly [number, number]>>; stock: { curve: number; straight: number }; station: { position: readonly [number, number]; entry: Direction }; rabbit: readonly [number, number]; grandma: readonly [number, number]; portraits: { rabbit: readonly [number, number]; grandma: readonly [number, number] }; initial: Readonly<Partial<Record<Pad, Road>>>; stationSign: readonly [number, number]; decision: string };
// Frozen R4 scheme; action certificates remain outside the application bundle.
export const ROAD_LEVELS: readonly RoadLevel[] = [
  {
    "id": 1,
    "name": "先搭一段",
    "width": 5,
    "height": 4,
    "fixed": {
      "0,0": "ES",
      "1,0": "EW",
      "3,0": "EW",
      "0,1": "NS",
      "2,1": "NS",
      "4,1": "NS",
      "1,2": "EW",
      "3,2": "EW",
      "2,3": "NS"
    },
    "pads": {
      "A": [
        2,
        0
      ],
      "B": [
        4,
        0
      ],
      "C": [
        0,
        2
      ],
      "D": [
        2,
        2
      ],
      "E": [
        4,
        2
      ]
    },
    "stock": {
      "curve": 2,
      "straight": 2
    },
    "station": {
      "position": [
        2,
        3
      ],
      "entry": "S"
    },
    "rabbit": [
      0,
      1
    ],
    "grandma": [
      4,
      1
    ],
    "portraits": {
      "rabbit": [
        1,
        1
      ],
      "grandma": [
        3,
        1
      ]
    },
    "initial": {
      "A": "EW"
    },
    "decision": "既有第一关原样；先认清取送顺序，再选择搬哪块身后弯路。",
    "stationSign": [
      3,
      3
    ]
  },
  {
    "id": 2,
    "name": "横街收伞",
    "width": 5,
    "height": 4,
    "fixed": {
      "0,0": "ES",
      "1,0": "EW",
      "3,0": "EW",
      "0,1": "NS",
      "2,1": "NS",
      "4,1": "NS",
      "1,2": "EW",
      "3,2": "EW",
      "2,3": "NS"
    },
    "pads": {
      "A": [
        2,
        0
      ],
      "B": [
        4,
        0
      ],
      "C": [
        0,
        2
      ],
      "D": [
        2,
        2
      ],
      "E": [
        4,
        2
      ]
    },
    "stock": {
      "curve": 2,
      "straight": 2
    },
    "station": {
      "position": [
        2,
        3
      ],
      "entry": "S"
    },
    "rabbit": [
      0,
      1
    ],
    "grandma": [
      3,
      2
    ],
    "portraits": {
      "rabbit": [
        1,
        1
      ],
      "grandma": [
        3,
        1
      ]
    },
    "initial": {
      "A": "EW"
    },
    "decision": "奶奶位于横向贯通路；从左或右取伞会让归还段从不同出口开始。",
    "stationSign": [
      3,
      3
    ]
  },
  {
    "id": 3,
    "name": "直路也要搬",
    "width": 5,
    "height": 4,
    "fixed": {
      "1,0": "EW",
      "0,1": "NS",
      "2,1": "NS",
      "4,1": "NS",
      "3,2": "EW",
      "2,3": "NS"
    },
    "pads": {
      "F": [
        0,
        0
      ],
      "A": [
        2,
        0
      ],
      "H": [
        3,
        0
      ],
      "B": [
        4,
        0
      ],
      "C": [
        0,
        2
      ],
      "G": [
        1,
        2
      ],
      "D": [
        2,
        2
      ],
      "E": [
        4,
        2
      ]
    },
    "stock": {
      "curve": 2,
      "straight": 2
    },
    "station": {
      "position": [
        2,
        3
      ],
      "entry": "S"
    },
    "rabbit": [
      0,
      1
    ],
    "grandma": [
      4,
      1
    ],
    "portraits": {
      "rabbit": [
        1,
        1
      ],
      "grandma": [
        3,
        1
      ]
    },
    "initial": {
      "A": "EW"
    },
    "decision": "新增上右、下左直路槽和左上弯槽；直路与弯路都要安排周转。",
    "stationSign": [
      3,
      3
    ]
  },
  {
    "id": 4,
    "name": "从横站出发",
    "width": 5,
    "height": 4,
    "fixed": {
      "1,0": "EW",
      "3,0": "EW",
      "0,1": "NS",
      "2,1": "NS",
      "4,1": "NS",
      "1,2": "EW",
      "3,2": "EW",
      "1,3": "EW"
    },
    "pads": {
      "F": [
        0,
        0
      ],
      "A": [
        2,
        0
      ],
      "B": [
        4,
        0
      ],
      "C": [
        0,
        2
      ],
      "D": [
        2,
        2
      ],
      "E": [
        4,
        2
      ],
      "I": [
        2,
        3
      ]
    },
    "stock": {
      "curve": 2,
      "straight": 2
    },
    "station": {
      "position": [
        1,
        3
      ],
      "entry": "W"
    },
    "rabbit": [
      1,
      0
    ],
    "grandma": [
      4,
      1
    ],
    "portraits": {
      "rabbit": [
        1,
        1
      ],
      "grandma": [
        3,
        1
      ]
    },
    "initial": {},
    "decision": "起步先用一块弯路进入主网；判断何时释放站口材料，并选择从小兔左右哪边取伞。",
    "stationSign": [
      0,
      3
    ]
  },
  {
    "id": 5,
    "name": "上下两条街",
    "width": 5,
    "height": 5,
    "fixed": {
      "0,0": "ES",
      "1,0": "EW",
      "3,0": "EW",
      "0,1": "NS",
      "2,1": "NS",
      "4,1": "NS",
      "1,2": "EW",
      "3,2": "EW",
      "1,3": "EW",
      "3,3": "EW",
      "2,4": "NS"
    },
    "pads": {
      "A": [
        2,
        0
      ],
      "B": [
        4,
        0
      ],
      "C": [
        0,
        2
      ],
      "D": [
        2,
        2
      ],
      "E": [
        4,
        2
      ],
      "F": [
        0,
        3
      ],
      "G": [
        2,
        3
      ],
      "H": [
        4,
        3
      ]
    },
    "stock": {
      "curve": 2,
      "straight": 2
    },
    "station": {
      "position": [
        2,
        4
      ],
      "entry": "S"
    },
    "rabbit": [
      0,
      1
    ],
    "grandma": [
      3,
      3
    ],
    "portraits": {
      "rabbit": [
        1,
        1
      ],
      "grandma": [
        3,
        4
      ]
    },
    "initial": {},
    "decision": "奶奶在下街横路，小兔在左上；中街、下街和中央通道争用直路，归还不能按左右镜像照抄。",
    "stationSign": [
      1,
      4
    ]
  },
  {
    "id": 6,
    "name": "错位联络路",
    "width": 5,
    "height": 5,
    "fixed": {
      "1,0": "EW",
      "0,1": "NS",
      "2,1": "NS",
      "4,1": "NS",
      "3,2": "EW",
      "1,3": "NE",
      "3,3": "EW",
      "2,4": "NS"
    },
    "pads": {
      "J": [
        0,
        0
      ],
      "A": [
        2,
        0
      ],
      "M": [
        3,
        0
      ],
      "B": [
        4,
        0
      ],
      "C": [
        0,
        2
      ],
      "K": [
        1,
        2
      ],
      "D": [
        2,
        2
      ],
      "E": [
        4,
        2
      ],
      "G": [
        2,
        3
      ],
      "H": [
        4,
        3
      ]
    },
    "stock": {
      "curve": 3,
      "straight": 2
    },
    "station": {
      "position": [
        2,
        4
      ],
      "entry": "S"
    },
    "rabbit": [
      1,
      0
    ],
    "grandma": [
      3,
      3
    ],
    "portraits": {
      "rabbit": [
        1,
        1
      ],
      "grandma": [
        3,
        4
      ]
    },
    "initial": {},
    "decision": "两个横向交接点错位，K与固定联络弯(1,3)连接上下街，替换旧左下大绕路；三弯两直产生短路多停或联络少停的取舍。",
    "stationSign": [
      1,
      4
    ]
  }
];
