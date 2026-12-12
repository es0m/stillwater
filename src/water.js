import * as THREE from 'three';
import { AZURE_EYE } from './world-data.js';

export function createWater(renderer, camera, timeUniform, surfaceTexture) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const packedDepth = !renderer.capabilities.isWebGL2;
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    type: renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthTexture: packedDepth ? null : new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType),
  });
  const depthTarget = packedDepth ? new THREE.WebGLRenderTarget(size.x, size.y) : null;
  const depthMaterials = new Map(), white = new THREE.Color(1,1,1);
  function depthMaterial(source) {
    if (!depthMaterials.has(source)) {
      const depth=new THREE.MeshDepthMaterial({
        depthPacking:THREE.RGBADepthPacking,side:source.side,
        map:source.map,alphaMap:source.alphaMap,alphaTest:source.alphaTest,
      });
      source.userData.animateDepth?.(depth);
      depthMaterials.set(source,depth);
    }
    return depthMaterials.get(source);
  }
  const uniforms = {
    uTime: timeUniform, uSun: { value: 1 }, uMurk: { value: .15 },
    uEye: { value: camera.position }, uSky: { value: new THREE.Color('#a9c8bc') },
    uHaze: { value: 0 }, uHazeColor: { value: new THREE.Color('#082b23') },
    uSurface: { value: surfaceTexture }, uScene: { value: target.texture },
    uDepth: { value: packedDepth ? depthTarget.texture : target.depthTexture }, uSize: { value: size },
    uInverseProjection: { value: camera.projectionMatrixInverse },
    uCameraWorld: { value: camera.matrixWorld },
    uEyeCenter: { value: new THREE.Vector2(AZURE_EYE.center[0], AZURE_EYE.center[2]) },
  };
  const geometry = new THREE.PlaneGeometry(980, 980, 160, 160);
  geometry.rotateX(-Math.PI / 2);
  const underwaterOptics = `
    uniform float uHaze; uniform vec3 uHazeColor;
    vec3 waterScatter(float blueHole){
      vec3 ambient=mix(vec3(.008,.045,.036),vec3(.006,.036,.10),blueHole)*(.18+.82*uSun);
      return mix(ambient,uHazeColor,step(.000001,uHaze));
    }
    vec3 underwaterColor(vec3 background,vec3 eye,vec3 normal,float path,float blueHole){
      // Water-to-air rays have a critical angle (~48.6 degrees), unlike the top face.
      float cosWater=clamp(abs(dot(eye,normal)),0.,1.);
      float sinAir2=1.333*1.333*(1.-cosWater*cosWater);
      float reflectance=1.;
      if(sinAir2<1.){
        float cosAir=sqrt(1.-sinAir2);
        float rs=(1.333*cosWater-cosAir)/(1.333*cosWater+cosAir);
        float rp=(cosWater-1.333*cosAir)/(cosWater+1.333*cosAir);
        reflectance=.5*(rs*rs+rp*rp);
      }
      // Only the eye-to-interface segment is water; distant sky/air geometry is not.
      vec3 extinction=vec3(.18,.085,.065)+vec3(uMurk*.13);
      vec3 throughWater=exp(-path*extinction);
      vec3 scatter=waterScatter(blueHole);
      return mix(scatter,mix(background,scatter,reflectance),throughWater);
    }`;
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthWrite: false, uniforms, defines: packedDepth ? { PACKED_DEPTH: 1 } : {},
    vertexShader: `uniform float uTime; varying vec3 vPos; varying vec3 vNormal; varying vec3 vView;
      void main() {
        vec3 p=position;
        p.y+=sin(p.x*.095+uTime*.65)*.22+sin(p.z*.12+uTime*.45)*.15;
        vNormal=normalize(vec3(-.021*cos(p.x*.095+uTime*.65),1.,-.018*cos(p.z*.12+uTime*.45)));
        vPos=(modelMatrix*vec4(p,1.)).xyz;
        vView=(viewMatrix*vec4(vPos,1.)).xyz;
        gl_Position=projectionMatrix*vec4(vView,1.);
      }`,
    fragmentShader: `uniform float uTime; uniform float uSun; uniform float uMurk;
      uniform vec3 uEye; uniform vec3 uSky; uniform vec2 uSize; uniform vec2 uEyeCenter;
      uniform sampler2D uSurface; uniform sampler2D uScene; uniform sampler2D uDepth;
      uniform mat4 uInverseProjection;
      varying vec3 vPos; varying vec3 vNormal; varying vec3 vView;
      #include <packing>
      ${underwaterOptics}
      void main() {
        vec2 uv=gl_FragCoord.xy/uSize;
        #ifdef PACKED_DEPTH
        float depth=unpackRGBAToDepth(texture2D(uDepth,uv));
        #else
        float depth=texture2D(uDepth,uv).r;
        #endif
        if(depth<gl_FragCoord.z-.000001) discard;
        vec3 background=texture2D(uScene,uv).rgb;
        vec4 viewHit=uInverseProjection*vec4(uv*2.-1.,depth*2.-1.,1.);
        viewHit/=viewHit.w;
        float path=max(0.,length(viewHit.xyz)-length(vView));
        vec3 eye=normalize(uEye-vPos);
        vec3 ripples=texture2D(uSurface,vPos.xz*.08+vec2(uTime*.005,-uTime*.003)).rgb;
        vec3 fine=texture2D(uSurface,vPos.xz*.27+vec2(-uTime*.008,uTime*.004)).rgb;
        vec3 normal=normalize(vNormal+vec3(ripples.r-.5+(.5-fine.r)*.25,0.,ripples.b-.5)*.09);
        float fresnel=pow(1.-abs(dot(eye,normal)),3.);
        float wave=sin(vPos.x*.28+sin(vPos.z*.19+uTime*.5)*2.+uTime*.6)*sin(vPos.z*.33-uTime*.4);
        float fleck=pow(max(0.,wave),14.);
        float blueHole=1.-smoothstep(12.,29.,length((vPos.xz-uEyeCenter)*vec2(1.,1.08)));
        vec3 water=mix(vec3(.008,.045,.036),vec3(.006,.036,.10),blueHole);
        water=mix(water,uSky*.48,fresnel*.7);
        water+=vec3(.08,.14,.10)*fleck*.22;
        vec3 halfway=normalize(eye+normalize(vec3(-100.,160.,-80.)));
        water+=vec3(1.,.88,.6)*pow(max(0.,dot(normal,halfway)),180.)*.8;
        water*=.18+.82*uSun;
        // Attenuate the complete scene, including emissive models and additive effects.
        float transmission=exp(-path*(.75+uMurk*1.1))*(1.-smoothstep(3.,5.,path));
        vec3 color=mix(water,background,transmission*(1.-fresnel*.8));
        if(!gl_FrontFacing) color=underwaterColor(background,eye,normal,length(vView),blueHole);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.z = -68;
  const waterScene = new THREE.Scene();
  waterScene.add(mesh);
  const copyMaterial = new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms, defines: packedDepth ? { PACKED_DEPTH: 1 } : {},
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D uScene; uniform sampler2D uDepth;
      uniform float uSun; uniform float uMurk; uniform vec3 uEye;
      uniform mat4 uInverseProjection; uniform mat4 uCameraWorld; varying vec2 vUv;
      #include <packing>
      ${underwaterOptics}
      void main(){
        gl_FragColor=texture2D(uScene,vUv);
        // Continue the underside to the horizon, beyond the finite wave grid/far clip.
        // Leave the wave grid (and foreground between wave crests) to the mesh.
        if(uEye.y<0.){
          vec4 viewFar=uInverseProjection*vec4(vUv*2.-1.,1.,1.);
          vec3 ray=normalize(mat3(uCameraWorld)*viewFar.xyz);
          #ifdef PACKED_DEPTH
          float depth=unpackRGBAToDepth(texture2D(uDepth,vUv));
          #else
          float depth=texture2D(uDepth,vUv).r;
          #endif
          vec4 viewHit=uInverseProjection*vec4(vUv*2.-1.,depth*2.-1.,1.);
          float waterPath=length(viewHit.xyz/viewHit.w);
          if(ray.y>0.)waterPath=min(waterPath,-uEye.y/ray.y);
          // Radial extinction also covers emissive objects and oblique rays, which
          // ordinary view-Z material fog alone cannot consistently obscure.
          float visibility=exp(-pow(waterPath*uHaze*.8,2.));
          gl_FragColor.rgb=mix(waterScatter(0.),gl_FragColor.rgb,visibility);
          if(ray.y>0.){
            float path=-uEye.y/ray.y;
            vec3 hit=uEye+ray*path;
            bool beyondGrid=abs(hit.x)>490.||abs(hit.z+68.)>490.;
            bool beyondClip=path>length(viewFar.xyz/viewFar.w);
            if((beyondGrid||beyondClip)&&(depth>=1.-.0000001||length(viewHit.xyz/viewHit.w)>path))
              gl_FragColor.rgb=underwaterColor(gl_FragColor.rgb,-ray,vec3(0.,1.,0.),path,0.);
          }
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const copyScene = new THREE.Scene(), copyCamera = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copyMaterial);
  quad.frustumCulled = false; copyScene.add(quad);
  return {
    uniforms,
    render(scene) {
      uniforms.uHaze.value=scene.fog?.isFogExp2?scene.fog.density:0;
      if(scene.fog)uniforms.uHazeColor.value.copy(scene.fog.color);
      renderer.getDrawingBufferSize(size);
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
      if (depthTarget && (depthTarget.width !== size.x || depthTarget.height !== size.y)) depthTarget.setSize(size.x,size.y);
      const autoClear = renderer.autoClear;
      renderer.info.autoReset = false; renderer.info.reset();
      // Capture linear HDR color and depth once; composite without drawing the world twice.
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      if (packedDepth) {
        const background=scene.background,hidden=[],originals=[];
        scene.traverse(object=>{
          if(object.visible&&object.material&&(object.isPoints||object.isLine||object.material.depthWrite===false)){
            hidden.push(object);object.visible=false;
          }else if(object.isMesh){
            originals.push([object,object.material]);
            object.material=Array.isArray(object.material)?object.material.map(depthMaterial):depthMaterial(object.material);
          }
        });
        scene.background=white;
        renderer.setRenderTarget(depthTarget);renderer.render(scene,camera);
        scene.background=background;
        for(const [object,material]of originals)object.material=material;
        for(const object of hidden)object.visible=true;
      }
      renderer.setRenderTarget(null); renderer.render(copyScene, copyCamera);
      renderer.autoClear = false; renderer.render(waterScene, camera);
      renderer.autoClear = autoClear;
    },
    dispose() {
      target.dispose(); geometry.dispose(); material.dispose();
      depthTarget?.dispose();for(const material of depthMaterials.values())material.dispose();
      quad.geometry.dispose(); copyMaterial.dispose();
    },
  };
}
