const roleBtns = document.querySelectorAll('.role');
let role = 'student';

roleBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    roleBtns.forEach((b) => b.classList.remove('on'));
    btn.classList.add('on');
    role = btn.dataset.role;
  });
});

async function loadConfig() {
  const res = await fetch('/api/config');
  const cfg = await res.json();
  if (cfg.user) {
    window.location.href = '/app';
    return;
  }
  if (!cfg.googleEnabled) {
    document.getElementById('googleHint').style.display = 'block';
    document.getElementById('googleHint').textContent =
      'Google OAuth chưa cấu hình. Thêm GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET, hoặc dùng thử bên dưới.';
    document.getElementById('googleBtn').addEventListener('click', (e) => {
      if (!cfg.googleEnabled) {
        e.preventDefault();
      }
    });
  }
  if (cfg.demoEnabled) {
    document.getElementById('demoBox').hidden = false;
  }
}

document.getElementById('demoBtn').addEventListener('click', async () => {
  const name = document.getElementById('demoName').value.trim();
  const res = await fetch('/auth/demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, role }),
  });
  if (res.ok) {
    window.location.href = '/app';
  } else {
    const data = await res.json().catch(() => ({}));
    alert(data.error || 'Không đăng nhập được');
  }
});

loadConfig().catch(() => {
  document.getElementById('googleHint').style.display = 'block';
  document.getElementById('googleHint').textContent = 'Không kết nối được máy chủ.';
});
