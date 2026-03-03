# Testes E2E - Minefy TCP

Este diretório contém os testes End-to-End (E2E) do projeto Minefy TCP usando Cypress.

## 📋 Índice

- [Instalação](#instalação)
- [Estrutura](#estrutura)
- [Comandos](#comandos)
- [Testes Disponíveis](#testes-disponíveis)
- [Mocks e Helpers](#mocks-e-helpers)
- [Boas Práticas](#boas-práticas)

## 🚀 Instalação

O Cypress já está instalado como dependência de desenvolvimento. Para instalar novamente:

```bash
npm install
```

## 📁 Estrutura

```
cypress/
├── e2e/                          # Testes E2E
│   ├── admin-tenants.cy.ts      # CRUD Tenants
│   ├── admin-users.cy.ts        # CRUD Users
│   ├── admin-operations.cy.ts   # CRUD Operations
│   ├── admin-vehicles.cy.ts     # CRUD Vehicles
│   ├── admin-devices.cy.ts      # CRUD Devices
│   ├── dashboard.cy.ts          # Dashboard (KPIs, Charts, Alerts)
│   ├── mobile-responsive.cy.ts  # Responsividade Mobile
│   └── map.cy.ts                # Módulo de Mapa
├── support/                      # Arquivos de suporte
│   ├── commands.ts              # Comandos customizados
│   ├── e2e.ts                   # Configuração de support
│   ├── map-helpers.ts           # Helpers do mapa
│   ├── admin-helpers.ts         # Helpers administrativos
│   └── cypress-testing-library.d.ts  # Tipos do Testing Library
└── tsconfig.json                # Configuração TypeScript
```

## 🎯 Comandos

```bash
# Abrir Cypress em modo interativo
npm run cypress:open

# Executar todos os testes em modo headless
npm run test:e2e

# Executar testes específicos
npm run test:e2e:admin      # Testes do painel administrativo
npm run test:e2e:dashboard  # Testes do dashboard
npm run test:e2e:mobile     # Testes de responsividade mobile
```

## 📝 Testes Disponíveis

### MNY-159: Testes E2E do Painel Administrativo

#### admin-tenants.cy.ts
- ✅ Listagem de tenants
- ✅ Busca e filtros (nome, status)
- ✅ Criar novo tenant
- ✅ Editar tenant existente
- ✅ Excluir tenant
- ✅ Suspender/Cancelar tenant
- ✅ Visualização de detalhes
- ✅ Design responsivo
- ✅ Acessibilidade

#### admin-users.cy.ts
- ✅ Listagem de usuários
- ✅ Busca e filtros (nome, papel, status)
- ✅ Convidar usuário
- ✅ Editar usuário
- ✅ Resetar senha
- ✅ Desativar usuário
- ✅ Seleção em massa
- ✅ Design responsivo

#### admin-operations.cy.ts
- ✅ Listagem de operações
- ✅ Busca e filtros (nome, tipo, status)
- ✅ Criar nova operação
- ✅ Editar operação
- ✅ Excluir operação
- ✅ Atribuir tenant
- ✅ Integração com mapa
- ✅ Design responsivo

#### admin-vehicles.cy.ts
- ✅ Listagem de veículos
- ✅ Busca e filtros (placa, modelo, status)
- ✅ Criar novo veículo
- ✅ Editar veículo
- ✅ Excluir veículo
- ✅ Transferir veículo
- ✅ Ações em massa
- ✅ Visualização de detalhes
- ✅ Design responsivo

#### admin-devices.cy.ts
- ✅ Listagem de dispositivos
- ✅ Busca e filtros (IMEI, status, online/offline)
- ✅ Criar novo dispositivo
- ✅ Editar dispositivo
- ✅ Ativar dispositivo
- ✅ Desativar dispositivo
- ✅ Excluir dispositivo
- ✅ Enviar comandos
- ✅ Design responsivo

### MNY-151: Testes E2E do Dashboard

#### dashboard.cy.ts
- ✅ Visualização de KPIs
  - Total de veículos
  - Veículos online/offline
  - Velocidade média
  - Distância total
  - Consumo de combustível
  - Alertas ativos
- ✅ Gráficos de Telemetria
  - Histórico de velocidade
  - Nível de combustível
  - Distância percorrida
  - Seleção de período
  - Exportação de dados
- ✅ Lista de Alertas
  - Filtragem por tipo
  - Filtragem por severidade
  - Filtragem por veículo
  - Marcar como lido
  - Arquivar alertas
  - Notificações em tempo real
- ✅ Design responsivo
- ✅ Tratamento de erros

### MNY-123/MNY-118: Responsividade Mobile

#### mobile-responsive.cy.ts
- ✅ Testes em múltiplos viewports (iPhone SE, iPhone 12, iPad Mini, iPad Pro)
- ✅ Responsividade do painel administrativo
- ✅ Responsividade do dashboard
- ✅ Eventos de toque (tap, swipe, pinch zoom)
- ✅ Navegação mobile
- ✅ Formulários mobile
- ✅ Tabelas responsivas
- ✅ Modais mobile
- ✅ Performance mobile
- ✅ Acessibilidade mobile

### Testes do Mapa

#### map.cy.ts
- ✅ Renderização do mapa
- ✅ Marcadores de veículos
- ✅ Painel de detalhes do veículo
- ✅ Filtros do mapa
- ✅ Modo fullscreen
- ✅ Controles de zoom
- ✅ Reset de visualização
- ✅ Design responsivo
- ✅ Acessibilidade

## 🎭 Mocks e Helpers

### admin-helpers.ts
Contém dados mockados para:
- `mockTenants` - Lista de tenants
- `mockUsers` - Lista de usuários
- `mockOperations` - Lista de operações
- `mockVehicles` - Lista de veículos
- `mockDevices` - Lista de dispositivos
- `mockDashboardKPIs` - KPIs do dashboard
- `mockTelemetryData` - Dados de telemetria
- `mockAlerts` - Lista de alertas

### map-helpers.ts
Contém dados mockados para:
- `mockVehicles` - Veículos no mapa
- `mockGeofences` - Geocercas

### Comandos Customizados

#### Autenticação
```typescript
cy.login()              // Login padrão
cy.loginAsSuperAdmin()  // Login como Super Admin
cy.loginAsOwner()       // Login como Owner
cy.loginAsAdmin()       // Login como Admin
```

#### Mock GraphQL
```typescript
cy.mockGraphQL()         // Mock básico
cy.mockAdminGraphQL()    // Mock do admin
cy.mockDashboardGraphQL() // Mock do dashboard
```

#### Utilitários
```typescript
cy.openActionMenu(rowIndex)   // Abrir menu de ações
cy.closeActionMenu()          // Fechar menu de ações
cy.confirmDialog()            // Confirmar diálogo
cy.waitForTable()             // Aguardar tabela carregar
cy.selectDropdownOption(selector, option)  // Selecionar opção
cy.checkMobileViewport()      // Verificar viewport mobile
cy.checkTabletViewport()      // Verificar viewport tablet
cy.triggerTouch(event, options)  // Evento de toque
```

## ✅ Boas Práticas

1. **Isolamento**: Cada teste deve ser independente
2. **Mocking**: Use mocks GraphQL para dados consistentes
3. **Seletores**: Prefira data-testid ou roles ao invés de classes CSS
4. **Viewport**: Teste em múltiplos tamanhos de tela
5. **Acessibilidade**: Verifique atributos ARIA e navegação por teclado
6. **Performance**: Limite o número de asserções por teste
7. **Limpeza**: Use `beforeEach` para resetar estado

## 🔧 Configuração

O Cypress está configurado em `cypress.config.js`:

```javascript
{
  e2e: {
    baseUrl: 'http://localhost:3000',
    viewportWidth: 1280,
    viewportHeight: 720,
    video: false,
    screenshotOnRunFailure: true,
    defaultCommandTimeout: 10000,
  }
}
```

## 🐛 Troubleshooting

### Erro de TypeScript
Se houver erros de tipo, execute:
```bash
cd web && npx tsc --project cypress/tsconfig.json --noEmit
```

### Cypress não inicia
Verifique se a porta 3000 está disponível ou altere o `baseUrl` no arquivo de configuração.

### Testes falham intermitentemente
Aumente o `defaultCommandTimeout` no `cypress.config.js` ou use `cy.wait()` estratégico.

## 📊 Cobertura

Os testes cobrem:
- **5 módulos CRUD** do painel administrativo
- **3 áreas** do dashboard (KPIs, Gráficos, Alertas)
- **8 viewports** diferentes para testes mobile
- **100+ casos de teste** totalizando

## 🔄 CI/CD

Para integração com CI/CD, use:
```bash
npm run test:e2e
```

Isso executará todos os testes em modo headless com saída em formato adequado para integração contínua.
