"use client";

import React, { useEffect, useRef, useState } from "react";

export const HorizonHeroSection = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const stickyViewportRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const subtitleRef = useRef<HTMLDivElement>(null);

    const smoothCameraPos = useRef({ x: 0, y: 30, z: 100 });
    const isVisibleRef = useRef(true);

    const [scrollProgress, setScrollProgress] = useState(0);
    const [currentSection, setCurrentSection] = useState(0);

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

    // Initialize the 3D Three.js Cosmic Horizon on BOTH Mobile and Desktop
    useEffect(() => {
        let isCancelled = false;
        let cleanupFn: (() => void) | undefined;

        const startThree = async () => {
            if (!canvasRef.current || !stickyViewportRef.current || isCancelled) return;

            const isSmallScreen = window.innerWidth < 768;

            try {
                const [THREE, { gsap }] = await Promise.all([
                    import("three"),
                    import("gsap"),
                ]);

                if (isCancelled || !canvasRef.current || !stickyViewportRef.current) return;

                const getDimensions = () => {
                    const el = stickyViewportRef.current;
                    const width = el?.clientWidth || window.innerWidth;
                    const height = el?.clientHeight || window.innerHeight;
                    return { width, height, aspect: width / Math.max(height, 1) };
                };

                const getResponsiveFov = (aspect: number) => {
                    // Widen vertical FOV on portrait mobile screens so horizontal mountain peaks & nebula stay framed
                    return aspect < 1 ? Math.min(100, 75 + (1 - aspect) * 38) : 75;
                };

                const { width, height, aspect } = getDimensions();
                const { current: refs } = threeRefs;
                refs.stars = [];
                refs.mountains = [];
                refs.composer = null;

                refs.scene = new THREE.Scene();
                refs.scene.fog = new THREE.FogExp2(0x000000, 0.00025);

                refs.camera = new THREE.PerspectiveCamera(
                    getResponsiveFov(aspect),
                    aspect,
                    0.1,
                    20000
                );
                refs.camera.position.z = 100;
                refs.camera.position.y = 20;

                refs.renderer = new THREE.WebGLRenderer({
                    canvas: canvasRef.current,
                    antialias: !isSmallScreen,
                    alpha: true,
                    powerPreference: isSmallScreen ? "default" : "high-performance",
                });
                refs.renderer.setSize(width, height, false);
                refs.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmallScreen ? 1.5 : 1.75));
                refs.renderer.toneMapping = THREE.ACESFilmicToneMapping;
                refs.renderer.toneMappingExposure = isSmallScreen ? 0.85 : 0.55;

                // Use EffectComposer + UnrealBloomPass on desktop; direct render on mobile for rock-solid WebGL stability
                if (!isSmallScreen) {
                    try {
                        const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }] = await Promise.all([
                            import("three/examples/jsm/postprocessing/EffectComposer.js"),
                            import("three/examples/jsm/postprocessing/RenderPass.js"),
                            import("three/examples/jsm/postprocessing/UnrealBloomPass.js"),
                        ]);

                        if (!isCancelled) {
                            refs.composer = new EffectComposer(refs.renderer);
                            refs.composer.addPass(new RenderPass(refs.scene, refs.camera));
                            refs.composer.addPass(
                                new UnrealBloomPass(
                                    new THREE.Vector2(width, height),
                                    0.75,
                                    0.4,
                                    0.85
                                )
                            );
                        }
                    } catch {
                        refs.composer = null;
                    }
                }

                // 1. Star field
                const starCount = isSmallScreen ? 750 : 1500;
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

                        sizes[j] = Math.random() * 2 + 0.6;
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
                                    gl_PointSize = clamp(size * (150.0 / -mvPosition.z), 1.2, 6.0);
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
                const nebulaSegments = isSmallScreen ? 16 : 25;
                const nebulaGeometry = new THREE.PlaneGeometry(8000, 4000, nebulaSegments, nebulaSegments);
                const nebulaMaterial = new THREE.ShaderMaterial({
                    uniforms: {
                        time: { value: 0 },
                        color1: { value: new THREE.Color(0xc5a059) },
                        color2: { value: new THREE.Color(0xffe5b4) },
                        opacity: { value: isSmallScreen ? 0.38 : 0.3 }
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
                            gl_FragColor = vec4(color, max(alpha, 0.0));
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
                    const segments = isSmallScreen ? 30 : 40;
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
                const atmoSegs = isSmallScreen ? 16 : 24;
                const atmoGeometry = new THREE.SphereGeometry(600, atmoSegs, atmoSegs);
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
                            gl_FragColor = vec4(atmosphere, intensity * 0.3);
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

                    if (atmoMaterial.uniforms?.time) {
                        atmoMaterial.uniforms.time.value = time;
                    }

                    if (refs.camera && refs.targetCameraX !== undefined) {
                        const smoothingFactor = 0.06;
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
                        if (refs.nebula && refs.targetCameraZ !== undefined) {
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
                    } else if (refs.renderer && refs.scene && refs.camera) {
                        refs.renderer.render(refs.scene, refs.camera);
                    }
                };

                const observer = new IntersectionObserver(
                    ([entry]) => {
                        isVisibleRef.current = entry.isIntersecting;
                        if (entry.isIntersecting && !refs.animationId && !isCancelled) {
                            animate();
                        }
                    },
                    { threshold: 0.01 }
                );

                if (containerRef.current) {
                    observer.observe(containerRef.current);
                }

                animate();

                // Subtle GSAP entrance animations (keeping elements visible cleanly)
                if (titleRef.current) {
                    const titleChars = titleRef.current.querySelectorAll(".title-char");
                    gsap.from(titleChars, {
                        y: 45,
                        opacity: 0,
                        duration: 1.0,
                        stagger: 0.04,
                        ease: "power4.out"
                    });
                }

                if (subtitleRef.current) {
                    const subtitleLines = subtitleRef.current.querySelectorAll(".subtitle-line");
                    gsap.from(subtitleLines, {
                        y: 24,
                        opacity: 0,
                        duration: 0.85,
                        stagger: 0.15,
                        ease: "power3.out"
                    });
                }

                const handleResize = () => {
                    if (!refs.camera || !refs.renderer) return;
                    const dims = getDimensions();
                    refs.camera.fov = getResponsiveFov(dims.aspect);
                    refs.camera.aspect = dims.aspect;
                    refs.camera.updateProjectionMatrix();
                    refs.renderer.setSize(dims.width, dims.height, false);
                    refs.composer?.setSize?.(dims.width, dims.height);
                };

                window.addEventListener("resize", handleResize);

                cleanupFn = () => {
                    observer.disconnect();
                    window.removeEventListener("resize", handleResize);
                    if (refs.animationId) cancelAnimationFrame(refs.animationId);
                    refs.renderer?.dispose?.();
                };
            } catch (err) {
                console.warn("3D initialization fallback active:", err);
            }
        };

        const timer = setTimeout(startThree, 30);

        return () => {
            isCancelled = true;
            clearTimeout(timer);
            cleanupFn?.();
        };
    }, []);

    // Unified Scroll Progress & 3D Camera Trajectory on BOTH Mobile and Desktop
    useEffect(() => {
        const handleScroll = () => {
            const container = containerRef.current;
            if (!container) return;

            const rect = container.getBoundingClientRect();
            const viewportHeight = stickyViewportRef.current?.clientHeight || window.innerHeight;
            const scrollableDistance = Math.max(container.offsetHeight - viewportHeight, 1);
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
    }, [totalSections]);

    const splitTitle = (text: string) => {
        return text.split("").map((char, i) => (
            <span key={i} className="title-char inline-block">
                {char}
            </span>
        ));
    };

    const sectionTitles = ["VISION", "CRAFT", "IMPACT"];
    const isHeroActive = scrollProgress < 0.98;

    return (
        <div
            ref={containerRef}
            className="relative w-full h-[300svh] bg-black"
        >
            {/* Sticky Viewport 3D Canvas Container */}
            <div
                ref={stickyViewportRef}
                className="sticky top-0 left-0 w-full h-[100dvh] overflow-hidden pointer-events-none z-0"
            >
                {/* Ambient Golden Horizon Underlayer (instant paint before WebGL mounts) */}
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_62%,rgba(197,160,89,0.18)_0%,rgba(197,160,89,0.04)_45%,transparent_75%)]" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_40%_at_50%_15%,rgba(76,130,220,0.08)_0%,transparent_70%)]" />

                {/* 3D WebGL Canvas (Active on Mobile, Tablet & Desktop) */}
                <canvas
                    ref={canvasRef}
                    className="absolute inset-0 w-full h-full block"
                />
            </div>

            {/* SECTION 1: VISION */}
            <section className="absolute top-0 left-0 w-full h-[100svh] z-10 flex flex-col items-center justify-center pointer-events-none text-white overflow-hidden px-5 sm:px-6 text-center">
                <h1
                    ref={titleRef}
                    className="text-[clamp(2.75rem,13vw,8rem)] font-normal tracking-[0.18em] md:tracking-[0.2em] pl-[0.18em] md:pl-[0.2em] whitespace-nowrap mb-4 font-sans select-none bg-gradient-to-b from-white via-[#f3e3c2] to-primary/80 bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(197,160,89,0.28)]"
                >
                    {splitTitle("VISION")}
                </h1>

                <div
                    ref={subtitleRef}
                    className="text-center font-light tracking-[0.16em] md:tracking-widest text-xs sm:text-sm md:text-base text-white/75 uppercase font-sans max-w-md md:max-w-none leading-relaxed"
                >
                    <p className="subtitle-line block mb-1.5 md:mb-2">
                        Redefining Digital Landscapes,
                    </p>
                    <p className="subtitle-line block">
                        Crafting the future of your brand
                    </p>
                </div>
            </section>

            {/* SECTION 2: CRAFT */}
            <section className="absolute top-[100svh] left-0 w-full h-[100svh] z-10 flex flex-col items-center justify-center pointer-events-none text-white overflow-hidden px-5 sm:px-6 text-center">
                <h2 className="text-[clamp(2.75rem,13vw,8rem)] font-normal tracking-[0.18em] md:tracking-[0.2em] pl-[0.18em] md:pl-[0.2em] whitespace-nowrap mb-4 font-sans select-none bg-gradient-to-b from-white via-[#f3e3c2] to-primary/80 bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(197,160,89,0.28)]">
                    CRAFT
                </h2>
                <div className="text-center font-light tracking-[0.16em] md:tracking-widest text-xs sm:text-sm md:text-base text-white/80 uppercase font-sans max-w-md md:max-w-none leading-relaxed">
                    <p className="mb-1.5 md:mb-2">Design operations & Digital Excellence,</p>
                    <p>Forged with precision</p>
                </div>
            </section>

            {/* SECTION 3: IMPACT */}
            <section className="absolute top-[200svh] left-0 w-full h-[100svh] z-10 flex flex-col items-center justify-center pointer-events-none text-white overflow-hidden px-5 sm:px-6 text-center">
                <h2 className="text-[clamp(2.75rem,13vw,8rem)] font-normal tracking-[0.18em] md:tracking-[0.2em] pl-[0.18em] md:pl-[0.2em] whitespace-nowrap mb-4 font-sans select-none bg-gradient-to-b from-white via-[#f3e3c2] to-primary/80 bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(197,160,89,0.28)]">
                    IMPACT
                </h2>
                <div className="text-center font-light tracking-[0.16em] md:tracking-widest text-xs sm:text-sm md:text-base text-white/80 uppercase font-sans max-w-md md:max-w-none leading-relaxed">
                    <p className="mb-1.5 md:mb-2">Helping Businesses Go Global,</p>
                    <p>One pixel at a time</p>
                </div>
            </section>

            {/* Scroll progress meter */}
            <div
                className="flex fixed bottom-6 right-4 md:bottom-12 md:right-12 z-40 items-center gap-3 md:gap-4 text-white text-[9px] md:text-[10px] tracking-widest transition-all duration-700 pointer-events-none"
                style={{
                    opacity: isHeroActive ? 1 : 0,
                    transform: isHeroActive ? "translateY(0)" : "translateY(20px)",
                    visibility: isHeroActive ? "visible" : "hidden"
                }}
            >
                <div className="writing-vertical-rl transform rotate-180 opacity-40 font-bold tracking-[0.4em]">SCROLL</div>
                <div className="h-16 md:h-24 w-[1px] bg-white/10 relative overflow-hidden">
                    <div
                        className="absolute top-0 left-0 w-full bg-primary transition-all duration-100 ease-out"
                        style={{ height: `${scrollProgress * 100}%` }}
                    />
                </div>
                <div className="font-mono font-medium text-primary min-w-[54px] md:min-w-[80px] text-right tracking-[0.2em]">
                    {sectionTitles[currentSection] || sectionTitles[0]}
                </div>
            </div>
        </div>
    );
};
