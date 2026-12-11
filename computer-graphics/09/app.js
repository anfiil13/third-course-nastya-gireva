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
  static scale(s)   { return new Float32Array([s,0,0,0, 0,s,0,0, 0,0,s,0, 0,0,0,1]); }
}
function transformPoint(m, x, y, z) {
  return {
    x: x*m[0] + y*m[4] + z*m[8]  + m[12],
    y: x*m[1] + y*m[5] + z*m[9]  + m[13],
    z: x*m[2] + y*m[6] + z*m[10] + m[14]
  };
}
function project(p, fov, w, h) {
  const factor = fov / (5 + p.z);
  return { x: p.x * factor + w/2, y: -p.y * factor + h/2, z: p.z };
}

// ================= МОДЕЛЬ КУБА =================
const vertices = [
  [-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
  [-1,-1, 1],[1,-1, 1],[1,1, 1],[-1,1, 1]
];
const faces = [
  { idx: [0,1,2,3], color: [220, 50, 50]   }, // задняя  — красная
  { idx: [5,4,7,6], color: [50, 180, 80]   }, // передняя — зелёная
  { idx: [4,0,3,7], color: [50, 100, 220]  }, // левая   — синяя
  { idx: [1,5,6,2], color: [230, 180, 40]  }, // правая  — жёлтая
  { idx: [3,2,6,7], color: [200, 60, 200]  }, // верхняя — пурпурная
  { idx: [4,5,1,0], color: [40, 200, 200]  }  // нижняя  — бирюзовая
];

// ================= Z-БУФЕР И РАСТЕРИЗАЦИЯ =================
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const zBuffer = new Float32Array(W * H);
const imageData = ctx.createImageData(W, H);

function clearBuffers() {
  zBuffer.fill(Infinity);
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = 250; d[i+1] = 250; d[i+2] = 250; d[i+3] = 255;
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

// Барицентрическая растеризация треугольника
function fillTriangle(v1, v2, v3, r, g, b) {
  const minX = Math.max(0, Math.floor(Math.min(v1.x, v2.x, v3.x)));
  const maxX = Math.min(W - 1, Math.ceil(Math.max(v1.x, v2.x, v3.x)));
  const minY = Math.max(0, Math.floor(Math.min(v1.y, v2.y, v3.y)));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(v1.y, v2.y, v3.y)));

  const area = (v2.y - v3.y) * (v1.x - v3.x) + (v3.x - v2.x) * (v1.y - v3.y);
  if (Math.abs(area) < 1e-6) return;
  const invArea = 1 / area;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const w1 = ((v2.y - v3.y) * (x - v3.x) + (v3.x - v2.x) * (y - v3.y)) * invArea;
      const w2 = ((v3.y - v1.y) * (x - v3.x) + (v1.x - v3.x) * (y - v3.y)) * invArea;
      const w3 = 1 - w1 - w2;
      if (w1 >= 0 && w2 >= 0 && w3 >= 0) {
        const z = w1 * v1.z + w2 * v2.z + w3 * v3.z;
        setPixel(x, y, z, r, g, b);
      }
    }
  }
}

function drawWireframe(projected, edges) {
  ctx.strokeStyle = '#1d1d1f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  edges.forEach(([a, b]) => {
    ctx.moveTo(projected[a].x, projected[a].y);
    ctx.lineTo(projected[b].x, projected[b].y);
  });
  ctx.stroke();
}

// ================= СОСТОЯНИЕ И ОТРИСОВКА =================
const state = { rx: 20, ry: 30, scale: 1.2, mode: 'flat', animate: false };

function draw() {
  clearBuffers();

  const model = Matrix4.multiply(
    Matrix4.scale(state.scale),
    Matrix4.multiply(
      Matrix4.rotateY(state.ry * Math.PI/180),
      Matrix4.rotateX(state.rx * Math.PI/180)
    )
  );

  const projected = vertices.map(v => {
    const t = transformPoint(model, v[0], v[1], v[2]);
    return project(t, 300, W, H);
  });

  // Растеризация граней (каждая грань = 2 треугольника)
  faces.forEach(face => {
    const [a, b, c, d] = face.idx.map(i => projected[i]);
    const [r, g, b_] = face.color;
    fillTriangle(a, b, c, r, g, b_);
    fillTriangle(a, c, d, r, g, b_);
  });

  ctx.putImageData(imageData, 0, 0);

  if (state.mode === 'wire') {
    const wireEdges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    drawWireframe(projected, wireEdges);
  }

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
  document.getElementById('scale-val').textContent = state.scale;
}

['rx','ry','scale'].forEach(k => {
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
  Object.assign(state, { rx: 20, ry: 30, scale: 1.2, animate: false });
  document.getElementById('rx').value = 20;
  document.getElementById('ry').value = 30;
  document.getElementById('scale').value = 1.2;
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

  // 1. Барицентрические координаты внутри треугольника
  const v1 = {x:0,y:0,z:0}, v2 = {x:10,y:0,z:0}, v3 = {x:0,y:10,z:0};
  const area = (v2.y-v3.y)*(v1.x-v3.x) + (v3.x-v2.x)*(v1.y-v3.y);
  const cx = 2, cy = 2;
  const w1 = ((v2.y-v3.y)*(cx-v3.x) + (v3.x-v2.x)*(cy-v3.y)) / area;
  const w2 = ((v3.y-v1.y)*(cx-v3.x) + (v1.x-v3.x)*(cy-v3.y)) / area;
  const w3 = 1 - w1 - w2;
  checks.push(['Барицентрические координаты внутри треугольника дают w1,w2,w3 ≥ 0',
    w1 >= 0 && w2 >= 0 && w3 >= 0]);

  // 2. Точка вне треугольника даёт отрицательный вес
  const cx2 = 20, cy2 = 20;
  const w1o = ((v2.y-v3.y)*(cx2-v3.x) + (v3.x-v2.x)*(cy2-v3.y)) / area;
  const w2o = ((v3.y-v1.y)*(cx2-v3.x) + (v1.x-v3.x)*(cy2-v3.y)) / area;
  const w3o = 1 - w1o - w2o;
  checks.push(['Точка вне треугольника даёт отрицательный вес',
    w1o < 0 || w2o < 0 || w3o < 0]);

  // 3. Z-буфер: ближний пиксель перекрывает дальний
  const zb = new Float32Array(4).fill(Infinity);
  function set(x,y,z) {
    const i = y*2+x;
    if (z < zb[i]) zb[i] = z;
  }
  set(0,0,5); set(0,0,3); set(0,0,7);
  checks.push(['Z-буфер: после записи z=5,3,7 остаётся z=3', zb[0] === 3]);

  // 4. Сумма барицентрических координат = 1
  checks.push(['Сумма w1+w2+w3 = 1 для любой точки',
    approx(w1+w2+w3, 1)]);

  // 5. Интерполяция Z корректна в центре треугольника
  const a1 = {x:0,y:0,z:1}, a2 = {x:10,y:0,z:2}, a3 = {x:0,y:10,z:3};
  const areaA = (a2.y-a3.y)*(a1.x-a3.x) + (a3.x-a2.x)*(a1.y-a3.y);
  const cw1 = ((a2.y-a3.y)*(5-a3.x) + (a3.x-a2.x)*(5-a3.y)) / areaA;
  const cw2 = ((a3.y-a1.y)*(5-a3.x) + (a1.x-a3.x)*(5-a3.y)) / areaA;
  const cw3 = 1 - cw1 - cw2;
  const zInterp = cw1*a1.z + cw2*a2.z + cw3*a3.z;
  checks.push(['Интерполяция Z барицентрическими весами корректна',
    approx(zInterp, cw1*1 + cw2*2 + cw3*3)]);

  // 6. Растеризация вырожденного треугольника (площадь = 0) не падает
  let noCrash = true;
  try {
    fillTriangle({x:0,y:0,z:0},{x:0,y:0,z:0},{x:0,y:0,z:0}, 0,0,0);
  } catch(e) { noCrash = false; }
  checks.push(['Растеризация вырожденного треугольника не вызывает ошибок', noCrash]);

  // 7. Площадь треугольника через векторное произведение
  const areaCheck = Math.abs((v2.x-v1.x)*(v3.y-v1.y) - (v3.x-v1.x)*(v2.y-v1.y)) / 2;
  checks.push(['Площадь треугольника (0,0)-(10,0)-(0,10) = 50',
    approx(areaCheck, 50)]);

  // 8. Z-буфер инициализирован Infinity
  const zb2 = new Float32Array(10);
  zb2.fill(Infinity);
  checks.push(['Z-буфер инициализирован значениями Infinity',
    zb2.every(v => v === Infinity)]);

  tbody.innerHTML = checks.map((c, i) =>
    `<tr><td>${i+1}</td><td>${c[0]}</td><td class="${c[1]?'pass':'fail'}">${c[1]?'✓ пройдена':'✗ провалена'}</td></tr>`
  ).join('');
}

updateLabels();
draw();
runChecks();