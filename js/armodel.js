/* ═══════════════════════════════════════════════════════════════
   MockAR — 3D / AR Interviewer Module  (js/armodel.js)
   ═══════════════════════════════════════════════════════════════
   Architecture:
     • Builds a Three.js scene with a procedural humanoid avatar
       directly in the #avatar3d-container div.
     • Exposes window.ARModel.setSpeaking(bool) and
       window.ARModel.setListening(bool) so app.js can sync state.
     • An "View in AR" overlay button launches the hosted model-viewer
       page in a modal iframe when the user explicitly taps it.
     • All Three.js code is self-contained — no build step needed.
   ═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── Config ──────────────────────────────────────────────────── */
  const AR_PAGE_URL = 'https://dharshinisaravanan-2006.github.io/MockAR-InterviewStimulation/';
  const THREE_CDN   = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

  /* ── State ───────────────────────────────────────────────────── */
  let scene, camera, renderer, animFrameId;
  let headMesh, jawMesh, leftEye, rightEye, leftPupil, rightPupil;
  let neckBone, spineBone;
  let isSpeaking  = false;
  let isListening = false;
  let clock, speakTimer = 0, idleTimer = 0, blinkTimer = 0;
  let threeLoaded = false;

  /* ── Entry: called once on DOMContentLoaded ─────────────────── */
  function init() {
    const container = document.getElementById('avatar3d-container');
    if (!container) return;

    loadThree(() => {
      buildScene(container);
      hideLoader();
      startLoop();
      exposeAPI();
      injectARButton(container);
    });
  }

  /* ── Load Three.js from CDN ──────────────────────────────────── */
  function loadThree(cb) {
    if (window.THREE) { threeLoaded = true; cb(); return; }
    const s = document.createElement('script');
    s.src = THREE_CDN;
    s.onload  = () => { threeLoaded = true; cb(); };
    s.onerror = () => {
      // CDN failed — show fallback SVG avatar
      showFallback();
      hideLoader();
    };
    document.head.appendChild(s);
  }

  /* ── Build the Three.js scene ────────────────────────────────── */
  function buildScene(container) {
    const THREE = window.THREE;
    const W = container.clientWidth  || 380;
    const H = container.clientHeight || 420;

    /* Renderer */
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.id = 'ar-canvas';
    container.appendChild(renderer.domElement);

    /* Scene + fog */
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0D1117);
    scene.fog = new THREE.Fog(0x0D1117, 8, 22);

    /* Camera */
    camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 100);
    camera.position.set(0, 1.65, 3.2);
    camera.lookAt(0, 1.5, 0);

    /* Lights */
    const ambLight = new THREE.AmbientLight(0x2a3a5a, 1.2);
    scene.add(ambLight);

    const keyLight = new THREE.DirectionalLight(0x4A90E2, 2.0);
    keyLight.position.set(2, 5, 3);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(0x7E57C2, 1.2, 10);
    fillLight.position.set(-2, 2, 1);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0x4A90E2, 0.8, 8);
    rimLight.position.set(0, 3, -2);
    scene.add(rimLight);

    /* Floor reflection plane */
    const floorGeo  = new THREE.PlaneGeometry(6, 6);
    const floorMat  = new THREE.MeshStandardMaterial({ color:0x0a0f1a, roughness:0.9 });
    const floor     = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    /* ── Avatar group ─────────────────────────────────────────── */
    const avatarGroup = new THREE.Group();
    avatarGroup.position.set(0, 0, 0);
    scene.add(avatarGroup);

    /* Skin / suit material helpers */
    const skinMat = () => new THREE.MeshStandardMaterial({ color:0x8d6e63, roughness:0.6, metalness:0.05 });
    const suitMat = () => new THREE.MeshStandardMaterial({ color:0x1a237e, roughness:0.5, metalness:0.1 });
    const shirtMat= () => new THREE.MeshStandardMaterial({ color:0xeceff1, roughness:0.7 });
    const tieMat  = () => new THREE.MeshStandardMaterial({ color:0x4A90E2, roughness:0.4 });
    const eyeMat  = () => new THREE.MeshStandardMaterial({ color:0xffffff, roughness:0.2 });
    const pupilMat= () => new THREE.MeshStandardMaterial({ color:0x111827, roughness:0.1 });
    const irisMatF= () => new THREE.MeshStandardMaterial({ color:0x4A90E2, roughness:0.2 });
    const hairMat = () => new THREE.MeshStandardMaterial({ color:0x1a1a2e, roughness:0.8 });

    /* ── LEGS ─────────────────────────────────────────────────── */
    const legGeo  = new THREE.CylinderGeometry(0.09, 0.08, 0.75, 12);
    const leftLeg  = new THREE.Mesh(legGeo, suitMat()); leftLeg.position.set(-0.12, 0.38, 0); leftLeg.castShadow=true; avatarGroup.add(leftLeg);
    const rightLeg = new THREE.Mesh(legGeo, suitMat()); rightLeg.position.set( 0.12, 0.38, 0); rightLeg.castShadow=true; avatarGroup.add(rightLeg);

    /* Shoes */
    const shoeGeo = new THREE.BoxGeometry(0.13, 0.07, 0.22);
    const shoeMat = new THREE.MeshStandardMaterial({ color:0x111111, roughness:0.5 });
    const lShoe = new THREE.Mesh(shoeGeo, shoeMat); lShoe.position.set(-0.12, 0.035, 0.035); avatarGroup.add(lShoe);
    const rShoe = new THREE.Mesh(shoeGeo, shoeMat); rShoe.position.set( 0.12, 0.035, 0.035); avatarGroup.add(rShoe);

    /* ── TORSO ────────────────────────────────────────────────── */
    const torsoGeo = new THREE.CylinderGeometry(0.21, 0.18, 0.65, 16);
    const torso    = new THREE.Mesh(torsoGeo, suitMat()); torso.position.set(0, 1.1, 0); torso.castShadow=true; avatarGroup.add(torso);

    /* Shirt / collar */
    const shirtGeo = new THREE.BoxGeometry(0.18, 0.3, 0.22);
    const shirt    = new THREE.Mesh(shirtGeo, shirtMat()); shirt.position.set(0, 1.15, 0.16); avatarGroup.add(shirt);

    /* Tie */
    const tieGeo = new THREE.BoxGeometry(0.05, 0.28, 0.02);
    const tie    = new THREE.Mesh(tieGeo, tieMat()); tie.position.set(0, 1.12, 0.26); avatarGroup.add(tie);

    /* ── SPINE pivot (for idle sway) ─────────────────────────── */
    spineBone = new THREE.Group(); spineBone.position.set(0, 1.1, 0); scene.add(spineBone);

    /* ── SHOULDERS & ARMS ─────────────────────────────────────── */
    const shoulderGeo = new THREE.SphereGeometry(0.12, 12, 12);
    const lShoulder   = new THREE.Mesh(shoulderGeo, suitMat()); lShoulder.position.set(-0.32, 1.4, 0); avatarGroup.add(lShoulder);
    const rShoulder   = new THREE.Mesh(shoulderGeo, suitMat()); rShoulder.position.set( 0.32, 1.4, 0); avatarGroup.add(rShoulder);

    const upperArmGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.38, 12);
    const lUpperArm   = new THREE.Mesh(upperArmGeo, suitMat()); lUpperArm.position.set(-0.32, 1.21, 0); avatarGroup.add(lUpperArm);
    const rUpperArm   = new THREE.Mesh(upperArmGeo, suitMat()); rUpperArm.position.set( 0.32, 1.21, 0); avatarGroup.add(rUpperArm);

    const foreArmGeo  = new THREE.CylinderGeometry(0.065, 0.055, 0.35, 12);
    const lForeArm    = new THREE.Mesh(foreArmGeo, skinMat()); lForeArm.position.set(-0.32, 0.88, 0); avatarGroup.add(lForeArm);
    const rForeArm    = new THREE.Mesh(foreArmGeo, skinMat()); rForeArm.position.set( 0.32, 0.88, 0); avatarGroup.add(rForeArm);

    /* Hands */
    const handGeo = new THREE.SphereGeometry(0.07, 10, 10);
    const lHand   = new THREE.Mesh(handGeo, skinMat()); lHand.position.set(-0.32, 0.68, 0); avatarGroup.add(lHand);
    const rHand   = new THREE.Mesh(handGeo, skinMat()); rHand.position.set( 0.32, 0.68, 0); avatarGroup.add(rHand);

    /* ── NECK ─────────────────────────────────────────────────── */
    neckBone = new THREE.Group(); neckBone.position.set(0, 1.48, 0);
    const neckGeo  = new THREE.CylinderGeometry(0.08, 0.1, 0.18, 12);
    const neckMesh = new THREE.Mesh(neckGeo, skinMat()); neckMesh.position.set(0, 0.09, 0);
    neckBone.add(neckMesh);
    avatarGroup.add(neckBone);

    /* ── HEAD ─────────────────────────────────────────────────── */
    const headGroup = new THREE.Group(); headGroup.position.set(0, 1.78, 0);
    neckBone.add(headGroup);

    const headGeo  = new THREE.SphereGeometry(0.19, 24, 24);
    headMesh       = new THREE.Mesh(headGeo, skinMat()); headMesh.scale.set(1, 1.12, 0.95);
    headGroup.add(headMesh);

    /* Hair */
    const hairTopGeo = new THREE.SphereGeometry(0.195, 20, 20, 0, Math.PI*2, 0, Math.PI*0.55);
    const hairTop    = new THREE.Mesh(hairTopGeo, hairMat()); hairTop.position.set(0, 0.02, 0); hairTop.rotation.x = -0.1;
    headGroup.add(hairTop);

    /* Ears */
    const earGeo = new THREE.SphereGeometry(0.055, 10, 10);
    const lEar   = new THREE.Mesh(earGeo, skinMat()); lEar.position.set(-0.2, 0, 0); lEar.scale.set(0.5,0.7,0.5); headGroup.add(lEar);
    const rEar   = new THREE.Mesh(earGeo, skinMat()); rEar.position.set( 0.2, 0, 0); rEar.scale.set(0.5,0.7,0.5); headGroup.add(rEar);

    /* Eyes */
    const eyeGeo    = new THREE.SphereGeometry(0.036, 14, 14);
    const irisGeo   = new THREE.SphereGeometry(0.026, 12, 12);
    const pupilGeo  = new THREE.SphereGeometry(0.016, 10, 10);

    leftEye  = new THREE.Mesh(eyeGeo,   eyeMat());   leftEye.position.set(-0.07, 0.04, 0.17);   headGroup.add(leftEye);
    rightEye = new THREE.Mesh(eyeGeo,   eyeMat());   rightEye.position.set( 0.07, 0.04, 0.17);  headGroup.add(rightEye);

    const lIris = new THREE.Mesh(irisGeo, irisMatF()); lIris.position.set(-0.07, 0.04, 0.189); headGroup.add(lIris);
    const rIris = new THREE.Mesh(irisGeo, irisMatF()); rIris.position.set( 0.07, 0.04, 0.189); headGroup.add(rIris);

    leftPupil  = new THREE.Mesh(pupilGeo, pupilMat()); leftPupil.position.set(-0.07, 0.04, 0.196);  headGroup.add(leftPupil);
    rightPupil = new THREE.Mesh(pupilGeo, pupilMat()); rightPupil.position.set( 0.07, 0.04, 0.196); headGroup.add(rightPupil);

    /* Eyebrows */
    const browGeo = new THREE.BoxGeometry(0.065, 0.012, 0.008);
    const browMat = new THREE.MeshStandardMaterial({ color:0x1a1a2e });
    const lBrow   = new THREE.Mesh(browGeo, browMat); lBrow.position.set(-0.07, 0.1, 0.175); lBrow.rotation.z = 0.08; headGroup.add(lBrow);
    const rBrow   = new THREE.Mesh(browGeo, browMat); rBrow.position.set( 0.07, 0.1, 0.175); rBrow.rotation.z =-0.08; headGroup.add(rBrow);

    /* Nose */
    const noseGeo = new THREE.ConeGeometry(0.022, 0.05, 8);
    const nose    = new THREE.Mesh(noseGeo, skinMat()); nose.position.set(0, -0.01, 0.195); nose.rotation.x = Math.PI/2; headGroup.add(nose);

    /* Jaw / mouth group */
    jawMesh = new THREE.Group(); jawMesh.position.set(0, -0.07, 0.16);
    const lipTopGeo = new THREE.BoxGeometry(0.08, 0.018, 0.01);
    const lipBotGeo = new THREE.BoxGeometry(0.08, 0.018, 0.01);
    const lipMat    = new THREE.MeshStandardMaterial({ color:0x7b3f3f });
    const lipTop    = new THREE.Mesh(lipTopGeo, lipMat); lipTop.position.y =  0.009; jawMesh.add(lipTop);
    const lipBot    = new THREE.Mesh(lipBotGeo, lipMat); lipBot.position.y = -0.009; jawMesh.add(lipBot);
    headGroup.add(jawMesh);

    /* ── Glow ring behind head (AI aesthetic) ─────────────────── */
    const ringGeo  = new THREE.TorusGeometry(0.28, 0.008, 12, 60);
    const ringMat  = new THREE.MeshBasicMaterial({ color:0x4A90E2, transparent:true, opacity:0.55 });
    const glowRing = new THREE.Mesh(ringGeo, ringMat);
    glowRing.position.set(0, 0, -0.05); glowRing.rotation.y = Math.PI/8;
    headGroup.add(glowRing);

    /* ── Floating particle dots (AR aesthetic) ────────────────── */
    const particleGeo = new THREE.BufferGeometry();
    const pCount = 80;
    const pPos   = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i*3  ] = (Math.random() - 0.5) * 3.5;
      pPos[i*3+1] = Math.random() * 3.0;
      pPos[i*3+2] = (Math.random() - 0.5) * 2.0 - 0.5;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const particleMat = new THREE.PointsMaterial({ color:0x4A90E2, size:0.018, transparent:true, opacity:0.55 });
    const particles   = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    /* Store refs for animation */
    scene.userData = { avatarGroup, headGroup, glowRing, particles, lBrow, rBrow, lShoulder, rShoulder, lUpperArm, rUpperArm };

    /* Clock */
    clock = new THREE.Clock();

    /* Resize observer */
    const ro = new ResizeObserver(() => {
      const W2 = container.clientWidth, H2 = container.clientHeight;
      if (!W2 || !H2) return;
      camera.aspect = W2 / H2;
      camera.updateProjectionMatrix();
      renderer.setSize(W2, H2);
    });
    ro.observe(container);
  }

  /* ── Animation loop ──────────────────────────────────────────── */
  function startLoop() {
    function loop() {
      animFrameId = requestAnimationFrame(loop);
      const dt  = clock.getDelta();
      const now = clock.getElapsedTime();
      const ud  = scene.userData;

      /* ── Idle body sway ───────────────────────────────────────── */
      idleTimer += dt;
      if (ud.avatarGroup) {
        ud.avatarGroup.position.y = Math.sin(idleTimer * 0.55) * 0.006;
        ud.avatarGroup.rotation.y = Math.sin(idleTimer * 0.28) * 0.025;
      }

      /* ── Neckbone gentle nod ──────────────────────────────────── */
      if (neckBone) {
        neckBone.rotation.x = Math.sin(idleTimer * 0.4) * 0.018;
        neckBone.rotation.z = Math.sin(idleTimer * 0.22) * 0.012;
      }

      /* ── Arm subtle breathing ─────────────────────────────────── */
      if (ud.lShoulder) {
        ud.lShoulder.position.y = 1.4 + Math.sin(idleTimer * 0.6) * 0.008;
        ud.rShoulder.position.y = 1.4 + Math.sin(idleTimer * 0.6 + 0.3) * 0.008;
        ud.lUpperArm.rotation.z =  0.05 + Math.sin(idleTimer * 0.5) * 0.02;
        ud.rUpperArm.rotation.z = -0.05 - Math.sin(idleTimer * 0.5) * 0.02;
      }

      /* ── Blink ────────────────────────────────────────────────── */
      blinkTimer += dt;
      const blinkInterval = isListening ? 1.8 : 3.5;
      if (blinkTimer > blinkInterval) {
        blinkTimer = 0;
        doBlink();
      }

      /* ── Glow ring rotation ───────────────────────────────────── */
      if (ud.glowRing) {
        ud.glowRing.rotation.z += dt * (isSpeaking ? 1.4 : 0.35);
        ud.glowRing.material.opacity = isSpeaking
          ? 0.55 + Math.sin(now * 5) * 0.2
          : isListening ? 0.45 + Math.sin(now * 3) * 0.15 : 0.35;
        ud.glowRing.material.color.setHex(isListening ? 0x26C485 : 0x4A90E2);
      }

      /* ── Particles drift ──────────────────────────────────────── */
      if (ud.particles) {
        ud.particles.rotation.y += dt * 0.04;
        ud.particles.material.opacity = isSpeaking ? 0.7 : 0.4;
      }

      /* ── SPEAKING: jaw bounce ─────────────────────────────────── */
      if (isSpeaking && jawMesh) {
        speakTimer += dt;
        const jawAmp = 0.022 + Math.sin(speakTimer * 9.5) * 0.014 + Math.random() * 0.006;
        jawMesh.rotation.x = jawAmp;
        // Head micro-nod while speaking
        if (neckBone) neckBone.rotation.x = Math.sin(speakTimer * 4) * 0.03;
      } else if (jawMesh) {
        jawMesh.rotation.x *= 0.8; // smooth close
      }

      /* ── LISTENING: pupils widen ──────────────────────────────── */
      const pScale = isListening ? 1.4 : 1.0;
      if (leftPupil)  leftPupil.scale.setScalar(pScale);
      if (rightPupil) rightPupil.scale.setScalar(pScale);

      /* ── Eyebrows raise when speaking ────────────────────────── */
      if (ud.lBrow) {
        const browY = isSpeaking ? 0.115 + Math.sin(now * 3) * 0.012 : 0.1;
        ud.lBrow.position.y = browY;
        ud.rBrow.position.y = browY;
      }

      renderer.render(scene, camera);
    }
    loop();
  }

  /* ── Blink animation ─────────────────────────────────────────── */
  function doBlink() {
    if (!leftEye || !rightEye) return;
    let t = 0;
    const blinkLoop = () => {
      t += 0.08;
      const s = t < 0.5 ? 1 - t * 2 : (t - 0.5) * 2;
      const sy = Math.max(0.05, s);
      leftEye.scale.y  = sy;
      rightEye.scale.y = sy;
      if (t < 1.0) requestAnimationFrame(blinkLoop);
      else { leftEye.scale.y = 1; rightEye.scale.y = 1; }
    };
    blinkLoop();
  }

  /* ── Hide loader & show canvas ───────────────────────────────── */
  function hideLoader() {
    const loader = document.getElementById('avatar3d-loader');
    if (loader) { loader.style.opacity='0'; setTimeout(()=>loader.style.display='none',400); }
    const badge = document.getElementById('avatar-mode-badge');
    if (badge) { badge.textContent = '🤖 ARIA — AI Interviewer'; }
  }

  /* ── SVG fallback when CDN fails ─────────────────────────────── */
  function showFallback() {
    const main = document.getElementById('interviewer-panel');
    const fb   = document.getElementById('interviewer-video-fallback');
    if (main) main.style.display = 'none';
    if (fb)   fb.style.display   = 'flex';
  }

  /* ── AR overlay modal ────────────────────────────────────────── */
  function injectARButton(container) {
    const btn = document.createElement('button');
    btn.id = 'ar-launch-btn';
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h7"/><path d="M21.29 14.7a2.43 2.43 0 0 0-2.65-.52l-4.84 2a2.43 2.43 0 0 0-1.48 2.23v3.32a2.43 2.43 0 0 0 2.43 2.43c.35 0 .69-.07 1.02-.22l4.7-2.1a2.43 2.43 0 0 0 1.43-2.21v-3.32a2.43 2.43 0 0 0-.61-1.62Z"/></svg> View in AR`;
    btn.title = 'Open 3D model in AR view';
    container.appendChild(btn);
    btn.addEventListener('click', openARModal);
  }

  function openARModal() {
    // Remove any existing modal
    document.getElementById('ar-modal-overlay')?.remove();

    const overlay = document.createElement('div');
    overlay.id = 'ar-modal-overlay';
    overlay.innerHTML = `
      <div class="ar-modal">
        <div class="ar-modal-header">
          <span>🥽 AR Interviewer View</span>
          <button class="ar-modal-close" onclick="document.getElementById('ar-modal-overlay').remove()">✕</button>
        </div>
        <div class="ar-modal-body">
          <iframe
            id="ar-iframe"
            src="${AR_PAGE_URL}"
            allow="xr-spatial-tracking; camera; microphone; gyroscope; accelerometer"
            allowfullscreen
            loading="lazy"
            title="MockAR 3D Interviewer"
          ></iframe>
        </div>
        <div class="ar-modal-footer">
          Tap "View in AR" inside the frame to launch AR on your device.
          Requires a WebXR-compatible browser and ARCore / ARKit.
        </div>
      </div>
    `;
    overlay.addEventListener('click', e => { if(e.target===overlay) overlay.remove(); });
    document.body.appendChild(overlay);
  }

  /* ── Public API ──────────────────────────────────────────────── */
  function exposeAPI() {
    window.ARModel = {
      /**
       * setSpeaking(true)  — jaw animates, ring spins fast, head nods
       * setSpeaking(false) — jaw closes, ring slows
       */
      setSpeaking(val) {
        isSpeaking  = !!val;
        if (val) isListening = false;
        speakTimer  = 0;
        _updateBadge();
        _updateRings();
      },

      /**
       * setListening(true) — glow ring turns green, pupils widen
       * setListening(false) — reverts to idle blue
       */
      setListening(val) {
        isListening = !!val;
        if (val) isSpeaking = false;
        _updateBadge();
        _updateRings();
      },

      /** Force-stop all animation (navigate away) */
      dispose() {
        if (animFrameId) cancelAnimationFrame(animFrameId);
        if (renderer)    renderer.dispose();
      },
    };
  }

  function _updateBadge() {
    const badge = document.getElementById('avatar-mode-badge');
    if (!badge) return;
    if (isSpeaking)  { badge.textContent='🔵 ARIA is speaking...';  badge.className='avatar-mode-badge speaking'; }
    else if(isListening){ badge.textContent='🟢 Listening to you...'; badge.className='avatar-mode-badge listening'; }
    else               { badge.textContent='🤖 ARIA — AI Interviewer'; badge.className='avatar-mode-badge'; }
  }

  function _updateRings() {
    const rings = document.querySelectorAll('.ar-speak-ring');
    rings.forEach(r => {
      r.classList.remove('active-speak','active-listen');
      if (isSpeaking)  r.classList.add('active-speak');
      if (isListening) r.classList.add('active-listen');
    });
    const bars = document.querySelectorAll('.ar-listen-bar');
    bars.forEach(b => b.classList.toggle('active', isListening));
  }

  /* ── Bootstrap ───────────────────────────────────────────────── */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    // Called after DOMContentLoaded already fired
    setTimeout(init, 0);
  }

})();
