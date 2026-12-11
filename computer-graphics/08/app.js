// ================= МАТРИЦЫ 4×4 =================
class Matrix4 {
  static identity() {
    return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  }
  static multiply(a, b) {
    const r = new Float32Array(16);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++)
        r[i*4+j] = a[i*4+0]*b[0*4+j] + a[i*4+1]*b[1*4+j] + a[i*4+2]*b[2*4+j] + a[i*4+3]*b[3*4+j];
    return r;
  }
  static translate(x, y, z) {
    return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]);
  }
  static scale(sx, sy, sz) {
    return new Float32Array([sx,0,0,0, 0,sy,0,0, 0,0,sz,0, 0,0,0,1]);
  }
  static rotateX(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]);
  }
  static rotateY(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]);
  }
  static rotateZ(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]);
  }
}

function transformPoint(m, x, y, z) {
  return {
    x: x*m[0] + y*m[4] + z*m[8]  + m[12],
    y: x*m[1] + y*m[5] + z*m[9]  + m[13],
    z: x*m[2] + y*m[6] + z*m[10] + m[14]
  };
}

function project(p, fov, w, h) {
  const distance = 5;
  const factor = fov / (distance + p.z);
  return { x: p.x * factor + w/2, y: -p.y * factor + h/2, z: p.z };
}

// ================= МОДЕЛЬ КУБА =================
const vertices = [
  [-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
  [-1,-1, 1],[1,-1, 1],[1,1, 1],[-1,1, 1]
];
const edges = [
  [0,1],[1,2],[2,3],[3,0],
  [4,5],[5,6],[6,7],[7,4],
  [0,4],[1,5],[2,6],[3,7]
];

// ================= ОТРИСОВКА =================
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

const state = { rx: 20, ry: 30, rz: 0, tx: 0, ty: 0, tz: 0, scale: 1, fov: 300, animate: false };

function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fafafa';
  ctx.fillRect(0, 0, W, H);

  const model = Matrix4.multiply(
    Matrix4.translate(state.tx, state.ty, state.tz),
    Matrix4.multiply(
      Matrix4.scale(state.scale, state.scale, state.scale),
      Matrix4.multiply(
        Matrix4.rotateZ(state.rz * Math.PI/180),
        Matrix4.multiply(
          Matrix4.rotateY(state.ry * Math.PI/180),
          Matrix4.rotateX(state.rx * Math.PI/180)
        )
      )
    )
  );

  const projected = vertices.map(v => {
    const t = transformPoint(model, v[0], v[1], v[2]);
    return project(t, state.fov, W, H);
  });

  ctx.strokeStyle = '#1d1d1f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  edges.forEach(([a, b]) => {
    ctx.moveTo(projected[a].x, projected[a].y);
    ctx.lineTo(projected[b].x, projected[b].y);
  });
  ctx.stroke();

  // Вершины
  ctx.fillStyle = '#0071e3';
  projected.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI*2);
    ctx.fill();
  });

  if (state.animate) {
    state.ry = (state.ry + 1) % 360;
    state.rx = (state.rx + 0.5) % 360;
    document.getElementById('rx').value = state.rx;
    document.getElementById('ry').value = state.ry;
    updateLabels();
    requestAnimationFrame(draw);
  }
}

// ================= UI =================
function updateLabels() {
  ['rx','ry','rz','tx','ty','tz','scale','fov'].forEach(k => {
    const el = document.getElementById(k + '-val');
    const val = state[k];
    el.textContent = (k.startsWith('r') ? val + '°' : val);
  });
}

['rx','ry','rz','tx','ty','tz','scale','fov'].forEach(k => {
  const input = document.getElementById(k);
  input.addEventListener('input', e => {
    state[k] = parseFloat(e.target.value);
    updateLabels();
    if (!state.animate) draw();
  });
});

document.getElementById('reset').addEventListener('click', () => {
  Object.assign(state, { rx: 20, ry: 30, rz: 0, tx: 0, ty: 0, tz: 0, scale: 1, fov: 300, animate: false });
  ['rx','ry','rz','tx','ty','tz','scale','fov'].forEach(k => {
    document.getElementById(k).value = state[k];
  });
  updateLabels();
  document.getElementById('animate').textContent = '▶ Анимация';
  draw();
});

document.getElementById('animate').addEventListener('click', e => {
  state.animate = !state.animate;
  e.target.textContent = state.animate ? '⏸ Пауза' : '▶ Анимация';
  if (state.animate) draw();
});

// ================= АВТОПРОВЕРКИ =================
function approxEqual(a, b, eps = 1e-6) { return Math.abs(a - b) < eps; }

function runChecks() {
  const tbody = document.querySelector('#checks tbody');
  const checks = [];

  // 1. Единичная матрица не меняет точку
  const I = Matrix4.identity();
  const p1 = transformPoint(I, 2, 3, 4);
  checks.push(['Единичная матрица оставляет (2,3,4) на месте',
    approxEqual(p1.x,2) && approxEqual(p1.y,3) && approxEqual(p1.z,4)]);

  // 2. Перенос на (0,0,0) не меняет точку
  const T0 = Matrix4.translate(0,0,0);
  const p2 = transformPoint(T0, 1, 2, 3);
  checks.push(['Перенос (0,0,0) не меняет точку',
    approxEqual(p2.x,1) && approxEqual(p2.y,2) && approxEqual(p2.z,3)]);

  // 3. Масштаб (1,1,1) не меняет точку
  const S1 = Matrix4.scale(1,1,1);
  const p3 = transformPoint(S1, 5, -2, 7);
  checks.push(['Масштаб (1,1,1) не меняет точку',
    approxEqual(p3.x,5) && approxEqual(p3.y,-2) && approxEqual(p3.z,7)]);

  // 4. Поворот на 360° возвращает точку
  const R360 = Matrix4.rotateY(2*Math.PI);
  const p4 = transformPoint(R360, 1, 2, 3);
  checks.push(['Поворот Y на 360° возвращает исходную точку',
    approxEqual(p4.x,1,1e-10) && approxEqual(p4.y,2,1e-10) && approxEqual(p4.z,3,1e-10)]);

  // 5. R_y(90°) · (1,0,0) = (0,0,-1)
  const R90 = Matrix4.rotateY(Math.PI/2);
  const p5 = transformPoint(R90, 1, 0, 0);
  checks.push(['R_y(90°) · (1,0,0) = (0,0,-1)',
    approxEqual(p5.x,0,1e-10) && approxEqual(p5.y,0,1e-10) && approxEqual(p5.z,-1,1e-10)]);

  // 6. Композиция: T(1,0,0) · R_y(90°) · (1,0,0)
  const comp = Matrix4.multiply(Matrix4.translate(1,0,0), Matrix4.rotateY(Math.PI/2));
  const p6 = transformPoint(comp, 1, 0, 0);
  checks.push(['T(1,0,0) · R_y(90°) · (1,0,0) = (1,0,-1)',
    approxEqual(p6.x,1,1e-10) && approxEqual(p6.y,0,1e-10) && approxEqual(p6.z,-1,1e-10)]);

  // 7. Масштаб (2,2,2) удваивает координаты
  const S2 = Matrix4.scale(2,2,2);
  const p7 = transformPoint(S2, 1, 2, 3);
  checks.push(['Масштаб (2,2,2) удваивает координаты',
    approxEqual(p7.x,2) && approxEqual(p7.y,4) && approxEqual(p7.z,6)]);

  // 8. Обратная матрица: R_y(α) · R_y(-α) = I
  const alpha = 0.7;
  const R = Matrix4.rotateY(alpha);
  const Rinv = Matrix4.rotateY(-alpha);
  const prod = Matrix4.multiply(R, Rinv);
  const I2 = Matrix4.identity();
  let invOk = true;
  for (let i = 0; i < 16; i++) if (!approxEqual(prod[i], I2[i], 1e-10)) invOk = false;
  checks.push(['R_y(α) · R_y(-α) = I', invOk]);

  tbody.innerHTML = checks.map((c, i) =>
    `<tr><td>${i+1}</td><td>${c[0]}</td><td class="${c[1]?'pass':'fail'}">${c[1]?'✓ пройдена':'✗ провалена'}</td></tr>`
  ).join('');
}

updateLabels();
draw();
runChecks();