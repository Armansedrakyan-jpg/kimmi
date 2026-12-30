import * as THREE from './assets/vendor/three/three.module.min.js';

function glassGeometry() {
    const profile = [
        [0, .08], [.59, .08], [.67, .095], [.71, .13], [.727, .19], [.735, .27],
        [.754, .49], [.775, .80], [.798, 1.15], [.819, 1.53], [.836, 1.88],
        [.837, 1.97], [.827, 2.006], [.807, 2.019], [.783, 2.011], [.769, 1.983],
        [.765, 1.93], [.749, 1.55], [.728, 1.15], [.704, .75], [.682, .43], [.657, .34], [.60, .30], [0, .30]
    ];
    const sides = 192;
    const vertices = [];
    const faces = [];
    profile.forEach(([radius, height], ring) => {
        for (let i = 0; i < sides; i++) {
            const angle = i * Math.PI * 2 / sides;
            const fade = Math.min(1, Math.max(0, (height - .13) * 6), Math.max(0, (1.99 - height) * 8));
            const rib = ring < 12 ? .041 * fade * Math.pow(.5 + .5 * Math.cos(angle * 24), 2) : 0;
            vertices.push(Math.sin(angle) * (radius + rib), height, Math.cos(angle) * (radius + rib));
            if (ring === profile.length - 1) continue;
            const a = ring * sides + i;
            const b = ring * sides + (i + 1) % sides;
            faces.push(a, b, a + sides, b, b + sides, a + sides);
        }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    return geometry;
}

function studioMap(renderer) {
    const studio = new THREE.Scene();
    studio.background = new THREE.Color('#3b332e');

    function panel(position, width, height, color, intensity) {
        const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
        material.color.multiplyScalar(intensity);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
        mesh.position.set(...position);
        mesh.lookAt(0, .75, 0);
        studio.add(mesh);
    }

    panel([4, 5, 5], 4, 5, '#fff1dc', 3.8);
    panel([-4, 2, -3], 2, 5, '#ffa447', 4.6);
    panel([4, 2, -4], 2, 4, '#9c7acf', 3.5);
    panel([-3, 3, 4], .8, 4, '#ffcc93', 2.6);
    panel([0, 6, 0], 4, 3, '#ffe7cd', 2.3);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const map = pmrem.fromScene(studio, .04, .1, 24);
    pmrem.dispose();
    studio.children.forEach((mesh) => { mesh.geometry.dispose(); mesh.material.dispose(); });
    return map;
}

function buildScene(renderer) {
    const world = new THREE.Scene();
    world.environment = studioMap(renderer).texture;
    world.environmentIntensity = 1.12;
    world.add(new THREE.HemisphereLight('#ffe9d3', '#271b30', 1.15));

    function spot(color, intensity, x, y, z) {
        const light = new THREE.DirectionalLight(color, intensity);
        light.position.set(x, y, z);
        world.add(light);
    }

    spot('#ffe3be', 2.6, 4, 6, 4);
    spot('#ff9f37', 2.5, -4, 3, -2);
    spot('#ad92fa', 2.1, 2, 3, -4);

    const group = new THREE.Group();
    world.add(group);

    function add(geometry, material, parent = group) {
        const mesh = new THREE.Mesh(geometry, material);
        parent.add(mesh);
        return mesh;
    }

    const plinth = new THREE.MeshStandardMaterial({ color: '#252027', roughness: .39, metalness: .74 });
    const plinthProfile = [[0, -.30], [1.20, -.30], [1.25, -.27], [1.27, -.23], [1.27, -.03], [1.24, .03], [1.19, .055], [0, .055]];
    add(new THREE.LatheGeometry(plinthProfile.map(([x, y]) => new THREE.Vector2(x, y)), 100), plinth);
    const band = new THREE.MeshStandardMaterial({ color: '#875431', roughness: .32, metalness: .78 });
    const trim = add(new THREE.TorusGeometry(1.269, .009, 6, 100), band);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = -.205;

    const vessel = new THREE.Group();
    group.add(vessel);
    const liquid = new THREE.MeshStandardMaterial({ color: '#8e300c', roughness: .22, metalness: .32 });
    const fill = [[0, .294], [.64, .294], [.655, .35], [.674, .51], [.699, .91], [.712, 1.13], [.718, 1.18], [.697, 1.163], [.58, 1.152], [0, 1.152]];
    add(new THREE.LatheGeometry(fill.map(([x, y]) => new THREE.Vector2(x, y)), 80), liquid, vessel);
    const ice = new THREE.MeshPhysicalMaterial({ color: '#f8bb80', roughness: .25, metalness: .19, clearcoat: 1, clearcoatRoughness: .14 });
    const cube = add(new THREE.BoxGeometry(.52, .52, .52), ice, vessel);
    cube.position.set(.12, 1.23, .05);
    cube.rotation.set(.32, .28, -.35);
    const second = add(new THREE.BoxGeometry(.37, .37, .37), ice, vessel);
    second.position.set(-.31, 1.19, -.12);
    second.rotation.set(.28, -.31, .22);

    const glass = new THREE.MeshPhysicalMaterial({
        color: '#ffd29e', roughness: .12, transmission: .95, thickness: .29, ior: 1.46,
        attenuationColor: '#ca601e', attenuationDistance: .59, clearcoat: .45, clearcoatRoughness: .1,
        envMapIntensity: 1.44, specularIntensity: 1
    });
    add(glassGeometry(), glass, vessel);
    const lip = add(new THREE.TorusGeometry(.804, .009, 8, 128), new THREE.MeshPhysicalMaterial({ color: '#c88e62', metalness: .35, roughness: .20, clearcoat: 1 }), vessel);
    lip.position.y = 2.013;
    lip.rotation.x = Math.PI / 2;
    return { world, group, vessel };
}

export function startScene(container, motionButton, motionPreference) {
    const canvas = container.querySelector('canvas');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!context) return;

    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    renderer.setClearColor(0, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.13;
    renderer.transmissionResolutionScale = 1;
    const { world, group, vessel } = buildScene(renderer);
    const camera = new THREE.OrthographicCamera();
    camera.position.set(3.9, 3.05, 7);
    camera.lookAt(0, .86, 0);

    let animation = 0;
    let lastTime = 0;
    let visible = true;
    let lost = false;
    let paused = false;
    let spin = .42;
    let pointerX = 0;
    let pointerY = 0;
    let drag = null;
    let manual = 0;
    let manualTarget = 0;
    let scrollSpin = 0;
    const label = motionButton.querySelector('.motion-label');
    const icon = motionButton.firstElementChild;

    function draw() {
        vessel.rotation.y = spin + manual + scrollSpin;
        renderer.render(world, camera);
    }

    function resize() {
        if (lost) return;
        const { width, height } = container.getBoundingClientRect();
        if (!width || !height) return;
        const aspect = width / height;
        const half = Math.max(1.52, 1.43 / aspect);
        camera.left = -half * aspect;
        camera.right = half * aspect;
        camera.top = half;
        camera.bottom = -half;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
        if (visible && !document.hidden) draw();
    }

    function sync() {
        cancelAnimationFrame(animation);
        animation = 0;
        lastTime = 0;
        motionButton.hidden = lost || motionPreference.matches;
        motionButton.setAttribute('aria-pressed', String(paused));
        label.textContent = paused ? 'Продолжить' : 'Пауза';
        icon.textContent = paused ? '▷' : 'Ⅱ';
        if (lost || !visible || document.hidden) return;
        if (motionPreference.matches || paused) {
            if (motionPreference.matches) group.rotation.set(0, 0, 0);
            draw();
            return;
        }
        animation = requestAnimationFrame(tick);
    }

    function tick(time) {
        const dt = lastTime ? Math.min((time - lastTime) / 1000, .045) : 0;
        lastTime = time;
        spin = (spin + dt * .31) % (Math.PI * 2);
        manual = THREE.MathUtils.damp(manual, manualTarget, 14, dt);
        group.rotation.x = THREE.MathUtils.damp(group.rotation.x, pointerY * .13, 5, dt);
        group.rotation.y = THREE.MathUtils.damp(group.rotation.y, pointerX * .28, 5, dt);
        draw();
        animation = requestAnimationFrame(tick);
    }

    const stage = container.parentElement;
    stage.addEventListener('pointermove', (event) => {
        if (paused || motionPreference.matches || lost) return;
        if (event.pointerType !== 'mouse') {
            if (drag?.id !== event.pointerId) return;
            manualTarget += (event.clientX - drag.x) * .013;
            drag.x = event.clientX;
            return;
        }
        const bounds = stage.getBoundingClientRect();
        pointerX = THREE.MathUtils.clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1);
        pointerY = THREE.MathUtils.clamp((event.clientY - bounds.top) / bounds.height * 2 - 1, -1, 1);
    });
    stage.addEventListener('pointerleave', () => { pointerX = pointerY = 0; });
    container.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'touch' || !event.isPrimary || paused || motionPreference.matches || lost) return;
        // Keep the angles small without a visible jump after several turns.
        const turns = Math.trunc(manual / (Math.PI * 2)) * Math.PI * 2;
        manual -= turns;
        manualTarget -= turns;
        drag = { id: event.pointerId, x: event.clientX };
        container.setPointerCapture(event.pointerId);
    });
    container.addEventListener('lostpointercapture', () => { drag = null; });
    motionButton.addEventListener('click', () => { paused = !paused; sync(); });
    // Прокрутка главного экрана докручивает стакан (событие шлёт script.js).
    addEventListener('kimmi:scroll', (event) => {
        scrollSpin = event.detail * Math.PI * 1.25;
        if (!animation && visible && !lost) draw();
    });
    motionPreference.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        lost = true;
        container.classList.remove('is-live');
        sync();
    });
    canvas.addEventListener('webglcontextrestored', () => {
        world.environment = studioMap(renderer).texture;
        lost = false;
        resize();
        container.classList.add('is-live');
        sync();
    });

    new ResizeObserver(resize).observe(container);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(container);
    resize();
    container.classList.add('is-live');
    sync();
}