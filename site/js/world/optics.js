// Keep light in linear HDR until the final exposure. One full-screen triangle
// shares the scene's actual depth between close contact and broad recesses.
// This also gives bright windows and lamp globes a small halo (E58).
import * as THREE from 'three';

const fragmentShader = /* glsl */`
  varying vec2 uvScreen;
  uniform sampler2D radiance;
  uniform sampler2D distanceMap;
  uniform mat4 unproject;
  uniform vec2 pixel;

  vec3 positionAt(vec2 p) {
    vec4 v = unproject * vec4(2.*p-1., 2.*texture2D(distanceMap,p).x-1., 1.);
    return v.xyz / v.w;
  }

  float visibility(vec3 p) {
    vec3 axis = cross(dFdx(p), dFdy(p));
    vec3 n = axis * inversesqrt(max(dot(axis,axis), 1.e-16));
    if (-p.z > 160.) return 1.;
    // Constant world scale, bounded in pixels up close. A fixed spiral
    // avoids animated noise on the thin ironwork and the moving stairs.
    float scale = min(64., 1.6 / (-p.z * unproject[1][1] * pixel.y));
    vec2 direction = vec2(1.,0.);
    float shadow = 0.;
    for (int i=0; i<TAPS; i++) {
      float r = (float(i)+0.5) / float(TAPS);
      vec2 q = uvScreen + (1.5 + r*r*scale) * direction * pixel;
      vec3 delta = positionAt(q) - p;
      float d2 = dot(delta,delta);
      float horizon = dot(delta,n) * inversesqrt(d2 + 0.0001);
      shadow += max(0., horizon - 0.065) / (1. + d2 * 0.7);
      direction = mat2(-0.73737,0.67549,-0.67549,-0.73737) * direction;
    }
    return exp2(-4.8 * shadow / float(TAPS));
  }

  vec3 glow(float level) {
    vec3 c = textureLod(radiance,uvScreen,level).rgb * toneMappingExposure;
    return min(vec3(3.), max(vec3(0.), c - 0.78));
  }

  void main() {
    vec3 p = positionAt(uvScreen);
    vec3 light = texture2D(radiance,uvScreen).rgb;
    float ao = visibility(p);
    // Keep light sources luminous even inside a deep reveal.
    light *= mix(ao,1.,smoothstep(0.7,2.,max(light.r,light.b)*toneMappingExposure));
    light += (0.12*glow(2.5)+0.16*glow(4.5)+0.14*glow(6.5)) / toneMappingExposure;
    gl_FragColor = vec4(light,1.);
    #include <tonemapping_fragment>
    // Cooler open shadows, a warm shoulder, and gentle optical falloff.
    float luminance = dot(gl_FragColor.rgb,vec3(0.2126,0.7152,0.0722));
    gl_FragColor.rgb *= mix(vec3(0.89,0.98,1.12),vec3(1.035,1.005,0.97),smoothstep(0.03,0.8,luminance));
    vec2 edge = uvScreen - 0.5;
    gl_FragColor.rgb *= 1. - 0.46*dot(edge,edge);
    #include <colorspace_fragment>
  }
`;

export function stationCamera(renderer, scene, camera, quality) {
  const gl = renderer.getContext();
  // Touch devices and implementations without a multisampled HDR buffer
  // keep the original direct render path, including the surface lighting.
  const supported = quality !== 'low' && renderer.extensions.has('EXT_color_buffer_float');
  const samples = supported && gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
  if (!samples || !samples.includes(4)) {
    return {
      prepare: () => renderer.compileAsync(scene,camera),
      draw: () => renderer.render(scene,camera),
    };
  }
  const size = new THREE.Vector2();
  const target = new THREE.WebGLRenderTarget(1,1,{
    type: THREE.HalfFloatType, samples: 4, generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter, depthTexture: new THREE.DepthTexture(1,1),
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
  const pixel = new THREE.Vector2();
  const triangle = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      radiance: {value: target.texture}, distanceMap: {value: target.depthTexture},
      unproject: {value: camera.projectionMatrixInverse}, pixel: {value: pixel},
    },
    defines: {TAPS: quality === 'high' ? 24 : 12},
    vertexShader: `
      varying vec2 uvScreen;
      void main() {
        gl_Position = vec4(position,1.);
        uvScreen = 0.5 * position.xy + 0.5;
      }`,
    fragmentShader,
  }));
  triangle.frustumCulled = false;
  const lens = new THREE.Camera();
  function begin() {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    pixel.set(1/size.x,1/size.y);
    renderer.setRenderTarget(target);
  }
  // Prewarm materials for this target. Three compiles different programs
  // for direct display and for rendering to a linear texture.
  async function prepare() {
    begin();
    try { await renderer.compileAsync(scene,camera); }
    finally { renderer.setRenderTarget(null); }
  }
  function draw() {
    begin();
    try { renderer.render(scene,camera); }
    finally { renderer.setRenderTarget(null); }
    // Include both passes in the frame's draw and triangle counts.
    renderer.info.autoReset = false;
    try { renderer.render(triangle,lens); }
    finally { renderer.info.autoReset = true; }
  }
  return {prepare,draw};
}
