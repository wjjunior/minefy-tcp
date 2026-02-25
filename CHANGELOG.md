# Changelog - Minefy TCP Ingestor

## [MNY-9] CAN Bus Parser, Bulk Insert & Device Auto-Registration

### MNY-77: Parser de tags CAN bus ✅
**Status:** Completo (já implementado)

Parsers implementados para tags CAN bus GalileoSky:
- **CAN_A0 (0xC0)**: Combustível usado desde fabricação (litros)
- **CAN_A1 (0xC1)**: Nível de combustível (%), temperatura líquido arrefecimento (°C), RPM do motor
- **CAN_B0 (0xD6)**: Odômetro do veículo (quilometragem)
- **CAN32BITR0 (0xD4)**: Tempo de operação do motor (segundos/horas)
- **CAN32BITR1 (0xD5)**: Nível de combustível do CAN-LOG (litros)
- **CAN8BITR0 (0xC4)**: Velocidade e indicador de marcha ré
- **CAN8BITR1 (0xC5)**: Status PTO (Power Take-Off)
- **CAN16BITRx (0xC8-0xCC)**: Registradores genéricos de 16 bits

**Arquivos:**
- `ingestor/src/protocol/tag_parsers.py` — Funções parse_can_*
- `ingestor/src/protocol/tags.py` — Mapeamento de tags CAN

### MNY-79: Persistência otimizada com bulk insert ✅
**Status:** Implementado

**Otimizações:**
1. **Bulk insert** usando `session.execute(Telemetry.__table__.insert(), bulk_data)`
2. **Agrupamento por device** para minimizar lookups de IMEI
3. **Performance melhorada** — insere todos os registros em uma única transação SQL

**Antes:**
```python
for row in rows_to_write:
    telemetry = Telemetry(...)
    session.add(telemetry)  # INSERT individual por row
```

**Depois:**
```python
bulk_data = [...]  # Lista de dicts
await session.execute(Telemetry.__table__.insert(), bulk_data)  # Bulk INSERT
```

**Arquivos modificados:**
- `ingestor/src/database/writer.py` — Método `flush()` otimizado

### MNY-80: Auto-registro de devices + logs estruturados ✅
**Status:** Implementado

**Melhorias:**
1. **Captura de metadata do protocolo**: `hardwareVersion`, `firmwareVersion`, `deviceIdentifier`
2. **Auto-registro** — devices são criados automaticamente ao receber primeira telemetria
3. **Atualização inteligente** — metadata do device é atualizada quando muda (ex: firmware upgrade)
4. **Logs estruturados** com eventos:
   - `device_auto_registered` — Quando novo device é criado
   - `device_metadata_updated` — Quando metadata muda

**Exemplo de log:**
```json
{
  "event": "device_auto_registered",
  "imei": "867959035419043",
  "device_id": 42,
  "hw_version": 12,
  "fw_version": 34,
  "device_identifier": 5678
}
```

**Arquivos modificados:**
- `ingestor/src/database/writer.py` — Método `_get_or_create_device()` melhorado

### Testes
- ✅ 77 testes passando
- Cobertura: parsers CAN, bulk insert, device registration
- Suite de regressão mantida

### Breaking Changes
Nenhum — mudanças são backward-compatible.

### Performance Esperada
- **Bulk insert**: ~10-100x mais rápido para batches grandes (depende do batch_size)
- **Device caching**: Reduz queries por device de N para 1 por batch
- **Logs estruturados**: Facilita debugging e monitoramento

### Próximos Passos
- [ ] Benchmark de performance (comparar antes/depois)
- [ ] Adicionar métricas (Prometheus) para flush time
- [ ] Alertas quando device desconhecido aparece
