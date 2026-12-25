import * as T from "three";
import { fieldGLSL, side, axis } from "./field";
/** One set of uniforms drives every shader on the planet. */
export const live = {
  tick: { value: 0 },
  sunDir: { value: new T.Vector3(0, 1, 0) },
  sunTint: { value: new T.Color(1, 1, 1) },
  car: { value: new T.Vector3(0, 99, 0) },
  dusk: { value: 0 },
  skyMap: { value: null as T.Texture | null },
  cloudMap: { value: null as T.Texture | null },
  skyTurn: { value: new T.Matrix3() },
  cover: { value: 1 },
};
const names = [
  "foliage",
  "foliage-normal",
  "turf",
  "turf-normal",
  "pavers",
  "pavers-normal",
  "sand",
  "sand-normal",
  "rock",
  "rock-normal",
  "wood",
  "wood-normal",
  "bark",
  "bark-normal",
  "water-normal",
  "caustic",
] as const;
export type Maps = Record<(typeof names)[number], T.Texture>;
/** Can this browser flip a picture while it decodes? Older Safari ignores the option. */
async function flips() {
  try {
    const c = document.createElement("canvas");
    c.width = 1;
    c.height = 2;
    const pen = c.getContext("2d", { willReadFrequently: true })!;
    pen.fillRect(0, 0, 1, 1);
    const turned = await createImageBitmap(c, { imageOrientation: "flipY" });
    pen.clearRect(0, 0, 1, 2);
    pen.drawImage(turned, 0, 0);
    turned.close();
    return pen.getImageData(0, 1, 1, 1).data[3] === 255;
  } catch {
    return false;
  }
}
/** Pictures decode off the main thread, so sending them to the GPU does not freeze the page. */
async function picture(url: string, direct: boolean) {
  if (!direct) return new T.TextureLoader().loadAsync(url);
  const answer = await fetch(url);
  if (!answer.ok) throw Error(url + ": " + answer.status);
  const bitmap = await createImageBitmap(await answer.blob(), {
    imageOrientation: "flipY",
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
  const t = new T.Texture<ImageBitmap>(bitmap);
  t.flipY = false;
  t.needsUpdate = true;
  // The GPU has its own copy from here on.
  t.onUpdate = () => bitmap.close();
  return t;
}
export async function loadMaps(anisotropy: number): Promise<Maps> {
  const direct = await flips();
  const [sky, clouds, ...list] = await Promise.all([
    picture("/sky.webp", direct),
    picture("/nature/clouds.webp", direct),
    ...names.map((name) => picture("/nature/" + name + ".webp", direct)),
  ]);
  names.forEach((name, i) => {
    const t = list[i];
    if (!name.startsWith("foliage")) t.wrapS = t.wrapT = T.RepeatWrapping;
    if (!/normal|caustic/.test(name)) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = anisotropy;
  });
  sky.colorSpace = T.SRGBColorSpace;
  live.skyMap.value = sky;
  clouds.colorSpace = T.SRGBColorSpace;
  clouds.wrapS = T.RepeatWrapping;
  clouds.generateMipmaps = false;
  clouds.minFilter = T.LinearFilter;
  live.cloudMap.value = clouds;
  return Object.fromEntries(names.map((name, i) => [name, list[i]])) as Maps;
}
type Shader = T.WebGLProgramParametersWithUniforms;
export function patch(
  material: T.Material,
  key: string,
  uniforms: Record<string, T.IUniform>,
  vertex: [string, string][],
  fragment: [string, string][],
  headV = "",
  headF = "",
) {
  material.onBeforeCompile = (s: Shader) => {
    Object.assign(s.uniforms, uniforms);
    const edit = (src: string, list: [string, string][]) => {
      for (const [at, code] of list) {
        const mark = `#include <${at}>`;
        if (!src.includes(mark)) throw Error(key + ": missing " + at);
        src = src.replace(mark, code.replace("@", mark));
      }
      return src;
    };
    s.vertexShader = headV + edit(s.vertexShader, vertex);
    s.fragmentShader = headF + edit(s.fragmentShader, fragment);
  };
  material.customProgramCacheKey = () => key;
}
export const triplanar = `
vec3 weights(vec3 n){vec3 w=pow(abs(n),vec3(6.));return w/(w.x+w.y+w.z);}
vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
vec3 triNormal(sampler2D t,vec3 p,vec3 w,vec3 n,float k){
 vec2 a=(texture2D(t,p.zy).xy*2.-1.)*k,b=(texture2D(t,p.xz).xy*2.-1.)*k,c=(texture2D(t,p.xy).xy*2.-1.)*k;
 return normalize(n+vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z);}
`;
const caustics = `
uniform sampler2D causticMap;uniform float tick;uniform vec3 sunTint;
/** Light webs and colour loss for anything standing below the waterline. */
vec3 submerge(vec3 c,vec3 p){
 vec3 up=normalize(p);float d=bayAt(up);if(d>1.3)return c;
 float deep=PLANET+SEA-length(p);
 float wet=smoothstep(-.13,.0,deep);c*=mix(vec3(1.),vec3(.60,.57,.52),wet*(1.-smoothstep(.0,.35,deep)*.6));
 if(deep<0.)return c;
 vec2 q=bayUV(up);vec2 w=vec2(sin(q.y*2.1+tick*1.1),cos(q.x*1.9-tick*.9))*.05;
 float a=texture2D(causticMap,q*.36+w+tick*.021).r,b=texture2D(causticMap,q*.29-w.yx-tick*vec2(.017,-.013)).r;
 float web=min(a,b)*smoothstep(0.,.18,deep)*exp(-deep*.75);
 c*=1.+web*4.6*sunTint;
 return c*exp(-deep*vec3(1.55,.40,.44))+vec3(.0,.080,.072)*(1.-exp(-deep*1.1));}
`;
export function groundMaterial(m: Maps) {
  const mat = new T.MeshStandardMaterial({ roughness: 0.94 });
  patch(
    mat,
    "ground",
    {
      turf: { value: m.turf },
      turfN: { value: m["turf-normal"] },
      sand: { value: m.sand },
      sandN: { value: m["sand-normal"] },
      cloud: { value: m.rock },
      causticMap: { value: m.caustic },
      tick: live.tick,
      sunTint: live.sunTint,
    },
    [["begin_vertex", "@\n spot=position;"]],
    [
      [
        "map_fragment",
        `vec3 up=normalize(spot);vec3 w=weights(up);
 float n1=tri(cloud,spot*.031,w).g,n2=tri(cloud,spot*.17,w).g;
 float far=smoothstep(16.,46.,length(vViewPosition));
 vec3 g=mix(tri(turf,spot*.5,w),tri(turf,spot*.137+.3,w),mix(.35,.8,far));
 vec3 dry=vec3(2.15,1.42,.95),lush=vec3(1.0,1.02,.72);
 float patchy=smoothstep(.30,.60,n1*.72+n2*.40);
 g*=mix(lush,dry,patchy)*mix(vec3(1.42),vec3(2.45,2.05,1.7),far);
 float road=roadAt(up),path=trailAt(up),water=bayAt(up);
 vec3 beach=tri(sand,spot*.42,w)*(.86+.3*n2);
 float ragged=(n2-.36)*1.5+(g.g-.2)*.5;
 float shore=1.-smoothstep(1.17,1.30,water+ragged*.16);
 float dirt=max(1.-smoothstep(.62,1.05,path+ragged*.7),(1.-smoothstep(2.5,3.0,road+ragged*.55))*.72);
 vec3 earth=beach*vec3(.80,.68,.52);
 earth=mix(earth,beach*.97,1.-smoothstep(.4,.9,path));
 float bare=max(shore,dirt);
 vec3 tone=mix(g,mix(earth,beach,shore),bare);
 diffuseColor.rgb=submerge(tone,spot);`,
      ],
      [
        "roughnessmap_fragment",
        "@\n roughnessFactor=mix(roughnessFactor,.32,shore*smoothstep(-.12,-.02,PLANET+SEA-length(spot)));",
      ],
      [
        "normal_fragment_maps",
        `vec3 bent=mix(triNormal(turfN,spot*.5,w,up,.85),triNormal(sandN,spot*.42,w,up,.5),bare);
 normal=normalize((viewMatrix*vec4(mix(bent,up,far*.75),0.)).xyz);`,
      ],
    ],
    "varying vec3 spot;\n",
    "varying vec3 spot;uniform sampler2D turf,turfN,sand,sandN,cloud;\n" +
      fieldGLSL +
      triplanar +
      caustics,
  );
  return mat;
}
/** Boulders are textured by position, with moss on top and wet sides in the bay. */
export function rockMaterial(m: Maps) {
  const mat = new T.MeshStandardMaterial({
    roughness: 0.88,
    vertexColors: true,
  });
  patch(
    mat,
    "rock",
    {
      rock: { value: m.rock },
      rockN: { value: m["rock-normal"] },
      turf: { value: m.turf },
      causticMap: { value: m.caustic },
      tick: live.tick,
      sunTint: live.sunTint,
    },
    [
      [
        "worldpos_vertex",
        "@\n spot=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;face=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);",
      ],
    ],
    [
      [
        "map_fragment",
        `vec3 up=normalize(spot);vec3 n=normalize(face);vec3 w=weights(n);
 vec3 stone=tri(rock,spot*.55,w);float vein=tri(rock,spot*.16,w).g;
 stone=pow(stone,vec3(1.25))*mix(vec3(1.05,.98,.92),vec3(1.5,1.32,1.12),smoothstep(.25,.5,vein));
 float moss=smoothstep(.72,.95,dot(n,up)+(vein-.36)*1.5)*step(PLANET+.02,length(spot));
 stone=mix(stone,tri(turf,spot*.6,w)*1.25,moss*.55);
 stone*=mix(vec3(1.),vec3(1.5,1.28,.88),smoothstep(-.02,.12,PLANET+SEA-length(spot))*step(bayAt(up),1.3));
 diffuseColor.rgb*=submerge(stone,spot);`,
      ],
      [
        "normal_fragment_maps",
        "normal=normalize((viewMatrix*vec4(triNormal(rockN,spot*.55,w,n,.75),0.)).xyz);",
      ],
    ],
    "varying vec3 spot;varying vec3 face;\n",
    "varying vec3 spot;varying vec3 face;uniform sampler2D rock,rockN,turf;\n" +
      fieldGLSL +
      triplanar +
      caustics,
  );
  return mat;
}
/** Timber: grain follows the longest side of each instance, and no two boards match. */
export function woodMaterial(m: Maps) {
  const mat = new T.MeshStandardMaterial({
    map: m.wood,
    normalMap: m["wood-normal"],
    normalScale: new T.Vector2(0.9, 0.9),
    roughness: 0.8,
  });
  patch(
    mat,
    "wood",
    {},
    [
      [
        "uv_vertex",
        `@
 vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vec3 q=position*size,a=abs(normal);float seed=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,78.2,37.7)))*4375.5);
 bool lx=size.x>size.y&&size.x>size.z,ly=!lx&&size.y>size.z;
 vec2 g=lx?vec2(a.y>.5?q.z:q.y,q.x):ly?vec2(a.x>.5?q.z:q.x,q.y):vec2(a.y>.5?q.x:q.y,q.z);
 vMapUv=vNormalMapUv=g*vec2(.62,.34)+vec2(seed*7.,seed*13.);`,
      ],
    ],
    [],
  );
  return mat;
}
/** Leaves: smooth crown normals, light shining through, and wind in three scales. */
export function foliageMaterial(m: Maps) {
  const mat = new T.MeshStandardMaterial({
    map: m.foliage,
    normalMap: m["foliage-normal"],
    normalScale: new T.Vector2(0.75, 0.75),
    alphaTest: 0.42,
    alphaToCoverage: true,
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.62,
  });
  patch(
    mat,
    "foliage",
    { tick: live.tick, sunTint: live.sunTint },
    [["begin_vertex", "@\n" + wind]],
    [
      [
        "map_fragment",
        `@
 vec2 texel=fwidth(vMapUv)*2048.;float mip=max(0.,log2(max(texel.x,texel.y)));
 diffuseColor.a*=1.+mip*.28;`,
      ],
      [
        "normal_fragment_begin",
        "float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;mat3 tbn=getTangentFrame(-vViewPosition,normal,vNormalMapUv);",
      ],
      ["lights_fragment_end", "@\n" + glow(".62", "vColor.r")],
    ],
    "uniform float tick;attribute float sway;\n",
    "uniform vec3 sunTint;\n",
  );
  return mat;
}
const wind = `
 vec3 root=instanceMatrix[3].xyz;float beat=dot(root,vec3(.35,.41,.29));
 float gust=.55+.45*sin(tick*.62+beat*.8);
 vec2 push=vec2(sin(tick*1.35+beat*2.)+.4*sin(tick*2.9+beat*5.+position.y*2.),cos(tick*1.1+beat*2.3));
 transformed.xz+=push*sway*gust*.075;
 transformed+=objectNormal*sin(tick*5.1+dot(position,vec3(5.,3.,4.))+beat*9.)*sway*.011*gust;`;
const glow = (power: string, shade: string) => `
 #if NUM_DIR_LIGHTS>0
 { vec3 V=normalize(vViewPosition),L=directionalLights[0].direction;
  float through=pow(max(0.,dot(V,-L)),3.)*1.1+.34*max(0.,dot(normal,-L)*.6+.4);
  reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.12,1.1,.5)*sunTint*through*${power}*${shade}; }
 #endif`;
/** Every blade is bent, coloured and swayed in the vertex shader. */
export function grassMaterial(m: Maps) {
  const mat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.68,
  });
  patch(
    mat,
    "grass",
    {
      tick: live.tick,
      car: live.car,
      cloud: { value: m.rock },
      sunTint: live.sunTint,
    },
    [
      [
        "beginnormal_vertex",
        `vec3 up=normalize(spot.xyz);vec3 e=normalize(cross(up,vec3(.31,.17,.94)));vec3 f0=cross(e,up);
 float c0=cos(look.x),s0=sin(look.x);vec3 ex=e*c0+f0*s0,ez=f0*c0-e*s0;
 float t=position.y;vec3 at=spot.xyz+(ex*root.x+ez*root.y)*(.8+.4*look.y);
 float ca=cos(root.z),sa=sin(root.z);vec3 lean=ex*ca+ez*sa,across=ex*-sa+ez*ca;
 float tall=blade.x*spot.w;
 float wave=sin(dot(at,vec3(.42,.31,.37))*1.7-tick*1.5)*.5+.5;wave*=.6+.4*sin(tick*.5+dot(at,vec3(.11,.17,.13)));
 float flutter=sin(tick*3.7+root.z*7.+dot(at,vec3(3.)))*.05;
 vec3 gustDir=normalize(cross(up,vec3(.2,.9,.38)));
 vec3 off=at-car;float near=1.-smoothstep(.55,1.35,length(off-up*dot(off,up)));near*=1.-smoothstep(1.,2.2,abs(dot(off,up)));
 vec3 bend=lean*blade.z*tall+gustDir*(wave*.42+flutter)*tall+normalize(off-up*dot(off,up)+1e-4)*near*.45;
 float squash=1.-near*.72;
 vec3 tip=at+across*position.x*blade.y*(1.-pow(t,1.6))+up*tall*t*squash*(1.-.18*dot(bend,bend)/(tall*tall+.01)*t)+bend*t*t;
 vec3 objectNormal=normalize(up+across*position.x*.55-lean*.16);
 #ifdef USE_TANGENT
 vec3 objectTangent=vec3(1.);
 #endif
 shade=t;kind=vec2(look.y,fract(root.z*3.7+look.x));ground=spot.xyz;`,
      ],
      ["begin_vertex", "vec3 transformed=tip;"],
    ],
    [
      [
        "map_fragment",
        `vec3 w=weights(normalize(ground));float n1=tri(cloud,ground*.031,w).g,n2=tri(cloud,ground*.17,w).g;
 float dry=smoothstep(.30,.60,n1*.72+n2*.40);
 vec3 low=mix(vec3(.045,.105,.012),vec3(.12,.135,.024),dry),high=mix(vec3(.27,.44,.050),vec3(.58,.54,.115),dry);
 high=mix(high,vec3(.80,.66,.27),step(.955,kind.y)*.75);
 diffuseColor.rgb=mix(low,high,pow(clamp(shade,0.,1.),.85))*(.78+.44*kind.y);`,
      ],
      [
        "normal_fragment_begin",
        "float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;",
      ],
      ["lights_fragment_end", "@\n" + glow(".85", "clamp(shade,0.,1.)")],
    ],
    "attribute vec4 spot;attribute vec2 look;attribute vec3 root;attribute vec3 blade;uniform float tick;uniform vec3 car;varying float shade;varying vec2 kind;varying vec3 ground;\n",
    "varying float shade;varying vec2 kind;varying vec3 ground;uniform sampler2D cloud;uniform vec3 sunTint;\n" +
      triplanar,
  );
  return mat;
}
export const skyGLSL = `
uniform sampler2D skyMap,cloudMap;uniform mat3 skyTurn;uniform float dusk;uniform vec3 sunDir;uniform vec3 sunTint;
vec3 evening(vec3 c,float h){
 vec3 low=mix(vec3(1.05,.50,.30),vec3(.86,.34,.40),smoothstep(0.,.35,h)),high=vec3(.20,.17,.46);
 vec3 tint=mix(low,high,smoothstep(.05,.62,h));
 return c*mix(vec3(1.),tint,smoothstep(0.,1.,dusk)*.92);}
/** Path-traced clouds in front of an analytic sky. It turns with the world, not the screen. */
vec3 skyAt(vec3 d){
 vec3 q=skyTurn*d;float az=atan(q.x,q.z)/6.2831853+.5,el=asin(clamp(q.y,-1.,1.));
 // The planet's horizon dips about 26 degrees below eye level.
 float h=clamp((el+.45)/1.55,0.,1.);
 vec3 c=mix(vec3(.42,.74,.98),vec3(.050,.285,.82),smoothstep(0.,.40,h));
 c=mix(c,vec3(.014,.12,.55),smoothstep(.30,1.,h));
 vec3 low=vec3(1.25,.52,.24),mid=vec3(.72,.30,.42),top=vec3(.085,.085,.34);
 c=mix(c,mix(mix(low,mid,smoothstep(.02,.30,h)),top,smoothstep(.22,.72,h)),smoothstep(.12,1.,dusk));
 float s=max(0.,dot(d,sunDir));
 vec3 aura=sunTint*(pow(s,900.)*14.+pow(s,60.)*.30+pow(s,8.)*.09);
 vec4 k=textureLod(cloudMap,vec2(az,clamp((el+.698132)/1.570796,.004,.996)),0.);
 k.a*=smoothstep(1.55,1.30,(el+.698)*1.);
 vec3 puff=k.rgb*2.35;float lit=dot(puff,vec3(.33));
 puff=mix(puff,mix(vec3(.40,.25,.46),vec3(1.7,.80,.46),smoothstep(.45,1.35,lit))*lit,smoothstep(.1,1.,dusk));
 c=c+aura*(1.-k.a*.85);
 return mix(c,puff,k.a);}
`;
export const skyUniforms = {
  skyMap: live.skyMap,
  cloudMap: live.cloudMap,
  skyTurn: live.skyTurn,
  dusk: live.dusk,
  sunDir: live.sunDir,
  sunTint: live.sunTint,
};
export function waterMaterial(m: Maps) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: {
      ...skyUniforms,
      tick: live.tick,
      ripples: { value: m["water-normal"] },
      cloud: { value: m.rock },
      east: { value: side },
      north: { value: axis },
    },
    vertexShader: `uniform float tick;varying vec3 spot;
void main(){vec3 up=normalize(position);
 float h=sin(dot(position,vec3(1.7,.6,2.1))+tick*1.3)*.012+sin(dot(position,vec3(-2.3,1.9,.7))-tick*1.7)*.009;
 spot=(modelMatrix*vec4(position+up*h,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}`,
    fragmentShader:
      `uniform sampler2D ripples,cloud;uniform float tick;uniform vec3 east,north;varying vec3 spot;\n` +
      skyGLSL +
      fieldGLSL +
      `
void main(){
 vec3 up=normalize(spot);vec2 q=bayUV(up);float d=bayAt(up);
 float deep=max(0.,SEA-floorAt(d));
 vec3 toEye=cameraPosition-spot;float range=length(toEye);vec3 V=toEye/range;
 vec2 a=texture2D(ripples,q*.115+tick*vec2(.0105,.0062)).xy-.5,b=texture2D(ripples,q*.31+tick*vec2(-.017,.021)).xy-.5,c=texture2D(ripples,q*.83+tick*vec2(.041,-.033)).xy-.5;
 float calm=1./(1.+range*.035);
 vec2 slope=(a*.55+b*.42+c*.30*calm)*(.45+.55*smoothstep(0.,.5,deep));
 vec3 N=normalize(up+(east*slope.x+north*slope.y)*.62);
 float ndv=max(.02,dot(N,V));float F=.02+.98*pow(1.-ndv,5.);F=min(F,.72);
 vec3 bounce=reflect(-V,N);bounce=normalize(bounce+up*max(0.,.06-dot(bounce,up)));
 vec3 mirror=skyAt(bounce);mirror=min(mirror,vec3(3.));
 vec3 sharp=normalize(up+(east*(b.x+c.x*1.6)+north*(b.y+c.y*1.6))*.95);
 float spark=pow(max(0.,dot(reflect(-V,sharp),sunDir)),260.)*11.+pow(max(0.,dot(reflect(-V,N),sunDir)),48.)*.55;
 float path=deep/max(.35,dot(up,V));
 float murk=1.-exp(-path*.34);
 vec3 body=mix(vec3(.010,.37,.34),vec3(.002,.15,.19),smoothstep(.1,1.35,deep))*(.45+.55*dot(sunTint,vec3(.33)))*mix(1.,.42,dusk);
 float lace=texture2D(cloud,q*.23+slope*.25+tick*.008).g*.62+texture2D(cloud,q*.71-tick*.013).g*.5;
 float pulse=.5+.5*sin(tick*.75+q.x*.31);
 float wash=1.-smoothstep(.008,.036+.03*pulse,deep);
 float line=smoothstep(.86,1.,sin(deep*21.-tick*1.05+lace*5.))*(1.-smoothstep(.05,.26,deep));
 float foam=clamp(wash*smoothstep(.30,.52,lace+.12)+line*smoothstep(.36,.56,lace)*.5,0.,1.)*.8;
 float edge=smoothstep(0.,.012,deep);
 float alpha=clamp(murk+F*(1.-murk),0.,1.);
 vec3 col=body*murk*(1.-F)+mirror*F;
 col+=sunTint*spark*(1.-foam)*(1.-dusk*.35);
 vec3 white=vec3(.93,.97,.95)*mix(1.,.5,dusk);
 col=mix(col,white,foam);alpha=mix(alpha,1.,foam);
 gl_FragColor=vec4(col,alpha)*edge;
}`,
  });
}
/** Shell fur. `position` stays the skin position in every layer, so strands line up on their way out. */
export function furMaterial(density: number, length: number, shells: number) {
  // Lambert costs a third of the standard model and hair has no use for highlights.
  // The extra lift stands in for the sky light that Lambert skips.
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.color.multiplyScalar(1.6 * 1.3);
  patch(
    m,
    "fur" + density + "-" + length + "-" + shells,
    { tick: live.tick },
    [
      [
        "begin_vertex",
        `@
 layer=(float(gl_InstanceID)+1.)/${shells.toFixed(1)};skin=position;strand=uv.x;
 vec3 comb=normalize(objectNormal+vec3(.0,-.42,.16));
 vec3 lean=mix(objectNormal,comb,layer*.75);
 lean+=vec3(sin(tick*2.3+position.y*9.),0.,cos(tick*1.9+position.x*8.))*.05*layer;
 transformed+=lean*layer*strand*${length.toFixed(4)};`,
      ],
    ],
    [
      [
        "color_fragment",
        `@
 vec3 cell=skin*${density.toFixed(1)},id=floor(cell);
 vec3 h=fract(sin(vec3(dot(id,vec3(127.1,311.7,74.7)),dot(id,vec3(269.5,183.3,246.1)),dot(id,vec3(113.5,271.9,124.6))))*43758.5453);
 float reach=.45+.55*h.x;
 float d=length(fract(cell)-.5-(h-.5)*.34);
 if(strand<.05||layer>reach||d>.62*sqrt(1.-layer/reach)+.03)discard;
 diffuseColor.rgb*=mix(.60,1.16,layer)*mix(.88,1.10,h.y);`,
      ],
    ],
    "varying float layer;varying vec3 skin;varying float strand;uniform float tick;\n",
    "varying float layer;varying vec3 skin;varying float strand;\n",
  );
  return m;
}
