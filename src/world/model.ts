import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  type ColorRepresentation,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Group,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  TorusGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Lamp } from './lamps';

const SHORT_REACH = 2.5;

type Triple = readonly [number, number, number];

export interface Placement {
  at?: Triple;
  turn?: Triple;
  size?: number | Triple;
  /** Glowing parts ignore the light, like a lit window. A number says how far their light reaches at night. */
  glow?: boolean | number;
}

export const solidMaterial = new MeshLambertMaterial({ vertexColors: true });
/** How strongly solid shapes show the lamp light that `bakeLamps` stored in them. */
export const lampPower = { value: 0 };
solidMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.uLamps = lampPower;
  shader.vertexShader = `attribute vec3 lamp;\nvarying vec3 vLamp;\n${shader.vertexShader}`.replace(
    '#include <begin_vertex>',
    '#include <begin_vertex>\nvLamp = lamp;',
  );
  shader.fragmentShader = `uniform float uLamps;\nvarying vec3 vLamp;\n${shader.fragmentShader}`.replace(
    '#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLamp * uLamps * diffuseColor.rgb;',
  );
};
const glowMaterial = new MeshBasicMaterial({ vertexColors: true });

function toMatrix({ at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Placement): Matrix4 {
  const scale = typeof size === 'number' ? new Vector3(size, size, size) : new Vector3(...size);
  return new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), scale);
}

/**
 * Collects coloured low-poly parts and bakes them into at most two meshes,
 * so a whole landscape costs two draw calls.
 */
export class Model {
  private readonly solid: BufferGeometry[] = [];
  private readonly glowing: BufferGeometry[] = [];
  /** Where the glowing parts are, for the light they give at night. */
  readonly lamps: Lamp[] = [];

  box(size: Triple, color: ColorRepresentation, placement: Placement = {}): this {
    return this.add(new BoxGeometry(...size), color, placement);
  }

  ball(radius: number, color: ColorRepresentation, placement: Placement = {}, detail = 1): this {
    return this.add(new IcosahedronGeometry(radius, detail), color, placement);
  }

  /** A cylinder, or a cone when `top` is 0. */
  tube(top: number, bottom: number, height: number, color: ColorRepresentation, placement: Placement = {}, sides = 7): this {
    const geometry =
      top === 0 ? new ConeGeometry(bottom, height, sides) : new CylinderGeometry(top, bottom, height, sides);
    return this.add(geometry, color, placement);
  }

  ring(radius: number, thickness: number, color: ColorRepresentation, placement: Placement = {}, sides = 16): this {
    return this.add(new TorusGeometry(radius, thickness, 6, sides), color, placement);
  }

  /** Copies every part of another model into this one. */
  include(other: Model, placement: Placement = {}): this {
    const matrix = toMatrix(placement);
    this.solid.push(...other.solid.map((part) => part.clone().applyMatrix4(matrix)));
    this.glowing.push(...other.glowing.map((part) => part.clone().applyMatrix4(matrix)));
    this.lamps.push(...other.lamps.map((lamp) => ({ ...lamp, at: lamp.at.clone().applyMatrix4(matrix) })));
    return this;
  }

  build(): Group {
    const group = new Group();
    if (this.solid.length > 0) {
      const mesh = new Mesh(mergeGeometries(this.solid), solidMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    if (this.glowing.length > 0) {
      group.add(new Mesh(mergeGeometries(this.glowing), glowMaterial));
    }
    return group;
  }

  private add(source: BufferGeometry, color: ColorRepresentation, placement: Placement): this {
    // Separate triangles give every face its own normal, which makes the low-poly look.
    const geometry = source.index ? source.toNonIndexed() : source;
    geometry.deleteAttribute('uv');
    geometry.applyMatrix4(toMatrix(placement));
    geometry.computeVertexNormals();

    const { r, g, b } = new Color(color);
    const colors = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
    geometry.setAttribute('color', new BufferAttribute(colors, 3));

    if (placement.glow) {
      this.glowing.push(geometry);
      const reach = typeof placement.glow === 'number' ? placement.glow : SHORT_REACH;
      this.lamps.push({ at: new Vector3(...(placement.at ?? [0, 0, 0])), color: new Color(color), reach });
    } else {
      this.solid.push(geometry);
    }
    return this;
  }
}
