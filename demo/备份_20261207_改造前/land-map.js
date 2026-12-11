const mountLandMap = (stage, provinces, destinations, featured, provincePins) => {
  if (!window.THREE) return null;
  const T = window.THREE;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    return null;
  }
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera();
  const cameraTarget = new T.Vector3(-14, -7, 4);
  const geography = new T.Group();
  scene.add(geography);
  const point = (lon, lat, height = 24) =>
    new T.Vector3((lon - 73) * 10 - 310, height, (54 - lat) * 11 - 201);
  const topColor = 0x184369;
  const side = new T.MeshBasicMaterial({ color: 0x102b46 });
  const outline = new T.LineBasicMaterial({
    color: 0x75b4cb,
    transparent: true,
    opacity: 0.6,
  });
  const materials = new Map();
  const provinceMeshes = [];
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  for (const [name, path] of provinces) {
    const fill = new T.MeshBasicMaterial({ color: topColor });
    materials.set(name, fill);
    for (const ring of path.matchAll(/M([^Z]+)Z/g)) {
      const points = ring[1]
        .trim()
        .split(/\s+/)
        .map((pair) => {
          const [x, z] = pair.split(",").map(Number);
          return new T.Vector2(x - 310, 201 - z);
        });
      if (points.length < 4) continue;
      const shape = new T.Shape(points);
      const body = new T.Mesh(
        new T.ExtrudeGeometry(shape, { depth: 16, bevelEnabled: false }),
        [fill, side],
      );
      body.rotation.x = -Math.PI / 2;
      body.position.y = 3;
      body.userData.province = name;
      body.geometry.computeBoundingBox();
      provinceMeshes.push(body);
      geography.add(body);
      const border = new T.BufferGeometry().setFromPoints(
        points.map((p) => new T.Vector3(p.x, 19.4, -p.y)),
      );
      geography.add(new T.LineLoop(border, outline));
    }
  }

  // The platform stays fixed as the map lifts out of it.
  const base = new T.Group();
  base.position.set(0, -50, 18);
  base.scale.z = 0.69;
  scene.add(base);
  const disk = new T.Mesh(new T.CylinderGeometry(281, 284, 5, 96), [
    new T.MeshBasicMaterial({ color: 0x193950 }),
    new T.MeshBasicMaterial({ color: 0x0c2134 }),
    side,
  ]);
  base.add(disk);
  const rim = (radius, color, opacity, thickness = 0.85) => {
    const mesh = new T.Mesh(
      new T.RingGeometry(radius - thickness, radius, 120),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 3;
    return mesh;
  };
  [
    rim(280, 0x64afc1, 0.54, 1.5),
    rim(270, 0x64afc1, 0.25),
    rim(231, 0x45879a, 0.26),
    rim(192, 0x45879a, 0.22),
  ].forEach((mesh) => base.add(mesh));

  const origin = point(118.68, 24.87);
  const originLight = new T.Mesh(
    new T.SphereGeometry(4, 12, 8),
    new T.MeshBasicMaterial({ color: 0xebfaff }),
  );
  originLight.position.copy(origin);
  geography.add(originLight);
  const originRing = rim(11, 0x9ff9e6, 0.88, 1.5);
  originRing.position.copy(origin);
  geography.add(originRing);
  const labelFor = (name) =>
    Array.from(stage.querySelectorAll("[data-map-label]")).find(
      (label) => label.dataset.mapLabel === name,
    );
  const orb = new T.SphereGeometry(1, 12, 8);
  const routeSegments = 56;
  const lanes = destinations.map(([name, lon, lat]) => {
    const target = point(lon, lat);
    const control = origin.clone().lerp(target, 0.5);
    control.x -= 13;
    control.y = 68 + origin.distanceTo(target) * 0.16;
    const curve = new T.QuadraticBezierCurve3(origin, control, target);
    const guide = new T.Line(
      new T.BufferGeometry().setFromPoints(curve.getPoints(routeSegments)),
      new T.LineBasicMaterial({
        transparent: true,
      }),
    );
    const marker = new T.Mesh(
      orb,
      new T.MeshBasicMaterial({ color: 0x67cfff }),
    );
    marker.position.copy(target);
    geography.add(guide, marker);
    return { name, guide, marker };
  });
  let selected = featured[0];
  let hovered;
  function updateHighlights() {
    for (const [name, fill] of materials) {
      fill.color.setHex(
        name === hovered ? 0x367d93 : name === selected ? 0x2b6481 : topColor,
      );
    }
    for (const lane of lanes) {
      const active = lane.name === selected;
      lane.guide.visible = lane.marker.visible = active || featured.includes(lane.name);
      lane.guide.material.color.setHex(active ? 0xffce83 : 0x8fddf0);
      lane.guide.material.opacity = active ? 1 : 0.47;
      lane.marker.material.color.copy(lane.guide.material.color);
      lane.marker.scale.setScalar(active ? 4.8 : 3.4);
    }
  }
  updateHighlights();

  let width, height;
  const resize = () => {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!width || !height) return;
    const span = Math.max(358, (630 * height) / width);
    const ratio = width / height;
    camera.left = (-span * ratio) / 2;
    camera.right = -camera.left;
    camera.top = span / 2;
    camera.bottom = -camera.top;
    camera.near = 1;
    camera.far = 1800;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(
        Math.max(
          window.devicePixelRatio,
          stage.getBoundingClientRect().width / width,
        ),
        2,
      ),
    );
    renderer.setSize(width, height, false);
  };
  renderer.domElement.setAttribute("aria-hidden", "true");
  stage.prepend(renderer.domElement);
  const projected = new T.Vector3();
  function labelPosition(element, position) {
    projected.copy(position);
    geography.localToWorld(projected).project(camera);
    element.style.left = (projected.x * 0.5 + 0.5) * width + "px";
    element.style.top = (0.5 - projected.y * 0.5) * height + "px";
  }
  const originLabel = labelFor("泉州");
  const pins = provincePins.map(([name, , lon, lat]) => [
    stage.querySelector(`.spatial-province-pin[data-province-pin="${name}"]`),
    point(lon, lat, 19),
  ]);
  const draw = (ease, progress) => {
    // Finish looking due north so the map has no sideways skew at rest.
    const azimuth = -0.42 * (1 - ease);
    const elevation = 0.61 + 0.24 * ease;
    const distance = 760;
    const horizontal = distance * Math.cos(elevation);
    camera.position.set(
      horizontal * Math.sin(azimuth),
      distance * Math.sin(elevation),
      horizontal * Math.cos(azimuth),
    ).add(cameraTarget);
    camera.lookAt(cameraTarget);
    camera.updateMatrixWorld();
    geography.position.y = -32 * (1 - ease);
    const routeProgress = T.MathUtils.smoothstep(progress, 0.16, 0.86);
    const visiblePoints = Math.ceil(routeProgress * routeSegments) + 1;
    for (const lane of lanes) {
      lane.guide.geometry.setDrawRange(0, visiblePoints);
    }
    labelPosition(originLabel, origin);
    for (const [element, position] of pins) labelPosition(element, position);
    renderer.render(scene, camera);
  };
  stage.classList.add("has-webgl");
  resize();
  const entry = playSceneEntry(draw);
  const redraw = () => {
    resize();
    entry.redraw();
  };
  const resizeObserver = new ResizeObserver(redraw);
  resizeObserver.observe(stage);
  window.addEventListener("resize", redraw);
  return {
    select(name) {
      selected = name;
      updateHighlights();
      entry.redraw();
    },
    hover(name) {
      if (name === hovered) return;
      hovered = name;
      updateHighlights();
      entry.redraw();
    },
    provinceAt(x, y) {
      pointer.set(2 * x - 1, 1 - 2 * y);
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObjects(provinceMeshes, false)[0]?.object.userData.province;
    },
    dispose() {
      resizeObserver.disconnect();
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
      resources.forEach((resource) => resource.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
};
