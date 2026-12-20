/* HAREEF live 3D player: the realistic human (assets/human/player.glb, MPFB2/MakeHuman CC0, CMU motion capture) on a
 * lit turntable, with his kit and his hair. Runs in the app's WebView (phone) or a sandboxed iframe (web preview).
 * Packed by pack_look.mjs with three.js r170 (MIT) as window.THREE / window.GLTFLoader / window.RoomEnvironment.
 * Plain ES2017, no template literals (the page is embedded in a TS string). Exposes window.HareefLook.
 *
 * What it does
 *  - Studio light per look. Night: near-black, a soft key and light from the edges (two back rims plus a fresnel rim
 *    term in every material, brightest on the sides). Pearl: paper backdrop, soft key, a petrol rim and a gold rim.
 *    One shadow-casting light only (the key), for the contact shadow on the floor.
 *  - Idle by default (first 4.7 s of the clip, ping-pong, root pinned), a celebration on tap, one-finger turntable
 *    with inertia, a small turn when the kit changes and a nod when the hair changes.
 *  - Kits: the default kit texture keeps the fabric shading; the colours come from the template mask
 *    (R base, G secondary, B trim) and the kit's colours, swept in from the boots up with a thin line of light.
 *  - Hair: one style at a time; cap first (vertex-colour alpha edge), cards in two passes (alpha-tested with depth,
 *    then the soft fringe blended without depth writes). Secondary motion: a short chain per card (chainStep: root on
 *    the skinned scalp, springs, inertia, gravity, the skull and the face as spheres), bent in the vertex shader from a
 *    float texture; curls bounce lock by lock, wavy swings, curly_top springs, fade_crop and buzz stay still.
 *    (hairMode 'spring': the first version, one damped spring for the whole cut, kept to compare.)
 *    fade_crop keeps only its top cards, soft (HAIR_TRIM): the cap's stubble carries the fade.
 *    His cut and hair colour: his pick (setHairPick, setHairColor), else what his card photo suggests (hair_core.js,
 *    measured in setFace from the photo engine's hair mask), else the fade in black. A colour is the hair's albedo on
 *    the cards' and cap's material colour; their grey textures keep the root-to-tip and strand variation (any mesh).
 *  - Eyes: the GLB's corneas are exported opaque black; they are split off and drawn clear (splitCornea).
 *  - Hair and face framing: the camera at his eye level, and he turns his head to it.
 *  - His skin tone: one of eight swatches (tone_core.js), measured on his card photo or picked by him (setTone); the
 *    default (no photo, no pick) is the Egyptian median. The whole skin takes it, painted once (face_core.js).
 *  - His face from his card photo: face_core.js, through setFace.
 */
(function () {
  'use strict';
  var T = window.THREE;
  var DEG = Math.PI / 180;

  /* ---- looks ---------------------------------------------------------------------------------------------------- */
  var LOOKS = {
    night: {
      css: 'radial-gradient(130% 62% at 50% 30%, #161A16 0%, #0E110E 46%, #0B0D0B 70%, #070807 100%)',
      exposure: 1.0, env: 0.34,
      hemi: ['#C9D2CC', '#0B0D0B', 0.12],
      key: ['#FFF1E4', 1.12, [-1.4, 3.0, 3.2]],
      // fill: enough that the side of his face turned from the key is not lost (three-quarter views); the back lights
      // and the skin's rim a little softer than before: they lit the edge of the ear as a white line
      fill: ['#B9C6BF', 0.45, [2.4, 1.4, 2.2]],
      rimL: ['#EEF4FF', 3.6, [-2.6, 2.4, -2.6]],
      rimR: ['#DDF7E4', 3.3, [2.8, 2.0, -2.4]],
      fresL: ['#E4ECF5', 1.25], fresR: ['#C4F0D0', 1.1], fresPow: 2.8, skinRim: 0.6,
      shadow: 0.62, pool: ['#FFFFFF', 0.06], band: '#E9FFE9',
    },
    pearl: {
      css: 'radial-gradient(130% 64% at 50% 30%, #FFFFFF 0%, #F7F5F0 40%, #F0EDE6 70%, #E6E1D7 100%)',
      exposure: 1.0, env: 0.75,
      hemi: ['#FFFFFF', '#D9D2C4', 0.55],
      key: ['#FFF7EE', 1.9, [-1.8, 3.4, 3.2]],
      fill: ['#F3EFE8', 0.45, [2.6, 1.6, 2.6]],
      rimL: ['#E6EFEC', 1.4, [-3.0, 2.4, -3.0]],
      rimR: ['#F4DFB4', 2.2, [3.0, 2.4, -2.8]],
      fresL: ['#2F7F76', 0.55], fresR: ['#E3C27F', 0.6], fresPow: 3.0, skinRim: 1,
      shadow: 0.24, pool: ['#5B4A2E', 0.07], band: '#FFF3D6',
    },
  };

  /* hair motion per style: stiffness k (1/s^2), damping ratio z, amplitude, longest lag (m) */
  var HAIR = {
    buzz: { k: 0, z: 1, amp: 0, max: 0 },
    slick_back: { k: 190, z: 0.75, amp: 0.22, max: 0.006 },
    fade_crop: { k: 120, z: 0.62, amp: 0.4, max: 0.01 },
    curly_top: { k: 70, z: 0.34, amp: 0.85, max: 0.022 },
    medium_curls: { k: 58, z: 0.32, amp: 1.0, max: 0.028 },
    wavy_medium: { k: 46, z: 0.46, amp: 1.0, max: 0.03 },
  };

  /** The mocap "wait" clip wanders (checks his wrist at 1 s, steps sideways at 3 s), so the idle holds its calm first
   *  frame and a procedural layer breathes and looks around on top of it (proceduralIdle). */
  var IDLE_START = 0, IDLE_FRAMES = [0, 30];
  var S = {
    ready: false, look: 'night', yaw: -22 * DEG, yawVel: 0, drag: null, offset: 0,
    framing: 'body', frame: { top: 0.1, bottom: 0.62 }, cam: null, hair: null, kit: null,
    flourish: null, nod: null, masks: {}, maskWaiters: {}, still: false, paused: false,
    fps: { n: 0, t: 0, value: 0 }, onEvent: function () {},
  };
  var U = {
    rimL: { value: new T.Color() }, rimR: { value: new T.Color() }, rimPow: { value: 3 },
    rimDirL: { value: new T.Vector3(-0.82, 0.32, -0.2).normalize() }, rimDirR: { value: new T.Vector3(0.82, 0.3, -0.2).normalize() },
    sway: { value: new T.Vector3() }, band: { value: new T.Color() },
  };

  /* ---- setup ---------------------------------------------------------------------------------------------------- */
  function init(canvas) {
    var r = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance', premultipliedAlpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    S.renderer = r;
    S.canvas = canvas;

    var scene = new T.Scene();
    S.scene = scene;
    var pmrem = new T.PMREMGenerator(r);
    S.envRT = pmrem.fromScene(new window.RoomEnvironment(), 0.04);
    scene.environment = S.envRT.texture;
    pmrem.dispose();

    S.camera = new T.PerspectiveCamera(22, 1, 0.1, 60);
    S.cam = { dist: 6.4, y: 0.93, x: 0, tDist: 6.4, tY: 0.93, tX: 0, vDist: 0, vY: 0, vX: 0, shift: -0.3, tShift: -0.3, vShift: 0 };

    S.hemi = new T.HemisphereLight(0xffffff, 0x000000, 0.2);
    S.key = new T.DirectionalLight(0xffffff, 1);
    S.key.castShadow = true;
    S.key.shadow.mapSize.set(1024, 1024);
    var sc = S.key.shadow.camera;
    sc.left = -1.3; sc.right = 1.3; sc.top = 2.3; sc.bottom = -0.6; sc.near = 0.5; sc.far = 12;
    S.key.shadow.bias = -0.0004;
    S.key.shadow.normalBias = 0.025;
    S.fill = new T.DirectionalLight(0xffffff, 0.2);
    S.rimLight = new T.DirectionalLight(0xffffff, 1);
    S.rimLight2 = new T.DirectionalLight(0xffffff, 1);
    [S.hemi, S.key, S.fill, S.rimLight, S.rimLight2].forEach(function (l) { scene.add(l); });
    S.key.target.position.set(0, 0.9, 0); scene.add(S.key.target);
    [S.fill, S.rimLight, S.rimLight2].forEach(function (l) { l.target.position.set(0, 1.1, 0); scene.add(l.target); });

    // floor: the key's contact shadow and a soft pool under the boots
    S.floor = new T.Mesh(new T.PlaneGeometry(8, 8), new T.ShadowMaterial({ opacity: 0.5, transparent: true, depthWrite: false }));
    S.floor.rotation.x = -Math.PI / 2;
    S.floor.receiveShadow = true;
    S.floor.renderOrder = -2;
    // the shadow fades out around him instead of running to the edge of the screen
    S.floor.material.onBeforeCompile = function (sh) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFloorXY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloorXY = position.xy;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFloorXY;')
        .replace('#include <tonemapping_fragment>', 'gl_FragColor.a *= 1.0 - smoothstep( 0.45, 1.45, length( vFloorXY ) );\n#include <tonemapping_fragment>');
    };
    scene.add(S.floor);
    S.pool = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({ map: radialTexture(), transparent: true, depthWrite: false, toneMapped: false }));
    S.pool.rotation.x = -Math.PI / 2;
    S.pool.position.y = 0.002;
    S.pool.renderOrder = -1;
    scene.add(S.pool);

    S.turn = new T.Group();
    scene.add(S.turn);
    S.clock = new T.Clock();
    bindPointer(canvas);
    window.addEventListener('resize', resize);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); S.onEvent({ type: 'fatal', error: 'context_lost' }); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) S.clock.getDelta(); });
    resize();
    setLook('night');
    loop();
  }

  function radialTexture() {
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    var t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  function setLook(name) {
    var L = LOOKS[name] || LOOKS.night;
    S.look = LOOKS[name] ? name : 'night';
    var bg = document.getElementById('bg');
    if (bg) bg.style.background = L.css;
    document.documentElement.style.setProperty('--bg', name === 'pearl' ? '#F3F1EC' : '#0B0D0B');
    S.renderer.toneMappingExposure = L.exposure;
    S.scene.environmentIntensity = L.env;
    S.hemi.color.set(L.hemi[0]); S.hemi.groundColor.set(L.hemi[1]); S.hemi.intensity = L.hemi[2];
    setLight(S.key, L.key); setLight(S.fill, L.fill); setLight(S.rimLight, L.rimL); setLight(S.rimLight2, L.rimR);
    U.rimL.value.set(L.fresL[0]).multiplyScalar(L.fresL[1]);
    U.rimR.value.set(L.fresR[0]).multiplyScalar(L.fresR[1]);
    U.rimPow.value = L.fresPow;
    if (S.skinMat && S.skinMat.userData.rimScale) S.skinMat.userData.rimScale.value = L.skinRim != null ? L.skinRim : 1;
    U.band.value.set(L.band);
    S.floor.material.opacity = L.shadow;
    S.pool.material.color.set(L.pool[0]);
    S.pool.material.opacity = L.pool[1];
  }
  function setLight(l, d) { l.color.set(d[0]); l.intensity = d[1]; l.position.set(d[2][0], d[2][1], d[2][2]); }

  function resize() {
    var w = window.innerWidth || 1, h = window.innerHeight || 1;
    S.renderer.setSize(w, h, false);
    S.camera.aspect = w / h;
    S.w = w; S.h = h;
    aimCamera(true);
  }

  /* ---- the model ------------------------------------------------------------------------------------------------ */
  function loadModel(buffer) {
    return new Promise(function (resolve, reject) {
      new window.GLTFLoader().parse(buffer, '', function (gltf) {
        try { setupModel(gltf); resolve(info()); } catch (e) { reject(e); }
      }, function (e) { reject(e && e.message ? e : new Error('glb_parse')); });
    });
  }

  function setupModel(gltf) {
    var root = gltf.scene;
    S.model = root;
    // the skeleton's rest pose (a portrait still: front-on, no animation)
    S.rest = [];
    root.traverse(function (o) { if (o.isBone) S.rest.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
    S.turn.add(root);
    S.head = root.getObjectByName('head');
    S.hairs = {};
    S.kitParts = [];
    var rimmed = [], eyes = [];
    root.updateMatrixWorld(true);
    // which way his face points in the head bone's own frame (the model faces +z): the hair framing turns it to us
    if (S.head) {
      var hq = new T.Quaternion(), rq = new T.Quaternion();
      S.head.getWorldQuaternion(hq); root.getWorldQuaternion(rq);
      S.headFwd = new T.Vector3(0, 0, 1).applyQuaternion(rq).applyQuaternion(hq.invert());
    }
    root.traverse(function (o) {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      var m = o.material;
      var n = m && m.name || '';
      if (n === 'HAREEF_HairCap' || n === 'HAREEF_HairCards') return;
      o.castShadow = true;
      if (n === 'GLB_Skin') { S.skinMat = m; S.origSkin = m.map; }
      // the eyes' height above the head bone (rest pose): the hair framing puts the camera there
      if (/high-poly/.test(n) && S.head) {
        o.geometry.computeBoundingBox();
        var hb = new T.Vector3(); S.head.getWorldPosition(hb);
        var ec = o.geometry.boundingBox.getCenter(new T.Vector3()).applyMatrix4(o.matrixWorld);
        S.eyeOff = ec.y - hb.y;
        eyes.push(o);
      }
      if (n === 'GLB_Kit') {
        var part = o.name.indexOf('shorts') >= 0 ? 'shorts' : o.name.indexOf('socks') >= 0 ? 'socks' : 'shirt';
        o.material = kitMaterial(m, part);
        S.kitParts.push({ mesh: o, part: part, mat: o.material });
      } else rimmed.push(m);
    });
    rimmed.forEach(function (m) {
      var fine = /eyebrows|eyelashes/.test(m.name), eye = /high-poly/.test(m.name);
      // brows and lashes are thin cards: the studio environment turns them grey, so they get almost none of it
      if (fine) { tameHair(m); m.envMapIntensity = 0.12; if (m.specularIntensity != null) m.specularIntensity = 0.3; }
      // the eyeball is matte under its cornea; the cornea (below) carries the wet glint
      if (eye) m.roughness = 0.35;
      addRim(m, false, null, fine ? 0.12 : eye ? 0.2 : 1);
    });
    eyes.forEach(splitCornea);
    if (S.skinMat && S.skinMat.userData.rimScale) S.skinMat.userData.rimScale.value = LOOKS[S.look || 'night'].skinRim;

    // hair: nodes cards_<style> hold a cap and (except buzz) the cards
    ['buzz', 'curly_top', 'fade_crop', 'medium_curls', 'slick_back', 'wavy_medium'].forEach(function (id) {
      var node = root.getObjectByName('cards_' + id);
      if (!node) return;
      var meshes = [];
      node.traverse(function (o) { if (o.isMesh) meshes.push(o); });
      var cap = null, cards = null;
      meshes.forEach(function (o) { if (o.material.name === 'HAREEF_HairCap') cap = o; else if (o.material.name === 'HAREEF_HairCards') cards = o; });
      var h = { id: id, node: node, cap: cap, cards: cards, fringe: null };
      if (cap) {
        tameHair(cap.material);
        cap.material.transparent = true;
        cap.material.depthWrite = false;
        cap.material.vertexColors = true;
        cap.renderOrder = 1;
        cap.castShadow = false;
        addRim(cap.material, false, null, HAIR_RIM.cap);
      }
      if (cards) prepareCards(h);
      node.visible = false;
      S.hairs[id] = h;
    });

    // animations: pin the travel of the pelvis, keep the sway
    S.mixer = new T.AnimationMixer(root);
    var clips = {};
    gltf.animations.forEach(function (c) { clips[c.name] = c; });
    S.clips = {
      idle: pinRoot(T.AnimationUtils.subclip(clips.idle, 'idle_a', IDLE_FRAMES[0], IDLE_FRAMES[1], 30), 1.2),
      c2: pinRoot(T.AnimationUtils.subclip(clips.celebrate_2, 'cel_2', 0, 168, 30), 0.7),
      c1: pinRoot(T.AnimationUtils.subclip(clips.celebrate_1, 'cel_1', 14, 96, 30), 0.5),
    };
    // each clip's own facing at its first frame (the mocap actor faced wherever he faced): the turntable cancels it,
    // blended by the actions' weights, so he faces the camera at yaw 0 whatever he plays and nothing swings in a fade
    S.thighL = root.getObjectByName('thigh_l');
    S.thighR = root.getObjectByName('thigh_r');
    S.facing = {};
    Object.keys(S.clips).forEach(function (k) { S.facing[k] = clipFacing(S.clips[k]); });
    S.idle = S.mixer.clipAction(S.clips.idle);
    S.idle.setLoop(T.LoopRepeat, Infinity);
    S.idle.time = IDLE_START;
    S.idle.timeScale = 0;
    S.idle.play();
    S.bones = {};
    ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r'].forEach(function (n) { S.bones[n] = root.getObjectByName(n); });
    S.t = 0;
    S.acts = { idle: S.idle, c1: S.mixer.clipAction(S.clips.c1), c2: S.mixer.clipAction(S.clips.c2) };
    S.celebCount = 0;
    S.mixer.addEventListener('finished', function (e) {
      if (e.action === S.idle) return;
      S.idle.enabled = true;
      S.idle.reset().setEffectiveWeight(1).fadeIn(0.45).play();
      S.idle.time = IDLE_START;
      S.idle.timeScale = 0;
      e.action.fadeOut(0.45);
      S.celeb = null;
    });
    S.ready = true;
    // his skin in its tone from the first frame (the default, or his pick if the app sent it already)
    try { applySkin(); } catch (e) { S.onEvent({ type: 'log', error: 'tone: ' + (e && e.message) }); }
    S.canvas.style.opacity = '1';
    // his cut: his pick, else the one his photo suggests (hair_core.js), else the fade; in his hair colour
    setHair(styleId(), false);
    applyHairColor();
    if (S.pendingKit) setKit(S.pendingKit, false);
  }

  /** Remove the pelvis's travel across the floor (position track components 0 and 1; 2 is its height), keeping the
   *  weight shifts: value - moving average, so every clip stands over the turntable's axis. */
  function pinRoot(clip, windowS) {
    clip.tracks.forEach(function (tr) {
      if (tr.name !== 'pelvis.position') return;
      var v = tr.values, n = tr.times.length, half = Math.max(1, Math.round(windowS * 15));
      var x0 = 0, y0 = 0, out = new Float32Array(v);
      for (var i = 0; i < n; i++) {
        var sx = 0, sy = 0, c = 0;
        for (var j = Math.max(0, i - half); j <= Math.min(n - 1, i + half); j++) { sx += v[j * 3]; sy += v[j * 3 + 1]; c++; }
        out[i * 3] = v[i * 3] - (sx / c - x0);
        out[i * 3 + 1] = v[i * 3 + 1] - (sy / c - y0);
      }
      tr.values = out;
    });
    return clip;
  }

  var _pl = new T.Vector3(), _pr = new T.Vector3();
  /** which way the body faces at a clip's first frame (radians about Y; 0 = toward the camera) */
  function clipFacing(clip) {
    var a = S.mixer.clipAction(clip);
    a.reset().setEffectiveWeight(1).play();
    a.time = 0;
    S.mixer.update(0);
    var keep = S.turn.rotation.y;
    S.turn.rotation.y = 0;
    S.turn.updateMatrixWorld(true);
    var f = 0;
    if (S.thighL && S.thighR) {
      S.thighL.getWorldPosition(_pl);
      S.thighR.getWorldPosition(_pr);
      f = Math.atan2(-(_pl.z - _pr.z), _pl.x - _pr.x);
    }
    S.turn.rotation.y = keep;
    a.stop();
    return f;
  }
  function bodyFacing() {
    if (!S.acts) return 0;
    var ref = S.facing.idle, sum = 0, ws = 0;
    for (var k in S.acts) {
      var a = S.acts[k];
      if (!a.enabled || !a.isRunning()) continue;
      var w = a.getEffectiveWeight();
      if (w <= 0) continue;
      var d = S.facing[k] - ref;
      sum += w * Math.atan2(Math.sin(d), Math.cos(d));
      ws += w;
    }
    return ref + (ws > 0 ? sum / ws : 0);
  }

  function info() {
    var tris = 0, draws = 0;
    S.scene.traverse(function (o) {
      if (!o.isMesh || !o.visible || !visibleUp(o)) return;
      draws++;
      var g = o.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    });
    return { tris: Math.round(tris), draws: draws };
  }
  function visibleUp(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }

  /* ---- shader bits ---------------------------------------------------------------------------------------------- */
  var RIM_FRAG =
    'uniform vec3 uRimL; uniform vec3 uRimR; uniform float uRimPow; uniform vec3 uRimDirL; uniform vec3 uRimDirR; uniform float uRimScale;\n';
  var RIM_APPLY =
    '{ vec3 rn = normalize( normal ); float rf = pow( 1.0 - clamp( dot( rn, normalize( vViewPosition ) ), 0.0, 1.0 ), uRimPow );\n' +
    '  outgoingLight += uRimScale * rf * ( uRimL * clamp( dot( rn, uRimDirL ), 0.0, 1.0 ) + uRimR * clamp( dot( rn, uRimDirR ), 0.0, 1.0 ) ); }\n' +
    '#include <opaque_fragment>';

  /** the edge light (and, for hair, the sway) in a material; scale: how much of the rim this surface takes */
  function addRim(m, sway, extra, scale) {
    var rimScale = { value: scale == null ? 1 : scale };
    m.userData.rimScale = rimScale;
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uRimScale = rimScale;
      sh.uniforms.uRimL = U.rimL; sh.uniforms.uRimR = U.rimR; sh.uniforms.uRimPow = U.rimPow;
      sh.uniforms.uRimDirL = U.rimDirL; sh.uniforms.uRimDirR = U.rimDirR;
      sh.fragmentShader = RIM_FRAG + sh.fragmentShader.replace('#include <opaque_fragment>', RIM_APPLY);
      if (sway) {
        sh.uniforms.uSway = U.sway;
        var ch = m.userData.chainU;
        if (ch) { sh.uniforms.uHairTex = ch.tex; sh.uniforms.uHairOn = ch.on; }
        sh.vertexShader = 'attribute float aSway; uniform vec3 uSway;\n' + (ch ? CHAIN_HEAD : '') +
          sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n transformed += uSway * aSway;\n' + (ch ? CHAIN_BEND : ''));
      }
      if (extra) extra(sh);
    };
    m.customProgramCacheKey = function () { return 'hareef-rim' + (sway ? '-sway' : '') + (m.userData.chainU ? '-chain' : '') + (extra ? '-kit' : ''); };
    m.needsUpdate = true;
  }

  /* ---- hair ----------------------------------------------------------------------------------------------------- */
  function prepareCards(h) {
    var cards = h.cards, cap = h.cap;
    var pos = cards.geometry.attributes.position, n = pos.count;
    var cp = cap ? cap.geometry.attributes.position : null;
    var d = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), best = 1e9;
      if (cp) for (var j = 0; j < cp.count; j++) {
        var dx = x - cp.getX(j), dy = y - cp.getY(j), dz = z - cp.getZ(j), dd = dx * dx + dy * dy + dz * dz;
        if (dd < best) best = dd;
      }
      d[i] = Math.sqrt(best);
    }
    var sorted = Array.prototype.slice.call(d).sort(function (a, b) { return a - b; });
    var dMax = Math.max(0.01, sorted[Math.floor(sorted.length * 0.95)]);
    var w = new Float32Array(n);
    for (i = 0; i < n; i++) w[i] = Math.pow(Math.min(1, Math.max(0, (d[i] - 0.004) / dMax)), 1.4);
    cards.geometry.setAttribute('aSway', new T.BufferAttribute(w, 1));

    // each card: a connected strip (union-find over its triangles)
    var idx = cards.geometry.index, par = new Int32Array(n), t;
    for (i = 0; i < n; i++) par[i] = i;
    var find = function (x) { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    for (t = 0; t < idx.count; t += 3) { var r0 = find(idx.getX(t)); par[find(idx.getX(t + 1))] = r0; par[find(idx.getX(t + 2))] = r0; }
    // the chains (hair physics), before the materials: they read the chain's texture
    try { buildChain(h, find, d); } catch (e) { h.chain = null; S.onEvent({ type: 'log', error: 'hair chain: ' + (e && e.message) }); }

    // pass 1: the solid core of the cards, alpha-tested, writing depth
    var base = cards.material;
    tameHair(base);
    var core = base.clone();
    if (h.chain) { core.userData.chainU = h.chain.u; base.userData.chainU = h.chain.u; }
    core.transparent = false; core.alphaTest = 0.55; core.depthWrite = true; core.side = T.DoubleSide;
    addRim(core, true, null, HAIR_RIM.core);
    cards.material = core;
    cards.renderOrder = 2;
    cards.castShadow = false;
    // pass 2: the soft fringe, blended, no depth writes, only where the core did not draw
    var soft = base;
    soft.transparent = true; soft.depthWrite = false; soft.depthFunc = T.LessDepth; soft.alphaTest = 0; soft.side = T.DoubleSide;
    // the fringe takes little of the rim: on the thin curly tips it read as a grey glow (Night especially)
    addRim(soft, true, null, HAIR_RIM.fringe);
    var f = new T.SkinnedMesh(cards.geometry, soft);
    f.name = cards.name + '_fringe';
    f.bind(cards.skeleton, cards.bindMatrix);
    f.bindMode = cards.bindMode;
    f.position.copy(cards.position); f.quaternion.copy(cards.quaternion); f.scale.copy(cards.scale);
    f.renderOrder = 3;
    f.frustumCulled = false;
    cards.parent.add(f);
    h.fringe = f;

    // each card by its height on the head, rest pose: a style can drop cards (trimCards)
    var ys = {}, cnt = {};
    for (i = 0; i < n; i++) { var rr = find(i); ys[rr] = (ys[rr] || 0) + pos.getY(i); cnt[rr] = (cnt[rr] || 0) + 1; }
    h.cardIdx = Array.prototype.slice.call(idx.array);
    h.cardY = new Float32Array(n);
    for (i = 0; i < n; i++) { var r1 = find(i); h.cardY[i] = ys[r1] / cnt[r1]; }
    if (HAIR_TRIM[h.id]) trimCards(h, HAIR_TRIM[h.id]);
  }

  /** Per style: which cards to keep, and how. fade_crop: its 450 short cards read as black flakes on the faded sides;
   *  the cap's own stubble carries the fade, only the cards on top stay, soft (no hard alpha-tested core).
   *  buzz: its 60 cards are flakes wherever they stand (the cap is the whole cut): none stay. */
  var BUZZ_TRIM = { minY: 99, core: false, opacity: 1 };
  var HAIR_TRIM = { fade_crop: { minY: 1.772, core: false, opacity: 1 }, buzz: BUZZ_TRIM };
  function trimCards(h, o) {
    if (!h.cardIdx) return;
    var keep = [], i;
    for (i = 0; i < h.cardIdx.length; i += 3) if (o.minY == null || h.cardY[h.cardIdx[i]] >= o.minY) keep.push(h.cardIdx[i], h.cardIdx[i + 1], h.cardIdx[i + 2]);
    h.cards.geometry.setIndex(keep);
    h.cards.visible = o.core !== false && keep.length > 0;
    if (h.fringe) { h.fringe.visible = keep.length > 0; h.fringe.material.opacity = o.opacity != null ? o.opacity : 1; }
  }

  var HAIR_RIM = { core: 0.12, fringe: 0.06, cap: 0.08 };
  /** test hook, to compare: the rim on the hair (cards core, fringe, cap) and the sheen (old: the first version's) */
  function setHairRim(core, fringe, cap, old) {
    var sheen = old && typeof old === 'object' ? old : old ? { env: 0.3, spec: 0.7, color: 0.55, rough: 0.52 } : HAIR_SHEEN;
    Object.keys(S.hairs || {}).forEach(function (k) {
      var h = S.hairs[k];
      [h.cards, h.fringe, h.cap].forEach(function (o, i) {
        if (!o) return;
        var v = [core, fringe, cap][i];
        if (v != null && o.material.userData.rimScale) o.material.userData.rimScale.value = v;
        tameHair(o.material, sheen);
      });
    });
  }

  /** The eye mesh holds the eyeballs and, over them, the corneas, whose UVs sit in the black corner of the eye texture
   *  (in MakeHuman the cornea is a clear material; the glTF export made it opaque, so the eyes read as black almonds).
   *  The parts whose texels are nearly all black become a separate clear cornea: black and added on top, so only its
   *  reflections (the glint of the key light, the studio) show. */
  function splitCornea(o) {
    var g = o.geometry, idx = g.index, uv = g.attributes.uv, img = o.material.map && o.material.map.image;
    if (!idx || !uv || !img || !o.isSkinnedMesh) return;
    var N = 64, c = document.createElement('canvas'); c.width = N; c.height = N;
    var cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, N, N);
    var px = cx.getImageData(0, 0, N, N).data, n = uv.count, par = new Int32Array(n), i, t;
    for (i = 0; i < n; i++) par[i] = i;
    function find(x) { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }
    for (t = 0; t < idx.count; t += 3) {
      var a = find(idx.getX(t));
      par[find(idx.getX(t + 1))] = a; par[find(idx.getX(t + 2))] = find(a);
    }
    var dark = {}, all = {};
    for (i = 0; i < n; i++) {
      var x = Math.min(N - 1, Math.max(0, Math.floor(uv.getX(i) * N))), y = Math.min(N - 1, Math.max(0, Math.floor(uv.getY(i) * N)));
      var p = (y * N + x) * 4, r = find(i);
      all[r] = (all[r] || 0) + 1;
      if (px[p] + px[p + 1] + px[p + 2] < 60) dark[r] = (dark[r] || 0) + 1;
    }
    var keep = [], clear = [];
    for (t = 0; t < idx.count; t += 3) {
      var root = find(idx.getX(t));
      ((dark[root] || 0) > 0.8 * all[root] ? clear : keep).push(idx.getX(t), idx.getX(t + 1), idx.getX(t + 2));
    }
    if (!clear.length || !keep.length) return;
    g.setIndex(keep);
    var cg = new T.BufferGeometry();
    Object.keys(g.attributes).forEach(function (k) { cg.setAttribute(k, g.attributes[k]); });
    cg.setIndex(clear);
    var cm = new T.MeshStandardMaterial({ name: 'HAREEF_Cornea', color: 0x000000, roughness: 0.06, metalness: 0, transparent: true, depthWrite: false, blending: T.AdditiveBlending, envMapIntensity: 0.8 });
    var mesh = new T.SkinnedMesh(cg, cm);
    mesh.name = 'cornea';
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.bind(o.skeleton, o.bindMatrix);
    mesh.position.copy(o.position); mesh.quaternion.copy(o.quaternion); mesh.scale.copy(o.scale);
    o.parent.add(mesh);
  }

  /** dark hair under a bright studio environment reads grey: less reflection, a duller sheen. Under Night's two strong
   *  back lights a stronger sheen lit the edges of the cards green-white, like scales. */
  var HAIR_SHEEN = { env: 0.12, spec: 0.18, color: 0.25, rough: 0.68 };
  function tameHair(m, o) {
    o = o || HAIR_SHEEN;
    m.envMapIntensity = o.env;
    if (m.specularColor) m.specularColor.setScalar(o.color);
    if (m.specularIntensity != null) m.specularIntensity = o.spec;
    if (m.userData.rough0 == null) m.userData.rough0 = m.roughness;
    m.roughness = Math.max(m.userData.rough0, o.rough);
  }


  /* ---- hair physics: a short chain per card --------------------------------------------------------------------- */
  /* Each card (a connected strip of a cards mesh) gets a chain of CHAIN_N nodes, root to tip, along its length: the UV
   * axis that runs along the cards, and as root the end nearer the scalp (one vote over the mesh: a hair atlas puts
   * every root at the same end). The root rides the skinned head; every other node is a damped spring around the place
   * the head carries its rest position to (so the cut keeps its shape), pushed by the head's and body's motion (its
   * acceleration, felt as inertia), by gravity once the head tips from upright, kept at its length from the node before
   * and out of two spheres (the skull, fitted to the scalp cap; the face, fitted to the face landmarks of face_calib).
   * The offsets go to a float texture (a texel per node, CHAIN_CPR cards a row); the vertex shader bends each card by
   * them, mixed along its length. Nothing in it knows vertex ids or this mesh: another groom's cards (a MetaHuman's)
   * get chains the same way, from their triangles, UVs and skin weights.
   * Per style: f (Hz at the tip; the root end is stiffer), z damping ratio, g gravity gain, inert inertia gain, max (m,
   * the most a tip moves), reach (the most a node moves, as a share of its length from the root), bend (how that grows
   * from root to tip: higher, the card bends near its tip and its root half keeps covering the cap), lift (m, the most a
   * tip rises off the scalp: more and the cards open up over the cap), vary (each lock's own stiffness, +-, so curls
   * bounce lock by lock). fade_crop and buzz: still. */
  var CHAIN_N = 4, CHAIN_CPR = 256;
  var CHAIN = {
    slick_back: { f: 3.4, z: 0.32, g: 0.15, inert: 0.8, max: 0.007, vary: 0.1, reach: 0.5 },
    curly_top: { f: 3.1, z: 0.11, g: 0.35, inert: 1.5, max: 0.016, vary: 0.35, reach: 0.5 },
    medium_curls: { f: 2.2, z: 0.15, g: 0.35, inert: 3.2, max: 0.045, vary: 0.4, reach: 0.8, lift: 0.012, bend: 1.2 },
    wavy_medium: { f: 1.25, z: 0.2, g: 0.45, inert: 3.2, max: 0.065, vary: 0.15, reach: 0.75, lift: 0.006, bend: 2 },
  };
  var CHAIN_HEAD = '#define HAIR_N ' + CHAIN_N + '\n#define HAIR_CPR ' + CHAIN_CPR + '\nattribute vec2 aHair; uniform sampler2D uHairTex; uniform float uHairOn;\n';
  var CHAIN_BEND =
    ' if ( uHairOn > 0.5 ) { float hs = aHair.y * float( HAIR_N - 1 ); int k0 = int( floor( hs ) ); int k1 = min( k0 + 1, HAIR_N - 1 );\n' +
    '   int card = int( aHair.x + 0.5 ); int hx = ( card - ( card / HAIR_CPR ) * HAIR_CPR ) * HAIR_N; int hy = card / HAIR_CPR;\n' +
    '   transformed += mix( texelFetch( uHairTex, ivec2( hx + k0, hy ), 0 ).xyz, texelFetch( uHairTex, ivec2( hx + k1, hy ), 0 ).xyz, hs - float( k0 ) ); }\n';
  S.hairMode = 'chain';
  S.hairMs = { sum: 0, n: 0, value: 0 };
  S.hairPeak = 0; // the largest tip offset (m) since the state was last read (tests)
  S.hairAmp = [0, 0]; // the tips' mean square offset, over frames and cards, since then (tests)

  /** least-squares sphere through points (x, y, z triples): [cx, cy, cz, r] */
  function fitSphere(pts) {
    var A = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], b = [0, 0, 0, 0], m = pts.length / 3, i, r, c;
    for (i = 0; i < m; i++) {
      var x = pts[3 * i], y = pts[3 * i + 1], z = pts[3 * i + 2], row = [2 * x, 2 * y, 2 * z, 1], q = x * x + y * y + z * z;
      for (r = 0; r < 4; r++) { b[r] += row[r] * q; for (c = 0; c < 4; c++) A[r][c] += row[r] * row[c]; }
    }
    for (c = 0; c < 4; c++) {
      var p = c;
      for (r = c + 1; r < 4; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      var tr = A[c]; A[c] = A[p]; A[p] = tr; var tb = b[c]; b[c] = b[p]; b[p] = tb;
      for (r = c + 1; r < 4; r++) { var f = A[r][c] / A[c][c]; for (var k = c; k < 4; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
    }
    var s = [0, 0, 0, 0];
    for (r = 3; r >= 0; r--) { var acc = b[r]; for (c = r + 1; c < 4; c++) acc -= A[r][c] * s[c]; s[r] = acc / A[r][c]; }
    return [s[0], s[1], s[2], Math.sqrt(Math.max(1e-8, s[3] + s[0] * s[0] + s[1] * s[1] + s[2] * s[2]))];
  }

  function buildChain(h, find, dcap) {
    var P = CHAIN[h.id], g = h.cards.geometry, pos = g.attributes.position, uv = g.attributes.uv;
    if (!P || !uv) return;
    var n = pos.count, N = CHAIN_N, i, c, k;
    var cid = new Int32Array(n), map = {}, cards = [];
    for (i = 0; i < n; i++) { var r = find(i); if (map[r] == null) { map[r] = cards.length; cards.push([]); } cid[i] = map[r]; cards[map[r]].push(i); }
    var nc = cards.length;
    // the UV axis along the cards: the one that spans more of a card
    var su = 0, sv = 0;
    cards.forEach(function (vs) {
      var u0 = 9, u1 = -9, v0 = 9, v1 = -9;
      vs.forEach(function (j) { var u = uv.getX(j), v = uv.getY(j); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); });
      su += u1 - u0; sv += v1 - v0;
    });
    var along = sv >= su ? function (j) { return uv.getY(j); } : function (j) { return uv.getX(j); };
    // which end is the root: nearer the scalp, by a vote over all cards
    var lo = new Float32Array(nc), hi = new Float32Array(nc), vote = 0;
    cards.forEach(function (vs, ci) {
      var a0 = 9, a1 = -9;
      vs.forEach(function (j) { var a = along(j); a0 = Math.min(a0, a); a1 = Math.max(a1, a); });
      lo[ci] = a0; hi[ci] = a1;
      var dl = 0, nl = 0, dh = 0, nh = 0, e = (a1 - a0) * 0.1;
      vs.forEach(function (j) { var a = along(j); if (a <= a0 + e) { dl += dcap[j]; nl++; } if (a >= a1 - e) { dh += dcap[j]; nh++; } });
      if (nl && nh && a1 - a0 > 1e-5) vote += dl / nl < dh / nh ? 1 : -1;
    });
    var rootLow = vote >= 0;
    // per vertex: its card and how far along it (0 root, 1 tip)
    var aH = new Float32Array(2 * n), sOf = new Float32Array(n);
    for (i = 0; i < n; i++) {
      c = cid[i];
      var len = hi[c] - lo[c], a = along(i);
      sOf[i] = len > 1e-5 ? (rootLow ? (a - lo[c]) / len : (hi[c] - a) / len) : 0;
      aH[2 * i] = c; aH[2 * i + 1] = sOf[i];
    }
    g.setAttribute('aHair', new T.BufferAttribute(aH, 2));
    // the nodes' rest places: the card's centre line (the mean of each row across it), at s = k / (N - 1)
    var rest = new Float32Array(nc * N * 3);
    cards.forEach(function (vs, ci) {
      var rows = {};
      vs.forEach(function (j) { var key = Math.round(sOf[j] * 1000); var rr = rows[key] || (rows[key] = [0, 0, 0, 0]); rr[0] += pos.getX(j); rr[1] += pos.getY(j); rr[2] += pos.getZ(j); rr[3]++; });
      var ks = Object.keys(rows).map(Number).sort(function (x, y) { return x - y; });
      var line = ks.map(function (kk) { var rr = rows[kk]; return [kk / 1000, rr[0] / rr[3], rr[1] / rr[3], rr[2] / rr[3]]; });
      for (k = 0; k < N; k++) {
        var sk = k / (N - 1), q = 0;
        while (q < line.length - 2 && line[q + 1][0] < sk) q++;
        var A = line[q], B = line[Math.min(q + 1, line.length - 1)], tt = B[0] > A[0] ? Math.min(1, Math.max(0, (sk - A[0]) / (B[0] - A[0]))) : 0;
        var o = (ci * N + k) * 3;
        rest[o] = A[1] + (B[1] - A[1]) * tt; rest[o + 1] = A[2] + (B[2] - A[2]) * tt; rest[o + 2] = A[3] + (B[3] - A[3]) * tt;
      }
    });
    // each card follows the bone that carries most of it (the skin weights)
    var si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = [], bj = new Uint8Array(nc), useB = {};
    cards.forEach(function (vs, ci) {
      var acc = {};
      if (si && sw) vs.forEach(function (j) { for (var q = 0; q < 4; q++) { var wv = sw.getComponent(j, q); if (wv > 0) acc[si.getComponent(j, q)] = (acc[si.getComponent(j, q)] || 0) + wv; } });
      var best = 0, bw = -1;
      Object.keys(acc).forEach(function (bk) { if (acc[bk] > bw) { bw = acc[bk]; best = +bk; } });
      if (useB[best] == null) { useB[best] = bones.length; bones.push(best); }
      bj[ci] = useB[best];
    });
    var count = bones.map(function () { return 0; });
    for (c = 0; c < nc; c++) count[bj[c]]++;
    var headB = count.indexOf(Math.max.apply(null, count));
    // the collision spheres, in the mesh's own (bind) space: the skull (the scalp cap) and the face (face_calib)
    var spheres = [];
    if (h.cap) spheres.push(fitSphere(h.cap.geometry.attributes.position.array));
    var cal = window.__FACE_CAL;
    if (cal && cal.p) {
      var L = function (j, q) { return cal.p[3 * j + q]; };
      var cx = (L(234, 0) + L(454, 0)) / 2, cy = (L(234, 1) + L(454, 1)) / 2, cz = (L(234, 2) + L(454, 2)) / 2;
      spheres.push([cx, cy, cz, Math.hypot(L(168, 0) - cx, L(168, 1) - cy, L(168, 2) - cz)]);
    }
    // per node and sphere: how close it may come (never deeper than it rests: a card that already pokes in is left so)
    var rmin = new Float32Array(nc * N * spheres.length), omega = new Float32Array(nc * N);
    // each card's length along its chain: a short lock is stiffer (a pendulum: f ~ 1 / sqrt(length)) and swings less
    var arc = new Float32Array(nc * N), lens = [];
    for (c = 0; c < nc; c++) {
      for (k = 1; k < N; k++) { var a3 = (c * N + k) * 3; arc[c * N + k] = arc[c * N + k - 1] + Math.hypot(rest[a3] - rest[a3 - 3], rest[a3 + 1] - rest[a3 - 2], rest[a3 + 2] - rest[a3 - 1]); }
      lens.push(arc[c * N + N - 1]);
    }
    var lmed = lens.slice().sort(function (x, y) { return x - y; })[nc >> 1] || 0.03;
    for (c = 0; c < nc; c++) {
      var hsh = Math.sin(c * 12.9898 + 4.1414) * 43758.5453; hsh -= Math.floor(hsh);
      var lock = (1 + P.vary * (2 * hsh - 1)) * Math.min(1.8, Math.max(0.75, Math.sqrt(lmed / Math.max(1e-4, lens[c]))));
      for (k = 0; k < N; k++) {
        var o3 = (c * N + k) * 3, sk2 = k / (N - 1);
        omega[c * N + k] = 2 * Math.PI * P.f * (1 + 0.9 * (1 - sk2)) * lock;
        // how far it may go: the style's reach (CHAIN: max at the tip, reach x the length from the root), per frame
        spheres.forEach(function (sp, q) {
          var dd = Math.hypot(rest[o3] - sp[0], rest[o3 + 1] - sp[1], rest[o3 + 2] - sp[2]);
          rmin[(c * N + k) * spheres.length + q] = Math.min(sp[3], dd) - 0.0005;
        });
      }
    }
    var W = CHAIN_N * CHAIN_CPR, H = Math.ceil(nc / CHAIN_CPR), data = new Float32Array(W * H * 4);
    var tex = new T.DataTexture(data, W, H, T.RGBAFormat, T.FloatType);
    tex.minFilter = tex.magFilter = T.NearestFilter; tex.generateMipmaps = false; tex.flipY = false;
    tex.needsUpdate = true;
    var m = nc * N * 3;
    h.chain = {
      n: nc, rest: rest, bones: bones, bj: bj, headB: headB, spheres: spheres, rmin: rmin, omega: omega, arc: arc,
      M: bones.map(function () { return new T.Matrix4(); }), gd: bones.map(function () { return new T.Vector3(); }), gref: bones.map(function () { return new T.Vector3(0, -1, 0); }),
      T: new Float32Array(m), vT: new Float32Array(m), o: new Float32Array(m), v: new Float32Array(m), fresh: true,
      data: data, tex: tex, u: { tex: { value: tex }, on: { value: 0 } }, rootLow: rootLow,
    };
  }

  function chainReset(h) {
    var C = h && h.chain;
    if (!C) return;
    C.o.fill(0); C.v.fill(0); C.vT.fill(0); C.fresh = true;
    C.data.fill(0); C.tex.needsUpdate = true;
  }

  var _cm3 = new T.Matrix3(), _cm3i = new T.Matrix3(), _cv = new T.Vector3(), _cDown = new T.Vector3(0, -1, 0);
  /** one frame of the chains of style h (dt seconds); the world is up to date (bones, the turntable) */
  function chainStep(h, dt) {
    var C = h.chain, P = CHAIN[h.id], mesh = h.cards, sk = mesh.skeleton;
    if (!C || !P || !sk) return;
    C.u.on.value = 1;
    if (!(dt > 0) && !C.fresh) return;
    var N = CHAIN_N, nc = C.n, j, c, k, q;
    for (j = 0; j < C.bones.length; j++) {
      var b = C.bones[j];
      C.M[j].multiplyMatrices(mesh.matrixWorld, mesh.bindMatrixInverse).multiply(sk.bones[b].matrixWorld).multiply(sk.boneInverses[b]).multiply(mesh.bindMatrix);
      // gravity, as far as the head has tipped lately: the cut is styled for the way he holds his head, which drifts
      // back to where the head has been for the last half second or so (a held tilt does not leave his hair hanging)
      _cm3.setFromMatrix4(C.M[j]);
      _cv.copy(_cDown).applyMatrix3(_cm3i.copy(_cm3).invert()).normalize();
      var gr = C.gref[j];
      if (C.fresh) gr.copy(_cv); else gr.lerp(_cv, 1 - Math.exp(-dt / 0.6)).normalize();
      _cv.copy(gr).applyMatrix3(_cm3).normalize();
      C.gd[j].copy(_cDown).sub(_cv).multiplyScalar(9.81 * P.g);
    }
    var fresh = C.fresh;
    var Tt = C.T, vT = C.vT, o = C.o, v = C.v, rest = C.rest, ns = C.spheres.length;
    // the spheres, in the world (they ride the bone that carries most cards)
    var Mh = C.M[C.headB].elements, sc = Math.hypot(Mh[0], Mh[1], Mh[2]), Sw = [];
    for (q = 0; q < ns; q++) {
      var sp = C.spheres[q];
      Sw.push([Mh[0] * sp[0] + Mh[4] * sp[1] + Mh[8] * sp[2] + Mh[12], Mh[1] * sp[0] + Mh[5] * sp[1] + Mh[9] * sp[2] + Mh[13], Mh[2] * sp[0] + Mh[6] * sp[1] + Mh[10] * sp[2] + Mh[14]]);
    }
    var steps = fresh ? 0 : Math.max(1, Math.ceil(dt / (1 / 120))), hh = steps ? dt / steps : 0, inv = dt > 0 ? 1 / dt : 0;
    var AMAX = 60, jump = false, reach = P.reach || 0.5, lift = P.lift, tipMax = [];
    // bend: how the reach grows root to tip (above 1: the card bends toward its tip; its root half stays put, covering
    // the scalp cap, instead of the whole card turning about its root)
    var bend = P.bend || 0.8, reachK = [];
    for (k = 0; k < N; k++) { tipMax.push(P.max * Math.pow(k / (N - 1), bend)); reachK.push(reach * Math.pow(k / (N - 1), Math.max(0, bend - 0.8))); }
    var px = 0, py = 0, pz = 0;
    for (c = 0; c < nc; c++) {
      var e = C.M[C.bj[c]].elements, gd = C.gd[C.bj[c]];
      for (k = 0; k < N; k++) {
        var i3 = (c * N + k) * 3, rx = rest[i3], ry = rest[i3 + 1], rz = rest[i3 + 2];
        var tx = e[0] * rx + e[4] * ry + e[8] * rz + e[12], ty = e[1] * rx + e[5] * ry + e[9] * rz + e[13], tz = e[2] * rx + e[6] * ry + e[10] * rz + e[14];
        if (fresh) { Tt[i3] = tx; Tt[i3 + 1] = ty; Tt[i3 + 2] = tz; vT[i3] = vT[i3 + 1] = vT[i3 + 2] = 0; o[i3] = o[i3 + 1] = o[i3 + 2] = 0; v[i3] = v[i3 + 1] = v[i3 + 2] = 0; continue; }
        // the target's velocity and acceleration (finite differences): the inertia the node feels
        var nvx = (tx - Tt[i3]) * inv, nvy = (ty - Tt[i3 + 1]) * inv, nvz = (tz - Tt[i3 + 2]) * inv;
        if (nvx * nvx + nvy * nvy + nvz * nvz > 64) jump = true; // a cut (a still, a turn set by hand), not motion
        var ax = (nvx - vT[i3]) * inv, ay = (nvy - vT[i3 + 1]) * inv, az = (nvz - vT[i3 + 2]) * inv, am = Math.sqrt(ax * ax + ay * ay + az * az);
        if (am > AMAX) { ax *= AMAX / am; ay *= AMAX / am; az *= AMAX / am; }
        Tt[i3] = tx; Tt[i3 + 1] = ty; Tt[i3 + 2] = tz; vT[i3] = nvx; vT[i3 + 1] = nvy; vT[i3 + 2] = nvz;
        if (k === 0) { px = tx; py = ty; pz = tz; continue; }
        var w = C.omega[c * N + k], kk = w * w, cc = 2 * P.z * w;
        var fx = -P.inert * ax + gd.x, fy = -P.inert * ay + gd.y, fz = -P.inert * az + gd.z;
        var ox = o[i3], oy = o[i3 + 1], oz = o[i3 + 2], vx = v[i3], vy = v[i3 + 1], vz = v[i3 + 2];
        for (var st = 0; st < steps; st++) {
          vx += (fx - kk * ox - cc * vx) * hh; vy += (fy - kk * oy - cc * vy) * hh; vz += (fz - kk * oz - cc * vz) * hh;
          ox += vx * hh; oy += vy * hh; oz += vz * hh;
        }
        // the node where it is now: kept at its length from the node before, out of the spheres, within its reach
        var x = tx + ox, y = ty + oy, z = tz + oz;
        var dx = x - px, dy = y - py, dz = z - pz, dl = Math.sqrt(dx * dx + dy * dy + dz * dz);
        var p3 = i3 - 3, L = Math.sqrt((tx - Tt[p3]) * (tx - Tt[p3]) + (ty - Tt[p3 + 1]) * (ty - Tt[p3 + 1]) + (tz - Tt[p3 + 2]) * (tz - Tt[p3 + 2]));
        if (dl > 1e-7) { x = px + (dx * L) / dl; y = py + (dy * L) / dl; z = pz + (dz * L) / dl; }
        for (q = 0; q < ns; q++) {
          var S0 = Sw[q], sx = x - S0[0], sy = y - S0[1], sz = z - S0[2], sd = Math.sqrt(sx * sx + sy * sy + sz * sz), rm = C.rmin[(c * N + k) * ns + q] * sc;
          if (sd < rm && sd > 1e-7) { x = S0[0] + (sx * rm) / sd; y = S0[1] + (sy * rm) / sd; z = S0[2] + (sz * rm) / sd; }
        }
        var nx = x - tx, ny = y - ty, nz = z - tz, nl, mx = Math.min(tipMax[k], reachK[k] * C.arc[c * N + k]) * sc;
        // off the scalp only a little (lift): the cut swings along the head instead of opening up over the cap
        if (ns && lift != null) {
          var S1 = Sw[0], ex = tx - S1[0], ey = ty - S1[1], ez = tz - S1[2], el = Math.sqrt(ex * ex + ey * ey + ez * ez);
          if (el > 1e-6) {
            var orad = (nx * ex + ny * ey + nz * ez) / el, lm = lift * sc * (k / (N - 1));
            if (orad > lm) { var cut = (orad - lm) / el; nx -= ex * cut; ny -= ey * cut; nz -= ez * cut; }
          }
        }
        nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (nl > mx) { nx *= mx / nl; ny *= mx / nl; nz *= mx / nl; }
        // what the constraints took off is taken off the velocity too
        v[i3] = vx + (nx - ox) * inv; v[i3 + 1] = vy + (ny - oy) * inv; v[i3 + 2] = vz + (nz - oz) * inv;
        o[i3] = nx; o[i3 + 1] = ny; o[i3 + 2] = nz;
        if (k === N - 1) { if (nl > S.hairPeak) S.hairPeak = Math.min(nl, mx); S.hairAmp[0] += Math.min(nl, mx) * Math.min(nl, mx); S.hairAmp[1]++; }
        px = tx + nx; py = ty + ny; pz = tz + nz;
      }
    }
    C.fresh = false;
    if (jump) { chainReset(h); C.u.on.value = 1; return; }
    // to the texture, in the mesh's own frame (the bend is added after skinning, before the model matrix)
    _cm3.setFromMatrix4(mesh.matrixWorld).invert();
    var me = _cm3.elements, D = C.data, CPR = CHAIN_CPR;
    for (c = 0; c < nc; c++) {
      var base = ((Math.floor(c / CPR) * CPR * N) + (c % CPR) * N) * 4;
      for (k = 1; k < N; k++) {
        var j3 = (c * N + k) * 3, X = o[j3], Y = o[j3 + 1], Z = o[j3 + 2], t4 = base + k * 4;
        D[t4] = me[0] * X + me[3] * Y + me[6] * Z; D[t4 + 1] = me[1] * X + me[4] * Y + me[7] * Z; D[t4 + 2] = me[2] * X + me[5] * Y + me[8] * Z;
      }
    }
    C.tex.needsUpdate = true;
  }

  var _hp = new T.Vector3(), _hq = new T.Quaternion(), _p = new T.Vector3(), _m3 = new T.Matrix3(), _lag = new T.Vector3();
  var spring = { s: null, v: new T.Vector3() };

  /* his cut and his hair colour: his pick, else what his photo suggests (hair_core.js, from the photo engine's hair
   * mask round his head), else the fade in black. A colour is a colour (the hair's albedo), not a texture: the cards'
   * own grey texture keeps its root-to-tip and strand variation under it, whatever hair the player wears. */
  var HAIR_IDS = ['fade_crop', 'curly_top', 'buzz', 'medium_curls', 'wavy_medium', 'slick_back'];
  // the mean of the cards' grey texture (linear): the material's colour is the albedo over it (black: the GLB's own)
  var HAIR_TEX_MEAN = 0.39;
  S.hairStyle = { pick: null, auto: null };
  S.hairCol = { pick: null, auto: null, measure: null };
  function styleId() { return S.hairStyle.pick || S.hairStyle.auto || 'fade_crop'; }
  function colorId() { var H = window.HareefHair; return S.hairCol.pick != null ? S.hairCol.pick : S.hairCol.auto != null ? S.hairCol.auto : H ? H.DEFAULT : 0; }
  function hairState() { return { style: { use: styleId(), auto: S.hairStyle.auto, pick: S.hairStyle.pick }, color: { use: colorId(), auto: S.hairCol.auto, pick: S.hairCol.pick }, measure: S.hairCol.measure }; }
  /** his pick of the cuts (an id), or null: the one his photo suggests, else the fade */
  function setHairPick(id, flourish) {
    S.hairStyle.pick = HAIR_IDS.indexOf(id) >= 0 ? id : null;
    if (S.ready) setHair(styleId(), flourish);
    return hairState();
  }
  /** his pick of the hair colours (HareefHair.COLORS index), or null: the one his photo measured, else black */
  function setHairColor(i) {
    var H = window.HareefHair, v = i == null || !H ? null : Math.max(0, Math.min(H.COLORS.length - 1, Math.round(Number(i)) || 0));
    S.hairCol.pick = v;
    if (S.ready) applyHairColor();
    return hairState();
  }
  function applyHairColor() {
    var H = window.HareefHair;
    if (!H || !S.hairs) return;
    var c = H.COLORS[colorId()] || H.COLORS[H.DEFAULT], k = 1 / HAIR_TEX_MEAN, seen = [];
    Object.keys(S.hairs).forEach(function (id) {
      var h = S.hairs[id];
      [h.cards, h.fringe, h.cap].forEach(function (o) {
        if (!o || !o.material || seen.indexOf(o.material) >= 0) return;
        seen.push(o.material);
        o.material.color.setRGB(c.albedo[0] * k, c.albedo[1] * k, c.albedo[2] * k);
      });
    });
  }

  function setHair(id, flourish) {
    if (!S.ready) { S.hairStyle.pick = S.hairs && S.hairs[id] ? id : HAIR_IDS.indexOf(id) >= 0 ? id : null; return; }
    if (!S.hairs[id]) id = 'fade_crop';
    var changed = S.hair !== id;
    Object.keys(S.hairs).forEach(function (k) { S.hairs[k].node.visible = k === id; });
    S.hair = id;
    spring.s = null;
    chainReset(S.hairs[id]);
    if (changed && flourish) {
      S.nod = { t: 0, dur: 0.9 };
      S.flourish = { t: 0, dur: 1.5, amp: 34 * DEG };
    }
  }

  /** hair motion: the chains (chainStep), or (S.hairMode 'spring', and before the chains) one damped spring for the
   *  whole cut, its lag pushing every card the same way */
  function updateHair(dt) {
    var hc = S.hairs[S.hair];
    if (S.hairMode === 'chain' && hc && hc.chain) {
      var t0 = performance.now();
      U.sway.value.set(0, 0, 0);
      chainStep(hc, dt);
      var hm = S.hairMs;
      hm.sum += performance.now() - t0; hm.n++;
      if (hm.n >= 60) { hm.value = hm.sum / hm.n; hm.sum = 0; hm.n = 0; }
      return;
    }
    if (hc && hc.chain) hc.chain.u.on.value = 0;
    if (S.hairMode === 'chain' && !(hc && hc.chain)) { U.sway.value.set(0, 0, 0); return; } // fade_crop, buzz: still
    var p = HAIR[S.hair] || HAIR.fade_crop;
    if (!S.head || !p.amp) { U.sway.value.set(0, 0, 0); return; }
    S.head.getWorldPosition(_hp);
    S.head.getWorldQuaternion(_hq);
    _p.set(0, 0.11, 0.02).applyQuaternion(_hq).add(_hp);
    if (!spring.s) { spring.s = _p.clone(); spring.v.set(0, 0, 0); }
    var steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps, k = p.k, c = 2 * p.z * Math.sqrt(k);
    for (var i = 0; i < steps; i++) {
      var ax = k * (_p.x - spring.s.x) - c * spring.v.x;
      var ay = k * (_p.y - spring.s.y) - c * spring.v.y - 0.0;
      var az = k * (_p.z - spring.s.z) - c * spring.v.z;
      spring.v.x += ax * h; spring.v.y += ay * h; spring.v.z += az * h;
      spring.s.x += spring.v.x * h; spring.s.y += spring.v.y * h; spring.s.z += spring.v.z * h;
    }
    _lag.subVectors(spring.s, _p);
    var len = _lag.length();
    if (len > p.max) _lag.multiplyScalar(p.max / len);
    _lag.multiplyScalar(p.amp);
    var hair = S.hairs[S.hair];
    var ref = hair && (hair.cards || hair.cap);
    if (ref) {
      _m3.setFromMatrix4(ref.matrixWorld).invert();
      _lag.applyMatrix3(_m3);
    }
    U.sway.value.copy(_lag);
  }

  /* ---- kits ----------------------------------------------------------------------------------------------------- */
  function kitMaterial(src, part) {
    var m = new T.MeshStandardMaterial({ map: src.map, roughness: src.roughness, metalness: 0, side: T.DoubleSide });
    m.name = 'HAREEF_Kit_' + part;
    var u = {
      uMaskDef: { value: null }, uMaskA: { value: null }, uMaskB: { value: null }, uHasMask: { value: 0 },
      uA0: { value: new T.Color() }, uA1: { value: new T.Color() }, uA2: { value: new T.Color() },
      uB0: { value: new T.Color() }, uB1: { value: new T.Color() }, uB2: { value: new T.Color() },
      uD0: { value: new T.Color() }, uD1: { value: new T.Color() }, uD2: { value: new T.Color() },
      uWipe: { value: 10 },
    };
    m.userData.kit = u;
    addRim(m, false, function (sh) {
      for (var k in u) sh.uniforms[k] = u[k];
      sh.uniforms.uBand = U.band;
      sh.vertexShader = 'varying float vKitY;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vKitY = ( modelMatrix * vec4( transformed, 1.0 ) ).y;');
      sh.fragmentShader =
        'varying float vKitY; uniform sampler2D uMaskDef; uniform sampler2D uMaskA; uniform sampler2D uMaskB; uniform float uHasMask;\n' +
        'uniform vec3 uA0; uniform vec3 uA1; uniform vec3 uA2; uniform vec3 uB0; uniform vec3 uB1; uniform vec3 uB2;\n' +
        'uniform vec3 uD0; uniform vec3 uD1; uniform vec3 uD2; uniform float uWipe; uniform vec3 uBand;\n' +
        sh.fragmentShader
          .replace('#include <map_fragment>',
            'vec4 kitTex = texture2D( map, vMapUv );\n' +
            'vec3 kitCol = kitTex.rgb;\n' +
            'if ( uHasMask > 0.5 ) {\n' +
            '  vec3 md = texture2D( uMaskDef, vMapUv ).rgb; vec3 ma = texture2D( uMaskA, vMapUv ).rgb; vec3 mb = texture2D( uMaskB, vMapUv ).rgb;\n' +
            '  vec3 W = vec3( 0.2126, 0.7152, 0.0722 );\n' +
            '  vec3 defc = md.r * uD0 + md.g * uD1 + md.b * uD2;\n' +
            '  float shade = clamp( dot( kitTex.rgb, W ) / max( dot( defc, W ), 0.004 ), 0.0, 1.18 );\n' +
            '  float cov = clamp( md.r + md.g + md.b, 0.0, 1.0 );\n' +
            '  vec3 ca = ( ma.r * uA0 + ma.g * uA1 + ma.b * uA2 ) / max( ma.r + ma.g + ma.b, 0.001 );\n' +
            '  vec3 cb = ( mb.r * uB0 + mb.g * uB1 + mb.b * uB2 ) / max( mb.r + mb.g + mb.b, 0.001 );\n' +
            '  float t = smoothstep( uWipe - 0.03, uWipe + 0.03, vKitY );\n' +
            '  kitCol = mix( kitTex.rgb, mix( ca, cb, t ) * shade, cov );\n' +
            '}\n' +
            'diffuseColor *= vec4( kitCol, kitTex.a );')
          .replace('#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\n totalEmissiveRadiance += uBand * 1.6 * exp( -pow( ( vKitY - uWipe ) / 0.018, 2.0 ) );');
    });
    return m;
  }

  function maskTex(id) {
    var t = S.masks[id];
    return t && t.tex ? t.tex : null;
  }

  /** kit = { id, colors: {primary, secondary, trim, shorts, socks}, def: {same for the default template} } */
  function setKit(kit, flourish) {
    if (!kit) return;
    if (!S.ready) { S.pendingKit = kit; return; }
    var prev = S.kit;
    S.kit = kit;
    var need = ['plain', kit.id];
    S.onEvent({ type: 'masks?', ids: need.filter(function (i) { return !S.masks[i]; }) });
    whenMasks(need, function () {
      if (S.kit !== kit) return;
      var md = maskTex('plain'), mb = maskTex(kit.id);
      var ma = prev ? maskTex(prev.id) || mb : mb;
      S.kitParts.forEach(function (p) {
        var u = p.mat.userData.kit;
        var cols = partColors(kit, p.part), old = prev ? partColors(prev, p.part) : cols, def = partColors({ colors: kit.def }, p.part);
        u.uMaskDef.value = md; u.uMaskA.value = mb; u.uMaskB.value = ma; u.uHasMask.value = 1;
        u.uA0.value.set(cols[0]); u.uA1.value.set(cols[1]); u.uA2.value.set(cols[2]);
        u.uB0.value.set(old[0]); u.uB1.value.set(old[1]); u.uB2.value.set(old[2]);
        u.uD0.value.set(def[0]); u.uD1.value.set(def[1]); u.uD2.value.set(def[2]);
      });
      var animate = flourish && prev && prev.id !== kit.id;
      S.wipe = animate ? { t: 0, dur: 0.85 } : null;
      setWipe(animate ? -0.1 : 10);
      if (animate) S.flourish = { t: 0, dur: 1.3, amp: 26 * DEG };
    });
  }
  function setWipe(y) { S.kitParts.forEach(function (p) { p.mat.userData.kit.uWipe.value = y; }); }
  function partColors(kit, part) {
    var c = kit.colors || {};
    if (part === 'shorts') return [c.shorts, c.secondary, c.trim];
    if (part === 'socks') return [c.socks, c.secondary, c.trim];
    return [c.primary, c.secondary, c.trim];
  }
  function whenMasks(ids, fn) {
    var missing = ids.filter(function (i) { return !S.masks[i] || !S.masks[i].tex; });
    if (!missing.length) return fn();
    var key = ids.join('|') + Math.random();
    S.maskWaiters[key] = { ids: ids, fn: fn };
  }
  function addMask(id, image) {
    var t = new T.Texture(image);
    t.flipY = false;
    t.colorSpace = T.NoColorSpace;
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    t.needsUpdate = true;
    S.masks[id] = { tex: t };
    Object.keys(S.maskWaiters).forEach(function (k) {
      var w = S.maskWaiters[k];
      if (w.ids.every(function (i) { return S.masks[i] && S.masks[i].tex; })) { delete S.maskWaiters[k]; w.fn(); }
    });
  }

  /* ---- camera --------------------------------------------------------------------------------------------------- */
  function setFrame(f, framing) {
    if (f && f.top >= -1 && f.bottom > f.top) S.frame = { top: f.top, bottom: f.bottom }; // below 0 or past 1: a close-up (tests)
    if (framing) S.framing = framing;
    aimCamera(false);
  }

  /** where the camera should be: the subject's height range fits the window between frame.top and frame.bottom */
  function aimCamera(snap) {
    var c = S.cam;
    if (!c) return;
    var head = S.framing === 'head' || S.framing === 'face', face = S.framing === 'face';
    // 'head' (the hair tab): head and shoulders, the hair with air above it; 'face' (the face tab): closer, chin to crown
    var lo = head ? 1.1 : -0.04, hi = head ? 1.94 : 1.9;
    if (head && S.headY) { lo = S.headY - (face ? 0.3 : 0.56); hi = S.headY + (face ? 0.22 : 0.3); }
    var f = Math.max(0.2, S.frame.bottom - S.frame.top);
    var tanH = Math.tan((S.camera.fov * DEG) / 2);
    var H = (hi - lo) / f;
    c.tDist = H / (2 * tanH);
    c.tY = (lo + hi) / 2;
    c.tX = head && S.headX != null ? S.headX : 0;
    c.tShift = 2 * ((S.frame.top + S.frame.bottom) / 2) - 1;
    // hair framing: the camera at his eye level, looking level (the lens shift still puts the band in place), so his
    // eyes meet the camera instead of looking down at it
    if (head && S.headY != null && S.eyeOff != null) {
      var eye = S.headY + S.eyeOff;
      c.tShift += ((lo + hi) / 2 - eye) / (c.tDist * tanH);
      c.tY = eye;
    }
    if (snap) { c.dist = c.tDist; c.y = c.tY; c.x = c.tX; c.shift = c.tShift; c.vDist = c.vY = c.vX = c.vShift = 0; }
  }

  function crit(cur, target, vel, dt, w) {
    // critically damped spring toward target (w = 2 pi / settle time)
    var x = cur - target, v = vel;
    var e = Math.exp(-w * dt);
    var nx = (x + (v + w * x) * dt) * e;
    var nv = (v - w * (v + w * x) * dt) * e;
    return [target + nx, nv];
  }

  function updateCamera(dt) {
    var c = S.cam;
    if ((S.framing === 'head' || S.framing === 'face') && S.head) {
      S.head.getWorldPosition(_hp);
      S.headY = S.headY == null ? _hp.y : S.headY + (_hp.y - S.headY) * Math.min(1, dt * 2.5);
      S.headX = S.headX == null ? _hp.x : S.headX + (_hp.x - S.headX) * Math.min(1, dt * 2.5);
      aimCamera(false);
    }
    var w = 7.5, r;
    r = crit(c.dist, c.tDist, c.vDist, dt, w); c.dist = r[0]; c.vDist = r[1];
    r = crit(c.y, c.tY, c.vY, dt, w); c.y = r[0]; c.vY = r[1];
    r = crit(c.x, c.tX, c.vX, dt, w); c.x = r[0]; c.vX = r[1];
    r = crit(c.shift, c.tShift, c.vShift, dt, w); c.shift = r[0]; c.vShift = r[1];
    placeCamera(c.x, c.y, c.dist, c.shift);
  }
  function placeCamera(x, y, dist, shift) {
    var cam = S.camera;
    cam.position.set(x, y, dist);
    cam.lookAt(x, y, 0);
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[9] = shift;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }

  /* ---- input ---------------------------------------------------------------------------------------------------- */
  function bindPointer(el) {
    el.addEventListener('pointerdown', function (e) {
      if (S.drag) return;
      S.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, t0: performance.now(), tl: performance.now(), moved: false };
      if (!S.touched) { S.touched = true; S.onEvent({ type: 'touch' }); }
      S.yawVel = 0;
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* old WebViews */ }
    });
    el.addEventListener('pointermove', function (e) {
      var d = S.drag;
      if (!d || d.id !== e.pointerId) return;
      var now = performance.now(), dx = e.clientX - d.x;
      d.x = e.clientX;
      if (Math.abs(e.clientX - d.x0) > 7 || Math.abs(e.clientY - d.y0) > 7) d.moved = true;
      var dYaw = dx * 0.0115;
      S.yaw += dYaw;
      var dt = Math.max(0.008, (now - d.tl) / 1000);
      S.yawVel = S.yawVel * 0.5 + (dYaw / dt) * 0.5;
      d.tl = now;
    });
    function up(e) {
      var d = S.drag;
      if (!d || d.id !== e.pointerId) return;
      S.drag = null;
      if (performance.now() - d.tl > 90) S.yawVel = 0; // held still before letting go
      S.yawVel = Math.max(-9, Math.min(9, S.yawVel));
      if (!d.moved && performance.now() - d.t0 < 380) celebrate();
    }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', function (e) { if (S.drag && S.drag.id === e.pointerId) S.drag = null; });
  }

  function celebrate() {
    if (!S.ready || S.celeb) return false;
    var name = S.celebCount++ % 2 === 0 ? 'c2' : 'c1';
    var a = S.acts[name];
    a.setLoop(T.LoopOnce, 1);
    a.clampWhenFinished = true;
    a.reset().setEffectiveWeight(1).fadeIn(0.35).play();
    S.idle.fadeOut(0.35);
    S.celeb = a;
    S.onEvent({ type: 'celebrate', name: name });
    return true;
  }

  /* ---- frame loop ----------------------------------------------------------------------------------------------- */
  function loop() {
    S.raf = requestAnimationFrame(loop);
    if (document.hidden || S.paused) return;
    var dt = Math.min(S.clock.getDelta(), 1 / 15);
    step(dt);
    S.renderer.render(S.scene, S.camera);
    var f = S.fps;
    f.n++; f.t += dt;
    if (f.t >= 1) { f.value = f.n / f.t; f.n = 0; f.t = 0; }
  }

  function step(dt) {
    if (!S.drag) {
      S.yaw += S.yawVel * dt;
      S.yawVel *= Math.exp(-3.4 * dt);
      if (Math.abs(S.yawVel) < 0.002) S.yawVel = 0;
    }
    var off = 0;
    if (S.flourish) {
      var fl = S.flourish;
      fl.t += dt;
      var p = Math.min(1, fl.t / fl.dur);
      off = fl.amp * Math.sin(Math.PI * p) * Math.pow(1 - p, 0.35);
      if (p >= 1) S.flourish = null;
    }
    S.turnYaw = S.yaw + off;
    S.turn.rotation.y = S.turnYaw - bodyFacing();
    if (S.runin) {
      var ri = S.runin;
      ri.t += dt;
      var rq = Math.min(1, ri.t / ri.dur), ease = 1 - Math.pow(1 - rq, 2.4);
      S.turn.position.z = ri.from * (1 - ease);
      // strides at 2.8 Hz while he runs, fading as he stops; then a small settle
      S.turn.position.y = 0.035 * Math.abs(Math.sin(ri.t * Math.PI * 2.8)) * (1 - ease);
      if (rq >= 1) { S.runin = null; S.turn.position.set(0, 0, 0); }
    }
    // the mixer only writes a bone when its value changes, so the bones the procedural layer and the nod touch are put
    // back to the mixer's pose first, then saved again after the update
    if (S.base) restorePose();
    if (S.mixer) S.mixer.update(dt);
    if (S.bones) { savePose(); proceduralIdle(dt); }
    if (S.nod && S.head) {
      var nd = S.nod;
      nd.t += dt;
      var q = Math.min(1, nd.t / nd.dur);
      // down, a little past up, settle
      var ang = 0.2 * Math.sin(q * Math.PI * 2) * (1 - q) * (1 - q) * 1.6;
      S.head.rotateX(ang);
      if (q >= 1) S.nod = null;
    }
    if (S.wipe) {
      S.wipe.t += dt;
      var wq = Math.min(1, S.wipe.t / S.wipe.dur);
      var e = 1 - Math.pow(1 - wq, 2.2);
      setWipe(-0.1 + e * 2.05);
      if (wq >= 1) { S.wipe = null; setWipe(10); }
    }
    S.scene.updateMatrixWorld();
    if (S.ready) updateHair(dt);
    updateCamera(dt);
  }

  function savePose() {
    if (!S.base) S.base = {};
    for (var k in S.bones) if (S.bones[k]) (S.base[k] = S.base[k] || new T.Quaternion()).copy(S.bones[k].quaternion);
  }
  function restorePose() {
    for (var k in S.base) S.bones[k].quaternion.copy(S.base[k]);
  }

  /** breathing (chest, shoulders, arms), a slow look around (neck and head), weighted by the idle's weight so it
   *  fades out while he celebrates. Bone axes (Blender game rig): X bends forward/back, Y twists, Z bends sideways. */
  var CHIN = -0.13;
  function proceduralIdle(dt) {
    S.t += dt;
    var w = S.idle.enabled ? S.idle.getEffectiveWeight() : 0;
    if (w <= 0.001) return;
    var t = S.t, b = S.bones, TAU = Math.PI * 2;
    var br = Math.sin((t * TAU) / 4.2);
    var br2 = Math.sin((t * TAU) / 4.2 - 0.6);
    var look = Math.sin((t * TAU) / 10.5 + 0.8) * 0.75 + Math.sin((t * TAU) / 6.3 + 2.1) * 0.25;
    var nodl = Math.sin((t * TAU) / 8.1 + 0.3);
    var sway = Math.sin((t * TAU) / 7.4);
    function r(bone, axis, a) { if (bone) bone['rotate' + axis](a * w); }
    r(b.spine_01, 'Z', 0.006 * sway);
    r(b.spine_02, 'X', -0.008 * br);
    r(b.spine_03, 'X', -0.012 * br);
    r(b.spine_03, 'Z', -0.008 * sway);
    r(b.clavicle_l, 'X', 0.012 * br2);
    r(b.clavicle_r, 'X', 0.012 * br2);
    r(b.upperarm_l, 'Z', 0.014 * br2);
    r(b.upperarm_r, 'Z', -0.014 * br2);
    r(b.lowerarm_l, 'X', 0.02 * br);
    r(b.lowerarm_r, 'X', 0.02 * br);
    // chin up a little: the held idle frame looks at the floor
    r(b.neck_01, 'X', CHIN * 0.5);
    r(b.head, 'X', CHIN * 0.5);
    r(b.neck_01, 'Y', 0.07 * look);
    r(b.head, 'Y', 0.09 * look);
    r(b.head, 'X', 0.025 * nodl + 0.01 * br);
    r(b.head, 'Z', 0.012 * sway);
    // hair framing: he turns his head to the camera (the held idle frame looks off to his left), so his face is seen
    S.aimW = (S.aimW || 0) + ((S.framing === 'head' || S.framing === 'face' ? 1 : 0) - (S.aimW || 0)) * Math.min(1, dt * 2.2);
    if (S.aimW > 0.01 && S.headFwd && b.neck_01 && b.head) {
      b.head.getWorldQuaternion(_aq);
      _af.copy(S.headFwd).applyQuaternion(_aq);
      b.head.getWorldPosition(_ap);
      _ac.copy(S.camera.position).sub(_ap);
      // toward the camera as it sees him at yaw 0: when he is turned (dragged), his head turns with him
      var e = Math.atan2(_ac.x, _ac.z) + (S.turnYaw || 0) - Math.atan2(_af.x, _af.z);
      e = Math.atan2(Math.sin(e), Math.cos(e));
      e = clampN(e, -0.7, 0.7) * 0.9 * S.aimW * w;
      turnWorldY(b.neck_01, e * 0.4);
      turnWorldY(b.head, e * 0.6);
    }
  }
  var _aq = new T.Quaternion(), _aq2 = new T.Quaternion(), _aq3 = new T.Quaternion(), _af = new T.Vector3(), _ap = new T.Vector3(), _ac = new T.Vector3(), UPV = new T.Vector3(0, 1, 0);
  function clampN(x, a, b) { return x < a ? a : x > b ? b : x; }
  /** turn a bone about the world's vertical axis through its own pivot */
  function turnWorldY(bone, ang) {
    bone.parent.getWorldQuaternion(_aq);
    _aq2.setFromAxisAngle(UPV, ang);
    _aq3.copy(_aq).invert().multiply(_aq2).multiply(_aq);
    bone.quaternion.premultiply(_aq3);
    bone.updateMatrixWorld(true);
  }

  /* ---- a still of him (Me tab): transparent, full body, three-quarter, calm pose ---------------------------------- */
  function still(o) {
    if (!S.ready) return null;
    var w = (o && o.w) || 420, h = (o && o.h) || 640;
    var r = S.renderer, cam = S.camera;
    var saved = { yaw: S.yaw, pr: r.getPixelRatio(), floor: S.floor.visible, pool: S.pool.visible, aspect: cam.aspect, look: S.look, fov: cam.fov };
    // 'portrait' (tests: the likeness measure): the rest pose, his face square to a long lens, turned by o.yaw, or held
    // the way his photo holds it (o.rot: a 3x3 rotation, row-major, in the camera's frame: x right, y up, z to us)
    var portrait = o && o.framing === 'portrait', pose = null, turnQ = S.turn.quaternion.clone();
    // a still for the other look is lit with that look's lights (the backdrop is transparent anyway)
    if (o && o.look && LOOKS[o.look] && o.look !== S.look) setLook(o.look);
    if (S.celeb) { S.celeb.stop(); S.celeb = null; S.idle.enabled = true; S.idle.stopFading().setEffectiveWeight(1).play(); }
    S.idle.time = IDLE_START;
    if (S.base) restorePose();
    S.mixer.update(0);
    S.turn.rotation.y = (o && o.yaw != null ? o.yaw : -24) * DEG - S.facing.idle;
    if (portrait) {
      pose = S.rest.map(function (b) { return [b[0], b[0].position.clone(), b[0].quaternion.clone(), b[0].scale.clone()]; });
      S.rest.forEach(function (b) { b[0].position.copy(b[1]); b[0].quaternion.copy(b[2]); b[0].scale.copy(b[3]); });
      S.turn.rotation.set(0, (o.yaw || 0) * DEG, 0);
      if (o.rot && o.rot.length === 9) {
        var R = o.rot, m4 = new T.Matrix4().set(R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1);
        S.turn.quaternion.premultiply(new T.Quaternion().setFromRotationMatrix(m4));
      }
    }
    S.floor.visible = false; S.pool.visible = false;
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    cam.aspect = w / h;
    // 'bust': waist up (the Me tab's small tile); 'body': boots to hair
    var bust = o && o.framing === 'bust';
    var tanH = Math.tan((cam.fov * DEG) / 2), lo = bust ? 1.08 : -0.04, hi = bust ? 1.95 : 1.92;
    placeCamera(0, (lo + hi) / 2, (hi - lo) / (bust ? 0.98 : 0.94) / (2 * tanH), 0);
    S.scene.updateMatrixWorld();
    if (portrait) {
      var cal = window.__FACE_CAL, fc = new T.Vector3(0, 1.66, 0.12);
      if (cal && cal.p) fc.set((cal.p[3 * 33] + cal.p[3 * 263]) / 2, (cal.p[3 * 168 + 1] + cal.p[3 * 152 + 1]) / 2, cal.p[3 * 168 + 2]);
      S.model.localToWorld(fc);
      cam.fov = o.fov || 16;
      var span = o.span || 0.3, dist = span / (2 * Math.tan((cam.fov * DEG) / 2));
      cam.position.set(fc.x, fc.y, fc.z + dist);
      cam.lookAt(fc);
      cam.updateProjectionMatrix();
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }
    if (S.ready) { spring.s = null; chainReset(S.hairs[S.hair]); updateHair(0.016); }
    r.render(S.scene, cam);
    var url = S.canvas.toDataURL(o && o.png ? 'image/png' : 'image/webp', 0.9);
    // back to the live view
    if (pose) pose.forEach(function (b) { b[0].position.copy(b[1]); b[0].quaternion.copy(b[2]); b[0].scale.copy(b[3]); });
    if (portrait) S.turn.quaternion.copy(turnQ);
    cam.fov = saved.fov;
    if (S.look !== saved.look) setLook(saved.look);
    S.floor.visible = saved.floor; S.pool.visible = saved.pool;
    r.setPixelRatio(saved.pr);
    resize();
    S.yaw = saved.yaw;
    chainReset(S.hairs[S.hair]);
    step(0);
    r.render(S.scene, cam);
    return url;
  }

  /* ---- his skin tone (tone_core.js) and his face (face_core.js) ------------------------------------------------- */
  // the tone: his pick (the Face tab), else the one his photo measured, else the default; S.face: his photo, kept in
  // this page (on the phone) while it shows him, to repaint when he picks another tone
  S.tone = { pick: null, auto: null, measure: null };
  S.face = null;
  function toneId() {
    var H = window.HareefTone;
    if (!H) return null;
    return S.tone.pick != null ? S.tone.pick : S.tone.auto != null ? S.tone.auto : H.DEFAULT;
  }
  function toneState() { return { tone: toneId(), auto: S.tone.auto, pick: S.tone.pick, measure: S.tone.measure }; }
  /** paint the skin: the whole skin in the tone, his face over it if there is one */
  function applySkin() {
    if (!S.skinMat || !S.origSkin || !window.HareefFace) return null;
    var H = window.HareefTone, id = toneId(), f = S.face, opts = {}, k;
    if (f && f.opts) for (k in f.opts) opts[k] = f.opts[k];
    // his expression in the photo (a smile: our closed lips in his mouth's place)
    if (f && f.blend && opts.blend == null) opts.blend = f.blend;
    // the photo's landmark depths (the falloff of its light toward his outline)
    if (f && f.z && opts.z == null) opts.z = f.z;
    // (tests: opts.tone false keeps the first rule, the tone from the photo itself)
    if (H && id != null && opts.tone !== false) opts.tone = H.SWATCHES[id].lab;
    else delete opts.tone;
    // (tests: opts.paint false: his shape alone, the skin without his photo)
    var paint = f && opts.paint !== false;
    var r = window.HareefFace.compose(S.renderer, S.origSkin, paint ? f.image : null, paint ? f.points : null, opts);
    var old = S.faceRT;
    S.faceRT = r.target;
    S.skinMat.map = r.texture;
    S.skinMat.needsUpdate = true;
    if (old) old.dispose();
    r.stats.tone = id;
    return r.stats;
  }
  function toCanvas(im) {
    var c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0);
    return c;
  }
  /* ---- his head shape (shape_core.js): our head bent toward his geometry -------------------------------------------
   * Every mesh near his face (whatever it is: skin, eyes, teeth, lashes, the hair's cap and cards): the vertices the
   * falloff reaches, their rest positions in the calibration's frame (the model's root), and the original positions and
   * normals to go back to. The new positions are written into the meshes' own position buffers (the bind pose), so the
   * skinning and every animation work on his shape as they did on ours; the eyes move as rigid bodies, one per side. */
  var SHAPE = null;
  function shapePrepare() {
    if (SHAPE) return SHAPE;
    var cal = window.__FACE_CAL, Hs = window.HareefShape;
    if (!cal || !cal.p || !cal.mp || !Hs || !S.model) return null;
    var t0 = performance.now();
    S.model.updateMatrixWorld(true);
    var rc = Hs.reach(cal), list = [], seen = [], inv = new T.Matrix4().copy(S.model.matrixWorld).invert(), v = new T.Vector3();
    var mid = 0, q;
    for (q = 0; q < 478; q++) mid += cal.p[3 * q] / 478;
    S.model.traverse(function (o) {
      if (!o.isMesh || !o.geometry) return;
      var g = o.geometry, pos = g.attributes.position;
      if (!pos || seen.indexOf(pos) >= 0) return;
      seen.push(pos);
      var name = ((o.material && o.material.name) || '') + ' ' + o.name;
      var rigid = /high-poly|cornea|eyeball|\beyes?\b/i.test(name) && !/lash|brow/i.test(name);
      var rel = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld), idx = [], fw = [], rp = [], i;
      for (i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(rel);
        var f = Hs.falloff(rc, v.x, v.y, v.z);
        if (f <= 0.001 && !rigid) continue;
        idx.push(i); fw.push(f); rp.push(v.x, v.y, v.z);
      }
      if (!idx.length || (rigid && Math.max.apply(null, fw) <= 0.001)) return;
      var nrm = g.attributes.normal || null, n = pos.count;
      var e = {
        pos: pos, nrm: nrm, geo: g, idx: Int32Array.from(idx), f: Float32Array.from(fw), rp: Float32Array.from(rp), lin: new T.Matrix3().setFromMatrix4(rel).invert(),
        pos0: new Float32Array(3 * n), nrm0: nrm ? new Float32Array(3 * n) : null, rigid: null,
        normals: !rigid && !/hair/i.test(name) && !!g.index && !!nrm, name: o.name,
      };
      for (i = 0; i < n; i++) {
        e.pos0[3 * i] = pos.getX(i); e.pos0[3 * i + 1] = pos.getY(i); e.pos0[3 * i + 2] = pos.getZ(i);
        if (nrm) { e.nrm0[3 * i] = nrm.getX(i); e.nrm0[3 * i + 1] = nrm.getY(i); e.nrm0[3 * i + 2] = nrm.getZ(i); }
      }
      if (rigid) {
        // one body per side of the face: its centre and the most the falloff gives any of its vertices
        var sides = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
        for (var k = 0; k < idx.length; k++) {
          var sd = sides[rp[3 * k] < mid ? 0 : 1];
          sd[0] += rp[3 * k]; sd[1] += rp[3 * k + 1]; sd[2] += rp[3 * k + 2]; sd[3]++; sd[4] = Math.max(sd[4], fw[k]);
        }
        e.rigid = { mid: mid, sides: sides.map(function (sd) { return sd[3] ? [sd[0] / sd[3], sd[1] / sd[3], sd[2] / sd[3], sd[4]] : null; }) };
      }
      if (e.normals) e.acc0 = faceNormals(g, e.pos0);
      list.push(e);
    });
    SHAPE = { list: list, ms: Math.round(performance.now() - t0), verts: list.reduce(function (a, e) { return a + e.idx.length; }, 0) };
    return SHAPE;
  }
  /** area-weighted vertex normals of a geometry for given positions (unnormalised sums) */
  function faceNormals(g, P) {
    var ix = g.index.array, acc = new Float32Array(P.length);
    for (var t = 0; t < ix.length; t += 3) {
      var a = 3 * ix[t], b = 3 * ix[t + 1], c = 3 * ix[t + 2];
      var ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      acc[a] += nx; acc[a + 1] += ny; acc[a + 2] += nz; acc[b] += nx; acc[b + 1] += ny; acc[b + 2] += nz; acc[c] += nx; acc[c + 1] += ny; acc[c + 2] += nz;
    }
    return acc;
  }
  /** his shape on the meshes (fit: HareefShape.fit), or ours back (null): the exact original buffers */
  function shapeApply(fit) {
    var sh = shapePrepare();
    if (!sh) return null;
    var t0 = performance.now(), Hs = window.HareefShape, out = [0, 0, 0], d = new T.Vector3(), moved = 0;
    sh.list.forEach(function (e) {
      var P = e.pos0.slice(), k, i;
      if (fit) {
        if (e.rigid) {
          var mv = e.rigid.sides.map(function (sd) {
            if (!sd) return null;
            Hs.field(fit.model, sd[0], sd[1], sd[2], out);
            return new T.Vector3(out[0] * sd[3], out[1] * sd[3], out[2] * sd[3]).applyMatrix3(e.lin);
          });
          for (k = 0; k < e.idx.length; k++) {
            var t = mv[e.rp[3 * k] < e.rigid.mid ? 0 : 1];
            if (!t) continue;
            i = 3 * e.idx[k];
            P[i] += t.x; P[i + 1] += t.y; P[i + 2] += t.z;
          }
        } else {
          for (k = 0; k < e.idx.length; k++) {
            Hs.field(fit.model, e.rp[3 * k], e.rp[3 * k + 1], e.rp[3 * k + 2], out);
            var f = e.f[k];
            d.set(out[0] * f, out[1] * f, out[2] * f).applyMatrix3(e.lin);
            i = 3 * e.idx[k];
            P[i] += d.x; P[i + 1] += d.y; P[i + 2] += d.z;
            moved = Math.max(moved, d.length());
          }
        }
      }
      for (i = 0; i < e.pos.count; i++) e.pos.setXYZ(i, P[3 * i], P[3 * i + 1], P[3 * i + 2]);
      e.pos.needsUpdate = true;
      if (e.nrm0) {
        if (fit && e.normals) {
          // the normals turn by as much as the surface did: (new - old) of the computed ones, on the original normals
          // (whatever the original normals did at the UV seams, the computed pair does the same and cancels)
          var A1 = faceNormals(e.geo, P), A0 = e.acc0;
          for (i = 0; i < e.pos.count; i++) {
            var j = 3 * i, l1 = Math.hypot(A1[j], A1[j + 1], A1[j + 2]) || 1, l0 = Math.hypot(A0[j], A0[j + 1], A0[j + 2]) || 1;
            var nx = e.nrm0[j] + A1[j] / l1 - A0[j] / l0, ny = e.nrm0[j + 1] + A1[j + 1] / l1 - A0[j + 1] / l0, nz = e.nrm0[j + 2] + A1[j + 2] / l1 - A0[j + 2] / l0;
            var ln = Math.hypot(nx, ny, nz) || 1;
            e.nrm.setXYZ(i, nx / ln, ny / ln, nz / ln);
          }
        } else for (i = 0; i < e.pos.count; i++) e.nrm.setXYZ(i, e.nrm0[3 * i], e.nrm0[3 * i + 1], e.nrm0[3 * i + 2]);
        e.nrm.needsUpdate = true;
      }
    });
    S.shapeOn = !!fit;
    return { meshes: sh.list.map(function (e) { return e.name + ':' + e.idx.length; }).join(' '), prepMs: sh.ms, applyMs: Math.round(performance.now() - t0), movedMm: Math.round(moved * 10000) / 10 };
  }
  /** his shape from his landmarks (f: the face of setFace), or null when there is none to fit (no landmarks, a test
   *  that asks for the old head: opts.shape false) */
  function shapeFor(f, c) {
    var cal = window.__FACE_CAL;
    if (!f || !window.HareefShape || !cal || !cal.mp || (f.opts && f.opts.shape === false)) return null;
    return window.HareefShape.fit({ points: f.points, z: f.z, w: c.width, h: c.height, matrix: f.matrix, blend: f.blend }, cal, f.opts && f.opts.shapeOpts);
  }

  /** f: { image, points: 478 (x, y) fractions, z?: 478 depths, matrix?: 16, blend?: {name: score}, opts? }: his tone
   *  measured on the photo (the auto pick), his face painted into the skin and his head shape fitted (shape_core.js;
   *  without z and the pose matrix, from x, y alone); null: back to the default head (exactly), in his pick or the
   *  default tone. Returns the colour measures (for the tests and the app: stats.toneAuto, stats.measure) and the
   *  shape fit's (stats.shape). */
  function setFace(f) {
    if (!S.skinMat || !S.origSkin) return null;
    var st;
    if (f) {
      var c = toCanvas(f.image), m = null, hm = null, px = null;
      try { px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; } catch (e) { px = null; }
      if (window.HareefTone && px) {
        try { m = window.HareefTone.measure(px, c.width, c.height, f.points); } catch (e) { m = null; }
      }
      // his hair colour and cut from the photo engine's hair mask (white-balanced like his skin)
      if (window.HareefHair && px && f.hair) {
        try { hm = window.HareefHair.measure(px, c.width, c.height, f.points, f.hair, m ? m.gains : null); } catch (e) { hm = null; }
      }
      S.hairCol.auto = hm && hm.color != null ? hm.color : null;
      S.hairCol.measure = hm;
      S.hairStyle.auto = hm ? hm.style : null;
      S.face = { image: c, points: f.points, opts: f.opts, blend: f.blend, z: f.z };
      S.tone.auto = m ? m.swatch : null;
      S.tone.measure = m;
      var fit = null, shapeSt = null;
      try {
        fit = shapeFor(f, c);
        shapeSt = shapeApply(fit);
        if (shapeSt && fit) shapeSt.fit = fit.stats;
      } catch (e) {
        try { shapeApply(null); } catch (e2) { /* ours stays */ }
        shapeSt = { error: String(e && e.message) };
      }
    } else {
      if (S.shapeOn) shapeApply(null);
      S.face = null;
      S.tone.auto = null;
      S.tone.measure = null;
      S.hairCol.auto = null;
      S.hairCol.measure = null;
      S.hairStyle.auto = null;
    }
    if (S.ready) { applyHairColor(); setHair(styleId(), false); }
    try {
      st = applySkin();
    } catch (e) {
      // his face did not go on: the default head, still in his tone
      S.face = null; S.faceOn = false;
      try { if (S.shapeOn) shapeApply(null); } catch (e3) { /* ours stays */ }
      try { applySkin(); } catch (e2) { /* the baked skin stays */ }
      throw e;
    }
    S.faceOn = !!f;
    if (st) { st.toneAuto = S.tone.auto; st.tonePick = S.tone.pick; st.measure = S.tone.measure; st.hair = hairState(); if (f) st.shape = shapeSt; }
    return st;
  }
  /** his pick of the eight tones (0 very fair .. 7 deep brown), or null: the one his photo measured, or the default */
  function setTone(i) {
    var H = window.HareefTone;
    var v = i == null || !H ? null : Math.max(0, Math.min(H.SWATCHES.length - 1, Math.round(Number(i)) || 0));
    if (v !== S.tone.pick) {
      S.tone.pick = v;
      if (S.ready) applySkin();
    }
    return toneState();
  }

  /** test hook: the painted face region of the skin texture as a PNG data URL (u0, v0, u1, v1 in UV) */
  function faceDebug(box) {
    if (!S.faceRT) return null;
    var b = box || [0.78, 0.37, 0.97, 0.66], W = S.faceRT.width, H = S.faceRT.height;
    var x = Math.round(b[0] * W), y = Math.round(b[1] * H), w = Math.round((b[2] - b[0]) * W), h = Math.round((b[3] - b[1]) * H);
    var px = new Uint8Array(w * h * 4);
    S.renderer.readRenderTargetPixels(S.faceRT, x, y, w, h, px);
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'), d = g.createImageData(w, h);
    d.data.set(px);
    g.putImageData(d, 0, 0);
    return c.toDataURL('image/png');
  }

  /** test hook: try lighting, the skin's rim and a style's card trim without a repack */
  function tune(o) {
    if (o.hairMode) { S.hairMode = o.hairMode; spring.s = null; chainReset(S.hairs[S.hair]); }
    if (o.chain) Object.keys(o.chain).forEach(function (st) { if (CHAIN[st]) Object.keys(o.chain[st]).forEach(function (k) { CHAIN[st][k] = o.chain[st][k]; }); });
    // a quick turntable flick (deg/s), as a finger would leave it
    if (o.flick != null) S.yawVel = o.flick * DEG;
    // a run-in (tests): he runs in from behind, a running bounce on his hips, and stops at his mark
    if (o.runin) S.runin = { t: 0, dur: o.runin.dur || 1.3, from: o.runin.from || -2.2 };
    if (o.light) Object.keys(o.light).forEach(function (lk) { Object.keys(o.light[lk]).forEach(function (k) { LOOKS[lk][k] = o.light[lk][k]; }); });
    if (o.light) setLook(S.look);
    if (o.skinRim != null && S.skinMat && S.skinMat.userData.rimScale) S.skinMat.userData.rimScale.value = o.skinRim;
    if (o.trim && S.hairs && S.hairs[o.trim.style]) trimCards(S.hairs[o.trim.style], o.trim);
    // other swatch albedos ([L, a, b] per swatch, null keeps one), to compare palettes in one run
    if (o.swatches && window.HareefTone) { o.swatches.forEach(function (l, i) { if (l) window.HareefTone.SWATCHES[i].lab = l; }); applySkin(); }
  }

  /** test: does his face read as the same skin as the body where they meet? One frame as it is drawn, and a second
   *  with each pixel's skin UV; for points across the edge of the face (HareefFace.edgePairs: cheek, jaw, chin,
   *  temples) the mean Lab of the drawn pixels just inside the face and just outside it, and their distance (CIE76).
   *  Twice: lit as drawn (the light also changes across a few centimetres of cheek), and unlit (the skin's own colour
   *  as the camera sees it, the light taken out). */
  function edgeCheck() {
    if (!S.ready || !window.HareefFace) return null;
    var pairs = window.HareefFace.edgePairs(), lab = window.HareefFace.lab;
    var r = S.renderer, size = r.getDrawingBufferSize(new T.Vector2()), w = size.x, h = size.y;
    var gl = r.getContext(), px = new Uint8Array(w * h * 4), flat = new Uint8Array(w * h * 4), uvpx = new Uint8Array(w * h * 4);
    r.setRenderTarget(null);
    r.render(S.scene, S.camera);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    var unlit = new T.MeshBasicMaterial({ map: S.skinMat.map, toneMapped: false });
    var keepM = [];
    S.scene.traverse(function (o) { if (o.isMesh && o.material === S.skinMat) { keepM.push(o); o.material = unlit; } });
    r.render(S.scene, S.camera);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, flat);
    keepM.forEach(function (o) { o.material = S.skinMat; });
    unlit.dispose();
    var uvMat = new T.ShaderMaterial({
      vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying vec2 vUv2;\nvoid main() {\n vUv2 = uv;\n' +
        '#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n#include <project_vertex>\n}\n',
      fragmentShader: 'varying vec2 vUv2;\nvoid main() { vec2 u = clamp( vUv2, 0.0, 0.999 ) * 255.0; gl_FragColor = vec4( floor( u.x ) / 255.0, fract( u.x ), floor( u.y ) / 255.0, fract( u.y ) ); }\n',
      blending: T.NoBlending,
    });
    var black = new T.MeshBasicMaterial({ color: 0x000000, blending: T.NoBlending });
    var saved = [];
    S.scene.traverse(function (o) {
      if (!o.isMesh) return;
      saved.push([o, o.material]);
      o.material = o.material === S.skinMat ? uvMat : black;
    });
    var rt = new T.WebGLRenderTarget(w, h, { depthBuffer: true });
    var cc = r.getClearColor(new T.Color()), ca = r.getClearAlpha(), prevTM = r.toneMapping;
    r.toneMapping = T.NoToneMapping;
    r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(S.scene, S.camera);
    r.readRenderTargetPixels(rt, 0, 0, w, h, uvpx);
    r.setRenderTarget(null); r.setClearColor(cc, ca); r.toneMapping = prevTM;
    saved.forEach(function (s) { s[0].material = s[1]; });
    rt.dispose(); uvMat.dispose(); black.dispose();
    var acc = pairs.map(function () { return { i: [0, 0, 0, 0], o: [0, 0, 0, 0], fi: [0, 0, 0, 0], fo: [0, 0, 0, 0] }; });
    for (var k = 0; k < w * h; k++) {
      var q = k * 4;
      if (!uvpx[q] && !uvpx[q + 2]) continue;
      var u = (uvpx[q] + uvpx[q + 1] / 255) / 255, v = (uvpx[q + 2] + uvpx[q + 3] / 255) / 255;
      for (var j = 0; j < pairs.length; j++) {
        var P = pairs[j], R2 = P.r * P.r, side = null;
        var di = (u - P.inside[0]) * (u - P.inside[0]) + (v - P.inside[1]) * (v - P.inside[1]);
        var dO = (u - P.outside[0]) * (u - P.outside[0]) + (v - P.outside[1]) * (v - P.outside[1]);
        var fside = null;
        if (di < R2) { side = acc[j].i; fside = acc[j].fi; } else if (dO < R2) { side = acc[j].o; fside = acc[j].fo; }
        if (!side) continue;
        var L = lab(px[q], px[q + 1], px[q + 2]), F = lab(flat[q], flat[q + 1], flat[q + 2]);
        side[0] += L[0]; side[1] += L[1]; side[2] += L[2]; side[3]++;
        fside[0] += F[0]; fside[1] += F[1]; fside[2] += F[2]; fside[3]++;
      }
    }
    // the face's inside against his neck, mean lightness, lit and unlit: the inside by UV (plain skin well inside the
    // outline), the neck on screen (skin below the chin, not the face)
    var RG = window.HareefFace.regions ? window.HareefFace.regions() : null, reg = null;
    if (RG) {
      var near = function (a, rr) { return function (u, v) { return (u - a[0]) * (u - a[0]) + (v - a[1]) * (v - a[1]) < rr * rr; }; };
      var isChin = near(RG.chin, RG.r), isTop = near(RG.top, RG.r), ch = [0, 0, 0], tp = [0, 0, 0], kk, uu, vv, qq;
      var inn = [0, 0, 0, 0], innF = [0, 0, 0, 0], R2i = RG.r * RG.r;
      for (kk = 0; kk < w * h; kk++) {
        qq = kk * 4;
        if (!uvpx[qq] && !uvpx[qq + 2]) continue;
        uu = (uvpx[qq] + uvpx[qq + 1] / 255) / 255; vv = (uvpx[qq + 2] + uvpx[qq + 3] / 255) / 255;
        if (isChin(uu, vv)) { ch[0] += kk % w; ch[1] += Math.floor(kk / w); ch[2]++; }
        if (isTop(uu, vv)) { tp[0] += kk % w; tp[1] += Math.floor(kk / w); tp[2]++; }
        for (var ii = 0; ii < RG.inside.length; ii++) {
          var pI = RG.inside[ii];
          if ((uu - pI[0]) * (uu - pI[0]) + (vv - pI[1]) * (vv - pI[1]) < R2i) {
            var Li = lab(px[qq], px[qq + 1], px[qq + 2]), Fi = lab(flat[qq], flat[qq + 1], flat[qq + 2]);
            inn[0] += Li[0]; inn[3]++; innF[0] += Fi[0]; innF[3]++;
            break;
          }
        }
      }
      if (ch[2] > 5 && tp[2] > 5 && inn[3] > 50) {
        var cx = ch[0] / ch[2], cy = ch[1] / ch[2], Fh = Math.hypot(tp[0] / tp[2] - cx, tp[1] / tp[2] - cy), nk = [0, 0], nkF = 0, bx = RG.box, mg = 0.01;
        for (kk = 0; kk < w * h; kk++) {
          qq = kk * 4;
          if (!uvpx[qq] && !uvpx[qq + 2]) continue;
          var X = kk % w, Y = Math.floor(kk / w);
          // the pixel rows run bottom-up: below the chin is fewer rows
          if (Y > cy - 0.12 * Fh || Y < cy - 0.45 * Fh || Math.abs(X - cx) > 0.25 * Fh) continue;
          uu = (uvpx[qq] + uvpx[qq + 1] / 255) / 255; vv = (uvpx[qq + 2] + uvpx[qq + 3] / 255) / 255;
          if (uu > bx[0] - mg && uu < bx[2] + mg && vv > bx[1] - mg && vv < bx[3] + mg) continue;
          nk[0] += lab(px[qq], px[qq + 1], px[qq + 2])[0]; nk[1]++; nkF += lab(flat[qq], flat[qq + 1], flat[qq + 2])[0];
        }
        if (nk[1] > 50) reg = { inside: Math.round((inn[0] / inn[3]) * 10) / 10, neck: Math.round((nk[0] / nk[1]) * 10) / 10, dL: Math.round((inn[0] / inn[3] - nk[0] / nk[1]) * 10) / 10,
          dLunlit: Math.round((innF[0] / innF[3] - nkF / nk[1]) * 10) / 10, px: [inn[3], nk[1]] };
      }
    }
    var out = [], sum = 0, sumF = 0, n = 0;
    var r1 = function (x) { return Math.round(x * 10) / 10; };
    var mean = function (a) { return [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; };
    pairs.forEach(function (P, j) {
      var a = acc[j].i, b = acc[j].o;
      if (a[3] < 25 || b[3] < 25) { out.push({ name: P.name, seen: [a[3], b[3]] }); return; }
      var mi = mean(a), mo = mean(b), fi = mean(acc[j].fi), fo = mean(acc[j].fo);
      var dE = Math.hypot(mi[0] - mo[0], mi[1] - mo[1], mi[2] - mo[2]), dF = Math.hypot(fi[0] - fo[0], fi[1] - fo[1], fi[2] - fo[2]);
      out.push({ name: P.name, dE: r1(dE), dEunlit: r1(dF), inside: mi.map(r1), outside: mo.map(r1), unlitIn: fi.map(r1), unlitOut: fo.map(r1), seen: [a[3], b[3]] });
      sum += dE; sumF += dF; n++;
    });
    return { points: out, mean: n ? r1(sum / n) : null, meanUnlit: n ? r1(sumF / n) : null, face: !!S.faceOn, neck: reg };
  }

  function dispose() {
    if (S.disposed) return;
    S.disposed = true;
    cancelAnimationFrame(S.raf);
    var seen = new Set();
    if (S.scene) S.scene.traverse(function (o) {
      if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
      var ms = o.material ? [].concat(o.material) : [];
      ms.forEach(function (m) {
        if (seen.has(m)) return;
        seen.add(m);
        for (var k in m) { var v = m[k]; if (v && v.isTexture && !seen.has(v)) { seen.add(v); v.dispose(); } }
        m.dispose();
      });
    });
    Object.keys(S.masks).forEach(function (k) { if (S.masks[k].tex) S.masks[k].tex.dispose(); });
    if (S.envRT) S.envRT.dispose();
    if (S.faceRT) S.faceRT.dispose();
    if (S.origSkin) S.origSkin.dispose();
    S.face = null;
    if (S.renderer) { S.renderer.dispose(); S.renderer.forceContextLoss(); }
  }

  function peakMm() { var p = Math.round(S.hairPeak * 10000) / 10; S.hairPeak = 0; return p; }
  function ampMm() { var a = S.hairAmp[1] ? Math.round(Math.sqrt(S.hairAmp[0] / S.hairAmp[1]) * 10000) / 10 : 0; S.hairAmp = [0, 0]; return a; }

  window.HareefLook = {
    init: init, loadModel: loadModel, setLook: setLook, setKit: setKit, setHair: setHair, setFrame: setFrame,
    addMask: addMask, celebrate: celebrate, still: still, dispose: dispose, info: info, setFace: setFace, setTone: setTone, toneState: toneState, setHairPick: setHairPick, setHairColor: setHairColor, hairState: hairState, faceDebug: faceDebug, setHairRim: setHairRim, edgeCheck: edgeCheck, tune: tune,
    fps: function () { return Math.round(S.fps.value); },
    setYaw: function (deg) { S.yaw = deg * DEG; S.yawVel = 0; },
    pause: function (p) { S.paused = !!p; },
    /** test hook: jump the clock (seconds) so a shot catches a later pose */
    advance: function (s) { var n = Math.round(s * 60); for (var i = 0; i < n; i++) step(1 / 60); if (S.ready) S.renderer.render(S.scene, S.camera); },
    onEvent: function (fn) { S.onEvent = fn; },
    state: function () { return { ready: S.ready, look: S.look, hair: S.hair, kit: S.kit && S.kit.id, framing: S.framing, yaw: Math.round(S.yaw / DEG), fps: Math.round(S.fps.value), celebrating: !!S.celeb, hairMode: S.hairMode, hairMs: Math.round(S.hairMs.value * 1000) / 1000, hairPeakMm: peakMm(), hairRmsMm: ampMm(), face: !!S.faceOn, shape: !!S.shapeOn, tone: toneId(), toneAuto: S.tone.auto, tonePick: S.tone.pick, hairColor: colorId(), hairAuto: S.hairStyle.auto, hairColorAuto: S.hairCol.auto }; },
  };
})();
