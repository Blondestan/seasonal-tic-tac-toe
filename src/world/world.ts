import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Fog,
  type Group,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { type Board, CELL_COUNT } from '../game/rules';
import type { Season } from '../season';
import { Player, buildRival } from './characters';
import layouts from './layouts.json';
import { buildMark } from './marks';
import { Model } from './model';
import { PROPS, islet } from './props';
import { pushOut, shortestTurn } from './movement';
import { seededRandom } from './random';
import { ISLET_RADIUS, PLOT_RADIUS, SPACING, cellCentre, isAshore, standingHeight } from './terrain';
import { THEMES, type Theme } from './themes';

const ROAM = { x: 7, back: -6.2, front: 5.7 };
const DRIFT_AREA = { width: 32, height: 12, depth: 28 };
const SPEED = 7.5;
/** The rival keeps its spot. At sea it sits on an island of its own. */
const RIVAL_SPOT = { x: 3.3, z: -6.4 };

export interface CellSpot {
  x: number;
  y: number;
  size: number;
}

interface PlacedMark {
  group: Group;
  age: number;
  winning: boolean;
}

export function layoutCount(season: Season): number {
  return layouts[season].length;
}

/** The 3D landscape. It shows the match but knows nothing about the rules. */
export class World {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 1, 90);
  private readonly theme: Theme;
  private readonly player: Player;
  private readonly rival: Group;
  private readonly water: Mesh | null;
  private readonly drift: Points | null;
  private readonly marks = new Map<number, PlacedMark>();
  private readonly target = new Vector3(0, 0, ROAM.front);
  private readonly raycaster = new Raycaster();
  private lastFrame = 0;
  private rivalHop = 0;
  private cheer = 0;
  private ashore = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly season: Season,
    layout: number,
    private readonly calm: boolean,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.theme = THEMES[season];

    this.scene.background = new Color(this.theme.sky);
    this.scene.fog = new Fog(this.theme.sky, 27, 52);
    this.addLights();

    const ground = this.buildGround();
    this.water = season === 'summer' ? ground : null;
    this.scene.add(ground, this.buildBoard().build(), buildScenery(season, layout).build());

    this.rival = buildRival(season);
    this.rival.position.set(RIVAL_SPOT.x, 0, RIVAL_SPOT.z);
    this.rival.rotation.y = -0.3;
    this.player = new Player(season);
    this.player.root.position.set(0, 0, ROAM.front);
    this.scene.add(this.rival, this.player.root);

    this.drift = calm ? null : this.buildDrift();
    if (this.drift) this.scene.add(this.drift);

    this.resize();
  }

  start(): void {
    this.renderer.setAnimationLoop((now) => this.frame(now / 1000));
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.renderer.dispose();
  }

  resize(): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(width, height, false);

    this.camera.aspect = width / height;
    const reach = Math.tan((this.camera.fov / 2) * (Math.PI / 180));
    const distance = Math.max(6.9 / reach, 5.7 / (reach * this.camera.aspect));
    this.camera.position.set(0, distance * 0.79, distance * 0.61);
    this.camera.lookAt(0, 0, -0.5);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    const fog = this.scene.fog;
    if (fog instanceof Fog) {
      fog.near = distance + 5;
      fog.far = distance + 30;
    }
  }

  /** Where each plot appears on screen, so real buttons can sit on top of the plots. */
  cellSpots(): CellSpot[] {
    return Array.from({ length: CELL_COUNT }, (_, index) => {
      const { x, z } = cellCentre(index);
      const centre = this.toScreen(x, z);
      const edge = this.toScreen(x + PLOT_RADIUS, z);
      return { x: centre.x, y: centre.y, size: (edge.x - centre.x) * 2 };
    });
  }

  /** Sends the player towards the ground under a point on the screen. */
  walkToScreen(clientX: number, clientY: number): void {
    const box = this.canvas.getBoundingClientRect();
    const pointer = new Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      -((clientY - box.top) / box.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(pointer, this.camera);
    const hit = this.raycaster.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3());
    if (hit) this.walkTo(hit.x, hit.z);
  }

  /** Walks onto a free plot, or up to the front edge of a planted one. */
  walkToCell(index: number): void {
    const { x, z } = cellCentre(index);
    this.walkTo(x, this.marks.has(index) ? z + PLOT_RADIUS + 0.3 : z);
  }

  /** Makes the marks on the ground match the board. */
  showBoard(board: Board): void {
    board.forEach((mark, index) => {
      const shown = this.marks.get(index);
      if (mark && !shown) {
        const { x, z } = cellCentre(index);
        const group = buildMark(this.season, mark).build();
        group.position.set(x, 0.25, z);
        this.scene.add(group);
        this.marks.set(index, { group, age: 0, winning: false });
      } else if (!mark && shown) {
        this.removeMark(shown);
        this.marks.delete(index);
      }
    });
    this.cheer = 0;
  }

  hopRival(): void {
    this.rivalHop = 1;
  }

  celebrate(line: readonly number[], playerWon: boolean): void {
    for (const index of line) {
      const mark = this.marks.get(index);
      if (mark) mark.winning = true;
    }
    if (this.calm) return;
    if (playerWon) this.cheer = 1;
    else this.rivalHop = 3;
  }

  private frame(time: number): void {
    const delta = Math.min(time - this.lastFrame, 0.05);
    this.lastFrame = time;

    this.movePlayer(delta, time);
    this.animateMarks(delta, time);
    this.rivalHop = Math.max(0, this.rivalHop - delta * 1.6);
    this.rival.position.y = this.calm ? 0 : Math.abs(Math.sin(this.rivalHop * Math.PI)) * 0.8;
    if (!this.calm) {
      if (this.water) this.animateWater(this.water, time);
      if (this.drift) this.animateDrift(this.drift, delta, time);
    }
    this.renderer.render(this.scene, this.camera);
  }

  private walkTo(x: number, z: number): void {
    this.target.set(
      Math.min(ROAM.x, Math.max(-ROAM.x, x)),
      0,
      Math.min(ROAM.front, Math.max(ROAM.back, z)),
    );
  }

  private movePlayer(delta: number, time: number): void {
    const { root } = this.player;
    const before = { x: root.position.x, z: root.position.z };
    const gap = { x: this.target.x - before.x, z: this.target.z - before.z };
    const distance = Math.hypot(gap.x, gap.z);
    if (distance > 0.05) {
      const step = Math.min(distance, SPEED * delta * Math.min(1, 0.25 + distance / 2));
      root.position.x += (gap.x / distance) * step;
      root.position.z += (gap.z / distance) * step;
    }
    this.keepClear(root.position, SPEED * 1.5 * delta);

    const moved = { x: root.position.x - before.x, z: root.position.z - before.z };
    const speed = delta > 0 ? Math.hypot(moved.x, moved.z) / delta : 0;
    const heading = speed > 0.4 ? Math.atan2(moved.x, moved.z) : distance < 0.3 ? 0 : root.rotation.y;
    root.rotation.y += shortestTurn(root.rotation.y, heading) * Math.min(1, delta * 9);
    this.ashore = this.season === 'summer' && isAshore(root.position, this.ashore);
    this.player.animate({
      speed,
      delta,
      time: this.calm ? 0 : time,
      cheer: this.cheer,
      ground: standingHeight(this.season, root.position, root.rotation.y, this.ashore),
      afloat: !this.ashore,
    });
  }

  /** Leads the player around the rival and the planted plots, without sudden jumps. */
  private keepClear(position: Vector3, longestStep: number): void {
    const obstacles = [...this.marks.keys()].map((index) => ({ centre: cellCentre(index), radius: PLOT_RADIUS + 0.15 }));
    obstacles.push({ centre: RIVAL_SPOT, radius: this.season === 'summer' ? 2 : 1 });
    for (const { centre, radius } of obstacles) {
      const { x, z } = pushOut(position, centre, radius, this.target);
      const distance = Math.hypot(x - position.x, z - position.z);
      const part = distance > longestStep ? longestStep / distance : 1;
      position.x += (x - position.x) * part;
      position.z += (z - position.z) * part;
    }
  }

  private animateMarks(delta: number, time: number): void {
    for (const mark of this.marks.values()) {
      mark.age += delta;
      const progress = this.calm ? 1 : Math.min(mark.age / 0.45, 1);
      const pop = 1 + 2.7 * (progress - 1) ** 3 + 1.7 * (progress - 1) ** 2;
      mark.group.scale.setScalar(Math.max(pop, 0.01));
      if (mark.winning && !this.calm) mark.group.position.y = 0.35 + Math.abs(Math.sin(time * 4)) * 0.45;
      else if (mark.winning) mark.group.position.y = 0.7;
    }
  }

  private animateWater(water: Mesh, time: number): void {
    const position = water.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      position.setY(i, Math.sin(x * 0.7 + time * 1.1) * 0.07 + Math.cos(z * 0.9 + x * 0.3 + time * 0.8) * 0.07 - 0.1);
    }
    position.needsUpdate = true;
    water.geometry.computeVertexNormals();
  }

  private animateDrift(drift: Points, delta: number, time: number): void {
    const { fall, sway } = this.theme.drift;
    const position = drift.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i) - fall * delta;
      position.setX(i, position.getX(i) + Math.sin(time + i) * sway * delta);
      position.setY(i, y < 0 ? DRIFT_AREA.height : y);
    }
    position.needsUpdate = true;
  }

  private addLights(): void {
    const { sun, ambient } = this.theme;
    const light = new DirectionalLight(sun.color, sun.strength);
    light.position.set(...sun.from);
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.radius = 3;
    light.shadow.normalBias = 0.04;
    Object.assign(light.shadow.camera, { left: -19, right: 19, top: 19, bottom: -15, near: 1, far: 50 });
    this.scene.add(light, new HemisphereLight(ambient.above, ambient.below, ambient.strength));
  }

  private buildGround(): Mesh {
    const plane = new PlaneGeometry(76, 76, 44, 44);
    plane.rotateX(-Math.PI / 2);
    const random = seededRandom(7);
    const position = plane.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const fromBoard = Math.max(Math.abs(position.getX(i)), Math.abs(position.getZ(i)));
      const bump = fromBoard > 9 && this.season !== 'summer' ? random() * 0.3 - 0.2 : 0;
      position.setXYZ(i, position.getX(i) + random() * 0.7, bump, position.getZ(i) + random() * 0.7);
    }

    const geometry = plane.toNonIndexed();
    const shades = this.theme.ground.map((color) => new Color(color));
    const colors = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 9) {
      const shade = shades[random() > 0.5 ? 1 : 0] ?? new Color();
      for (let corner = 0; corner < 9; corner += 3) shade.toArray(colors, i + corner);
    }
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    const ground = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
    ground.receiveShadow = true;
    return ground;
  }

  /** Nine plots with paths, or buoys at sea, drawing the classic grid between them. */
  private buildBoard(): Model {
    const board = new Model();
    const { plots } = this.theme;
    for (let index = 0; index < CELL_COUNT; index++) {
      const { x, z } = cellCentre(index);
      if (plots === null) {
        board.include(islet(ISLET_RADIUS), { at: [x, 0, z] });
      } else {
        board
          .tube(PLOT_RADIUS, PLOT_RADIUS + 0.08, 0.2, plots.rim, { at: [x, 0.08, z] }, 18)
          .tube(PLOT_RADIUS - 0.12, PLOT_RADIUS - 0.12, 0.05, plots.top, { at: [x, 0.2, z] }, 18);
      }
    }

    for (const offset of [-SPACING / 2, SPACING / 2]) {
      if (plots === null) {
        for (let along = -4.6; along <= 4.61; along += 0.92) {
          board.ball(0.11, '#fffaf0', { at: [offset, 0.06, along] }).ball(0.11, '#fffaf0', { at: [along, 0.06, offset] });
        }
      } else {
        board
          .box([0.34, 0.06, SPACING * 3], plots.path, { at: [offset, 0.03, 0] })
          .box([SPACING * 3, 0.06, 0.34], plots.path, { at: [0, 0.035, offset] });
      }
    }
    return board;
  }

  private buildDrift(): Points {
    const { color, count, size } = this.theme.drift;
    const random = seededRandom(11);
    const spots = new Float32Array(count * 3);
    for (let i = 0; i < spots.length; i += 3) {
      spots[i] = (random() - 0.5) * DRIFT_AREA.width;
      spots[i + 1] = random() * DRIFT_AREA.height;
      spots[i + 2] = (random() - 0.5) * DRIFT_AREA.depth;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(spots, 3));
    return new Points(geometry, new PointsMaterial({ color, size }));
  }

  private removeMark({ group }: PlacedMark): void {
    this.scene.remove(group);
    group.traverse((part) => {
      if (part instanceof Mesh) part.geometry.dispose();
    });
  }

  private toScreen(x: number, z: number): { x: number; y: number } {
    const point = new Vector3(x, 0.25, z).project(this.camera);
    const { clientWidth, clientHeight } = this.canvas;
    return { x: ((point.x + 1) / 2) * clientWidth, y: ((1 - point.y) / 2) * clientHeight };
  }
}

function buildScenery(season: Season, layout: number): Model {
  const scenery = new Model();
  (layouts[season][layout] ?? []).forEach((item, index) => {
    const [kind, x, z, turn, size] = item as [string, number, number, number, number];
    const build = PROPS[kind];
    if (build) scenery.include(build(seededRandom(index + layout * 100)), { at: [x, 0, z], turn: [0, turn, 0], size });
  });
  return scenery;
}
