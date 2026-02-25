# Minefy TCP Fleet Management Platform

Sistema de rastreamento e gerenciamento de frotas para equipamentos mineradores com ingestão de dados via TCP, API REST e dashboard web.

## 📋 Arquitetura

- **TCP Ingestor** (Python/asyncio): Recebe dados de dispositivos IoT via TCP porta 9281
- **Platform API** (NestJS/TypeORM): API REST com autenticação JWT e multi-tenancy
- **Web Dashboard** (Next.js 14): Interface web para visualização e gerenciamento
- **PostgreSQL 17** com PostGIS: Banco de dados geoespacial
- **Redis 7**: Cache e message broker

## 🚀 Setup Rápido

### Pré-requisitos

- Docker >= 20.10
- Docker Compose >= 2.0
- (Opcional) Python 3.12+ para simulador de dispositivos

### Instalação

```bash
# 1. Clone o repositório
git clone https://github.com/wjjunior/minefy-tcp.git
cd minefy-tcp

# 2. Execute o setup automatizado
./setup.sh
```

O script `setup.sh` irá:
- Verificar dependências (Docker, Docker Compose)
- Criar arquivo `.env` a partir do `.env.example`
- Fazer pull das imagens base
- Construir todos os serviços
- Iniciar containers com health checks
- Aguardar até que todos os serviços estejam prontos

### Serviços Disponíveis

Após o setup, os seguintes serviços estarão disponíveis:

| Serviço | URL/Porta | Descrição |
|---------|-----------|-----------|
| **TCP Ingestor** | `tcp://localhost:9281` | Recebe dados de dispositivos IoT |
| **Platform API** | `http://localhost:3000` | API REST (NestJS) |
| **Web Dashboard** | `http://localhost:3001` | Dashboard web (Next.js) |
| **PostgreSQL** | `localhost:5433` | Banco de dados (apenas host) |
| **Redis** | `localhost:6379` | Cache (apenas host) |

## 🔧 Variáveis de Ambiente

### Configuração de Desenvolvimento

Edite o arquivo `.env` na raiz do projeto:

```bash
# Database
DB_NAME=minefy_tcp
DB_USER=minefy
DB_PASSWORD=minefy_secret

# JWT Secrets (⚠️ MUDE EM PRODUÇÃO!)
JWT_SECRET=CHANGE_ME_JWT_SECRET
JWT_REFRESH_SECRET=CHANGE_ME_REFRESH_SECRET

# Ports
TCP_PORT=9281
PLATFORM_PORT=3000
WEB_PORT=3001

# Redis
REDIS_URL=redis://redis:6379/0

# Timezone
TZ=America/Sao_Paulo
```

### Web Dashboard: NEXT_PUBLIC_API_URL

**⚠️ IMPORTANTE**: A variável `NEXT_PUBLIC_API_URL` é exposta ao **browser** (client-side).

- **Desenvolvimento local**: `http://localhost:3000` (funciona)
- **Produção**: Deve ser o **URL público** da API, ex: `https://api.minefy.com`

**Erro comum**: Deixar `localhost` em produção faz o browser tentar conectar ao próprio dispositivo do usuário, falhando.

**Solução**:
```bash
# .env (produção)
NEXT_PUBLIC_API_URL=https://api.minefy.com  # URL PÚBLICO da API
```

## 🧪 Testando com Simulador

Use o script `simulate_device.py` para simular um dispositivo IoT enviando dados:

```bash
# Instalar dependências
pip install -r requirements.txt

# Executar simulador (envia 10 pacotes a cada 5 segundos)
python simulate_device.py --device-id 353451234567890 --count 10 --interval 5
```

Parâmetros:
- `--host`: Hostname do TCP ingestor (default: `localhost`)
- `--port`: Porta TCP (default: `9281`)
- `--device-id`: IMEI do dispositivo (15 dígitos)
- `--interval`: Intervalo entre envios em segundos (default: `5`)
- `--count`: Número de pacotes a enviar (default: `5`)

## 🔄 Gerenciamento

### Comandos Úteis

```bash
# Ver logs em tempo real
docker-compose logs -f

# Ver logs de um serviço específico
docker-compose logs -f platform
docker-compose logs -f tcp-ingestor

# Parar todos os serviços
docker-compose down

# Reiniciar um serviço
docker-compose restart platform

# Rebuild após mudanças no código
docker-compose up -d --build

# Status dos serviços
docker-compose ps
```

### Reset Completo

Para limpar **TODOS** os dados (volumes, containers, imagens):

```bash
./reset.sh
```

⚠️ **ATENÇÃO**: Isso irá apagar:
- Todos os dados do PostgreSQL
- Todos os dados do Redis
- Todas as imagens construídas localmente

Você será solicitado a confirmar antes da execução.

## 📊 Banco de Dados

### Migrations

As migrations do Alembic são executadas automaticamente no startup do `tcp-ingestor`.

Para executar migrations manualmente:

```bash
docker-compose exec tcp-ingestor alembic upgrade head
```

### Acesso ao Banco

```bash
# Via Docker
docker-compose exec minefy-tcp-db psql -U minefy -d minefy_tcp

# Ou via host (porta 5433)
psql -h localhost -p 5433 -U minefy -d minefy_tcp
```

## 🏗️ Estrutura do Projeto

```
minefy-tcp/
├── tcp-ingestor/           # Serviço de ingestão TCP (Python)
│   ├── src/
│   ├── migrations/          # Alembic migrations
│   └── tests/
├── platform/               # API REST (NestJS)
│   ├── src/
│   │   ├── auth/           # Módulo de autenticação
│   │   ├── common/         # Tenant context, RBAC
│   │   └── entities/       # TypeORM entities
│   ├── health-check.js     # Health check script
│   └── Dockerfile
├── web/                    # Dashboard (Next.js)
│   ├── app/
│   ├── components/
│   └── Dockerfile
├── docker-compose.yml      # Orquestração de serviços
├── setup.sh                # Script de setup
├── reset.sh                # Script de reset
└── simulate_device.py      # Simulador de dispositivo
```

## 🔐 Segurança

### Antes de Produção

1. **JWT Secrets**: Gerar secrets seguros:
   ```bash
   # Gerar JWT_SECRET
   openssl rand -base64 32
   
   # Gerar JWT_REFRESH_SECRET
   openssl rand -base64 32
   ```

2. **Database Password**: Usar senha forte no `.env`

3. **Ports**: Não expor PostgreSQL (5432) e Redis (6379) publicamente

4. **HTTPS**: Usar reverse proxy (Nginx/Traefik) com SSL/TLS

5. **CORS**: Configurar CORS na API para aceitar apenas domínios confiáveis

## 📚 Documentação Adicional

- **API Docs**: `http://localhost:3000/api/docs` (após implementação Swagger)
- **Jira Board**: https://wagner-dev.atlassian.net/jira/software/projects/MNY
- **Arquitetura**: Ver `docs/architecture.md`
- **Multi-tenancy**: Ver `docs/multi-tenancy.md`

## 🤝 Contribuindo

1. Crie uma branch a partir de `main`: `git checkout -b feature/MNY-XXX-description`
2. Commit com mensagens claras: `feat(scope): description` ou `fix(scope): description`
3. Abra Pull Request linkando o ticket Jira

## 📝 Licença

Proprietary - Minefy © 2026
