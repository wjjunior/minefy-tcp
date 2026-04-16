---
name: galileosky-protocol
description: Use whenever working with the GalileoSky tracking protocol — packet parsing, tag definitions, MDS (Minimal Data Set), compressed packets, extended tags, coordinate conversion, device-specific calibration, or any code in ingestor/src/protocol/ and src/protocol/. Trigger on terms like "tag", "packet", "parser", "0xNN", "GalileoSky", "MDS", "compressed", "extended tag", "calibration".
---

# GalileoSky Protocol — Parser Reference

## Onde está a verdade

| Recurso | Localização |
|---|---|
| Spec markdown (canônico do projeto) | `docs/galileosky-protocol.md` |
| PDF oficial | `galileosky-protocol.pdf` (raiz) |
| Parser canônico | `ingestor/src/protocol/` |
| Parser legado/compartilhado | `src/protocol/` |
| Testes | `ingestor/tests/test_*parser*.py`, `tests/test_*parser*.py` |
| Geração de relatório por payload | `scripts/generate_packet_report.py` |
| Exemplos de relatório | `relatorio-pacotes-865513071241422*.pdf`, `relatorio-pacotes-865513071291336.pdf` |

**Sempre consulte o markdown ou o PDF antes de modificar parsing.** Não confie em memória ou em commits antigos.

## Conceitos centrais

### Pacote
Um pacote GalileoSky tem:
- Header byte (`0x01` Main, `0x07` Header, `0x08` Extended Header, `0x15` Ignition data, etc — confirme na spec)
- Length (2 bytes, com bit alto = "unsent flag")
- Stream de tags (TLV-ish: tag ID + payload)
- CRC16 (2 bytes)

### Tags
- **Standard tags:** ~162 tags (IDs 0x00-0xFF principalmente abaixo de 0x80)
- **Extended tags:** ~203 tags adicionais
- Cada tag tem **tamanho fixo** documentado, MAS **mesmo tag ID pode ter tamanho variável entre dispositivos** dependendo do firmware.

### MDS (Minimal Data Set)
Subconjunto crítico de tags que sempre devem ser parseadas (timestamp, lat/lon, velocidade, etc). Falhar uma tag MDS = pacote descartado.

### Pacotes comprimidos
Algumas tags em pacotes Extended Header usam compressão de delta. Verifique a spec antes de mudar lógica de descompressão.

### Coordenadas
Lat/lon em formato **degrees * 1e6** (int32). Conversão: `value / 1e6`. Atenção a sinal e ao byte de "satélites + correções" que precede.

## Variabilidade entre dispositivos (REGRA)

Esta é a parte que mais causa bugs no projeto. Memorize:

- A mesma tag pode significar coisas diferentes em dispositivos diferentes (firmware, configuração, modelo).
- O projeto já enfrentou isso com tags como `0xE2`, `0x5B`, `0xEA`.
- **Quando dados parecem absurdos, antes de mudar a tabela de tags, considere auto-calibração** baseada em valores observados.
- Auto-calibração já implementada: `0xE2` device 2, `0x5B` device 2.

## Tags com tratamento especial conhecido

| Tag | Tamanho | Tratamento |
|---|---|---|
| `0x21` | 2 bytes | Milliseconds — adicionada para suporte a Main packet |
| `0x5B` | 7 bytes default | Auto-calibrada para device 2 |
| `0xE2` | varia | Auto-calibrada para device 2 |
| `0xE3-0xE8` | user data | Tratadas individualmente, não como bloco |
| `0xEA` | userArray | Validação RIGOROSA — rejeitar lixo, prevenir overflow int32 |

## Workflow para fix de parser

1. **Capture payload real.** Pegue hex bytes do dispositivo problemático. Fontes:
   - Log do ingestor
   - Tabela `raw_packets` no DB de produção (acesso via tunnel — ver `memory/reference_production_db.md`)
   - `scripts/generate_packet_report.py` com IMEI específico
2. **Reproduza em teste.** Crie um novo `test_parser_*` com o hex como bytes literal.
3. **Confronte com a spec.** Abra `docs/galileosky-protocol.md` e localize a tag/feature em questão. Se a spec não cobre, abra o PDF.
4. **Hipótese:** firmware variant? tag mal-mapeada? compressão? padding?
5. **Fix mínimo no parser.** Não refatore arrastando outras coisas.
6. **Espelhar?** Verifique se `src/protocol/` precisa do mesmo fix.
7. **Rode o teste:** `cd ingestor && python -m pytest tests/ -v -k parser`
8. **Atualize observações** no MCP context server: `add_observation` no símbolo da função afetada com a lição aprendida.

## Padrões de validação defensiva

- Length antes de slice: nunca `payload[i:i+N]` sem checar `len(payload) >= i+N`.
- Valores numéricos: validar range plausível (lat/lon dentro de [-90/-180, 90/180], velocidade < 500 km/h).
- userArray (0xEA): validar count antes de iterar; rejeitar se count > tamanho restante / element_size.
- Timestamp: rejeitar valores fora de [2000, ano atual + 1].

## Erros comuns (já cometidos)

- Hardcodar tamanho sem checar firmware (causa: variabilidade)
- Esquecer `dispatch_tag` quando adiciona tag nova (causa: tag silenciosamente ignorada)
- Mudar default de tag existente para "consertar" um device (causa: quebra outros devices) — use auto-calibração
- Não validar `userArray` (causa: overflow int32 em produção)
- Mexer só em `ingestor/src/protocol/` e esquecer `src/protocol/`

## Comandos úteis

```bash
# Testes do parser
cd ingestor && python -m pytest tests/ -v -k parser

# Gerar relatório de pacotes para um IMEI
python scripts/generate_packet_report.py --imei <IMEI>

# Buscar todas as tags definidas
rg "0x[0-9A-Fa-f]{2}" ingestor/src/protocol/tags.py
```

## Quando algo não está na spec

Se a spec não cobre o caso (ex: firmware customizado), documente em `memory/decisions/YYYY-MM-DD.md` antes de mudar o parser. Inclua: hex de exemplo, comportamento observado, hipótese, decisão, dispositivos afetados.
