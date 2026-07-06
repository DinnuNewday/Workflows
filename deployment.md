# Production Deployment Guide - FlowOrchestra

This guide documents the procedures for deploying the FlowOrchestra Workflow Orchestrator into production environments.

## 1. System Requirements
- **Node.js**: v18.0.0 or higher
- **Package Manager**: npm v9+ (yarn or pnpm also supported)
- **Database Options**:
  - **SQLite**: Local filesystem (default, zero-config)
  - **PostgreSQL**: PostgreSQL 12+
  - **MSSQL**: SQL Server 2016+

---

## 2. Environment Configurations (`.env`)
Create a `.env` file in the `backend` folder to configure database adapters and server ports.

```ini
PORT=5173
NODE_ENV=production

# Database Type: 'sqlite', 'postgres', or 'mssql'
DB_TYPE=mssql
DB_HOST=devopssql99
DB_PORT=1433
DB_DATABASE=Workflow-Admin
DB_USER=WorkflowAdmin
DB_PASSWORD=

# Alternative: provide a full ADO.NET connection string instead of individual vars
# DB_CONNECTION_STRING=Server=devopssql99;Initial Catalog=Workflow-Admin;User Id=WorkflowAdmin;Password=;TrustServerCertificate=true;
```

If `PORT=5173` is already occupied at runtime, the backend now automatically falls back to `3000` and then `3002`.

---

## 3. Production Build Process

### Install Dependencies
Run the installation script in the root folder:
```bash
npm run setup
```
This runs `npm install` recursively for both `frontend` and `backend` workspaces.

### Compile Applications
Compile the TypeScript backend and bundle the static frontend assets via Vite:
```bash
npm run build
```
This produces:
- `backend/dist/`: Compiled Node.js Javascript production code.
- `frontend/dist/`: Minified static HTML/JS/CSS assets ready for web server distribution.

---

## 4. Production Process Management (PM2 Setup)
In production, use a process manager like **PM2** to run the backend engine as a background service.

### Install PM2
```bash
npm install -g pm2
```

### Start Server
Run the production script from the root folder:
```bash
pm2 start backend/dist/index.js --name "floworchestra-backend"
```

### Save Process List
Ensure backend restarts automatically on server reboot:
```bash
pm2 save
pm2 startup
```

---

## 5. Web Server Configuration (Nginx Setup)
To host the frontend and serve APIs via reverse proxy, Nginx is recommended.

Here is a sample virtual host server block (`/etc/nginx/sites-available/floworchestra`):

```nginx
server {
    listen 80;
    server_name floworchestra.yourdomain.com;

    # Root folder pointing to Compiled Frontend Static Assets
    root /var/www/floworchestra/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy all API requests to the PM2 Node.js backend
    location /api/ {
        proxy_pass http://127.0.0.1:5173/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        
        # Adjust client timeouts for long running workflows
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }
}
```

Enable the configuration and reload Nginx:
```bash
ln -s /etc/nginx/sites-available/floworchestra /etc/nginx/sites-enabled/
nginx -t
systemctl reload nginx
```
