import * as T from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { live, skyGLSL, skyUniforms } from "./materials";
/** Sky at the far plane, drawn after the solids so hidden sky costs nothing. */
export function skyBackdrop(scene: T.Scene) {
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
  );
  const mat = new T.ShaderMaterial({
    depthWrite: false,
    uniforms: {
      ...skyUniforms,
      cover: live.cover,
      inverse: { value: new T.Matrix4() },
      aspect: { value: 1 },
    },
    vertexShader: `uniform mat4 inverse;varying vec3 ray;varying vec2 at;
void main(){at=position.xy*.5+.5;vec4 v=inverse*vec4(position.xy,1.,1.);ray=mat3(transpose(viewMatrix))*(v.xyz/v.w);gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:
      `varying vec3 ray;varying vec2 at;uniform float cover,aspect;\n` +
      skyGLSL +
      `void main(){
 vec3 c=vec3(0.);
 if(cover<1.)c=skyAt(normalize(ray));
 if(cover>0.){float k=aspect/1.777;vec2 uv=(at-.5)*(k>1.?vec2(1.,1./k):vec2(k,1.))+.5;
  c=mix(c,evening(textureLod(skyMap,uv,0.).rgb,at.y*.6),cover);}
 gl_FragColor=vec4(c,1.);}`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;
  mesh.onBeforeRender = (_r, _s, cam) => {
    mat.uniforms.inverse.value.copy(cam.projectionMatrixInverse);
  };
  scene.add(mesh);
  return mat;
}
/** Small sky used for reflections on paint, chrome and wet surfaces. */
export function environment(renderer: T.WebGLRenderer) {
  const scene = new T.Scene(),
    pmrem = new T.PMREMGenerator(renderer);
  const ball = new T.Mesh(
    new T.SphereGeometry(10, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader:
        "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 d;void main(){vec3 n=normalize(d);
 vec3 sky=mix(vec3(.95,1.02,1.05),vec3(.10,.42,.95),smoothstep(.02,.75,n.y));
 float puff=smoothstep(.35,.75,sin(n.x*7.+sin(n.z*5.))*.5+.5)*(1.-smoothstep(.12,.42,n.y))*step(0.,n.y);
 sky=mix(sky,vec3(1.5,1.42,1.36),puff*.8);
 vec3 land=mix(vec3(.30,.27,.14),vec3(.17,.22,.07),smoothstep(0.,-.5,n.y));
 vec3 c=mix(land,sky,smoothstep(-.03,.03,n.y));
 c+=vec3(1.,.86,.62)*pow(max(0.,dot(n,normalize(vec3(.62,.62,.48)))),90.)*22.;
 gl_FragColor=vec4(c,1.);}`,
    }),
  );
  scene.add(ball);
  const target = pmrem.fromScene(scene, 0.01);
  ball.geometry.dispose();
  ball.material.dispose();
  pmrem.dispose();
  return target;
}
/**
 * Colour grade, evaluated per pixel on the GPU in scene-linear light:
 * white balance, exposure, filmic shoulder, split toning, vibrance, vignette, dither.
 */
const gradeShader = {
  uniforms: {
    tDiffuse: { value: null as T.Texture | null },
    halo: { value: null as T.Texture | null },
    haloOn: { value: 0 },
    dusk: live.dusk,
    exposure: { value: 1 },
    texel: { value: new T.Vector2() },
    crisp: { value: 0.35 },
  },
  vertexShader:
    "varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader: `uniform sampler2D tDiffuse,halo;uniform float dusk,exposure,crisp,haloOn;uniform vec2 texel;varying vec2 at;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 film(vec3 x){ // extended Reinhard-Hable blend: long shoulder, saturated midtones
 const float A=.22,B=.26,C=.10,D=.21,E=.012,F=.30;
 return ((x*(A*x+C*B)+D*E)/(x*(A*x+B)+D*F))-E/F;}
void main(){
 vec3 c=texture2D(tDiffuse,at).rgb;
 vec3 soft=(texture2D(tDiffuse,at+vec2(texel.x,0.)).rgb+texture2D(tDiffuse,at-vec2(texel.x,0.)).rgb+texture2D(tDiffuse,at+vec2(0.,texel.y)).rgb+texture2D(tDiffuse,at-vec2(0.,texel.y)).rgb)*.25;
 vec3 diff=c-soft;c=max(vec3(0.),c+clamp(diff*crisp,-.06*(c+.05),.12*(c+.05)));
 if(haloOn>0.)c+=texture2D(halo,at).rgb;
 c*=exposure*mix(vec3(1.025,1.,.975),vec3(1.06,.98,.97),dusk);
 // Curve on the brightest channel keeps hue; blending in the per-channel curve lets highlights fade to white.
 float peak=max(c.r,max(c.g,c.b))+1e-5;vec3 w=film(vec3(6.2));
 vec3 each=film(c*2.2)/w,held=c/peak*(film(vec3(peak*2.2))/w);
 c=mix(held,each,.42+.4*smoothstep(.7,3.,peak));
 float y=luma(c);
 vec3 shadow=mix(vec3(-.010,.004,.022),vec3(.006,-.004,.040),dusk),light=mix(vec3(.024,.010,-.014),vec3(.040,.004,-.012),dusk);
 c+=shadow*(1.-smoothstep(0.,.45,y))*smoothstep(0.,.06,y)+light*smoothstep(.35,.95,y)*(1.-y*.6);
 float top=max(c.r,max(c.g,c.b)),low=min(c.r,min(c.g,c.b)),sat=(top-low)/max(top,1e-4);
 c=mix(vec3(luma(c)),c,1.08+.24*(1.-sat));
 c=max(c,0.);
 vec2 q=(at-.5)*vec2(1.05,.92);c*=1.-smoothstep(.16,.86,dot(q,q)*1.9)*.26;
 c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
 c=mix(c,c*c*(3.-2.*c),.34);
 float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 gl_FragColor=vec4(c+grain/255.,1.);}`,
};
export function pipeline(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  cam: T.PerspectiveCamera,
) {
  const target = new T.WebGLRenderTarget(4, 4, {
    type: T.HalfFloatType,
    samples: 4,
  });
  const bloom = new UnrealBloomPass(new T.Vector2(4, 4), 0.2, 0.5, 1.7);
  const grade = new T.ShaderMaterial({
    ...gradeShader,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new FullScreenQuad();
  const across = new T.Vector2(1, 0),
    down = new T.Vector2(0, 1);
  function pass(material: T.Material, into: T.WebGLRenderTarget | null) {
    quad.material = material;
    renderer.setRenderTarget(into);
    quad.render(renderer);
  }
  /**
   * The stock bloom, minus its last step. That one draws the halo back into the multisampled
   * buffer and resolves it again. The grade adds the halo instead, for one texture read.
   */
  function halo() {
    (bloom.highPassUniforms as Record<string, T.IUniform>).tDiffuse.value =
      target.texture;
    pass(bloom.materialHighPassFilter, bloom.renderTargetBright);
    let from = bloom.renderTargetBright;
    for (let i = 0; i < bloom.nMips; i++) {
      const blur = bloom.separableBlurMaterials[i],
        h = bloom.renderTargetsHorizontal[i],
        v = bloom.renderTargetsVertical[i];
      blur.uniforms.colorTexture.value = from.texture;
      blur.uniforms.direction.value = across;
      pass(blur, h);
      blur.uniforms.colorTexture.value = h.texture;
      blur.uniforms.direction.value = down;
      pass(blur, v);
      from = v;
    }
    bloom.compositeMaterial.uniforms.bloomStrength.value = bloom.strength;
    bloom.compositeMaterial.uniforms.bloomRadius.value = bloom.radius;
    pass(bloom.compositeMaterial, bloom.renderTargetsHorizontal[0]);
  }
  const set = grade.uniforms as typeof gradeShader.uniforms;
  set.tDiffuse.value = target.texture;
  set.halo.value = bloom.renderTargetsHorizontal[0].texture;
  // Hand the full-screen shaders to the driver now: they build while the models download.
  const { _mesh: sheet } = quad as unknown as { _mesh: T.Mesh };
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const early = (m: T.Material, into: T.WebGLRenderTarget | null) => {
    sheet.material = m;
    renderer.setRenderTarget(into);
    renderer.compile(sheet, lens);
  };
  for (const m of [
    bloom.materialHighPassFilter,
    ...bloom.separableBlurMaterials,
    bloom.compositeMaterial,
  ])
    early(m, bloom.renderTargetBright);
  early(grade, null);
  return {
    /** Shaders depend on the buffer they draw into, so warm them up against this one. */
    target,
    render() {
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
      if (set.haloOn.value) halo();
      pass(grade, null);
    },
    resize(w: number, h: number, ratio: number, rich: boolean) {
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
      target.setSize(w, h);
      bloom.setSize(w, h);
      set.haloOn.value = Number(rich);
      set.texel.value.set(1 / w, 1 / h);
    },
    dispose() {
      target.dispose();
      bloom.dispose();
      grade.dispose();
      quad.dispose();
    },
  };
}
