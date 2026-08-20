# Chồi Xanh

Website quản lý thời gian cho **học sinh, sinh viên và người đi làm**.
Giao diện lấy từ prototype `Quản lý thời gian - standalone.html` (thương hiệu **Chồi Xanh**: mint, Pomodoro, việc hôm nay, lịch tuần, thống kê, ghi chú).

Stack: **Node.js (Express)** + **MariaDB (Docker)** + đăng nhập **Google**. Deploy trên **Ubuntu**.

## Tính năng

- Đăng nhập Google (OAuth 2.0)
- Việc cần làm theo ngày, tick hoàn thành, điểm thưởng
- Lịch / sự kiện trong tuần
- Đồng hồ Pomodoro 25 / 5 / 15 phút, lưu phiên vào DB
- Ghi chú nhanh
- Chuỗi ngày chăm chỉ và tiến độ tuần
- Hai hồ sơ mẫu: học sinh/sinh viên và người đi làm

## Chạy bằng Docker (khuyến nghị)

Trên Ubuntu 22.04/24.04:

```bash
sudo bash deploy/ubuntu-install.sh
```

Script cài Docker, copy source vào `/opt/choixanh`, tạo `.env`, rồi `docker compose up -d`.

Chạy tay:

```bash
cp .env.example .env
# sửa DB_PASSWORD, SESSION_SECRET, GOOGLE_* , APP_URL
docker compose up -d --build
```

Mở `http://localhost:3000`.

### Google OAuth

1. Vào [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → tạo OAuth Client ID (Web).
2. Authorized JavaScript origins: `https://your-domain` (hoặc `http://localhost:3000` khi dev).
3. Authorized redirect URI: `https://your-domain/auth/google/callback`.
4. Điền vào `.env`:

```
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_CALLBACK_URL=https://your-domain/auth/google/callback
APP_URL=https://your-domain
ALLOW_DEMO_LOGIN=false
```

5. `docker compose up -d --force-recreate app`

`ALLOW_DEMO_LOGIN=true` chỉ dùng trên máy dev khi chưa có client Google.

### HTTPS với Nginx

```bash
sudo apt install -y nginx
sudo cp /opt/choixanh/deploy/nginx.conf /etc/nginx/sites-available/choixanh
sudo ln -sf /etc/nginx/sites-available/choixanh /etc/nginx/sites-enabled/choixanh
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain
```

Đổi `server_name` trong `deploy/nginx.conf` thành domain thật trước khi cài certificate.

## Chạy Node trực tiếp (dev)

Cần MariaDB đang lắng nghe (Docker chỉ chạy service `db`, hoặc MariaDB local).

```bash
cp .env.example .env
# ALLOW_DEMO_LOGIN=true khi chưa gắn Google
npm install
sudo mariadb < sql/init.sql   # lần đầu, nếu chưa dùng Docker
npm start
```

## Cấu trúc

```
src/            Express, Passport Google, REST API
public/         Giao diện (HTML/CSS/JS)
sql/init.sql    Schema MariaDB utf8mb4
docker-compose.yml
deploy/         Cài Ubuntu, Nginx, systemd
```

API chính (cookie session): `/api/dashboard`, `/api/tasks`, `/api/events`, `/api/notes`, `/api/pomodoro`, `/api/stats`.

## Kiểm thử

```bash
npm test
```
