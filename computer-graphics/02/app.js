console.log(" app.js успешно загружен");

function lineBresenham(x1, y1, x2, y2) {
  const pixels = [];
  const steps = [];

  let x = x1;
  let y = y1;

  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);

  const sx = x1 < x2 ? 1 : -1;
  const sy = y1 < y2 ? 1 : -1;

  let error = dx - dy;
  let stepNum = 0;

  while (true) {
    pixels.push({ x, y });

    if (x === x2 && y === y2) {
      break;
    }

    const errorBefore = error;
    const error2 = 2 * error;

    let changeX = false;
    let changeY = false;

    if (error2 > -dy) {
      error -= dy;
      x += sx;
      changeX = true;
    }

    if (error2 < dx) {
      error += dx;
      y += sy;
      changeY = true;
    }

    steps.push({
      step: stepNum++,
      x: x,
      y: y,
      errorBefore: errorBefore,
      error2: error2,
      changedX: changeX ? `+${sx}` : 'нет',
      changedY: changeY ? `+${sy}` : 'нет'
    });
  }

  return { pixels, steps };
}

function drawPixels(ctx, pixels, color, size) {
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';

  for (const p of pixels) {
    ctx.fillRect(p.x * size, p.y * size, size, size);
    if (size > 1) {
      ctx.strokeRect(p.x * size, p.y * size, size, size);
    }
  }
}

function draw() {
  try {
    const x1 = parseInt(document.getElementById('x1').value, 10);
    const y1 = parseInt(document.getElementById('y1').value, 10);
    const x2 = parseInt(document.getElementById('x2').value, 10);
    const y2 = parseInt(document.getElementById('y2').value, 10);
    const enlarge = document.getElementById('enlargePixels').checked;
    const showList = document.getElementById('showPixelList').checked;
    const showTable = document.getElementById('showTable').checked;

    console.log(` Отрисовка: (${x1},${y1}) -> (${x2},${y2})`);

    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const pixelSize = enlarge ? 10 : 2;

    const bresData = lineBresenham(x1, y1, x2, y2);
    drawPixels(ctx, bresData.pixels, '#000000', pixelSize);

    const listSection = document.getElementById('pixelListSection');
    const listDiv = document.getElementById('pixelList');
    if (showList) {
      listSection.style.display = 'block';
      listDiv.innerHTML = bresData.pixels.map(p => `(${p.x}, ${p.y})`).join('<br>');
    } else {
      listSection.style.display = 'none';
    }

    const tableSection = document.getElementById('stepsTableSection');
    const tbody = document.querySelector('#stepsTable tbody');
    if (showTable) {
      tableSection.style.display = 'block';
      tbody.innerHTML = bresData.steps.map(s => `
        <tr>
          <td>${s.step}</td>
          <td>${s.x}</td>
          <td>${s.y}</td>
          <td>${s.errorBefore}</td>
          <td>${s.error2}</td>
          <td>${s.changedX}</td>
          <td>${s.changedY}</td>
        </tr>
      `).join('');
    } else {
      tableSection.style.display = 'none';
    }

  } catch (error) {
    console.error(" Ошибка при отрисовке:", error);
    alert("Произошла ошибка при отрисовке. Проверьте консоль разработчика (F12).");
  }
}

document.addEventListener('DOMContentLoaded', () => {
  console.log(" DOM загружен, инициализация...");
  document.getElementById('drawBtn').addEventListener('click', draw);

  const inputs = document.querySelectorAll('input');
  inputs.forEach(input => {
    input.addEventListener('change', draw);
    input.addEventListener('input', draw);
  });

  draw();
});
