"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import gsap from "gsap";
import GlassNavbar from "@/components/ui/glass-navbar";

export type HeroWaveProps = {
  className?: string;
  style?: React.CSSProperties;
  extendLeftPx?: number;
  title?: string;
  subtitle?: string;
  placeholder?: string;
  buttonText?: string;
  onPromptSubmit?: (value: string) => void;
};

export function HeroWave({
  className,
  style,
  extendLeftPx = 320,
  title = "Let's Think.",
  subtitle = "Learn Anything, Anywhere",
  buttonText = "Generate",
  onPromptSubmit,
}: HeroWaveProps) {
  const [prompt, setPrompt] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const waveContainer = useRef<HTMLDivElement | null>(null);

  // Typing placeholder animation
  const basePlaceholder = "Help me learn";
  const suggestionsRef = useRef<string[]>([
    " calculus step by step",
    " Spanish vocabulary",
    " world history timeline",
    " chemistry equations",
    " Python programming",
    " essay writing skills",
    " biology concepts",
    " algebra fundamentals",
    " physics problems",
    " English grammar",
  ]);
  const [animatedPlaceholder, setAnimatedPlaceholder] =
    useState<string>(basePlaceholder);
  const typingStateRef = useRef({
    suggestionIndex: 0,
    charIndex: 0,
    deleting: false,
    running: true,
  });
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    typingStateRef.current.running = true;
    const typeSpeed = 70;
    const deleteSpeed = 40;
    const pauseAtEnd = 1200;
    const pauseBetween = 500;

    function schedule(fn: () => void, delay: number) {
      const id = window.setTimeout(fn, delay);
      timersRef.current.push(id);
    }

    function clearTimers() {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
    }

    function step() {
      if (!typingStateRef.current.running) return;
      if (prompt !== "") {
        setAnimatedPlaceholder(basePlaceholder);
        schedule(step, 300);
        return;
      }

      const state = typingStateRef.current;
      const suggestions = suggestionsRef.current;
      const current =
        suggestions[state.suggestionIndex % suggestions.length] || "";

      if (!state.deleting) {
        const nextIndex = state.charIndex + 1;
        const next = current.slice(0, nextIndex);
        setAnimatedPlaceholder(basePlaceholder + next);
        state.charIndex = nextIndex;

        if (nextIndex === current.length) {
          state.deleting = true;
          schedule(step, pauseAtEnd);
        } else {
          schedule(step, typeSpeed);
        }
      } else {
        const nextIndex = state.charIndex - 1;
        const next = current.slice(0, nextIndex);
        setAnimatedPlaceholder(basePlaceholder + next);
        state.charIndex = nextIndex;

        if (nextIndex === 0) {
          state.deleting = false;
          state.suggestionIndex++;
          schedule(step, pauseBetween);
        } else {
          schedule(step, deleteSpeed);
        }
      }
    }

    schedule(step, 500);
    return () => {
      typingStateRef.current.running = false;
      clearTimers();
    };
  }, [prompt]);

  // THREE.js logic
  const mouse = useRef({ x: 0.5, y: 0.5, active: false });
  const proxyMouse = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    if (!waveContainer.current) return;

    const w = waveContainer.current.clientWidth;
    const h = waveContainer.current.clientHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(w, h);
    waveContainer.current.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(
      -w / h,
      w / h,
      1,
      -1,
      0.1,
      1000,
    );
    camera.position.z = 5;

    const barMaterial = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uColor: { value: new THREE.Color("#203fb6") },
        uGain: { value: 0.35 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float time;
        uniform vec2 uMouse;
        uniform vec3 uColor;
        void main() {
          float dist = distance(vUv, uMouse);
          float glow = smoothstep(0.4, 0.0, dist);
          vec3 finalColor = mix(uColor * 0.5, uColor, glow);
          gl_FragColor = vec4(finalColor, 0.8 * glow);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
    });

    const geometry = new THREE.PlaneGeometry(2, 2);
    const mesh = new THREE.Mesh(geometry, barMaterial);
    scene.add(mesh);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      0.5,
      0.4,
      0.85,
    );
    composer.addPass(bloomPass);

    const animate = (time: number) => {
      barMaterial.uniforms.time.value = time * 0.001;

      proxyMouse.current.x += (mouse.current.x - proxyMouse.current.x) * 0.1;
      proxyMouse.current.y += (mouse.current.y - proxyMouse.current.y) * 0.1;

      barMaterial.uniforms.uMouse.value.set(
        proxyMouse.current.x,
        1.0 - proxyMouse.current.y,
      );

      composer.render();
      requestAnimationFrame(animate);
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = waveContainer.current?.getBoundingClientRect();
      if (rect) {
        mouse.current.x = (e.clientX - rect.left) / rect.width;
        mouse.current.y = (e.clientY - rect.top) / rect.height;
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      renderer.dispose();
      if (waveContainer.current?.contains(renderer.domElement)) {
        waveContainer.current.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <section
      ref={containerRef}
      className={className}
      style={{ position: "relative", width: "100%", height: "100vh", ...style }}
      aria-label="Animated hero"
    >
      <GlassNavbar />

      <div
        ref={waveContainer}
        className="absolute inset-0 z-0 pointer-events-none overflow-hidden"
        style={{ backgroundColor: "#050505" }}
      />

      <div
        className="relative z-10 flex flex-col items-center justify-center h-full px-4 text-center pointer-events-none"
        style={{ paddingBottom: "10vh" }}
      >
        <div className="max-w-4xl w-full pointer-events-auto">
          <h1
            className="text-white text-5xl sm:text-7xl md:text-8xl font-bold tracking-tighter drop-shadow-[0_2px_10px_rgba(0,0,0,0.3)]"
            style={{
              fontFamily:
                "'Nunito', 'Quicksand', 'Comfortaa', system-ui, -apple-system, sans-serif",
              textShadow:
                "0 4px 12px rgba(0,0,0,0.5), 0 0 40px rgba(32,63,182,0.3)",
            }}
          >
            {title}
          </h1>
          <p className="text-gray-200 mt-4 sm:mt-6 text-lg sm:text-xl md:text-2xl font-light tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)]">
            {subtitle}
          </p>
          <form
            className="mt-8 sm:mt-10 flex items-center justify-center"
            onSubmit={(e) => {
              e.preventDefault();
              onPromptSubmit?.(prompt);
            }}
          >
            <div className="relative w-full sm:w-[720px]">
              <div className="relative rounded-2xl p-[2px] shadow-[0_1px_2px_0_rgba(0,0,0,0.06)] bg-gradient-to-br from-white/10 via-white/5 to-black/20">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (prompt.trim()) {
                        onPromptSubmit?.(prompt);
                      }
                    }
                  }}
                  placeholder={animatedPlaceholder}
                  rows={5}
                  className="w-full h-32 sm:h-36 resize-none rounded-2xl bg-[rgba(15,15,20,0.55)] border border-white/10 text-white placeholder:text-white/40 outline-none focus:ring-2 focus:ring-[#1f3dbc]/40 focus:border-[#1f3dbc]/40 backdrop-blur-md px-4 py-4 pr-16"
                />
              </div>
              <button
                type="submit"
                aria-label={buttonText}
                disabled={!prompt.trim()}
                className="absolute right-4 bottom-4 p-2.5 rounded-xl bg-white text-black hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg active:scale-95 z-20 pointer-events-auto"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-5 h-5"
                >
                  <path d="m5 12 7-7 7 7" />
                  <path d="M12 19V5" />
                </svg>
              </button>
            </div>
          </form>
        </div>
      </div>

      <div
        className="absolute inset-0 z-0 pointer-events-none opacity-40"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(32,63,182,0.15) 0%, transparent 70%)",
        }}
      />
    </section>
  );
}
