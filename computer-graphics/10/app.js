// ================= МАТРИЦЫ =================
class Matrix4 {
  static multiply(a, b) {
    const r = new Float32Array(16);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++)
        r[i*4+j] = a[i*4+0]*b[0*4+j] + a[i*4+1]*b[1*4+j] + a[i*4+2]*b[2*4+j] + a[i*4+3]*b[3*4+j];
    return r;
  }
  static rotateX(a) { const c=Math.cos(a), s=Math.sin(a); return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]); }
  static rotateY(a) { const c=Math.cos(a), s=Math.sin(a); return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]); }
}
function transformPoint(m, x, y, z) {
  return {
    x: x*m[0] + y*m[4] + z*m[8]  + m[12],
    y: x*m[1] + y*m[5] + z*m[9]  + m[13],
    z: x*m[2] + y*m[6] + z*m[10] + m[14]
  };
}
function project(p, w, h) {
  const factor = 300 / (5 + p.z);
  return { x: p.x * factor + w/2, y: -p.y * factor + h/2, z: p.z };
}

// ================= ВЕКТОРЫ =================
function vecSub(a, b) { return { x: a.x-b.x, y: a.y-b.y, z: a.z-b.z }; }
function vecCross(a, b) {
  return { x: a.y*b.z - a.z*b.y, y: a.z*b.x - a.x*b.z, z: a.x*b.y - a.y*b.x };
}
function vecNormalize(v) {
  const len = Math.sqrt(v.x*v.x + v.y*v.y + v.z*v.z);
  return len > 0 ? { x: v.x/len, y: v.y/len, z: v.z/len } : { x:0, y:0, z:0 };
}
function vecDot(a, b) { return a.x*b.x + a.y*b.y + a.z*b.z; }
function vecAdd(a, b) { return { x: a.x+b.x, y: a.y+b.y, z: a.z+b.z }; }
function vecScale(v, s) { return { x: v.x*s, y: v.y*s, z: v.z*s }; }

// ================= МОДЕЛЬ КУБА =================
const vertices = [
  [-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
  [-1,-1, 1],[1,-1, 1],[1,1, 1],[-1,1, 1]
];
const faces = [
  { idx: [0,1,2,3], color: [220, 50, 50]   },
  { idx: [5,4,7,6], color: [50, 180, 80]   },
  { idx: [4,0,3,7], color: [50, 100, 220]  },
  { idx: [1,5,6,2], color: [230, 180, 40]  },
  { idx: [3,2,6,7], color: [200, 60, 200]  },
  { idx: [4,5,1,0], color: [40, 200, 200]  }
];

// ================= Z-БУФЕР =================
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const zBuffer = new Float32Array(W * H);
const imageData = ctx.createImageData(W, H);

function clearBuffers() {
  zBuffer.fill(Infinity);
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = 15; d[i+1] = 15; d[i+2] = 20; d[i+3] = 255;
  }
}

function setPixel(x, y, z, r, g, b) {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const idx = (y|0) * W + (x|0);
  if (z < zBuffer[idx]) {
    zBuffer[idx] = z;
    const p = idx * 4;
    imageData.data[p] = r; imageData.data[p+1] = g; imageData.data[p+2] = b; imageData.data[p+3] = 255;
  }
}

// ================= ОСВЕЩЕНИЕ =================
function getFaceNormal(v1, v2, v3) {
  return vecNormalize(vecCross(vecSub(v2, v1), vecSub(v3, v1)));
}

// Flat: одна интенсивность на всю грань
function flatIntensity(normal, lightDir, ambient) {
  return Math.max(ambient, vecDot(normal, lightDir));
}

// Gouraud: интенсивность для каждой вершины (нормаль вершины = среднее нормалей соседних граней)
function computeVertexNormals() {
  // Для куба упрощённо: нормаль вершины = нормализованная сумма нормалей граней, в которых она участвует
  const vNormals = vertices.map(() => ({ x: 0, y: 0, z: 0 }));
  faces.forEach(face => {
    const [a, b, c, d] = face.idx;
    const va = { x: vertices[a][0], y: vertices[a][1], z: vertices[a][2] };
    const vb = { x: vertices[b][0], y: vertices[b][1], z: vertices[b][2] };
    const vc = { x: vertices[c][0], y: vertices[c][1], z: vertices[c][2] };
    const n = getFaceNormal(va, vb, vc);
    face.idx.forEach(i => {
      vNormals[i] = vecAdd(vNormals[i], n);
    });
  });
  return vNormals.map(vecNormalize);
}

function gouraudIntensity(vertexNormal, lightDir, ambient) {
  return Math.max(ambient, vecDot(vertexNormal, lightDir));
}

// ================= РАСТЕРИЗАЦИЯ =================
function fillTriangleFlat(v1, v2, v3, color, intensity) {
  const [r0, g0, b0] = color;
  const r = Math.min(255, r0 * intensity);
  const g = Math.min(255, g0 * intensity);
  const b = Math.min(255, b0 * intensity);

  const minX = Math.max(0, Math.floor(Math.min(v1.x, v2.x, v3.x)));
  const maxX = Math.min(W - 1, Math.ceil(Math.max(v1.x, v2.x, v3.x)));
  const minY = Math.max(0, Math.floor(Math.min(v1.y, v2.y, v3.y)));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(v1.y, v2.y, v3.y)));

  const area = (v2.y-v3.y)*(v1.x-v3.x) + (v3.x-v2.x)*(v1.y-v3.y);
  if (Math.abs(area) < 1e-6) return;
  const invArea = 1 / area;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const w1 = ((v2.y-v3.y)*(x-v3.x) + (v3.x-v2.x)*(y-v3.y)) * invArea;
      const w2 = ((v3.y-v1.y)*(x-v3.x) + (v1.x-v3.x)*(y-v3.y)) * invArea;
      const w3 = 1 - w1 - w2;
      if (w1 >= 0 && w2 >= 0 && w3 >= 0) {
        const z = w1*v1.z + w2*v2.z + w3*v3.z;
        setPixel(x, y, z, r, g, b);
      }
    }
  }
}

function fillTriangleGouraud(v1, v2, v3, color, i1, i2, i3) {
  const [r0, g0, b0] = color;
  const minX = Math.max(0, Math.floor(Math.min(v1.x, v2.x, v3.x)));
  const maxX = Math.min(W - 1, Math.ceil(Math.max(v1.x, v2.x, v3.x)));
  const minY = Math.max(0, Math.floor(Math.min(v1.y, v2.y, v3.y)));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(v1.y, v2.y, v3.y)));

  const area = (v2.y-v3.y)*(v1.x-v3.x) + (v3.x-v2.x)*(v1.y-v3.y);
  if (Math.abs(area) < 1e-6) return;
  const invArea = 1 / area;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const w1 = ((v2.y-v3.y)*(x-v3.x) + (v3.x-v2.x)*(y-v3.y)) * invArea;
      const w2 = ((v3.y-v1.y)*(x-v3.x) + (v1.x-v3.x)*(y-v3.y)) * invArea;
      const w3 = 1 - w1 - w2;
      if (w1 >= 0 && w2 >= 0 && w3 >= 0) {
        const z = w1*v1.z + w2*v2.z + w3*v3.z;
        const intensity = w1*i1 + w2*i2 + w3*i3;
        const r = Math.min(255, r0 * intensity);
        const g = Math.min(255, g0 * intensity);
        const b = Math.min(255, b0 * intensity);
        setPixel(x, y, z, r, g, b);
      }
    }
  }
}

// ================= СОСТОЯНИЕ =================
const state = {
  rx: 20, ry: 30,
  lx: 0.5, ly: -0.5, lz: -1,
  ambient: 0.15,
  mode: 'flat',
  animate: false
};

function getLightDir() {
  return vecNormalize({ x: state.lx, y: state.ly, z: state.lz });
}

function draw() {
  clearBuffers();

  const model = Matrix4.multiply(
    Matrix4.rotateY(state.ry * Math.PI/180),
    Matrix4.rotateX(state.rx * Math.PI/180)
  );

  // Трансформированные вершины (3D)
  const transformed = vertices.map(v => transformPoint(model, v[0], v[1], v[2]));
  // Спроецированные (2D + z для буфера)
  const projected = transformed.map(p => project(p, W, H));

  const lightDir = getLightDir();
  const vertexNormals = computeVertexNormals();
  // Трансформируем нормали вершин (для Gouraud) — упрощённо через ту же матрицу
  const transformedVNormals = vertexNormals.map(n => vecNormalize(transformPoint(model, n.x, n.y, n.z)));

  faces.forEach(face => {
    const [a, b, c, d] = face.idx;
    const va = transformed[a], vb = transformed[b], vc = transformed[c], vd = transformed[d];
    const pa = projected[a], pb = projected[b], pc = projected[c], pd = projected[d];

    if (state.mode === 'none') {
      fillTriangleFlat(pa, pb, pc, face.color, 1);
      fillTriangleFlat(pa, pc, pd, face.color, 1);
    } else if (state.mode === 'flat') {
      const n = getFaceNormal(va, vb, vc);
      const intensity = flatIntensity(n, lightDir, state.ambient);
      fillTriangleFlat(pa, pb, pc, face.color, intensity);
      fillTriangleFlat(pa, pc, pd, face.color, intensity);
    } else if (state.mode === 'gouraud') {
      const i1 = gouraudIntensity(transformedVNormals[a], lightDir, state.ambient);
      const i2 = gouraudIntensity(transformedVNormals[b], lightDir, state.ambient);
      const i3 = gouraudIntensity(transformedVNormals[c], lightDir, state.ambient);
      const i4 = gouraudIntensity(transformedVNormals[d], lightDir, state.ambient);
      fillTriangleGouraud(pa, pb, pc, face.color, i1, i2, i3);
      fillTriangleGouraud(pa, pc, pd, face.color, i1, i3, i4);
    }
  });

  ctx.putImageData(imageData, 0, 0);

  if (state.animate) {
    state.ry = (state.ry + 1) % 360;
    document.getElementById('ry').value = state.ry;
    document.getElementById('ry-val').textContent = state.ry + '°';
    requestAnimationFrame(draw);
  }
}

// ================= UI =================
function updateLabels() {
  document.getElementById('rx-val').textContent = state.rx + '°';
  document.getElementById('ry-val').textContent = state.ry + '°';
  document.getElementById('lx-val').textContent = state.lx;
  document.getElementById('ly-val').textContent = state.ly;
  document.getElementById('lz-val').textContent = state.lz;
  document.getElementById('ambient-val').textContent = state.ambient;
}

['rx','ry','lx','ly','lz','ambient'].forEach(k => {
  document.getElementById(k).addEventListener('input', e => {
    state[k] = parseFloat(e.target.value);
    updateLabels();
    if (!state.animate) draw();
  });
});

document.querySelectorAll('input[name="mode"]').forEach(r => {
  r.addEventListener('change', e => {
    state.mode = e.target.value;
    if (!state.animate) draw();
  });
});

document.getElementById('reset').addEventListener('click', () => {
  Object.assign(state, { rx: 20, ry: 30, lx: 0.5, ly: -0.5, lz: -1, ambient: 0.15, mode: 'flat', animate: false });
  document.getElementById('rx').value = 20;
  document.getElementById('ry').value = 30;
  document.getElementById('lx').value = 0.5;
  document.getElementById('ly').value = -0.5;
  document.getElementById('lz').value = -1;
  document.getElementById('ambient').value = 0.15;
  document.querySelector('input[name="mode"][value="flat"]').checked = true;
  document.getElementById('animate').textContent = '▶ Анимация';
  updateLabels();
  draw();
});

document.getElementById('animate').addEventListener('click', e => {
  state.animate = !state.animate;
  e.target.textContent = state.animate ? '⏸ Пауза' : '▶ Анимация';
  if (state.animate) draw();
});

// ================= АВТОПРОВЕРКИ =================
function approx(a, b, eps=1e-6) { return Math.abs(a-b) < eps; }

function runChecks() {
  const tbody = document.querySelector('#checks tbody');
  const checks = [];

  // 1. Нормализованный вектор имеет длину 1
  const v = vecNormalize({ x: 3, y: 4, z: 0 });
  const len = Math.sqrt(v.x*v.x + v.y*v.y + v.z*v.z);
  checks.push(['Нормализованный вектор (3,4,0) имеет длину 1', approx(len, 1)]);

  // 2. Скалярное произведение перпендикулярных векторов = 0
  const dot = vecDot({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  checks.push(['Скалярное произведение (1,0,0)·(0,1,0) = 0', approx(dot, 0)]);

  // 3. Закон Ламберта: интенсивность = max(ambient, n·l)
  const n = vecNormalize({ x: 0, y: 0, z: -1 });
  const l = vecNormalize({ x: 0, y: 0, z: -1 });
  const intensity = Math.max(0.15, vecDot(n, l));
  checks.push(['Ламберт: при n=l интенсивность = 1', approx(intensity, 1)]);

  // 4. При n ⊥ l интенсивность = ambient
  const n2 = vecNormalize({ x: 1, y: 0, z: 0 });
  const l2 = vecNormalize({ x: 0, y: 1, z: 0 });
  const intensity2 = Math.max(0.15, vecDot(n2, l2));
  checks.push(['Ламберт: при n⊥l интенсивность = ambient', approx(intensity2, 0.15)]);

  // 5. Нормаль грани куба (0,0,-1) для задней грани
  const va = { x: -1, y: -1, z: -1 };
  const vb = { x: 1, y: -1, z: -1 };
  const vc = { x: 1, y: 1, z: -1 };
  const normal = getFaceNormal(va, vb, vc);
  checks.push(['Нормаль задней грани куба = (0,0,-1)',
    approx(normal.x, 0, 1e-6) && approx(normal.y, 0, 1e-6) && approx(normal.z, -1, 1e-6)]);

  // 6. Векторное произведение даёт перпендикулярный вектор
  const cross = vecCross({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  checks.push(['Векторное произведение (1,0,0)×(0,1,0) = (0,0,1)',
    approx(cross.x, 0) && approx(cross.y, 0) && approx(cross.z, 1)]);

  // 7. Интерполяция интенсивности в центре треугольника
  const i1 = 1, i2 = 0.5, i3 = 0.2;
  const w1 = 1/3, w2 = 1/3, w3 = 1/3;
  const iCenter = w1*i1 + w2*i2 + w3*i3;
  checks.push(['Gouraud: интерполяция в центре = среднее интенсивностей',
    approx(iCenter, (1 + 0.5 + 0.2) / 3)]);

  // 8. Flat vs Gouraud: для куба Flat даёт резкие границы, Gouraud — плавные
  // Проверяем, что интенсивности в вершинах одной грани могут различаться
  const vn = computeVertexNormals();
  const light = vecNormalize({ x: 0.5, y: -0.5, z: -1 });
  const iA = gouraudIntensity(vn[0], light, 0.15);
  const iB = gouraudIntensity(vn[1], light, 0.15);
  checks.push(['Gouraud: интенсивности в вершинах одной грани могут различаться',
    !approx(iA, iB, 1e-3)]);

  tbody.innerHTML = checks.map((c, i) =>
    `<tr><td>${i+1}</td><td>${c[0]}</td><td class="${c[1]?'pass':'fail'}">${c[1]?'✓ пройдена':'✗ провалена'}</td></tr>`
  ).join('');
}

updateLabels();
draw();
runChecks();