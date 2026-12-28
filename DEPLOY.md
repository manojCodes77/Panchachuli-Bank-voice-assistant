# Put Panchachuli Bank online

```
Visitor's browser ── https ──> Vercel (the web page)
        └────────── https ──> EC2: Caddy (certificate) -> FastAPI ──> RDS MySQL (private)
                                                              └─────> Sarvam
```

The browser allows the microphone and camera only on https, and an https page cannot call an http
server. That is why the EC2 server needs a domain name. Use one AWS region for everything, such as
Mumbai (`ap-south-1`).

## 1. EC2 server

1. EC2 > Launch instance: Ubuntu 24.04, `t3.micro`, 16 GB disk. Create a key pair and keep the file.
2. Security group: SSH (22) from My IP. HTTP (80) and HTTPS (443) from anywhere.
3. EC2 > Elastic IPs: allocate one and associate it with the instance, so that its address never changes.

## 2. Domain name

Create a free name at https://www.duckdns.org and enter the Elastic IP as its address. If you own a
domain, add an `A` record such as `api.yourdomain.com` instead.

## 3. RDS database

1. RDS > Create database: Standard create, MySQL 8.4, free tier template, `db.t4g.micro` or
   `db.t3.micro`, 20 GB, storage autoscaling off.
2. Set an admin user and password. This is not the user in `.env`.
3. Connectivity: choose **Connect to an EC2 compute resource** and pick the instance. Public access: **No**.
4. When it is ready, copy the **Endpoint**.

## 4. Start the server

Sign in from PowerShell, with your own key file and Elastic IP:

```powershell
ssh -i my-key.pem ubuntu@ELASTIC_IP
```

On the server, install Docker, then sign out and in again:

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
sudo apt install -y mysql-client
```

Create the app's own database user. The server creates the database and table itself.

```bash
mysql -h RDS_ENDPOINT -u admin -p
```

```sql
CREATE USER 'panchachuli'@'%' IDENTIFIED BY 'a long password of letters and digits';
GRANT ALL ON panchachuli.* TO 'panchachuli'@'%';
```

Get the code:

```bash
git clone https://github.com/manojCodes77/Panchachuli-Bank-voice-assistant app
```

Fill in `backend/.env.aws` on your PC. For now, `FRONTEND_ORIGIN` can be `http://localhost:5173`. Copy it
to the server from PowerShell, in the project folder:

```powershell
scp -i my-key.pem backend/.env.aws ubuntu@ELASTIC_IP:app/backend/.env
```

Then, on the server:

```bash
cd ~/app/backend
docker compose up -d --build
docker compose logs -f
```

Open `https://YOUR_DOMAIN/api/health`. It must show `"identity_mode": "sample"`.

## 5. Web page on Vercel

1. Add New > Project, and import the GitHub repository. Root Directory: `frontend`.
2. Environment variable: `VITE_API_URL` = `https://YOUR_DOMAIN`, without a `/` at the end. Then deploy.
3. Put the page's address in `FRONTEND_ORIGIN` in `~/app/backend/.env` on the server, and run
   `docker compose up -d`. Only this one address may call the server, so Vercel's preview links do not work.

## Later

- New server code: `git pull`, then `docker compose up -d --build`. This also clears conversations in progress.
- New web page code: push to GitHub, and Vercel deploys it.
- After the hackathon: delete the RDS database, terminate the instance and release the Elastic IP, because
  each of them uses credits.
