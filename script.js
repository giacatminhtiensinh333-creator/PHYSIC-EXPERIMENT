/* =====================================================
   CẤU HÌNH MÔ HÌNH – có thể sửa để hiệu chỉnh theo thí nghiệm thật
   ===================================================== */
const CFG = {
  g: 9.8,          // gia tốc trọng trường (m/s²)
  rho: 1.2,        // khối lượng riêng không khí (kg/m³)
  Cd: 0,         // hệ số cản khí động (bỏ vì không đo được)
  A: 0,        // diện tích mặt cắt trước của xe (m²) (bỏ vì không đo được)
  F0_per_cm: 0.006,// F₀ = F0_per_cm · d  (N) – lực đẩy ban đầu tỉ lệ cỡ bóng
  T_per_cm: 0.1205,  // T = T_per_cm · d (s)  – thời gian khí thoát hết
  dt: 0.001        // bước thời gian tích phân (s)
};

/* ===== Tham chiếu phần tử giao diện ===== */
const $ = id => document.getElementById(id);
const fmt = (x, n = 2) => x.toFixed(n).replace('.', ',');   // định dạng số kiểu Việt Nam

/* ===== Trạng thái mô phỏng ===== */
let S;            // đối tượng trạng thái (xem reset())
let running = false, last = 0;
let runs = [];    // danh sách lần chạy đã lưu

/* Đọc tham số từ thanh trượt */
function params() {
  const m = +$('m').value, d = +$('d').value, mu = +$('mu').value;
  return { m, d, mu, F0: CFG.F0_per_cm * d, T: CFG.T_per_cm * d };
}

/* Đặt lại mô phỏng về trạng thái ban đầu */
function reset() {
  running = false; $('btnRun').textContent = '▶ Thả xe';
  S = {
    t: 0, x: 0, v: 0, vmax: 0, done: false, parts: [], hist: [], acc: 0,
    Fd: 0, Fr: 0, Fa: 0, p: params()
  };
  S.p = params();
  updateOut(); draw();
}

/* =====================================================
   LÕI VẬT LÍ: một bước tích phân theo Định luật II Newton
   Theo phương ngang:  m·a = F_đ − F_lăn − F_c
   Theo phương đứng :  N = P = m·g
   ===================================================== */
function step(dt) {
  const { m, mu, F0, T } = S.p;
  const N = m * CFG.g;                          // phản lực pháp tuyến N = mg
  // Lực đẩy giảm tuyến tính đến 0 khi bóng hết khí (t = T)
  const Fd = S.t < T ? F0 * (1 - S.t / T) : 0;
  const Froll = mu * N;                         // cản lăn F_lăn ≈ μ_r·N
  const Fair = 0.5 * CFG.rho * CFG.Cd * CFG.A * S.v * S.v; // cản không khí ½ρC_dAv²
  let a;
  if (S.v <= 0 && Fd <= Froll) a = 0;           // lực đẩy chưa thắng cản lăn → xe đứng yên
  else a = (Fd - Froll - Fair) / m;             // phương trình Newton II
  S.v += a * dt;
  if (S.v < 0) S.v = 0;                         // lực cản không thể làm xe đổi chiều
  S.x += S.v * dt;
  S.t += dt;
  S.Fd = Fd; S.Fr = Froll; S.Fa = Fair;
  if (S.v > S.vmax) S.vmax = S.v;
  // Kết thúc khi hết khí và xe đã dừng hẳn
  if (S.t > T && S.v === 0) S.done = true;
  if (S.t > 60) S.done = true;                  // chốt an toàn
}

/* Vòng lặp hoạt ảnh */
function loop(ts) {
  if (!running) return;
  const sp = +$('speed').value;
  const real = Math.min((ts - last) / 1000, 0.05) * sp; last = ts;
  S.acc += real;
  while (S.acc >= CFG.dt && !S.done) {          // tích phân nhiều bước nhỏ cho mỗi khung hình
    step(CFG.dt); S.acc -= CFG.dt;
    if (Math.round(S.t * 1000) % 20 === 0) S.hist.push([S.t, S.Fd, S.v]); // lưu đồ thị mỗi 0,02 s
  }
  spawnParticles(real);
  moveParticles(real);
  updateOut(); draw();
  if (S.done) { running = false; $('btnRun').textContent = '▶ Thả lại'; return; }
  requestAnimationFrame(loop);
}

/* ===== Hạt khí: minh họa khí phụt ra sau (phản lực) ===== */
function spawnParticles(dt) {
  if (S.Fd <= 0) return;
  const n = Math.ceil(S.Fd / S.p.F0 * 60 * dt * 6);
  for (let i = 0; i < n; i++)
    S.parts.push({ x: S.x - 0.12, y: (Math.random() - .5) * 0.04, vx: -(1.2 + Math.random()) * (0.5 + S.Fd / S.p.F0), life: 1 });
}
function moveParticles(dt) {
  S.parts.forEach(p => { p.x += p.vx * dt; p.life -= dt * 1.6; });
  S.parts = S.parts.filter(p => p.life > 0);
}

/* =====================================================
   VẼ CẢNH MÔ PHỎNG
   ===================================================== */
const cv = $('sim'), cx = cv.getContext('2d');
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const PX = 110;   // số pixel ứng với 1 m

function arrow(c, x1, y1, x2, y2, col, label) {  // vẽ vectơ lực có nhãn
  c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  const a = Math.atan2(y2 - y1, x2 - x1);
  c.beginPath(); c.moveTo(x2, y2);
  c.lineTo(x2 - 9 * Math.cos(a - .4), y2 - 9 * Math.sin(a - .4));
  c.lineTo(x2 - 9 * Math.cos(a + .4), y2 - 9 * Math.sin(a + .4)); c.fill();
  c.font = 'bold 13px Consolas,monospace'; c.fillText(label, x2 + (x2 >= x1 ? 4 : -34), y2 + (y2 > y1 ? 14 : -4));
}

function draw() {
  const W = cv.width, H = cv.height, gy = 200;           // gy: cao độ mặt sàn
  const ink = css('--ink'), grd = css('--grid');
  cx.clearRect(0, 0, W, H);
  // Camera đi theo xe khi xe vượt 40% chiều rộng khung
  const cam = Math.max(0, S.x * PX - W * 0.4);
  const X = m => m * PX - cam + 90;                      // đổi mét → pixel
  // Vạch chia 0,5 m trên sàn
  cx.strokeStyle = grd; cx.lineWidth = 1; cx.fillStyle = css('--mut'); cx.font = '11px Consolas';
  for (let m = 0; m < (cam + W) / PX; m += 0.5) {
    const x = X(m); if (x < 0 || x > W) continue;
    cx.beginPath(); cx.moveTo(x, gy); cx.lineTo(x, gy + (m % 1 ? 6 : 12)); cx.stroke();
    if (m % 1 === 0) cx.fillText(m + ' m', x - 8, gy + 26);
  }
  cx.strokeStyle = css('--ground'); cx.lineWidth = 4;
  cx.beginPath(); cx.moveTo(0, gy); cx.lineTo(W, gy); cx.stroke();

  // Hạt khí phụt ra phía sau
  S.parts.forEach(p => {
    cx.fillStyle = `rgba(106,168,240,${Math.max(p.life, 0) * .8})`;
    cx.beginPath(); cx.arc(X(p.x), gy - 42 + p.y * PX, 3 + p.life * 2, 0, 7); cx.fill();
  });

  // Thân xe + bánh xe
  const x0 = X(S.x), bw = 100, bh = 22;
  cx.fillStyle = css('--blu'); cx.fillRect(x0 - bw / 2, gy - 36, bw, bh);
  cx.fillStyle = ink;
  [-30, 30].forEach(dx => {
    cx.beginPath(); cx.arc(x0 + dx, gy - 10, 10, 0, 7); cx.fill();
    cx.fillStyle = css('--card'); cx.beginPath(); cx.arc(x0 + dx, gy - 10, 3, 0, 7); cx.fill(); cx.fillStyle = ink;
  });

  // Bóng bay: bán kính co lại theo lượng khí còn lại (1−τ)²  → thể tích ∝ r³
  const tau = Math.min(S.t / S.p.T, 1), vol = (1 - tau) * (1 - tau);
  const R = 14 + (S.p.d * 1.0) * Math.cbrt(vol) * .9;
  cx.fillStyle = css('--red'); cx.beginPath();
  cx.ellipse(x0 - bw / 2 + 6 - R * .3, gy - 36 - R * .7, R, R * .8, 0, 0, 7); cx.fill();
  cx.fillStyle = ink; cx.fillRect(x0 - bw / 2 - 8, gy - 40, 12, 6);   // miệng thoát khí

  // Vectơ lực (có thể tắt bằng ô chọn)
  if ($('chkF').checked) {
    const cy = gy - 25;
    const sH = 250, sV = 14;                             // tỉ lệ pixel/N (ngang, đứng)
    arrow(cx, x0 + 10, cy - 30, x0 + 10 + Math.max(S.Fd * sH, 2), cy - 30, css('--org'), 'F_đ');
    const cr = (S.Fr + S.Fa) * sH;
    if (S.v > 0 || S.Fd > S.Fr) arrow(cx, x0 - 10, cy + 6, x0 - 10 - Math.max(cr, 2), cy + 6, css('--red'), 'F_cản');
    const P = S.p.m * CFG.g * sV;
    arrow(cx, x0 + 46, cy, x0 + 46, cy + P, css('--grn'), 'P');
    arrow(cx, x0 + 56, gy, x0 + 56, gy - P, css('--blu'), 'N');
    // Phản lực lên khí (cặp lực – phản lực): vẽ trên luồng khí
    if (S.Fd > 0) arrow(cx, x0 - bw / 2 - 12, gy - 68, x0 - bw / 2 - 12 - S.Fd * sH, gy - 68, css('--mut'), "F_xe→khí");
  }
  // Nhãn giai đoạn
  const ph = S.t === 0 ? 0 : S.t < 0.25 * S.p.T ? 1 : S.t < S.p.T ? 2 : 3;
  ['ph1', 'ph2', 'ph3'].forEach((id, i) => $(id).classList.toggle('on', ph === i + 1));
  drawChart($('cF'), 1, S.p.F0 * 1.1, css('--org'));
  drawChart($('cV'), 2, null, css('--blu'));
}

/* Vẽ đồ thị đơn giản: col = chỉ số cột trong S.hist (1: F, 2: v) */
function drawChart(c, col, ymax, color) {
  const g = c.getContext('2d'), W = c.width, H = c.height, h = S.hist;
  g.clearRect(0, 0, W, H);
  const tmax = Math.max(S.p.T * 1.6, S.t, 1);
  if (!ymax) ymax = Math.max(0.5, S.vmax * 1.2);
  g.strokeStyle = css('--mut'); g.lineWidth = 2; g.beginPath();
  g.moveTo(34, 8); g.lineTo(34, H - 22); g.lineTo(W - 8, H - 22); g.stroke();
  g.fillStyle = css('--mut'); g.font = '11px Consolas';
  g.fillText(fmt(ymax, 2), 2, 16); g.fillText('0', 22, H - 24); g.fillText(fmt(tmax, 1) + ' s', W - 50, H - 8);
  if (h.length < 2) return;
  g.strokeStyle = color; g.lineWidth = 3; g.beginPath();
  h.forEach((p, i) => {
    const x = 34 + p[0] / tmax * (W - 42), y = H - 22 - p[col] / ymax * (H - 30);
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  });
  g.stroke();
}

/* Cập nhật các ô số liệu và dòng phương trình */
function updateOut() {
  const { m } = S.p;
  $('oS').textContent = fmt(S.x) + ' m';
  $('oT').textContent = fmt(S.t) + ' s';
  $('oV').textContent = fmt(S.v) + ' m/s';
  $('oVm').textContent = fmt(S.vmax) + ' m/s';
  $('oVtb').textContent = fmt(S.t > 0 ? S.x / S.t : 0) + ' m/s';  // v_tb = s/t
  const a = (S.Fd - S.Fr - S.Fa) / m;
  $('eq').textContent = `a = (F_đ − F_cản)/m = (${fmt(S.Fd, 3)} − ${fmt(S.Fr + S.Fa, 3)})/${fmt(m)} = ${fmt(S.v > 0 || S.Fd > S.Fr ? a : 0)} m/s²`;
  $('eq2').textContent = `t = ${fmt(S.t)} s   |   N = P = mg = ${fmt(m * CFG.g)} N   |   T_xả = ${fmt(S.p.T)} s`;
}

/* ===== Sự kiện điều khiển ===== */
$('btnRun').onclick = () => {
  if (S.done || S.t > 0 && !running && S.done) reset();
  if (S.done) reset();
  if (running) { running = false; $('btnRun').textContent = '▶ Tiếp tục'; return; }  // tạm dừng
  running = true; $('btnRun').textContent = '⏸ Tạm dừng'; last = performance.now(); requestAnimationFrame(loop);
};
$('btnReset').onclick = reset;
['m', 'd', 'mu'].forEach(id => $(id).oninput = () => { syncLabels(); reset(); });
$('floor').onchange = e => { $('mu').value = e.target.value; syncLabels(); reset(); };  // chọn mặt sàn → đặt μ_r
$('chkF').onchange = draw;
function syncLabels() { $('mO').textContent = fmt(+$('m').value); $('dO').textContent = $('d').value; $('muO').textContent = fmt(+$('mu').value, 3); }

/* ===== Bảng số liệu ===== */
$('btnSave').onclick = () => {
  if (S.t === 0) return alert('Hãy thả xe chạy xong rồi mới lưu.');
  runs.push({ m: S.p.m, d: S.p.d, mu: S.p.mu, s: S.x, t: S.t }); renderTable();
};
$('btnClr').onclick = () => { runs = []; renderTable(); };
function renderTable() {
  $('tb').innerHTML = runs.map((r, i) =>
    `<tr><td>${i + 1}</td><td>${fmt(r.m)}</td><td>${r.d}</td><td>${fmt(r.mu, 3)}</td><td>${fmt(r.s)}</td><td>${fmt(r.t)}</td><td>${fmt(r.s / r.t)}</td></tr>`).join('');
  const n = runs.length, avg = k => runs.reduce((a, r) => a + k(r), 0) / n;
  // Dòng trung bình để so sánh các lần đo (không kết luận từ một lần chạy)
  $('tf').innerHTML = n ? `<tr><th colspan="4">Trung bình (${n} lần)</th><th>${fmt(avg(r => r.s))}</th><th>${fmt(avg(r => r.t))}</th><th>${fmt(avg(r => r.s / r.t))}</th></tr>` : '';
}
$('btnCsv').onclick = () => {    // xuất CSV để mở bằng Excel
  const csv = 'lan,m_kg,d_cm,mu_r,s_m,t_s\n' + runs.map((r, i) => [i + 1, r.m, r.d, r.mu, r.s.toFixed(3), r.t.toFixed(3)].join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'so-lieu-xe-bong-bay.csv'; a.click();
};

/* ===== Sai số tương đối δ = |A_TN − A_MP| / |A_MP| × 100% ===== */
$('btnErr').onclick = () => {
  const tn = parseFloat($('sTN').value), mp = S.x;
  if (!(mp > 0)) { $('err').textContent = 'Mô phỏng chưa có s > 0 (không dùng được công thức).'; return; }
  if (isNaN(tn)) { $('err').textContent = 'Nhập s_TN trước.'; return; }
  $('err').textContent = `s_MP = ${fmt(mp)} m → δ = ${fmt(Math.abs(tn - mp) / Math.abs(mp) * 100, 1)} %`;
};

/* ===== Khởi động ===== */
syncLabels(); reset();
