import * as T from "three";
import { patch, triplanar } from "./materials";
/**
 * Every model ships as one mesh per colour. Drawing them one by one costs weak phones more
 * than the pixels do, so parts that move together become one mesh. Colour, roughness,
 * metalness, clear coat and glow travel per vertex: the picture stays the same.
 */
export type Grain = { map: T.Texture; scale: number; amount: number };
class Fused extends T.Mesh {
  // Thin trim sits behind `casts` in the index and stays out of the shadow map.
  onBeforeShadow() {
    this.geometry.setDrawRange(0, this.geometry.userData.casts);
  }
  onAfterShadow() {
    this.geometry.setDrawRange(0, Infinity);
  }
}
const surfaces = new Map<string, T.MeshStandardMaterial>();
function surface(coated: boolean, side: T.Side, grain?: T.Texture) {
  const key = ["fused", coated, side, !!grain].join("-");
  const known = surfaces.get(key);
  if (known) return known;
  const base = { vertexColors: true, roughness: 1, metalness: 1, side };
  const m = coated
    ? new T.MeshPhysicalMaterial({
        ...base,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
      })
    : new T.MeshStandardMaterial(base);
  patch(
    m,
    key,
    grain ? { detail: { value: grain } } : {},
    [
      [
        "begin_vertex",
        "@\n vSurf=surf;vGlow=glow*2.;" +
          (grain ? "vGrain=grain;vFace=objectNormal;" : ""),
      ],
    ],
    [
      ...(grain
        ? ([
            [
              "map_fragment",
              `if(vGrain.w>0.){vec3 w=weights(normalize(vFace)),p=vGrain.xyz;
 vec3 k=texture2D(detail,p.zy).rgb*w.x+texture2D(detail,p.zx).rgb*w.y+texture2D(detail,p.xy).rgb*w.z;
 diffuseColor.rgb*=mix(1.,dot(k,vec3(.33))/.36,vGrain.w);}`,
            ],
          ] as [string, string][])
        : []),
      ["roughnessmap_fragment", "@\n roughnessFactor*=vSurf.x;"],
      ["metalnessmap_fragment", "@\n metalnessFactor*=vSurf.y;"],
      ["emissivemap_fragment", "@\n totalEmissiveRadiance+=vGlow;"],
      ...(coated
        ? ([
            [
              "lights_physical_fragment",
              "@\n material.clearcoat=saturate(vSurf.z);",
            ],
          ] as [string, string][])
        : []),
    ],
    "attribute vec3 surf;attribute vec3 glow;varying vec3 vSurf;varying vec3 vGlow;\n" +
      (grain
        ? "attribute vec4 grain;varying vec4 vGrain;varying vec3 vFace;\n"
        : ""),
    "varying vec3 vSurf;varying vec3 vGlow;\n" +
      (grain
        ? "varying vec4 vGrain;varying vec3 vFace;uniform sampler2D detail;\n" +
          triplanar
        : ""),
  );
  surfaces.set(key, m);
  return m;
}
/** Merge the meshes below `root`. Nodes that match `joints` keep moving on their own. */
export function fuse(
  root: T.Object3D,
  joints: RegExp = /(?!)/,
  alone: RegExp = /(?!)/,
) {
  root.updateWorldMatrix(true, true);
  const groups = new Map<
    string,
    { joint: T.Object3D; parts: T.Mesh[]; look: T.MeshStandardMaterial }
  >();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh) return;
    const m = o.material as T.MeshPhysicalMaterial;
    if (
      !(m instanceof T.MeshStandardMaterial) ||
      m.transparent ||
      m.map ||
      alone.test(o.name)
    )
      return;
    let joint: T.Object3D = o;
    while (joint !== root && (joint === o || !joints.test(joint.name)))
      joint = joint.parent!;
    const grain = m.userData.grain as Grain | undefined,
      look = surface((m.clearcoat ?? 0) > 0, m.side, grain?.map),
      key = joint.uuid + look.uuid;
    if (!groups.has(key)) groups.set(key, { joint, parts: [], look });
    groups.get(key)!.parts.push(o);
  });
  for (const { joint, parts, look } of groups.values()) {
    parts.sort((a, b) => Number(b.castShadow) - Number(a.castShadow));
    const count = (o: T.Mesh) => o.geometry.attributes.position.count,
      total = parts.reduce((sum, o) => sum + count(o), 0);
    const pos = new Float32Array(total * 3),
      nor = new Float32Array(total * 3),
      col = new Float32Array(total * 3),
      surf = new Uint8Array(total * 3),
      glow = new Uint8Array(total * 3),
      grain = new Float32Array(total * 4),
      ids: number[] = [];
    const toJoint = joint.matrixWorld.clone().invert(),
      move = new T.Matrix4(),
      turn = new T.Matrix3(),
      v = new T.Vector3(),
      light = new T.Color();
    let at = 0,
      casts = 0,
      grained = false;
    for (const o of parts) {
      const g = o.geometry,
        m = o.material as T.MeshPhysicalMaterial,
        n = count(o),
        tint = m.vertexColors ? g.attributes.color : undefined,
        wood = m.userData.grain as Grain | undefined;
      move.multiplyMatrices(toJoint, o.matrixWorld);
      turn.getNormalMatrix(move);
      light.copy(m.emissive).multiplyScalar(m.emissiveIntensity * 127.5);
      for (let i = 0; i < n; i++) {
        const k = (at + i) * 3;
        v.fromBufferAttribute(g.attributes.position, i);
        if (wood) {
          grain[(at + i) * 4] = v.x * wood.scale;
          grain[(at + i) * 4 + 1] = v.y * wood.scale;
          grain[(at + i) * 4 + 2] = v.z * wood.scale;
          grain[(at + i) * 4 + 3] = wood.amount;
        }
        v.applyMatrix4(move).toArray(pos, k);
        v.fromBufferAttribute(g.attributes.normal, i)
          .applyMatrix3(turn)
          .normalize()
          .toArray(nor, k);
        col[k] = m.color.r * (tint ? tint.getX(i) : 1);
        col[k + 1] = m.color.g * (tint ? tint.getY(i) : 1);
        col[k + 2] = m.color.b * (tint ? tint.getZ(i) : 1);
        surf[k] = Math.round(m.roughness * 255);
        surf[k + 1] = Math.round(m.metalness * 255);
        surf[k + 2] = Math.round((m.clearcoat ?? 0) * 255);
        glow[k] = Math.min(255, light.r);
        glow[k + 1] = Math.min(255, light.g);
        glow[k + 2] = Math.min(255, light.b);
      }
      const size = g.index ? g.index.count : n,
        flip = move.determinant() < 0;
      for (let i = 0; i < size; i += 3) {
        const [a, b, c] = [i, i + 1, i + 2].map(
          (j) => at + (g.index ? g.index.getX(j) : j),
        );
        if (flip) ids.push(a, c, b);
        else ids.push(a, b, c);
      }
      at += n;
      grained ||= !!wood;
      if (o.castShadow) casts = ids.length;
      o.removeFromParent();
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.BufferAttribute(nor, 3));
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    g.setAttribute("surf", new T.BufferAttribute(surf, 3, true));
    g.setAttribute("glow", new T.BufferAttribute(glow, 3, true));
    if (grained) g.setAttribute("grain", new T.BufferAttribute(grain, 4));
    g.setIndex(ids);
    g.userData.casts = casts;
    const whole = new Fused(g, look);
    whole.name = "Fused";
    whole.castShadow = casts > 0;
    whole.receiveShadow = true;
    joint.add(whole);
  }
  return root;
}
/** Materials are shared by every fused model. Drop them with the renderer. */
export function forget() {
  surfaces.forEach((m) => m.dispose());
  surfaces.clear();
}
