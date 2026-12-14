const mountPetroScene = (stage) => {
  if (!window.THREE) return null;
  const T = window.THREE;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(33.8, 16 / 9, 1, 4500);
  const harbor = new T.Group();
  scene.add(harbor, new T.HemisphereLight(0xd6efff, 0x52676e, 2.45));
  const daylight = new T.DirectionalLight(0xffebc6, 2.6);
  daylight.position.set(-175, 240, 115);
  scene.add(daylight);
  const fill = new T.DirectionalLight(0x77c9ff, 1.15);
  fill.position.set(185, 65, -140);
  scene.add(fill);

  const metal = (color, roughness = 0.7) =>
    new T.MeshStandardMaterial({ color, roughness, metalness: 0.22 });
  const materials = {
    ground: metal(0x253944),
    asphalt: metal(0x33454d),
    wall: metal(0x17252e),
    tank: metal(0x8098a1, 0.42),
    cap: metal(0x526d82),
    band: metal(0x294453),
    pipe: metal(0xa69974, 0.43),
    building: metal(0x5d7b89),
    concrete: metal(0x627079),
    stack: metal(0xbdc8c8),
    stackBand: metal(0xa95f51),
    vessel: metal(0x344f62),
    deck: metal(0x7d6256),
    white: metal(0xb7c9ce),
    paint: new T.MeshBasicMaterial({ color: 0x81969c }),
    safety: new T.MeshBasicMaterial({ color: 0xe7ae64 }),
    light: new T.MeshBasicMaterial({ color: 0x8ceafa }),
  };
  const boxGeometry = new T.BoxGeometry(1, 1, 1);
  const cylinderGeometry = new T.CylinderGeometry(1, 1, 1, 24);
  const mesh = (geometry, material, x, y, z, w, h, d, parent = harbor) => {
    const object = new T.Mesh(geometry, material);
    object.position.set(x, y, z);
    object.scale.set(w, h, d);
    parent.add(object);
    return object;
  };
  const box = (material, x, y, z, w, h, d, parent) =>
    mesh(boxGeometry, material, x, y, z, w, h, d, parent);
  const cylinder = (material, x, y, z, radius, h, parent) =>
    mesh(cylinderGeometry, material, x, y, z, radius, h, radius, parent);
  const wire = (color, opacity, points, parent = harbor, loop = false) => {
    const geometry = new T.BufferGeometry().setFromPoints(
      points.map((p) => new T.Vector3(...p)),
    );
    const material = new T.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
    });
    const line = loop
      ? new T.LineLoop(geometry, material)
      : new T.Line(geometry, material);
    parent.add(line);
    return line;
  };
  const pipe = (
    from,
    to,
    radius = 0.85,
    material = materials.pipe,
    parent = harbor,
  ) => {
    const start = new T.Vector3(...from);
    const end = new T.Vector3(...to);
    const middle = start.clone().lerp(end, 0.5);
    const object = cylinder(
      material,
      middle.x,
      middle.y,
      middle.z,
      radius,
      start.distanceTo(end),
      parent,
    );
    object.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      end.sub(start).normalize(),
    );
  };

  const sky = new T.Mesh(
    new T.SphereGeometry(2060, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader:
        "varying vec3 direction; void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 direction;
      void main(){
        vec3 dir=normalize(direction);
        float band=exp(-abs(dir.y)*12.);
        float light=pow(max(dot(dir,normalize(vec3(-.30,0.,-.96))),0.),4.);
        vec3 base=mix(vec3(.035,.088,.17),vec3(.11,.22,.35),band);
        base+=band*light*vec3(.22,.28,.32);
        gl_FragColor=vec4(base,1.);
      }`,
    }),
  );
  scene.add(sky);

  const water = new T.ShaderMaterial({
    vertexShader:
      "varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 p;
      void main(){
        float light=exp(-length(p*vec2(.0027,.0045)))*.72;
        float bands=sin(.36*p.y+sin(.17*p.x)*.9)*.5+.5;
        float waves=pow(bands,11.)*(sin(.13*p.x+.07*p.y)*.5+.5);
        float haze=smoothstep(180.,1250.,length(p));
        vec3 color=mix(vec3(.030,.075,.121),vec3(.10,.21,.293),light);
        color=mix(color,vec3(.15,.25,.36),haze*.88);
        color+=waves*light*vec3(.035,.068,.10);
        gl_FragColor=vec4(color,1.);
      }`,
  });
  const sea = new T.Mesh(new T.PlaneGeometry(3800, 3600), water);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -6;
  scene.add(sea);

  // The distant coastline connects the terminal to the surrounding harbor.
  const shore = new T.Shape(
    [
      [-690, 236],
      [-475, 215],
      [-330, 250],
      [-230, 220],
      [-173, 238],
      [-67, 190],
      [19, 206],
      [119, 236],
      [300, 207],
      [560, 281],
      [680, 424],
      [-680, 458],
    ].map(([x, z]) => new T.Vector2(x, z)),
  );
  const shoreSurface = new T.Mesh(
    new T.ExtrudeGeometry(shore, { depth: 7, bevelEnabled: false }),
    metal(0x204053),
  );
  shoreSurface.rotation.x = -Math.PI / 2;
  shoreSurface.position.y = -4;
  harbor.add(shoreSurface);
  for (let i = 0; i < 32; i++) {
    const x = -570 + i * 27;
    const z = -276 - 34 * Math.cos(i * 0.41);
    const height = 4 + ((i * 17) % 13);
    box(materials.band, x, 3 + height / 2, z, 13 + (i % 4) * 2, height, 10);
    if (i % 3 === 0)
      box(materials.safety, x, 4 + height * 0.65, z + 5.1, 3, 0.52, 0.18);
  }
  box(materials.concrete, -58, 1.3, -144, 12, 4.8, 108);
  for (const x of [-61, -55])
    pipe([x, 5.5, -197], [x, 5.5, -91], 0.74, materials.pipe);

  box(materials.wall, -16, -2, -13, 350, 8, 162);
  box(materials.ground, -16, 2.2, -13, 348, 1.5, 160);
  box(materials.asphalt, -18, 3.1, 48, 347, 0.3, 22);
  box(materials.asphalt, -16, 3.1, -31, 330, 0.3, 12);
  box(materials.asphalt, -21, 3.1, -9, 15, 0.3, 113);
  wire(
    0x78abc3,
    0.68,
    [
      [-190, 3.3, -93],
      [158, 3.3, -93],
      [158, 3.3, 67],
      [-190, 3.3, 67],
    ],
    harbor,
    true,
  );
  for (let x = -180; x < 145; x += 11) {
    box(materials.paint, x, 3.31, 49, 5, 0.12, 0.24);
    box(materials.paint, x, 3.31, -31, 5, 0.12, 0.24);
  }
  for (let x = -182; x < 151; x += 13)
    box(materials.safety, x, 3.48, 64, 4.4, 0.25, 0.65);

  function tank(x, z, radius, height) {
    cylinder(materials.concrete, x, 3.35, z, radius + 1.15, 0.7);
    cylinder(materials.tank, x, 3.5 + height / 2, z, radius, height);
    cylinder(materials.cap, x, height + 3.8, z, radius * 0.985, 0.7);
    cylinder(materials.band, x, height + 2.65, z, radius * 1.012, 0.65);
    cylinder(materials.cap, x, height + 4.7, z, radius * 0.23, 1.1);
    for (const step of [0.32, 0.65])
      cylinder(materials.cap, x, 3.5 + height * step, z, radius * 1.003, 0.16);
    pipe([x + radius, 4, z], [x + radius, height + 4, z], 0.33, materials.pipe);
  }
  for (const [x, z, radius, height] of [
    [-157, -64, 14, 12],
    [-121, -64, 13, 14],
    [-86, -64, 13, 12],
    [-154, -6, 12, 9],
    [-120, -6, 10, 11],
    [-90, -5, 12, 12],
    [-55, 15, 9, 11],
    [70, -63, 12, 11],
    [103, -64, 13, 13],
    [139, -64, 10, 9],
    [76, -6, 10, 9],
    [105, -5, 12, 10],
    [138, -6, 9, 10],
  ])
    tank(x, z, radius, height);
  for (const x of [-171, -137, -102, -69, 65, 97, 132]) {
    box(materials.wall, x, 4.35, 18, 6, 2.5, 5);
    pipe([x, 5, 18], [x, 5, 36], 0.58);
  }
  for (const z of [33, 36, 39]) pipe([-175, 5.9, z], [144, 5.9, z], 0.7);
  for (const x of [-165, -126, -87, -48, 49, 88, 127]) {
    pipe([x, 3.4, 32], [x, 7.2, 32], 0.54, materials.band);
    pipe([x, 3.4, 40], [x, 7.2, 40], 0.54, materials.band);
    pipe([x, 7.2, 32], [x, 7.2, 40], 0.54, materials.band);
  }

  for (const [x, z, width, height, depth] of [
    [-53, -70, 29, 7, 14],
    [20, -67, 40, 9, 18],
    [-5, -10, 24, 8, 17],
    [29, 18, 26, 8, 18],
    [-53, 16, 14, 7, 14],
    [131, 23, 30, 6, 14],
  ]) {
    box(materials.building, x, 3.55 + height / 2, z, width, height, depth);
    box(materials.cap, x, 3.8 + height, z, width + 1.1, 0.65, depth + 1);
    for (let dx = -width / 2 + 3; dx < width / 2 - 1; dx += 4) {
      box(
        materials.band,
        x + dx,
        3.55 + height * 0.64,
        z + depth / 2 + 0.1,
        1.65,
        1.45,
        0.25,
      );
    }
    box(materials.wall, x - width * 0.28, 3.8 + height + 1, z, 4, 2, 3);
  }
  const stacks = [
    [-24, -43, 61, 3.9],
    [2, -49, 78, 4.5],
    [24, -46, 54, 3.2],
  ];
  for (const [x, z, height, radius] of stacks) {
    cylinder(materials.concrete, x, 5.8, z, radius + 2, 4.7);
    cylinder(materials.stack, x, 4 + height / 2, z, radius, height);
    for (const f of [0.57, 0.75, 0.91])
      cylinder(
        materials.stackBand,
        x,
        4 + height * f,
        z,
        radius * 1.012,
        height * 0.092,
      );
    cylinder(materials.band, x, 4 + height, z, radius + 0.38, 0.8);
    cylinder(materials.wall, x, 4 + height + 0.35, z, radius * 0.72, 0.5);
    cylinder(materials.band, x, 4 + height * 0.38, z, radius + 0.65, 0.64);
  }
  for (const x of [-31, -4, 19]) {
    pipe([x, 6, -51], [x, 6, -2], 1.1);
    pipe([x, 6, -2], [x, 20, -2], 0.83, materials.tank);
    cylinder(materials.tank, x, 17.2, -12, 2.4, 27);
    cylinder(materials.cap, x, 31, -12, 2.5, 0.8);
    pipe([x, 18, -12], [x, 18, -2], 0.78);
  }

  function ship(x, z, length) {
    const vessel = new T.Group();
    vessel.position.set(x, -0.5, z);
    harbor.add(vessel);
    const half = length / 2;
    const shape = new T.Shape(
      [
        [-half, -6],
        [half - 8, -6],
        [half, 0],
        [half - 8, 6],
        [-half, 6],
        [-half - 2, 3],
        [-half - 2, -3],
      ].map(([u, v]) => new T.Vector2(u, v)),
    );
    const hull = new T.Mesh(
      new T.ExtrudeGeometry(shape, { depth: 4.2, bevelEnabled: false }),
      [materials.deck, materials.vessel],
    );
    hull.rotation.x = -Math.PI / 2;
    vessel.add(hull);
    box(materials.white, -half + 7, 6.4, 0, 11, 5, 9, vessel);
    box(materials.band, -half + 7, 8.9, 0, 11.6, 0.6, 9.5, vessel);
    box(materials.white, -half + 5, 10.1, 0, 3, 2.1, 2.5, vessel);
    for (let along = -half + 17; along < half - 6; along += 8) {
      box(materials.cap, along, 4.7, 0, 5.4, 1, 6, vessel);
    }
    pipe(
      [-half + 17, 5.4, 2],
      [half - 8, 5.4, 2],
      0.45,
      materials.pipe,
      vessel,
    );
    wire(
      0x65c7e0,
      0.44,
      [
        [-half, -0.2, -10],
        [half, -0.2, -10],
        [half + 8, -0.2, 0],
        [half, -0.2, 10],
        [-half, -0.2, 10],
      ],
      vessel,
    );
  }
  const berthPoints = [
    [-134, 98],
    [-52, 103],
    [35, 96],
    [117, 105],
  ];
  berthPoints.forEach(([x, z], i) => {
    box(materials.wall, x - 0.6, -1, 82, 57, 7, 11);
    box(materials.concrete, x - 0.6, 2.8, 82, 57, 1.3, 11);
    box(materials.concrete, x - 21, 2.6, 73.5, 8, 1.3, 15);
    wire(0x6cdce9, 0.7, [
      [x - 29, 3.6, 87.6],
      [x + 27.5, 3.6, 87.6],
    ]);
    for (const dx of [-25, 24]) {
      cylinder(materials.band, x + dx, 4.25, 86.8, 1.05, 2.6);
      cylinder(materials.light, x + dx, 5.7, 86.8, 0.9, 0.44);
    }
    if (i !== 2) ship(x, z, [48, 53, 0, 46][i]);
  });

  let width = 1;
  let height = 1;
  const resize = () => {
    width = stage.clientWidth || 1;
    height = stage.clientHeight || 1;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(
        2,
        Math.max(devicePixelRatio, stage.getBoundingClientRect().width / width),
      ),
    );
    renderer.setSize(width, height, false);
  };
  const markers = [...stage.querySelectorAll("[data-berth]")];
  const projected = new T.Vector3();
  const finalAzimuth = Math.atan2(153, 453);
  const radius = Math.hypot(153, 453);
  const draw = (ease) => {
    const azimuth = finalAzimuth - 0.27 * (1 - ease);
    camera.position.set(
      radius * Math.sin(azimuth),
      215 + 28 * (1 - ease),
      radius * Math.cos(azimuth),
    );
    camera.lookAt(-31, 29, 14);
    camera.updateMatrixWorld();
    markers.forEach((element, i) => {
      projected
        .set(berthPoints[i][0], 8, berthPoints[i][1] + 5)
        .project(camera);
      element.style.left = ((projected.x + 1) * width) / 2 + "px";
      element.style.top = ((1 - projected.y) * height) / 2 + "px";
    });
    renderer.render(scene, camera);
  };
  renderer.domElement.setAttribute("aria-hidden", "true");
  stage.prepend(renderer.domElement);
  resize();
  const entry = playSceneEntry(draw);
  const redraw = () => {
    resize();
    entry.redraw();
  };
  const viewport = new ResizeObserver(redraw);
  viewport.observe(stage);
  window.addEventListener("resize", redraw);
  stage.classList.add("petro-webgl");

  return () => {
    viewport.disconnect();
    window.removeEventListener("resize", redraw);
    entry.dispose();
    const resources = new Set();
    scene.traverse((object) => {
      if (object.geometry) resources.add(object.geometry);
      if (object.material)
        []
          .concat(object.material)
          .forEach((material) => resources.add(material));
    });
    Object.values(materials).forEach((material) => resources.add(material));
    resources.forEach((resource) => resource.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
};
