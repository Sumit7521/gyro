import * as THREE from "three";
import { DeviceOrientationControls } from "./DeviceOrientationControls";

export function initEngine(ROOMS) {
  let currentRoom = 0;

  // ─────────────────────────────────────────────
  // CURSOR
  // ─────────────────────────────────────────────
  const cursor = document.getElementById('cursor');
  const trail = document.getElementById('cursor-trail');
  let mx = 0, my = 0, tx = 0, ty = 0;

  const onMouseMove = e => {
    mx = e.clientX; my = e.clientY;
    if (cursor) {
      cursor.style.left = mx + 'px'; 
      cursor.style.top = my + 'px';
    }
  };
  document.addEventListener('mousemove', onMouseMove);

  let cursorAnimId;
  function animCursor() {
    tx += (mx - tx) * 0.12;
    ty += (my - ty) * 0.12;
    if (trail) {
      trail.style.left = tx + 'px'; 
      trail.style.top = ty + 'px';
    }
    cursorAnimId = requestAnimationFrame(animCursor);
  }
  animCursor();

  // ─────────────────────────────────────────────
  // THREE.JS SETUP
  // ─────────────────────────────────────────────
  const canvas = document.getElementById('three-canvas');
  if (!canvas) return () => {}; // Guard for SSR/unmounted
  
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 0, 0.001);

  let gyroControls = null;
  let isGyroActive = false;

  window.toggleGyroscope = function() {
    if (isGyroActive) {
      isGyroActive = false;
      const btn = document.getElementById('gyro-btn');
      if (btn) btn.classList.remove('gyro-active');
      
      if (gyroControls) { 
        gyroControls.disconnect(); 
        gyroControls = null; 
      }
      
      const vector = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const targetPhi = Math.acos(vector.y);
      const targetTheta = Math.atan2(vector.z, vector.x);
      
      // We must sync the rotLon/rotLat engine variables back with the actual physical camera rotation
      targetLat = 90 - THREE.MathUtils.radToDeg(targetPhi);
      targetLon = THREE.MathUtils.radToDeg(targetTheta);
      rotLat = targetLat;
      rotLon = targetLon;
      return;
    }

    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(permissionState => {
        if (permissionState === 'granted') {
          gyroControls = new DeviceOrientationControls(camera);
          isGyroActive = true;
          const btn = document.getElementById('gyro-btn');
          if (btn) btn.classList.add('gyro-active');
        } else {
          alert("Gyroscope permission denied.");
        }
      }).catch(console.error);
    } else {
      gyroControls = new DeviceOrientationControls(camera);
      isGyroActive = true;
      const btn = document.getElementById('gyro-btn');
      if (btn) btn.classList.add('gyro-active');
    }
  };

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  // ─────────────────────────────────────────────
  // PROCEDURAL 360° ENVIRONMENT
  // ─────────────────────────────────────────────
  function buildRoomTexture(room) {
    const W = 2048, H = 1024;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');

    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, room.skyTop);
    skyGrad.addColorStop(0.45, room.skyMid);
    skyGrad.addColorStop(1, room.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    const floorY = H * 0.62;
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, H);
    floorGrad.addColorStop(0, '#1c1612');
    floorGrad.addColorStop(1, '#0a0906');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, W, H - floorY);

    ctx.save();
    ctx.globalAlpha = 0.12;
    const refGrad = ctx.createLinearGradient(0, floorY, 0, floorY + 60);
    refGrad.addColorStop(0, '#c4a96b');
    refGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = refGrad;
    ctx.fillRect(0, floorY, W, 60);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.strokeStyle = '#c4a96b';
    ctx.lineWidth = 0.5;
    const tileW = W / 16, tileH = (H - floorY) / 6;
    for (let i = 0; i <= 16; i++) {
      ctx.beginPath(); ctx.moveTo(i * tileW, floorY); ctx.lineTo(i * tileW, H); ctx.stroke();
    }
    for (let j = 0; j <= 6; j++) {
      ctx.beginPath(); ctx.moveTo(0, floorY + j * tileH); ctx.lineTo(W, floorY + j * tileH); ctx.stroke();
    }
    ctx.restore();

    const wallH = H * 0.52;
    const wallGrad = ctx.createLinearGradient(0, H * 0.08, 0, floorY);
    wallGrad.addColorStop(0, 'rgba(45,40,32,0.0)');
    wallGrad.addColorStop(0.5, 'rgba(45,40,32,0.7)');
    wallGrad.addColorStop(1, 'rgba(30,26,20,0.9)');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, H * 0.08, W, wallH);

    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = '#b8a070';
    ctx.lineWidth = 1;
    const panelW = W / 8;
    for (let p = 0; p < 8; p++) {
      const px = p * panelW;
      const py = H * 0.12;
      const ph = H * 0.45;
      ctx.strokeRect(px + 12, py + 8, panelW - 24, ph - 16);
      ctx.strokeRect(px + 20, py + 20, panelW - 40, ph * 0.38);
      ctx.strokeRect(px + 20, py + ph * 0.45, panelW - 40, ph * 0.38);
    }
    ctx.restore();

    if (room.id === 'atrium') {
      ctx.save();
      ctx.globalAlpha = 0.22;
      const slW = W * 0.5, slH = H * 0.14;
      const slX = (W - slW) / 2, slY = H * 0.01;
      const slGrad = ctx.createRadialGradient(W / 2, slY + slH / 2, 0, W / 2, slY + slH / 2, slW / 2);
      slGrad.addColorStop(0, '#ffe8cc');
      slGrad.addColorStop(0.5, '#c4a96b');
      slGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = slGrad;
      ctx.fillRect(slX, slY, slW, slH);

      ctx.strokeStyle = '#c4a96b';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.4;
      for (let gi = 0; gi < 8; gi++) {
        ctx.beginPath();
        ctx.moveTo(slX + gi * (slW / 8), slY);
        ctx.lineTo(slX + gi * (slW / 8), slY + slH);
        ctx.stroke();
      }
      for (let gj = 0; gj < 4; gj++) {
        ctx.beginPath();
        ctx.moveTo(slX, slY + gj * (slH / 4));
        ctx.lineTo(slX + slW, slY + gj * (slH / 4));
        ctx.stroke();
      }
      ctx.restore();
    }

    if (room.id === 'lounge' || room.id === 'boardroom') {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#080c14';
      const buildings = [
        [0, 0.3, 0.08, 0.32], [0.07, 0.22, 0.06, 0.4], [0.12, 0.28, 0.05, 0.34],
        [0.18, 0.18, 0.07, 0.44], [0.24, 0.25, 0.04, 0.37], [0.27, 0.15, 0.05, 0.47],
        [0.31, 0.22, 0.06, 0.40], [0.36, 0.12, 0.04, 0.50], [0.39, 0.20, 0.07, 0.42],
        [0.45, 0.17, 0.05, 0.45], [0.49, 0.26, 0.06, 0.36], [0.54, 0.14, 0.04, 0.48],
        [0.57, 0.22, 0.07, 0.40], [0.63, 0.19, 0.05, 0.43], [0.67, 0.10, 0.04, 0.52],
        [0.70, 0.24, 0.06, 0.38], [0.75, 0.20, 0.05, 0.42], [0.79, 0.30, 0.07, 0.32],
        [0.85, 0.16, 0.05, 0.46], [0.89, 0.23, 0.06, 0.39], [0.94, 0.28, 0.06, 0.34],
      ];
      buildings.forEach(([bx, top, bw, h]) => {
        ctx.fillRect(bx * W, top * H * 0.55, bw * W, h * H * 0.55);
      });
      ctx.globalAlpha = 0.6;
      buildings.forEach(([bx, top, bw, h]) => {
        for (let wr = 0; wr < 8; wr++) {
          for (let wc = 0; wc < 3; wc++) {
            if (Math.random() > 0.45) {
              ctx.fillStyle = Math.random() > 0.3 ? '#ffe8a0' : '#a0c4ff';
              ctx.fillRect(
                bx * W + wc * (bw * W / 3) + 2,
                top * H * 0.55 + wr * 12 + 4,
                bw * W / 3 - 4, 7
              );
            }
          }
        }
      });
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = 0.05;
    for (let s = 0; s < 4; s++) {
      const sx = W * (0.15 + s * 0.22);
      const shGrad = ctx.createLinearGradient(sx - 40, 0, sx + 40, H * 0.6);
      shGrad.addColorStop(0, '#ffe8cc');
      shGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.moveTo(sx - 20, 0);
      ctx.lineTo(sx + 20, 0);
      ctx.lineTo(sx + 80, H * 0.6);
      ctx.lineTo(sx - 80, H * 0.6);
      ctx.fill();
    }
    ctx.restore();

    const grainData = ctx.getImageData(0, 0, W, H);
    const d = grainData.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = (Math.random() * 40) | 0;
      d[i] = Math.min(255, d[i] + g);
      d[i + 1] = Math.min(255, d[i + 1] + g);
      d[i + 2] = Math.min(255, d[i + 2] + g);
    }
    ctx.putImageData(grainData, 0, 0);

    return new THREE.CanvasTexture(cv);
  }

  // ─────────────────────────────────────────────
  // SPHERE MESH
  // ─────────────────────────────────────────────
  let sphere;
  const sphereGeo = new THREE.SphereGeometry(500, 64, 32);
  sphereGeo.scale(-1, 1, 1);

  const texLoader = new THREE.TextureLoader();

  function applySphereTexture(tex) {
    if (sphere) {
      if (sphere.material.map) sphere.material.map.dispose();
      sphere.material.map = tex;
      sphere.material.needsUpdate = true;
    } else {
      sphere = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ map: tex }));
      scene.add(sphere);
    }
  }

  function buildSphere(room, onReady) {
    if (room.image) {
      texLoader.load(
        room.image,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          applySphereTexture(tex);
          if (onReady) onReady();
        },
        undefined,
        (err) => {
          console.warn('Could not load 360° image "' + room.image + '", falling back to procedural texture.', err);
          applySphereTexture(buildRoomTexture(room));
          if (onReady) onReady();
        }
      );
    } else {
      applySphereTexture(buildRoomTexture(room));
      if (onReady) onReady();
    }
  }

  // ─────────────────────────────────────────────
  // PARTICLES
  // ─────────────────────────────────────────────
  const particleCount = 120;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const r = 8 + Math.random() * 12;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    pPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    pPos[i * 3 + 2] = r * Math.cos(phi);
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ color: 0xc4a96b, size: 0.12, transparent: true, opacity: 0.3 });
  const particles = new THREE.Points(pGeo, pMat);
  scene.add(particles);

  // ─────────────────────────────────────────────
  // ORBIT CONTROLS
  // ─────────────────────────────────────────────
  let isDragging = false;
  let prevX = 0, prevY = 0;
  let rotLon = 0, rotLat = 0;
  let targetLon = 0, targetLat = 0;
  let fov = 75, targetFov = 75;
  const MAX_LAT = 85, MIN_LAT = -85;

  const onMouseDown = e => {
    isDragging = true;
    prevX = e.clientX; prevY = e.clientY;
    if (cursor) cursor.classList.add('dragging');
    const hint = document.getElementById('controls-hint');
    if (hint) hint.classList.add('faded');
  };
  canvas.addEventListener('mousedown', onMouseDown);

  const onMouseUp = () => { 
    isDragging = false; 
    if (cursor) cursor.classList.remove('dragging'); 
  };
  document.addEventListener('mouseup', onMouseUp);

  const onCanvasMouseMove = e => {
    if (!isDragging) return;
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    targetLon -= dx * 0.18;
    targetLat += dy * 0.18;
    targetLat = Math.max(MIN_LAT, Math.min(MAX_LAT, targetLat));
    prevX = e.clientX; prevY = e.clientY;
  };
  document.addEventListener('mousemove', onCanvasMouseMove);

  const onWheel = e => {
    targetFov += e.deltaY * 0.04;
    targetFov = Math.max(30, Math.min(100, targetFov));
    e.preventDefault();
  };
  canvas.addEventListener('wheel', onWheel, { passive: false });

  let touchStartX = 0, touchStartY = 0;
  const onTouchStart = e => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  };
  canvas.addEventListener('touchstart', onTouchStart);

  const onTouchMove = e => {
    const dx = e.touches[0].clientX - touchStartX;
    const dy = e.touches[0].clientY - touchStartY;
    targetLon -= dx * 0.25;
    targetLat += dy * 0.25;
    targetLat = Math.max(MIN_LAT, Math.min(MAX_LAT, targetLat));
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    e.preventDefault();
  };
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });

  // Buttons
  const btnZoomIn = document.getElementById('zoom-in');
  const btnZoomOut = document.getElementById('zoom-out');
  const onZoomIn = () => { targetFov = Math.max(30, targetFov - 10); };
  const onZoomOut = () => { targetFov = Math.min(100, targetFov + 10); };
  if (btnZoomIn) btnZoomIn.addEventListener('click', onZoomIn);
  if (btnZoomOut) btnZoomOut.addEventListener('click', onZoomOut);

  function updateCamera() {
    rotLon += (targetLon - rotLon) * 0.06;
    rotLat += (targetLat - rotLat) * 0.06;
    fov += (targetFov - fov) * 0.08;
    camera.fov = fov;
    camera.updateProjectionMatrix();

    const phi = THREE.MathUtils.degToRad(90 - rotLat);
    const theta = THREE.MathUtils.degToRad(rotLon);
    camera.lookAt(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta)
    );
  }

  function thetaPhiToWorld(theta, phi) {
    return new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta)
    );
  }

  function worldToScreen(pos) {
    const v = pos.clone().project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-(v.y * 0.5) + 0.5) * window.innerHeight,
      behind: v.z > 1
    };
  }

  const hotspotEls = [];
  function buildHotspots(room) {
    hotspotEls.forEach(el => el.remove());
    hotspotEls.length = 0;

    const uiContainer = document.getElementById('ui-interactive'); // Target div inside UI wrapper
    if (!uiContainer) return;

    room.hotspots.forEach(hs => {
      const el = document.createElement('div');
      el.className = 'hotspot';
      el.innerHTML = `
    <div class="hotspot-ring"></div>
    <div class="hotspot-dot"></div>
    <div class="hotspot-label">${hs.label}</div>
  `;
      el.style.display = 'none';
      uiContainer.appendChild(el);
      hotspotEls.push(el);

      el.addEventListener('mouseenter', () => {
        const tt = document.getElementById('tooltip');
        const ttTitle = document.getElementById('tooltip-title');
        const ttText = document.getElementById('tooltip-text');
        if (tt && ttTitle && ttText) {
          ttTitle.textContent = hs.title;
          ttText.textContent = hs.text;
          const rect = el.getBoundingClientRect();
          tt.style.left = (rect.left + 40) + 'px';
          tt.style.top = (rect.top - 60) + 'px';
          tt.classList.add('visible');
        }
      });
      el.addEventListener('mouseleave', () => {
        const tt = document.getElementById('tooltip');
        if (tt) tt.classList.remove('visible');
      });
    });
  }

  function updateHotspots(room) {
    room.hotspots.forEach((hs, i) => {
      const worldPos = thetaPhiToWorld(hs.theta, hs.phi);
      const s = worldToScreen(worldPos);
      const el = hotspotEls[i];
      if (!el) return;
      if (s.behind) {
        el.style.display = 'none';
      } else {
        el.style.display = 'block';
        el.style.left = s.x + 'px';
        el.style.top = s.y + 'px';
      }
    });
  }

  // Room Nav
  const navEl = document.getElementById('room-nav');
  if (navEl) {
    // Clear out standard active states first just in case
    navEl.querySelectorAll('.dot').forEach(el => el.remove());
    ROOMS.forEach((r, i) => {
      const dot = document.createElement('div');
      dot.className = 'dot' + (i === 0 ? ' active' : '');
      dot.title = r.title;
      dot.addEventListener('click', () => switchRoom(i));
      navEl.appendChild(dot);
    });
  }

  let isSwitching = false;
  function switchRoom(idx) {
    if (idx === currentRoom || isSwitching) return;
    isSwitching = true;
    const overlay = document.getElementById('transition-overlay');
    if (overlay) overlay.classList.add('active');
    setTimeout(() => {
      currentRoom = idx;
      const room = ROOMS[idx];
      buildHotspots(room);
      updateRoomUI(room);
      updateNavDots();
      targetLon += 30;
      buildSphere(room, () => {
        if (overlay) overlay.classList.remove('active');
        isSwitching = false;
      });
    }, 500);
  }

  function updateRoomUI(room) {
    const labelEl = document.getElementById('room-label');
    const titleEl = document.getElementById('room-title');
    const descEl = document.getElementById('room-desc');
    const pTitleEl = document.getElementById('panel-title');
    const pBodyEl = document.getElementById('panel-body');
    const specsEl = document.getElementById('panel-specs');

    if (labelEl) labelEl.textContent = room.label;
    if (titleEl && descEl) {
      titleEl.style.opacity = 0; titleEl.style.transform = 'translateY(8px)';
      descEl.style.opacity = 0;
      setTimeout(() => {
        titleEl.textContent = room.title;
        descEl.textContent = room.desc;
        titleEl.style.opacity = 1; titleEl.style.transform = 'translateY(0)';
        descEl.style.opacity = 1;
      }, 80);
    }

    if (pTitleEl) pTitleEl.textContent = room.title;
    if (pBodyEl) pBodyEl.textContent = room.panelBody;
    if (specsEl) {
      specsEl.innerHTML = room.specs.map(s =>
        `<div class="spec-row"><span class="spec-key">${s.key}</span><span class="spec-val">${s.val}</span></div>`
      ).join('');
    }
  }

  function updateNavDots() {
    if (navEl) {
      navEl.querySelectorAll('.dot').forEach((d, i) => {
        d.classList.toggle('active', i === currentRoom);
      });
    }
  }

  const btnInfo = document.getElementById('btn-info');
  const panelClose = document.getElementById('panel-close');
  const btnSchedule = document.getElementById('btn-schedule');
  const sidePanel = document.getElementById('side-panel');
  
  const onBtnInfo = () => { if (sidePanel) sidePanel.classList.toggle('open'); };
  const onPanelClose = () => { if (sidePanel) sidePanel.classList.remove('open'); };
  const onBtnSchedule = () => alert('Booking flow would open here.');
  
  if (btnInfo) btnInfo.addEventListener('click', onBtnInfo);
  if (panelClose) panelClose.addEventListener('click', onPanelClose);
  if (btnSchedule) btnSchedule.addEventListener('click', onBtnSchedule);

  let autoRotate = false;
  let autoRotateSpeed = 0.04;
  canvas.addEventListener('mousedown', () => { autoRotate = false; });

  let lastTime = performance.now();
  let animId;
  function animate() {
    animId = requestAnimationFrame(animate);
    const now = performance.now();
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    
    if (autoRotate && !isGyroActive) targetLon -= autoRotateSpeed;
    particles.rotation.y += dt * 0.01;
    particles.rotation.x += dt * 0.005;
    
    if (isGyroActive && gyroControls) {
      gyroControls.update();
    } else {
      updateCamera();
    }
    
    updateHotspots(ROOMS[currentRoom]);
    renderer.render(scene, camera);
  }

  (function init() {
    updateRoomUI(ROOMS[0]);
    setTimeout(() => {
      buildSphere(ROOMS[0], () => {
        const loader = document.getElementById('loader');
        if (loader) loader.classList.add('hidden');
        buildHotspots(ROOMS[0]);
        animate();
        setTimeout(() => {
          const hint = document.getElementById('controls-hint');
          if (hint) hint.classList.add('faded');
        }, 5000);
      });
    }, 800);
  })();

  return () => {
    // Cleanup
    cancelAnimationFrame(animId);
    cancelAnimationFrame(cursorAnimId);
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
    document.removeEventListener('mousemove', onCanvasMouseMove);
    window.removeEventListener('resize', onResize);
    
    if (btnInfo) btnInfo.removeEventListener('click', onBtnInfo);
    if (panelClose) panelClose.removeEventListener('click', onPanelClose);
    if (btnSchedule) btnSchedule.removeEventListener('click', onBtnSchedule);
    
    if (navEl) navEl.innerHTML = '<div class="nav-label">Spaces</div>'; // Reset to prevent doubling

    if (renderer) renderer.dispose();
    if (sphere) {
      if (sphere.geometry) sphere.geometry.dispose();
      if (sphere.material) {
        if (sphere.material.map) sphere.material.map.dispose();
        sphere.material.dispose();
      }
    }
    
    if (gyroControls) gyroControls.dispose();
    delete window.enableGyroscope;
  };
}
