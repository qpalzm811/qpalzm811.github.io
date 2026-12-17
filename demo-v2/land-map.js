const mountLandMap = (stage, provinces, destinations, initialProvince) => {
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
  const geography = new T.Group();
  scene.add(geography);
  const point = (lon, lat, height = 24) =>
    new T.Vector3((lon - 73) * 10 - 310, height, (54 - lat) * 11 - 201);
  /* 地图材质色从 CSS 变量读，跟主题走；Three.js 要十六进制数 */
  const topColor = theme.hex("map-top");
  const side = new T.MeshBasicMaterial({ color: theme.hex("map-side") });
  const outline = new T.LineBasicMaterial({
    color: theme.hex("map-outline"),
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

  // Fit the actual province shapes in camera space, including outlying islands.
  const bounds = new T.Box3().setFromObject(geography);
  const center = bounds.getCenter(new T.Vector3());
  camera.position.copy(center).add(new T.Vector3(0, 745, 180));
  camera.lookAt(center);
  camera.updateMatrixWorld();
  const fitted = bounds.clone().applyMatrix4(camera.matrixWorldInverse);

  const origin = point(118.68, 24.87);
  const originLabel = stage.querySelector("[data-map-label]");
  const routeSegments = 56;
  const lanes = destinations.map(([name, lon, lat]) => {
    const target = point(lon, lat);
    const control = origin.clone().lerp(target, 0.5);
    control.x -= Math.min(35, origin.distanceTo(target) * 0.15);
    control.y = 37;
    const curve = new T.QuadraticBezierCurve3(origin, control, target);
    const guide = new T.Line(
      new T.BufferGeometry().setFromPoints(curve.getPoints(routeSegments)),
      new T.LineBasicMaterial({ color: theme.hex("map-lane-active") }),
    );
    geography.add(guide);
    return { name, guide };
  });
  let selected = initialProvince;
  let hovered;
  function updateHighlights() {
    for (const [name, fill] of materials) {
      fill.color.setHex(
        name === hovered ? theme.hex("map-hover") : name === selected ? theme.hex("map-selected") : topColor,
      );
    }
    for (const lane of lanes) {
      lane.guide.visible = lane.name === selected;
    }
  }
  updateHighlights();

  let width, height;
  let routeDirty = true;
  const resize = () => {
    routeDirty = true;
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!width || !height) return;
    const ratio = width / height;
    const span = Math.max(fitted.max.y - fitted.min.y, (fitted.max.x - fitted.min.x) / ratio) * 1.13;
    const mid = fitted.getCenter(new T.Vector3());
    camera.left = mid.x - span * ratio / 2;
    camera.right = mid.x + span * ratio / 2;
    camera.top = mid.y + span / 2;
    camera.bottom = mid.y - span / 2;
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
  const svgNS = "http://www.w3.org/2000/svg";
  const light = document.createElementNS(svgNS, "svg");
  light.setAttribute("class", "land-route-light");
  light.setAttribute("aria-hidden", "true");
  light.setAttribute("preserveAspectRatio", "none");
  stage.prepend(renderer.domElement, light);
  const projected = new T.Vector3();
  let tracedGuide;
  function projectRoute() {
    if (!width || !height) return;
    routeDirty = false;
    const guide = lanes.find((lane) => lane.guide.visible)?.guide;
    if (guide !== tracedGuide) {
      tracedGuide = guide;
      light.replaceChildren();
    }
    if (!guide) return;
    light.setAttribute("viewBox", `0 0 ${width} ${height}`);
    // Use the rendered line's vertices and world matrix after the entry settles.
    const positions = guide.geometry.attributes.position;
    let d = "";
    for (let i = 0; i < positions.count; i++) {
      projected.fromBufferAttribute(positions, i).applyMatrix4(guide.matrixWorld).project(camera);
      d += `${i ? "L" : "M"}${(projected.x + 1) * width / 2},${(1 - projected.y) * height / 2}`;
    }
    let trace = light.firstElementChild;
    if (!trace) {
      trace = document.createElementNS(svgNS, "path");
      trace.setAttribute("class", "land-route-trace");
      trace.setAttribute("pathLength", "100");
      light.append(trace);
    }
    trace.setAttribute("d", d);
  }
  function labelPosition(element, position) {
    projected.copy(position);
    geography.localToWorld(projected).project(camera);
    element.style.left = (projected.x * 0.5 + 0.5) * width + "px";
    element.style.top = (0.5 - projected.y * 0.5) * height + "px";
  }
  const draw = (ease, progress) => {
    geography.position.y = -16 * (1 - ease);
    const routeProgress = T.MathUtils.smoothstep(progress, 0.16, 0.86);
    const visiblePoints = Math.ceil(routeProgress * routeSegments) + 1;
    for (const lane of lanes) {
      lane.guide.geometry.setDrawRange(0, visiblePoints);
    }
    labelPosition(originLabel, origin);
    renderer.render(scene, camera);
    if (progress === 1 && routeDirty) projectRoute();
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
      if (name !== selected) routeDirty = true;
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
      light.remove();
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
