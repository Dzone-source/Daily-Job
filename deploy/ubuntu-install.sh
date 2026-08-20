# Chồi Xanh — Ubuntu 22.04 / 24.04
# Chạy trên VPS: sudo bash deploy/ubuntu-install.sh
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/choixanh}"
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"

if [ "$(id -u)" -ne 0 ]; then
  echo "Chạy script này với sudo."
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y ca-certificates curl gnupg ufw rsync

if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi

systemctl enable --now docker

mkdir -p "$APP_DIR"
rsync -a --delete --exclude node_modules --exclude .git --exclude mariadb-data "$REPO_DIR/" "$APP_DIR/"
cd "$APP_DIR"

if [ ! -f .env ]; then
  cp .env.example .env
  SESSION=$(openssl rand -hex 32)
  DBPASS=$(openssl rand -hex 16)
  sed -i "s/^SESSION_SECRET=.*/SESSION_SECRET=${SESSION}/" .env
  sed -i "s/^DB_PASSWORD=.*/DB_PASSWORD=${DBPASS}/" .env
  sed -i "s/^DB_HOST=.*/DB_HOST=db/" .env
  sed -i "s/^ALLOW_DEMO_LOGIN=.*/ALLOW_DEMO_LOGIN=false/" .env
  echo "Đã tạo $APP_DIR/.env — hãy điền GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, APP_URL, GOOGLE_CALLBACK_URL"
fi

# Đồng bộ mật khẩu DB cho container MariaDB
set -a
# shellcheck disable=SC1091
. ./.env
set +a
grep -q '^DB_ROOT_PASSWORD=' .env || echo "DB_ROOT_PASSWORD=$(openssl rand -hex 16)" >> .env

docker compose pull || true
docker compose up -d --build

if command -v ufw >/dev/null 2>&1; then
  ufw allow OpenSSH || true
  ufw allow 80/tcp || true
  ufw allow 443/tcp || true
  ufw allow 3000/tcp || true
fi

echo
echo "Chồi Xanh đã chạy."
echo "  App:   http://SERVER_IP:3000"
echo "  File:  $APP_DIR/.env"
echo "Bật HTTPS: cài Nginx theo deploy/nginx.conf rồi certbot."
