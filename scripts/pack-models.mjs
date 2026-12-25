// Shrink Blender's GLB files with meshopt. Positions stay floats, so every pivot keeps its scale.
import { readFile, writeFile } from "node:fs/promises";
import { MeshoptEncoder } from "meshoptimizer";
await MeshoptEncoder.ready;
const names = process.argv.slice(3),
  from = process.argv[2] || "art/renders";
const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 },
  arrays = {
    5121: Uint8Array,
    5123: Uint16Array,
    5125: Uint32Array,
    5126: Float32Array,
  };
for (const name of names) {
  const src = await readFile(`${from}/${name}.glb`),
    size = src.readUInt32LE(12),
    j = JSON.parse(src.subarray(20, 20 + size).toString()),
    bin = src.subarray(28 + size),
    read = (id) => {
      const a = j.accessors[id],
        v = j.bufferViews[a.bufferView],
        at = (v.byteOffset || 0) + (a.byteOffset || 0),
        n = a.count * width[a.type],
        Kind = arrays[a.componentType];
      if (v.byteStride) throw Error(name + ": interleaved data");
      return new Kind(
        bin.buffer.slice(
          bin.byteOffset + at,
          bin.byteOffset + at + n * Kind.BYTES_PER_ELEMENT,
        ),
      );
    };
  const views = [],
    accessors = [],
    chunks = [];
  let at = 0,
    plain = 0;
  const put = (data, count, stride, mode, filter, accessor) => {
    const raw = new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
      body = MeshoptEncoder.encodeGltfBuffer(raw, count, stride, mode);
    views.push({
      buffer: 1,
      byteOffset: plain,
      byteLength: raw.length,
      ...(mode === "ATTRIBUTES"
        ? { byteStride: stride, target: 34962 }
        : { target: 34963 }),
      extensions: {
        EXT_meshopt_compression: {
          buffer: 0,
          byteOffset: at,
          byteLength: body.length,
          byteStride: stride,
          count,
          mode,
          ...(filter ? { filter } : {}),
        },
      },
    });
    chunks.push(body, new Uint8Array(-body.length & 3));
    at += body.length + (-body.length & 3);
    plain += raw.length + (-raw.length & 3);
    accessors.push({ bufferView: views.length - 1, count, ...accessor });
    return accessors.length - 1;
  };
  for (const mesh of j.meshes)
    for (const p of mesh.primitives) {
      const n = j.accessors[p.attributes.POSITION].count,
        index = Uint32Array.from(read(p.indices)),
        [remap, unique] = MeshoptEncoder.reorderMesh(index, true, true),
        move = (data, k) => {
          const out = new data.constructor(unique * k);
          for (let i = 0; i < n; i++)
            if (remap[i] !== 0xffffffff)
              for (let c = 0; c < k; c++)
                out[remap[i] * k + c] = data[i * k + c];
          return out;
        },
        attributes = {};
      const pos = move(read(p.attributes.POSITION), 3),
        min = [9e9, 9e9, 9e9],
        max = [-9e9, -9e9, -9e9];
      // A tenth of a millimetre is far below one screen pixel.
      for (let i = 0; i < pos.length; i++)
        pos[i] = Math.round(pos[i] * 8192) / 8192;
      pos.forEach((v, i) => {
        min[i % 3] = Math.min(min[i % 3], v);
        max[i % 3] = Math.max(max[i % 3], v);
      });
      attributes.POSITION = put(pos, unique, 12, "ATTRIBUTES", null, {
        componentType: 5126,
        type: "VEC3",
        min,
        max,
      });
      const nor = move(read(p.attributes.NORMAL), 3),
        small = new Int8Array(unique * 4);
      for (let i = 0; i < unique; i++)
        for (let c = 0; c < 3; c++)
          small[i * 4 + c] = Math.round(nor[i * 3 + c] * 127);
      attributes.NORMAL = put(small, unique, 4, "ATTRIBUTES", null, {
        componentType: 5120,
        normalized: true,
        type: "VEC3",
      });
      const id = p.attributes.COLOR_0,
        rgb = move(read(id), 4),
        tint = new Uint8Array(unique * 4),
        top = { 5123: 65535, 5121: 255, 5126: 1 }[
          j.accessors[id].componentType
        ];
      for (let i = 0; i < rgb.length; i++)
        tint[i] = i % 4 === 3 ? 255 : Math.round((rgb[i] / top) * 255);
      attributes.COLOR_0 = put(tint, unique, 4, "ATTRIBUTES", null, {
        componentType: 5121,
        normalized: true,
        type: "VEC4",
      });
      // Only fur uses coordinates: strand length lives in u.
      if (/^Fur/.test(mesh.name))
        attributes.TEXCOORD_0 = put(
          move(read(p.attributes.TEXCOORD_0), 2),
          unique,
          8,
          "ATTRIBUTES",
          null,
          { componentType: 5126, type: "VEC2" },
        );
      const wide = unique > 65535,
        order = wide ? index : Uint16Array.from(index);
      p.indices = put(order, index.length, wide ? 4 : 2, "TRIANGLES", null, {
        componentType: wide ? 5125 : 5123,
        type: "SCALAR",
      });
      p.attributes = attributes;
    }
  Object.assign(j, {
    accessors,
    bufferViews: views,
    buffers: [
      { byteLength: at },
      {
        byteLength: plain,
        extensions: { EXT_meshopt_compression: { fallback: true } },
      },
    ],
  });
  for (const key of ["extensionsUsed", "extensionsRequired"])
    j[key] = [
      ...new Set([
        ...(j[key] || []),
        "EXT_meshopt_compression",
        "KHR_mesh_quantization",
      ]),
    ];
  let text = Buffer.from(JSON.stringify(j));
  text = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)]);
  const head = Buffer.alloc(20),
    mid = Buffer.alloc(8);
  head.write("glTF");
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + text.length + at, 8);
  head.writeUInt32LE(text.length, 12);
  head.write("JSON", 16);
  mid.writeUInt32LE(at, 0);
  mid.write("BIN\0", 4);
  await writeFile(
    `public/models/${name}.glb`,
    Buffer.concat([head, text, mid, ...chunks]),
  );
  console.log(
    name,
    Math.round(src.length / 1024),
    "KB ->",
    Math.round((28 + text.length + at) / 1024),
    "KB",
  );
}
