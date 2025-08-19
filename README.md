# Matomo + Meta CAPI Docker Stack

Self-hosted Matomo Tag Manager with Meta Conversions API forwarding capabilities.

## Features

- **Matomo Analytics** with Tag Manager enabled
- **MariaDB** database with optimized configuration
- **Meta CAPI Forwarder** for sending events to Facebook/Meta
- **Redis** caching for improved performance
- **Docker Compose** setup for easy deployment
- **Automatic permission handling** - no manual setup required

## Quick Start

1. **Clone and setup**:
   ```bash
   git clone https://github.com/alisalti1992/matomo-meta-capi.git
   cd matomo-meta-capi
   cp .env.example .env
   ```

2. **Configure environment variables** in `.env`:
   - Set secure database passwords
   - Add your Meta access token and pixel ID
   - Generate a secure Matomo salt (32+ characters)

3. **Start the stack**:
   ```bash
   docker compose up -d
   ```

4. **Access Matomo**:
   - Open http://localhost:8080
   - Complete the setup wizard (config files are automatically writable)
   - Tag Manager plugin is pre-enabled

## Meta CAPI Integration

### Setup

1. Get your Meta access token from Meta Business Manager
2. Get your Pixel ID from Meta Events Manager
3. Update `.env` with these values

### Usage

The forwarder exposes these endpoints:

- `POST /forward` - Forward single Matomo event to Meta CAPI
- `POST /forward/batch` - Forward multiple events
- `GET /health` - Health check

### Event Mapping

| Matomo Event | Meta CAPI Event |
|--------------|----------------|
| PageView | PageView |
| purchase | Purchase |
| add_to_cart | AddToCart |
| lead | Lead |
| complete_registration | CompleteRegistration |
| Custom events | CustomEvent |

## Configuration

### Matomo Tag Manager

1. Go to Tag Manager in Matomo admin
2. Create a new container for your website
3. Add triggers and tags as needed
4. Configure custom events to send to the forwarder

### Custom Event Forwarding

To forward events to Meta CAPI from Matomo Tag Manager:

1. Create a Custom HTML tag
2. Use this JavaScript template:
   ```javascript
   fetch('http://localhost:3000/forward', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({
       e_a: 'purchase',  // event action
       e_c: 'ecommerce', // event category
       revenue: '29.99',
       currency: 'USD',
       uid: 'user123',   // user identifier
       url: window.location.href
     })
   });
   ```

## Monitoring

- **Matomo**: http://localhost:8080
- **Forwarder Health**: http://localhost:3000/health
- **Logs**: `docker compose logs -f`

## Security Notes

- Change all default passwords in `.env`
- Use HTTPS in production
- Restrict forwarder access to Matomo only
- Hash PII data (email, phone) before sending to Meta

## Troubleshooting

### Common Issues

1. **Database connection failed**:
   - Check MariaDB container logs
   - Verify credentials in `.env`

2. **Meta CAPI errors**:
   - Validate access token and pixel ID
   - Check forwarder logs: `docker compose logs meta-capi-forwarder`

3. **Permission issues**:
   - Permissions are handled automatically by the init container
   - If issues persist, check Docker daemon permissions

### Logs

```bash
# All services
docker compose logs -f

# Specific service
docker compose logs -f matomo
docker compose logs -f meta-capi-forwarder
```

## Production Deployment

For production:

1. Use HTTPS/SSL certificates
2. Set up proper firewall rules
3. Use secrets management for sensitive data
4. Configure backup for database volumes
5. Monitor with proper logging and alerts
6. Use environment-specific `.env` files