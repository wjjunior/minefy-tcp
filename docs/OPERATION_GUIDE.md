# Guia Operacional - Plataforma Minefy

## 1. Introducao

A plataforma Minefy e um sistema de rastreamento de frota em tempo real, projetado para operacoes de mineracao, fabricas e centros de distribuicao. Ela permite monitorar veiculos no mapa, configurar alertas automaticos, criar cercas virtuais (geofences) e gerar relatorios de desempenho da frota.

Este guia cobre as principais funcionalidades da plataforma do ponto de vista operacional.

---

## 2. Perfis de Usuario

A plataforma possui 5 perfis de acesso:

| Perfil | Descricao | Acesso principal |
|--------|-----------|-----------------|
| **super_admin** | Equipe Minefy. Gerencia todos os tenants (empresas clientes), usuarios e tem visao completa do sistema. | Painel admin, todos os tenants |
| **owner** | Dono da empresa cliente. Gerencia operacoes, veiculos, dispositivos e alertas da sua organizacao. | Painel admin do tenant, dashboard |
| **admin** | Gerente de operacoes. Similar ao owner, com escopo limitado a operacoes especificas. | Painel admin (escopo limitado), dashboard |
| **operator** | Operador de sala de controle. Monitora veiculos em tempo real e gerencia alertas. | Dashboard, alertas |
| **viewer** | Visualizacao apenas. Acesso somente leitura ao dashboard e relatorios. | Dashboard (somente leitura) |

---

## 3. Super Admin: Configuracao Inicial

### 3.1 Criar um Tenant (Empresa Cliente)

1. Acesse o menu lateral e clique em **Tenants**
2. Clique no botao **Novo Tenant** no canto superior direito
3. Preencha o formulario:
   - **Nome** (obrigatorio) -- nome da empresa, ex: "Mineracao XYZ"
   - **CNPJ** (opcional) -- CNPJ da empresa, ex: "12.345.678/0001-90" ou 14 digitos
   - **E-mail** (opcional) -- e-mail de contato da empresa, ex: "contato@mineracao.com"
   - **Telefone** (opcional) -- telefone de contato, ex: "(11) 99999-9999"
   - **Configuracoes (JSON)** (opcional) -- configuracoes adicionais em formato JSON, ex: `{"timezone": "America/Sao_Paulo", "language": "pt-BR"}`
4. Clique em **Criar Tenant**

### 3.2 Gerenciar Tenants

Na listagem de tenants voce pode:

- **Buscar** tenants pelo campo "Buscar tenants..."
- **Filtrar por status**: Todos, Ativo, Suspenso, Cancelado
- **Editar** -- altera nome, e-mail e telefone do tenant
- **Suspender** -- suspende temporariamente o acesso do tenant
- **Cancelar** -- cancela o tenant
- **Excluir** -- remove o tenant permanentemente

A tabela exibe: Nome, E-mail, Status, Usuarios, Operacoes e Dispositivos de cada tenant.

### 3.3 Criar Primeiro Usuario Owner

Apos criar o tenant, crie um usuario com perfil **owner** para que o cliente possa acessar a plataforma e configurar suas operacoes.

---

## 4. Owner: Configurando a Operacao

### 4.1 Criar uma Operacao

Uma operacao representa um local de trabalho (mina, fabrica, centro de distribuicao).

1. No menu lateral, clique em **Operacoes**
2. Clique em **Nova Operacao**
3. Preencha o formulario:
   - **Nome** (obrigatorio) -- ex: "Operacao Norte"
   - **Tipo** -- Mineracao, Fabrica, Distribuicao ou Outro
   - **Status** -- Ativo ou Inativo
   - **Endereco** -- localizacao fisica, ex: "Rodovia BR-101, KM 123, Sao Paulo - SP"
   - **Fuso Horario** -- selecione o fuso horario da operacao (padrao: America/Sao_Paulo)
4. Clique em **Criar Operacao**

Apos criar a operacao, voce podera definir a area de atuacao e centro no mapa na pagina de detalhes.

### 4.2 Aprovar Dispositivos GPS Pendentes

Quando um dispositivo GPS se conecta pela primeira vez ao servidor, ele aparece automaticamente na lista de dispositivos com status **Pendente**. Voce precisa aprova-lo para que comece a receber telemetria.

1. No menu lateral, clique em **Dispositivos**
2. Dispositivos pendentes aparecem com um banner amarelo: "X dispositivo(s) aguardando aprovacao"
3. Clique no botao **Aprovar** ao lado do dispositivo pendente
4. Na janela de confirmacao, verifique as informacoes (IMEI, primeira conexao, ultima conexao)
5. Clique em **Aprovar e Ativar**

Voce tambem pode filtrar dispositivos por status: Ativo, Pendente, Suspenso ou Desativado.

### 4.3 Vincular Dispositivos a Veiculos

Apos aprovar um dispositivo, vincule-o a um veiculo para que os dados de rastreamento aparecam no mapa.

1. Na lista de **Dispositivos**, clique no menu de acoes (tres pontos) do dispositivo
2. Selecione **Vincular Veiculo**
3. Escolha o veiculo na lista suspensa
4. Clique em **Salvar**

Para desvincular, selecione "Sem veiculo (desvincular)" na mesma opcao.

### 4.4 Criar e Gerenciar Veiculos

1. No menu lateral, clique em **Veiculos**
2. Clique em **Novo Veiculo**
3. Preencha os dados: placa, modelo, ano, cor, chassi
4. Associe o veiculo a uma operacao

Na listagem de veiculos voce pode:

- **Buscar** por placa ou modelo
- **Filtrar por status**: Ativo, Inativo, Manutencao
- **Editar** dados do veiculo
- **Transferir** veiculos entre operacoes -- selecione um ou mais veiculos e clique em **Transferir**, depois escolha a operacao de destino
- **Excluir** veiculos

A tabela exibe: Placa, Modelo, Status, Operacao, Dispositivo vinculado.

---

## 5. Monitoramento em Tempo Real

### 5.1 Dashboard Principal

O dashboard e a tela principal de monitoramento. Acesse pelo menu **Mapa em Tempo Real** (Dashboard).

O cabecalho exibe resumos de veiculos:
- **X online** (verde) -- veiculos transmitindo dados
- **X offline** (cinza) -- veiculos sem comunicacao
- **X total** -- total de veiculos na operacao

### 5.2 Seletor de Operacao

No painel lateral esquerdo, use o **seletor de operacao** para escolher qual operacao deseja monitorar. Ao selecionar uma operacao, o mapa e os dados sao filtrados para aquela operacao.

### 5.3 Visualizar Veiculos no Mapa

Os veiculos aparecem no mapa com indicadores coloridos:

| Cor | Status | Descricao |
|-----|--------|-----------|
| Verde | Em movimento | Veiculo em deslocamento (velocidade > 2 km/h) |
| Amarelo | Parado (motor ligado) | Veiculo parado mas com comunicacao recente |
| Cinza | Offline | Sem comunicacao ha mais de 5 minutos |

No painel lateral, a secao **Veiculos** lista todos os veiculos da operacao com placa e velocidade atual. Voce pode ativar/desativar a camada de veiculos no mapa usando o toggle.

### 5.4 Legenda do Mapa

No canto inferior esquerdo do mapa, a legenda mostra:
- Indicadores de veiculos (verde, amarelo, cinza)
- Indicadores de geocercas (ativa em vermelho, inativa em cinza)

---

## 6. Alertas

### 6.1 Tipos de Alerta

A plataforma suporta os seguintes tipos de regras de alerta:

| Tipo | Descricao |
|------|-----------|
| **SPEED** | Velocidade acima do limite configurado |
| **OFFLINE** | Veiculo sem comunicacao por tempo determinado |
| **GEOFENCE** | Entrada ou saida de uma cerca virtual |
| **BATTERY** | Nivel de bateria abaixo do limite |
| **FUEL_DROP** | Queda brusca no nivel de combustivel |
| **COOLANT** | Temperatura do liquido de arrefecimento acima do limite |
| **RPM** | Rotacao do motor acima do limite |

### 6.2 Pagina de Alertas

Acesse a pagina **Alertas** pelo menu. A tela exibe:

**Cards de resumo no topo:**
- **Novos** (vermelho) -- alertas que ainda nao foram vistos
- **Reconhecidos** (amarelo) -- alertas que foram reconhecidos por um operador
- **Resolvidos** (verde) -- alertas ja resolvidos
- **Total** (azul) -- total de alertas

**Filtros disponiveis:**
- Status do alerta
- Data inicial e final

### 6.3 Gerenciar Alertas

Para cada alerta na tabela, voce pode:

1. **Ver Detalhes** -- abre uma janela com mapa e informacoes completas do alerta (veiculo, valor que disparou o alerta, posicao, horario)
2. **Reconhecer** -- marca o alerta como visto. Voce pode adicionar uma observacao
3. **Resolver** -- marca o alerta como resolvido. Voce pode adicionar uma observacao

**Acoes em lote:** selecione multiplos alertas e clique em **Reconhecer X selecionados** para reconhecer todos de uma vez.

### 6.4 Notificacoes

Quando um novo alerta e recebido, a plataforma:
- Exibe uma notificacao toast na tela com o nome do veiculo e o valor do alerta
- Atualiza o contador de **nao lidos** no cabecalho

---

## 7. Geofences (Cercas Virtuais)

### 7.1 O que sao Geofences

Geofences sao areas virtuais definidas no mapa. Quando um veiculo entra ou sai de uma geofence, um alerta e gerado automaticamente. Sao uteis para monitorar se veiculos permanecem nas areas permitidas ou se entram em areas restritas.

### 7.2 Criar uma Geofence pelo Mapa

1. Acesse o **Dashboard** (Mapa em Tempo Real)
2. Selecione uma operacao no painel lateral
3. Na secao **Ferramentas de Desenho**, escolha a ferramenta:
   - **Poligono** -- desenhe uma area de formato livre clicando nos vertices
   - **Retangulo** -- desenhe uma area retangular
   - **Circulo** -- desenhe uma area circular
4. Desenhe a area desejada no mapa. O indicador **Modo Desenho** aparece no canto superior direito
5. Apos concluir o desenho, preencha o formulario:
   - **Nome** -- nome da geofence
   - **Disparo** -- quando alertar:
     - **Entrada** -- alerta quando veiculo ENTRA na area
     - **Saida** -- alerta quando veiculo SAI da area
     - **Ambos** -- alerta em entrada e saida
   - **Cor** -- cor de exibicao no mapa
   - **Horarios ativos** (opcional) -- defina dias da semana e horario de funcionamento (Seg, Ter, Qua, Qui, Sex, Sab, Dom, com horario inicial e final)
   - **Veiculos especificos** (opcional) -- aplique a geofence apenas a veiculos selecionados
6. Clique em **Salvar**

### 7.3 Gerenciar Geofences

Acesse a pagina **Gestao de Geocercas** pelo menu. A tela exibe:

**Cards de resumo:**
- **Geocercas Ativas** -- total de geofences ativas
- **Total** -- total de geofences cadastradas
- **Operacao** -- nome da operacao selecionada

**Filtros disponiveis:**
- Busca por nome
- Tipo (poligono, circulo)
- Status (ativa, inativa)

**Acoes para cada geofence:**
- **Ativar/Desativar** -- toggle inline para mudar o status
- **Editar** -- abre janela para alterar nome, tipo de disparo, status e cor
- **Excluir** -- remove a geofence (com confirmacao)

Para criar uma nova geofence pela pagina de gestao, clique em **Nova Geocerca** -- voce sera redirecionado ao mapa com as ferramentas de desenho.

---

## 8. Dashboard e Relatorios

### 8.1 KPIs do Dashboard

O cabecalho do dashboard exibe os seguintes indicadores:

- **Veiculos online** -- quantidade de veiculos com comunicacao ativa
- **Veiculos offline** -- quantidade de veiculos sem comunicacao
- **Total de veiculos** -- frota total da operacao

### 8.2 Painel Lateral

O painel lateral esquerdo do dashboard contem:

1. **Seletor de Operacao** -- alterna entre operacoes
2. **Ferramentas de Desenho** -- para criar geofences diretamente no mapa
3. **Controle de Camadas** -- ativar/desativar exibicao de geofences no mapa, com contagem
4. **Veiculos** -- lista de veiculos com status (indicador colorido), placa e velocidade atual. Pode ativar/desativar a camada de veiculos
5. **Lista de Geofences** -- geofences cadastradas para a operacao selecionada

### 8.3 Pagina de Dispositivos

A pagina de **Dispositivos** serve tambem como painel de saude da frota:

- Total de dispositivos cadastrados
- Quantidade online
- Quantidade pendente de aprovacao
- Ultima vez visto (Agora, Xmin atras, Xh atras)

### 8.4 Tabelas e Listagens

Todas as tabelas da plataforma (tenants, operacoes, veiculos, dispositivos, alertas, geofences) possuem:

- Campo de busca
- Filtros por status
- Ordenacao por colunas
- Paginacao
- Versao responsiva para dispositivos moveis (cards em vez de tabelas)
