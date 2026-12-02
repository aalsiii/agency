"use client";

import React, { useEffect, useRef, useState } from "react";

export const HorizonHeroSection = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const mobileCanvasRef = useRef<HTMLCanvasElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const subtitleRef = useRef<HTMLDivElement>(null);
    const scrollProgressRef = useRef<HTMLDivElement>(null);

    const smoothCameraPos = useRef({ x: 0, y: 30, z: 100 });
    const isVisibleRef = useRef(true);

    const [scrollProgress, setScrollProgress] = useState(0);
    const [currentSection, setCurrentSection] = useState(0);
    const [isMobileViewport, setIsMobileViewport] = useState(true);
    const [threeReady, setThreeReady] = useState(false);

    const totalSections = 3;

    const threeRefs = useRef<{
        scene: any;
        camera: any;
        renderer: any;
        composer: any;
        stars: any[];
        nebula: any;
        mountains: any[];
        animationId: number | null;
        targetCameraX?: number;
        targetCameraY?: number;
        targetCameraZ?: number;
    }>({
        scene: null,
        camera: null,
        renderer: null,
        composer: null,
        stars: [],
        nebula: null,
        mountains: [],
        animationId: null,
    });

    // Track viewport width aligned strictly with Tailwind's md (768px) breakpoint
    useEffect(() => {
        const updateViewport = () => {
            setIsMobileViewport(window.innerWidth < 768);
        };
        updateViewport();
        window.addEventListener("resize", updateViewport);
        return () => window.removeEventListener("resize", updateViewport);
    }, []);

    // Lightweight, 60fps Canvas2D starfield for mobile & instant first-paint backdrop
    useEffect(() => {
        const canvas = mobileCanvasRef.current;
        if (!canvas || (!isMobileViewport && threeReady)) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let rafId: number | null = null;
        let isActive = true;

        const resize = () => {
            const parent = canvas.parentElement;
            const w = parent ? parent.clientWidth : window.innerWidth;
            const h = parent ? parent.clientHeight : window.innerHeight;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = w * dpr;
            canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        resize();
        window.addEventListener("resize", resize);

        const starCount = 110;
        const stars = Array.from({ length: starCount }, () => ({
            x: Math.random(),
            y: Math.random() * 0.85,
            radius: Math.random() * 1.4 + 0.4,
            alpha: Math.random() * 0.65 + 0.25,
            speed: Math.random() * 0.00018 + 0.00005,
            twinklePhase: Math.random() * Math.PI * 2,
            isGold: Math.random() > 0.72,
        }));

        const renderFrame = (time: number) => {
            if (!isActive || !isVisibleRef.current) {
                rafId = null;
                return;
            }

            const w = canvas.clientWidth || window.innerWidth;
            const h = canvas.clientHeight || window.innerHeight;

            ctx.clearRect(0, 0, w, h);

            for (const star of stars) {
                star.y -= star.speed;
                if (star.y < 0) {
                    star.y = 0.85;
                    star.x = Math.random();
                }

                const twinkle = 0.65 + 0.35 * Math.sin(time * 0.0015 + star.twinklePhase);
                ctx.globalAlpha = star.alpha * twinkle;
                ctx.fillStyle = star.isGold ? "#C5A059" : "#FFFFFF";
                ctx.beginPath();
                ctx.arc(star.x * w, star.y * h, star.radius, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.globalAlpha = 1;
            rafId = requestAnimationFrame(renderFrame);
        };

        const observer = new IntersectionObserver(
            ([entry]) => {
                isVisibleRef.current = entry.isIntersecting;
                if (entry.isIntersecting && !rafId && isActive) {
                    rafId = requestAnimationFrame(renderFrame);
                }
            },
            { threshold: 0.01 }
        );

        if (containerRef.current) {
            observer.observe(containerRef.current);
        }

        rafId = requestAnimationFrame(renderFrame);

        return () => {
            isActive = false;
            observer.disconnect();
            window.removeEventListener("resize", resize);
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, [isMobileViewport, threeReady]);

    // Full 3D Three.js cosmic horizon on desktop (>= 768px)
    useEffect(() => {
        if (isMobileViewport) {
            setThreeReady(false);
            return;
        }

        let isCancelled = false;
        let cleanupFn: (() => void) | undefined;

        const startDesktopThree = async () => {
            if (!canvasRef.current || isCancelled) return;

            try {
                const [
                    THREE,
                    { gsap },
                    { ScrollTrigger },
                    { EffectComposer },
                    { RenderPass },
                    { UnrealBloomPass }
                ] = await Promise.all([
                    import("three"),
                    import("gsap"),
                    import("gsap/ScrollTrigger"),
                    import("three/examples/jsm/postprocessing/EffectComposer.js"),
                    import("three/examples/jsm/postprocessing/RenderPass.js"),
                    import("three/examples/jsm/postprocessing/UnrealBloomPass.js"),
                ]);

                if (isCancelled || !canvasRef.current) return;

                gsap.registerPlugin(ScrollTrigger);

                const { current: refs } = threeRefs;
                refs.stars = [];
                refs.mountains = [];

                refs.scene = new THREE.Scene();
                refs.scene.fog = new THREE.FogExp2(0x000000, 0.00025);

                refs.camera = new THREE.PerspectiveCamera(
                    75,
                    window.innerWidth / window.innerHeight,
                    0.1,
                    20000
                );
                refs.camera.position.z = 100;
                refs.camera.position.y = 20;

                refs.renderer = new THREE.WebGLRenderer({
                    canvas: canvasRef.current,
                    antialias: true,
                    alpha: true,
                    powerPreference: "high-performance"
                });
                refs.renderer.setSize(window.innerWidth, window.innerHeight);
                refs.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
                refs.renderer.toneMapping = THREE.ACESFilmicToneMapping;
                refs.renderer.toneMappingExposure = 0.5;

                refs.composer = new EffectComposer(refs.renderer);
                const renderPass = new RenderPass(refs.scene, refs.camera);
                refs.composer.addPass(renderPass);

                const bloomPass = new UnrealBloomPass(
                    new THREE.Vector2(window.innerWidth, window.innerHeight),
                    0.75,
                    0.4,
                    0.85
                );
                refs.composer.addPass(bloomPass);

                // 1. Star field
                const starCount = 1500;
                for (let i = 0; i < 3; i++) {
                    const geometry = new THREE.BufferGeometry();
                    const positions = new Float32Array(starCount * 3);
                    const colors = new Float32Array(starCount * 3);
                    const sizes = new Float32Array(starCount);

                    for (let j = 0; j < starCount; j++) {
                        const radius = 200 + Math.random() * 800;
                        const theta = Math.random() * Math.PI * 2;
                        const phi = Math.acos(Math.random() * 2 - 1);

                        positions[j * 3] = radius * Math.sin(phi) * Math.cos(theta);
                        positions[j * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
                        positions[j * 3 + 2] = radius * Math.cos(phi);

                        const color = new THREE.Color();
                        const colorChoice = Math.random();
                        if (colorChoice < 0.7) {
                            color.setHex(0xffffff);
                        } else if (colorChoice < 0.9) {
                            color.setHex(0xc5a059);
                        } else {
                            color.setHex(0xa0a0a0);
                        }

                        colors[j * 3] = color.r;
                        colors[j * 3 + 1] = color.g;
                        colors[j * 3 + 2] = color.b;

                        sizes[j] = Math.random() * 2 + 0.5;
                    }

                    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
                    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
                    geometry.setAttribute("size", new THREE.BufferAttribute(sizes, 1));

                    const material = new THREE.ShaderMaterial({
                        uniforms: { time: { value: 0 } },
                        vertexShader: `
                            attribute float size;
                            attribute vec3 color;
                            varying vec3 vColor;
                            void main() {
                                vColor = color;
                                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                                if (mvPosition.z >= -10.0) {
                                    gl_Position = vec4(999.0, 999.0, 999.0, 1.0);
                                    gl_PointSize = 0.0;
                                } else {
                                    gl_PointSize = clamp(size * (150.0 / -mvPosition.z), 1.0, 6.0);
                                    gl_Position = projectionMatrix * mvPosition;
                                }
                            }
                        `,
                        fragmentShader: `
                            varying vec3 vColor;
                            void main() {
                                float dist = length(gl_PointCoord - vec2(0.5));
                                if (dist > 0.5) discard;
                                float opacity = 1.0 - smoothstep(0.0, 0.5, dist);
                                gl_FragColor = vec4(vColor, opacity * 0.85);
                            }
                        `,
                        transparent: true,
                        blending: THREE.AdditiveBlending,
                        depthWrite: false
                    });

                    const stars = new THREE.Points(geometry, material);
                    refs.scene.add(stars);
                    refs.stars.push(stars);
                }

                // 2. Nebula
                const nebulaGeometry = new THREE.PlaneGeometry(8000, 4000, 25, 25);
                const nebulaMaterial = new THREE.ShaderMaterial({
                    uniforms: {
                        time: { value: 0 },
                        color1: { value: new THREE.Color(0xc5a059) },
                        color2: { value: new THREE.Color(0xffe5b4) },
                        opacity: { value: 0.3 }
                    },
                    vertexShader: `
                        varying vec2 vUv;
                        varying float vElevation;
                        uniform float time;
                        void main() {
                            vUv = uv;
                            vec3 pos = position;
                            float elevation = sin(pos.x * 0.01 + time) * cos(pos.y * 0.01 + time) * 20.0;
                            pos.z += elevation;
                            vElevation = elevation;
                            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
                        }
                    `,
                    fragmentShader: `
                        uniform vec3 color1;
                        uniform vec3 color2;
                        uniform float opacity;
                        uniform float time;
                        varying vec2 vUv;
                        varying float vElevation;
                        void main() {
                            float mixFactor = sin(vUv.x * 10.0 + time) * cos(vUv.y * 10.0 + time);
                            vec3 color = mix(color1, color2, mixFactor * 0.5 + 0.5);
                            float alpha = opacity * (1.0 - length(vUv - 0.5) * 2.0);
                            alpha *= 1.0 + vElevation * 0.01;
                            gl_FragColor = vec4(color, alpha);
                        }
                    `,
                    transparent: true,
                    blending: THREE.AdditiveBlending,
                    side: THREE.DoubleSide,
                    depthWrite: false
                });

                const nebula = new THREE.Mesh(nebulaGeometry, nebulaMaterial);
                nebula.position.z = -1050;
                refs.scene.add(nebula);
                refs.nebula = nebula;

                // 3. Mountains
                const layers = [
                    { distance: -50, height: 60, color: 0x050505, opacity: 1 },
                    { distance: -100, height: 80, color: 0x0a0a0a, opacity: 0.8 },
                    { distance: -150, height: 100, color: 0x141414, opacity: 0.6 },
                    { distance: -200, height: 120, color: 0x1f1f1f, opacity: 0.4 }
                ];

                layers.forEach((layer, index) => {
                    const points = [];
                    const segments = 40;
                    for (let i = 0; i <= segments; i++) {
                        const x = (i / segments - 0.5) * 1000;
                        const y = Math.sin(i * 0.1) * layer.height +
                            Math.sin(i * 0.05) * layer.height * 0.5 +
                            Math.random() * layer.height * 0.2 - 100;
                        points.push(new THREE.Vector2(x, y));
                    }
                    points.push(new THREE.Vector2(5000, -300));
                    points.push(new THREE.Vector2(-5000, -300));

                    const shape = new THREE.Shape(points);
                    const geometry = new THREE.ShapeGeometry(shape);
                    const material = new THREE.MeshBasicMaterial({
                        color: layer.color,
                        transparent: true,
                        opacity: layer.opacity,
                        depthWrite: true,
                        side: THREE.DoubleSide
                    });

                    const mountain = new THREE.Mesh(geometry, material);
                    mountain.position.z = layer.distance;
                    mountain.position.y = layer.distance;
                    mountain.userData = { baseZ: layer.distance, index };
                    refs.scene.add(mountain);
                    refs.mountains.push(mountain);
                });

                // 4. Atmosphere
                const atmoGeometry = new THREE.SphereGeometry(600, 24, 24);
                const atmoMaterial = new THREE.ShaderMaterial({
                    uniforms: { time: { value: 0 } },
                    vertexShader: `
                        varying vec3 vNormal;
                        varying vec3 vPosition;
                        void main() {
                            vNormal = normalize(normalMatrix * normal);
                            vPosition = position;
                            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                        }
                    `,
                    fragmentShader: `
                        varying vec3 vNormal;
                        varying vec3 vPosition;
                        uniform float time;
                        void main() {
                            if (vPosition.y < 0.0) discard;
                            float horizonFade = smoothstep(0.0, 100.0, vPosition.y);
                            float intensity = pow(0.7 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.0) * horizonFade;
                            vec3 atmosphere = vec3(0.3, 0.6, 1.0) * intensity;
                            float pulse = sin(time * 2.0) * 0.1 + 0.9;
                            atmosphere *= pulse;
                            gl_FragColor = vec4(atmosphere, intensity * 0.25);
                        }
                    `,
                    side: THREE.BackSide,
                    blending: THREE.AdditiveBlending,
                    transparent: true
                });

                const atmosphere = new THREE.Mesh(atmoGeometry, atmoMaterial);
                refs.scene.add(atmosphere);

                const animate = () => {
                    if (!isVisibleRef.current || isCancelled) {
                        refs.animationId = null;
                        return;
                    }

                    refs.animationId = requestAnimationFrame(animate);

                    const time = Date.now() * 0.001;

                    refs.stars.forEach((starField: any, i: number) => {
                        starField.rotation.z = time * 0.015 * (1.0 - i * 0.25);
                    });

                    if (refs.nebula?.material?.uniforms) {
                        refs.nebula.material.uniforms.time.value = time * 0.5;
                    }

                    if (refs.camera && refs.targetCameraX !== undefined) {
                        const smoothingFactor = 0.05;
                        smoothCameraPos.current.x += (refs.targetCameraX - smoothCameraPos.current.x) * smoothingFactor;
                        smoothCameraPos.current.y += (refs.targetCameraY! - smoothCameraPos.current.y) * smoothingFactor;
                        smoothCameraPos.current.z += (refs.targetCameraZ! - smoothCameraPos.current.z) * smoothingFactor;

                        const floatX = Math.sin(time * 0.1) * 2;
                        const floatY = Math.cos(time * 0.15) * 1;

                        refs.camera.position.x = smoothCameraPos.current.x + floatX;
                        refs.camera.position.y = smoothCameraPos.current.y + floatY;
                        refs.camera.position.z = smoothCameraPos.current.z;
                        refs.camera.lookAt(0, 10, -600);
                    }

                    if (refs.mountains.length > 0) {
                        if (refs.nebula && refs.targetCameraZ) {
                            refs.nebula.position.z = refs.targetCameraZ - 500;
                        }

                        refs.mountains.forEach((mountain: any, i: number) => {
                            const parallaxFactor = 1 + i * 0.5;
                            mountain.position.x = Math.sin(time * 0.1) * 2 * parallaxFactor;
                            mountain.position.y = 50 + (Math.cos(time * 0.15) * 1 * parallaxFactor);
                        });
                    }

                    if (refs.composer) {
                        refs.composer.render();
                    }
                };

                const observer = new IntersectionObserver(([entry]) => {
                    isVisibleRef.current = entry.isIntersecting;
                    if (entry.isIntersecting && !refs.animationId && !isCancelled) {
                        animate();
                    }
                }, { threshold: 0.01 });

                if (containerRef.current) {
                    observer.observe(containerRef.current);
                }

                animate();
                setThreeReady(true);

                // GSAP text animations
                if (titleRef.current) {
                    const titleChars = titleRef.current.querySelectorAll(".title-char");
                    gsap.from(titleChars, {
                        y: 120,
                        opacity: 0,
                        duration: 1.2,
                        stagger: 0.04,
                        ease: "power4.out"
                    });
                }

                if (subtitleRef.current) {
                    const subtitleLines = subtitleRef.current.querySelectorAll(".subtitle-line");
                    gsap.from(subtitleLines, {
                        y: 35,
                        opacity: 0,
                        duration: 0.9,
                        stagger: 0.18,
                        ease: "power3.out"
                    });
                }

                const handleResize = () => {
                    if (refs.camera && refs.renderer && refs.composer) {
                        refs.camera.aspect = window.innerWidth / window.innerHeight;
                        refs.camera.updateProjectionMatrix();
                        refs.renderer.setSize(window.innerWidth, window.innerHeight);
                        refs.composer.setSize(window.innerWidth, window.innerHeight);
                    }
                };

                window.addEventListener("resize", handleResize);

                cleanupFn = () => {
                    observer.disconnect();
                    window.removeEventListener("resize", handleResize);
                    if (refs.animationId) cancelAnimationFrame(refs.animationId);
                    refs.renderer?.dispose?.();
                };
            } catch (err) {
                console.warn("Desktop 3D initialization bypassed:", err);
                setThreeReady(false);
            }
        };

        const timer = (window.requestIdleCallback as any)
            ? (window.requestIdleCallback as any)(startDesktopThree)
            : setTimeout(startDesktopThree, 60);

        return () => {
            isCancelled = true;
            if (typeof timer === "number") clearTimeout(timer);
            cleanupFn?.();
        };
    }, [isMobileViewport]);

    // Scoped scroll progress across the hero container (so camera & scroll indicator work cleanly on homepage)
    useEffect(() => {
        if (isMobileViewport) return;

        const handleScroll = () => {
            const container = containerRef.current;
            if (!container) return;

            const rect = container.getBoundingClientRect();
            const scrollableDistance = Math.max(container.offsetHeight - window.innerHeight, 1);
            const rawProgress = -rect.top / scrollableDistance;
            const progress = Math.max(0, Math.min(rawProgress, 1));

            setScrollProgress(progress);
            const newSection = Math.min(Math.floor(progress * totalSections), totalSections - 1);
            setCurrentSection(newSection);

            const { current: refs } = threeRefs;
            const totalProgress = progress * totalSections;
            const sectionProgress = totalProgress % 1;

            const cameraPositions = [
                { x: 0, y: 30, z: 300 },
                { x: 0, y: 40, z: -50 },
                { x: 0, y: 50, z: -700 }
            ];

            const currentPos = cameraPositions[newSection] || cameraPositions[0];
            const nextPos = cameraPositions[newSection + 1] || currentPos;

            refs.targetCameraX = currentPos.x + (nextPos.x - currentPos.x) * sectionProgress;
            refs.targetCameraY = currentPos.y + (nextPos.y - currentPos.y) * sectionProgress;
            refs.targetCameraZ = currentPos.z + (nextPos.z - currentPos.z) * sectionProgress;

            refs.mountains.forEach((mountain: any) => {
                mountain.visible = progress <= 0.85;
            });
        };

        handleScroll();
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, [isMobileViewport, totalSections]);

    const splitTitle = (text: string) => {
        return text.split("").map((char, i) => (
            <span key={i} className="title-char inline-block">
                {char}
            </span>
        ));
    };

    const sectionTitles = ["VISION", "CRAFT", "IMPACT"];
    const isHeroActive = !isMobileViewport && scrollProgress < 0.98;

    return (
        <div
            ref={containerRef}
            className="relative w-full h-[100svh] min-h-[540px] md:h-[300vh] bg-black"
        >
            {/* Sticky Viewport Backdrop: pinned cleanly during hero scroll and exits naturally afterward */}
            <div className="sticky top-0 left-0 w-full h-full md:h-[100svh] overflow-hidden pointer-events-none z-0">
                {/* Mobile & Instant-First-Paint Cosmic Backdrop */}
                {(!threeReady || isMobileViewport) && (
                    <>
                        {/* Warm Golden Nebula & Atmospheric Horizon Glow */}
                        <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_62%,rgba(197,160,89,0.22)_0%,rgba(197,160,89,0.06)_42%,transparent_75%)]" />
                        <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_40%_at_50%_15%,rgba(76,130,220,0.08)_0%,transparent_70%)]" />

                        {/* Animated Canvas2D Starfield */}
                        <canvas
                            ref={mobileCanvasRef}
                            className="absolute inset-0 w-full h-full"
                        />

                        {/* Layered Mountain Horizon Silhouettes */}
                        <svg
                            viewBox="0 0 1440 360"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                            className="absolute bottom-0 left-0 w-full h-[36vh] sm:h-[40vh] opacity-95"
                        >
                            <path
                                d="M0,255 L140,195 L290,235 L460,150 L620,210 L810,135 L980,205 L1160,158 L1310,215 L1440,175 L1440,360 L0,360 Z"
                                fill="#141414"
                                opacity="0.65"
                            />
                            <path
                                d="M0,275 L180,220 L350,258 L540,185 L710,245 L890,175 L1080,238 L1260,195 L1440,242 L1440,360 L0,360 Z"
                                fill="#0a0a0a"
                                opacity="0.85"
                            />
                            <path
                                d="M0,300 L210,252 L420,285 L640,232 L840,276 L1040,228 L1240,272 L1440,248 L1440,360 L0,360 Z"
                                fill="#050505"
                            />
                        </svg>

                        {/* Smooth transition gradient into next section */}
                        <div className="absolute bottom-0 left-0 right-0 h-28 bg-gradient-to-t from-[#060608] via-[#060608]/75 to-transparent" />
                    </>
                )}

                {/* Desktop 3D WebGL Canvas */}
                <canvas
                    ref={canvasRef}
                    className={`hidden md:block absolute inset-0 w-full h-full transition-opacity duration-700 ${
                        threeReady ? "opacity-100" : "opacity-0"
                    }`}
                />
            </div>

            {/* SECTION 1: VISION */}
            <section className="absolute top-0 left-0 w-full h-full md:h-screen z-10 flex flex-col items-center justify-center pointer-events-none text-white overflow-hidden px-5 sm:px-6 text-center">
                <h1
                    ref={titleRef}
                    className={`text-[clamp(2.85rem,14vw,4.75rem)] md:text-9xl font-normal tracking-[0.18em] md:tracking-[0.2em] pl-[0.18em] md:pl-[0.2em] mb-4 font-sans select-none ${
                        threeReady && !isMobileViewport
                            ? "mix-blend-overlay text-primary/70"
                            : "bg-gradient-to-b from-white via-[#f3e3c2] to-primary/80 bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(197,160,89,0.28)]"
                    }`}
                >
                    {splitTitle("VISION")}
                </h1>

                <div
                    ref={subtitleRef}
                    className="text-center font-light tracking-[0.16em] md:tracking-widest text-xs sm:text-sm md:text-base text-white/75 md:text-white/60 uppercase font-sans max-w-md md:max-w-none leading-relaxed"
                >
                    <p className="subtitle-line block mb-1.5 md:mb-2">
                        Redefining Digital Landscapes,
                    </p>
                    <p className="subtitle-line block">
                        Crafting the future of your brand
                    </p>
                </div>

                {/* Mobile Scroll Cue */}
                <div className="md:hidden absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-[10px] font-mono text-white/45 tracking-[0.28em] uppercase">
                    <span>Scroll</span>
                    <span className="w-[1px] h-7 bg-gradient-to-b from-primary/80 to-transparent" />
                </div>
            </section>

            {/* SECTION 2: CRAFT (Desktop 300vh) */}
            <section className="hidden md:flex absolute top-[100vh] left-0 w-full h-screen z-10 flex-col items-center justify-center pointer-events-none text-white px-6 text-center">
                <h2 className="text-6xl md:text-9xl font-normal tracking-[0.2em] pl-[0.2em] mb-4 mix-blend-overlay text-primary/70 font-sans">
                    CRAFT
                </h2>
                <div className="text-center font-light tracking-widest text-sm md:text-base text-white/80 uppercase font-sans">
                    <p>Design operations & Digital Excellence,</p>
                    <p>Forged with precision</p>
                </div>
            </section>

            {/* SECTION 3: IMPACT (Desktop 300vh) */}
            <section className="hidden md:flex absolute top-[200vh] left-0 w-full h-screen z-10 flex-col items-center justify-center pointer-events-none text-white px-6 text-center">
                <h2 className="text-6xl md:text-9xl font-normal tracking-[0.2em] pl-[0.2em] mb-4 mix-blend-overlay text-primary/70 font-sans">
                    IMPACT
                </h2>
                <div className="text-center font-light tracking-widest text-sm md:text-base text-white/80 uppercase font-sans">
                    <p>Helping Businesses Go Global,</p>
                    <p>One pixel at a time</p>
                </div>
            </section>

            {/* Scroll progress meter */}
            <div
                ref={scrollProgressRef}
                className="hidden md:flex fixed bottom-12 right-12 z-50 items-center gap-4 text-white text-[10px] tracking-widest transition-all duration-700 pointer-events-none"
                style={{
                    opacity: isHeroActive ? 1 : 0,
                    transform: isHeroActive ? "translateY(0)" : "translateY(20px)",
                    visibility: isHeroActive ? "visible" : "hidden"
                }}
            >
                <div className="writing-vertical-rl transform rotate-180 opacity-40 font-bold tracking-[0.4em]">SCROLL</div>
                <div className="h-24 w-[1px] bg-white/10 relative overflow-hidden">
                    <div
                        className="absolute top-0 left-0 w-full bg-primary transition-all duration-100 ease-out"
                        style={{ height: `${scrollProgress * 100}%` }}
                    />
                </div>
                <div className="font-mono font-medium text-primary min-w-[80px] text-right tracking-[0.2em]">
                    {sectionTitles[currentSection] || sectionTitles[0]}
                </div>
            </div>
        </div>
    );
};
