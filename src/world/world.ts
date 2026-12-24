import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Fog,
  type Group,
  HemisphereLight,
  Mesh,
  type Object3D,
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
import type { Daylight } from '../daylight';
import { type Board, CELL_COUNT } from '../game/rules';
import type { Season } from '../season';
import { Player, buildRival } from './characters';
import layouts from './layouts.json';
import { type Halos, type Lamp, bakeLamps, halos, swarm } from './lamps';
import { moodFor } from './lighting';
import { buildMark } from './marks';
import { Model, lampPower, solidMaterial } from './model';
import { NIGHT_LOOKS, PROP_LIGHTS, boardLights } from './nightlights';
import { PROPS, islet } from './props';
import { keepClear, shortestTurn } from './movement';
import { seededRandom } from './random';
import {
  ISLET_RADIUS,
  LINE,
  PLOT_RADIUS,
  RIVAL_SPOT,
  SPACING,
  cellCentre,
  isAshore,
  obstaclesIn,
  standingHeight,
} from './terrain';
import { THEMES, type Theme } from './themes';

const ROAM = { x: 7, back: -6.2, front: 5.7 };
const DRIFT_AREA = { width: 32, height: 12, depth: 28 };
const SPEED = 7.5;

/** Seconds between two looks at the clock. */
const CLOCK_STEP = 10;

/** Everything that shows only in the dark. */
interface Night {
  parts: Object3D[];
  shines: Halos[];
  lampGroups: Lamp[][];
  animate: (time: number) => unknown;
}

export interface WorldOptions {
  season: Season;
  layout: number;
  calm: boolean;
  /** The light of this moment. */
  daylight: () => Daylight;
}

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
  private readonly drift: Points<BufferGeometry, PointsMaterial> | null;
  private readonly marks = new Map<number, PlacedMark>();
  private readonly target = new Vector3(0, 0, ROAM.front);
  private readonly raycaster = new Raycaster();
  private lastFrame = 0;
  private rivalHop = 0;
  private cheer = 0;
  private ashore = false;

  private readonly season: Season;
  private readonly calm: boolean;
  private readonly sun = new DirectionalLight();
  private readonly ambient = new HemisphereLight();
  private readonly sky = new Color();
  private readonly fog = new Fog(0);
  private readonly scenery: Scenery;
  private night: Night | null = null;
  private nextLook = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: WorldOptions,
  ) {
    const { season, layout, calm } = options;
    this.season = season;
    this.calm = calm;
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.theme = THEMES[season];

    this.scene.background = this.sky;
    this.scene.fog = this.fog;
    this.addLights();

    const ground = this.buildGround();
    this.scenery = buildScenery(season, layout);
    this.water = season === 'summer' ? ground : null;
    this.scene.add(ground, this.buildBoard().build(), this.scenery.byDay.build());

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

    this.fog.near = distance + 5;
    this.fog.far = distance + 30;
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
        this.lightUp(group);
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
    if (time >= this.nextLook) {
      this.nextLook = time + CLOCK_STEP;
      this.applyLight(this.options.daylight());
    }

    this.movePlayer(delta, time);
    this.animateMarks(delta, time);
    this.rivalHop = Math.max(0, this.rivalHop - delta * 1.6);
    this.rival.position.y = this.calm ? 0 : Math.abs(Math.sin(this.rivalHop * Math.PI)) * 0.8;
    if (!this.calm) {
      if (this.water) this.animateWater(this.water, time);
      if (this.drift) this.animateDrift(this.drift, delta, time);
      this.night?.animate(time);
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
    const isDark = this.night?.parts[0]?.visible ?? false;
    const obstacles = obstaclesIn(this.season, this.marks.keys(), isDark);
    const clear = keepClear(root.position, obstacles, this.target, SPEED * 1.5 * delta);
    root.position.set(clear.x, root.position.y, clear.z);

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
    const light = this.sun;
    light.position.set(...this.theme.sun.from);
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.radius = 3;
    light.shadow.normalBias = 0.04;
    Object.assign(light.shadow.camera, { left: -19, right: 19, top: 19, bottom: -15, near: 1, far: 50 });
    this.scene.add(light, this.ambient);
  }

  private applyLight(light: Daylight): void {
    const mood = moodFor(this.theme, light);
    this.sky.copy(mood.sky);
    this.fog.color.copy(mood.sky);
    this.sun.color.copy(mood.sun);
    this.sun.intensity = mood.sunPower;
    this.ambient.color.copy(mood.above);
    this.ambient.groundColor.copy(mood.below);
    this.ambient.intensity = mood.ambient;
    this.drift?.material.color.set(this.theme.drift.color).multiply(mood.shade);

    lampPower.value = light.lamps;
    this.player.setLamp(light.lamps);
    if (light.lamps > 0) this.night ??= this.addNight();
    this.night?.parts.forEach((part) => (part.visible = light.lamps > 0));
    this.night?.shines.forEach(({ material }) => (material.opacity = light.lamps));
  }

  /** Made when it first gets dark, so a visit by day never pays for it. */
  private addNight(): Night {
    const { byDay, byNight, lampGroups } = this.scenery;
    const board = boardLights(this.season);
    const groups = [board.lamps, ...lampGroups];
    const { flies } = NIGHT_LOOKS[this.season];
    const wanderers = flies && !this.calm ? swarm(flies) : null;
    const shines = [halos(board.lamps, 1.7), halos([...byDay.lamps, ...byNight.lamps], 1)];
    if (wanderers) shines.push(wanderers.points);
    const parts: Object3D[] = [board.build(), byNight.build(), ...shines];
    this.scene.add(...parts);

    const night = { parts, shines, lampGroups: groups, animate: (time: number) => wanderers?.points.visible && wanderers.animate(time) };
    this.scene.traverse((item) => this.bake(item, night.lampGroups));
    return night;
  }

  /** Lets something new catch the light of the lamps that already burn. */
  private lightUp(group: Group): void {
    group.updateMatrixWorld(true);
    if (this.night) group.traverse((item) => this.bake(item, this.night?.lampGroups ?? []));
  }

  private bake(item: Object3D, groups: Lamp[][]): void {
    // The player moves, and carries a lamp instead.
    if (!(item instanceof Mesh) || item.material !== solidMaterial || this.isPartOfPlayer(item)) return;
    bakeLamps(item.geometry, groups, item.getWorldPosition(new Vector3()));
  }

  private isPartOfPlayer(item: Object3D): boolean {
    let isPart = false;
    item.traverseAncestors((parent) => (isPart ||= parent === this.player.root));
    return isPart;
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

    const ground = new Mesh(geometry, solidMaterial);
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

    for (const offset of [-LINE, LINE]) {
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

  private buildDrift(): Points<BufferGeometry, PointsMaterial> {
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

interface Scenery {
  byDay: Model;
  /** Lights that hang in the scenery only when it is dark. */
  byNight: Model;
  /** All lamps, day and night, with one group for each prop. */
  lampGroups: Lamp[][];
}

function buildScenery(season: Season, layout: number): Scenery {
  const byDay = new Model();
  const byNight = new Model();
  const lampGroups: Lamp[][] = [];
  (layouts[season][layout] ?? []).forEach((item, index) => {
    const [kind, x, z, turn, size] = item as [string, number, number, number, number];
    const build = PROPS[kind];
    if (!build) return;
    const placement = { at: [x, 0, z], turn: [0, turn, 0], size } as const;
    const before = [byDay.lamps.length, byNight.lamps.length];
    byDay.include(build(seededRandom(index + layout * 100)), placement);
    const lights = PROP_LIGHTS[kind];
    if (lights) byNight.include(lights(), placement);
    lampGroups.push([...byDay.lamps.slice(before[0]), ...byNight.lamps.slice(before[1])]);
  });
  return { byDay, byNight, lampGroups };
}
