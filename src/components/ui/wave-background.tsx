import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const WaveBackground: React.FC<{ className?: string }> = ({ className = '' }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    
    // Clear any existing canvas
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }

    // Setup renderer
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * 0.5);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.autoClear = false;
    container.appendChild(renderer.domElement);

    // Setup scene
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xffffff, 0.2));

    let camera: THREE.OrthographicCamera;
    let composer: EffectComposer;
    let bloomPass: UnrealBloomPass;

    // --- Shaders ---
    const FilmGrainShader = {
      uniforms: {
        tDiffuse: { value: null as THREE.Texture | null },
        time: { value: 0 },
        intensity: { value: 1.1 },
        grainScale: { value: 0.5 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        #ifdef GL_ES
          precision highp int;
          precision mediump float;
        #else
          precision mediump float;
        #endif
        uniform sampler2D tDiffuse;
        uniform float time;
        uniform float intensity;
        uniform float grainScale;
        varying vec2 vUv;

        float sparkleNoise(vec2 p) {
          vec2 jPos = p + vec2(37.0, 17.0) * fract(time * 0.07);
          vec3 p3 = fract(vec3(jPos.xyx) * vec3(.1031, .1030, .0973) + time * 0.1);
          p3 += dot(p3, p3.yxz + 19.19);
          return fract((p3.x + p3.y) * p3.z);
        }

        void main() {
          vec4 color = texture2D(tDiffuse, vUv);
          vec2 pos = gl_FragCoord.xy * 0.5 * grainScale;
          float noise = sparkleNoise(pos);
          noise = noise * 2.0 - 1.0;
          vec3 result = color.rgb + noise * intensity * 0.1;
          gl_FragColor = vec4(result, color.a);
        }
      `,
    };

    function createFilmGrainPass(intensity = 0.9, grainScale = 0.3) {
      const pass = new ShaderPass(FilmGrainShader as any);
      (pass.uniforms as any).intensity.value = intensity;
      (pass.uniforms as any).grainScale.value = grainScale;
      return pass;
    }

    // Wave parameters
    const wave1 = { gain: 200, frequency: 2, waveLength: Math.PI * 1.5, phase: 0 };
    const wave2 = { gain: 150, frequency: 3, waveLength: Math.PI * 1.2, phase: Math.PI / 2 };

    // Bar configuration
    const MAX_BARS = 128;
    const FIXED_BAR_WIDTH = 14;
    const FIXED_BAR_GAP = 10;

    let instancedBars: THREE.InstancedMesh | null = null;
    let currentBarCount = 0;
    let filmGrainPass: ShaderPass | null = null;

    function createMaterial() {
      const baseCol = new THREE.Color('hsl(220,100%,50%)');
      const emisCol = new THREE.Color('#1f3dbc');

      return new THREE.ShaderMaterial({
        defines: { USE_INSTANCING: '' },
        uniforms: {
          w1Gain: { value: wave1.gain },
          w1Len: { value: wave1.waveLength },
          w1Phase: { value: wave1.phase },
          w2Gain: { value: wave2.gain },
          w2Len: { value: wave2.waveLength },
          w2Phase: { value: wave2.phase },
          uColor: { value: baseCol },
          uEmissive: { value: emisCol },
          uBaseEmissive: { value: 0.1 },
          uRotationAngle: { value: THREE.MathUtils.degToRad(23.4) },
        },
        vertexShader: `
          attribute float aXPos, aPosNorm, aGroup;
          uniform float w1Gain, w1Len, w1Phase;
          uniform float w2Gain, w2Len, w2Phase;
          uniform float uRotationAngle;
          varying float vHeight;
          varying vec2 vUv;

          float sineH(float g, float len, float ph, float t){
            return max(20.0, (sin(ph + t * len) * 0.5 + 0.6) * g);
          }

          void main(){
            vUv = uv;
            float h1 = sineH(w1Gain, w1Len, w1Phase, aPosNorm);
            float h2 = sineH(w2Gain, w2Len, w2Phase, aPosNorm);
            vHeight = mix(h1, h2, aGroup);

            vec3 pos = position;
            pos.x += aXPos;
            pos.y = 0.0;

            float height = vHeight * uv.y;
            pos.x += height * tan(uRotationAngle);
            pos.y += height;

            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos,1.0);
          }
        `,
        fragmentShader: `
          #ifdef GL_ES
            precision highp int;
            precision mediump float;
          #else
            precision mediump float;
          #endif
          uniform vec3 uColor, uEmissive;
          uniform float uBaseEmissive;
          varying float vHeight;
          varying vec2 vUv;

          void main(){
            float tipProp = clamp(10.0 / vHeight, 0.0, 0.95);
            float transitionY = 1.0 - tipProp;
            float xFromCenter = abs(vUv.x - 0.5) * 2.0;
            float px = fwidth(vUv.x);
            float allowedWidth;

            if (vUv.y >= transitionY){
              float topPos = (vUv.y - transitionY) / tipProp;
              allowedWidth = 1.0 - pow(topPos, 0.9);
            } else {
              float bottomPos = vUv.y / transitionY;
              allowedWidth = pow(bottomPos, 0.5);
            }

            float alpha = smoothstep(-px, px, allowedWidth - xFromCenter);
            if (alpha < 0.01) discard;

            float emissiveStrength = uBaseEmissive + 0.3;
            vec3 finalColor = uColor + uEmissive * emissiveStrength;
            gl_FragColor = vec4(finalColor, 0.35 * alpha);
          }
        `,
        side: THREE.FrontSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
    }

    function createBars(cameraWidth: number, cameraHeight: number) {
      if (instancedBars) {
        scene.remove(instancedBars);
        instancedBars.geometry.dispose();
        (instancedBars.material as any).dispose();
      }

      const span = cameraWidth;
      let barCount = Math.min(
        MAX_BARS,
        Math.max(1, Math.floor((span + FIXED_BAR_GAP) / (FIXED_BAR_WIDTH + FIXED_BAR_GAP)))
      );
      const gap = barCount > 1 ? (span - barCount * FIXED_BAR_WIDTH) / (barCount - 1) : 0;
      currentBarCount = barCount;

      const startX = -cameraWidth / 2;
      const instCnt = barCount * 2;

      const aXPos = new Float32Array(instCnt);
      const aPosNorm = new Float32Array(instCnt);
      const aGroup = new Float32Array(instCnt);

      for (let i = 0; i < barCount; i++) {
        const x = startX + FIXED_BAR_WIDTH / 2 + i * (FIXED_BAR_WIDTH + gap);
        const t = barCount > 1 ? i / (barCount - 1) : 0;
        aXPos[i] = x;
        aXPos[i + barCount] = x;
        aPosNorm[i] = t;
        aPosNorm[i + barCount] = t;
        aGroup[i] = 0;
        aGroup[i + barCount] = 1;
      }

      const geo = new THREE.PlaneGeometry(FIXED_BAR_WIDTH, 1, 1, 1);
      geo.translate(0, 0.5, 0);
      geo.setAttribute('aXPos', new THREE.InstancedBufferAttribute(aXPos, 1));
      geo.setAttribute('aPosNorm', new THREE.InstancedBufferAttribute(aPosNorm, 1));
      geo.setAttribute('aGroup', new THREE.InstancedBufferAttribute(aGroup, 1));

      const material = createMaterial();
      instancedBars = new THREE.InstancedMesh(geo, material, instCnt);
      instancedBars.position.y = -cameraHeight * 0.3;
      scene.add(instancedBars);
    }

    function onResize() {
      const rect = container.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;

      renderer.setSize(w, h);

      const aspect = w / h;
      const cameraHeight = 1000;
      const cameraWidth = cameraHeight * aspect;

      if (!camera) {
        camera = new THREE.OrthographicCamera(
          -cameraWidth / 2,
          cameraWidth / 2,
          cameraHeight / 2,
          -cameraHeight / 2,
          0.1,
          2000
        );
        camera.position.z = 1000;
      } else {
        camera.left = -cameraWidth / 2;
        camera.right = cameraWidth / 2;
        camera.top = cameraHeight / 2;
        camera.bottom = -cameraHeight / 2;
        camera.updateProjectionMatrix();
      }

      if (!composer) {
        composer = new EffectComposer(renderer);
        const renderPass = new RenderPass(scene, camera);
        composer.addPass(renderPass);
        
        // Add bloom pass for glow effect
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(w, h),
          0.8,  // strength
          0.4,  // radius
          0.85  // threshold
        );
        composer.addPass(bloomPass);
        
        // Add film grain pass for noise effect
        filmGrainPass = createFilmGrainPass(0.9, 0.3);
        composer.addPass(filmGrainPass);
      } else {
        composer.setSize(w, h);
        bloomPass.resolution.set(w, h);
        if (filmGrainPass) {
          (filmGrainPass.uniforms as any).tDiffuse.value = null;
        }
      }

      createBars(cameraWidth, cameraHeight);
    }

    // Animation loop
    let animationId: number;
    let lastTime = performance.now();

    function animate() {
      animationId = requestAnimationFrame(animate);
      
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      // Update film grain time uniform
      if (filmGrainPass) {
        (filmGrainPass.uniforms as any).time.value = now / 1000;
      }

      // Animate wave phases
      wave1.phase += dt * wave1.frequency;
      wave2.phase += dt * wave2.frequency;

      if (instancedBars) {
        const material = instancedBars.material as THREE.ShaderMaterial;
        material.uniforms.w1Phase.value = wave1.phase;
        material.uniforms.w2Phase.value = wave2.phase;
      }

      renderer.clear();
      if (composer) {
        composer.render();
      }
    }

    // Initialize
    onResize();
    window.addEventListener('resize', onResize);
    animate();

    // Cleanup
    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(animationId);
      
      if (instancedBars) {
        scene.remove(instancedBars);
        instancedBars.geometry.dispose();
        (instancedBars.material as any).dispose();
      }
      
      renderer.dispose();
      if (composer) composer.dispose();
      
      while (container.firstChild) {
        container.removeChild(container.firstChild);
      }
    };
  }, []);

  return (
    <div 
      ref={containerRef} 
      className={`w-full h-full ${className}`}
      style={{ background: 'transparent' }}
    />
  );
};