import {
  createRoad,
  reduceRoad,
  roadAt,
  roadHouse,
  roadLevel,
  roadPad,
  roadStock,
  roadLocked,
  ROAD_TASKS,
  ROAD_LEVELS,
  type Road,
  type Pad,
  type RoadState,
} from "../../../packages/family/road-delivery.ts";
import { drawRoad } from "../../../miniprogram/src/subpackages/road-delivery/play/scene.ts";
import {
  ROAD_ART_FILES,
  type RoadArt,
} from "../../../miniprogram/src/subpackages/road-delivery/play/art.ts";
import { roadSession } from "../session.ts";

declare const ROAD_IMAGES: Record<string, string>;
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const button = (id: string) => el<HTMLButtonElement>(id);
const glyph: Record<Road, string> = {
  NS: "┃",
  EW: "━",
  NE: "┗",
  ES: "┏",
  SW: "┓",
  WN: "┛",
};
const cycle: Road[] = ["NE", "ES", "SW", "WN"];
const key = "family-gamehouse:road:v1";
const browserStore = {
  read() {
    const value = localStorage.getItem(key);
    return value === null ? null : JSON.parse(value);
  },
  write(record: Record<string, unknown>) {
    localStorage.setItem(key, JSON.stringify(record));
  },
};
const newSession = () =>
  roadSession(browserStore, Date.now, { recoverInterrupted: true });
let session = newSession();
let game: RoadState | null = null,
  levels = new Map<number, RoadState>();
let material: Road | null = null,
  selected: Pad | null = null,
  notice = "";
let view = "home",
  locked = false,
  lockRequested = false;
let pendingHandoff = false;
let release: (() => void) | null = null;
let drag: { id: number; x: number; y: number; source: string } | null = null;
let suppressClick = false;
const art: RoadArt = {};
const board = el("board"),
  grid = el("grid"),
  canvas = el<HTMLCanvasElement>("scene");
const context = canvas.getContext("2d");
el<HTMLImageElement>("cover").src = ROAD_IMAGES["toy-environment.jpg"];
function show(name: string) {
  if (view !== name) drag = null;
  view = name;
  for (const id of ["home", "rest", "game", "blocked"])
    el(id).hidden = id !== name;
}
function block(message: string) {
  if (game) game = reduceRoad(game, { type: "pause" });
  el("reason").textContent = message;
  show("blocked");
}
function sync() {
  if (!locked || pendingHandoff || document.hidden) return false;
  const r = session.readFamilySnapshot(game !== null && view === "game");
  if (!r.ok) {
    block("暂时读写不了本机设置。请检查浏览器是否允许本地存储。");
    return false;
  }
  document.body.classList.toggle("large", r.state.large);
  button("font").textContent = r.state.large ? "使用标准字" : "使用大字";
  if (r.budget.restUntil) {
    if (game) game = reduceRoad(game, { type: "pause" });
    show("rest");
    return false;
  }
  show(game ? "game" : "home");
  return true;
}
async function acquire() {
  if (locked) {
    if (pendingHandoff) {
      finishHandoff();
      return;
    }
    sync();
    paint();
    return;
  }
  if (lockRequested || document.hidden) return;
  if (!navigator.locks) {
    block("请使用支持本地存储与页面互斥锁的浏览器，或在安全来源打开此文件。");
    return;
  }
  lockRequested = true;
  try {
    await navigator.locks.request(key, { ifAvailable: true }, async (lock) => {
      if (!lock) {
        block("另一个页面正在使用本机游戏时间。请回到那个页面，或关闭后重试。");
        return;
      }
      if (document.hidden) return;
      session = newSession();
      locked = true;
      const hold = new Promise<void>((resolve) => {
        release = resolve;
      });
      sync();
      paint();
      await hold;
    });
  } catch {
    block("浏览器未开放此页面使用本机设置所需的权限。");
  } finally {
    lockRequested = false;
    if (!document.hidden && !locked && view !== "blocked") void acquire();
  }
}
function finishHandoff() {
  if (!locked || !pendingHandoff) return;
  if (!session.childBudget(false).ok) {
    block("游戏时间暂时无法保存。恢复本机存储后可重试。");
    return;
  }
  pendingHandoff = false;
  locked = false;
  show(game ? "game" : "home");
  release?.();
  release = null;
}
function leaveForeground() {
  drag = null;
  if (game) game = reduceRoad(game, { type: "pause" });
  if (locked) {
    pendingHandoff = true;
    finishHandoff();
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) leaveForeground();
  else void acquire();
});
window.addEventListener("pagehide", leaveForeground);
window.addEventListener("pageshow", () => void acquire());
button("retry").onclick = () => void acquire();
function act(fn: () => void) {
  if (document.hidden || !locked || !sync()) return;
  fn();
  paint();
}
button("start").onclick = () =>
  act(() => {
    game = createRoad();
    levels.clear();
    el<HTMLSelectElement>("levels").value = "1";
    el<HTMLDetailsElement>("tools").open = false;
    resetChoice();
    show("game");
    sync();
  });
button("exit").onclick = () =>
  act(() => {
    session.childBudget(false);
    game = null;
    levels.clear();
    resetChoice();
    show("home");
  });
button("font").onclick = () =>
  act(() => {
    if (!session.setLarge(!document.body.classList.contains("large")))
      block("字号未保存，请重试。");
    else sync();
  });
function resetChoice() {
  material = null;
  selected = null;
  notice = "";
  drag = null;
}
function renderMap(s: RoadState) {
  const level = roadLevel(s),
    width = board.getBoundingClientRect().width || 320;
  board.style.aspectRatio = "5 / " + level.height;
  const scale = Math.min(devicePixelRatio || 1, 3),
    w = Math.round(width * scale),
    h = Math.round((w * level.height) / 5);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  if (context) {
    context.setTransform(w / 500, 0, 0, h / (level.height * 100), 0, 0);
    drawRoad(context, s, {
      art,
      selected,
      large: document.body.classList.contains("large"),
      width,
    });
  }
  grid.classList.toggle("fallback", !context);
  // Keep each control in place while focus or a pointer belongs to it.
  if (grid.dataset.level !== String(s.level)) {
    grid.replaceChildren();
    grid.dataset.level = String(s.level);
    for (let y = 0; y < level.height; y++)
      for (let x = 0; x < 5; x++) {
        const pad = roadPad(x, y, s),
          cell = document.createElement(pad ? "button" : "span");
        if (pad) {
          cell.dataset.pad = pad.id;
          cell.onclick = () => act(() => pick(pad.id));
        }
        grid.append(cell);
      }
  }
  Array.from(grid.children).forEach((node, i) => {
    const x = i % 5,
      y = Math.floor(i / 5),
      pad = roadPad(x, y, s),
      road = roadAt(s, x, y);
    const house = roadHouse(s, x, y),
      car = s.car.x === x && s.car.y === y;
    const description = [
      pad ? "纸槽 " + pad.id : "固定格",
      road ? glyph[road] : "空",
      house === "rabbit" ? "小兔家" : house === "grandma" ? "奶奶家" : "",
      car ? "小车" : "",
    ]
      .filter(Boolean)
      .join(" ");
    node.setAttribute("aria-label", description);
    node.textContent = context ? "" : description;
    if (pad) {
      node.setAttribute("aria-pressed", String(selected === pad.id));
      (node as HTMLButtonElement).disabled =
        s.running || s.status === "complete";
    }
  });
}
function paint() {
  if (view !== "game" || !game) return;
  const s = game,
    stock = roadStock(s),
    done = s.status === "complete",
    busy = s.running || done;
  el("level").textContent = "第" + s.level + "关 · " + roadLevel(s).name;
  el("mission").textContent = ROAD_TASKS[s.mission];
  el("owner").textContent =
    "伞在" +
    { rabbit: "小兔手里", grandma: "奶奶手里", car: "车斗里" }[s.owner] +
    "。";
  el("feedback").textContent = notice || s.feedback;
  for (const [id, n, shape, title] of [
    ["straight", stock.straight, "NS", "直路"],
    ["curve", stock.curve, "NE", "弯路"],
  ] as const) {
    const chosen =
      material !== null &&
      (id === "curve" ? cycle.includes(material) : !cycle.includes(material));
    const b = button(id);
    b.textContent = glyph[chosen ? material! : shape] + " " + title + " × " + n;
    b.disabled = busy || n === 0;
    b.setAttribute("aria-pressed", String(chosen));
  }
  const editable = selected && s.tiles[selected] && !roadLocked(s, selected);
  button("rotate").disabled = busy || (!material && !editable);
  button("remove").disabled = busy || !editable;
  button("go").textContent = done
    ? s.mission === 1
      ? "接归还委托"
      : s.level < 6
        ? "下一关"
        : "回首页"
    : s.running
      ? "暂停"
      : ["paused", "gap", "pickup"].includes(s.status)
        ? "继续试走"
        : "试走";
  button("restart").disabled = done || s.running;
  renderMap(s);
}
function pick(pad: Pad) {
  if (!game || game.running || game.status === "complete") return;
  if (roadLocked(game, pad)) {
    notice = "车下的路暂时不能改。";
    return;
  }
  if (game.tiles[pad]) {
    selected = pad;
    material = null;
    notice = "选好路了，可以旋转或搬到空槽。";
    return;
  }
  const next = material
    ? reduceRoad(game, { type: "place", pad, road: material })
    : selected
      ? reduceRoad(game, { type: "move", from: selected, to: pad })
      : game;
  if (next === game) {
    notice = "先选材料或已铺的路，再点空槽。";
    return;
  }
  game = next;
  resetChoice();
  selected = pad;
}
function choose(shape: Road) {
  if (!game || game.running || game.status === "complete") return;
  material = shape;
  selected = null;
  notice = "点一个空纸槽放下，也可以先旋转。";
}
button("straight").onclick = () => act(() => choose("NS"));
button("curve").onclick = () => act(() => choose("NE"));
button("rotate").onclick = () =>
  act(() => {
    if (material) {
      material = cycle.includes(material)
        ? cycle[(cycle.indexOf(material) + 1) % 4]
        : material === "NS"
          ? "EW"
          : "NS";
      notice = "方向换好了，点空槽放下。";
    } else if (game && selected) {
      game = reduceRoad(game, { type: "rotate", pad: selected });
      notice = "";
    }
  });
button("remove").onclick = () =>
  act(() => {
    if (game && selected) {
      game = reduceRoad(game, { type: "remove", pad: selected });
      resetChoice();
    }
  });
function switchLevel(n: number) {
  if (game) levels.set(game.level, reduceRoad(game, { type: "pause" }));
  game = levels.get(n) ?? createRoad(n);
  resetChoice();
  el<HTMLSelectElement>("levels").value = String(n);
  el<HTMLDetailsElement>("tools").open = false;
}
button("go").onclick = () =>
  act(() => {
    if (!game) return;
    resetChoice();
    if (game.status === "complete" && game.mission === 2) {
      if (game.level < 6) switchLevel(game.level + 1);
      else button("exit").click();
    } else
      game = reduceRoad(game, {
        type:
          game.status === "complete" ? "next" : game.running ? "pause" : "run",
      });
  });
button("restart").onclick = () =>
  act(() => {
    if (game) {
      game = reduceRoad(game, { type: "restart" });
      resetChoice();
    }
  });
for (const level of ROAD_LEVELS)
  el<HTMLSelectElement>("levels").add(new Option(level.name, String(level.id)));
button("switch").onclick = () =>
  act(() => switchLevel(Number(el<HTMLSelectElement>("levels").value)));
// On compact screens scrolling always wins. Point-and-place remains available in every viewport.
function draggable() {
  return matchMedia("(min-width:360px) and (min-height:650px)").matches;
}
document.addEventListener("pointerdown", (e) => {
  if (
    view !== "game" ||
    !game ||
    game.running ||
    game.status === "complete" ||
    !draggable() ||
    !e.isPrimary ||
    e.button !== 0
  )
    return;
  const b = (e.target as Element).closest<HTMLButtonElement>("button");
  if (!b || b.disabled) return;
  const source = b.dataset.pad || b.id;
  if (
    source !== "curve" &&
    source !== "straight" &&
    (!game.tiles[source as Pad] || roadLocked(game, source as Pad))
  )
    return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, source };
});
document.addEventListener("pointercancel", () => {
  drag = null;
});
document.addEventListener("pointerup", (e) => {
  const d = drag;
  drag = null;
  if (
    !d ||
    d.id !== e.pointerId ||
    Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10
  )
    return;
  suppressClick = true;
  setTimeout(() => {
    suppressClick = false;
  }, 0);
  const pad = document
    .elementFromPoint(e.clientX, e.clientY)
    ?.closest<HTMLElement>("[data-pad]")?.dataset.pad as Pad | undefined;
  act(() => {
    if (!game || !pad || game.tiles[pad] || roadLocked(game, pad)) return;
    if (d.source === "curve" || d.source === "straight")
      choose(d.source === "curve" ? "NE" : "NS");
    else {
      selected = d.source as Pad;
      material = null;
    }
    pick(pad);
  });
});
document.addEventListener(
  "click",
  (e) => {
    if (suppressClick) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
window.addEventListener("resize", () => {
  drag = null;
  paint();
});
for (const [key, name] of Object.entries(ROAD_ART_FILES)) {
  const img = new Image();
  img.onload = () => {
    art[key as keyof RoadArt] = img;
    paint();
  };
  img.src = ROAD_IMAGES[name];
}
setInterval(() => {
  if (pendingHandoff) {
    finishHandoff();
    return;
  }
  if (!locked || document.hidden || view === "home") return;
  if (!sync()) return;
  if (game?.running) {
    game = reduceRoad(game, { type: "step" });
    notice = "";
  }
  paint();
}, 700);
void acquire();
