import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * ============================================================================
 * WISH2027 — ULTRA-PREMIUM MOBILE-FIRST THREE.JS WEBGL 3D ENGINE
 * ============================================================================
 * - Metallic 3D Luxury Crystal Crown Gem + Dual Orbiting Gold Rings + Mini Orbs
 * - 3D Golden Starfield + Dynamic 3D Fireworks Bursts on every celebration
 * - Live Vibe Morphing (Gen-Z / Girls / Boys / Family)
 * - Touch / Pointer smooth 3D parallax
 * - Mobile-First Performance: pixelRatio capped at 1.5, graceful WebGL fallback
 */
const VIBE_3D_PALETTE = {
  genz: {
    primary: 0xd946ef,
    secondary: 0x22d3ee,
    gold: 0xfbbf24,
    light1: 0xe879f9,
    light2: 0x06b6d4,
  },
  girls: {
    primary: 0xf472b6,
    secondary: 0xfda4af,
    gold: 0xfef08a,
    light1: 0xf9a8d4,
    light2: 0xfde047,
  },
  boys: {
    primary: 0xf59e0b,
    secondary: 0x38bdf8,
    gold: 0xfacc15,
    light1: 0xfbbf24,
    light2: 0x0ea5e9,
  },
  royal: {
    primary: 0xf59e0b,
    secondary: 0xf43f5e,
    gold: 0xfde047,
    light1: 0xfbbf24,
    light2: 0xfb7185,
  },
};

export default function WebGL3DScene({ vibe = 'genz', burstTrigger = 0 }) {
  const mountRef = useRef(null);
  const stateRef = useRef({
    palette: VIBE_3D_PALETTE[vibe] || VIBE_3D_PALETTE.genz,
    triggerBurstFn: null,
    updateColorsFn: null,
  });

  useEffect(() => {
    const pal = VIBE_3D_PALETTE[vibe] || VIBE_3D_PALETTE.genz;
    stateRef.current.palette = pal;
    stateRef.current.updateColorsFn?.(pal);
  }, [vibe]);

  useEffect(() => {
    if (burstTrigger > 0) {
      stateRef.current.triggerBurstFn?.();
    }
  }, [burstTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      // Graceful fallback if WebGL is unavailable on very old browsers
      return undefined;
    }

    const isMobile = window.innerWidth < 768;
    const width = window.innerWidth;
    const height = window.innerHeight;

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 100);
    camera.position.set(0, 0.2, isMobile ? 8.2 : 7.0);

    const pal = stateRef.current.palette;

    // Luxury Studio 3-Point Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambientLight);

    const keyLight = new THREE.PointLight(pal.gold, 42, 35);
    keyLight.position.set(4, 5, 6);
    scene.add(keyLight);

    const accentLight1 = new THREE.PointLight(pal.light1, 35, 30);
    accentLight1.position.set(-5, 2.5, 4);
    scene.add(accentLight1);

    const accentLight2 = new THREE.PointLight(pal.light2, 30, 30);
    accentLight2.position.set(4, -4, 4);
    scene.add(accentLight2);

    // Center Luxury 3D Emblem Group (Positioned upper-center behind mobile hero)
    const centerpiece = new THREE.Group();
    centerpiece.position.set(0, isMobile ? 1.45 : 0.85, -1.6);
    scene.add(centerpiece);

    // 1. Metallic Faceted Royal Diamond Core
    const coreGeo = new THREE.OctahedronGeometry(0.95, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: pal.gold,
      emissive: pal.primary,
      emissiveIntensity: 0.25,
      metalness: 0.92,
      roughness: 0.16,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    centerpiece.add(coreMesh);

    // 2. Outer Crystal Wireframe Halo
    const wireGeo = new THREE.IcosahedronGeometry(1.38, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: pal.gold,
      wireframe: true,
      transparent: true,
      opacity: 0.24,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    centerpiece.add(wireMesh);

    // 3. Dual Orbiting Metallic Gold & Vibe Rings
    const ring1Geo = new THREE.TorusGeometry(2.05, 0.032, 14, 90);
    const ring1Mat = new THREE.MeshStandardMaterial({
      color: pal.gold,
      emissive: pal.gold,
      emissiveIntensity: 0.35,
      metalness: 0.95,
      roughness: 0.15,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI * 0.36;
    centerpiece.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(2.45, 0.022, 12, 90);
    const ring2Mat = new THREE.MeshStandardMaterial({
      color: pal.secondary,
      emissive: pal.primary,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.x = -Math.PI * 0.28;
    ring2.rotation.y = Math.PI * 0.22;
    centerpiece.add(ring2);

    // 4. Orbiting Mini Luminous Gems
    const orbitGroup = new THREE.Group();
    const gemGeo = new THREE.OctahedronGeometry(0.11, 0);
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: pal.gold,
      emissiveIntensity: 0.7,
      metalness: 0.9,
      roughness: 0.1,
    });
    const orbCount = isMobile ? 6 : 8;
    for (let i = 0; i < orbCount; i++) {
      const gem = new THREE.Mesh(gemGeo, gemMat);
      const a = (i / orbCount) * Math.PI * 2;
      gem.position.set(Math.cos(a) * 2.1, Math.sin(a * 2) * 0.45, Math.sin(a) * 2.1);
      orbitGroup.add(gem);
    }
    centerpiece.add(orbitGroup);

    // 5. Ambient 3D Floating Gold & Vibe Starfield
    const starCount = isMobile ? 260 : 480;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const colorChoices = [
      new THREE.Color(pal.gold),
      new THREE.Color(pal.primary),
      new THREE.Color(pal.secondary),
      new THREE.Color(0xffffff),
    ];

    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 20;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 18;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 14 - 3;
      const c = colorChoices[i % colorChoices.length];
      starColors[i * 3] = c.r;
      starColors[i * 3 + 1] = c.g;
      starColors[i * 3 + 2] = c.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

    const starMat = new THREE.PointsMaterial({
      size: isMobile ? 0.085 : 0.075,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // 6. Dynamic 3D Fireworks Celebration Burst System
    const burstCount = isMobile ? 110 : 180;
    const burstPositions = new Float32Array(burstCount * 3);
    const burstVelocities = new Float32Array(burstCount * 3);
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3));

    const burstMat = new THREE.PointsMaterial({
      color: pal.gold,
      size: 0.14,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const burstPoints = new THREE.Points(burstGeo, burstMat);
    scene.add(burstPoints);

    let burstLife = 0;

    const triggerBurst = () => {
      const originX = (Math.random() - 0.5) * 2.2;
      const originY = isMobile ? 1.4 : 0.9;
      for (let i = 0; i < burstCount; i++) {
        burstPositions[i * 3] = originX;
        burstPositions[i * 3 + 1] = originY;
        burstPositions[i * 3 + 2] = -0.8;

        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 0.04 + Math.random() * 0.12;
        burstVelocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
        burstVelocities[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
        burstVelocities[i * 3 + 2] = Math.cos(phi) * speed;
      }
      burstGeo.attributes.position.needsUpdate = true;
      burstMat.color.setHex(stateRef.current.palette.gold);
      burstMat.opacity = 1;
      burstLife = 1;
    };

    const updateColors = (nextPal) => {
      keyLight.color.setHex(nextPal.gold);
      accentLight1.color.setHex(nextPal.light1);
      accentLight2.color.setHex(nextPal.light2);
      coreMat.color.setHex(nextPal.gold);
      coreMat.emissive.setHex(nextPal.primary);
      wireMat.color.setHex(nextPal.gold);
      ring1Mat.color.setHex(nextPal.gold);
      ring1Mat.emissive.setHex(nextPal.gold);
      ring2Mat.color.setHex(nextPal.secondary);
      ring2Mat.emissive.setHex(nextPal.primary);
      gemMat.emissive.setHex(nextPal.gold);
    };

    stateRef.current.triggerBurstFn = triggerBurst;
    stateRef.current.updateColorsFn = updateColors;

    // Gentle Pointer & Touch Parallax
    let targetX = 0;
    let targetY = 0;
    const onPointerMove = (e) => {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      targetX = (clientX / window.innerWidth - 0.5) * 0.85;
      targetY = (clientY / window.innerHeight - 0.5) * 0.55;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onPointerMove, { passive: true });

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Subtle Auto Celebration Spark every 7.5s
    const autoSpark = setInterval(() => {
      if (!document.hidden && burstLife <= 0) triggerBurst();
    }, 7500);

    let animId;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Smooth camera parallax
      camera.position.x += (targetX - camera.position.x) * 0.04;
      camera.position.y += (-targetY + 0.2 - camera.position.y) * 0.04;
      camera.lookAt(0, 0.35, -1.6);

      // Centerpiece floating + royal rotation
      centerpiece.position.y = (isMobile ? 1.45 : 0.85) + Math.sin(t * 1.15) * 0.16;
      coreMesh.rotation.y = t * 0.55;
      coreMesh.rotation.x = Math.sin(t * 0.45) * 0.25;
      wireMesh.rotation.y = -t * 0.32;
      wireMesh.rotation.z = t * 0.2;

      ring1.rotation.z = t * 0.48;
      ring2.rotation.z = -t * 0.38;
      ring2.rotation.y = Math.PI * 0.22 + Math.sin(t * 0.5) * 0.25;
      orbitGroup.rotation.y = t * 0.65;

      // Ambient Starfield slow cosmic drift
      stars.rotation.y = t * 0.035;
      stars.rotation.x = Math.sin(t * 0.08) * 0.04;

      // Update 3D Fireworks Burst
      if (burstLife > 0) {
        burstLife -= 0.014;
        for (let i = 0; i < burstCount; i++) {
          burstPositions[i * 3] += burstVelocities[i * 3];
          burstPositions[i * 3 + 1] += burstVelocities[i * 3 + 1];
          burstPositions[i * 3 + 2] += burstVelocities[i * 3 + 2];
          burstVelocities[i * 3 + 1] -= 0.0014; // gentle gravity
        }
        burstGeo.attributes.position.needsUpdate = true;
        burstMat.opacity = Math.max(0, burstLife);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      clearInterval(autoSpark);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('resize', onResize);
      coreGeo.dispose();
      coreMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      gemGeo.dispose();
      gemMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      burstGeo.dispose();
      burstMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-90"
    />
  );
}
