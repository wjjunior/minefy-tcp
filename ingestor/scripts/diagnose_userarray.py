"""Diagnostic script: parse raw packets from raw_packet_samples to trace 0xEA (UserArray) offsets.

Run: cd ingestor && python -m scripts.diagnose_userarray

Connects to the DB, fetches raw packets for devices 2 and 3, and traces the
compressed packet parsing step by step, showing exactly what bytes land at
each tag position — especially 0xEA.
"""
import struct
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from src.protocol.tags import STANDARD_TAGS, COMPRESSED_TAG_SIZES, get_tag, get_compressed_tag_size


def parse_mds(mds: bytes) -> dict:
    bits = "".join(format(b, "08b") for b in mds)
    timestamp_raw = int(bits[1:26], 2)
    gps_valid = int(bits[26]) == 0
    lon_raw = int(bits[27:49], 2)
    lat_raw = int(bits[49:70], 2)
    longitude = 360.0 * lon_raw / 4194304.0 - 180.0
    latitude = 180.0 * lat_raw / 2097152.0 - 90.0
    return {
        "timestamp_raw": timestamp_raw,
        "gps_valid": gps_valid,
        "latitude": round(latitude, 6),
        "longitude": round(longitude, 6),
    }


def diagnose_compressed_packet(packet_hex: str, label: str = "") -> None:
    data = bytes.fromhex(packet_hex)
    print(f"\n{'='*80}")
    print(f"DIAGNOSING: {label}")
    print(f"Packet: {len(data)} bytes, header=0x{data[0]:02X}")
    print(f"{'='*80}")

    if data[0] != 0x08:
        print("Not a compressed packet, skipping")
        return

    length_raw = struct.unpack_from("<H", data, 1)[0]
    payload = data[3:-2]
    print(f"Payload: {len(payload)} bytes")

    # Record 1: MDS
    i = 0
    mds = parse_mds(payload[i:i+10])
    print(f"\n--- Record 1 MDS (offset {i}-{i+9}) ---")
    print(f"  MDS hex: {payload[i:i+10].hex()}")
    print(f"  timestamp_raw={mds['timestamp_raw']}, lat={mds['latitude']}, lon={mds['longitude']}, gps_valid={mds['gps_valid']}")
    i += 10

    # Tag catalog
    first_byte = payload[i]
    tag_count = first_byte & 0x7F
    print(f"\n--- Tag Catalog (offset {i}) ---")
    print(f"  marker=0x{first_byte:02X}, count={tag_count}")
    i += 1

    tag_ids = list(payload[i:i+tag_count])
    print(f"  tags: {[f'0x{t:02X}' for t in tag_ids]}")
    i += tag_count

    has_ext = 0xFE in tag_ids

    if has_ext:
        ext_hdr = struct.unpack_from("<H", payload, i)[0]
        ext_len = ext_hdr & 0x7FFF
        print(f"\n--- Extended Catalog (offset {i}) ---")
        print(f"  ext_header=0x{ext_hdr:04X}, ext_length={ext_len}")
        print(f"  ext_data: {payload[i+2:i+2+ext_len].hex()}")
        i += 2 + ext_len

    packed_start = i
    print(f"\n--- Packed Tags Start at offset {packed_start} ---")

    # Calculate sizes and try calibration
    default_sizes: dict[int, int] = {}
    for t in tag_ids:
        if t == 0xFE:
            continue
        sz = get_compressed_tag_size(t)
        default_sizes[t] = sz or 0
        if sz is None:
            print(f"  WARNING: Unknown compressed size for tag 0x{t:02X}")

    default_packed_size = sum(default_sizes.values())
    print(f"  Default packed size: {default_packed_size} bytes")

    # Calibration check
    size_overrides: dict[int, int] = {}
    if has_ext:
        ext_offset = packed_start + default_packed_size
        if ext_offset + 2 <= len(payload):
            ext_hdr_val = struct.unpack_from("<H", payload, ext_offset)[0]
            ext_hdr_len = ext_hdr_val & 0x7FFF
            print(f"\n--- Calibration Check ---")
            print(f"  ext header at offset {ext_offset}: 0x{ext_hdr_val:04X} → len={ext_hdr_len}")
            if ext_hdr_len > 256:
                print(f"  → INVALID (>{256}), trying 0x5B-1")
                if 0x5B in tag_ids:
                    alt_offset = ext_offset - 1
                    if alt_offset + 2 <= len(payload):
                        alt_hdr = struct.unpack_from("<H", payload, alt_offset)[0]
                        alt_len = alt_hdr & 0x7FFF
                        print(f"  alt header at offset {alt_offset}: 0x{alt_hdr:04X} → len={alt_len}")
                        if alt_len <= 256:
                            print(f"  → Calibrated 0x5B: 7→6 bytes")
                            size_overrides[0x5B] = 6
                        else:
                            print(f"  → Alt header also invalid")
            else:
                print(f"  → Valid, no calibration needed")

    final_sizes = {**default_sizes, **size_overrides}
    final_packed_size = sum(final_sizes.values())
    print(f"\n--- Final Tag Sizes ---")
    cumulative = 0
    for t in tag_ids:
        if t == 0xFE:
            continue
        sz = final_sizes[t]
        tag_meta = get_tag(t)
        desc = tag_meta["description"] if tag_meta else "???"
        abs_offset = packed_start + cumulative

        tag_data = payload[abs_offset:abs_offset+sz]
        tag_hex = tag_data.hex() if len(tag_data) == sz else f"TRUNCATED({tag_data.hex()})"

        # Try to show parsed value
        extra = ""
        if t == 0x03:  # IMEI
            digits = "".join(chr(b) for b in tag_data if 0x30 <= b <= 0x39)
            extra = f" → IMEI digits='{digits}' ({'VALID' if len(digits)==15 else f'INVALID({len(digits)} digits)'})"
        elif t == 0x20:  # datetime
            if sz == 4:
                ts = struct.unpack_from("<I", tag_data)[0]
                extra = f" → unix_ts={ts}"
        elif t == 0xEA:  # UserArray
            num_vals = sz // 4
            vals = [struct.unpack_from("<I", tag_data, j*4)[0] for j in range(num_vals)]
            extra = f" → uint32 LE values={vals}"
            # Check if ASCII
            try:
                ascii_str = tag_data.decode("ascii", errors="replace")
                extra += f" → ASCII='{ascii_str}'"
            except:
                pass

        print(f"  0x{t:02X} ({desc:30s}): size={sz:3d}, offset={abs_offset:4d}, hex={tag_hex}{extra}")
        cumulative += sz

    # Extended data
    if has_ext:
        ext_data_offset = packed_start + final_packed_size
        if ext_data_offset + 2 <= len(payload):
            ext_raw = struct.unpack_from("<H", payload, ext_data_offset)[0]
            ext_data_len = ext_raw & 0x7FFF
            ext_data_bytes = payload[ext_data_offset+2:ext_data_offset+2+ext_data_len]
            print(f"\n--- Extended Data (Record 1, offset {ext_data_offset}) ---")
            print(f"  header=0x{ext_raw:04X}, length={ext_data_len}")
            print(f"  data hex: {ext_data_bytes.hex()}")
            try:
                print(f"  data ASCII: '{ext_data_bytes.decode('ascii', errors='replace')}'")
            except:
                pass

    # Now show what's around the 0xEA region in the raw payload
    if 0xEA in tag_ids:
        ea_offset_in_packed = sum(
            final_sizes[t] for t in tag_ids[:tag_ids.index(0xEA)] if t != 0xFE
        )
        ea_abs_offset = packed_start + ea_offset_in_packed
        ea_size = final_sizes.get(0xEA, 16)
        print(f"\n--- 0xEA Context (offset {ea_abs_offset}, size {ea_size}) ---")
        context_start = max(0, ea_abs_offset - 16)
        context_end = min(len(payload), ea_abs_offset + ea_size + 16)
        print(f"  Bytes before: {payload[context_start:ea_abs_offset].hex()}")
        print(f"  0xEA bytes:   {payload[ea_abs_offset:ea_abs_offset+ea_size].hex()}")
        print(f"  Bytes after:  {payload[ea_abs_offset+ea_size:context_end].hex()}")


# --- Hardcoded packet hex from raw_packet_samples ---

# Device 2 (IMEI 865513071291336), packet 102167, 214 bytes
DEVICE_2_HEX = (
    "08d10028b1d10db4c12fcb60009b0102030410203033343540414243454648505152535455"
    "d4e9eafe1380000000000000000000000000000000003ec01c000338363535313330373132"
    "393133333632006d30a891be690f32c5cafe31a563fd0000970566030600390000b80d290f"
    "000000ca000000000000000000000000009be5a00046d5010014000000005661726961766569"
    "733a2025642e20003500024d9bf6d4021700aa0a0a202f08071e2a373234323333373639"
    "303131383931013839353531303937323731303833393836323936e006"
)

# Device 3 (IMEI 865513071255935), packet 101927, 1268 bytes
DEVICE_3_HEX = (
    "08ef044bb5cf11b5c13ec860009e0102030410203033343540414243454647485051525354"
    "555b5cd4e9eafe1380000000000000000000000000000000003ec01c000338363535313330"
    "37313235353933353200"
    "5fc6cb93bd690f4749cafefcb063fd5a0035037b0307012a3c3845"
    "0f2c0f00040000000b0cca0000000000473800000000000000000000000000ff0060c00200"
    "0000000014000000005661726961766569733a2025642e200035000c4d9bf6d40217008c0b"
    "0a252f0606293337323432333535303338313432303101383935353233353533363930303037"
    "383933333336"
)


if __name__ == "__main__":
    diagnose_compressed_packet(DEVICE_2_HEX, "Device 2 (IMEI 865513071291336)")
    diagnose_compressed_packet(DEVICE_3_HEX, "Device 3 (IMEI 865513071255935)")
